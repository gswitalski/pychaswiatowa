// deno-lint-ignore-file no-import-prefix

import { assertEquals } from 'https://deno.land/std@0.224.0/assert/assert_equals.ts';
import { assertRejects } from 'https://deno.land/std@0.224.0/assert/assert_rejects.ts';
import { ApplicationError } from '../_shared/errors.ts';
import {
    createRecipeVariant,
    createAiRecipeVariant,
    listRecipeVariants,
    reorderRecipeVariants,
} from './recipes.variants.ts';
import type { TypedSupabaseClient } from '../_shared/supabase-client.ts';

const USER_ID = '5fb3646f-8980-4afb-aeb1-8a4e5fa58212';

function mockClient(
    rpcResponse: { data: unknown; error: { code: string; message: string } | null },
    storageResponse?: { copyError?: { message: string } | null; removeError?: { message: string } | null },
    sourceImagePath: string | null = null,
) {
    const calls: Array<{ name: string; args: unknown }> = [];
    const updates: unknown[] = [];
    const copies: Array<{ from: string; to: string }> = [];
    const selectFilters: Array<{ column: string; value: unknown }> = [];
    const client = {
        rpc: (name: string, args: unknown) => {
            calls.push({ name, args });
            return Promise.resolve(rpcResponse);
        },
        storage: {
            from: () => ({
                copy: (from: string, to: string) => {
                    copies.push({ from, to });
                    return Promise.resolve({ error: storageResponse?.copyError ?? null });
                },
                remove: () => Promise.resolve({ error: storageResponse?.removeError ?? null }),
            }),
        },
        from: (_table: string) => ({
            update: (payload: unknown) => {
                updates.push(payload);
                return {
                    eq: () => ({
                        eq: () => Promise.resolve({ error: null }),
                    }),
                };
            },
            select: () => ({
                in: (_column: string, _values: unknown[]) => Promise.resolve({
                    data: _values.map((id) => ({
                        id,
                        image_path: sourceImagePath,
                        image_origin: sourceImagePath ? 'significant_modification' : null,
                    })),
                    error: null,
                }),
                eq: (column: string, value: unknown) => {
                    selectFilters.push({ column, value });
                    return {
                        eq: (column2: string, value2: unknown) => {
                            selectFilters.push({ column: column2, value: value2 });
                            return {
                                is: (column3: string, value3: unknown) => {
                                    selectFilters.push({ column: column3, value: value3 });
                                    return {
                                        maybeSingle: () => Promise.resolve({
                                            data: { image_path: sourceImagePath },
                                            error: null,
                                        }),
                                    };
                                },
                            };
                        },
                    };
                },
            }),
        }),
    } as unknown as TypedSupabaseClient;
    return { client, calls, updates, copies, selectFilters };
}

const AI_VARIANT_INPUT = {
    variantName: 'AI',
    familyName: 'Rodzina',
    visibility: 'PRIVATE' as const,
    description: null,
    ingredientsRaw: 'mąka',
    stepsRaw: 'mieszaj',
    tags: ['szybkie'],
    tipsRaw: null,
    categoryId: null,
    servings: null,
    prepTimeMinutes: null,
    totalTimeMinutes: null,
    dietType: null,
    cuisine: null,
    difficulty: null,
    isTermorobot: false,
    isGrill: false,
    instruction: 'bez laktozy',
};

Deno.test('warianty: przekazują user_id z kontekstu JWT', async () => {
    const { client, calls } = mockClient({
        data: [{ recipe_id: 7, variant_name: 'Klasyczna', is_default: true, sort_order: 0, image_path: null }],
        error: null,
    });
    await listRecipeVariants(client, 7, USER_ID, false);
    assertEquals(calls[0].args, { p_recipe_id: 7, p_user_id: USER_ID, p_is_admin: false });
});

for (const [code, expected] of [
    ['P0003', 'FORBIDDEN'],
    ['P0002', 'NOT_FOUND'],
    ['P0009', 'CONFLICT'],
    ['23505', 'CONFLICT'],
    ['22023', 'VALIDATION_ERROR'],
] as const) {
    Deno.test(`warianty: mapują RPC ${code}`, async () => {
        const { client } = mockClient({ data: null, error: { code, message: 'domain error' } });
        const error = await assertRejects(
            () => reorderRecipeVariants(client, 7, USER_ID, [7], false),
            ApplicationError,
        );
        assertEquals(error.code, expected);
    });
}

Deno.test('warianty: kopiuje zdjęcie do ścieżki nowego wariantu', async () => {
    const { client, calls, updates } = mockClient({
        data: { recipe_id: 8, source_image_path: `${USER_ID}/7/cover_1.webp` },
        error: null,
    });
    const result = await createRecipeVariant(client, 7, USER_ID, 'Nowa', 7, false);
    assertEquals(result.image_warning, null);
    assertEquals(calls[0].args, {
        p_recipe_id: 7,
        p_user_id: USER_ID,
        p_variant_name: 'Nowa',
        p_source_recipe_id: 7,
        p_is_admin: false,
    });
    assertEquals(updates.length, 1);
});

Deno.test('warianty: błąd Storage nie wycofuje utworzonego wariantu', async () => {
    const { client } = mockClient(
        { data: { recipe_id: 8, source_image_path: `${USER_ID}/7/cover_1.webp` }, error: null },
        { copyError: { message: 'storage unavailable' } },
    );
    const result = await createRecipeVariant(client, 7, USER_ID, 'Nowa', 7, false);
    assertEquals(result.recipe_id, 8);
    assertEquals(result.image_warning !== null, true);
});

Deno.test('PS-118: zapis AI przekazuje dane formularza do RPC', async () => {
    const { client, calls, copies, updates } = mockClient({
        data: { recipe_id: 12 },
        error: null,
    });
    const recipeId = await createAiRecipeVariant(client, 7, USER_ID, AI_VARIANT_INPUT, false);
    assertEquals(recipeId, 12);
    assertEquals(calls[0].name, 'create_recipe_variant_from_ai');
    assertEquals((calls[0].args as Record<string, unknown>).p_user_id, USER_ID);
    assertEquals((calls[0].args as Record<string, unknown>).p_tag_names, ['szybkie']);
    assertEquals((calls[0].args as Record<string, unknown>).p_instruction, 'bez laktozy');
    assertEquals(copies, []);
    assertEquals(updates, []);
});

Deno.test('warianty: wariant AI kopiuje zdjęcie przepisu źródłowego', async () => {
    const sourcePath = `${USER_ID}/7/cover_1.webp`;
    const { client, updates, copies, selectFilters } = mockClient(
        { data: { recipe_id: 12 }, error: null },
        undefined,
        sourcePath,
    );
    const recipeId = await createAiRecipeVariant(client, 7, USER_ID, AI_VARIANT_INPUT, false);
    assertEquals(recipeId, 12);
    assertEquals(selectFilters, [
        { column: 'id', value: 7 },
        { column: 'user_id', value: USER_ID },
        { column: 'deleted_at', value: null },
    ]);
    assertEquals(copies.length, 1);
    assertEquals(copies[0].from, sourcePath);
    assertEquals(copies[0].to.startsWith(`${USER_ID}/12/cover_`), true);
    assertEquals(copies[0].to.endsWith('.webp'), true);
    assertEquals(updates, [{
        image_path: copies[0].to,
        image_origin: null,
        image_origin_locked: false,
    }]);
});
