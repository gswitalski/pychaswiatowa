/**
 * Admin Handlers
 * HTTP handlers and router for admin-only endpoints.
 */

import { handleError } from "../_shared/errors.ts";
import { logger } from "../_shared/logger.ts";
import { requireAdminContext } from "./admin-auth.ts";
import {
    handleGetAdminUserAiCredits,
    handlePatchAdminUserAiCredits,
} from "./admin-ai-credits.handlers.ts";
import { updateAdminCookbookFlag } from "./admin-cookbook-flags.service.ts";
import {
    generateAdminCookbookAiCover,
    setAdminCookbookAiCover,
} from "./admin-cookbook-ai-cover.service.ts";
import {
    generateAdminCookbookText,
    updateAdminCookbookTexts,
} from "./admin-cookbook-text.service.ts";
import {
    parseAdminCookbookFlagBody,
    type UpdateAdminCookbookFlagResponseDto,
} from "./admin-cookbook-flags.types.ts";
import {
    handleGetAdminRecipeIngredients,
    handleGetAdminRecipeDetailVisits,
    handleGetAdminRecipes,
    handleNormalizeAdminRecipeIngredients,
    handlePatchAdminRecipeImageOrigin,
} from "./admin-recipes.handlers.ts";
import {
    addAdminCookbookRecipes,
    addAdminRecipeToCookbooks,
    type AdminHealthDto,
    type AdminSummaryDto,
    createAdminCookbook,
    deleteAdminCookbook,
    getAdminCookbookDetails,
    getAdminCookbookRecipeTargets,
    getAdminCookbooks,
    getAdminHealth,
    getAdminSummary,
    getAdminUsers,
    removeAdminCookbookRecipe,
    reorderAdminCookbookRecipes,
    searchAdminCookbookRecipes,
    setAdminCookbookCover,
    updateAdminCookbookColor,
    updateAdminCookbookField,
    updateUserRole,
} from "./admin.service.ts";
import {
    type AddAdminCookbookRecipesResponseDto,
    type AddAdminRecipeToCookbooksResponseDto,
    type CreateAdminCookbookResponseDto,
    type GenerateAdminCookbookAiCoverResponseDto,
    type GenerateAdminCookbookTextResponseDto,
    type GetAdminCookbookDetailsResponseDto,
    type GetAdminCookbookRecipeTargetsResponseDto,
    type GetAdminCookbooksResponseDto,
    type GetAdminUsersResponseDto,
    parseAdminCookbookAiCoverBody,
    parseAdminCookbookCoverBody,
    parseAdminCookbookOrderBody,
    parseAdminCookbookRecipesBody,
    parseAdminCookbookTextsBody,
    parseAdminRecipeToCookbooksBody,
    parseAndValidateAdminCookbookBody,
    parseAndValidateAdminCookbookColorBody,
    parseAndValidateAdminCookbookFieldBody,
    parseAndValidateAdminUserRoleBody,
    type SearchAdminCookbookRecipesResponseDto,
    type SetAdminCookbookAiCoverResponseDto,
    type SetAdminCookbookCoverResponseDto,
    type UpdateAdminCookbookColorResponseDto,
    type UpdateAdminCookbookFieldResponseDto,
    type UpdateAdminCookbookTextsResponseDto,
    type UpdateAdminUserRoleResponseDto,
    validateAdminCookbookId,
    validateAdminCookbookSearch,
    validateAdminRecipeId,
    validateAdminUserRoleParams,
    validateAdminUsersQuery,
} from "./admin.types.ts";

function createSuccessResponse<T>(data: T, status = 200): Response {
    return new Response(JSON.stringify(data), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

function createMethodNotAllowedResponse(
    method: string,
    allowedMethods: string,
): Response {
    logger.warn("[admin] Method not allowed", { method, allowedMethods });
    return new Response(
        JSON.stringify({
            code: "METHOD_NOT_ALLOWED",
            message: `Method ${method} not allowed`,
        }),
        {
            status: 405,
            headers: {
                "Content-Type": "application/json",
                Allow: allowedMethods,
            },
        },
    );
}

function createNotFoundResponse(): Response {
    return new Response(
        JSON.stringify({
            code: "NOT_FOUND",
            message: "Endpoint not found",
        }),
        {
            status: 404,
            headers: { "Content-Type": "application/json" },
        },
    );
}

export async function handleGetAdminSummary(req: Request): Promise<Response> {
    try {
        const { userId } = await requireAdminContext(req);
        const response: AdminSummaryDto = await getAdminSummary();

        logger.info("[admin] GET /admin/summary completed", { userId });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handleGetAdminHealth(req: Request): Promise<Response> {
    try {
        const { userId } = await requireAdminContext(req);
        const response: AdminHealthDto = await getAdminHealth();

        logger.info("[admin] GET /admin/health completed", { userId });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handleGetAdminUsers(req: Request): Promise<Response> {
    try {
        const { userId } = await requireAdminContext(req);
        const query = validateAdminUsersQuery(new URL(req.url).searchParams);
        const response: GetAdminUsersResponseDto = await getAdminUsers({
            query,
        });

        logger.info("[admin] GET /admin/users completed", { userId, query });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handleGetAdminCookbooks(req: Request): Promise<Response> {
    try {
        const { userId } = await requireAdminContext(req);
        const response: GetAdminCookbooksResponseDto =
            await getAdminCookbooks();
        logger.info("[admin] GET /admin/cookbooks completed", { userId });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handleGetAdminCookbookRecipeTargets(
    req: Request,
    rawRecipeId: string,
): Promise<Response> {
    try {
        const { userId } = await requireAdminContext(req);
        const recipeId = validateAdminRecipeId(rawRecipeId);
        const response: GetAdminCookbookRecipeTargetsResponseDto =
            await getAdminCookbookRecipeTargets({ recipeId });
        logger.info("[admin] GET recipe cookbook targets completed", {
            userId,
            recipeId,
        });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handlePostAdminRecipeToCookbooks(
    req: Request,
    rawRecipeId: string,
): Promise<Response> {
    try {
        const { userId } = await requireAdminContext(req);
        const recipeId = validateAdminRecipeId(rawRecipeId);
        const command = await parseAdminRecipeToCookbooksBody(req);
        const response: AddAdminRecipeToCookbooksResponseDto =
            await addAdminRecipeToCookbooks({ recipeId, command });
        logger.info("[admin] POST recipe cookbook targets completed", {
            userId,
            recipeId,
            cookbookCount: command.cookbook_ids.length,
        });
        return createSuccessResponse(response, 201);
    } catch (error) {
        return handleError(error);
    }
}

export async function handlePostAdminCookbook(req: Request): Promise<Response> {
    try {
        const { userId } = await requireAdminContext(req);
        const command = await parseAndValidateAdminCookbookBody(req);
        const response: CreateAdminCookbookResponseDto =
            await createAdminCookbook({
                adminUserId: userId,
                command,
            });
        logger.info("[admin] POST /admin/cookbooks completed", {
            userId,
            cookbookId: response.data.id,
        });
        return createSuccessResponse(response, 201);
    } catch (error) {
        return handleError(error);
    }
}

export async function handlePatchAdminCookbookField(
    req: Request,
    rawCookbookId: string,
): Promise<Response> {
    try {
        const { userId } = await requireAdminContext(req);
        const cookbookId = validateAdminCookbookId(rawCookbookId);
        const command = await parseAndValidateAdminCookbookFieldBody(req);
        const response: UpdateAdminCookbookFieldResponseDto =
            await updateAdminCookbookField({ cookbookId, command });
        logger.info("[admin] PATCH /admin/cookbooks/:id/field completed", {
            userId,
            cookbookId,
        });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handleDeleteAdminCookbook(
    req: Request,
    rawCookbookId: string,
): Promise<Response> {
    try {
        const { userId } = await requireAdminContext(req);
        const cookbookId = validateAdminCookbookId(rawCookbookId);
        await deleteAdminCookbook({ cookbookId });
        logger.info("[admin] DELETE /admin/cookbooks/:id completed", {
            userId,
            cookbookId,
        });
        return new Response(null, { status: 204 });
    } catch (error) {
        return handleError(error);
    }
}

export async function handlePatchAdminCookbookColor(
    req: Request,
    rawCookbookId: string,
): Promise<Response> {
    try {
        const { userId } = await requireAdminContext(req);
        const cookbookId = validateAdminCookbookId(rawCookbookId);
        const command = await parseAndValidateAdminCookbookColorBody(req);
        const response: UpdateAdminCookbookColorResponseDto =
            await updateAdminCookbookColor({ cookbookId, command });
        logger.info(
            "[admin] PATCH /admin/cookbooks/:id/title-color completed",
            {
                userId,
                cookbookId,
            },
        );
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handlePatchAdminCookbookFlag(
    req: Request,
    rawCookbookId: string,
): Promise<Response> {
    try {
        const { userId } = await requireAdminContext(req);
        const cookbookId = validateAdminCookbookId(rawCookbookId);
        const command = await parseAdminCookbookFlagBody(req);
        const response: UpdateAdminCookbookFlagResponseDto =
            await updateAdminCookbookFlag({ cookbookId, command });
        logger.info("[admin] PATCH /admin/cookbooks/:id/flags completed", {
            userId,
            cookbookId,
            flag: command.flag,
        });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handleGetAdminCookbookDetails(
    req: Request,
    rawCookbookId: string,
): Promise<Response> {
    try {
        const { userId } = await requireAdminContext(req);
        const cookbookId = validateAdminCookbookId(rawCookbookId);
        const data = await getAdminCookbookDetails({ cookbookId });
        const response: GetAdminCookbookDetailsResponseDto = { data };
        logger.info("[admin] GET /admin/cookbooks/:id completed", {
            userId,
            cookbookId,
        });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handlePostAdminCookbookCover(
    req: Request,
    rawCookbookId: string,
): Promise<Response> {
    try {
        await requireAdminContext(req);
        const cookbookId = validateAdminCookbookId(rawCookbookId);
        const command = await parseAdminCookbookCoverBody(req);
        const data = await setAdminCookbookCover({ cookbookId, command });
        const response: SetAdminCookbookCoverResponseDto = data;
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handlePostAdminCookbookAiCoverGenerate(
    req: Request,
    rawCookbookId: string,
): Promise<Response> {
    try {
        await requireAdminContext(req);
        const cookbookId = validateAdminCookbookId(rawCookbookId);
        const response: GenerateAdminCookbookAiCoverResponseDto =
            await generateAdminCookbookAiCover({ cookbookId });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handlePostAdminCookbookAiCover(
    req: Request,
    rawCookbookId: string,
): Promise<Response> {
    try {
        await requireAdminContext(req);
        const cookbookId = validateAdminCookbookId(rawCookbookId);
        const command = await parseAdminCookbookAiCoverBody(req);
        const response: SetAdminCookbookAiCoverResponseDto =
            await setAdminCookbookAiCover({ cookbookId, command });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handlePostAdminCookbookTextGenerate(
    req: Request,
    rawCookbookId: string,
): Promise<Response> {
    try {
        await requireAdminContext(req);
        const cookbookId = validateAdminCookbookId(rawCookbookId);
        const response: GenerateAdminCookbookTextResponseDto =
            await generateAdminCookbookText({ cookbookId });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handlePostAdminCookbookTexts(
    req: Request,
    rawCookbookId: string,
): Promise<Response> {
    try {
        await requireAdminContext(req);
        const cookbookId = validateAdminCookbookId(rawCookbookId);
        const command = await parseAdminCookbookTextsBody(req);
        const response: UpdateAdminCookbookTextsResponseDto =
            await updateAdminCookbookTexts({ cookbookId, command });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handleSearchAdminCookbookRecipes(
    req: Request,
    rawCookbookId: string,
): Promise<Response> {
    try {
        const { userId } = await requireAdminContext(req);
        const cookbookId = validateAdminCookbookId(rawCookbookId);
        const title = validateAdminCookbookSearch(
            new URL(req.url).searchParams,
        );
        const data = await searchAdminCookbookRecipes({ cookbookId, title });
        const response: SearchAdminCookbookRecipesResponseDto = data;
        logger.info("[admin] GET cookbook recipe search completed", {
            userId,
            cookbookId,
        });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function handlePostAdminCookbookRecipes(
    req: Request,
    rawCookbookId: string,
): Promise<Response> {
    try {
        const { userId } = await requireAdminContext(req);
        const cookbookId = validateAdminCookbookId(rawCookbookId);
        const command = await parseAdminCookbookRecipesBody(req);
        const response: AddAdminCookbookRecipesResponseDto =
            await addAdminCookbookRecipes({ cookbookId, command });
        logger.info("[admin] POST cookbook recipes completed", {
            userId,
            cookbookId,
        });
        return createSuccessResponse(response, 201);
    } catch (error) {
        return handleError(error);
    }
}

export async function handleDeleteAdminCookbookRecipe(
    req: Request,
    rawCookbookId: string,
    rawRecipeId: string,
): Promise<Response> {
    try {
        await requireAdminContext(req);
        const cookbookId = validateAdminCookbookId(rawCookbookId);
        const recipeId = validateAdminRecipeId(rawRecipeId);
        await removeAdminCookbookRecipe({ cookbookId, recipeId });
        return new Response(null, { status: 204 });
    } catch (error) {
        return handleError(error);
    }
}

export async function handlePutAdminCookbookOrder(
    req: Request,
    rawCookbookId: string,
): Promise<Response> {
    try {
        await requireAdminContext(req);
        const cookbookId = validateAdminCookbookId(rawCookbookId);
        const command = await parseAdminCookbookOrderBody(req);
        await reorderAdminCookbookRecipes({ cookbookId, command });
        return new Response(null, { status: 204 });
    } catch (error) {
        return handleError(error);
    }
}

export async function handlePatchAdminUserRole(
    req: Request,
    targetUserId: string,
): Promise<Response> {
    try {
        const { userId: adminUserId } = await requireAdminContext(req);
        const validatedTargetUserId = validateAdminUserRoleParams(targetUserId);
        const command = await parseAndValidateAdminUserRoleBody(req);
        const response: UpdateAdminUserRoleResponseDto = await updateUserRole({
            adminUserId,
            targetUserId: validatedTargetUserId,
            appRole: command.app_role,
        });

        logger.info("[admin] PATCH /admin/users/:userId/role completed", {
            adminUserId,
            targetUserId: validatedTargetUserId,
            appRole: command.app_role,
        });
        return createSuccessResponse(response);
    } catch (error) {
        return handleError(error);
    }
}

export async function adminRouter(req: Request): Promise<Response> {
    const method = req.method.toUpperCase();
    const path = new URL(req.url).pathname;

    const match = path.match(/\/admin(\/.*)?$/);
    if (!match) {
        logger.warn("[admin] Path does not match /admin/*", { path });
        return createNotFoundResponse();
    }

    const subPath = match[1] || "/";

    if (subPath === "/summary") {
        if (method === "GET") {
            return handleGetAdminSummary(req);
        }
        return createMethodNotAllowedResponse(method, "GET, OPTIONS");
    }

    if (subPath === "/health") {
        if (method === "GET") {
            return handleGetAdminHealth(req);
        }
        return createMethodNotAllowedResponse(method, "GET, OPTIONS");
    }

    const userAiCreditsMatch = subPath.match(/^\/users\/([^/]+)\/ai-credits$/);
    if (userAiCreditsMatch) {
        if (method === "GET") {
            return handleGetAdminUserAiCredits(req, userAiCreditsMatch[1]);
        }
        if (method === "PATCH") {
            return handlePatchAdminUserAiCredits(req, userAiCreditsMatch[1]);
        }
        return createMethodNotAllowedResponse(method, "GET, PATCH, OPTIONS");
    }

    const userRoleMatch = subPath.match(/^\/users\/([^/]+)\/role$/);
    if (userRoleMatch) {
        if (method === "PATCH") {
            return handlePatchAdminUserRole(req, userRoleMatch[1]);
        }
        return createMethodNotAllowedResponse(method, "PATCH, OPTIONS");
    }

    if (subPath === "/users") {
        if (method === "GET") {
            return handleGetAdminUsers(req);
        }
        return createMethodNotAllowedResponse(method, "GET, OPTIONS");
    }

    if (subPath === "/cookbooks") {
        if (method === "GET") {
            return handleGetAdminCookbooks(req);
        }
        if (method === "POST") {
            return handlePostAdminCookbook(req);
        }
        return createMethodNotAllowedResponse(method, "GET, POST, OPTIONS");
    }

    const recipeCookbooksMatch = subPath.match(
        /^\/recipes\/([^/]+)\/cookbooks$/,
    );
    if (recipeCookbooksMatch) {
        if (method === "GET") {
            return handleGetAdminCookbookRecipeTargets(
                req,
                recipeCookbooksMatch[1],
            );
        }
        if (method === "POST") {
            return handlePostAdminRecipeToCookbooks(
                req,
                recipeCookbooksMatch[1],
            );
        }
        return createMethodNotAllowedResponse(method, "GET, POST, OPTIONS");
    }

    const cookbookFlagsMatch = subPath.match(
        /^\/cookbooks\/([^/]+)\/flags$/,
    );
    if (cookbookFlagsMatch) {
        if (method === "PATCH") {
            return handlePatchAdminCookbookFlag(
                req,
                cookbookFlagsMatch[1],
            );
        }
        return createMethodNotAllowedResponse(method, "PATCH, OPTIONS");
    }

    const cookbookTitleColorMatch = subPath.match(
        /^\/cookbooks\/([^/]+)\/title-color$/,
    );
    if (cookbookTitleColorMatch) {
        if (method === "PATCH") {
            return handlePatchAdminCookbookColor(
                req,
                cookbookTitleColorMatch[1],
            );
        }
        return createMethodNotAllowedResponse(method, "PATCH, OPTIONS");
    }

    const cookbookFieldMatch = subPath.match(
        /^\/cookbooks\/([^/]+)\/field$/,
    );
    if (cookbookFieldMatch) {
        if (method === "PATCH") {
            return handlePatchAdminCookbookField(
                req,
                cookbookFieldMatch[1],
            );
        }
        return createMethodNotAllowedResponse(method, "PATCH, OPTIONS");
    }

    const cookbookCoverMatch = subPath.match(
        /^\/cookbooks\/([^/]+)\/cover$/,
    );
    if (cookbookCoverMatch) {
        if (method === "POST") {
            return handlePostAdminCookbookCover(req, cookbookCoverMatch[1]);
        }
        return createMethodNotAllowedResponse(method, "POST, OPTIONS");
    }

    const cookbookAiCoverGenerateMatch = subPath.match(
        /^\/cookbooks\/([^/]+)\/ai-cover\/generate$/,
    );
    if (cookbookAiCoverGenerateMatch) {
        if (method === "POST") {
            return handlePostAdminCookbookAiCoverGenerate(
                req,
                cookbookAiCoverGenerateMatch[1],
            );
        }
        return createMethodNotAllowedResponse(method, "POST, OPTIONS");
    }

    const cookbookAiCoverMatch = subPath.match(
        /^\/cookbooks\/([^/]+)\/ai-cover$/,
    );
    if (cookbookAiCoverMatch) {
        if (method === "POST") {
            return handlePostAdminCookbookAiCover(
                req,
                cookbookAiCoverMatch[1],
            );
        }
        return createMethodNotAllowedResponse(method, "POST, OPTIONS");
    }

    const cookbookAiTextGenerateMatch = subPath.match(
        /^\/cookbooks\/([^/]+)\/ai-text\/generate$/,
    );
    if (cookbookAiTextGenerateMatch) {
        if (method === "POST") {
            return handlePostAdminCookbookTextGenerate(
                req,
                cookbookAiTextGenerateMatch[1],
            );
        }
        return createMethodNotAllowedResponse(method, "POST, OPTIONS");
    }

    const cookbookAiTextMatch = subPath.match(
        /^\/cookbooks\/([^/]+)\/ai-text$/,
    );
    if (cookbookAiTextMatch) {
        if (method === "POST") {
            return handlePostAdminCookbookTexts(req, cookbookAiTextMatch[1]);
        }
        return createMethodNotAllowedResponse(method, "POST, OPTIONS");
    }

    const cookbookOrderMatch = subPath.match(
        /^\/cookbooks\/([^/]+)\/recipes\/order$/,
    );
    if (cookbookOrderMatch) {
        if (method === "PUT") {
            return handlePutAdminCookbookOrder(req, cookbookOrderMatch[1]);
        }
        return createMethodNotAllowedResponse(method, "PUT, OPTIONS");
    }

    const cookbookRecipeMatch = subPath.match(
        /^\/cookbooks\/([^/]+)\/recipes\/([^/]+)$/,
    );
    if (cookbookRecipeMatch) {
        if (method === "DELETE") {
            return handleDeleteAdminCookbookRecipe(
                req,
                cookbookRecipeMatch[1],
                cookbookRecipeMatch[2],
            );
        }
        return createMethodNotAllowedResponse(method, "DELETE, OPTIONS");
    }

    const cookbookRecipesMatch = subPath.match(
        /^\/cookbooks\/([^/]+)\/recipes$/,
    );
    if (cookbookRecipesMatch) {
        if (method === "GET") {
            return handleSearchAdminCookbookRecipes(
                req,
                cookbookRecipesMatch[1],
            );
        }
        if (method === "POST") {
            return handlePostAdminCookbookRecipes(req, cookbookRecipesMatch[1]);
        }
        return createMethodNotAllowedResponse(method, "GET, POST, OPTIONS");
    }

    const cookbookDetailsMatch = subPath.match(/^\/cookbooks\/([^/]+)$/);
    if (cookbookDetailsMatch) {
        if (method === "GET") {
            return handleGetAdminCookbookDetails(req, cookbookDetailsMatch[1]);
        }
        if (method === "PATCH") {
            return createMethodNotAllowedResponse(
                method,
                "GET, DELETE, OPTIONS",
            );
        }
        if (method === "DELETE") {
            return handleDeleteAdminCookbook(req, cookbookDetailsMatch[1]);
        }
        return createMethodNotAllowedResponse(
            method,
            "GET, DELETE, OPTIONS",
        );
    }

    const recipeIngredientsNormalizeMatch = subPath.match(
        /^\/recipes\/([^/]+)\/ingredients\/normalize$/,
    );
    if (recipeIngredientsNormalizeMatch) {
        if (method === "POST") {
            return handleNormalizeAdminRecipeIngredients(
                req,
                recipeIngredientsNormalizeMatch[1],
            );
        }
        return createMethodNotAllowedResponse(method, "POST, OPTIONS");
    }

    const recipeImageOriginMatch = subPath.match(
        /^\/recipes\/([^/]+)\/image-origin$/,
    );
    if (recipeImageOriginMatch) {
        if (method === "PATCH") {
            return handlePatchAdminRecipeImageOrigin(req, recipeImageOriginMatch[1]);
        }
        return createMethodNotAllowedResponse(method, "PATCH, OPTIONS");
    }

    const recipeVisitsMatch = subPath.match(
        /^\/recipes\/([^/]+)\/visits$/,
    );
    if (recipeVisitsMatch) {
        if (method === "GET") {
            return handleGetAdminRecipeDetailVisits(
                req,
                recipeVisitsMatch[1],
            );
        }
        return createMethodNotAllowedResponse(method, "GET, OPTIONS");
    }

    const recipeIngredientsMatch = subPath.match(
        /^\/recipes\/([^/]+)\/ingredients$/,
    );
    if (recipeIngredientsMatch) {
        if (method === "GET") {
            return handleGetAdminRecipeIngredients(
                req,
                recipeIngredientsMatch[1],
            );
        }
        return createMethodNotAllowedResponse(method, "GET, OPTIONS");
    }

    if (subPath === "/recipes") {
        if (method === "GET") {
            return handleGetAdminRecipes(req);
        }
        return createMethodNotAllowedResponse(method, "GET, OPTIONS");
    }

    logger.warn("[admin] Unknown admin endpoint", { method, subPath });
    return createNotFoundResponse();
}
