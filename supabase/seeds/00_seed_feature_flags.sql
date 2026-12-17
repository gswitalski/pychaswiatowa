-- Local development only. Migrations still insert recipe_variants as disabled,
-- so a fresh production database stays off. This seed turns the flag on after
-- every `supabase db reset`, which also keeps the AI variant assist available.
insert into public.feature_flags (name, mode)
values ('recipe_variants', 'all')
on conflict (name) do update
    set mode = excluded.mode,
        updated_at = now();
