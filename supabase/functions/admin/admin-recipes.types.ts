import { z } from "npm:zod@3.22.4";
import { ApplicationError } from "../_shared/errors.ts";
import { logger } from "../_shared/logger.ts";
import {
    DEFAULT_BAD_ADMIN_USERS_QUERY_MESSAGE,
    PositiveIntegerQueryStringSchema,
    type SortDirection,
} from "./admin.types.ts";
import { parseAdminRecipesFilters } from "./admin-recipes.filters.ts";

export type AdminRecipeImageOrigin =
    | "photography"
    | "significant_modification"
    | "full_visualization";

export interface AdminRecipeImageOriginResponseDto {
    recipe_id: number;
    image_origin: AdminRecipeImageOrigin;
    image_origin_locked: boolean;
}

export const ADMIN_RECIPES_SORT_FIELDS = [
    "name",
    "author",
    "category",
    "created_at",
    "average_rating",
    "ratings_count",
    "visit_count",
] as const;
export type AdminRecipesSortBy = (typeof ADMIN_RECIPES_SORT_FIELDS)[number];

export interface GetAdminRecipesQueryDto {
    page?: number;
    page_size?: number;
    sort_by?: AdminRecipesSortBy;
    sort_dir?: SortDirection;
    id?: number;
    name?: string;
    author?: string;
    category_id?: number[];
    uncategorized?: boolean;
    created_from?: string;
    created_to?: string;
    rating_min?: number;
    rating_max?: number;
    ratings_count_min?: number;
    ratings_count_max?: number;
    is_grill?: boolean;
    is_termorobot?: boolean;
}

export interface AdminRecipeListItemDto {
    id: number;
    name: string;
    author_id: string;
    author_username: string | null;
    author_email: string | null;
    category_name: string | null;
    created_at: string;
    average_rating: number | null;
    ratings_count: number;
    visit_count: number;
    is_grill: boolean;
    is_termorobot: boolean;
    variant_name?: string | null;
    active_variant_count?: number;
}

export interface GetAdminRecipesResponseDto {
    data: AdminRecipeListItemDto[];
    pagination: {
        currentPage: number;
        pageSize: number;
        totalPages: number;
        totalItems: number;
    };
    sorting: {
        sort_by: AdminRecipesSortBy;
        sort_dir: SortDirection;
    };
}

export interface AdminRecipeIngredientDto {
    type: "header" | "item";
    content: string;
}

export interface GetAdminRecipeIngredientsResponseDto {
    recipe_id: number;
    recipe_name: string;
    variant_name: string | null;
    ingredients: AdminRecipeIngredientDto[];
    normalized_ingredients_status: "PENDING" | "READY" | "FAILED";
    normalized_names: string[];
}

export interface AdminRecipeIngredientsNormalizationResponseDto {
    recipe_id: number;
    status: "PENDING";
}

export interface AdminRecipeDetailVisitDto {
    id: number;
    variant_name: string | null;
    visited_at: string;
    visitor:
        | { kind: "user"; label: string; email: string | null }
        | { kind: "guest"; label: "Gość" }
        | { kind: "deleted"; label: "Konto usunięte" };
    variant_exists: boolean;
}

export interface GetAdminRecipeDetailVisitsResponseDto {
    data: AdminRecipeDetailVisitDto[];
    pagination: {
        currentPage: number;
        pageSize: number;
        totalPages: number;
        totalItems: number;
    };
}

export function validateAdminRecipeId(value: string): number {
    if (!/^[1-9]\d*$/.test(value)) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Recipe ID must be a positive integer",
        );
    }
    const recipeId = Number(value);
    if (!Number.isSafeInteger(recipeId)) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Recipe ID must be a positive integer",
        );
    }
    return recipeId;
}

export const AdminRecipesQuerySchema = z.object({
    page: PositiveIntegerQueryStringSchema.optional().refine(
        (value) => value === undefined || value <= Number.MAX_SAFE_INTEGER,
        { message: "page cannot exceed Number.MAX_SAFE_INTEGER" },
    ),
    page_size: PositiveIntegerQueryStringSchema.optional().refine(
        (value) => value === undefined || value <= 100,
        { message: "page_size cannot exceed 100" },
    ),
    sort_by: z.enum(ADMIN_RECIPES_SORT_FIELDS).optional(),
    sort_dir: z.enum(["asc", "desc"]).optional(),
});

export const AdminRecipeVisitsQuerySchema = z.object({
    page: PositiveIntegerQueryStringSchema.optional().refine(
        (value) => value === undefined || value <= Number.MAX_SAFE_INTEGER,
        { message: "page cannot exceed Number.MAX_SAFE_INTEGER" },
    ),
    page_size: PositiveIntegerQueryStringSchema.optional().refine(
        (value) => value === undefined || value <= 100,
        { message: "page_size cannot exceed 100" },
    ),
});

export function validateAdminRecipeVisitsQuery(
    params: URLSearchParams,
): { page?: number; page_size?: number } {
    const result = AdminRecipeVisitsQuerySchema.safeParse({
        page: params.get("page") ?? undefined,
        page_size: params.get("page_size") ?? undefined,
    });
    if (!result.success) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            DEFAULT_BAD_ADMIN_USERS_QUERY_MESSAGE,
        );
    }
    return Object.fromEntries(
        Object.entries(result.data).filter(([, value]) => value !== undefined),
    ) as { page?: number; page_size?: number };
}

export function validateAdminRecipesQuery(
    params: URLSearchParams,
): GetAdminRecipesQueryDto {
    const rawQuery = {
        page: params.get("page") ?? undefined,
        page_size: params.get("page_size") ?? undefined,
        sort_by: params.get("sort_by") ?? undefined,
        sort_dir: params.get("sort_dir") ?? undefined,
    };
    const result = AdminRecipesQuerySchema.safeParse(rawQuery);
    if (!result.success) {
        logger.warn("[admin] Invalid admin recipes query params", {
            issues: result.error.issues,
            rawQuery,
        });
        throw new ApplicationError(
            "VALIDATION_ERROR",
            DEFAULT_BAD_ADMIN_USERS_QUERY_MESSAGE,
        );
    }

    const query = Object.fromEntries(
        Object.entries(result.data).filter(([, value]) => value !== undefined),
    ) as GetAdminRecipesQueryDto;
    const filters = parseAdminRecipesFilters(params);
    return {
        ...query,
        ...(filters.category_ids ? { category_id: filters.category_ids } : {}),
        ...(filters.recipe_id !== undefined ? { id: filters.recipe_id } : {}),
        ...(filters.include_uncategorized !== undefined
            ? { uncategorized: filters.include_uncategorized }
            : {}),
        ...(filters.name !== undefined ? { name: filters.name } : {}),
        ...(filters.author !== undefined ? { author: filters.author } : {}),
        ...(filters.created_from !== undefined
            ? { created_from: filters.created_from }
            : {}),
        ...(filters.created_to !== undefined
            ? { created_to: filters.created_to }
            : {}),
        ...(filters.rating_min !== undefined
            ? { rating_min: filters.rating_min }
            : {}),
        ...(filters.rating_max !== undefined
            ? { rating_max: filters.rating_max }
            : {}),
        ...(filters.ratings_count_min !== undefined
            ? { ratings_count_min: filters.ratings_count_min }
            : {}),
        ...(filters.ratings_count_max !== undefined
            ? { ratings_count_max: filters.ratings_count_max }
            : {}),
        ...(filters.is_grill !== undefined
            ? { is_grill: filters.is_grill }
            : {}),
        ...(filters.is_termorobot !== undefined
            ? { is_termorobot: filters.is_termorobot }
            : {}),
    };
}
