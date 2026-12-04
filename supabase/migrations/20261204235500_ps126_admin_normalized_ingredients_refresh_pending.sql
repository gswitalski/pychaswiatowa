-- PS-126: administrator może ponownie uruchomić normalizację także przy statusie PENDING.
-- Zadanie w stanie RUNNING, aktualizowane w ciągu ostatnich 10 minut, jest przetwarzane
-- przez worker i nie jest resetowane (no-op); starsze RUNNING uznajemy za zawieszone.
create or replace function public.admin_enqueue_normalized_ingredients_refresh(
    p_recipe_id bigint
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
    v_recipe_user_id uuid;
    v_job_status text;
    v_job_updated_at timestamptz;
begin
    select user_id
    into v_recipe_user_id
    from public.recipes
    where id = p_recipe_id
      and visibility = 'PUBLIC'
      and deleted_at is null
    for update;

    if not found then
        raise exception 'Recipe not found'
            using errcode = 'NOTFD';
    end if;

    select status, updated_at
    into v_job_status, v_job_updated_at
    from public.normalized_ingredients_jobs
    where recipe_id = p_recipe_id
    for update;

    if v_job_status = 'RUNNING' and v_job_updated_at > now() - interval '10 minutes' then
        return json_build_object(
            'recipe_id', p_recipe_id,
            'status', 'PENDING'
        );
    end if;

    update public.recipes
    set normalized_ingredients_status = 'PENDING',
        normalized_ingredients_updated_at = null
    where id = p_recipe_id;

    insert into public.normalized_ingredients_jobs (
        recipe_id,
        user_id,
        status,
        attempts,
        last_error,
        next_run_at,
        created_at,
        updated_at
    )
    values (
        p_recipe_id,
        v_recipe_user_id,
        'PENDING',
        0,
        null,
        now(),
        now(),
        now()
    )
    on conflict (recipe_id)
    do update set
        user_id = excluded.user_id,
        status = 'PENDING',
        attempts = 0,
        last_error = null,
        next_run_at = now(),
        updated_at = now();

    return json_build_object(
        'recipe_id', p_recipe_id,
        'status', 'PENDING'
    );
end;
$$;

comment on function public.admin_enqueue_normalized_ingredients_refresh(bigint) is
'Atomically requeues normalization for an active public recipe, also when it is PENDING (resets the job). A job RUNNING for less than 10 minutes is left untouched.';

revoke all on function public.admin_enqueue_normalized_ingredients_refresh(bigint)
    from public, anon, authenticated;
grant execute on function public.admin_enqueue_normalized_ingredients_refresh(bigint)
    to service_role;

do $$
declare
    signature text := 'public.admin_enqueue_normalized_ingredients_refresh(bigint)';
begin
    if has_function_privilege('anon', signature, 'execute')
       or has_function_privilege('authenticated', signature, 'execute') then
        raise exception 'admin_enqueue_normalized_ingredients_refresh must not be executable by anon/authenticated';
    end if;
    if not has_function_privilege('service_role', signature, 'execute') then
        raise exception 'admin_enqueue_normalized_ingredients_refresh must be executable by service_role';
    end if;
end;
$$;
