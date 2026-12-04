-- Pass the already verified user id into the normalization enqueue RPC.
-- The previous bigint overload read auth.uid(), which is null on the service-role
-- call, and raised a 6-character SQLSTATE (AUTHZ1) that Postgres 17 rejects.

create or replace function public.enqueue_normalized_ingredients_refresh(
    p_recipe_id bigint,
    p_user_id uuid
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
    v_recipe_exists boolean;
begin
    if p_user_id is null then
        raise exception 'Unauthorized: Authentication required'
            using errcode = '28000';
    end if;

    select exists (
        select 1
        from recipes
        where id = p_recipe_id
        and user_id = p_user_id
        and deleted_at is null
    ) into v_recipe_exists;

    if not v_recipe_exists then
        raise exception 'Recipe not found or access denied'
            using errcode = 'NOTFD';
    end if;

    update recipes
    set
        normalized_ingredients_status = 'PENDING',
        normalized_ingredients_updated_at = null
    where id = p_recipe_id;

    insert into normalized_ingredients_jobs (
        recipe_id,
        user_id,
        status,
        attempts,
        last_error,
        next_run_at,
        created_at,
        updated_at
    ) values (
        p_recipe_id,
        p_user_id,
        'PENDING',
        0,
        null,
        now(),
        now(),
        now()
    )
    on conflict (recipe_id)
    do update set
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

drop function public.enqueue_normalized_ingredients_refresh(bigint);

comment on function public.enqueue_normalized_ingredients_refresh(bigint, uuid) is
'Atomically resets recipe normalization status to PENDING and enqueues/refreshes a normalization job. Returns {recipe_id, status}. Throws 28000 if p_user_id is null, NOTFD if recipe not found or access denied.';

revoke all on function public.enqueue_normalized_ingredients_refresh(bigint, uuid)
    from public, anon, authenticated;
grant execute on function public.enqueue_normalized_ingredients_refresh(bigint, uuid)
    to service_role;

do $$
declare
    signature text := 'public.enqueue_normalized_ingredients_refresh(bigint,uuid)';
begin
    if has_function_privilege('anon', signature, 'execute')
       or has_function_privilege('authenticated', signature, 'execute') then
        raise exception 'enqueue_normalized_ingredients_refresh must not be executable by anon/authenticated';
    end if;
    if not has_function_privilege('service_role', signature, 'execute') then
        raise exception 'enqueue_normalized_ingredients_refresh must be executable by service_role';
    end if;
end;
$$;
