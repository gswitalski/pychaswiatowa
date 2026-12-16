-- PS-156: store image and text origin metadata and backfill existing rows.

alter table public.recipes
    add column if not exists image_origin text,
    add column if not exists image_origin_locked boolean not null default false,
    add column if not exists text_origin text;

alter table public.cookbooks
    add column if not exists cover_image_origin text,
    add column if not exists cover_image_origin_locked boolean not null default false;

comment on column public.recipes.image_origin is
    'Origin of the recipe image: photography, significant_modification, or full_visualization; null means no origin.';
comment on column public.recipes.image_origin_locked is
    'Whether the recipe image origin is locked.';
comment on column public.recipes.text_origin is
    'Origin of recipe text, including human and future AI values; null means no origin.';
comment on column public.cookbooks.cover_image_origin is
    'Origin of the cookbook cover image: photography, significant_modification, or full_visualization; null means no origin.';
comment on column public.cookbooks.cover_image_origin_locked is
    'Whether the cookbook cover image origin is locked.';

-- The recipes trigger set_updated_at changes updated_at for every UPDATE. Disable
-- only that trigger while preserving the recipe-family guard and its deleted_at
-- protection. The migration changes only the new columns.
alter table public.recipes disable trigger set_updated_at;
do $$
begin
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
exception
    when others then
        perform set_config('app.recipe_family_sync', 'off', true);
        raise;
end;
$$;
-- Deferred constraint trigger recipe_family_check_default stays pending after
-- the backfill. ALTER TABLE cannot run until those events fire.
set constraints all immediate;
alter table public.recipes enable trigger set_updated_at;

update public.cookbooks
set cover_image_origin = case
        when cover_recipe_id is null then 'full_visualization'
        else 'significant_modification'
    end,
    cover_image_origin_locked = cover_recipe_id is null
where cover_image_origin is null
  and nullif(btrim(coalesce(cover_image_path, '')), '') is not null;

update public.cookbooks
set cover_image_origin_locked = false
where cover_image_origin is null
  and cover_image_origin_locked is distinct from false;
