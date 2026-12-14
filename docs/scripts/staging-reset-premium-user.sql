-- =====================================================
-- Skrypt: Przywrócenie zwykłego użytkownika na stagingu
-- Opis: Zdejmuje Premium z jednego konta testowego w bazie
--       kopii staging. Wklej w Supabase SQL Editor projektu
--       staging i uruchom cały plik.
-- =====================================================
--
-- Przed uruchomieniem anuluj subskrypcję tego klienta
-- w Stripe Sandbox (Customers albo Subscriptions).
-- Sam SQL nie wyłącza odnowienia po stronie Stripe:
-- kolejna opłacona faktura znowu nada Premium.
--
-- Skrypt nie zmienia administratorów i nie kasuje historii
-- płatności. Po wykonaniu wyloguj się i zaloguj ponownie,
-- bo stara sesja może jeszcze mieć rolę Premium.
--
-- Pula kredytów AI wraca do darmowej: 3 szkice, 0 zdjęć
-- (zgodnie z domyślnym AI_DRAFT_CREDITS_FREE, gdy sekret
-- nie jest ustawiony).
--
-- Podmień adres e-mail w jednym miejscu, poniżej.


begin;

select set_config('ps.reset_email', 'WSTAW_EMAIL', true);

do $$
declare
    v_email text := current_setting('ps.reset_email');
    v_user_id uuid;
    v_role text;
begin
    select au.id, coalesce(au.raw_app_meta_data ->> 'app_role', 'user')
    into v_user_id, v_role
    from auth.users au
    where au.email = v_email
      and au.deleted_at is null;

    if v_user_id is null then
        raise exception 'Nie znaleziono użytkownika %', v_email;
    end if;

    if v_role = 'admin' then
        raise exception 'Konto % jest administratorem — skrypt go nie zmienia', v_email;
    end if;

    update auth.users au
    set raw_app_meta_data = jsonb_set(
            coalesce(au.raw_app_meta_data, '{}'::jsonb),
            '{app_role}',
            '"user"'::jsonb
        ),
        updated_at = now()
    where au.id = v_user_id;

    update public.subscriptions s
    set status = 'expired',
        auto_renew = false,
        canceled_at = coalesce(s.canceled_at, now()),
        updated_at = now()
    where s.user_id = v_user_id
      and s.status in ('active', 'trialing', 'past_due', 'canceled');

    insert into public.user_ai_credits (
        user_id,
        draft_credits_total,
        draft_credits_used,
        image_credits_total,
        image_credits_used,
        limit_type,
        next_reset_at,
        credits_activated_at
    )
    values (v_user_id, 3, 0, 0, 0, 'lifetime', null, now())
    on conflict (user_id) do update
    set draft_credits_total = 3,
        draft_credits_used = 0,
        image_credits_total = 0,
        image_credits_used = 0,
        limit_type = 'lifetime',
        next_reset_at = null,
        credits_activated_at = now(),
        updated_at = now();
end $$;

select
    au.email,
    coalesce(au.raw_app_meta_data ->> 'app_role', 'user') as app_role,
    s.status,
    s.auto_renew,
    c.draft_credits_total,
    c.image_credits_total,
    c.limit_type
from auth.users au
left join public.subscriptions s on s.user_id = au.id
left join public.user_ai_credits c on c.user_id = au.id
where au.email = current_setting('ps.reset_email');

commit;
