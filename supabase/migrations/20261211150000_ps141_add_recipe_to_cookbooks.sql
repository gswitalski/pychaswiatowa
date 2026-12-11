create or replace function public.admin_add_recipe_to_cookbooks(
    p_recipe_id bigint,
    p_cookbook_ids bigint[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    requested_count integer;
    cookbook_count integer;
    target_cookbook_id bigint;
    next_position integer;
    recipe_exists boolean;
    recipe_is_public boolean;
    recipe_is_deleted boolean;
begin
    if p_cookbook_ids is null or cardinality(p_cookbook_ids) = 0 then
        raise exception 'VALIDATION_ERROR: Cookbook list cannot be empty';
    end if;

    select count(*) into requested_count
    from (select distinct unnest(p_cookbook_ids)) ids;
    if requested_count <> cardinality(p_cookbook_ids) then
        raise exception 'VALIDATION_ERROR: Cookbook IDs must be unique';
    end if;

    select exists(select 1 from public.recipes where id = p_recipe_id),
        exists(select 1 from public.recipes
            where id = p_recipe_id and visibility = 'PUBLIC'),
        exists(select 1 from public.recipes
            where id = p_recipe_id and deleted_at is not null)
    into recipe_exists, recipe_is_public, recipe_is_deleted;
    if not recipe_exists then
        raise exception 'NOT_FOUND: Recipe not found';
    end if;
    if recipe_is_deleted or not recipe_is_public then
        raise exception 'CONFLICT: Recipe is no longer available';
    end if;

    select count(*) into cookbook_count
    from public.cookbooks
    where id = any(p_cookbook_ids);
    if cookbook_count <> cardinality(p_cookbook_ids) then
        raise exception 'NOT_FOUND: Cookbook not found';
    end if;

    -- Lock targets in stable order so concurrent multi-book writes cannot race.
    for target_cookbook_id in
        select c.id
        from public.cookbooks c
        where c.id = any(p_cookbook_ids)
        order by c.id
        for update
    loop
        null;
    end loop;

    if exists (
        select 1
        from public.cookbook_recipes cr
        where cr.recipe_id = p_recipe_id
          and cr.cookbook_id = any(p_cookbook_ids)
    ) then
        raise exception 'CONFLICT: Recipe already belongs to cookbook';
    end if;

    for target_cookbook_id in
        select ids.cookbook_id
        from unnest(p_cookbook_ids) with ordinality ids(cookbook_id, ordinality)
        order by ids.ordinality
    loop
        select coalesce(max(cr.position) + 1, 0)
        into next_position
        from public.cookbook_recipes cr
        where cr.cookbook_id = target_cookbook_id;

        insert into public.cookbook_recipes (cookbook_id, recipe_id, position)
        values (target_cookbook_id, p_recipe_id, next_position);
    end loop;

    return jsonb_build_object(
        'added_cookbook_ids', to_jsonb(p_cookbook_ids)
    );
end;
$$;

revoke all on function public.admin_add_recipe_to_cookbooks(bigint, bigint[])
    from public, anon, authenticated;
grant execute on function public.admin_add_recipe_to_cookbooks(bigint, bigint[])
    to service_role;

do $$
begin
    if has_function_privilege(
        'anon',
        'public.admin_add_recipe_to_cookbooks(bigint, bigint[])',
        'execute'
    ) or has_function_privilege(
        'authenticated',
        'public.admin_add_recipe_to_cookbooks(bigint, bigint[])',
        'execute'
    ) then
        raise exception 'PS-141 RPC privilege check failed';
    end if;
end;
$$;
