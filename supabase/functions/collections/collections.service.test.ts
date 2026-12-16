import { assertEquals, assertRejects } from 'jsr:@std/assert@1';
import { groupRecipeListCandidates } from '../_shared/recipe-list-grouping.ts';
import { ApplicationError } from '../_shared/errors.ts';
import { setCollectionCover, setCollectionFavorite } from './collections.service.ts';

Deno.test('collection grouping keeps the saved default as representative', () => {
    const groups = groupRecipeListCandidates([
        {
            id: 21, name: 'Zupa', recipe_family_id: 'family-collection', variant_name: 'B',
            is_default: false, sort_order: 2, created_at: '2026-01-02', matches: true,
        },
        {
            id: 22, name: 'Zupa', recipe_family_id: 'family-collection', variant_name: 'A',
            is_default: true, sort_order: 3, created_at: '2026-01-01', matches: true,
        },
        {
            id: 20, name: 'Zupa', recipe_family_id: 'family-collection', variant_name: 'C',
            is_default: false, sort_order: 1, created_at: '2026-01-03', matches: true,
        },
    ]);

    assertEquals(groups[0].representative.id, 22);
    assertEquals(groups[0].matching_variant_count, 3);
    assertEquals(groups[0].matching_variant_names, ['C', 'B', 'A']);
    assertEquals(groups[0].matching_variant_overflow, 0);
});

function createFavoriteClient(
    result: { data: unknown; error: { code: string; message: string } | null },
    expectedFavorite = true
) {
    const filters: Array<[string, unknown]> = [];
    const query = {
        update: (values: unknown) => {
            assertEquals(values, { is_favorite: expectedFavorite });
            return query;
        },
        eq: (column: string, value: unknown) => {
            filters.push([column, value]);
            return query;
        },
        select: (columns: string) => {
            assertEquals(columns, 'id, name, description, is_favorite, cover_recipe_id');
            return query;
        },
        single: () => Promise.resolve(result),
    };

    return {
        client: {
            from: (table: string) => {
                assertEquals(table, 'collections');
                return query;
            },
        } as any,
        filters,
    };
}

Deno.test('setting collection favorite updates only the authenticated owner collection', async () => {
    const { client, filters } = createFavoriteClient({
        data: { id: 7, name: 'Ulubione', description: null, is_favorite: true },
        error: null,
    });

    const result = await setCollectionFavorite(client, 'user-1', 7, { is_favorite: true });

    assertEquals(result, {
        id: 7,
        name: 'Ulubione',
        description: null,
        is_favorite: true,
        cover: null,
    });
    assertEquals(filters, [
        ['id', 7],
        ['user_id', 'user-1'],
    ]);
});

Deno.test('setting a foreign collection maps missing row to NOT_FOUND', async () => {
    const { client } = createFavoriteClient({
        data: null,
        error: { code: 'PGRST116', message: 'No rows found' },
    }, false);

    await assertRejects(
        () => setCollectionFavorite(client, 'user-2', 7, { is_favorite: false }),
        ApplicationError,
        'Collection not found'
    );
});

Deno.test('favorite update database errors map to INTERNAL_ERROR', async () => {
    const { client } = createFavoriteClient({
        data: null,
        error: { code: 'XX000', message: 'database unavailable' },
    }, false);

    await assertRejects(
        () => setCollectionFavorite(client, 'user-1', 7, { is_favorite: false }),
        ApplicationError,
        'Failed to update collection favorite state'
    );
});

function createCoverClient(results: Array<{ data: unknown; error: unknown }>) {
    let resultIndex = 0;
    const query = {
        eq: () => query,
        is: () => query,
        or: () => query,
        update: () => query,
        select: () => query,
        single: () => Promise.resolve(results[resultIndex++]),
        maybeSingle: () => Promise.resolve(results[resultIndex++]),
    };

    return {
        from: () => query,
    } as any;
}

Deno.test('setting a visible member recipe returns the current cover DTO', async () => {
    const client = createCoverClient([
        {
            data: {
                id: 7, name: 'Zupy', description: null, is_favorite: false, cover_recipe_id: null,
            },
            error: null,
        },
        { data: { id: 'user-1', username: 'jan' }, error: null },
        {
            data: {
                id: 42, user_id: 'user-1', visibility: 'PRIVATE', image_path: 'user-1/42/photo.webp',
            },
            error: null,
        },
        {
            data: {
                id: 7, name: 'Zupy', description: null, is_favorite: false, cover_recipe_id: 42,
            },
            error: null,
        },
        {
            data: {
                id: 42, user_id: 'user-1', visibility: 'PRIVATE', image_path: 'user-1/42/photo.webp',
            },
            error: null,
        },
    ]);

    const result = await setCollectionCover(client, 'user-1', 7, { recipe_id: 42 });

    assertEquals(result.cover, {
        recipe_id: 42,
        image_path: 'user-1/42/photo.webp',
        image_origin: null,
    });
});

Deno.test('cover without an image is rejected before the collection update', async () => {
    const client = createCoverClient([
        {
            data: {
                id: 7, name: 'Zupy', description: null, is_favorite: false, cover_recipe_id: null,
            },
            error: null,
        },
        { data: { id: 'user-1', username: 'jan' }, error: null },
        {
            data: { id: 42, user_id: 'user-1', visibility: 'PRIVATE', image_path: '  ' },
            error: null,
        },
    ]);

    await assertRejects(
        () => setCollectionCover(client, 'user-1', 7, { recipe_id: 42 }),
        ApplicationError,
        'Recipe not found or is not available'
    );
});
