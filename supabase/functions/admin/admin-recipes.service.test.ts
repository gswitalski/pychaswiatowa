import {
    assertEquals,
    assertInstanceOf,
    assertRejects,
} from "jsr:@std/assert@1";
import { ApplicationError } from "../_shared/errors.ts";
import {
    type AdminRecipeIngredientsClient,
    type AdminRecipeIngredientsNormalizationClient,
    type AdminRecipesRpcClient,
    getAdminRecipeIngredients,
    getAdminRecipeDetailVisits,
    getAdminRecipes,
    normalizeAdminRecipeIngredients,
} from "./admin-recipes.service.ts";

Deno.test("maps recipe detail visits, labels deleted accounts, and paginates", async () => {
    let args: Record<string, unknown> | undefined;
    const result = await getAdminRecipeDetailVisits({
        recipeId: 7,
        page: 2,
        page_size: 2,
        client: {
            rpc: async (name, receivedArgs) => {
                assertEquals(name, "admin_get_recipe_detail_visits");
                args = receivedArgs;
                return {
                    data: [
                        {
                            id: "9",
                            variant_name: null,
                            visited_at: "2026-12-13T18:00:00Z",
                            visitor_kind: "user",
                            visitor_username: null,
                            visitor_email: null,
                            variant_exists: false,
                            total_items: "5",
                        },
                        {
                            id: 8,
                            variant_name: "Klasyczny",
                            visited_at: "2026-12-13T17:00:00Z",
                            visitor_kind: "guest",
                            visitor_username: null,
                            visitor_email: null,
                            variant_exists: true,
                            total_items: "5",
                        },
                    ],
                    error: null,
                };
            },
        },
    });

    assertEquals(args, { p_recipe_id: 7, p_page: 2, p_page_size: 2 });
    assertEquals(result.pagination, {
        currentPage: 2,
        pageSize: 2,
        totalPages: 3,
        totalItems: 5,
    });
    assertEquals(result.data[0].visitor, {
        kind: "deleted",
        label: "Konto usunięte",
    });
    assertEquals(result.data[1].visitor, { kind: "guest", label: "Gość" });
});

Deno.test("maps recipe visits RPC not-found and database errors", async () => {
    await assertRejects(
        () =>
            getAdminRecipeDetailVisits({
                recipeId: 7,
                client: {
                    rpc: async () => ({
                        data: null,
                        error: { code: "P0002", message: "Recipe not found" },
                    }),
                },
            }),
        ApplicationError,
        "Recipe with ID 7 not found",
    );
    await assertRejects(
        () =>
            getAdminRecipeDetailVisits({
                recipeId: 7,
                client: {
                    rpc: async () => ({
                        data: null,
                        error: { code: "PGRST000", message: "database unavailable" },
                    }),
                },
            }),
        ApplicationError,
        "Failed to fetch recipe detail visits",
    );
});

function clientFor(
    data: unknown[],
    capture: Record<string, unknown>,
): AdminRecipesRpcClient {
    return {
        rpc: async (name, args) => {
            capture.name = name;
            capture.args = args;
            if (name === "recipe_variants_allowed") {
                return { data: false, error: null };
            }
            return { data: data as never[], error: null };
        },
    };
}

Deno.test("maps RPC sentinel and forwards defaults and all four arguments", async () => {
    const capture: Record<string, unknown> = {};
    const result = await getAdminRecipes({
        query: { page: 3000000000, page_size: 25 },
        client: clientFor([{ id: null, total_items: "61" }], capture),
    });
    assertEquals(capture.name, "admin_get_recipes_page");
    assertEquals(capture.args, {
        p_page_number: 3000000000,
        p_page_size: 25,
        p_sort_by: "created_at",
        p_sort_dir: "desc",
        p_recipe_id: null,
        p_name: null,
        p_author: null,
        p_category_ids: null,
        p_include_uncategorized: false,
        p_created_from: null,
        p_created_to: null,
        p_rating_min: null,
        p_rating_max: null,
        p_ratings_count_min: null,
        p_ratings_count_max: null,
        p_is_grill: false,
        p_is_termorobot: false,
    });
    assertEquals(result.pagination, {
        currentPage: 3000000000,
        pageSize: 25,
        totalPages: 3,
        totalItems: 61,
    });
    assertEquals(result.data, []);
});

Deno.test("uses v2 RPC and maps variant metadata when the feature is enabled", async () => {
    const calls: string[] = [];
    const client: AdminRecipesRpcClient = {
        rpc: async (name) => {
            calls.push(name);
            if (name === "recipe_variants_allowed") {
                return { data: true, error: null };
            }
            return {
                data: [{
                    id: 42,
                    name: "Lasagne",
                    author_id: "user",
                    author_username: null,
                    author_email: null,
                    category_name: null,
                    created_at: "2026-01-01",
                    average_rating: null,
                    ratings_count: 0,
                            visit_count: 3,
                    is_grill: false,
                    is_termorobot: false,
                    variant_name: "Wegetariańska",
                    active_variant_count: 2,
                    total_items: 1,
                }],
                error: null,
            };
        },
    };
    const result = await getAdminRecipes({ query: {}, client });
    assertEquals(calls, [
        "recipe_variants_allowed",
        "admin_get_recipes_page_v2",
    ]);
    assertEquals(result.data[0].variant_name, "Wegetariańska");
    assertEquals(result.data[0].active_variant_count, 2);
});

Deno.test("maps recipe fields, normalizes values, and rounds ratings", async () => {
    const result = await getAdminRecipes({
        query: {},
        client: clientFor([{
            id: "42",
            name: "Szarlotka",
            author_id: "00000000-0000-0000-0000-000000000001",
            author_username: " Kasia ",
            author_email: null,
            category_name: null,
            created_at: "2026-05-03T10:15:00Z",
            average_rating: "4.5",
            ratings_count: "2.9",
            visit_count: "7",
            is_grill: true,
            is_termorobot: null,
            total_items: "1",
        }], {}),
    });
    assertEquals(result.data[0], {
        id: 42,
        name: "Szarlotka",
        author_id: "00000000-0000-0000-0000-000000000001",
        author_username: "Kasia",
        author_email: null,
        category_name: null,
        created_at: "2026-05-03T10:15:00Z",
        average_rating: 4.5,
        ratings_count: 2,
        visit_count: 7,
        is_grill: true,
        is_termorobot: false,
    });
    assertEquals(result.sorting, { sort_by: "created_at", sort_dir: "desc" });
    const noRating = await getAdminRecipes({
        query: { sort_by: "average_rating", sort_dir: "asc" },
        client: clientFor([{
            id: 43,
            name: "Bez ocen",
            author_id: "00000000-0000-0000-0000-000000000002",
            author_username: null,
            author_email: null,
            category_name: null,
            created_at: "2026-05-03T10:15:00Z",
            average_rating: null,
            ratings_count: 0,
            visit_count: 0,
            is_grill: false,
            is_termorobot: false,
            total_items: 1,
        }], {}),
    });
    assertEquals(noRating.data[0].average_rating, null);
    assertEquals(noRating.data[0].author_username, null);
    assertEquals(noRating.data[0].author_email, null);
});

Deno.test("handles empty rows and non-finite values", async () => {
    const empty = await getAdminRecipes({
        query: {},
        client: clientFor([], {}),
    });
    assertEquals(empty.pagination.totalItems, 0);
    assertEquals(empty.pagination.totalPages, 0);

    const result = await getAdminRecipes({
        query: { page: Number.MAX_SAFE_INTEGER, page_size: 100 },
        client: clientFor([{
            id: "1",
            name: "x",
            author_id: "00000000-0000-0000-0000-000000000001",
            author_username: "",
            author_email: " ",
            category_name: "",
            created_at: "2026-01-01T00:00:00Z",
            average_rating: Number.NaN,
            ratings_count: Number.POSITIVE_INFINITY,
            visit_count: 0,
            is_grill: null,
            is_termorobot: false,
            total_items: "61",
        }], {}),
    });
    assertEquals(result.data[0].average_rating, null);
    assertEquals(result.data[0].ratings_count, 0);
    assertEquals(result.data[0].visit_count, 0);
    assertEquals(result.pagination.totalPages, 1);
});

Deno.test("calculates out-of-range and zero totals", async () => {
    const result = await getAdminRecipes({
        query: { page: 9 },
        client: clientFor([{ id: null, total_items: 61 }], {}),
    });
    assertEquals(result.pagination, {
        currentPage: 9,
        pageSize: 25,
        totalPages: 3,
        totalItems: 61,
    });
    const zero = await getAdminRecipes({
        query: { page_size: 50 },
        client: clientFor([{ id: null, total_items: 0 }], {}),
    });
    assertEquals(zero.pagination.totalPages, 0);
});

Deno.test("rejects malformed rows and missing total_items with coded errors", async () => {
    for (
        const data of [
            [{ id: 1, name: null, created_at: "2026-01-01", author_id: "id" }],
            [{ id: 1, name: "x", created_at: null, author_id: "id" }],
            [{ id: 1, name: "x", created_at: "2026-01-01", author_id: null }],
            [{ id: null, total_items: null }],
        ]
    ) {
        const error = await assertRejects(() =>
            getAdminRecipes({
                query: {},
                client: clientFor(data, {}),
            })
        );
        assertInstanceOf(error, ApplicationError);
        assertEquals(error.code, "INTERNAL_ERROR");
    }
});

Deno.test("rejects malformed visit counts instead of defaulting to zero", async () => {
    const error = await assertRejects(() =>
        getAdminRecipes({
            query: {},
            client: clientFor([{
                id: 1,
                name: "x",
                author_id: "id",
                created_at: "2026-01-01",
                visit_count: null,
            }], {}),
        })
    );
    assertEquals((error as ApplicationError).code, "INTERNAL_ERROR");
});

Deno.test("maps RPC errors to coded internal error", async () => {
    const client: AdminRecipesRpcClient = {
        rpc: async () => ({
            data: null,
            error: { message: "database unavailable" },
        }),
    };
    const error = await assertRejects(
        () => getAdminRecipes({ query: {}, client }),
        Error,
        "Failed to fetch admin recipes",
    );
    assertInstanceOf(error, ApplicationError);
    assertEquals(error.code, "INTERNAL_ERROR");
});

function ingredientsClient(
    recipe: Record<string, unknown> | null,
    normalized?: Record<string, unknown>,
) {
    const calls: string[] = [];
    const client: AdminRecipeIngredientsClient = {
        from: (table) => ({
            select: () => client.from(table),
            eq: (column) => {
                calls.push(`${table}.${column}`);
                return client.from(table);
            },
            is: (column) => {
                calls.push(`${table}.${column}`);
                return client.from(table);
            },
            maybeSingle: async () => ({
                data: table === "recipes" ? recipe : normalized ?? null,
                error: null,
            }),
        }),
    };
    return { client, calls };
}

Deno.test("maps admin ingredients and READY normalized names", async () => {
    const { client, calls } = ingredientsClient({
        id: 7,
        name: "Zupa",
        variant_name: null,
        ingredients: [
            { type: "header", content: "Sos" },
            { type: "item", content: "mąka" },
            { type: "item", content: "mąka" },
        ],
        normalized_ingredients_status: "READY",
    }, { items: [{ name: "mąka", amount: 1 }, { name: "mąka", amount: 2 }] });
    const result = await getAdminRecipeIngredients({ recipeId: 7, client });
    assertEquals(result.normalized_names, ["mąka", "mąka"]);
    assertEquals(result.ingredients.length, 3);
    assertEquals(calls, [
        "recipes.id",
        "recipes.visibility",
        "recipes.deleted_at",
        "recipe_normalized_ingredients.recipe_id",
    ]);
});

Deno.test("hides stale normalized names while pending or failed", async () => {
    for (const status of ["PENDING", "FAILED"] as const) {
        const { client } = ingredientsClient({
            id: 7,
            name: "Zupa",
            variant_name: "Wariant",
            ingredients: [],
            normalized_ingredients_status: status,
        }, { items: [{ name: "stara" }] });
        const result = await getAdminRecipeIngredients({ recipeId: 7, client });
        assertEquals(result.normalized_names, []);
    }
});

Deno.test("rejects inaccessible recipes and malformed READY data", async () => {
    const missing = ingredientsClient(null).client;
    const missingError = await assertRejects(() =>
        getAdminRecipeIngredients({ recipeId: 9, client: missing })
    );
    assertEquals((missingError as ApplicationError).code, "NOT_FOUND");
    const { client } = ingredientsClient({
        id: 7,
        name: "Zupa",
        variant_name: null,
        ingredients: [],
        normalized_ingredients_status: "READY",
    });
    const error = await assertRejects(() =>
        getAdminRecipeIngredients({ recipeId: 7, client })
    );
    assertEquals((error as ApplicationError).code, "INTERNAL_ERROR");
});

Deno.test("enqueues admin normalization and maps PENDING response", async () => {
    let functionName = "";
    let args: Record<string, unknown> | undefined;
    const client: AdminRecipeIngredientsNormalizationClient = {
        rpc: async (name, receivedArgs) => {
            functionName = name;
            args = receivedArgs;
            return {
                data: { recipe_id: "7", status: "PENDING" },
                error: null,
            };
        },
    };

    assertEquals(
        await normalizeAdminRecipeIngredients({ recipeId: 7, client }),
        { recipe_id: 7, status: "PENDING" },
    );
    assertEquals(functionName, "admin_enqueue_normalized_ingredients_refresh");
    assertEquals(args, { p_recipe_id: 7 });
});

Deno.test("maps inaccessible admin normalization recipe to NOT_FOUND", async () => {
    const client: AdminRecipeIngredientsNormalizationClient = {
        rpc: async () => ({
            data: null,
            error: { code: "NOTFD", message: "Recipe not found" },
        }),
    };
    const error = await assertRejects(() =>
        normalizeAdminRecipeIngredients({ recipeId: 7, client })
    );
    assertEquals((error as ApplicationError).code, "NOT_FOUND");
});

Deno.test("maps normalization RPC failures to INTERNAL_ERROR", async () => {
    const client: AdminRecipeIngredientsNormalizationClient = {
        rpc: async () => ({
            data: null,
            error: { code: "PGRST000", message: "database unavailable" },
        }),
    };
    const error = await assertRejects(() =>
        normalizeAdminRecipeIngredients({ recipeId: 7, client })
    );
    assertEquals((error as ApplicationError).code, "INTERNAL_ERROR");
});
