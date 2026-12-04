import { assertEquals } from 'https://deno.land/std@0.224.0/assert/assert_equals.ts';
import { assertRejects } from 'https://deno.land/std@0.224.0/assert/assert_rejects.ts';
import { ApplicationError } from '../_shared/errors.ts';
import type { TypedSupabaseClient } from '../_shared/supabase-client.ts';
import {
    deleteRecipe,
    enqueueRecipeNormalizedIngredientsRefresh,
    setRecipeFlags,
    setRecipeNote,
    setRecipeRating,
} from './recipes.service.ts';

const USER_ID = '5fb3646f-8980-4afb-aeb1-8a4e5fa58212';

function createDeleteRecipeClient(params: {
    wasDeleted: boolean | null;
    error?: { code: string; message: string } | null;
    onRpc?: (functionName: string, args: unknown) => void;
}): TypedSupabaseClient {
    return {
        rpc: (functionName: string, args: unknown) => {
            params.onRpc?.(functionName, args);
            return Promise.resolve({
                data: params.wasDeleted,
                error: params.error ?? null,
            });
        },
    } as unknown as TypedSupabaseClient;
}

Deno.test('deleteRecipe: wykonuje soft-delete przez bezpieczne RPC', async () => {
    let calledFunction: string | undefined;
    let calledArgs: unknown;

    await deleteRecipe(
        createDeleteRecipeClient({
            wasDeleted: true,
            onRpc: (functionName, args) => {
                calledFunction = functionName;
                calledArgs = args;
            },
        }),
        348,
        USER_ID
    );

    assertEquals(calledFunction, 'soft_delete_recipe');
    assertEquals(calledArgs, { p_recipe_id: 348, p_user_id: USER_ID });
});

Deno.test('deleteRecipe: zwraca NOT_FOUND, gdy żaden rekord nie został zmieniony', async () => {
    const error = await assertRejects(
        () => deleteRecipe(
            createDeleteRecipeClient({ wasDeleted: false }),
            348,
            USER_ID
        ),
        ApplicationError
    );

    assertEquals(error.code, 'NOT_FOUND');
});

Deno.test('deleteRecipe: mapuje błąd bazy na INTERNAL_ERROR', async () => {
    const error = await assertRejects(
        () => deleteRecipe(
            createDeleteRecipeClient({
                wasDeleted: null,
                error: {
                    code: '42501',
                    message: 'new row violates row-level security policy',
                },
            }),
            348,
            USER_ID
        ),
        ApplicationError
    );

    assertEquals(error.code, 'INTERNAL_ERROR');
});

Deno.test('setRecipeFlags: przekazuje częściowe flagi i mapuje pełny stan', async () => {
    let calledFunction: string | undefined;
    let calledArgs: unknown;

    const client = {
        rpc: (functionName: string, args: unknown) => {
            calledFunction = functionName;
            calledArgs = args;
            return Promise.resolve({
                data: [{
                    out_recipe_id: 348,
                    out_is_favorite: true,
                    out_is_want_to_try: false,
                }],
                error: null,
            });
        },
    } as unknown as TypedSupabaseClient;

    const result = await setRecipeFlags(client, {
        recipeId: 348,
        isFavorite: true,
    });

    assertEquals(calledFunction, 'set_recipe_flags');
    assertEquals(calledArgs, {
        p_recipe_id: 348,
        p_is_favorite: true,
        p_is_want_to_try: undefined,
    });
    assertEquals(result, {
        recipe_id: 348,
        is_favorite: true,
        is_want_to_try: false,
    });
});

Deno.test('setRecipeFlags: mapuje kody błędów RPC', async () => {
    const error = await assertRejects(
        () => setRecipeFlags({
            rpc: () => Promise.resolve({
                data: null,
                error: { code: 'P0002', message: 'Recipe not found' },
            }),
        } as unknown as TypedSupabaseClient, {
            recipeId: 348,
            isFavorite: false,
        }),
        ApplicationError
    );

    assertEquals(error.code, 'NOT_FOUND');
});

Deno.test('setRecipeRating: przekazuje null jako pominięty argument RPC i mapuje stan', async () => {
    let calledFunction: string | undefined;
    let calledArgs: unknown;
    const client = {
        rpc: (functionName: string, args: unknown) => {
            calledFunction = functionName;
            calledArgs = args;
            return Promise.resolve({
                data: [{
                    out_recipe_id: 348,
                    out_my_rating: null,
                    out_average_rating: null,
                    out_ratings_count: 0,
                }],
                error: null,
            });
        },
    } as unknown as TypedSupabaseClient;

    const result = await setRecipeRating(client, { recipeId: 348, rating: null });

    assertEquals(calledFunction, 'set_recipe_rating');
    assertEquals(calledArgs, { p_recipe_id: 348, p_rating: undefined });
    assertEquals(result, {
        recipe_id: 348,
        my_rating: null,
        average_rating: null,
        ratings_count: 0,
    });
});

Deno.test('setRecipeRating: mapuje błąd autora na FORBIDDEN', async () => {
    const error = await assertRejects(
        () => setRecipeRating({
            rpc: () => Promise.resolve({
                data: null,
                error: { code: 'P0403', message: 'Authors cannot rate their own recipes' },
            }),
        } as unknown as TypedSupabaseClient, {
            recipeId: 348,
            rating: 5,
        }),
        ApplicationError
    );

    assertEquals(error.code, 'FORBIDDEN');
});

Deno.test('setRecipeNote: pomija p_note dla null i mapuje odpowiedź RPC', async () => {
    let calledFunction: string | undefined;
    let calledArgs: unknown;
    const result = await setRecipeNote({
        rpc: (functionName: string, args: unknown) => {
            calledFunction = functionName;
            calledArgs = args;
            return Promise.resolve({
                data: [{ out_recipe_id: 348, out_note: null, out_updated_at: null }],
                error: null,
            });
        },
    } as unknown as TypedSupabaseClient, { recipeId: 348, note: null });

    assertEquals(calledFunction, 'set_recipe_note');
    assertEquals(calledArgs, { p_recipe_id: 348, p_note: undefined });
    assertEquals(result, { recipe_id: 348, note: null, updated_at: null });
});

for (const [rpcCode, applicationCode] of [
    ['P0002', 'NOT_FOUND'],
    ['22023', 'VALIDATION_ERROR'],
    ['42501', 'UNAUTHORIZED'],
    ['XX000', 'INTERNAL_ERROR'],
] as const) {
    Deno.test(`setRecipeNote: mapuje ${rpcCode}`, async () => {
        const error = await assertRejects(
            () => setRecipeNote({
                rpc: () => Promise.resolve({
                    data: null,
                    error: { code: rpcCode, message: 'database error' },
                }),
            } as unknown as TypedSupabaseClient, { recipeId: 348, note: 'x' }),
            ApplicationError
        );

        assertEquals(error.code, applicationCode);
    });
}

function createEnqueueRefreshClient(params: {
    onRpc?: (functionName: string, args: unknown) => void;
}): TypedSupabaseClient {
    return {
        rpc: (functionName: string, args: unknown) => {
            params.onRpc?.(functionName, args);
            return Promise.resolve({
                data: { recipe_id: 348, status: 'PENDING' },
                error: null,
            });
        },
    } as unknown as TypedSupabaseClient;
}

Deno.test('enqueueRecipeNormalizedIngredientsRefresh: woła RPC z p_recipe_id i p_user_id', async () => {
    let calledFunction: string | undefined;
    let calledArgs: unknown;
    const userClient = {
        rpc: () => {
            throw new Error('user client must not be used for enqueue RPC');
        },
    } as unknown as TypedSupabaseClient;

    const result = await enqueueRecipeNormalizedIngredientsRefresh(
        userClient,
        348,
        USER_ID,
        createEnqueueRefreshClient({
            onRpc: (functionName, args) => {
                calledFunction = functionName;
                calledArgs = args;
            },
        }),
    );

    assertEquals(calledFunction, 'enqueue_normalized_ingredients_refresh');
    assertEquals(calledArgs, { p_recipe_id: 348, p_user_id: USER_ID });
    assertEquals(result, { recipe_id: 348, status: 'PENDING' });
});
