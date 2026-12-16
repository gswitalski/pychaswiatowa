-- PS-157: image-origin validation, generator lock and one-step image restore.

create table if not exists public.recipe_image_snapshots (
    recipe_id bigint primary key references public.recipes(id) on delete cascade,
    image_path text,
    image_origin text,
    image_origin_locked boolean not null default false,
    created_at timestamptz not null default now(),
    expires_at timestamptz not null default (now() + interval '10 minutes')
);

alter table public.recipe_image_snapshots enable row level security;

drop view if exists public.recipe_details;
create view public.recipe_details as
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
     where rv.recipe_family_id = r.recipe_family_id and rv.deleted_at is null)
        as active_variant_count,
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

alter function public.update_recipe_with_tags(
    bigint, uuid, text, text, bigint, text, text, text[], boolean,
    public.recipe_visibility, text, boolean, smallint, boolean, boolean, boolean,
    smallint, boolean, smallint, boolean, public.recipe_diet_type, boolean,
    public.recipe_cuisine, boolean, public.recipe_difficulty, boolean, boolean,
    boolean, text, boolean, boolean, boolean
) rename to update_recipe_with_tags_legacy_ps157;

-- Legacy privileges are hardened by the wrapper's SECURITY DEFINER owner.

create function public.update_recipe_with_tags(
    p_recipe_id bigint, p_user_id uuid, p_name text default null,
    p_description text default null, p_category_id bigint default null,
    p_ingredients_raw text default null, p_steps_raw text default null,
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
    p_update_is_air_fryer boolean default false, p_image_origin text default null,
    p_update_image_origin boolean default false
) returns bigint
language plpgsql security definer set search_path = public
as $$
declare
    v_recipe public.recipes%rowtype;
    v_recipe_id bigint;
begin
    select * into v_recipe
    from public.recipes
    where id = p_recipe_id and user_id = p_user_id and deleted_at is null
    for update;
    if not found then
        raise exception 'Recipe with ID % not found or access denied', p_recipe_id
            using errcode = 'P0002';
    end if;

    if p_update_image_origin then
        if p_image_origin is null and v_recipe.image_path is not null then
            raise exception 'Image origin is required while an image exists'
                using errcode = 'P0001';
        end if;
        if p_image_origin is not null and p_image_origin not in
            ('photography', 'significant_modification', 'full_visualization') then
            raise exception 'Invalid image origin' using errcode = 'P0001';
        end if;
        if v_recipe.image_origin_locked
            and p_image_origin is distinct from v_recipe.image_origin then
            raise exception 'Locked image origin cannot be changed'
                using errcode = 'P0009';
        end if;
    end if;

    v_recipe_id := public.update_recipe_with_tags_legacy_ps157(
        p_recipe_id, p_user_id, p_name, p_description, p_category_id,
        p_ingredients_raw, p_steps_raw, p_tag_names, p_update_tags, p_visibility,
        p_image_path, p_update_category, p_servings, p_update_servings,
        p_is_termorobot, p_update_is_termorobot, p_prep_time_minutes,
        p_update_prep_time, p_total_time_minutes, p_update_total_time,
        p_diet_type, p_update_diet_type, p_cuisine, p_update_cuisine,
        p_difficulty, p_update_difficulty, p_is_grill, p_update_is_grill,
        p_tips_raw, p_update_tips, p_is_air_fryer, p_update_is_air_fryer
    );

    if p_update_image_origin then
        update public.recipes
        set image_origin = p_image_origin,
            image_origin_locked = false
        where id = v_recipe_id and user_id = p_user_id and deleted_at is null;
    end if;
    return v_recipe_id;
end;
$$;

do $$
declare v_oid oid;
begin
    select p.oid into v_oid
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'update_recipe_with_tags'
      and array_length(p.proargtypes, 1) = 34;
    if v_oid is null then raise exception 'PS-157 update RPC was not created'; end if;
    execute format('revoke all on function %s from public, anon, authenticated', v_oid::regprocedure);
    execute format('grant execute on function %s to service_role', v_oid::regprocedure);
    if has_function_privilege('anon', v_oid, 'execute')
       or has_function_privilege('authenticated', v_oid, 'execute')
    then raise exception 'PS-157 RPC privilege hardening failed'; end if;
end;
$$;

create or replace function public.save_recipe_image_snapshot(
    p_recipe_id bigint, p_user_id uuid
) returns boolean language plpgsql security definer set search_path = public as $$
declare v_recipe public.recipes%rowtype;
begin
    select * into v_recipe from public.recipes
    where id = p_recipe_id and user_id = p_user_id and deleted_at is null
    for update;
    if not found then raise exception 'Recipe not found' using errcode = 'P0002'; end if;
    insert into public.recipe_image_snapshots(
        recipe_id, image_path, image_origin, image_origin_locked, created_at, expires_at
    ) values (
        v_recipe.id, v_recipe.image_path, v_recipe.image_origin,
        v_recipe.image_origin_locked, now(), now() + interval '10 minutes'
    )
    on conflict (recipe_id) do update set
        image_path = excluded.image_path,
        image_origin = excluded.image_origin,
        image_origin_locked = excluded.image_origin_locked,
        created_at = excluded.created_at,
        expires_at = excluded.expires_at;
    return true;
end;
$$;

create or replace function public.restore_recipe_image(
    p_recipe_id bigint, p_user_id uuid
) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_snapshot public.recipe_image_snapshots%rowtype;
begin
    perform 1 from public.recipes
    where id = p_recipe_id and user_id = p_user_id and deleted_at is null
    for update;
    if not found then raise exception 'Recipe not found' using errcode = 'P0002'; end if;
    select * into v_snapshot from public.recipe_image_snapshots
    where recipe_id = p_recipe_id and expires_at >= now()
    for update;
    if not found then
        delete from public.recipe_image_snapshots where recipe_id = p_recipe_id;
        raise exception 'No restorable image snapshot' using errcode = 'P0009';
    end if;
    update public.recipes set
        image_path = v_snapshot.image_path,
        image_origin = v_snapshot.image_origin,
        image_origin_locked = v_snapshot.image_origin_locked,
        updated_at = now()
    where id = p_recipe_id and user_id = p_user_id and deleted_at is null;
    delete from public.recipe_image_snapshots where recipe_id = p_recipe_id;
    return jsonb_build_object(
        'id', p_recipe_id,
        'image_path', v_snapshot.image_path,
        'image_origin', v_snapshot.image_origin,
        'image_origin_locked', v_snapshot.image_origin_locked
    );
end;
$$;

create or replace function public.admin_classify_recipe_image(
    p_recipe_id bigint, p_image_origin text
) returns jsonb language plpgsql security definer set search_path = public as $$
declare v_locked boolean;
begin
    if p_image_origin is null or p_image_origin not in
        ('photography', 'significant_modification', 'full_visualization') then
        raise exception 'Invalid image origin' using errcode = 'P0001';
    end if;
    select image_origin_locked into v_locked from public.recipes
    where id = p_recipe_id and visibility = 'PUBLIC' and deleted_at is null
    for update;
    if not found then
        raise exception 'Public recipe not found' using errcode = 'P0002';
    end if;
    update public.recipes set image_origin = p_image_origin, updated_at = now()
    where id = p_recipe_id and visibility = 'PUBLIC' and deleted_at is null;
    return jsonb_build_object(
        'recipe_id', p_recipe_id,
        'image_origin', p_image_origin,
        'image_origin_locked', coalesce(v_locked, false)
    );
end;
$$;

do $$
declare v_name text; v_args text;
begin
    for v_name, v_args in
        select p.proname, pg_get_function_identity_arguments(p.oid)
        from pg_proc p join pg_namespace n on n.oid = p.pronamespace
        where n.nspname = 'public' and p.proname in
            ('save_recipe_image_snapshot', 'restore_recipe_image', 'admin_classify_recipe_image')
    loop
        execute format('revoke all on function public.%I(%s) from public, anon, authenticated', v_name, v_args);
        execute format('grant execute on function public.%I(%s) to service_role', v_name, v_args);
    end loop;
end;
$$;

