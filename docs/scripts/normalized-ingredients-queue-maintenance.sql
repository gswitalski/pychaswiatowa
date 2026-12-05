-- =====================================================
-- Skrypt: Utrzymanie kolejki normalizacji składników
-- Opis: Zapytania diagnostyczne i naprawcze do wklejenia
--       w Supabase SQL Editor. Każda sekcja jest osobna:
--       uruchamiaj jedną naraz, nie cały plik.
-- =====================================================
--
-- Worker przejmuje wyłącznie joby PENDING i RETRY
-- (claim_normalized_ingredients_jobs). RUNNING starsze
-- niż bieżące wywołanie, DONE oraz FAILED same nie ruszają
-- się przy kolejnym cronie.


-- =====================================================
-- 1. Liczba statusów przepisów i jobów
-- =====================================================
-- Pokazuje, ile aktywnych przepisów jest w PENDING / READY / FAILED
-- oraz ile jobów jest w PENDING / RUNNING / RETRY / DONE / FAILED.
-- Przepisów usuniętych (deleted_at) nie liczy. Statusu, którego
-- nie ma w wyniku, jest teraz zero.

select 'recipe' as source, normalized_ingredients_status as status, count(*) as count
from public.recipes
where deleted_at is null
group by normalized_ingredients_status

union all

select 'job' as source, status, count(*) as count
from public.normalized_ingredients_jobs
group by status

order by source, status;


-- =====================================================
-- 2. Rozbicie przepisów PENDING
-- =====================================================
-- Tłumaczy, czemu przepisy wiszą na PENDING, gdy worker nic nie bierze.
--   stuck_running              — job RUNNING od ponad 10 minut, worker go nie odzyska
--   running_fresh              — job RUNNING młodszy niż 10 minut, zostaw
--   pending_no_job_has_items   — są składniki, ale nie ma wiersza w kolejce
--   pending_no_job_empty       — brak joba i brak pozycji składników
--   done_but_pending_empty     — job DONE, przepis PENDING, lista pusta (same nagłówki)
--   done_but_pending_has_items — job DONE, przepis PENDING, a składniki są
--   claimable                  — job PENDING albo RETRY, worker może go wziąć

select
    case
        when j.status = 'RUNNING'
             and j.updated_at < now() - interval '10 minutes' then 'stuck_running'
        when j.status = 'RUNNING' then 'running_fresh'
        when j.id is null and items.item_count > 0 then 'pending_no_job_has_items'
        when j.id is null then 'pending_no_job_empty'
        when j.status = 'DONE' and items.item_count = 0 then 'done_but_pending_empty'
        when j.status = 'DONE' then 'done_but_pending_has_items'
        when j.status in ('PENDING', 'RETRY') then 'claimable'
        else 'other'
    end as bucket,
    count(*) as count
from public.recipes r
left join public.normalized_ingredients_jobs j on j.recipe_id = r.id
cross join lateral (
    select count(*)::int as item_count
    from jsonb_array_elements(r.ingredients) element
    where element->>'type' = 'item'
      and length(btrim(coalesce(element->>'content', ''))) > 0
) items
where r.deleted_at is null
  and r.normalized_ingredients_status = 'PENDING'
group by 1
order by 1;


-- =====================================================
-- 3. Czy cron woła workera
-- =====================================================
-- Szuka zadania pg_cron, którego komenda trafia w endpoint
-- normalizacji. Oczekiwany stan: active = true, schedule = '* * * * *'.
-- Pusty wynik znaczy, że kolejka nie jest odpalana.

select jobid, jobname, schedule, active
from cron.job
where command like '%normalized-ingredients%';


-- =====================================================
-- 4. Wznów wiszące RUNNING i przepisy PENDING ze składnikami
-- =====================================================
-- Najpierw job RUNNING starszy niż 10 minut wraca do PENDING.
-- Potem dla aktywnych przepisów PENDING, które mają choć jedną
-- pozycję składnika, wstawia brakujący job albo resetuje istniejący
-- (DONE, FAILED, RUNNING): status PENDING, próby od zera, next_run_at = now().
-- Pustych list nie rusza. Świeżego RUNNING (poniżej 10 minut) nie resetuje
-- w pierwszym UPDATE; drugi i tak nadpisze RUNNING przepisu PENDING
-- ze składnikami, także młodszy niż 10 minut.

update public.normalized_ingredients_jobs
set status = 'PENDING',
    next_run_at = now(),
    updated_at = now()
where status = 'RUNNING'
  and updated_at < now() - interval '10 minutes';

insert into public.normalized_ingredients_jobs (
    recipe_id, user_id, status, attempts, last_error, next_run_at
)
select r.id, r.user_id, 'PENDING', 0, null, now()
from public.recipes r
where r.deleted_at is null
  and r.normalized_ingredients_status = 'PENDING'
  and exists (
      select 1
      from jsonb_array_elements(r.ingredients) element
      where element->>'type' = 'item'
        and length(btrim(coalesce(element->>'content', ''))) > 0
  )
on conflict (recipe_id) do update
set status = 'PENDING',
    attempts = 0,
    last_error = null,
    next_run_at = now(),
    updated_at = now()
where normalized_ingredients_jobs.status in ('DONE', 'FAILED', 'RUNNING');


-- =====================================================
-- 5. Puste listy PENDING oznacz jako FAILED
-- =====================================================
-- Przepisy PENDING bez żadnej pozycji składnika (pusta lista albo same
-- nagłówki) zostają FAILED. Ponowne wrzucenie ich do kolejki kończy się
-- jobem DONE bez zmiany statusu przepisu, więc wisiałyby bez końca.
-- Przepisów ze składnikami nie dotyka.

update public.recipes r
set normalized_ingredients_status = 'FAILED',
    normalized_ingredients_updated_at = null
where r.deleted_at is null
  and r.normalized_ingredients_status = 'PENDING'
  and not exists (
      select 1
      from jsonb_array_elements(r.ingredients) element
      where element->>'type' = 'item'
        and length(btrim(coalesce(element->>'content', ''))) > 0
  );


-- =====================================================
-- 6. Puść jeszcze raz pary FAILED
-- =====================================================
-- Aktywne przepisy FAILED, których job też jest FAILED, wracają do kolejki.
-- Przepis: PENDING, czyszczony znacznik sukcesu.
-- Job: PENDING, attempts = 0, last_error = null, next_run_at = now().
-- Zerowanie prób daje workerowi pełne pięć podejść od nowa.
-- Zwraca recipes_requeued i jobs_requeued.

with failed as (
    select j.id as job_id, r.id as recipe_id
    from public.normalized_ingredients_jobs j
    join public.recipes r on r.id = j.recipe_id
    where j.status = 'FAILED'
      and r.normalized_ingredients_status = 'FAILED'
      and r.deleted_at is null
),
reset_recipes as (
    update public.recipes r
    set normalized_ingredients_status = 'PENDING',
        normalized_ingredients_updated_at = null
    from failed f
    where r.id = f.recipe_id
    returning r.id
),
reset_jobs as (
    update public.normalized_ingredients_jobs j
    set status = 'PENDING',
        attempts = 0,
        last_error = null,
        next_run_at = now(),
        updated_at = now()
    from failed f
    where j.id = f.job_id
    returning j.id
)
select
    (select count(*) from reset_recipes) as recipes_requeued,
    (select count(*) from reset_jobs) as jobs_requeued;
