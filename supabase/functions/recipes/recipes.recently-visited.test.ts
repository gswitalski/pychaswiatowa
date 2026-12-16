import { assertEquals, assertRejects } from 'jsr:@std/assert@1';
import { ApplicationError } from '../_shared/errors.ts';
import {
    handleGetRecentlyVisited,
    recipesRouter,
} from './recipes.handlers.ts';
import type { RecentlyVisitedHandlerDeps } from './recipes.handlers.ts';
import { getRecentlyVisitedRecipes } from './recipes.recently-visited.ts';
import type {
    RecentlyVisitedRecipesResponseDto,
    RecentlyVisitedRpcClient,
    RecentlyVisitedRpcRow,
} from './recipes.recently-visited.ts';

const USER_ID = '11111111-1111-1111-1111-111111111111';

function row(
    bucket: 'recent' | 'frequent',
    rank: number,
    id: number,
    overrides: Partial<RecentlyVisitedRpcRow> = {},
): RecentlyVisitedRpcRow {
    return {
        bucket,
        rank,
        id,
        name: `Przepis ${id}`,
        image_path: null,
        category_id: 3,
        category_name: 'Obiady',
        visibility: 'PUBLIC',
        is_owner: false,
        is_termorobot: false,
        is_grill: false,
        is_air_fryer: false,
        variant_name: 'Podstawowa',
        active_variant_count: 2,
        ...overrides,
    };
}

interface MockOptions {
    groupingAllowed?: boolean;
    groupingError?: { code?: string; message: string } | null;
    favoriteIds?: number[];
}

/** Klient użytkownika: `recipe_variants_allowed` oraz zapytanie o flagi ulubionych. */
function createUserClient(options: MockOptions = {}) {
    const calls = { rpc: [] as string[], flagsRecipeIds: [] as number[][] };
    const client = {
        rpc(name: string) {
            calls.rpc.push(name);
            return Promise.resolve({
                data: options.groupingAllowed ?? true,
                error: options.groupingError ?? null,
            });
        },
        from(table: string) {
            if (table === 'recipes') {
                let ids: number[] = [];
                const recipeQuery = {
                    select: () => recipeQuery,
                    in: (_column: string, value: number[]) => {
                        ids = value;
                        return recipeQuery;
                    },
                    then: (resolve: (value: unknown) => void) =>
                        resolve({
                            data: ids.map((id) => ({
                                id,
                                image_path: id === 12 || id === 77 ? `img/${id}.webp` : null,
                                image_origin: id === 12 || id === 77
                                    ? 'significant_modification'
                                    : null,
                            })),
                            error: null,
                        }),
                };
                return recipeQuery;
            }
            assertEquals(table, 'user_recipe_flags');
            let ids: number[] = [];
            const query = {
                select: () => query,
                eq: () => query,
                in: (_column: string, value: number[]) => {
                    ids = value;
                    calls.flagsRecipeIds.push(value);
                    return query;
                },
                then: (resolve: (value: unknown) => void) =>
                    resolve({
                        data: ids
                            .filter((id) => (options.favoriteIds ?? []).includes(id))
                            .map((id) => ({ recipe_id: id, is_favorite: true, is_want_to_try: false })),
                        error: null,
                    }),
            };
            return query;
        },
    };
    return { client: client as never, calls };
}

function createRpcClient(rows: RecentlyVisitedRpcRow[] | null, error: { message: string } | null = null) {
    const calls: Array<{ fn: string; args: Record<string, unknown> }> = [];
    const rpcClient: RecentlyVisitedRpcClient = {
        rpc(fn, args) {
            calls.push({ fn, args });
            return Promise.resolve({ data: rows, error });
        },
    };
    return { rpcClient, calls };
}

Deno.test('PS-152 serwis: zwraca kształt 4 + 4 w kolejności rank i oznacza ulubione', async () => {
    const { client, calls: userCalls } = createUserClient({ favoriteIds: [12] });
    const { rpcClient } = createRpcClient([
        row('frequent', 1, 21),
        row('recent', 2, 12),
        row('recent', 1, 11),
        row('recent', 3, 13),
        row('recent', 4, 14),
        row('frequent', 2, 22),
        row('frequent', 3, 23),
        row('frequent', 4, 24),
    ]);

    const result = await getRecentlyVisitedRecipes(client, { userId: USER_ID, isAdmin: false, rpcClient });

    assertEquals(result.recent.map((item) => item.id), [11, 12, 13, 14]);
    assertEquals(result.frequent.map((item) => item.id), [21, 22, 23, 24]);
    assertEquals(result.recent[1].is_favorite, true);
    assertEquals(result.recent[0].is_favorite, false);
    // is_favorite pobrane jednym zapytaniem dla wszystkich id
    assertEquals(userCalls.flagsRecipeIds.length, 1);
    assertEquals(userCalls.flagsRecipeIds[0].length, 8);
});

Deno.test('PS-152 serwis: id karty to wariant z RPC, mapowanie liczb i pól opcjonalnych', async () => {
    const { client } = createUserClient();
    const { rpcClient } = createRpcClient([
        row('recent', 1, 77, {
            id: '77' as unknown as number,
            category_id: null,
            category_name: null,
            image_path: 'img/77.webp',
            visibility: 'SHARED',
            is_owner: true,
            variant_name: null,
            active_variant_count: '3' as unknown as number,
        }),
    ]);

    const result = await getRecentlyVisitedRecipes(client, { userId: USER_ID, isAdmin: false, rpcClient });

    assertEquals(result.recent, [{
        id: 77,
        name: 'Przepis 77',
        image_path: 'img/77.webp',
        image_origin: 'significant_modification',
        category_id: null,
        category_name: null,
        visibility: 'SHARED',
        is_owner: true,
        is_termorobot: false,
        is_grill: false,
        is_air_fryer: false,
        is_favorite: false,
        variant_name: null,
        active_variant_count: 3,
    }]);
    assertEquals(result.frequent, []);
});

Deno.test('PS-152 serwis: pola variant_* pomijane przy wyłączonej fladze wariantów', async () => {
    const { client } = createUserClient({ groupingAllowed: false });
    const { rpcClient } = createRpcClient([row('recent', 1, 5), row('frequent', 1, 6)]);

    const result = await getRecentlyVisitedRecipes(client, { userId: USER_ID, isAdmin: false, rpcClient });

    for (const item of [...result.recent, ...result.frequent]) {
        assertEquals('variant_name' in item, false);
        assertEquals('active_variant_count' in item, false);
    }
});

Deno.test('PS-152 serwis: RPC dostaje user.id oraz limity 4 + 4', async () => {
    const { client } = createUserClient();
    const { rpcClient, calls } = createRpcClient([]);

    await getRecentlyVisitedRecipes(client, { userId: USER_ID, isAdmin: false, rpcClient });

    assertEquals(calls, [{
        fn: 'get_recently_visited_recipes',
        args: { p_user_id: USER_ID, p_recent_limit: 4, p_frequent_limit: 4 },
    }]);
});

Deno.test('PS-152 serwis: brak historii zwraca puste listy i nie pyta o flagi', async () => {
    const { client, calls } = createUserClient();
    const { rpcClient } = createRpcClient(null);

    const result = await getRecentlyVisitedRecipes(client, { userId: USER_ID, isAdmin: false, rpcClient });

    assertEquals(result, { recent: [], frequent: [] });
    assertEquals(calls.flagsRecipeIds.length, 0);
});

Deno.test('PS-152 serwis: tylko sekcja recent (frequent puste po deduplikacji)', async () => {
    const { client } = createUserClient();
    const { rpcClient } = createRpcClient([row('recent', 1, 1), row('recent', 2, 2)]);

    const result = await getRecentlyVisitedRecipes(client, { userId: USER_ID, isAdmin: false, rpcClient });

    assertEquals(result.recent.length, 2);
    assertEquals(result.frequent, []);
});

Deno.test('PS-152 serwis: błąd RPC to INTERNAL_ERROR bez częściowych danych', async () => {
    const { client } = createUserClient();
    const { rpcClient } = createRpcClient(null, { message: 'boom' });

    const error = await assertRejects(
        () => getRecentlyVisitedRecipes(client, { userId: USER_ID, isAdmin: false, rpcClient }),
        ApplicationError,
    );
    assertEquals(error.code, 'INTERNAL_ERROR');
});

Deno.test('PS-152 serwis: błąd flagi grupowania to INTERNAL_ERROR i RPC nie jest wołany', async () => {
    const { client } = createUserClient({ groupingError: { message: 'nope' } });
    const { rpcClient, calls } = createRpcClient([]);

    const error = await assertRejects(
        () => getRecentlyVisitedRecipes(client, { userId: USER_ID, isAdmin: false, rpcClient }),
        ApplicationError,
    );
    assertEquals(error.code, 'INTERNAL_ERROR');
    assertEquals(calls.length, 0);
});

function createHandlerDeps(overrides: Partial<RecentlyVisitedHandlerDeps> = {}) {
    const loadCalls: Array<{ userId: string; isAdmin: boolean }> = [];
    const deps: RecentlyVisitedHandlerDeps = {
        authenticate: () => Promise.resolve({ client: {} as never, user: { id: USER_ID } as never }),
        isAdmin: () => false,
        load: (_client, params) => {
            loadCalls.push({ userId: params.userId, isAdmin: params.isAdmin });
            return Promise.resolve({ recent: [], frequent: [] });
        },
        ...overrides,
    };
    return { deps, loadCalls };
}

Deno.test('PS-152 handler: 200, no-store i user.id z JWT (nie z query)', async () => {
    const { deps, loadCalls } = createHandlerDeps();
    const response = await handleGetRecentlyVisited(
        new Request(
            'http://localhost/functions/v1/recipes/recently-visited?user_id=22222222-2222-2222-2222-222222222222&user=x',
        ),
        deps,
    );

    assertEquals(response.status, 200);
    assertEquals(response.headers.get('Cache-Control'), 'no-store');
    assertEquals(await response.json(), { recent: [], frequent: [] });
    assertEquals(loadCalls, [{ userId: USER_ID, isAdmin: false }]);
});

Deno.test('PS-152 handler: przekazuje flagę admina z JWT i zwraca dane serwisu', async () => {
    const payload: RecentlyVisitedRecipesResponseDto = {
        recent: [{
            id: 1,
            name: 'A',
            image_path: null,
            image_origin: null,
            category_id: null,
            category_name: null,
            visibility: 'PUBLIC',
            is_owner: false,
            is_termorobot: false,
            is_grill: false,
            is_air_fryer: false,
            is_favorite: false,
        }],
        frequent: [],
    };
    const { deps, loadCalls } = createHandlerDeps({
        isAdmin: () => true,
        load: (_client, params) => {
            loadCalls.push({ userId: params.userId, isAdmin: params.isAdmin });
            return Promise.resolve(payload);
        },
    });
    const response = await handleGetRecentlyVisited(new Request('http://localhost/recipes/recently-visited'), deps);

    assertEquals(response.status, 200);
    assertEquals(await response.json(), payload);
    assertEquals(loadCalls, [{ userId: USER_ID, isAdmin: true }]);
});

Deno.test('PS-152 handler: brak JWT to 401 i serwis nie jest wołany', async () => {
    const { deps, loadCalls } = createHandlerDeps({
        authenticate: () => Promise.reject(new ApplicationError('UNAUTHORIZED', 'Missing Authorization header')),
    });
    const response = await handleGetRecentlyVisited(new Request('http://localhost/recipes/recently-visited'), deps);

    assertEquals(response.status, 401);
    assertEquals(loadCalls.length, 0);
});

Deno.test('PS-152 handler: błąd serwisu to 500 INTERNAL_ERROR bez częściowych danych', async () => {
    const { deps } = createHandlerDeps({
        load: () => Promise.reject(new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recently visited recipes')),
    });
    const response = await handleGetRecentlyVisited(new Request('http://localhost/recipes/recently-visited'), deps);

    assertEquals(response.status, 500);
    const body = await response.json();
    assertEquals(body.code, 'INTERNAL_ERROR');
    assertEquals('recent' in body, false);
});

Deno.test('PS-152 router: GET recently-visited bez JWT zwraca 401 (nie 400 z walidacji ID)', async () => {
    for (const path of ['recently-visited', 'recently-visited/']) {
        const response = await recipesRouter(new Request(`http://localhost/functions/v1/recipes/${path}`));
        assertEquals(response.status, 401);
    }
});

Deno.test('PS-152 router: metody inne niż GET/OPTIONS zwracają 405 z Allow (nie tworzą przepisu)', async () => {
    for (const method of ['POST', 'PUT', 'DELETE']) {
        const response = await recipesRouter(
            new Request('http://localhost/functions/v1/recipes/recently-visited', { method }),
        );
        assertEquals(response.status, 405, method);
        assertEquals(response.headers.get('Allow'), 'GET, OPTIONS');
        assertEquals((await response.json()).code, 'METHOD_NOT_ALLOWED');
    }
});

Deno.test('PS-152 router: OPTIONS recently-visited zwraca preflight', async () => {
    const response = await recipesRouter(
        new Request('http://localhost/functions/v1/recipes/recently-visited', { method: 'OPTIONS' }),
    );
    assertEquals(response.status, 204);
});

Deno.test('PS-152 router: GET /recipes/{id} nadal trafia do walidacji ID', async () => {
    const response = await recipesRouter(new Request('http://localhost/functions/v1/recipes/abc'));
    // Brak JWT i nieprawidłowe ID: dotychczasowe zachowanie (400 lub 401) - nie 404/405.
    assertEquals([400, 401].includes(response.status), true);
});
