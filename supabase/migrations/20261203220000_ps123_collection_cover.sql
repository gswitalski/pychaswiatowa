-- PS-123: persist the recipe selected as a collection cover.
alter table public.collections
    add column if not exists cover_recipe_id bigint
    references public.recipes(id)
    on delete set null;

comment on column public.collections.cover_recipe_id is
    'recipe selected as the collection cover; presentation remains conditional on current access and image';
