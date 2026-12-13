import { handleError } from "../_shared/errors.ts";
import { logger } from "../_shared/logger.ts";
import { requireAdminContext } from "./admin-auth.ts";
import {
    getAdminRecipeIngredients,
    getAdminRecipes,
    getAdminRecipeDetailVisits,
    normalizeAdminRecipeIngredients,
} from "./admin-recipes.service.ts";
import {
    validateAdminRecipeId,
    validateAdminRecipesQuery,
    validateAdminRecipeVisitsQuery,
} from "./admin-recipes.types.ts";

export interface AdminRecipesHandlerDeps {
    requireAdmin: (req: Request) => Promise<{ userId: string }>;
    getRecipes: typeof getAdminRecipes;
    getRecipeIngredients?: typeof getAdminRecipeIngredients;
    getRecipeDetailVisits?: typeof getAdminRecipeDetailVisits;
    normalizeRecipeIngredients?: typeof normalizeAdminRecipeIngredients;
}

const defaultDeps: AdminRecipesHandlerDeps = {
    requireAdmin: requireAdminContext,
    getRecipes: getAdminRecipes,
    getRecipeIngredients: getAdminRecipeIngredients,
    getRecipeDetailVisits: getAdminRecipeDetailVisits,
    normalizeRecipeIngredients: normalizeAdminRecipeIngredients,
};

function createSuccessResponse<T>(data: T): Response {
    return new Response(JSON.stringify(data), {
        status: 200,
        headers: { "Content-Type": "application/json" },
    });
}

export async function handleGetAdminRecipeDetailVisits(
    req: Request,
    rawRecipeId: string,
    deps: AdminRecipesHandlerDeps = defaultDeps,
): Promise<Response> {
    try {
        const { userId } = await deps.requireAdmin(req);
        const recipeId = validateAdminRecipeId(rawRecipeId);
        const query = validateAdminRecipeVisitsQuery(new URL(req.url).searchParams);
        const getVisits = deps.getRecipeDetailVisits ?? getAdminRecipeDetailVisits;
        const response = await getVisits({ recipeId, ...query });
        logger.info("[admin] GET /admin/recipes/:id/visits completed", {
            userId,
            recipeId,
            page: response.pagination.currentPage,
        });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handleGetAdminRecipeIngredients(
    req: Request,
    rawRecipeId: string,
    deps: AdminRecipesHandlerDeps = defaultDeps,
): Promise<Response> {
    try {
        const { userId } = await deps.requireAdmin(req);
        const recipeId = validateAdminRecipeId(rawRecipeId);
        const getIngredients = deps.getRecipeIngredients ??
            getAdminRecipeIngredients;
        const response = await getIngredients({ recipeId });
        logger.info("[admin] GET /admin/recipes/:id/ingredients completed", {
            userId,
            recipeId,
        });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handleGetAdminRecipes(
    req: Request,
    deps: AdminRecipesHandlerDeps = defaultDeps,
): Promise<Response> {
    try {
        const { userId } = await deps.requireAdmin(req);
        const query = validateAdminRecipesQuery(new URL(req.url).searchParams);
        const response = await deps.getRecipes({ query });
        logger.info("[admin] GET /admin/recipes completed", {
            userId,
            query,
            totalItems: response.pagination.totalItems,
        });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handleNormalizeAdminRecipeIngredients(
    req: Request,
    rawRecipeId: string,
    deps: AdminRecipesHandlerDeps = defaultDeps,
): Promise<Response> {
    try {
        const { userId } = await deps.requireAdmin(req);
        const recipeId = validateAdminRecipeId(rawRecipeId);
        const normalize = deps.normalizeRecipeIngredients ??
            normalizeAdminRecipeIngredients;
        const response = await normalize({ recipeId });
        logger.info(
            "[admin] POST /admin/recipes/:id/ingredients/normalize completed",
            { userId, recipeId, status: response.status },
        );
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}
