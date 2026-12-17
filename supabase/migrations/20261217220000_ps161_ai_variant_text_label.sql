-- PS-161: trwałe pochodzenie tekstu i ostrzeżenie dietetyczne wariantu AI.

alter table public.recipes
    add column if not exists diet_warning boolean not null default false;

create or replace view public.recipe_details as
select
    r.id, r.user_id, r.name, r.description, r.image_path,
    r.image_origin, r.image_origin_locked,
    r.ingredients, r.steps, r.tips, r.servings, r.prep_time_minutes,
    r.total_time_minutes, r.created_at, r.updated_at, r.deleted_at,
    r.visibility, r.is_termorobot, r.diet_type, r.cuisine, r.difficulty,
    r.is_grill, r.is_air_fryer, r.normalized_ingredients_status,
    r.normalized_ingredients_updated_at, r.search_vector, r.category_id,
    c.name as category_name, r.recipe_family_id, r.variant_name,
    r.is_default, r.sort_order,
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
    (select round(avg(rr.rating)::numeric, 1) from public.recipe_ratings rr where rr.recipe_id = r.id) as average_rating,
    r.text_origin, r.diet_warning
from public.recipes r
left join public.categories c on c.id = r.category_id
where r.deleted_at is null;

grant select on public.recipe_details to authenticated;

-- Zachowaj poprzedni podpis jako obiekt legacy, a nowy podpis przyjmuje polecenie
-- wyłącznie do obliczenia trwałej flagi.
alter function public.create_recipe_variant_from_ai(
    bigint, uuid, boolean, text, text, public.recipe_visibility, text, text, text,
    text[], text, bigint, smallint, smallint, smallint, public.recipe_diet_type,
    public.recipe_cuisine, public.recipe_difficulty, boolean, boolean, boolean
) rename to create_recipe_variant_from_ai_legacy_ps161;

create or replace function public.create_recipe_variant_from_ai(
    p_recipe_id bigint, p_user_id uuid, p_is_admin boolean, p_variant_name text,
    p_family_name text, p_visibility public.recipe_visibility, p_description text,
    p_ingredients_raw text, p_steps_raw text, p_tag_names text[], p_tips_raw text default null,
    p_category_id bigint default null, p_servings smallint default null,
    p_prep_time_minutes smallint default null, p_total_time_minutes smallint default null,
    p_diet_type public.recipe_diet_type default null, p_cuisine public.recipe_cuisine default null,
    p_difficulty public.recipe_difficulty default null, p_is_termorobot boolean default false,
    p_is_grill boolean default false, p_is_air_fryer boolean default false,
    p_instruction text default null
)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare
    v_result jsonb;
    v_recipe_id bigint;
    v_scan_text text;
begin
    if p_instruction is not null and char_length(p_instruction) > 500 then
        raise exception 'Instruction must not exceed 500 characters' using errcode = '22023';
    end if;

    v_result := public.create_recipe_variant_from_ai_legacy_ps161(
        p_recipe_id, p_user_id, p_is_admin, p_variant_name, p_family_name, p_visibility,
        p_description, p_ingredients_raw, p_steps_raw, p_tag_names, p_tips_raw, p_category_id,
        p_servings, p_prep_time_minutes, p_total_time_minutes, p_diet_type, p_cuisine,
        p_difficulty, p_is_termorobot, p_is_grill, p_is_air_fryer
    );
    v_recipe_id := (v_result->>'recipe_id')::bigint;
    v_scan_text := coalesce(p_variant_name, '') || ' ' || coalesce(p_instruction, '');

    update public.recipes
    set text_origin = 'ai',
        diet_warning = v_scan_text ~*
            '(^|[^[:alnum:]_])(celiakia|alergia|laktoza|cukrzyca|bezglutenowy|alergik|cukrzycowy|diabetyk)([^[:alnum:]_]|$)'
            or v_scan_text ~* '(^|[^[:alnum:]_])bez[[:space:]]+glutenu([^[:alnum:]_]|$)'
            or v_scan_text ~* '(^|[^[:alnum:]_])bez[[:space:]]+laktozy([^[:alnum:]_]|$)'
    where id = v_recipe_id and user_id = p_user_id;

    return v_result;
end;
$$;

alter function public.recipe_variants_list(bigint, uuid, boolean)
    rename to recipe_variants_list_legacy_ps161;

create or replace function public.recipe_variants_list(
    p_recipe_id bigint, p_user_id uuid, p_is_admin boolean default false
)
returns table (
    recipe_id bigint, variant_name text, is_default boolean, sort_order integer,
    image_path text, diet_type public.recipe_diet_type, is_termorobot boolean,
    is_grill boolean, is_air_fryer boolean, difficulty public.recipe_difficulty, servings smallint,
    text_origin text, diet_warning boolean
)
language plpgsql security definer set search_path = public
as $$
declare
    v_family_id uuid;
begin
    if not public.recipe_variants_allowed(p_is_admin) then
        raise exception 'Recipe variants feature is disabled' using errcode = 'P0003';
    end if;
    select recipe_family_id into v_family_id from public.recipes
    where id = p_recipe_id and user_id = p_user_id and deleted_at is null;
    if v_family_id is null then return; end if;
    return query
    select r.id, r.variant_name, r.is_default, r.sort_order, r.image_path, r.diet_type,
           r.is_termorobot, r.is_grill, r.is_air_fryer, r.difficulty, r.servings,
           r.text_origin, r.diet_warning
    from public.recipes r
    where r.recipe_family_id = v_family_id and r.user_id = p_user_id and r.deleted_at is null
    order by r.sort_order, r.id;
end;
$$;

revoke all on function public.recipe_variants_list(bigint, uuid, boolean)
    from public, anon, authenticated;
grant execute on function public.recipe_variants_list(bigint, uuid, boolean)
    to service_role;

do $$
begin
    if has_function_privilege('anon', 'public.recipe_variants_list(bigint,uuid,boolean)', 'execute')
       or has_function_privilege('authenticated', 'public.recipe_variants_list(bigint,uuid,boolean)', 'execute')
       or not has_function_privilege('service_role', 'public.recipe_variants_list(bigint,uuid,boolean)', 'execute')
    then
        raise exception 'PS-161 recipe_variants_list privilege hardening failed';
    end if;
end;
$$;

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
                'image_path', r.image_path,
                'image_origin', case
                    when nullif(btrim(r.image_path), '') is not null then r.image_origin
                    else null
                end,
                'text_origin', r.text_origin,
                'diet_warning', r.diet_warning,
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

revoke all on function public.admin_get_cookbook_with_recipes(bigint)
    from public, anon, authenticated;
grant execute on function public.admin_get_cookbook_with_recipes(bigint)
    to service_role;

revoke all on function public.create_recipe_variant_from_ai(
    bigint, uuid, boolean, text, text, public.recipe_visibility, text, text, text,
    text[], text, bigint, smallint, smallint, smallint, public.recipe_diet_type,
    public.recipe_cuisine, public.recipe_difficulty, boolean, boolean, boolean, text
) from public, anon, authenticated;
grant execute on function public.create_recipe_variant_from_ai(
    bigint, uuid, boolean, text, text, public.recipe_visibility, text, text, text,
    text[], text, bigint, smallint, smallint, smallint, public.recipe_diet_type,
    public.recipe_cuisine, public.recipe_difficulty, boolean, boolean, boolean, text
) to service_role;

do $$
begin
    if has_function_privilege(
        'anon',
        'public.create_recipe_variant_from_ai(bigint,uuid,boolean,text,text,public.recipe_visibility,text,text,text,text[],text,bigint,smallint,smallint,smallint,public.recipe_diet_type,public.recipe_cuisine,public.recipe_difficulty,boolean,boolean,boolean,text)',
        'execute'
    ) or has_function_privilege(
        'authenticated',
        'public.create_recipe_variant_from_ai(bigint,uuid,boolean,text,text,public.recipe_visibility,text,text,text,text[],text,bigint,smallint,smallint,smallint,public.recipe_diet_type,public.recipe_cuisine,public.recipe_difficulty,boolean,boolean,boolean,text)',
        'execute'
    ) or not has_function_privilege(
        'service_role',
        'public.create_recipe_variant_from_ai(bigint,uuid,boolean,text,text,public.recipe_visibility,text,text,text,text[],text,bigint,smallint,smallint,smallint,public.recipe_diet_type,public.recipe_cuisine,public.recipe_difficulty,boolean,boolean,boolean,text)',
        'execute'
    ) then
        raise exception 'PS-161 RPC privilege hardening failed';
    end if;
end;
$$;
