import { assertEquals } from 'https://deno.land/std@0.224.0/assert/assert_equals.ts';
import { aiRouter } from './ai.handlers.ts';

const USER_ID = '5fb3646f-8980-4afb-aeb1-8a4e5fa58212';
const OTHER_USER_ID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const SUPABASE_URL = 'http://supabase.test';

interface MockState {
    appRole: 'user' | 'premium' | 'admin';
    recipe: Record<string, unknown> | null;
    recipeAfterModel: Record<string, unknown> | null | undefined;
    creditsAllowed: boolean;
    openaiCalls: number;
    reserveCalls: number;
    refundCalls: number;
    recipeReads: number;
    writes: string[];
    openaiStatus: number;
    openaiPayload: Record<string, unknown> | 'invalid-json';
}

function encodeJwtPart(value: unknown): string {
    return btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function createJwt(userId: string, appRole: string): string {
    return `${encodeJwtPart({ alg: 'none', typ: 'JWT' })}.${encodeJwtPart({
        sub: userId,
        role: 'authenticated',
        app_metadata: { app_role: appRole },
    })}.sig`;
}

function createRecipeRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        id: 42,
        user_id: USER_ID,
        deleted_at: null,
        name: 'Zupa pomidorowa',
        variant_name: 'klasyczna',
        description: 'Klasyczna zupa.',
        ingredients: [{ type: 'item', content: '500 g pomidorów' }],
        steps: [{ type: 'item', content: 'Ugotować pomidory' }],
        tips: [],
        category_name: 'Zupa',
        tags: [{ id: 1, name: 'domowe' }],
        servings: 4,
        prep_time_minutes: 10,
        total_time_minutes: 30,
        diet_type: 'VEGETARIAN',
        cuisine: 'POLISH',
        difficulty: 'EASY',
        is_termorobot: false,
        is_grill: true,
        is_air_fryer: false,
        ...overrides,
    };
}

function createCorrectedDraft(): Record<string, unknown> {
    return {
        name: 'Zmieniona nazwa',
        description: 'Poprawiony opis zupy.',
        ingredients_raw: '500 g pomidorów',
        steps_raw: 'Ugotować pomidory',
        tips_raw: 'Nowa wskazówka',
        category_name: 'Obiad',
        tags: ['nowy'],
        servings: 8,
        prep_time_minutes: 20,
        total_time_minutes: 40,
        diet_type: 'VEGAN',
        cuisine: 'ITALIAN',
        difficulty: 'HARD',
        is_termorobot: true,
        is_grill: false,
        is_air_fryer: true,
    };
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json', ...headers },
    });
}

function requestUrl(input: RequestInfo | URL): string {
    if (typeof input === 'string') return input;
    if (input instanceof URL) return input.toString();
    return input.url;
}

function requestMethod(input: RequestInfo | URL, init?: RequestInit): string {
    if (init?.method) return init.method.toUpperCase();
    if (typeof input !== 'string' && !(input instanceof URL)) return input.method.toUpperCase();
    return 'GET';
}

async function withCorrectionMocks<T>(
    overrides: Partial<MockState>,
    run: (state: MockState) => Promise<T>,
): Promise<T> {
    const state: MockState = {
        appRole: 'user',
        recipe: createRecipeRow(),
        recipeAfterModel: undefined,
        creditsAllowed: true,
        openaiCalls: 0,
        reserveCalls: 0,
        refundCalls: 0,
        recipeReads: 0,
        writes: [],
        openaiStatus: 200,
        openaiPayload: {
            is_valid_recipe: true,
            draft: createCorrectedDraft(),
            meta: { confidence: 0.9, warnings: [], changes_summary: ['Poprawiono język.'] },
        },
        ...overrides,
    };

    const originalFetch = globalThis.fetch;
    const envKeys = [
        'SUPABASE_URL',
        'SUPABASE_ANON_KEY',
        'SUPABASE_SERVICE_ROLE_KEY',
        'OPENAI_API_KEY',
    ] as const;
    const previousEnv = Object.fromEntries(envKeys.map((key) => [key, Deno.env.get(key)]));

    Deno.env.set('SUPABASE_URL', SUPABASE_URL);
    Deno.env.set('SUPABASE_ANON_KEY', 'anon-key');
    Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'service-key');
    Deno.env.set('OPENAI_API_KEY', 'test');

    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
        const url = requestUrl(input);
        const method = requestMethod(input, init);

        if (url.startsWith('https://api.openai.com/')) {
            state.openaiCalls += 1;
            if (state.openaiStatus !== 200) {
                return Promise.resolve(new Response('model down', { status: state.openaiStatus }));
            }
            if (state.openaiPayload === 'invalid-json') {
                return Promise.resolve(jsonResponse({
                    choices: [{ message: { content: 'not-json' } }],
                }));
            }
            return Promise.resolve(jsonResponse({
                choices: [{ message: { content: JSON.stringify(state.openaiPayload) } }],
            }));
        }

        if (url.includes('/auth/v1/user')) {
            return Promise.resolve(jsonResponse({
                id: USER_ID,
                aud: 'authenticated',
                role: 'authenticated',
                email: 'user@example.test',
                app_metadata: { app_role: state.appRole },
                user_metadata: {},
                created_at: '2026-01-01T00:00:00.000Z',
            }));
        }

        if (url.includes('/rest/v1/rpc/reserve_ai_credit')) {
            state.reserveCalls += 1;
            return Promise.resolve(jsonResponse({
                allowed: state.creditsAllowed,
                credits_used: state.creditsAllowed ? 1 : 3,
                credits_total: 3,
                limit_type: 'lifetime',
                next_reset_at: null,
            }));
        }

        if (url.includes('/rest/v1/rpc/refund_ai_credit')) {
            state.refundCalls += 1;
            return Promise.resolve(jsonResponse(true));
        }

        if (url.includes('/rest/v1/recipe_details')) {
            state.recipeReads += 1;
            const recipe = state.recipeReads > 1 && state.recipeAfterModel !== undefined
                ? state.recipeAfterModel
                : state.recipe;
            const parsedUrl = new URL(url);
            const requestedUserId = parsedUrl.searchParams.get('user_id')?.replace(/^eq\./, '');
            const visibleRecipe = recipe && (!requestedUserId || recipe.user_id === requestedUserId)
                ? recipe
                : null;
            const accept = new Headers(
                init?.headers ?? (typeof input !== 'string' && !(input instanceof URL) ? input.headers : undefined),
            ).get('Accept') ?? '';
            if (!visibleRecipe) {
                if (accept.includes('object')) {
                    return Promise.resolve(jsonResponse({
                        code: 'PGRST116',
                        message: 'JSON object requested, multiple (or no) rows returned',
                    }, 406));
                }
                return Promise.resolve(jsonResponse([]));
            }
            if (accept.includes('object')) {
                return Promise.resolve(jsonResponse(visibleRecipe));
            }
            return Promise.resolve(jsonResponse([visibleRecipe]));
        }

        if (
            method !== 'GET' &&
            method !== 'HEAD' &&
            (url.includes('/rest/v1/recipes') || url.includes('/rest/v1/recipe_'))
        ) {
            state.writes.push(`${method} ${url}`);
        }

        return Promise.resolve(jsonResponse({ message: `Unhandled mock URL: ${method} ${url}` }, 500));
    }) as typeof fetch;

    try {
        return await run(state);
    } finally {
        globalThis.fetch = originalFetch;
        for (const key of envKeys) {
            const previous = previousEnv[key];
            if (previous === undefined) {
                Deno.env.delete(key);
            } else {
                Deno.env.set(key, previous);
            }
        }
    }
}

function correctionRequest(
    recipeId: string,
    options: { token?: string | null; body?: unknown; method?: string } = {},
): Request {
    const headers = new Headers({ 'Content-Type': 'application/json' });
    if (options.token !== null) {
        headers.set('Authorization', `Bearer ${options.token ?? createJwt(USER_ID, 'user')}`);
    }
    const method = options.method ?? 'POST';
    return new Request(`http://localhost/functions/v1/ai/recipes/${recipeId}/correct`, {
        method,
        headers,
        ...(method === 'GET' || method === 'HEAD'
            ? {}
            : { body: options.body === undefined ? '{}' : JSON.stringify(options.body) }),
    });
}

Deno.test({
    name: 'PS-185 GWT 2/11: korekta własnego wariantu zwraca 200 bez zapisu i znów rezerwuje kredyt',
    permissions: { env: true, net: true },
    fn: async () => {
        await withCorrectionMocks({}, async (state) => {
            const first = await aiRouter(correctionRequest('42'));
            assertEquals(first.status, 200);
            const payload = await first.json() as {
                draft: Record<string, unknown>;
                meta: { changes_summary?: string[] };
            };
            assertEquals(payload.draft.name, 'Zupa pomidorowa');
            assertEquals(payload.draft.is_grill, true);
            assertEquals(payload.draft.tips_raw, undefined);
            assertEquals(payload.meta.changes_summary, ['Poprawiono język.']);
            assertEquals('text_origin' in payload.draft, false);
            assertEquals('diet_warning' in payload.draft, false);
            assertEquals(state.openaiCalls, 1);
            assertEquals(state.reserveCalls, 1);
            assertEquals(state.refundCalls, 0);
            assertEquals(state.writes, []);

            const second = await aiRouter(correctionRequest('42', { body: { language: 'pl' } }));
            assertEquals(second.status, 200);
            assertEquals(state.openaiCalls, 2);
            assertEquals(state.reserveCalls, 2);
            assertEquals(state.writes, []);
        });
    },
});

Deno.test({
    name: 'PS-185 GWT 8: pusta pula zwraca 402 bez modelu; admin nie rezerwuje kredytu',
    permissions: { env: true, net: true },
    fn: async () => {
        await withCorrectionMocks({ creditsAllowed: false }, async (state) => {
            const response = await aiRouter(correctionRequest('42'));
            assertEquals(response.status, 402);
            assertEquals(state.openaiCalls, 0);
            assertEquals(state.reserveCalls, 1);
            assertEquals(state.refundCalls, 0);
        });

        await withCorrectionMocks({ appRole: 'admin' }, async (state) => {
            const response = await aiRouter(correctionRequest('42', {
                token: createJwt(USER_ID, 'admin'),
            }));
            assertEquals(response.status, 200);
            assertEquals(state.openaiCalls, 1);
            assertEquals(state.reserveCalls, 0);
            assertEquals(state.refundCalls, 0);
        });
    },
});

Deno.test({
    name: 'PS-185 GWT 9: błąd modelu i 422 zwracają kredyt; 404 przed modelem nie woła refundu',
    permissions: { env: true, net: true },
    fn: async () => {
        await withCorrectionMocks({ openaiStatus: 500 }, async (state) => {
            const response = await aiRouter(correctionRequest('42'));
            assertEquals(response.status, 500);
            assertEquals(state.reserveCalls, 1);
            assertEquals(state.refundCalls, 1);
        });

        await withCorrectionMocks({
            openaiPayload: { is_valid_recipe: false, reasons: ['Puste składniki'] },
        }, async (state) => {
            const response = await aiRouter(correctionRequest('42'));
            assertEquals(response.status, 422);
            assertEquals(state.refundCalls, 1);
        });

        await withCorrectionMocks({ recipe: null }, async (state) => {
            const response = await aiRouter(correctionRequest('42'));
            assertEquals(response.status, 404);
            assertEquals(state.openaiCalls, 0);
            assertEquals(state.reserveCalls, 0);
            assertEquals(state.refundCalls, 0);
        });
    },
});

Deno.test({
    name: 'PS-185 GWT 10: brak JWT → 401; cudzy lub usunięty → 404 przed kredytem; usunięcie w trakcie → 404 + refund',
    permissions: { env: true, net: true },
    fn: async () => {
        await withCorrectionMocks({}, async (state) => {
            const response = await aiRouter(correctionRequest('42', { token: null }));
            assertEquals(response.status, 401);
            assertEquals(state.openaiCalls, 0);
            assertEquals(state.reserveCalls, 0);
        });

        await withCorrectionMocks({
            recipe: createRecipeRow({ user_id: OTHER_USER_ID }),
        }, async (state) => {
            const response = await aiRouter(correctionRequest('42'));
            assertEquals(response.status, 404);
            assertEquals(state.openaiCalls, 0);
            assertEquals(state.reserveCalls, 0);
        });

        await withCorrectionMocks({ recipe: null }, async (state) => {
            const response = await aiRouter(correctionRequest('42'));
            assertEquals(response.status, 404);
            assertEquals(state.reserveCalls, 0);
        });

        await withCorrectionMocks({ recipeAfterModel: null }, async (state) => {
            const response = await aiRouter(correctionRequest('42'));
            assertEquals(response.status, 404);
            assertEquals(state.openaiCalls, 1);
            assertEquals(state.reserveCalls, 1);
            assertEquals(state.refundCalls, 1);
            assertEquals(state.writes, []);
        });
    },
});

Deno.test({
    name: 'PS-185: złe id albo body → 400; GET → 405; draft zostaje na /recipes/draft',
    permissions: { env: true, net: true },
    fn: async () => {
        await withCorrectionMocks({}, async (state) => {
            const badId = await aiRouter(correctionRequest('abc'));
            assertEquals(badId.status, 400);
            assertEquals(state.openaiCalls, 0);
            assertEquals(state.reserveCalls, 0);

            const badBody = await aiRouter(correctionRequest('42', { body: { language: 1 } }));
            assertEquals(badBody.status, 400);

            const method = await aiRouter(correctionRequest('42', { method: 'GET' }));
            assertEquals(method.status, 405);
        });

        const draftWithoutAuth = await aiRouter(new Request('http://localhost/functions/v1/ai/recipes/draft', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                source: 'text',
                text: 'Zupa',
                output_format: 'pycha_recipe_draft_v1',
            }),
        }));
        assertEquals(draftWithoutAuth.status, 401);
    },
});
