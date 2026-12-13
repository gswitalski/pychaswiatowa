-- PS-152: ostatnio odwiedzone i najczęściej odwiedzane przepisy zalogowanego użytkownika.
-- Agregacja po całej historii wejść (recipe_detail_visits) z grupowaniem po rodzinie
-- przepisu; dostęp i wariant docelowy karty wyznacza RPC. Wywoływane wyłącznie
-- przez service_role (p_user_id pochodzi z JWT sprawdzonego w Edge Function).

create or replace function public.get_recently_visited_recipes(
    p_user_id uuid,
    p_recent_limit integer default 4,
    p_frequent_limit integer default 4
)
returns table (
    bucket text,
    rank integer,
    id bigint,
    name text,
    image_path text,
    category_id bigint,
    category_name text,
    visibility public.recipe_visibility,
    is_owner boolean,
    is_termorobot boolean,
    is_grill boolean,
    is_air_fryer boolean,
    variant_name text,
    active_variant_count integer
)
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_column
begin
    if p_user_id is null
        or p_recent_limit is null or p_recent_limit < 1 or p_recent_limit > 8
        or p_frequent_limit is null or p_frequent_limit < 1 or p_frequent_limit > 8 then
        raise exception 'Invalid recently visited recipes arguments' using errcode = '22023';
    end if;

    return query
    with visits as (
        select
            r.recipe_family_id as family_id,
            v.id as visit_id,
            v.visited_at,
            v.recipe_id,
            row_number() over (
                partition by r.recipe_family_id
                order by v.visited_at desc, v.id desc
            ) as rn,
            count(*) over (partition by r.recipe_family_id) as visit_count,
            min(r.id) over (partition by r.recipe_family_id) as first_recipe_id
        from public.recipe_detail_visits v
        join public.recipes r on r.id = v.recipe_id
        where v.visitor_user_id = p_user_id
          and v.visitor_kind = 'user'
    ),
    families as (
        select
            vis.family_id,
            vis.visit_id as last_visit_id,
            vis.visited_at as last_visited_at,
            vis.recipe_id as last_recipe_id,
            vis.visit_count,
            vis.first_recipe_id
        from visits vis
        where vis.rn = 1
    ),
    cards as (
        select
            fam.family_id,
            fam.last_visit_id,
            fam.last_visited_at,
            fam.visit_count,
            fam.first_recipe_id,
            card.card_id,
            card.card_name,
            card.card_image_path,
            card.card_category_id,
            card.card_category_name,
            card.card_visibility,
            card.card_is_owner,
            card.card_is_termorobot,
            card.card_is_grill,
            card.card_is_air_fryer,
            card.card_variant_name,
            card.card_active_variant_count
        from families fam
        cross join lateral (
            select
                r2.id as card_id,
                r2.name as card_name,
                r2.image_path as card_image_path,
                r2.category_id as card_category_id,
                cat.name as card_category_name,
                r2.visibility as card_visibility,
                (r2.user_id = p_user_id) as card_is_owner,
                r2.is_termorobot as card_is_termorobot,
                r2.is_grill as card_is_grill,
                r2.is_air_fryer as card_is_air_fryer,
                r2.variant_name as card_variant_name,
                (
                    select count(*)::integer
                    from public.recipes a
                    where a.recipe_family_id = fam.family_id
                      and a.deleted_at is null
                ) as card_active_variant_count
            from public.recipes r2
            left join public.categories cat on cat.id = r2.category_id
            where r2.recipe_family_id = fam.family_id
              and r2.deleted_at is null
              and (r2.user_id = p_user_id or r2.visibility = 'PUBLIC')
            order by (r2.id = fam.last_recipe_id) desc,
                     r2.is_default desc,
                     r2.sort_order asc,
                     r2.id asc
            limit 1
        ) card
    ),
    recent_ranked as (
        select
            c.*,
            row_number() over (
                order by c.last_visited_at desc, c.last_visit_id desc
            )::integer as rk
        from cards c
    ),
    recent_sel as (
        select * from recent_ranked rr where rr.rk <= p_recent_limit
    ),
    frequent_ranked as (
        select
            c.*,
            row_number() over (
                order by c.visit_count desc,
                         c.last_visited_at desc,
                         c.last_visit_id desc,
                         c.first_recipe_id asc
            )::integer as rk
        from cards c
        where not exists (
            select 1 from recent_sel rs where rs.family_id = c.family_id
        )
    ),
    frequent_sel as (
        select * from frequent_ranked fr where fr.rk <= p_frequent_limit
    )
    select
        s.bucket_name,
        s.rk,
        s.card_id,
        s.card_name,
        s.card_image_path,
        s.card_category_id,
        s.card_category_name,
        s.card_visibility,
        s.card_is_owner,
        s.card_is_termorobot,
        s.card_is_grill,
        s.card_is_air_fryer,
        s.card_variant_name,
        s.card_active_variant_count
    from (
        select 'recent'::text as bucket_name, rs.rk, rs.card_id, rs.card_name,
               rs.card_image_path, rs.card_category_id, rs.card_category_name,
               rs.card_visibility, rs.card_is_owner, rs.card_is_termorobot,
               rs.card_is_grill, rs.card_is_air_fryer, rs.card_variant_name,
               rs.card_active_variant_count
        from recent_sel rs
        union all
        select 'frequent'::text, fs.rk, fs.card_id, fs.card_name,
               fs.card_image_path, fs.card_category_id, fs.card_category_name,
               fs.card_visibility, fs.card_is_owner, fs.card_is_termorobot,
               fs.card_is_grill, fs.card_is_air_fryer, fs.card_variant_name,
               fs.card_active_variant_count
        from frequent_sel fs
    ) s
    order by s.bucket_name desc, s.rk asc;
end;
$$;

revoke all on function public.get_recently_visited_recipes(uuid, integer, integer)
    from public, anon, authenticated;
grant execute on function public.get_recently_visited_recipes(uuid, integer, integer)
    to service_role;

do $$
begin
    if has_function_privilege(
        'anon',
        'public.get_recently_visited_recipes(uuid,integer,integer)',
        'EXECUTE'
    ) or has_function_privilege(
        'authenticated',
        'public.get_recently_visited_recipes(uuid,integer,integer)',
        'EXECUTE'
    ) then
        raise exception 'PS-152 RPC must not be executable by anon or authenticated';
    end if;

    if not has_function_privilege(
        'service_role',
        'public.get_recently_visited_recipes(uuid,integer,integer)',
        'EXECUTE'
    ) then
        raise exception 'PS-152 RPC must be executable by service_role';
    end if;
end;
$$;
