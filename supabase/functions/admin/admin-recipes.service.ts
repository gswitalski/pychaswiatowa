import { ApplicationError } from "../_shared/errors.ts";
import { logger } from "../_shared/logger.ts";
import { createServiceRoleClient } from "../_shared/supabase-client.ts";
import {
    type AdminRecipeIngredientDto,
    type AdminRecipeIngredientsNormalizationResponseDto,
    type AdminRecipeListItemDto,
    type GetAdminRecipeIngredientsResponseDto,
    type GetAdminRecipesQueryDto,
    type GetAdminRecipesResponseDto,
    type AdminRecipeDetailVisitDto,
    type GetAdminRecipeDetailVisitsResponseDto,
    type AdminRecipeImageOrigin,
    type AdminRecipeImageOriginResponseDto,
} from "./admin-recipes.types.ts";

const ADMIN_RECIPE_INGREDIENTS_SELECT =
    "id, name, variant_name, ingredients, normalized_ingredients_status";

interface AdminRecipeIngredientsQuery {
    select(columns: string): AdminRecipeIngredientsQuery;
    eq(column: string, value: unknown): AdminRecipeIngredientsQuery;
    is(column: string, value: null): AdminRecipeIngredientsQuery;
    maybeSingle(): Promise<{
        data: Record<string, unknown> | null;
        error: RpcErrorShape | null;
    }>;
}

export interface AdminRecipeIngredientsClient {
    from(table: string): AdminRecipeIngredientsQuery;
}

interface AdminRecipesRpcRow {
    id: number | string | null;
    name: string | null;
    author_id: string | null;
    author_username: string | null;
    author_email: string | null;
    category_name: string | null;
    created_at: string | null;
    average_rating: number | string | null;
    ratings_count: number | string | null;
    visit_count: number | string | null;
    is_grill: boolean | null;
    is_termorobot: boolean | null;
    variant_name?: string | null;
    active_variant_count?: number | string | null;
    total_items: number | string | null;
}

interface RpcErrorShape {
    code?: string | null;
    message: string;
    details?: string | null;
}

interface AdminRecipeIngredientsNormalizationRpcRow {
    recipe_id: number | string | null;
    status: string | null;
}

export interface AdminRecipesRpcClient {
    rpc: (
        functionName: string,
        args: Record<string, unknown>,
    ) => Promise<
        {
            data: AdminRecipesRpcRow[] | boolean | null;
            error: RpcErrorShape | null;
        }
    >;
}

export interface AdminRecipeIngredientsNormalizationClient {
    rpc: (
        functionName: string,
        args: Record<string, unknown>,
    ) => Promise<{
        data: AdminRecipeIngredientsNormalizationRpcRow | null;
        error: RpcErrorShape | null;
    }>;
}

interface AdminRecipeVisitRpcRow {
    id: number | string | null;
    variant_name: string | null;
    visited_at: string | null;
    visitor_kind: string | null;
    visitor_username: string | null;
    visitor_email: string | null;
    variant_exists: boolean | null;
    total_items: number | string | null;
}

export interface AdminRecipeVisitsRpcClient {
    rpc: (
        functionName: string,
        args: Record<string, unknown>,
    ) => Promise<{
        data: AdminRecipeVisitRpcRow[] | null;
        error: RpcErrorShape | null;
    }>;
}

export interface AdminRecipeImageOriginRpcClient {
    rpc(
        functionName: string,
        args: Record<string, unknown>,
    ): Promise<{ data: Record<string, unknown> | null; error: RpcErrorShape | null }>;
}

function toSafeNonNegativeNumber(value: number | string | null): number {
    if (value === null) {
        return 0;
    }
    const parsed = typeof value === "number" ? value : Number(value);
    return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
}

function toSafeVisitCount(value: number | string | null): number {
    if (value === null) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Invalid visit_count received from RPC",
        );
    }
    const parsed = typeof value === "number" ? value : Number(value);
    if (!Number.isSafeInteger(parsed) || parsed < 0) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Invalid visit_count received from RPC",
        );
    }
    return parsed;
}

function normalizeText(value: string | null): string | null {
    const normalized = value?.trim() ?? "";
    return normalized || null;
}

function normalizeRating(value: number | string | null): number | null {
    if (value === null) {
        return null;
    }
    const parsed = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(parsed)) {
        return null;
    }
    return Math.round(parsed * 10) / 10;
}

function parseIngredients(value: unknown): AdminRecipeIngredientDto[] {
    if (!Array.isArray(value)) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Invalid recipe ingredients format",
        );
    }
    return value.map((item) => {
        if (
            typeof item !== "object" || item === null ||
            !("type" in item) || !("content" in item)
        ) {
            throw new ApplicationError(
                "INTERNAL_ERROR",
                "Invalid recipe ingredient format",
            );
        }
        const candidate = item as { type: unknown; content: unknown };
        if (
            (candidate.type !== "header" && candidate.type !== "item") ||
            typeof candidate.content !== "string"
        ) {
            throw new ApplicationError(
                "INTERNAL_ERROR",
                "Invalid recipe ingredient format",
            );
        }
        return { type: candidate.type, content: candidate.content };
    });
}

function parseNormalizedNames(value: unknown): string[] {
    if (!Array.isArray(value)) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Invalid normalized ingredients format",
        );
    }
    return value.map((item) => {
        if (typeof item !== "object" || item === null || !("name" in item)) {
            throw new ApplicationError(
                "INTERNAL_ERROR",
                "Invalid normalized ingredient format",
            );
        }
        const name = (item as { name: unknown }).name;
        if (typeof name !== "string") {
            throw new ApplicationError(
                "INTERNAL_ERROR",
                "Invalid normalized ingredient format",
            );
        }
        return name;
    });
}

function mapRow(row: AdminRecipesRpcRow): AdminRecipeListItemDto {
    if (
        row.id === null || row.name === null || row.created_at === null ||
        row.author_id === null
    ) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Invalid admin recipes row received from RPC",
        );
    }
    return {
        id: toSafeNonNegativeNumber(row.id),
        name: row.name,
        author_id: row.author_id,
        author_username: normalizeText(row.author_username),
        author_email: normalizeText(row.author_email),
        category_name: normalizeText(row.category_name),
        created_at: row.created_at,
        average_rating: normalizeRating(row.average_rating),
        ratings_count: toSafeNonNegativeNumber(row.ratings_count),
        visit_count: toSafeVisitCount(row.visit_count),
        is_grill: row.is_grill === true,
        is_termorobot: row.is_termorobot === true,
        ...(row.variant_name !== undefined && {
            variant_name: normalizeText(row.variant_name),
            active_variant_count: toSafeNonNegativeNumber(
                row.active_variant_count ?? 1,
            ),
        }),
    };
}

export async function getAdminRecipes(params: {
    query: GetAdminRecipesQueryDto;
    client?: AdminRecipesRpcClient;
}): Promise<GetAdminRecipesResponseDto> {
    const page = params.query.page ?? 1;
    const pageSize = params.query.page_size ?? 25;
    const sortBy = params.query.sort_by ?? "created_at";
    const sortDir = params.query.sort_dir ?? "desc";
    const filters = params.query;
    const client = params.client ??
        (createServiceRoleClient() as unknown as AdminRecipesRpcClient);
    const { data: groupingAllowed, error: groupingError } = await client.rpc(
        "recipe_variants_allowed",
        { p_is_admin: true },
    );
    if (groupingError) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Failed to fetch admin recipes",
        );
    }
    const rpcResult = await client.rpc(
        groupingAllowed === true
            ? "admin_get_recipes_page_v2"
            : "admin_get_recipes_page",
        {
            p_page_number: page,
            p_page_size: pageSize,
            p_sort_by: sortBy,
            p_sort_dir: sortDir,
            p_recipe_id: filters.id ?? null,
            p_name: filters.name ?? null,
            p_author: filters.author ?? null,
            p_category_ids: filters.category_id ?? null,
            p_include_uncategorized: filters.uncategorized ?? false,
            p_created_from: filters.created_from ?? null,
            p_created_to: filters.created_to ?? null,
            p_rating_min: filters.rating_min ?? null,
            p_rating_max: filters.rating_max ?? null,
            p_ratings_count_min: filters.ratings_count_min ?? null,
            p_ratings_count_max: filters.ratings_count_max ?? null,
            p_is_grill: filters.is_grill ?? false,
            p_is_termorobot: filters.is_termorobot ?? false,
        },
    );
    const { data, error } = rpcResult as {
        data: AdminRecipesRpcRow[] | null;
        error: RpcErrorShape | null;
    };
    if (error) {
        logger.error("[admin] RPC error while fetching admin recipes", {
            errorCode: error.code,
            errorMessage: error.message,
            errorDetails: error.details,
            page,
            pageSize,
            sortBy,
            sortDir,
        });
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Failed to fetch admin recipes",
        );
    }

    const rows = data ?? [];
    if (rows.length > 0 && rows[0].total_items === null) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Invalid total_items received from RPC",
        );
    }
    const totalItems = toSafeNonNegativeNumber(rows[0]?.total_items ?? null);
    const recipeRows = rows.filter((row) => row.id !== null).map(mapRow);
    if (rows.length === 0) {
        logger.warn("[admin] Admin recipes RPC returned no rows");
    }
    return {
        data: recipeRows,
        pagination: {
            currentPage: page,
            pageSize,
            totalPages: totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize),
            totalItems,
        },
        sorting: {
            sort_by: sortBy,
            sort_dir: sortDir,
        },
    };
}

export async function getAdminRecipeIngredients(params: {
    recipeId: number;
    client?: AdminRecipeIngredientsClient;
}): Promise<GetAdminRecipeIngredientsResponseDto> {
    const client = params.client ??
        (createServiceRoleClient() as unknown as AdminRecipeIngredientsClient);
    const { data: recipe, error: recipeError } = await client
        .from("recipes")
        .select(ADMIN_RECIPE_INGREDIENTS_SELECT)
        .eq("id", params.recipeId)
        .eq("visibility", "PUBLIC")
        .is("deleted_at", null)
        .maybeSingle();

    if (recipeError) {
        logger.error("[admin] Failed to fetch recipe ingredients", {
            recipeId: params.recipeId,
            errorCode: recipeError.code,
            errorMessage: recipeError.message,
        });
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Failed to fetch recipe ingredients",
        );
    }
    if (!recipe) {
        throw new ApplicationError(
            "NOT_FOUND",
            `Recipe with ID ${params.recipeId} not found`,
        );
    }

    const status = recipe.normalized_ingredients_status;
    if (
        status !== "PENDING" && status !== "READY" && status !== "FAILED" ||
        typeof recipe.name !== "string" ||
        (recipe.variant_name !== null &&
            typeof recipe.variant_name !== "string")
    ) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Invalid recipe ingredients data",
        );
    }
    const ingredients = parseIngredients(recipe.ingredients);
    let normalizedNames: string[] = [];

    if (status === "READY") {
        const { data: normalized, error: normalizedError } = await client
            .from("recipe_normalized_ingredients")
            .select("items")
            .eq("recipe_id", params.recipeId)
            .maybeSingle();
        if (normalizedError || !normalized) {
            throw new ApplicationError(
                "INTERNAL_ERROR",
                "Failed to fetch normalized ingredients",
            );
        }
        normalizedNames = parseNormalizedNames(normalized.items);
    }

    logger.info("[admin] Admin recipe ingredients fetched", {
        recipeId: params.recipeId,
        status,
        ingredientCount: ingredients.length,
        normalizedNameCount: normalizedNames.length,
    });
    return {
        recipe_id: params.recipeId,
        recipe_name: recipe.name,
        variant_name: recipe.variant_name as string | null,
        ingredients,
        normalized_ingredients_status: status,
        normalized_names: normalizedNames,
    };
}

export async function normalizeAdminRecipeIngredients(params: {
    recipeId: number;
    client?: AdminRecipeIngredientsNormalizationClient;
}): Promise<AdminRecipeIngredientsNormalizationResponseDto> {
    const client = params.client ??
        (createServiceRoleClient() as unknown as AdminRecipeIngredientsNormalizationClient);
    const { data, error } = await client.rpc(
        "admin_enqueue_normalized_ingredients_refresh",
        { p_recipe_id: params.recipeId },
    );

    if (error || !data) {
        logger.error("[admin] Failed to enqueue recipe normalization", {
            recipeId: params.recipeId,
            errorCode: error?.code,
            errorMessage: error?.message,
        });
        if (error?.code === "NOTFD") {
            throw new ApplicationError(
                "NOT_FOUND",
                `Recipe with ID ${params.recipeId} not found`,
            );
        }
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Failed to enqueue recipe normalization",
        );
    }

    const recipeId = typeof data.recipe_id === "number"
        ? data.recipe_id
        : Number(data.recipe_id);
    if (
        !Number.isSafeInteger(recipeId) ||
        recipeId <= 0 ||
        data.status !== "PENDING"
    ) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Invalid recipe normalization response",
        );
    }

    logger.info("[admin] Recipe normalization enqueue completed", {
        recipeId,
        status: data.status,
    });
    return { recipe_id: recipeId, status: "PENDING" };
}

export async function classifyAdminRecipeImageOrigin(params: {
    recipeId: number;
    imageOrigin: AdminRecipeImageOrigin;
    client?: AdminRecipeImageOriginRpcClient;
}): Promise<AdminRecipeImageOriginResponseDto> {
    const client = params.client ??
        (createServiceRoleClient() as unknown as AdminRecipeImageOriginRpcClient);
    const { data, error } = await client.rpc("admin_classify_recipe_image", {
        p_recipe_id: params.recipeId,
        p_image_origin: params.imageOrigin,
    });
    if (error) {
        if (error.code === "P0002") {
            throw new ApplicationError("NOT_FOUND", "Public recipe not found");
        }
        if (error.code === "P0001") {
            throw new ApplicationError("VALIDATION_ERROR", "Invalid image origin");
        }
        throw new ApplicationError("INTERNAL_ERROR", "Failed to classify recipe image");
    }
    if (!data || typeof data.recipe_id !== "number" ||
        data.image_origin !== params.imageOrigin ||
        typeof data.image_origin_locked !== "boolean") {
        throw new ApplicationError("INTERNAL_ERROR", "Invalid image classification response");
    }
    return {
        recipe_id: data.recipe_id,
        image_origin: data.image_origin as AdminRecipeImageOrigin,
        image_origin_locked: data.image_origin_locked,
    };
}

function mapRecipeVisitRow(row: AdminRecipeVisitRpcRow): AdminRecipeDetailVisitDto {
    if (
        row.id === null ||
        row.visited_at === null ||
        row.visitor_kind === null ||
        row.variant_exists === null
    ) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Invalid recipe detail visit row received from RPC",
        );
    }

    const id = Number(row.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new ApplicationError("INTERNAL_ERROR", "Invalid recipe detail visit ID");
    }

    let visitor: AdminRecipeDetailVisitDto["visitor"];
    if (row.visitor_kind === "guest") {
        visitor = { kind: "guest", label: "Gość" };
    } else if (row.visitor_kind === "user") {
        const label = normalizeText(row.visitor_username) ??
            normalizeText(row.visitor_email);
        visitor = label
            ? { kind: "user", label, email: normalizeText(row.visitor_email) }
            : { kind: "deleted", label: "Konto usunięte" };
    } else {
        throw new ApplicationError("INTERNAL_ERROR", "Invalid recipe detail visitor kind");
    }

    return {
        id,
        variant_name: row.variant_name,
        visited_at: row.visited_at,
        visitor,
        variant_exists: row.variant_exists,
    };
}

export async function getAdminRecipeDetailVisits(params: {
    recipeId: number;
    page?: number;
    page_size?: number;
    client?: AdminRecipeVisitsRpcClient;
}): Promise<GetAdminRecipeDetailVisitsResponseDto> {
    const page = params.page ?? 1;
    const pageSize = params.page_size ?? 25;
    const client = params.client ??
        (createServiceRoleClient() as unknown as AdminRecipeVisitsRpcClient);
    const { data, error } = await client.rpc(
        "admin_get_recipe_detail_visits",
        {
            p_recipe_id: params.recipeId,
            p_page: page,
            p_page_size: pageSize,
        },
    );

    if (error) {
        if (error.code === "P0002") {
            throw new ApplicationError(
                "NOT_FOUND",
                `Recipe with ID ${params.recipeId} not found`,
            );
        }
        logger.error("[admin] Failed to fetch recipe detail visits", {
            recipeId: params.recipeId,
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Failed to fetch recipe detail visits",
        );
    }

    const rows = data ?? [];
    const totalItems = toSafeNonNegativeNumber(rows[0]?.total_items ?? null);
    const visits = rows.map(mapRecipeVisitRow);
    return {
        data: visits,
        pagination: {
            currentPage: page,
            pageSize,
            totalPages: totalItems === 0 ? 0 : Math.ceil(totalItems / pageSize),
            totalItems,
        },
    };
}
