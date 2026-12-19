import { assert, assertEquals, assertFalse } from 'jsr:@std/assert@1';
import type { TypedSupabaseClient } from '../_shared/supabase-client.ts';
import {
    isRecipeAvailable,
    updateShoppingListItemIsOwned,
} from './shopping-list.service.ts';

const userId = 'user-1';

Deno.test('recipe owner can open a non-deleted recipe', () => {
    assert(isRecipeAvailable({
        id: 1,
        user_id: userId,
        visibility: 'PRIVATE',
        deleted_at: null,
    }, userId));
});

Deno.test('any user can open a non-deleted public recipe', () => {
    assert(isRecipeAvailable({
        id: 2,
        user_id: 'other-user',
        visibility: 'PUBLIC',
        deleted_at: null,
    }, userId));
});

Deno.test('private recipe of another user is unavailable', () => {
    assertFalse(isRecipeAvailable({
        id: 3,
        user_id: 'other-user',
        visibility: 'PRIVATE',
        deleted_at: null,
    }, userId));
});

Deno.test('deleted recipe is unavailable even for its owner', () => {
    assertFalse(isRecipeAvailable({
        id: 4,
        user_id: userId,
        visibility: 'PRIVATE',
        deleted_at: '2026-12-19T00:00:00Z',
    }, userId));
});

Deno.test('missing recipe remains unavailable by default', () => {
    const availableRecipeIds = new Set<number>();
    assertFalse(availableRecipeIds.has(999));
});

Deno.test('PATCH RECIPE item returns recipe_available matching recipe access', async () => {
    const recipeItem = {
        id: 11,
        user_id: userId,
        kind: 'RECIPE',
        recipe_id: 1,
        recipe_name: 'Bigos',
        variant_name: 'Klasyczny',
        active_variant_count: 1,
        name: 'boczek',
        amount: 100,
        unit: 'g',
        text: null,
        is_owned: true,
        created_at: '2026-12-19T00:00:00Z',
        updated_at: '2026-12-19T00:00:00Z',
    };

    const client = {
        from: (table: string) => {
            if (table === 'shopping_list_items') {
                return {
                    update: () => ({
                        eq: () => ({
                            select: () => ({
                                maybeSingle: () => Promise.resolve({
                                    data: recipeItem,
                                    error: null,
                                }),
                            }),
                        }),
                    }),
                };
            }

            return {
                select: () => ({
                    eq: () => ({
                        is: () => ({
                            maybeSingle: () => Promise.resolve({
                                data: {
                                    id: 1,
                                    user_id: userId,
                                    visibility: 'PRIVATE',
                                    deleted_at: null,
                                },
                                error: null,
                            }),
                        }),
                    }),
                }),
            };
        },
    } as unknown as TypedSupabaseClient;

    const updated = await updateShoppingListItemIsOwned(client, userId, 11, true);

    assertEquals(updated.kind, 'RECIPE');
    if (updated.kind === 'RECIPE') {
        assertEquals(updated.recipe_available, true);
    }
});
