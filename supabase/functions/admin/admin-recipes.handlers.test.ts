import { assertEquals } from "jsr:@std/assert@1";
import { ApplicationError } from "../_shared/errors.ts";
import {
    handleGetAdminRecipeDetailVisits,
    handleGetAdminRecipeIngredients,
    handleGetAdminRecipes,
    handleNormalizeAdminRecipeIngredients,
} from "./admin-recipes.handlers.ts";
import { adminRouter } from "./admin.handlers.ts";

const response = {
    data: [],
    pagination: { currentPage: 1, pageSize: 25, totalPages: 0, totalItems: 0 },
    sorting: { sort_by: "created_at" as const, sort_dir: "desc" as const },
};

Deno.test("recipe visits require admin before validation and service", async () => {
    let called = false;
    const result = await handleGetAdminRecipeDetailVisits(
        new Request("http://localhost/admin/recipes/0/visits?page_size=0"),
        "0",
        {
            requireAdmin: async () => {
                throw new ApplicationError("FORBIDDEN", "Admin role is required");
            },
            getRecipes: async () => response,
            getRecipeDetailVisits: async () => {
                called = true;
                return {} as never;
            },
        },
    );
    assertEquals(result.status, 403);
    assertEquals(called, false);
});

Deno.test("recipe visits validate query and route before generic recipe path", async () => {
    const visitsResponse = {
        data: [],
        pagination: {
            currentPage: 1,
            pageSize: 25,
            totalPages: 0,
            totalItems: 0,
        },
    };
    let received: unknown;
    const direct = await handleGetAdminRecipeDetailVisits(
        new Request("http://localhost/admin/recipes/7/visits?page=2&page_size=10"),
        "7",
        {
            requireAdmin: async () => ({ userId: "admin-id" }),
            getRecipes: async () => response,
            getRecipeDetailVisits: async (params) => {
                received = params;
                return visitsResponse;
            },
        },
    );
    assertEquals(direct.status, 200);
    assertEquals(received, { recipeId: 7, page: 2, page_size: 10 });
    assertEquals(await direct.json(), visitsResponse);

    const invalid = await handleGetAdminRecipeDetailVisits(
        new Request("http://localhost/admin/recipes/7/visits?page_size=0"),
        "7",
        {
            requireAdmin: async () => ({ userId: "admin-id" }),
            getRecipes: async () => response,
            getRecipeDetailVisits: async () => {
                throw new Error("should not call");
            },
        },
    );
    assertEquals(invalid.status, 400);

    const method = await adminRouter(
        new Request("http://localhost/admin/recipes/7/visits", { method: "POST" }),
    );
    assertEquals(method.status, 405);
    assertEquals(method.headers.get("Allow"), "GET, OPTIONS");
});

Deno.test("authorizes before validating and does not call service on denial", async () => {
    let called = false;
    const result = await handleGetAdminRecipes(
        new Request("http://localhost/admin/recipes?page_size=0"),
        {
            requireAdmin: async () => {
                throw new ApplicationError(
                    "FORBIDDEN",
                    "Admin role is required",
                );
            },
            getRecipes: async () => {
                called = true;
                return response;
            },
        },
    );
    assertEquals(result.status, 403);
    assertEquals((await result.json()).code, "FORBIDDEN");
    assertEquals(called, false);
});

Deno.test("returns unauthorized before validating malformed query", async () => {
    let called = false;
    const result = await handleGetAdminRecipes(
        new Request("http://localhost/admin/recipes?page_size=0"),
        {
            requireAdmin: async () => {
                throw new ApplicationError(
                    "UNAUTHORIZED",
                    "Authentication required",
                );
            },
            getRecipes: async () => {
                called = true;
                return response;
            },
        },
    );
    assertEquals(result.status, 401);
    assertEquals((await result.json()).code, "UNAUTHORIZED");
    assertEquals(called, false);
});

Deno.test("returns bad request and skips service after authorized validation failure", async () => {
    let called = false;
    const result = await handleGetAdminRecipes(
        new Request("http://localhost/admin/recipes?page_size=0"),
        {
            requireAdmin: async () => ({ userId: "admin-id" }),
            getRecipes: async () => {
                called = true;
                return response;
            },
        },
    );
    assertEquals(result.status, 400);
    assertEquals(called, false);
    assertEquals((await result.json()).code, "VALIDATION_ERROR");
});

Deno.test("returns service response for an authorized admin", async () => {
    let received: unknown;
    const result = await handleGetAdminRecipes(
        new Request("http://localhost/admin/recipes?sort_by=name&sort_dir=asc"),
        {
            requireAdmin: async () => ({ userId: "admin-id" }),
            getRecipes: async ({ query }) => {
                received = query;
                return response;
            },
        },
    );
    assertEquals(result.status, 200);
    assertEquals(received, { sort_by: "name", sort_dir: "asc" });
    assertEquals(await result.json(), response);
});

Deno.test("maps service failure to 500", async () => {
    const result = await handleGetAdminRecipes(
        new Request("http://localhost/admin/recipes"),
        {
            requireAdmin: async () => ({ userId: "admin-id" }),
            getRecipes: async () => {
                throw new ApplicationError("INTERNAL_ERROR", "failure");
            },
        },
    );
    assertEquals(result.status, 500);
    assertEquals((await result.json()).code, "INTERNAL_ERROR");
});

Deno.test("router returns method and path errors and missing-token 401", async () => {
    const method = await adminRouter(
        new Request("http://localhost/admin/recipes", { method: "POST" }),
    );
    assertEquals(method.status, 405);
    assertEquals(method.headers.get("Allow"), "GET, OPTIONS");
    assertEquals((await method.json()).code, "METHOD_NOT_ALLOWED");

    const child = await adminRouter(
        new Request("http://localhost/admin/recipes/1"),
    );
    assertEquals(child.status, 404);
    assertEquals((await child.json()).code, "NOT_FOUND");
    const trailing = await adminRouter(
        new Request("http://localhost/admin/recipes/"),
    );
    assertEquals(trailing.status, 404);
    assertEquals((await trailing.json()).code, "NOT_FOUND");
    const unauthorized = await adminRouter(
        new Request("http://localhost/admin/recipes"),
    );
    assertEquals(unauthorized.status, 401);
    assertEquals((await unauthorized.json()).code, "UNAUTHORIZED");
});

Deno.test("admin ingredients handler validates authorization and recipe ID", async () => {
    let called = false;
    const denied = await handleGetAdminRecipeIngredients(
        new Request("http://localhost/admin/recipes/0/ingredients"),
        "0",
        {
            requireAdmin: async () => {
                throw new ApplicationError(
                    "FORBIDDEN",
                    "Admin role is required",
                );
            },
            getRecipeIngredients: async () => {
                called = true;
                return {} as never;
            },
            getRecipes: async () => response,
        },
    );
    assertEquals(denied.status, 403);
    assertEquals(called, false);

    const invalid = await handleGetAdminRecipeIngredients(
        new Request("http://localhost/admin/recipes/0/ingredients"),
        "0",
        {
            requireAdmin: async () => ({ userId: "admin-id" }),
            getRecipes: async () => response,
        },
    );
    assertEquals(invalid.status, 400);
    assertEquals((await invalid.json()).code, "VALIDATION_ERROR");
});

Deno.test("admin ingredients handler returns DTO and router routes before recipes", async () => {
    const response = {
        recipe_id: 7,
        recipe_name: "Zupa",
        variant_name: null,
        ingredients: [],
        normalized_ingredients_status: "PENDING" as const,
        normalized_names: [],
    };
    const recipesResponse = {
        data: [],
        pagination: {
            currentPage: 1,
            pageSize: 25,
            totalPages: 0,
            totalItems: 0,
        },
        sorting: { sort_by: "created_at" as const, sort_dir: "desc" as const },
    };
    const direct = await handleGetAdminRecipeIngredients(
        new Request("http://localhost/admin/recipes/7/ingredients"),
        "7",
        {
            requireAdmin: async () => ({ userId: "admin-id" }),
            getRecipeIngredients: async ({ recipeId }) => {
                assertEquals(recipeId, 7);
                return response;
            },
            getRecipes: async () => recipesResponse,
        },
    );
    assertEquals(direct.status, 200);
    assertEquals(await direct.json(), response);

    const method = await adminRouter(
        new Request("http://localhost/admin/recipes/7/ingredients", {
            method: "POST",
        }),
    );
    assertEquals(method.status, 405);
});

Deno.test("admin normalization requires admin and validates recipe ID", async () => {
    let called = false;
    const denied = await handleNormalizeAdminRecipeIngredients(
        new Request("http://localhost/admin/recipes/0/ingredients/normalize", {
            method: "POST",
        }),
        "0",
        {
            requireAdmin: async () => {
                throw new ApplicationError(
                    "FORBIDDEN",
                    "Admin role is required",
                );
            },
            getRecipes: async () => response,
            normalizeRecipeIngredients: async () => {
                called = true;
                return { recipe_id: 0, status: "PENDING" };
            },
        },
    );
    assertEquals(denied.status, 403);
    assertEquals(called, false);

    const invalid = await handleNormalizeAdminRecipeIngredients(
        new Request("http://localhost/admin/recipes/0/ingredients/normalize", {
            method: "POST",
        }),
        "0",
        {
            requireAdmin: async () => ({ userId: "admin-id" }),
            getRecipes: async () => response,
        },
    );
    assertEquals(invalid.status, 400);
});

Deno.test("admin normalization returns PENDING and routes before shorter path", async () => {
    const direct = await handleNormalizeAdminRecipeIngredients(
        new Request("http://localhost/admin/recipes/7/ingredients/normalize", {
            method: "POST",
        }),
        "7",
        {
            requireAdmin: async () => ({ userId: "admin-id" }),
            getRecipes: async () => response,
            normalizeRecipeIngredients: async ({ recipeId }) => ({
                recipe_id: recipeId,
                status: "PENDING",
            }),
        },
    );
    assertEquals(direct.status, 200);
    assertEquals(await direct.json(), { recipe_id: 7, status: "PENDING" });

    const method = await adminRouter(
        new Request(
            "http://localhost/admin/recipes/7/ingredients/normalize",
            { method: "GET" },
        ),
    );
    assertEquals(method.status, 405);
    assertEquals(method.headers.get("Allow"), "POST, OPTIONS");
});
