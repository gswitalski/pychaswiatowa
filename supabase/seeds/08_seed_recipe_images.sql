-- seed: recipe images
-- description: sets recipes.image_path to a stable https photo for every seeded dish.
--       Variants share the dish name, so they receive the same address.
-- tables affected: recipes
-- dependencies: 02_seed_recipes.sql, 07_seed_recipe_variants.sql
-- note: idempotent. Addresses are public Unsplash CDN urls, not files in the
--       recipe-images bucket. The app already treats http(s) as a final image url.
--       A storage path already saved on a recipe is left unchanged.
--       Photos are the nearest available food picture, not a studio shot of the dish.

do $$
begin
    if to_regclass('pg_temp.seed_recipe_images') is not null then
        drop table pg_temp.seed_recipe_images;
    end if;
end $$;

create temporary table seed_recipe_images (
    name text primary key,
    image_url text not null unique
);

insert into seed_recipe_images (name, image_url) values
    ('Bigos', 'https://images.unsplash.com/photo-1623428187969-5da2dcea5ebf?auto=format&fit=crop&w=1200&q=80'),
    ('Szarlotka', 'https://images.unsplash.com/photo-1563729784474-d77dbb933a9e?auto=format&fit=crop&w=1200&q=80'),
    ('Rosół', 'https://images.unsplash.com/photo-1529042410759-befb1204b468?auto=format&fit=crop&w=1200&q=80'),
    ('Jajecznica', 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=1200&q=80'),
    ('Pierogi ruskie', 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=80'),
    ('Żurek', 'https://images.unsplash.com/photo-1476718406336-bb5a9690ee2a?auto=format&fit=crop&w=1200&q=80'),
    ('Naleśniki', 'https://images.unsplash.com/photo-1528207776546-365bb710ee93?auto=format&fit=crop&w=1200&q=80'),
    ('Kotlet schabowy', 'https://images.unsplash.com/photo-1626645738196-c2a7c87a8f58?auto=format&fit=crop&w=1200&q=80'),
    ('Gołąbki', 'https://images.unsplash.com/photo-1598103442097-8b74394b95c6?auto=format&fit=crop&w=1200&q=80'),
    ('Sernik na zimno', 'https://images.unsplash.com/photo-1488477181946-6428a0291777?auto=format&fit=crop&w=1200&q=80'),
    ('Kurczak curry', 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=1200&q=80'),
    ('Leniwe pierogi', 'https://images.unsplash.com/photo-1600803907087-f56d462fd26b?auto=format&fit=crop&w=1200&q=80'),
    ('Chłodnik litewski', 'https://images.unsplash.com/photo-1511690743698-d9d85f2fbf38?auto=format&fit=crop&w=1200&q=80'),
    ('Placki ziemniaczane', 'https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=1200&q=80'),
    ('Brownie czekoladowe', 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=1200&q=80'),
    ('Spaghetti carbonara', 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=1200&q=80'),
    ('Ciasto marchewkowe', 'https://images.unsplash.com/photo-1464349095431-e9a21285b5f3?auto=format&fit=crop&w=1200&q=80'),
    ('Shakshuka', 'https://images.unsplash.com/photo-1482049016688-2d3e1b311543?auto=format&fit=crop&w=1200&q=80'),
    ('Smoothie bowl truskawkowe', 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=1200&q=80'),
    ('Risotto z grzybami', 'https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=1200&q=80'),
    ('Zupa pomidorowa', 'https://images.unsplash.com/photo-1547592166-23ac45744acd?auto=format&fit=crop&w=1200&q=80'),
    ('Pierogi z mięsem', 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?auto=format&fit=crop&w=1200&q=80'),
    ('Sałatka grecka', 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1200&q=80'),
    ('Tiramisu', 'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=1200&q=80'),
    ('Omlet francuski', 'https://images.unsplash.com/photo-1476224203421-9ac39bcb3327?auto=format&fit=crop&w=1200&q=80'),
    ('Krupnik', 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=80'),
    ('Paszteciki z mięsem', 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=1200&q=80'),
    ('Sernik pieczony', 'https://images.unsplash.com/photo-1478144592103-25e218a04891?auto=format&fit=crop&w=1200&q=80'),
    ('Racuchy z jabłkami', 'https://images.unsplash.com/photo-1484723091739-30a097e8f929?auto=format&fit=crop&w=1200&q=80'),
    ('Pasta jajeczna', 'https://images.unsplash.com/photo-1496412705862-e0088f16f791?auto=format&fit=crop&w=1200&q=80'),
    ('Gulasz węgierski', 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1200&q=80'),
    ('Kapuśniak', 'https://images.unsplash.com/photo-1505576399279-565b52d4ac71?auto=format&fit=crop&w=1200&q=80'),
    ('Knedle ze śliwkami', 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=1200&q=80'),
    ('Tatar wołowy', 'https://images.unsplash.com/photo-1467003909585-2f8a72700288?auto=format&fit=crop&w=1200&q=80'),
    ('Kopytka', 'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=1200&q=80'),
    ('Tort czekoladowy', 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=1200&q=80'),
    ('Spaghetti bolognese', 'https://images.unsplash.com/photo-1598866594230-a7c12756260f?auto=format&fit=crop&w=1200&q=80'),
    ('Grochówka', 'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=80'),
    ('Drożdżówki z serem', 'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=1200&q=80'),
    ('Zupa ogórkowa', 'https://images.unsplash.com/photo-1511690656952-34342bb7c2f2?auto=format&fit=crop&w=1200&q=80'),
    ('Lasagne', 'https://images.unsplash.com/photo-1551183053-bf91a1d81141?auto=format&fit=crop&w=1200&q=80'),
    ('Cheesecake nowojorski', 'https://images.unsplash.com/photo-1571115177098-24ec42ed204d?auto=format&fit=crop&w=1200&q=80'),
    ('Tom Yum', 'https://images.unsplash.com/photo-1455619452474-d2be8b1e70cd?auto=format&fit=crop&w=1200&q=80'),
    ('Pancakes amerykańskie', 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?auto=format&fit=crop&w=1200&q=80'),
    ('Pad Thai', 'https://images.unsplash.com/photo-1559314809-0d155014e29e?auto=format&fit=crop&w=1200&q=80'),
    ('Hummus klasyczny', 'https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=1200&q=80'),
    ('Ramen domowy', 'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=1200&q=80'),
    ('Panna cotta', 'https://images.unsplash.com/photo-1565958011703-44f9829ba187?auto=format&fit=crop&w=1200&q=80'),
    ('Quesadilla z kurczakiem', 'https://images.unsplash.com/photo-1565299585323-38d6b0865b47?auto=format&fit=crop&w=1200&q=80'),
    ('Smoothie zielone', 'https://images.unsplash.com/photo-1623065422902-30a2d299bbe4?auto=format&fit=crop&w=1200&q=80');

do $$
declare
    simple_user_id uuid := 'c553b8d1-3dbb-488f-b610-97eb6f95d357';
    premium_user_id uuid := '6e2596af-e62a-4be6-93fc-680f8b83dc06';
    updated_count integer;
    missing_names text;
    unknown_names text;
begin
    if not exists (select 1 from auth.users where id = simple_user_id) then
        raise exception 'User simple@pychaswiatowa.pl does not exist';
    end if;

    if not exists (select 1 from auth.users where id = premium_user_id) then
        raise exception 'User premium@pychaswiatowa.pl does not exist';
    end if;

    if to_regclass('public.recipes') is null then
        raise exception 'Table recipes does not exist';
    end if;

    update public.recipes as recipe
    set image_path = seeded.image_url
    from seed_recipe_images as seeded
    where recipe.name = seeded.name
      and recipe.deleted_at is null
      and recipe.user_id in (simple_user_id, premium_user_id)
      and (
          recipe.image_path is null
          or btrim(recipe.image_path) = ''
          or recipe.image_path like 'https://images.unsplash.com/%'
      );

    update public.recipes as recipe
    set image_origin = coalesce(recipe.image_origin, 'significant_modification'),
        image_origin_locked = case
            when recipe.image_origin is null then false
            else recipe.image_origin_locked
        end,
        text_origin = coalesce(recipe.text_origin, 'human')
    from seed_recipe_images as seeded
    where recipe.name = seeded.name
      and recipe.deleted_at is null
      and recipe.user_id in (simple_user_id, premium_user_id)
      and nullif(btrim(coalesce(recipe.image_path, '')), '') is not null
      and (recipe.image_origin is null or recipe.text_origin is null);

    get diagnostics updated_count = row_count;

    select string_agg(seeded.name, ', ' order by seeded.name)
    into missing_names
    from seed_recipe_images as seeded
    where not exists (
        select 1
        from public.recipes as recipe
        where recipe.name = seeded.name
          and recipe.deleted_at is null
          and recipe.user_id in (simple_user_id, premium_user_id)
    );

    if missing_names is not null then
        raise exception 'Brak przepisów dla zdjęć: %', missing_names;
    end if;

    select string_agg(recipe_name, ', ' order by recipe_name)
    into unknown_names
    from (
        select distinct recipe.name as recipe_name
        from public.recipes as recipe
        where recipe.user_id in (simple_user_id, premium_user_id)
          and recipe.deleted_at is null
          and not exists (
              select 1
              from seed_recipe_images as seeded
              where seeded.name = recipe.name
          )
    ) as missing_recipes;

    if unknown_names is not null then
        raise exception 'Przepisy seeda bez zdjęcia: %', unknown_names;
    end if;

    if exists (
        select 1
        from public.recipes as recipe
        where recipe.user_id in (simple_user_id, premium_user_id)
          and recipe.deleted_at is null
          and (recipe.image_path is null or btrim(recipe.image_path) = '')
    ) then
        raise exception 'Część przepisów seeda nadal nie ma zdjęcia';
    end if;

    raise notice 'Ustawiono zdjęcia dla % wierszy przepisów.', updated_count;
end $$;

drop table if exists seed_recipe_images;
