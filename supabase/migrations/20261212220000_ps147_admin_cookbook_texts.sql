create or replace function public.admin_update_cookbook_texts(
    p_cookbook_id bigint,
    p_subtitle text,
    p_description text,
    p_expected_subtitle text,
    p_expected_description text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    current_row public.cookbooks%rowtype;
begin
    select *
      into current_row
      from public.cookbooks
     where id = p_cookbook_id
     for update;

    if not found then
        raise exception 'NOT_FOUND: Cookbook not found';
    end if;

    if current_row.subtitle <> p_expected_subtitle
       or current_row.description <> p_expected_description then
        raise exception 'CONFLICT: Cookbook texts changed';
    end if;

    update public.cookbooks
       set subtitle = p_subtitle,
           description = p_description
     where id = p_cookbook_id
     returning * into current_row;

    return public.admin_get_cookbook_with_recipes(p_cookbook_id);
end;
$$;

revoke all on function public.admin_update_cookbook_texts(bigint, text, text, text, text)
    from public, anon, authenticated;
grant execute on function public.admin_update_cookbook_texts(bigint, text, text, text, text)
    to service_role;

do $$
begin
    if has_function_privilege(
        'anon',
        'public.admin_update_cookbook_texts(bigint, text, text, text, text)',
        'execute'
    ) or has_function_privilege(
        'authenticated',
        'public.admin_update_cookbook_texts(bigint, text, text, text, text)',
        'execute'
    ) then
        raise exception 'PS-147 privilege check failed';
    end if;
end;
$$;
