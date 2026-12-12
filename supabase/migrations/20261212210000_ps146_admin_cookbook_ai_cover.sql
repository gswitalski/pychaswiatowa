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
           cover_recipe_id = null
     where id = p_cookbook_id
     returning * into updated_row;

    return jsonb_build_object(
        'previous_cover_image_path', previous_path,
        'cover_image_path', updated_row.cover_image_path,
        'title_color', updated_row.title_color,
        'cover_recipe_id', updated_row.cover_recipe_id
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
        'public.admin_set_cookbook_ai_cover(bigint, text, text)',
        'execute'
    ) or has_function_privilege(
        'authenticated',
        'public.admin_set_cookbook_ai_cover(bigint, text, text)',
        'execute'
    ) then
        raise exception 'PS-146 privilege check failed';
    end if;
end;
$$;
