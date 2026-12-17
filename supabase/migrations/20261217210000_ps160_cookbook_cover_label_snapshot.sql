-- PS-160: snapshot the recipe image origin when a cookbook cover is set.

create or replace function public.admin_set_cookbook_cover(
    p_cookbook_id bigint,
    p_recipe_id bigint,
    p_cover_image_path text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    previous_path text;
    updated_row public.cookbooks%rowtype;
    source_origin text;
    source_origin_locked boolean;
begin
    if nullif(btrim(coalesce(p_cover_image_path, '')), '') is null then
        raise exception 'VALIDATION_ERROR: Cover image path cannot be empty';
    end if;

    if not exists (
        select 1 from public.cookbooks where id = p_cookbook_id
    ) then
        raise exception 'NOT_FOUND: Cookbook not found';
    end if;

    if not exists (
        select 1
        from public.cookbook_recipes cr
        join public.recipes r on r.id = cr.recipe_id
        where cr.cookbook_id = p_cookbook_id
          and cr.recipe_id = p_recipe_id
          and r.deleted_at is null
          and r.visibility = 'PUBLIC'
          and nullif(btrim(r.image_path), '') is not null
    ) then
        raise exception 'CONFLICT: Recipe cannot be used as cookbook cover';
    end if;

    select c.cover_image_path
      into previous_path
      from public.cookbooks c
     where c.id = p_cookbook_id
     for update;

    select r.image_origin, r.image_origin_locked
      into source_origin, source_origin_locked
      from public.recipes r
     where r.id = p_recipe_id;

    update public.cookbooks
       set cover_image_path = p_cover_image_path,
           cover_recipe_id = p_recipe_id,
           cover_image_origin = source_origin,
           cover_image_origin_locked = coalesce(source_origin_locked, false)
     where id = p_cookbook_id
     returning * into updated_row;

    return jsonb_build_object(
        'previous_cover_image_path', previous_path,
        'cover_image_path', updated_row.cover_image_path,
        'cover_recipe_id', updated_row.cover_recipe_id,
        'cover_image_origin', updated_row.cover_image_origin,
        'cover_image_origin_locked', updated_row.cover_image_origin_locked
    );
end;
$$;

revoke all on function public.admin_set_cookbook_cover(bigint, bigint, text)
    from public, anon, authenticated;
grant execute on function public.admin_set_cookbook_cover(bigint, bigint, text)
    to service_role;

create or replace function public.admin_set_cookbook_ai_cover(
    p_cookbook_id bigint,
    p_cover_image_path text,
    p_title_color text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    previous_path text;
    updated_row public.cookbooks%rowtype;
begin
    if nullif(btrim(coalesce(p_cover_image_path, '')), '') is null
       or p_title_color !~ '^#[0-9A-Fa-f]{6}$' then
        raise exception 'VALIDATION_ERROR: Invalid AI cover data';
    end if;

    select c.cover_image_path
      into previous_path
      from public.cookbooks c
     where c.id = p_cookbook_id
     for update;

    if not found then
        raise exception 'NOT_FOUND: Cookbook not found';
    end if;

    update public.cookbooks
       set cover_image_path = p_cover_image_path,
           title_color = upper(p_title_color),
           cover_recipe_id = null,
           cover_image_origin = 'full_visualization',
           cover_image_origin_locked = true
     where id = p_cookbook_id
     returning * into updated_row;

    return jsonb_build_object(
        'previous_cover_image_path', previous_path,
        'cover_image_path', updated_row.cover_image_path,
        'title_color', updated_row.title_color,
        'cover_recipe_id', updated_row.cover_recipe_id,
        'cover_image_origin', updated_row.cover_image_origin,
        'cover_image_origin_locked', updated_row.cover_image_origin_locked
    );
end;
$$;

revoke all on function public.admin_set_cookbook_ai_cover(bigint, text, text)
    from public, anon, authenticated;
grant execute on function public.admin_set_cookbook_ai_cover(bigint, text, text)
    to service_role;

do $$
begin
    if has_function_privilege(
        'anon',
        'public.admin_set_cookbook_cover(bigint, bigint, text)',
        'execute'
    ) or has_function_privilege(
        'authenticated',
        'public.admin_set_cookbook_cover(bigint, bigint, text)',
        'execute'
    ) or has_function_privilege(
        'anon',
        'public.admin_set_cookbook_ai_cover(bigint, text, text)',
        'execute'
    ) or has_function_privilege(
        'authenticated',
        'public.admin_set_cookbook_ai_cover(bigint, text, text)',
        'execute'
    ) then
        raise exception 'PS-160 privilege check failed';
    end if;
end;
$$;

update public.cookbooks c
   set cover_image_origin = case
           when c.cover_recipe_id is null then 'full_visualization'
           when not exists (
               select 1 from public.recipes r where r.id = c.cover_recipe_id
           ) then 'significant_modification'
           when nullif(btrim(coalesce((
               select r.image_path
               from public.recipes r
               where r.id = c.cover_recipe_id
           ), '')), '') is null then 'significant_modification'
           else (
               select r.image_origin
               from public.recipes r
               where r.id = c.cover_recipe_id
           )
       end,
       cover_image_origin_locked = case
           when c.cover_recipe_id is null then true
           when not exists (
               select 1 from public.recipes r where r.id = c.cover_recipe_id
           ) then false
           when nullif(btrim(coalesce((
               select r.image_path
               from public.recipes r
               where r.id = c.cover_recipe_id
           ), '')), '') is null then false
           else coalesce((
               select r.image_origin_locked
               from public.recipes r
               where r.id = c.cover_recipe_id
           ), false)
       end
 where nullif(btrim(coalesce(c.cover_image_path, '')), '') is not null
   and c.cover_image_origin is null;
