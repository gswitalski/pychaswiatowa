# Database Seeds

This directory contains SQL seed files that populate the database with sample data for development and testing.

## Seed Files

Seeds are executed in alphabetical/numerical order during `supabase db reset`:

1. **`00_seed_dictionaries.sql`** - System dictionaries (categories)
2. **`01_seed_users.sql`** - Test users with credentials
3. **`02_seed_recipes.sql`** - Sample recipes for test users
4. **`03_seed_collections.sql`** - Sample collections with recipes
5. **`04_seed_plan_recipes.sql`** - Sample "My Plan" items for test user
6. **`05_seed_normalized_ingredients.sql`** - Normalized ingredients for seeded recipes
7. **`06_update_normalized_ingredients_status.sql`** - Marks normalized recipes as READY
8. **`07_seed_recipe_variants.sql`** - Extra variants of four public recipes
9. **`08_seed_recipe_images.sql`** - HTTPS photos for every seeded dish
10. **`09_seed_admin_recipes_and_cookbooks.sql`** - 50 public admin recipes, photos, and 3 cookbooks

## Seed Details

### 04_seed_plan_recipes.sql (NEW)

**Purpose**: Seeds the "My Plan" feature with sample recipes for the test user.

**User**: simple@pychaswiatowa.pl (ID: `c553b8d1-3dbb-488f-b610-97eb6f95d357`)

**Recipes Added**: ~7-10 recipes including:
- **Bigos** (PUBLIC, Danie główne)
- **Szarlotka** (SHARED, Deser)
- **Pierogi ruskie** (SHARED, Danie główne)
- **Kotlet schabowy** (SHARED, Danie główne)
- **Sernik na zimno** (PRIVATE, Deser)
- **Jajecznica** (PUBLIC, Śniadanie)
- **Kurczak curry** (SHARED, Danie główne)
- **Gołąbki** (PUBLIC, Danie główne) - if exists
- **Rosół** (PRIVATE, Zupa) - if exists

**Mix**:
- 3 PUBLIC recipes (accessible to all)
- 4 SHARED recipes (accessible to owner and shared users)
- 2 PRIVATE recipes (accessible only to owner)
- Various categories: Danie główne, Deser, Śniadanie, Zupa

**Features**:
- Idempotent: Can be run multiple times safely (uses `ON CONFLICT DO NOTHING`)
- Clears existing plan before inserting
- Only inserts recipes that exist in the database
- Validates user and table existence before running

## How to Use

### Apply All Seeds

```bash
supabase db reset
```

This will:
1. Recreate the database
2. Apply all migrations
3. Run all seed files in order

### Apply Single Seed Manually

```bash
# Method 1: Via Docker
Get-Content "supabase/seeds/04_seed_plan_recipes.sql" | docker exec -i supabase_db_pychaswiatowa psql -U postgres

# Method 2: Via psql (if connected)
psql -U postgres -f supabase/seeds/04_seed_plan_recipes.sql
```

### Verify Seed Results

```sql
-- Check plan items count
SELECT COUNT(*) FROM plan_recipes WHERE user_id = 'c553b8d1-3dbb-488f-b610-97eb6f95d357';

-- View plan with recipe details
SELECT 
    pr.recipe_id,
    r.name,
    r.visibility,
    c.name as category,
    pr.added_at
FROM plan_recipes pr
JOIN recipes r ON r.id = pr.recipe_id
LEFT JOIN categories c ON c.id = r.category_id
WHERE pr.user_id = 'c553b8d1-3dbb-488f-b610-97eb6f95d357'
ORDER BY pr.added_at;
```

## Test User Credentials

Wszystkie konta używają hasła: `12345678`.

### simple@pychaswiatowa.pl
- **Email**: simple@pychaswiatowa.pl
- **User ID**: c553b8d1-3dbb-488f-b610-97eb6f95d357
- **Rola**: user
- **Username**: Simple User
- **Recipes**: ~50+ recipes (various visibility levels)
- **Collections**: ~4 collections
- **Plan**: ~7-10 recipes (after seed)

### premium@pychaswiatowa.pl
- **Email**: premium@pychaswiatowa.pl
- **User ID**: 6e2596af-e62a-4be6-93fc-680f8b83dc06
- **Rola**: premium
- **Username**: Premium User
- **Recipes**: ~10 recipes
- **Collections**: None
- **Plan**: Empty (not seeded)

### admin@pychaswiatowa.pl
- **Email**: admin@pychaswiatowa.pl
- **User ID**: bda00f70-6f98-4a57-9da5-2f824ab9d302
- **Rola**: admin
- **Username**: Admin
- **Recipes**: 50 public recipes, each with an Unsplash photo and normalized ingredients marked READY
- **Cookbooks**: 3 published, unpromoted books with 10 admin recipes each (20 recipes stay outside every book)

### 07_seed_recipe_variants.sql

**Purpose**: Adds extra variants to four public recipes, so later variant stories have groups of different sizes. Lasagne belongs to premium@pychaswiatowa.pl. Gołąbki, Bigos and Brownie czekoladowe belong to simple@pychaswiatowa.pl.

**Recipes** (additional variants on top of the existing one):

- **Lasagne** +1 — Klasyczna (domyślny), Wegetariańska
- **Gołąbki** +2 — Mięsne (domyślny), Wegetariańskie, Z termorobota
- **Bigos** +3 — Klasyczny (domyślny), Wegetariański, Z grzybami, Z termorobota
- **Brownie czekoladowe** +4 — Klasyczne (domyślny), Bezglutenowe, Wegańskie, Z orzechami, Z termorobota

Each extra variant has its own description, ingredients, steps and classification (`diet_type`, cuisine, difficulty, servings, times, termorobot). The original recipe stays the default. Collections and the meal plan are unchanged. The `recipe_variants` feature flag stays disabled.

Idempotent: a variant that already exists is skipped. The base name changes only while it is still „Wariant podstawowy”. Classification on the base is filled only when `diet_type` is null.

### 08_seed_recipe_images.sql

**Purpose**: Gives every seeded recipe a photo. Runs after recipe variants, because extra variants are inserted with an empty `image_path`.

**Coverage**: all 50 base recipes of `simple@` and `premium@`, plus their extra variants. A variant keeps the same `name` as the dish, so Lasagne, Gołąbki, Bigos and Brownie czekoladowe share one photo per dish.

**Storage**: `recipes.image_path` stores a public `https://images.unsplash.com/...` address. No file is uploaded to the `recipe-images` bucket. Cards, detail, collections and the meal plan already display an `http(s)` path as the image itself.

**Idempotent**: running the file again refreshes those Unsplash addresses. A recipe whose `image_path` already points at the storage bucket is left unchanged. The seed fails if a seeded dish has no photo mapping, or a mapping has no recipe.

### 09_seed_admin_recipes_and_cookbooks.sql

**Purpose**: Gives `admin@pychaswiatowa.pl` a catalog for the cookbook screens. The account previously had no recipes and no cookbooks.

**Recipes**: 50 new public dishes owned by admin (`bda00f70-6f98-4a57-9da5-2f824ab9d302`). Each row has a description, ingredients, steps, a category, an Unsplash `image_path`, and normalized ingredients with status `READY`. Names do not repeat the simple or premium catalog.

**Cookbooks** (published, not promoted; subtitle, title color, and a cover taken from the first recipe photo):

- **Poranne śniadania** — 10 breakfasts. Cover: Owsianka z jabłkiem i cynamonem.
- **Domowy obiad** — 10 mains. Cover: Kotlety mielone.
- **Słodki stół** — 10 desserts. Cover: Budyń waniliowy z malinami.

The other 20 recipes (soups, sides, snacks, bread, drinks) are not placed in any cookbook.

**Idempotent**: running the file again keeps the 50 recipes public, refreshes Unsplash photos, rewrites normalized ingredients as READY, and restores the three books to published and not promoted. A cookbook cover that already points at the storage bucket is left unchanged. The seed fails if the admin does not end up with 50 public photographed recipes or three books of 10.

## Adding New Seeds

To add a new seed file:

1. Create file with numeric prefix: `05_seed_<name>.sql`
2. Add validation checks (user exists, table exists, etc.)
3. Make it idempotent (use `ON CONFLICT`, `IF NOT EXISTS`, or clear before insert)
4. Add NOTICE/RAISE messages for feedback
5. Update this README with details

## Notes

- Seeds run after migrations
- Seeds should be idempotent for `supabase db reset`
- Use `ON CONFLICT DO NOTHING` for unique constraints
- Always validate prerequisites (users, tables, etc.)
- Log success/failure with NOTICE/RAISE statements

