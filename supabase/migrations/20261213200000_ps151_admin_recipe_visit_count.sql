-- PS-151: expose and sort by variant-specific recipe detail visit counts.

drop function if exists public.admin_get_recipes_page(
    bigint, integer, text, text, bigint, text, text, bigint[], boolean, date, date,
    numeric, numeric, bigint, bigint, boolean, boolean
);

create function public.admin_get_recipes_page(
    p_page_number bigint default 1,
    p_page_size integer default 25,
    p_sort_by text default 'created_at',
    p_sort_dir text default 'desc',
    p_recipe_id bigint default null,
    p_name text default null,
    p_author text default null,
    p_category_ids bigint[] default null,
    p_include_uncategorized boolean default false,
    p_created_from date default null,
    p_created_to date default null,
    p_rating_min numeric default null,
    p_rating_max numeric default null,
    p_ratings_count_min bigint default null,
    p_ratings_count_max bigint default null,
    p_is_grill boolean default false,
    p_is_termorobot boolean default false
)
returns table (
    id bigint, name text, author_id uuid, author_username text, author_email text,
    category_name text, created_at timestamptz, average_rating numeric,
    ratings_count bigint, visit_count bigint, is_grill boolean,
    is_termorobot boolean, total_items bigint
)
language plpgsql security definer
set search_path = public, auth, extensions
set row_security = off
as $$
declare
    c_max_page constant bigint := 9007199254740991;
    v_page_number bigint := least(greatest(coalesce(p_page_number, 1), 1), c_max_page);
    v_page_size integer := least(greatest(coalesce(p_page_size, 25), 1), 100);
    v_sort_by text := lower(coalesce(p_sort_by, 'created_at'));
    v_sort_dir text := lower(coalesce(p_sort_dir, 'desc'));
    v_offset bigint;
begin
    if v_sort_by not in (
        'name', 'author', 'category', 'created_at', 'average_rating',
        'ratings_count', 'visit_count'
    ) then
        v_sort_by := 'created_at';
    end if;
    if v_sort_dir not in ('asc', 'desc') then
        v_sort_dir := 'desc';
    end if;
    v_offset := (v_page_number - 1) * v_page_size::bigint;

    return query
    with ratings_agg as (
        select rr.recipe_id, count(*)::bigint as ratings_count,
            round(avg(rr.rating)::numeric, 1) as average_rating
        from public.recipe_ratings rr
        group by rr.recipe_id
    ),
    visits_agg as (
        select v.recipe_id, count(*)::bigint as visit_count
        from public.recipe_detail_visits v
        group by v.recipe_id
    ),
    source_rows as (
        select r.id, r.name::text as name, r.user_id as author_id,
            nullif(btrim(p.username), '')::text as author_username,
            c.name::text as category_name, r.created_at, ra.average_rating,
            coalesce(ra.ratings_count, 0)::bigint as ratings_count,
            coalesce(va.visit_count, 0)::bigint as visit_count,
            r.is_grill, r.is_termorobot
        from public.recipes r
        left join public.categories c on c.id = r.category_id
        left join public.profiles p on p.id = r.user_id
        left join auth.users au_filter
            on p_author is not null and au_filter.id = r.user_id
        left join ratings_agg ra on ra.recipe_id = r.id
        left join visits_agg va on va.recipe_id = r.id
        where r.visibility = 'PUBLIC'
          and r.deleted_at is null
          and (p_recipe_id is null or r.id = p_recipe_id)
          and (p_name is null or r.name collate "pl-x-icu" ilike
              '%' || replace(replace(replace(p_name, E'\\', E'\\\\'), '%', E'\\%'), '_', E'\\_') || '%'
              escape '\')
          and (p_author is null or
              coalesce(p.username, '') collate "pl-x-icu" ilike
                  '%' || replace(replace(replace(p_author, E'\\', E'\\\\'), '%', E'\\%'), '_', E'\\_') || '%' escape '\'
              or coalesce(au_filter.email, '') collate "pl-x-icu" ilike
                  '%' || replace(replace(replace(p_author, E'\\', E'\\\\'), '%', E'\\%'), '_', E'\\_') || '%' escape '\')
          and (p_category_ids is null and not p_include_uncategorized
              or r.category_id = any(p_category_ids)
              or (p_include_uncategorized and r.category_id is null))
          and (p_created_from is null or r.created_at >=
              (p_created_from::timestamp at time zone 'Europe/Warsaw'))
          and (p_created_to is null or r.created_at <
              ((p_created_to + 1)::timestamp at time zone 'Europe/Warsaw'))
          and (p_rating_min is null or ra.average_rating is not null and ra.average_rating >= p_rating_min)
          and (p_rating_max is null or ra.average_rating is not null and ra.average_rating <= p_rating_max)
          and (p_ratings_count_min is null or coalesce(ra.ratings_count, 0) >= p_ratings_count_min)
          and (p_ratings_count_max is null or coalesce(ra.ratings_count, 0) <= p_ratings_count_max)
          and (not p_is_grill or r.is_grill)
          and (not p_is_termorobot or r.is_termorobot)
    ),
    total as (select count(*)::bigint as total_items from source_rows),
    ranked as (
        select sr.*, row_number() over (
            order by
                case when v_sort_by = 'name' and v_sort_dir = 'asc' then lower(sr.name collate "pl-x-icu") end asc,
                case when v_sort_by = 'name' and v_sort_dir = 'desc' then lower(sr.name collate "pl-x-icu") end desc,
                case when v_sort_by = 'author' then (sr.author_username is null)::int end asc,
                case when v_sort_by = 'author' and v_sort_dir = 'asc' then lower(sr.author_username collate "pl-x-icu") end asc,
                case when v_sort_by = 'author' and v_sort_dir = 'desc' then lower(sr.author_username collate "pl-x-icu") end desc,
                case when v_sort_by = 'category' then (sr.category_name is null)::int end asc,
                case when v_sort_by = 'category' and v_sort_dir = 'asc' then lower(sr.category_name collate "pl-x-icu") end asc,
                case when v_sort_by = 'category' and v_sort_dir = 'desc' then lower(sr.category_name collate "pl-x-icu") end desc,
                case when v_sort_by = 'created_at' and v_sort_dir = 'asc' then sr.created_at end asc,
                case when v_sort_by = 'created_at' and v_sort_dir = 'desc' then sr.created_at end desc,
                case when v_sort_by = 'average_rating' then (sr.average_rating is null)::int end asc,
                case when v_sort_by = 'average_rating' and v_sort_dir = 'asc' then sr.average_rating end asc,
                case when v_sort_by = 'average_rating' and v_sort_dir = 'desc' then sr.average_rating end desc,
                case when v_sort_by = 'ratings_count' and v_sort_dir = 'asc' then sr.ratings_count end asc,
                case when v_sort_by = 'ratings_count' and v_sort_dir = 'desc' then sr.ratings_count end desc,
                case when v_sort_by = 'visit_count' and v_sort_dir = 'asc' then sr.visit_count end asc,
                case when v_sort_by = 'visit_count' and v_sort_dir = 'desc' then sr.visit_count end desc,
                sr.id asc
        ) as rn from source_rows sr
    ),
    page_rows as (
        select rk.* from ranked rk
        where rk.rn > v_offset and rk.rn <= v_offset + v_page_size
    )
    select pr.id, pr.name, pr.author_id, pr.author_username, au.email::text,
        pr.category_name, pr.created_at, pr.average_rating, pr.ratings_count,
        pr.visit_count, pr.is_grill, pr.is_termorobot, t.total_items
    from total t
    left join page_rows pr on true
    left join auth.users au on au.id = pr.author_id
    order by pr.rn nulls last;
end;
$$;

drop function if exists public.admin_get_recipes_page_v2(
    bigint, integer, text, text, bigint, text, text, bigint[], boolean, date, date,
    numeric, numeric, bigint, bigint, boolean, boolean
);

create function public.admin_get_recipes_page_v2(
    p_page_number bigint default 1,
    p_page_size integer default 25,
    p_sort_by text default 'created_at',
    p_sort_dir text default 'desc',
    p_recipe_id bigint default null,
    p_name text default null,
    p_author text default null,
    p_category_ids bigint[] default null,
    p_include_uncategorized boolean default false,
    p_created_from date default null,
    p_created_to date default null,
    p_rating_min numeric default null,
    p_rating_max numeric default null,
    p_ratings_count_min bigint default null,
    p_ratings_count_max bigint default null,
    p_is_grill boolean default false,
    p_is_termorobot boolean default false
)
returns table (
    id bigint, name text, variant_name text, active_variant_count integer,
    author_id uuid, author_username text, author_email text, category_name text,
    created_at timestamptz, average_rating numeric, ratings_count bigint,
    visit_count bigint, is_grill boolean, is_termorobot boolean, total_items bigint
)
language sql security definer set search_path = public, auth, extensions
set row_security = off
as $$
    with rows as (
        select r.id, r.name, r.variant_name,
            (select count(*)::integer from public.recipes rv
             where rv.recipe_family_id = r.recipe_family_id and rv.deleted_at is null) active_variant_count,
            r.user_id author_id, p.username author_username, au.email::text author_email,
            c.name category_name, r.created_at,
            (select round(avg(rr.rating)::numeric, 1) from public.recipe_ratings rr where rr.recipe_id = r.id) average_rating,
            (select count(*)::bigint from public.recipe_ratings rr where rr.recipe_id = r.id) ratings_count,
            (select count(*)::bigint from public.recipe_detail_visits v where v.recipe_id = r.id) visit_count,
            r.is_grill, r.is_termorobot
        from public.recipes r
        left join public.profiles p on p.id = r.user_id
        left join auth.users au on au.id = r.user_id
        left join public.categories c on c.id = r.category_id
        where r.visibility = 'PUBLIC' and r.deleted_at is null
          and (p_recipe_id is null or r.id = p_recipe_id)
          and (p_name is null or r.name ilike '%' || p_name || '%')
          and (p_author is null or coalesce(p.username, '') ilike '%' || p_author || '%'
               or coalesce(au.email::text, '') ilike '%' || p_author || '%')
          and (p_category_ids is null and not p_include_uncategorized
               or r.category_id = any(p_category_ids)
               or (p_include_uncategorized and r.category_id is null))
          and (p_created_from is null or r.created_at >= p_created_from::timestamp)
          and (p_created_to is null or r.created_at < (p_created_to + 1)::timestamp)
          and (not p_is_grill or r.is_grill)
          and (not p_is_termorobot or r.is_termorobot)
        order by
            case when lower(coalesce(p_sort_by, 'created_at')) = 'visit_count' and lower(coalesce(p_sort_dir, 'desc')) = 'asc'
                then (select count(*)::bigint from public.recipe_detail_visits v where v.recipe_id = r.id) end asc,
            case when lower(coalesce(p_sort_by, 'created_at')) = 'visit_count' and lower(coalesce(p_sort_dir, 'desc')) <> 'asc'
                then (select count(*)::bigint from public.recipe_detail_visits v where v.recipe_id = r.id) end desc,
            case when lower(coalesce(p_sort_by, 'created_at')) = 'name' and lower(coalesce(p_sort_dir, 'desc')) = 'asc' then r.name end asc,
            case when lower(coalesce(p_sort_by, 'created_at')) = 'name' and lower(coalesce(p_sort_dir, 'desc')) <> 'asc' then r.name end desc,
            case when lower(coalesce(p_sort_by, 'created_at')) <> 'name' and lower(coalesce(p_sort_by, 'created_at')) <> 'visit_count' and lower(coalesce(p_sort_dir, 'desc')) = 'asc' then r.created_at end asc,
            case when lower(coalesce(p_sort_by, 'created_at')) <> 'name' and lower(coalesce(p_sort_by, 'created_at')) <> 'visit_count' and lower(coalesce(p_sort_dir, 'desc')) <> 'asc' then r.created_at end desc,
            r.id asc
    ), counted as (
        select rows.*, count(*) over()::bigint total_items from rows
    )
    select * from counted
    offset greatest(coalesce(p_page_number, 1) - 1, 0) * least(greatest(coalesce(p_page_size, 25), 1), 100)
    limit least(greatest(coalesce(p_page_size, 25), 1), 100);
$$;

revoke all on function public.admin_get_recipes_page(
    bigint, integer, text, text, bigint, text, text, bigint[], boolean, date, date,
    numeric, numeric, bigint, bigint, boolean, boolean
) from public, anon, authenticated;
grant execute on function public.admin_get_recipes_page(
    bigint, integer, text, text, bigint, text, text, bigint[], boolean, date, date,
    numeric, numeric, bigint, bigint, boolean, boolean
) to service_role;

revoke all on function public.admin_get_recipes_page_v2(
    bigint, integer, text, text, bigint, text, text, bigint[], boolean, date, date,
    numeric, numeric, bigint, bigint, boolean, boolean
) from public, anon, authenticated;
grant execute on function public.admin_get_recipes_page_v2(
    bigint, integer, text, text, bigint, text, text, bigint[], boolean, date, date,
    numeric, numeric, bigint, bigint, boolean, boolean
) to service_role;

do $$
declare
    v_signature text;
begin
    foreach v_signature in array array[
        'public.admin_get_recipes_page(bigint,integer,text,text,bigint,text,text,bigint[],boolean,date,date,numeric,numeric,bigint,bigint,boolean,boolean)',
        'public.admin_get_recipes_page_v2(bigint,integer,text,text,bigint,text,text,bigint[],boolean,date,date,numeric,numeric,bigint,bigint,boolean,boolean)'
    ]
    loop
        if has_function_privilege('anon', v_signature, 'execute')
           or has_function_privilege('authenticated', v_signature, 'execute')
           or not has_function_privilege('service_role', v_signature, 'execute') then
            raise exception 'PS-151 admin recipes RPC privilege hardening failed: %', v_signature;
        end if;
    end loop;
end;
$$;
