alter table public.cookbooks
    add column subtitle text not null default '',
    add column title_color text not null default '#FFFFFF',
    add constraint cookbooks_subtitle_length_check
        check (char_length(subtitle) <= 150),
    add constraint cookbooks_title_color_format_check
        check (title_color ~ '^#[0-9A-Fa-f]{6}$');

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

do $$
begin
    if has_function_privilege(
        'anon',
        'public.admin_get_cookbook_with_recipes(bigint)',
        'execute'
    )
    or has_function_privilege(
        'authenticated',
        'public.admin_get_cookbook_with_recipes(bigint)',
        'execute'
    ) then
        raise exception 'PS-137 privilege check failed';
    end if;
end;
$$;
