create table public.recipe_detail_visits (
    id bigint generated always as identity primary key,
    recipe_id bigint not null,
    visitor_user_id uuid references auth.users (id) on delete set null,
    visitor_kind text not null check (visitor_kind in ('user', 'guest')),
    visited_at timestamptz not null default now()
);

create index recipe_detail_visits_recipe_visited_idx
    on public.recipe_detail_visits (recipe_id, visited_at desc, id desc);

create index recipe_detail_visits_visitor_visited_idx
    on public.recipe_detail_visits (visitor_user_id, visited_at desc);

alter table public.recipe_detail_visits enable row level security;
revoke all on table public.recipe_detail_visits from public, anon, authenticated;
grant select, insert on table public.recipe_detail_visits to service_role;

create or replace function public.admin_get_recipe_detail_visits(
    p_recipe_id bigint,
    p_page integer default 1,
    p_page_size integer default 25
)
returns table (
    id bigint,
    variant_name text,
    visited_at timestamptz,
    visitor_kind text,
    visitor_username text,
    visitor_email text,
    variant_exists boolean,
    total_items bigint
)
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
    v_family_id uuid;
begin
    if p_recipe_id is null or p_recipe_id <= 0
        or p_page is null or p_page < 1
        or p_page_size is null or p_page_size < 1 or p_page_size > 100 then
        raise exception 'Invalid recipe visits pagination' using errcode = '22023';
    end if;

    select r.recipe_family_id
      into v_family_id
      from public.recipes r
     where r.id = p_recipe_id
       and r.visibility = 'PUBLIC'
       and r.deleted_at is null;

    if not found then
        raise exception 'Recipe not found' using errcode = 'P0002';
    end if;

    return query
    select
        v.id,
        case when r.deleted_at is null then r.variant_name else null end,
        v.visited_at,
        v.visitor_kind,
        case when v.visitor_kind = 'user' then p.username else null end,
        case when v.visitor_kind = 'user' then u.email else null end,
        (r.id is not null and r.deleted_at is null),
        count(*) over ()
    from public.recipe_detail_visits v
    left join public.recipes r on r.id = v.recipe_id
    left join public.profiles p on p.id = v.visitor_user_id
    left join auth.users u on u.id = v.visitor_user_id
    where (
        (v_family_id is not null and r.recipe_family_id = v_family_id)
        or (v_family_id is null and v.recipe_id = p_recipe_id)
    )
    order by v.visited_at desc, v.id desc
    offset (p_page - 1) * p_page_size
    limit p_page_size;
end;
$$;

revoke all on function public.admin_get_recipe_detail_visits(bigint, integer, integer)
    from public, anon, authenticated;
grant execute on function public.admin_get_recipe_detail_visits(bigint, integer, integer)
    to service_role;

do $$
begin
    if has_function_privilege(
        'anon',
        'public.admin_get_recipe_detail_visits(bigint,integer,integer)',
        'EXECUTE'
    ) or has_function_privilege(
        'authenticated',
        'public.admin_get_recipe_detail_visits(bigint,integer,integer)',
        'EXECUTE'
    ) then
        raise exception 'PS-150 RPC must not be executable by anon or authenticated';
    end if;
end;
$$;
