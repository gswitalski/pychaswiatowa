-- PS-156 integration assertions. Run after `supabase db reset` with psql.
-- Disable stays inside the transaction so ROLLBACK restores the trigger.
begin;
alter table public.recipes disable trigger set_updated_at;

do $$
declare
    recipe_with_image bigint;
    recipe_without_image bigint;
    recipe_private bigint;
    recipe_deleted bigint;
    cookbook_with_recipe bigint;
    cookbook_without_recipe bigint;
    cookbook_without_cover bigint;
    original_updated_at timestamptz;
    original_deleted_at timestamptz;
    original_name text;
    original_visibility text;
begin
    select id, updated_at, deleted_at, name, visibility::text
    into recipe_with_image, original_updated_at, original_deleted_at, original_name, original_visibility
    from public.recipes
    where nullif(btrim(image_path), '') is not null
    limit 1;

    select id into recipe_without_image
    from public.recipes
    where id <> recipe_with_image
    limit 1;

    if recipe_with_image is null or recipe_without_image is null then
        raise exception 'PS-156 fixtures require recipes with and without images';
    end if;

    select id into recipe_private
    from public.recipes
    where id not in (recipe_with_image, recipe_without_image)
    limit 1;
    select id into recipe_deleted
    from public.recipes
    where id not in (recipe_with_image, recipe_without_image, recipe_private)
      and not is_default
    limit 1;

    update public.recipes
    set image_path = '  https://fixture.example/image.jpg  ',
        image_origin = null,
        image_origin_locked = true,
        text_origin = null
    where id = recipe_with_image;

    update public.recipes
    set image_path = ' ',
        image_origin = null,
        image_origin_locked = false,
        text_origin = null
    where id = recipe_without_image;

    perform set_config('app.recipe_family_sync', 'on', true);
    update public.recipes
    set image_path = 'https://fixture.example/private.jpg',
        image_origin = null,
        image_origin_locked = true,
        text_origin = null
    where id = recipe_private;
    update public.recipes
    set deleted_at = now(),
        image_path = 'https://fixture.example/deleted.jpg',
        image_origin = null,
        image_origin_locked = true,
        text_origin = null
    where id = recipe_deleted;
    perform set_config('app.recipe_family_sync', 'off', true);

    select id into cookbook_with_recipe from public.cookbooks limit 1;
    select id into cookbook_without_recipe from public.cookbooks where id <> cookbook_with_recipe limit 1;
    select id into cookbook_without_cover from public.cookbooks where id <> cookbook_with_recipe and id <> cookbook_without_recipe limit 1;

    update public.cookbooks
    set cover_image_path = 'https://fixture.example/copied.jpg',
        cover_recipe_id = recipe_deleted,
        cover_image_origin = null,
        cover_image_origin_locked = true
    where id = cookbook_with_recipe;

    update public.cookbooks
    set cover_image_path = 'https://fixture.example/generated.jpg',
        cover_recipe_id = null,
        cover_image_origin = null,
        cover_image_origin_locked = false
    where id = cookbook_without_recipe;

    update public.cookbooks
    set cover_image_path = ' ',
        cover_recipe_id = recipe_with_image,
        cover_image_origin = null,
        cover_image_origin_locked = true
    where id = cookbook_without_cover;

    select updated_at, name, visibility::text
    into original_updated_at, original_name, original_visibility
    from public.recipes
    where id = recipe_with_image;

    perform set_config('app.recipe_family_sync', 'on', true);
    update public.recipes
    set text_origin = 'human'
    where text_origin is null;
    update public.recipes
    set image_origin = 'significant_modification',
        image_origin_locked = false
    where image_origin is null
      and nullif(btrim(coalesce(image_path, '')), '') is not null;
    perform set_config('app.recipe_family_sync', 'off', true);
    update public.cookbooks
    set cover_image_origin = case when cover_recipe_id is null
        then 'full_visualization' else 'significant_modification' end,
        cover_image_origin_locked = cover_recipe_id is null
    where cover_image_origin is null
      and nullif(btrim(coalesce(cover_image_path, '')), '') is not null;
    update public.cookbooks
    set cover_image_origin_locked = false
    where cover_image_origin is null
      and cover_image_origin_locked is distinct from false;

    if (select image_origin from public.recipes where id = recipe_with_image) <> 'significant_modification'
       or (select image_origin_locked from public.recipes where id = recipe_with_image)
       or (select text_origin from public.recipes where id = recipe_with_image) <> 'human' then
        raise exception 'PS-156 image/text backfill failed';
    end if;

    if (select image_origin from public.recipes where id = recipe_without_image) is not null
       or (select image_origin_locked from public.recipes where id = recipe_without_image)
       or (select text_origin from public.recipes where id = recipe_without_image) <> 'human' then
        raise exception 'PS-156 blank image rule failed';
    end if;

    if (select image_origin from public.recipes where id = recipe_deleted) <> 'significant_modification'
       or (select text_origin from public.recipes where id = recipe_deleted) <> 'human' then
        raise exception 'PS-156 deleted/private rule failed';
    end if;

    if (select cover_image_origin from public.cookbooks where id = cookbook_with_recipe) <> 'significant_modification'
       or (select cover_image_origin_locked from public.cookbooks where id = cookbook_with_recipe) then
        raise exception 'PS-156 copied cover rule failed';
    end if;
    if (select cover_image_origin from public.cookbooks where id = cookbook_without_recipe) <> 'full_visualization'
       or not (select cover_image_origin_locked from public.cookbooks where id = cookbook_without_recipe) then
        raise exception 'PS-156 generated cover rule failed';
    end if;
    if (select cover_image_origin from public.cookbooks where id = cookbook_without_cover) is not null
       or (select cover_image_origin_locked from public.cookbooks where id = cookbook_without_cover) then
        raise exception 'PS-156 blank cover rule failed: id %, origin %, locked %',
            cookbook_without_cover,
            (select cover_image_origin from public.cookbooks where id = cookbook_without_cover),
            (select cover_image_origin_locked from public.cookbooks where id = cookbook_without_cover);
    end if;

    -- Existing labels and locks survive reruns; clearing a label re-applies the rule.
    update public.recipes
    set image_origin = 'photography',
        image_origin_locked = true
    where id = recipe_with_image;
    update public.recipes
    set image_origin = 'significant_modification',
        image_origin_locked = false
    where image_origin is null
      and nullif(btrim(coalesce(image_path, '')), '') is not null;
    if (select image_origin from public.recipes where id = recipe_with_image) <> 'photography'
       or not (select image_origin_locked from public.recipes where id = recipe_with_image) then
        raise exception 'PS-156 rerun overwrote an intentional label';
    end if;

    if (select updated_at from public.recipes where id = recipe_with_image) <> original_updated_at
       or (select name from public.recipes where id = recipe_with_image) <> original_name
       or (select visibility::text from public.recipes where id = recipe_with_image) <> original_visibility then
        raise exception 'PS-156 changed protected recipe fields';
    end if;
end;
$$;

do $$
begin
    if exists (
        select 1
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'collections'
          and column_name in ('image_origin', 'image_origin_locked', 'text_origin')
    ) then
        raise exception 'PS-156 added origin columns to collections';
    end if;
end;
$$;

set constraints all immediate;
alter table public.recipes enable trigger set_updated_at;
rollback;
