alter table public.cookbooks
    add column cover_image_path text null,
    add column cover_recipe_id bigint null references public.recipes(id);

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

    select c.cover_image_path into previous_path
    from public.cookbooks c
    where c.id = p_cookbook_id
    for update;

    update public.cookbooks
    set cover_image_path = p_cover_image_path,
        cover_recipe_id = p_recipe_id
    where id = p_cookbook_id
    returning * into updated_row;

    return jsonb_build_object(
        'previous_cover_image_path', previous_path,
        'cover_image_path', updated_row.cover_image_path,
        'cover_recipe_id', updated_row.cover_recipe_id
    );
end;
$$;

revoke all on function public.admin_set_cookbook_cover(bigint, bigint, text)
    from public, anon, authenticated;
grant execute on function public.admin_set_cookbook_cover(bigint, bigint, text)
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
    ) then
        raise exception 'PS-136 privilege check failed';
    end if;
end;
$$;
