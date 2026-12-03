-- PS-121: persistent favorite state for owned collections
alter table public.collections
    add column if not exists is_favorite boolean not null default false;

comment on column public.collections.is_favorite is
    'whether the collection is marked as favorite by its owner';
