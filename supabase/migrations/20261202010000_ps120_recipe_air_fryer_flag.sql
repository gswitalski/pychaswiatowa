-- PS-120: independent air-fryer flag on recipe variants.

alter table public.recipes
    add column if not exists is_air_fryer boolean not null default false;

-- Keep the existing recipe_details contract additive.
drop view if exists public.recipe_details;
create view public.recipe_details as
select
    r.id, r.user_id, r.name, r.description, r.image_path, r.ingredients, r.steps, r.tips,
    r.servings, r.prep_time_minutes, r.total_time_minutes, r.created_at, r.updated_at,
    r.deleted_at, r.visibility, r.is_termorobot, r.diet_type, r.cuisine, r.difficulty,
    r.is_grill, r.is_air_fryer, r.normalized_ingredients_status,
    r.normalized_ingredients_updated_at, r.search_vector, r.category_id,
    c.name as category_name, r.recipe_family_id, r.variant_name, r.is_default, r.sort_order,
    (select count(*)::integer from public.recipes rv
     where rv.recipe_family_id = r.recipe_family_id and rv.deleted_at is null) as active_variant_count,
    coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name) order by t.name)
        from public.tags t join public.recipe_tags rt on rt.tag_id = t.id
        where rt.recipe_id = r.id), '[]'::jsonb) as tags,
    coalesce((select jsonb_agg(jsonb_build_object('id', col.id, 'name', col.name) order by col.name)
        from public.collections col join public.recipe_collections rc on rc.collection_id = col.id
        where rc.recipe_id = r.id), '[]'::jsonb) as collections,
    coalesce((select array_agg(t.id order by t.name) from public.tags t join public.recipe_tags rt on rt.tag_id = t.id
        where rt.recipe_id = r.id), array[]::bigint[]) as tag_ids,
    coalesce((select array_agg(col.id order by col.name) from public.collections col join public.recipe_collections rc on rc.collection_id = col.id
        where rc.recipe_id = r.id), array[]::bigint[]) as collection_ids,
    (select count(*)::integer from public.recipe_ratings rr where rr.recipe_id = r.id) as ratings_count,
    (select round(avg(rr.rating)::numeric, 1) from public.recipe_ratings rr where rr.recipe_id = r.id) as average_rating
from public.recipes r
left join public.categories c on c.id = r.category_id
where r.deleted_at is null;
grant select on public.recipe_details to authenticated;

alter function public.create_recipe_with_tags(
    uuid, text, text, bigint, text, text, text[], public.recipe_visibility,
    smallint, boolean, smallint, smallint, public.recipe_diet_type,
    public.recipe_cuisine, public.recipe_difficulty, boolean, text
) rename to create_recipe_with_tags_legacy;

alter function public.update_recipe_with_tags(
    bigint, uuid, text, text, bigint, text, text, text[], boolean,
    public.recipe_visibility, text, boolean, smallint, boolean, boolean, boolean,
    smallint, boolean, smallint, boolean, public.recipe_diet_type, boolean,
    public.recipe_cuisine, boolean, public.recipe_difficulty, boolean, boolean,
    boolean, text, boolean
) rename to update_recipe_with_tags_legacy_ps120;

alter function public.create_recipe_variant_from_ai(
    bigint, uuid, boolean, text, text, public.recipe_visibility, text, text, text,
    text[], text, bigint, smallint, smallint, smallint, public.recipe_diet_type,
    public.recipe_cuisine, public.recipe_difficulty, boolean, boolean
) rename to create_recipe_variant_from_ai_legacy;

revoke all on function public.create_recipe_with_tags_legacy(
    uuid,text,text,bigint,text,text,text[],public.recipe_visibility,smallint,boolean,
    smallint,smallint,public.recipe_diet_type,public.recipe_cuisine,public.recipe_difficulty,boolean,text
) from public,anon,authenticated;
grant execute on function public.create_recipe_with_tags_legacy(
    uuid,text,text,bigint,text,text,text[],public.recipe_visibility,smallint,boolean,
    smallint,smallint,public.recipe_diet_type,public.recipe_cuisine,public.recipe_difficulty,boolean,text
) to service_role;
revoke all on function public.update_recipe_with_tags_legacy_ps120(
    bigint,uuid,text,text,bigint,text,text,text[],boolean,public.recipe_visibility,text,boolean,
    smallint,boolean,boolean,boolean,smallint,boolean,smallint,boolean,public.recipe_diet_type,
    boolean,public.recipe_cuisine,boolean,public.recipe_difficulty,boolean,boolean,boolean,text,boolean
) from public,anon,authenticated;
grant execute on function public.update_recipe_with_tags_legacy_ps120(
    bigint,uuid,text,text,bigint,text,text,text[],boolean,public.recipe_visibility,text,boolean,
    smallint,boolean,boolean,boolean,smallint,boolean,smallint,boolean,public.recipe_diet_type,
    boolean,public.recipe_cuisine,boolean,public.recipe_difficulty,boolean,boolean,boolean,text,boolean
) to service_role;
revoke all on function public.create_recipe_variant_from_ai_legacy(
    bigint,uuid,boolean,text,text,public.recipe_visibility,text,text,text,text[],text,bigint,
    smallint,smallint,smallint,public.recipe_diet_type,public.recipe_cuisine,public.recipe_difficulty,boolean,boolean
) from public,anon,authenticated;
grant execute on function public.create_recipe_variant_from_ai_legacy(
    bigint,uuid,boolean,text,text,public.recipe_visibility,text,text,text,text[],text,bigint,
    smallint,smallint,smallint,public.recipe_diet_type,public.recipe_cuisine,public.recipe_difficulty,boolean,boolean
) to service_role;

-- New create overload: the established RPC remains available for old clients.
create or replace function public.create_recipe_with_tags(
    p_user_id uuid, p_name text, p_description text, p_category_id bigint,
    p_ingredients_raw text, p_steps_raw text, p_tag_names text[],
    p_visibility public.recipe_visibility default 'PRIVATE',
    p_servings smallint default null, p_is_termorobot boolean default false,
    p_prep_time_minutes smallint default null, p_total_time_minutes smallint default null,
    p_diet_type public.recipe_diet_type default null, p_cuisine public.recipe_cuisine default null,
    p_difficulty public.recipe_difficulty default null, p_is_grill boolean default false,
    p_tips_raw text default null, p_is_air_fryer boolean default false
)
returns bigint language plpgsql security definer set search_path = public
as $$
declare v_recipe_id bigint;
begin
    v_recipe_id := public.create_recipe_with_tags_legacy(
        p_user_id, p_name, p_description, p_category_id, p_ingredients_raw, p_steps_raw,
        p_tag_names, p_visibility, p_servings, p_is_termorobot, p_prep_time_minutes,
        p_total_time_minutes, p_diet_type, p_cuisine, p_difficulty, p_is_grill, p_tips_raw
    );
    update public.recipes set is_air_fryer = p_is_air_fryer where id = v_recipe_id;
    return v_recipe_id;
end;
$$;

revoke all on function public.create_recipe_with_tags(
    uuid,text,text,bigint,text,text,text[],public.recipe_visibility,smallint,boolean,smallint,smallint,
    public.recipe_diet_type,public.recipe_cuisine,public.recipe_difficulty,boolean,text,boolean
) from public,anon,authenticated;
grant execute on function public.create_recipe_with_tags(
    uuid,text,text,bigint,text,text,text[],public.recipe_visibility,smallint,boolean,smallint,smallint,
    public.recipe_diet_type,public.recipe_cuisine,public.recipe_difficulty,boolean,text,boolean
) to service_role;

-- New update overload preserves the partial-update semantics of the established RPC.
create or replace function public.update_recipe_with_tags(
    p_recipe_id bigint, p_user_id uuid, p_name text default null, p_description text default null,
    p_category_id bigint default null, p_ingredients_raw text default null, p_steps_raw text default null,
    p_tag_names text[] default null, p_update_tags boolean default false,
    p_visibility public.recipe_visibility default null, p_image_path text default null,
    p_update_category boolean default false, p_servings smallint default null,
    p_update_servings boolean default false, p_is_termorobot boolean default null,
    p_update_is_termorobot boolean default false, p_prep_time_minutes smallint default null,
    p_update_prep_time boolean default false, p_total_time_minutes smallint default null,
    p_update_total_time boolean default false, p_diet_type public.recipe_diet_type default null,
    p_update_diet_type boolean default false, p_cuisine public.recipe_cuisine default null,
    p_update_cuisine boolean default false, p_difficulty public.recipe_difficulty default null,
    p_update_difficulty boolean default false, p_is_grill boolean default null,
    p_update_is_grill boolean default false, p_tips_raw text default null,
    p_update_tips boolean default false, p_is_air_fryer boolean default null,
    p_update_is_air_fryer boolean default false
)
returns bigint language plpgsql security definer set search_path = public
as $$
declare v_recipe_id bigint;
begin
    v_recipe_id := public.update_recipe_with_tags_legacy_ps120(
        p_recipe_id, p_user_id, p_name, p_description, p_category_id, p_ingredients_raw,
        p_steps_raw, p_tag_names, p_update_tags, p_visibility, p_image_path, p_update_category,
        p_servings, p_update_servings, p_is_termorobot, p_update_is_termorobot,
        p_prep_time_minutes, p_update_prep_time, p_total_time_minutes, p_update_total_time,
        p_diet_type, p_update_diet_type, p_cuisine, p_update_cuisine, p_difficulty,
        p_update_difficulty, p_is_grill, p_update_is_grill, p_tips_raw, p_update_tips
    );
    if p_update_is_air_fryer then
        update public.recipes set is_air_fryer = p_is_air_fryer where id = v_recipe_id and user_id = p_user_id;
    end if;
    return v_recipe_id;
end;
$$;

revoke all on function public.update_recipe_with_tags(
    bigint,uuid,text,text,bigint,text,text,text[],boolean,public.recipe_visibility,text,boolean,smallint,
    boolean,boolean,boolean,smallint,boolean,smallint,boolean,public.recipe_diet_type,boolean,
    public.recipe_cuisine,boolean,public.recipe_difficulty,boolean,boolean,boolean,text,boolean,boolean,boolean
) from public,anon,authenticated;
grant execute on function public.update_recipe_with_tags(
    bigint,uuid,text,text,bigint,text,text,text[],boolean,public.recipe_visibility,text,boolean,smallint,
    boolean,boolean,boolean,smallint,boolean,smallint,boolean,public.recipe_diet_type,boolean,
    public.recipe_cuisine,boolean,public.recipe_difficulty,boolean,boolean,boolean,text,boolean,boolean,boolean
) to service_role;

-- AI variant overload: the existing function creates the row, then this additive
-- parameter applies the form state without changing the model contract.
create or replace function public.create_recipe_variant_from_ai(
    p_recipe_id bigint, p_user_id uuid, p_is_admin boolean, p_variant_name text,
    p_family_name text, p_visibility public.recipe_visibility, p_description text,
    p_ingredients_raw text, p_steps_raw text, p_tag_names text[], p_tips_raw text default null,
    p_category_id bigint default null, p_servings smallint default null,
    p_prep_time_minutes smallint default null, p_total_time_minutes smallint default null,
    p_diet_type public.recipe_diet_type default null, p_cuisine public.recipe_cuisine default null,
    p_difficulty public.recipe_difficulty default null, p_is_termorobot boolean default false,
    p_is_grill boolean default false, p_is_air_fryer boolean default false
)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare v_result jsonb; v_recipe_id bigint;
begin
    v_result := public.create_recipe_variant_from_ai_legacy(
        p_recipe_id, p_user_id, p_is_admin, p_variant_name, p_family_name, p_visibility,
        p_description, p_ingredients_raw, p_steps_raw, p_tag_names, p_tips_raw, p_category_id,
        p_servings, p_prep_time_minutes, p_total_time_minutes, p_diet_type, p_cuisine,
        p_difficulty, p_is_termorobot, p_is_grill
    );
    v_recipe_id := (v_result->>'recipe_id')::bigint;
    update public.recipes set is_air_fryer = p_is_air_fryer where id = v_recipe_id and user_id = p_user_id;
    return v_result;
end;
$$;

drop function if exists public.recipe_variants_list(bigint, uuid, boolean);
create function public.recipe_variants_list(
    p_recipe_id bigint, p_user_id uuid, p_is_admin boolean default false
)
returns table (
    recipe_id bigint, variant_name text, is_default boolean, sort_order integer,
    image_path text, diet_type public.recipe_diet_type, is_termorobot boolean,
    is_grill boolean, is_air_fryer boolean, difficulty public.recipe_difficulty, servings smallint
)
language plpgsql security definer set search_path = public
as $$
declare v_family_id uuid;
begin
    if not public.recipe_variants_allowed(p_is_admin) then
        raise exception 'Recipe variants feature is disabled' using errcode = 'P0003';
    end if;
    select recipe_family_id into v_family_id from public.recipes
    where id = p_recipe_id and user_id = p_user_id and deleted_at is null;
    if v_family_id is null then return; end if;
    return query
    select r.id, r.variant_name, r.is_default, r.sort_order, r.image_path, r.diet_type,
           r.is_termorobot, r.is_grill, r.is_air_fryer, r.difficulty, r.servings
    from public.recipes r
    where r.recipe_family_id = v_family_id and r.user_id = p_user_id and r.deleted_at is null
    order by r.sort_order, r.id;
end;
$$;

-- The variant-copy RPC needs no new argument: copy the source value, empty is false.
create or replace function public.create_recipe_variant(
    p_recipe_id bigint, p_user_id uuid, p_variant_name text,
    p_source_recipe_id bigint default null, p_is_admin boolean default false
)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
    v_family public.recipe_families%rowtype; v_source public.recipes%rowtype;
    v_recipe_id bigint; v_name text := btrim(p_variant_name);
begin
    if not public.recipe_variants_allowed(p_is_admin) then raise exception 'Recipe variants feature is disabled' using errcode = 'P0003'; end if;
    if char_length(v_name) < 1 or char_length(v_name) > 150 then raise exception 'Variant name must contain 1 to 150 characters' using errcode = '22023'; end if;
    select f.* into v_family from public.recipe_families f join public.recipes r on r.recipe_family_id=f.id
    where r.id=p_recipe_id and r.user_id=p_user_id and r.deleted_at is null for update;
    if not found then raise exception 'Recipe not found' using errcode = 'P0002'; end if;
    if (select count(*) from public.recipes where recipe_family_id=v_family.id and deleted_at is null) >= 10 then raise exception 'Variant limit reached' using errcode = 'P0009'; end if;
    if exists (select 1 from public.recipes where recipe_family_id=v_family.id and deleted_at is null and lower(variant_name)=lower(v_name)) then raise exception 'Variant name already exists' using errcode = '23505'; end if;
    if p_source_recipe_id is not null then
        select * into v_source from public.recipes where id=p_source_recipe_id and recipe_family_id=v_family.id and user_id=p_user_id and deleted_at is null;
        if not found then raise exception 'Source recipe not found' using errcode = 'P0002'; end if;
    else
        select * into v_source from public.recipes where id=p_recipe_id;
    end if;
    insert into public.recipes (
        user_id,name,description,category_id,ingredients,steps,tips,image_path,servings,
        is_termorobot,prep_time_minutes,total_time_minutes,diet_type,cuisine,difficulty,
        is_grill,is_air_fryer,visibility,recipe_family_id,variant_name,is_default,sort_order
    ) values (
        p_user_id,v_family.name,case when p_source_recipe_id is null then null else v_source.description end,
        case when p_source_recipe_id is null then null else v_source.category_id end,
        case when p_source_recipe_id is null then '[]'::jsonb else v_source.ingredients end,
        case when p_source_recipe_id is null then '[]'::jsonb else v_source.steps end,
        case when p_source_recipe_id is null then '[]'::jsonb else v_source.tips end,null,
        case when p_source_recipe_id is null then null else v_source.servings end,
        case when p_source_recipe_id is null then false else v_source.is_termorobot end,
        case when p_source_recipe_id is null then null else v_source.prep_time_minutes end,
        case when p_source_recipe_id is null then null else v_source.total_time_minutes end,
        case when p_source_recipe_id is null then null else v_source.diet_type end,
        case when p_source_recipe_id is null then null else v_source.cuisine end,
        case when p_source_recipe_id is null then null else v_source.difficulty end,
        case when p_source_recipe_id is null then false else v_source.is_grill end,
        case when p_source_recipe_id is null then false else v_source.is_air_fryer end,
        v_family.visibility,v_family.id,v_name,false,
        coalesce((select max(sort_order)+1 from public.recipes where recipe_family_id=v_family.id and deleted_at is null),0)
    ) returning id into v_recipe_id;
    if p_source_recipe_id is not null then
        insert into public.recipe_tags(recipe_id,tag_id) select v_recipe_id,tag_id from public.recipe_tags where recipe_id=p_source_recipe_id;
    end if;
    return jsonb_build_object('recipe_id',v_recipe_id,'source_image_path',case when p_source_recipe_id is not null then v_source.image_path else null end,'image_warning',null);
end;
$$;

do $$
declare v_name text; v_args text;
begin
    for v_name, v_args in select p.proname, pg_get_function_identity_arguments(p.oid)
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('recipe_variants_list','create_recipe_variant','create_recipe_variant_from_ai')
    loop
        execute format('revoke all on function public.%I(%s) from public, anon, authenticated',v_name,v_args);
        execute format('grant execute on function public.%I(%s) to service_role',v_name,v_args);
    end loop;
end;
$$;

do $$
begin
    if has_function_privilege('anon','public.recipe_variants_list(bigint,uuid,boolean)','execute')
       or has_function_privilege('authenticated','public.recipe_variants_list(bigint,uuid,boolean)','execute')
       or not has_function_privilege('service_role','public.recipe_variants_list(bigint,uuid,boolean)','execute')
    then raise exception 'PS-120 recipe_variants_list privilege hardening failed'; end if;
end;
$$;

alter function public.get_recipes_list(
    uuid, text, integer, integer, text, text, bigint, bigint[], text, boolean,
    public.recipe_diet_type, public.recipe_cuisine, public.recipe_difficulty, boolean, boolean
) rename to get_recipes_list_legacy_ps120;

create function public.get_recipes_list(
    p_user_id uuid, p_view text default 'owned', p_page integer default 1,
    p_limit integer default 20, p_sort_field text default 'created_at',
    p_sort_direction text default 'desc', p_category_id bigint default null,
    p_tag_ids bigint[] default null, p_search text default null,
    p_termorobot boolean default null, p_diet_type public.recipe_diet_type default null,
    p_cuisine public.recipe_cuisine default null, p_difficulty public.recipe_difficulty default null,
    p_grill boolean default null, p_air_fryer boolean default null,
    p_group_variants boolean default false
)
returns table (
    id bigint, name text, image_path text, created_at timestamptz, visibility public.recipe_visibility,
    is_owner boolean, in_my_collections boolean, in_my_plan boolean, author_id uuid,
    author_username text, category_id bigint, category_name text, servings smallint,
    is_termorobot boolean, prep_time_minutes smallint, total_time_minutes smallint,
    diet_type public.recipe_diet_type, cuisine public.recipe_cuisine, difficulty public.recipe_difficulty,
    is_grill boolean, is_air_fryer boolean, variant_name text, active_variant_count integer,
    matching_variant_count integer, matching_variant_names text[], matching_variant_overflow integer,
    total_count bigint
)
language sql security definer set search_path = public
as $$
with accessible as (
    select r.*, case when p_group_variants then coalesce(r.recipe_family_id::text,'recipe:'||r.id::text)
        else 'recipe:'||r.id::text end as family_key
    from public.recipes r
    where r.deleted_at is null
      and ((p_view='owned' and r.user_id=p_user_id) or
           (p_view='my_recipes' and (r.user_id=p_user_id or
             (r.visibility='PUBLIC' and exists (
                 select 1 from public.recipe_collections rc join public.collections c on c.id=rc.collection_id
                 where rc.recipe_id=r.id and c.user_id=p_user_id)))))
), matching as (
    select a.*, count(*) over(partition by a.family_key)::integer as matching_count,
           row_number() over(partition by a.family_key order by a.is_default desc,a.sort_order asc,a.id asc) as representative_rank
    from accessible a
    where (p_category_id is null or a.category_id=p_category_id)
      and (p_tag_ids is null or array(select rt.tag_id from public.recipe_tags rt where rt.recipe_id=a.id) @> p_tag_ids)
      and (p_search is null or a.name ilike '%'||p_search||'%' or
           (lower(trim(a.variant_name)) not in ('wariant podstawowy','podstawowa') and a.variant_name ilike '%'||p_search||'%'))
      and (p_termorobot is null or a.is_termorobot=p_termorobot)
      and (p_diet_type is null or a.diet_type=p_diet_type)
      and (p_cuisine is null or a.cuisine=p_cuisine)
      and (p_difficulty is null or a.difficulty=p_difficulty)
      and (p_grill is null or a.is_grill=p_grill)
      and (p_air_fryer is null or a.is_air_fryer=p_air_fryer)
), counts as (
    select family_key,count(*)::integer as active_count from accessible group by family_key
), groups as (
    select m.*,c.active_count,count(*) over() as total_count from matching m join counts c using(family_key)
    where m.representative_rank=1
)
select g.id,g.name,g.image_path,g.created_at,g.visibility,g.user_id=p_user_id,
       exists(select 1 from public.recipe_collections rc join public.collections c on c.id=rc.collection_id
              where rc.recipe_id=g.id and c.user_id=p_user_id),
       exists(select 1 from public.plan_recipes pr where pr.recipe_id=g.id and pr.user_id=p_user_id),
       g.user_id,p.username,g.category_id,cat.name,g.servings,g.is_termorobot,
       g.prep_time_minutes,g.total_time_minutes,g.diet_type,g.cuisine,g.difficulty,
       g.is_grill,g.is_air_fryer,g.variant_name,g.active_count,g.matching_count,
       (select array_agg(x.variant_name order by x.sort_order,x.id) from (
           select trim(m2.variant_name) variant_name,m2.sort_order,m2.id from matching m2
           where m2.family_key=g.family_key and nullif(trim(m2.variant_name),'') is not null
           order by m2.sort_order,m2.id limit 10) x),
       0,g.total_count
from groups g left join public.profiles p on p.id=g.user_id left join public.categories cat on cat.id=g.category_id
order by
    case when lower(p_sort_direction)='asc' and p_sort_field='name' then g.name end asc,
    case when lower(p_sort_direction)<>'asc' and p_sort_field='name' then g.name end desc,
    case when lower(p_sort_direction)='asc' and p_sort_field<>'name' then g.created_at end asc,
    case when lower(p_sort_direction)<>'asc' and p_sort_field<>'name' then g.created_at end desc,g.id desc
limit greatest(p_limit,0) offset greatest((p_page-1)*p_limit,0);
$$;

revoke all on function public.get_recipes_list(
    uuid,text,integer,integer,text,text,bigint,bigint[],text,boolean,
    public.recipe_diet_type,public.recipe_cuisine,public.recipe_difficulty,boolean,boolean,boolean
) from public,anon,authenticated;
grant execute on function public.get_recipes_list(
    uuid,text,integer,integer,text,text,bigint,bigint[],text,boolean,
    public.recipe_diet_type,public.recipe_cuisine,public.recipe_difficulty,boolean,boolean,boolean
) to service_role;

do $$
begin
    if has_function_privilege('anon','public.get_recipes_list(uuid,text,integer,integer,text,text,bigint,bigint[],text,boolean,public.recipe_diet_type,public.recipe_cuisine,public.recipe_difficulty,boolean,boolean,boolean)','execute')
       or has_function_privilege('authenticated','public.get_recipes_list(uuid,text,integer,integer,text,text,bigint,bigint[],text,boolean,public.recipe_diet_type,public.recipe_cuisine,public.recipe_difficulty,boolean,boolean,boolean)','execute')
       or not has_function_privilege('service_role','public.get_recipes_list(uuid,text,integer,integer,text,text,bigint,bigint[],text,boolean,public.recipe_diet_type,public.recipe_cuisine,public.recipe_difficulty,boolean,boolean,boolean)','execute')
    then raise exception 'PS-120 get_recipes_list privilege hardening failed'; end if;
end;
$$;
