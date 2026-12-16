import { ApplicationError, handleError } from "../_shared/errors.ts";
import { logger } from "../_shared/logger.ts";
import { z } from "npm:zod@3.22.4";
import { requireAdminContext } from "./admin-auth.ts";
import {
    getAdminRecipeIngredients,
    getAdminRecipes,
    getAdminRecipeDetailVisits,
    normalizeAdminRecipeIngredients,
    classifyAdminRecipeImageOrigin,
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
    classifyRecipeImageOrigin?: typeof classifyAdminRecipeImageOrigin;
}

const defaultDeps: AdminRecipesHandlerDeps = {
    requireAdmin: requireAdminContext,
    getRecipes: getAdminRecipes,
    getRecipeIngredients: getAdminRecipeIngredients,
    getRecipeDetailVisits: getAdminRecipeDetailVisits,
    normalizeRecipeIngredients: normalizeAdminRecipeIngredients,
    classifyRecipeImageOrigin: classifyAdminRecipeImageOrigin,
};

function createSuccessResponse<T>(data: T): Response {
    return new Response(JSON.stringify(data), {
        status: 200,
        headers: { "Content-Type": "application/json" },
    });
}

const imageOriginBodySchema = z.object({
    image_origin: z.enum([
        "photography",
        "significant_modification",
        "full_visualization",
    ]),
}).strict();

export async function handlePatchAdminRecipeImageOrigin(
    req: Request,
    rawRecipeId: string,
    deps: AdminRecipesHandlerDeps = defaultDeps,
): Promise<Response> {
    try {
        await deps.requireAdmin(req);
        const recipeId = validateAdminRecipeId(rawRecipeId);
        const body = await req.json().catch(() => {
            throw new ApplicationError("VALIDATION_ERROR", "Invalid JSON");
        });
        const parsed = imageOriginBodySchema.safeParse(body);
        if (!parsed.success) {
            return new Response(JSON.stringify({
                code: "VALIDATION_ERROR",
                message: "Invalid image origin",
            }), { status: 400, headers: { "Content-Type": "application/json" } });
        }
        const classify = deps.classifyRecipeImageOrigin ?? classifyAdminRecipeImageOrigin;
        return createSuccessResponse(await classify({
            recipeId,
            imageOrigin: parsed.data.image_origin,
        }));
    } catch (error) {
        return handleError(error);
    }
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
