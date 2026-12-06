create table public.cookbook_recipes (
    cookbook_id bigint not null references public.cookbooks(id) on delete cascade,
    recipe_id bigint not null references public.recipes(id),
    position integer not null check (position >= 0),
    created_at timestamptz not null default now(),
    primary key (cookbook_id, recipe_id)
);

create index cookbook_recipes_order_idx
    on public.cookbook_recipes (cookbook_id, position, recipe_id);

create index recipes_admin_public_title_idx
    on public.recipes (lower(name), id)
    where visibility = 'PUBLIC' and deleted_at is null;

alter table public.cookbook_recipes enable row level security;
revoke all on table public.cookbook_recipes from anon, authenticated;
grant all on table public.cookbook_recipes to service_role;

create or replace function public.admin_get_cookbook_with_recipes(p_cookbook_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    result jsonb;
begin
    if not exists (select 1 from public.cookbooks where id = p_cookbook_id) then
        raise exception 'NOT_FOUND: Cookbook not found';
    end if;

    select jsonb_build_object(
        'cookbook', to_jsonb(c),
        'recipes', coalesce((
            select jsonb_agg(jsonb_build_object(
                'recipe_id', cr.recipe_id,
                'title', r.name,
                'variant_name', r.variant_name,
                'author_username', p.username,
                'is_public', coalesce(r.visibility = 'PUBLIC', false),
                'is_deleted', (r.id is null or r.deleted_at is not null),
                'position', cr.position
            ) order by cr.position, cr.recipe_id)
            from public.cookbook_recipes cr
            left join public.recipes r on r.id = cr.recipe_id
            left join public.profiles p on p.id = r.user_id
            where cr.cookbook_id = c.id
        ), '[]'::jsonb)
    )
    into result
    from public.cookbooks c
    where c.id = p_cookbook_id;

    return result;
end;
$$;

create or replace function public.admin_search_public_recipe_variants(p_title text)
returns table (
    id bigint,
    title text,
    variant_name text,
    author_username text,
    has_more boolean
)
language sql
security definer
set search_path = public
as $$
    with matches as (
        select r.id, r.name as title, r.variant_name, p.username as author_username,
            row_number() over (
                order by lower(r.name), lower(r.variant_name), r.id
            ) as rn,
            count(*) over () as total
        from public.recipes r
        left join public.profiles p on p.id = r.user_id
        where r.visibility = 'PUBLIC'
          and r.deleted_at is null
          and lower(r.name) like '%' || lower(btrim(p_title)) || '%'
    )
    select id, title, variant_name, author_username, total > 25
    from matches
    where rn <= 25
    order by rn;
$$;

create or replace function public.admin_add_cookbook_recipes(
    p_cookbook_id bigint,
    p_recipe_ids bigint[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    existing_count integer;
    requested_count integer;
    available_count integer;
    start_position integer;
begin
    if not exists (select 1 from public.cookbooks where id = p_cookbook_id) then
        raise exception 'NOT_FOUND: Cookbook not found';
    end if;
    if p_recipe_ids is null or cardinality(p_recipe_ids) = 0 then
        raise exception 'VALIDATION_ERROR: Recipe list cannot be empty';
    end if;

    select count(*) into requested_count from (select distinct unnest(p_recipe_ids)) ids;
    if requested_count <> cardinality(p_recipe_ids) then
        raise exception 'VALIDATION_ERROR: Recipe IDs must be unique';
    end if;

    if exists (
        select 1 from public.cookbook_recipes cr
        where cr.cookbook_id = p_cookbook_id and cr.recipe_id = any(p_recipe_ids)
    ) then
        raise exception 'CONFLICT: Recipe already belongs to cookbook';
    end if;

    select count(*) into available_count
    from public.recipes r
    where r.id = any(p_recipe_ids)
      and r.visibility = 'PUBLIC'
      and r.deleted_at is null;
    if available_count <> cardinality(p_recipe_ids) then
        raise exception 'CONFLICT: Recipe is no longer available';
    end if;

    select coalesce(max(position) + 1, 0) into start_position
    from public.cookbook_recipes
    where cookbook_id = p_cookbook_id;

    insert into public.cookbook_recipes (cookbook_id, recipe_id, position)
    select p_cookbook_id, ids.recipe_id,
        start_position + row_number() over (order by ids.ordinality) - 1
    from unnest(p_recipe_ids) with ordinality ids(recipe_id, ordinality);

    return jsonb_build_object('added_recipe_ids', to_jsonb(p_recipe_ids));
end;
$$;

create or replace function public.admin_remove_cookbook_recipe(
    p_cookbook_id bigint,
    p_recipe_id bigint
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
    if not exists (select 1 from public.cookbooks where id = p_cookbook_id) then
        raise exception 'NOT_FOUND: Cookbook not found';
    end if;
    delete from public.cookbook_recipes
    where cookbook_id = p_cookbook_id and recipe_id = p_recipe_id;
    with ordered as (
        select recipe_id, row_number() over (order by position, recipe_id) - 1 as new_position
        from public.cookbook_recipes
        where cookbook_id = p_cookbook_id
    )
    update public.cookbook_recipes cr
    set position = ordered.new_position
    from ordered
    where cr.cookbook_id = p_cookbook_id and cr.recipe_id = ordered.recipe_id;
end;
$$;

create or replace function public.admin_reorder_cookbook_recipes(
    p_cookbook_id bigint,
    p_recipe_ids bigint[]
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
    actual_count integer;
begin
    if not exists (select 1 from public.cookbooks where id = p_cookbook_id) then
        raise exception 'NOT_FOUND: Cookbook not found';
    end if;
    select count(*) into actual_count
    from public.cookbook_recipes where cookbook_id = p_cookbook_id;
    if p_recipe_ids is null or cardinality(p_recipe_ids) <> actual_count
       or (select count(distinct x) from unnest(p_recipe_ids) x) <> actual_count
       or exists (
           select 1 from public.cookbook_recipes cr
           where cr.cookbook_id = p_cookbook_id
             and not (cr.recipe_id = any(p_recipe_ids))
       ) then
        raise exception 'CONFLICT: Recipe order does not match cookbook';
    end if;

    update public.cookbook_recipes cr
    set position = ordered.new_position
    from (
        select ids.recipe_id, ids.ordinality - 1 as new_position
        from unnest(p_recipe_ids) with ordinality as ids(recipe_id, ordinality)
    ) ordered
    where cr.cookbook_id = p_cookbook_id and cr.recipe_id = ordered.recipe_id;
end;
$$;

revoke all on function public.admin_get_cookbook_with_recipes(bigint) from public, anon, authenticated;
revoke all on function public.admin_search_public_recipe_variants(text) from public, anon, authenticated;
revoke all on function public.admin_add_cookbook_recipes(bigint, bigint[]) from public, anon, authenticated;
revoke all on function public.admin_remove_cookbook_recipe(bigint, bigint) from public, anon, authenticated;
revoke all on function public.admin_reorder_cookbook_recipes(bigint, bigint[]) from public, anon, authenticated;
grant execute on function public.admin_get_cookbook_with_recipes(bigint) to service_role;
grant execute on function public.admin_search_public_recipe_variants(text) to service_role;
grant execute on function public.admin_add_cookbook_recipes(bigint, bigint[]) to service_role;
grant execute on function public.admin_remove_cookbook_recipe(bigint, bigint) to service_role;
grant execute on function public.admin_reorder_cookbook_recipes(bigint, bigint[]) to service_role;

do $$
begin
    if has_table_privilege('anon', 'public.cookbook_recipes', 'select')
       or has_table_privilege('authenticated', 'public.cookbook_recipes', 'select')
       or has_function_privilege('anon', 'public.admin_get_cookbook_with_recipes(bigint)', 'execute')
       or has_function_privilege('authenticated', 'public.admin_get_cookbook_with_recipes(bigint)', 'execute') then
        raise exception 'PS-131 privilege check failed';
    end if;
end;
$$;
