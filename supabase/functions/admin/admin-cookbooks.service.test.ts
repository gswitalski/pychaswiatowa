import { assertEquals, assertMatch, assertRejects } from "jsr:@std/assert@1";
import { ApplicationError } from "../_shared/errors.ts";
import {
    addAdminCookbookRecipes,
    type AdminCookbookClient,
    createAdminCookbook,
    deleteAdminCookbook,
    getAdminCookbookDetails,
    getAdminCookbookRecipeTargets,
    getAdminCookbooks,
    removeAdminCookbookRecipe,
    reorderAdminCookbookRecipes,
    searchAdminCookbookRecipes,
    setAdminCookbookCover,
    addAdminRecipeToCookbooks,
    updateAdminCookbookColor,
    updateAdminCookbookField,
} from "./admin.service.ts";

function createClient(
    result: { data: unknown; error: null | { code?: string; message: string } },
): AdminCookbookClient {
    const query = {
        select: () => query,
        order: () => query,
        eq: () => query,
        insert: () => query,
        update: () => query,
        delete: () => query,
        single: async () => result,
        then: (
            resolve: (value: typeof result) => unknown,
            reject?: (reason: unknown) => unknown,
        ) => Promise.resolve(result).then(resolve, reject),
    };
    return { from: () => query } as unknown as AdminCookbookClient;
}

Deno.test("returns complete cookbook list without audit author", async () => {
    const result = await getAdminCookbooks({
        client: createClient({
            data: [
                {
                    id: 2,
                    title: "Nowsza",
                    description: "",
                    subtitle: "",
                    title_color: "#FFFFFF",
                    is_published: false,
                    is_promoted: true,
                    created_at: "2026-12-06T12:00:00Z",
                    cover_image_path: "cookbooks/2/cover.jpg",
                    cookbook_recipes: [{ count: 5 }],
                },
            ],
            error: null,
        }),
    });

    assertEquals(result.data[0], {
        id: 2,
        title: "Nowsza",
        description: "",
        subtitle: "",
        title_color: "#FFFFFF",
        is_published: false,
        is_promoted: true,
        created_at: "2026-12-06T12:00:00Z",
        cover_image_path: "cookbooks/2/cover.jpg",
        cover_image_origin: null,
        cover_image_origin_locked: false,
        recipes_count: 5,
    });
    assertEquals("created_by" in result.data[0], false);
});

Deno.test("uses one relational list query and preserves deterministic ordering", async () => {
    const calls: string[] = [];
    const result = {
        data: [{ ...cookbook, cookbook_recipes: [{ count: 4 }] }],
        error: null,
    };
    const query = {
        select: (columns: string) => {
            calls.push(`select:${columns}`);
            return query;
        },
        order: (column: string, options: { ascending: boolean }) => {
            calls.push(`order:${column}:${options.ascending}`);
            return query;
        },
        then: (
            resolve: (value: typeof result) => unknown,
            reject?: (reason: unknown) => unknown,
        ) => Promise.resolve(result).then(resolve, reject),
    };
    const client = {
        from: (table: string) => {
            calls.push(`from:${table}`);
            return query;
        },
    } as unknown as AdminCookbookClient;

    await getAdminCookbooks({ client });

    assertEquals(calls, [
        "from:cookbooks",
        "select:id, title, description, subtitle, title_color, is_published, is_promoted, created_at, cover_image_path, cover_image_origin, cover_image_origin_locked, cookbook_recipes(count)",
        "order:created_at:false",
        "order:id:false",
    ]);
});

Deno.test("maps an empty cookbook recipe aggregate to zero and preserves null cover", async () => {
    const result = await getAdminCookbooks({
        client: createClient({
            data: [{
                ...cookbook,
                cover_image_path: null,
                cookbook_recipes: [],
            }],
            error: null,
        }),
    });

    assertEquals(result.data[0].cover_image_path, null);
    assertEquals(result.data[0].recipes_count, 0);
});

Deno.test("normalizes numeric-string cookbook recipe aggregate", async () => {
    const result = await getAdminCookbooks({
        client: createClient({
            data: [{
                ...cookbook,
                cover_image_path: "https://example.test/cover.png",
                cookbook_recipes: [{ count: "4" }],
            }],
            error: null,
        }),
    });

    assertEquals(result.data[0].recipes_count, 4);
});

Deno.test("accepts a real zero-count relation row", async () => {
    const result = await getAdminCookbooks({
        client: createClient({
            data: [{
                ...cookbook,
                cookbook_recipes: [{ count: 0 }],
            }],
            error: null,
        }),
    });

    assertEquals(result.data[0].recipes_count, 0);
});

Deno.test("rejects malformed cookbook recipe aggregate instead of returning zero", async () => {
    for (
        const cookbook_recipes of [
            undefined,
            null,
            "",
            { length: 0 },
            [{ count: -1 }],
            [{ count: "not-a-number" }],
            [{ count: "1e3" }],
            [{ count: ".0" }],
            [{ count: "0x10" }],
            [{ count: 1 }, { count: 2 }],
        ]
    ) {
        await assertRejects(
            () =>
                getAdminCookbooks({
                    client: createClient({
                        data: [{ ...cookbook, cookbook_recipes }],
                        error: null,
                    }),
                }),
            ApplicationError,
            "Invalid cookbook recipe count received from database",
        );
    }
});

Deno.test("propagates cookbook list query errors without partial data", async () => {
    await assertRejects(
        () =>
            getAdminCookbooks({
                client: createClient({
                    data: null,
                    error: { code: "PGRST000", message: "query failed" },
                }),
            }),
        ApplicationError,
        "Failed to fetch admin cookbooks",
    );
});

Deno.test("PS-145 creates a cookbook with server defaults", async () => {
    let inserted: Record<string, unknown> | null = null;
    const query = {
        insert: (values: Record<string, unknown>) => {
            inserted = values;
            return query;
        },
        select: () => query,
        single: async () => ({ data: cookbook, error: null }),
    };
    const client = {
        from: () => query,
    } as unknown as AdminCookbookClient;

    await createAdminCookbook({
        adminUserId: "admin-id",
        command: { title: "Zupy" },
        client,
    });

    assertEquals(inserted, {
        title: "Zupy",
        description: "",
        subtitle: "",
        is_published: false,
        is_promoted: false,
        title_color: "#FFFFFF",
        created_by: "admin-id",
    });
});

Deno.test("maps unique title violation to conflict", async () => {
    await assertRejects(
        () =>
            createAdminCookbook({
                adminUserId: "admin-id",
                command: {
                    title: "Zupa",
                },
                client: createClient({
                    data: null,
                    error: { code: "23505", message: "duplicate key" },
                }),
            }),
        ApplicationError,
        "Książka o tym tytule już istnieje.",
    );
});

Deno.test("PS-145 updates only the selected cookbook field", async () => {
    const updated = {
        ...cookbook,
        title: "Nowa nazwa",
    };
    const result = await updateAdminCookbookField({
        cookbookId: 4,
        command: {
            field: "title",
            value: "Nowa nazwa",
        },
        client: createClient({ data: updated, error: null }),
    });
    assertEquals(result.data, updated);
    assertEquals("created_by" in result.data, false);
});

Deno.test("PS-145 maps field update conflicts and not-found", async () => {
    await assertRejects(
        () =>
            updateAdminCookbookField({
                cookbookId: 4,
                command: {
                    field: "title",
                    value: "Zupa",
                },
                client: createClient({
                    data: null,
                    error: { code: "23505", message: "duplicate key" },
                }),
            }),
        ApplicationError,
        "Książka o tym tytule już istnieje.",
    );
    await assertRejects(
        () =>
            updateAdminCookbookField({
                cookbookId: 99,
                command: {
                    field: "description",
                    value: "Opis",
                },
                client: createClient({
                    data: null,
                    error: { code: "PGRST116", message: "not found" },
                }),
            }),
        ApplicationError,
        "Nie znaleziono książki.",
    );
});

Deno.test("PS-137 updates only title color and returns cookbook details", async () => {
    const { client, calls } = createPs131Client({
        queryResults: [{
            data: {
                ...cookbook,
                title_color: "#AABBCC",
            },
            error: null,
        }],
        rpcResults: [{
            data: {
                cookbook: {
                    ...cookbook,
                    title_color: "#AABBCC",
                },
                recipes: [],
            },
            error: null,
        }],
    });

    const result = await updateAdminCookbookColor({
        cookbookId: 4,
        command: { title_color: "#AABBCC" },
        client,
    });

    assertEquals(result.data.cookbook.title_color, "#AABBCC");
    assertEquals(calls[0], {
        name: "admin_get_cookbook_with_recipes",
        args: { p_cookbook_id: 4 },
    });
});

Deno.test("PS-134 deletes one cookbook and maps missing rows", async () => {
    await deleteAdminCookbook({
        cookbookId: 4,
        client: createClient({ data: { id: 4 }, error: null }),
    });
    await assertRejects(
        () =>
            deleteAdminCookbook({
                cookbookId: 99,
                client: createClient({
                    data: null,
                    error: { code: "PGRST116", message: "not found" },
                }),
            }),
        ApplicationError,
        "Nie znaleziono książki.",
    );
});

function createPs131Client(options: {
    rpcResults?: Array<
        { data: unknown; error: null | { code?: string; message: string } }
    >;
    queryResults?: Array<
        { data: unknown; error: null | { code?: string; message: string } }
    >;
}) {
    const rpcResults = [...(options.rpcResults ?? [])];
    const queryResults = [...(options.queryResults ?? [])];
    const calls: Array<{ name: string; args: Record<string, unknown> }> = [];
    const query = {
        select: () => query,
        order: () => query,
        eq: () => query,
        insert: () => query,
        update: () => query,
        delete: () => query,
        single: async () => queryResults.shift() ?? { data: null, error: null },
        then: (
            resolve: (value: unknown) => unknown,
            reject?: (reason: unknown) => unknown,
        ) => Promise.resolve(
            queryResults.shift() ?? { data: [], error: null },
        ).then(resolve, reject),
    };
    const client = {
        from: () => query,
        rpc: async (name: string, args: Record<string, unknown>) => {
            calls.push({ name, args });
            return rpcResults.shift() ?? { data: null, error: null };
        },
    } as unknown as AdminCookbookClient;
    return { client, calls };
}

const cookbook = {
    id: 4,
    title: "Zupy",
    description: "",
    subtitle: "Na jesień",
    title_color: "#FFFFFF",
    is_published: true,
    is_promoted: false,
    created_at: "2026-12-06T12:00:00Z",
};

Deno.test("PS-131 maps cookbook RPC details, order, null author and state flags", async () => {
    const { client, calls } = createPs131Client({
        rpcResults: [{
            data: {
                cookbook,
                recipes: [{
                    recipe_id: "8",
                    title: "Barszcz",
                    variant_name: "Podstawowa",
                    author_username: null,
                    image_path: "user/8/barszcz.webp",
                    image_origin: "full_visualization",
                    is_public: false,
                    is_deleted: true,
                    position: "0",
                }],
            },
            error: null,
        }],
    });
    const result = await getAdminCookbookDetails({ cookbookId: 4, client });
    assertEquals(result.recipes[0], {
        recipe_id: 8,
        title: "Barszcz",
        variant_name: "Podstawowa",
        author_username: null,
        image_path: "user/8/barszcz.webp",
        image_origin: "full_visualization",
        is_public: false,
        is_deleted: true,
        position: 0,
    });
    assertEquals(calls[0], {
        name: "admin_get_cookbook_with_recipes",
        args: { p_cookbook_id: 4 },
    });
});

Deno.test("PS-133 preserves variant-specific image paths and null values", async () => {
    const { client } = createPs131Client({
        rpcResults: [{
            data: {
                cookbook,
                recipes: [
                    {
                        recipe_id: 8,
                        title: "Barszcz",
                        variant_name: "Podstawowa",
                        author_username: null,
                        image_path: "user/8/barszcz.webp",
                        is_public: true,
                        is_deleted: false,
                        position: 0,
                    },
                    {
                        recipe_id: 9,
                        title: "Barszcz",
                        variant_name: "Wegańska",
                        author_username: null,
                        image_path: "user/9/barszcz-vegan.webp",
                        is_public: true,
                        is_deleted: false,
                        position: 1,
                    },
                    {
                        recipe_id: 10,
                        title: null,
                        variant_name: null,
                        author_username: null,
                        image_path: "",
                        image_origin: "photography",
                        is_public: false,
                        is_deleted: true,
                        position: 2,
                    },
                ],
            },
            error: null,
        }],
    });

    const result = await getAdminCookbookDetails({ cookbookId: 4, client });

    assertEquals(result.recipes.map((recipe) => recipe.image_path), [
        "user/8/barszcz.webp",
        "user/9/barszcz-vegan.webp",
        "",
    ]);
    assertEquals(result.recipes[2].image_origin, null);
});

Deno.test("PS-131 maps public search and marks existing recipes", async () => {
    const { client, calls } = createPs131Client({
        queryResults: [
            { data: { id: 4 }, error: null },
            { data: [{ recipe_id: "8" }], error: null },
        ],
        rpcResults: [{
            data: [{
                id: "8",
                title: "Barszcz",
                variant_name: "Podstawowa",
                author_username: null,
                has_more: true,
            }],
            error: null,
        }],
    });
    const result = await searchAdminCookbookRecipes({
        cookbookId: 4,
        title: "bar",
        client,
    });
    assertEquals(result, {
        data: [{
            id: 8,
            title: "Barszcz",
            variant_name: "Podstawowa",
            author_username: null,
            in_cookbook: true,
        }],
        has_more: true,
    });
    assertEquals(calls[0].name, "admin_search_public_recipe_variants");
});

Deno.test("PS-131 maps atomic add, idempotent remove and reorder RPC calls", async () => {
    const { client, calls } = createPs131Client({
        rpcResults: [
            { data: { added_recipe_ids: ["8", "9"] }, error: null },
            {
                data: {
                    cookbook,
                    recipes: [{
                        recipe_id: 8,
                        title: "Barszcz",
                        variant_name: "Podstawowa",
                        author_username: null,
                        image_path: "user/8/barszcz.webp",
                        is_public: true,
                        is_deleted: false,
                        position: 0,
                    }],
                },
                error: null,
            },
            { data: null, error: null },
            { data: null, error: null },
        ],
    });
    const added = await addAdminCookbookRecipes({
        cookbookId: 4,
        command: { recipe_ids: [8, 9] },
        client,
    });
    await removeAdminCookbookRecipe({ cookbookId: 4, recipeId: 8, client });
    await reorderAdminCookbookRecipes({
        cookbookId: 4,
        command: { recipe_ids: [9] },
        client,
    });
    assertEquals(added.added_recipe_ids, [8, 9]);
    assertEquals(added.data.recipes[0].image_path, "user/8/barszcz.webp");
    assertEquals(calls.map((call) => call.name), [
        "admin_add_cookbook_recipes",
        "admin_get_cookbook_with_recipes",
        "admin_remove_cookbook_recipe",
        "admin_reorder_cookbook_recipes",
    ]);
    assertEquals(calls[0].args, {
        p_cookbook_id: 4,
        p_recipe_ids: [8, 9],
    });
});

Deno.test("PS-131 maps conflict and not-found RPC errors to HTTP domain errors", async () => {
    const { client: conflictClient } = createPs131Client({
        rpcResults: [{
            data: null,
            error: { message: "CONFLICT: Recipe already belongs to cookbook" },
        }],
    });
    await assertRejects(
        () =>
            addAdminCookbookRecipes({
                cookbookId: 4,
                command: { recipe_ids: [8] },
                client: conflictClient,
            }),
        ApplicationError,
        "Nie udało się dodać przepisów. Część zaznaczonych nie jest już dostępna albo jest już w książce.",
    );

    const { client: notFoundClient } = createPs131Client({
        rpcResults: [{
            data: null,
            error: { message: "NOT_FOUND: Cookbook not found" },
        }],
    });
    await assertRejects(
        () =>
            removeAdminCookbookRecipe({
                cookbookId: 99,
                recipeId: 8,
                client: notFoundClient,
            }),
        ApplicationError,
        "Nie znaleziono książki.",
    );
});

Deno.test("PS-136 copies a public cookbook recipe and removes the previous cover", async () => {
    const removed: string[][] = [];
    const { client, calls } = createPs131Client({
        queryResults: [
            { data: { recipe_id: 8 }, error: null },
            {
                data: {
                    image_path: "users/1/source.webp",
                    visibility: "PUBLIC",
                    deleted_at: null,
                },
                error: null,
            },
        ],
        rpcResults: [
            {
                data: { previous_cover_image_path: "cookbooks/4/old.webp" },
                error: null,
            },
            { data: { cookbook, recipes: [] }, error: null },
        ],
    });
    client.storage = {
        from: () => ({
            copy: async () => ({ error: null }),
            remove: async (paths: string[]) => {
                removed.push(paths);
                return { error: null };
            },
        }),
    };

    const result = await setAdminCookbookCover({
        cookbookId: 4,
        command: { recipe_id: 8 },
        client,
    });

    assertEquals(result.data.cookbook.cover_image_path, null);
    assertEquals(calls[0], {
        name: "admin_set_cookbook_cover",
        args: {
            p_cookbook_id: 4,
            p_recipe_id: 8,
            p_cover_image_path: calls[0].args.p_cover_image_path,
        },
    });
    assertEquals(removed, [["cookbooks/4/old.webp"]]);
});

Deno.test("PS-136 uploads a remote recipe image instead of copying the URL", async () => {
    const sourceUrl = "https://images.unsplash.com/photo-1.jpg?w=400";
    const imageBytes = new Uint8Array([1, 2, 3, 4]);
    const uploaded: Array<{
        path: string;
        body: Uint8Array;
        contentType?: string;
    }> = [];
    const removed: string[][] = [];
    let copyCalls = 0;
    const originalFetch = globalThis.fetch;

    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
        assertEquals(String(input), sourceUrl);
        assertEquals(
            new Headers(init?.headers).get("accept"),
            "image/jpeg, image/png, image/webp",
        );
        return Promise.resolve(
            new Response(imageBytes, {
                status: 200,
                headers: { "Content-Type": "image/png" },
            }),
        );
    }) as typeof fetch;

    try {
        const { client, calls } = createPs131Client({
            queryResults: [
                { data: { recipe_id: 8 }, error: null },
                {
                    data: {
                        image_path: `  ${sourceUrl}`,
                        visibility: "PUBLIC",
                        deleted_at: null,
                    },
                    error: null,
                },
            ],
            rpcResults: [
                {
                    data: {
                        previous_cover_image_path:
                            "https://images.unsplash.com/old-cover.jpg",
                    },
                    error: null,
                },
                { data: { cookbook, recipes: [] }, error: null },
            ],
        });
        const recipeImages = {
            bound: true,
            copy: async () => {
                copyCalls += 1;
                return { error: null };
            },
            async upload(
                path: string,
                body: Uint8Array,
                options?: { contentType?: string },
            ) {
                assertEquals(this.bound, true);
                uploaded.push({
                    path,
                    body,
                    contentType: options?.contentType,
                });
                return { error: null };
            },
            remove: async (paths: string[]) => {
                removed.push(paths);
                return { error: null };
            },
        };
        client.storage = {
            from: (bucket: string) => {
                assertEquals(bucket, "recipe-images");
                return recipeImages;
            },
        };

        await setAdminCookbookCover({
            cookbookId: 4,
            command: { recipe_id: 8 },
            client,
        });

        assertEquals(copyCalls, 0);
        assertEquals(uploaded.length, 1);
        assertEquals(uploaded[0].body, imageBytes);
        assertEquals(uploaded[0].contentType, "image/png");
        assertMatch(uploaded[0].path, /^cookbooks\/4\/cover_\d+\.png$/);
        assertEquals(calls[0].args.p_cover_image_path, uploaded[0].path);
        assertEquals(removed, []);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

Deno.test("PS-136 rejects a recipe without a public non-empty image", async () => {
    const { client } = createPs131Client({
        queryResults: [
            { data: { recipe_id: 8 }, error: null },
            {
                data: {
                    image_path: " ",
                    visibility: "PUBLIC",
                    deleted_at: null,
                },
                error: null,
            },
        ],
    });
    client.storage = {
        from: () => ({
            copy: async () => ({ error: null }),
            remove: () => Promise.resolve({ error: null }),
        }),
    };

    await assertRejects(
        () =>
            setAdminCookbookCover({
                cookbookId: 4,
                command: { recipe_id: 8 },
                client,
            }),
        ApplicationError,
        "Nie udało się zapisać okładki.",
    );
});

Deno.test("PS-141 returns both cookbook types in created/id descending order", async () => {
    const { client, calls } = createPs131Client({
        queryResults: [
            {
                data: { id: 8, visibility: "PUBLIC", deleted_at: null },
                error: null,
            },
            {
                data: [
                    { id: "2", title: "Szkice", is_published: false },
                    { id: "1", title: "Publikacje", is_published: true },
                ],
                error: null,
            },
            {
                data: [{ cookbook_id: "1", recipe_id: "8" }],
                error: null,
            },
        ],
    });

    const result = await getAdminCookbookRecipeTargets({ recipeId: 8, client });

    assertEquals(result, {
        data: [
            { id: 2, title: "Szkice", is_published: false, in_cookbook: false },
            {
                id: 1,
                title: "Publikacje",
                is_published: true,
                in_cookbook: true,
            },
        ],
    });
    assertEquals(calls, []);
});

Deno.test("PS-141 returns an empty target list", async () => {
    const { client } = createPs131Client({
        queryResults: [
            {
                data: { id: 8, visibility: "PUBLIC", deleted_at: null },
                error: null,
            },
            { data: [], error: null },
            { data: [], error: null },
        ],
    });

    assertEquals(
        await getAdminCookbookRecipeTargets({ recipeId: 8, client }),
        { data: [] },
    );
});

Deno.test("PS-141 rejects private, shared, and deleted recipes", async () => {
    for (
        const recipe of [
            { id: 8, visibility: "PRIVATE", deleted_at: null },
            { id: 9, visibility: "SHARED", deleted_at: null },
            {
                id: 10,
                visibility: "PUBLIC",
                deleted_at: "2026-12-11T00:00:00Z",
            },
        ]
    ) {
        const { client } = createPs131Client({
            queryResults: [{ data: recipe, error: null }],
        });

        await assertRejects(
            () =>
                getAdminCookbookRecipeTargets({ recipeId: recipe.id, client }),
            ApplicationError,
            "Przepis nie jest już dostępny.",
        );
    }
});

Deno.test("PS-141 maps not-found recipe and target query errors", async () => {
    const { client: missingClient } = createPs131Client({
        queryResults: [{
            data: null,
            error: { code: "PGRST116", message: "not found" },
        }],
    });
    await assertRejects(
        () =>
            getAdminCookbookRecipeTargets({
                recipeId: 99,
                client: missingClient,
            }),
        ApplicationError,
        "Nie znaleziono przepisu.",
    );

    const { client: errorClient } = createPs131Client({
        queryResults: [
            {
                data: { id: 8, visibility: "PUBLIC", deleted_at: null },
                error: null,
            },
            {
                data: null,
                error: { code: "XX000", message: "database error" },
            },
            { data: [], error: null },
        ],
    });
    await assertRejects(
        () =>
            getAdminCookbookRecipeTargets({ recipeId: 8, client: errorClient }),
        ApplicationError,
        "Nie udało się wczytać książek.",
    );
});

Deno.test("PS-141 adds one or many cookbooks through one RPC without extra fields", async () => {
    const { client, calls } = createPs131Client({
        rpcResults: [
            { data: { added_cookbook_ids: ["2"] }, error: null },
            { data: { added_cookbook_ids: ["2", "3"] }, error: null },
        ],
    });

    assertEquals(
        await addAdminRecipeToCookbooks({
            recipeId: 8,
            command: { recipe_id: 8, cookbook_ids: [2] },
            client,
        }),
        { added_cookbook_ids: [2] },
    );
    assertEquals(
        await addAdminRecipeToCookbooks({
            recipeId: 8,
            command: { recipe_id: 8, cookbook_ids: [2, 3] },
            client,
        }),
        { added_cookbook_ids: [2, 3] },
    );
    assertEquals(calls, [
        {
            name: "admin_add_recipe_to_cookbooks",
            args: { p_recipe_id: 8, p_cookbook_ids: [2] },
        },
        {
            name: "admin_add_recipe_to_cookbooks",
            args: { p_recipe_id: 8, p_cookbook_ids: [2, 3] },
        },
    ]);
});

Deno.test("PS-141 rejects path/body mismatch and maps conflict/internal RPC errors", async () => {
    const { client } = createPs131Client({
        rpcResults: [
            { data: null, error: { message: "CONFLICT: already linked" } },
            { data: null, error: { message: "unexpected database failure" } },
        ],
    });

    await assertRejects(
        () =>
            addAdminRecipeToCookbooks({
                recipeId: 8,
                command: { recipe_id: 9, cookbook_ids: [2] },
                client,
            }),
        ApplicationError,
        "Identyfikator przepisu nie zgadza się ze ścieżką.",
    );
    await assertRejects(
        () =>
            addAdminRecipeToCookbooks({
                recipeId: 8,
                command: { recipe_id: 8, cookbook_ids: [2, 3] },
                client,
            }),
        ApplicationError,
        "Nie udało się dodać przepisu.",
    );
    await assertRejects(
        () =>
            addAdminRecipeToCookbooks({
                recipeId: 8,
                command: { recipe_id: 8, cookbook_ids: [2] },
                client,
            }),
        ApplicationError,
        "Nie udało się dodać przepisu.",
    );
});
