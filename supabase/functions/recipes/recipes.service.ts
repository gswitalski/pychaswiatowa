/**
 * Recipes Service
 * Contains business logic for recipe-related operations.
 */

import { TypedSupabaseClient, createServiceRoleClient } from '../_shared/supabase-client.ts';
import { ApplicationError } from '../_shared/errors.ts';
import { logger } from '../_shared/logger.ts';
import { mapPostgrestErrorToApplicationError } from '../_shared/postgrest-errors.ts';
import type { Database, Json } from '../_shared/database.types.ts';

type CreateRecipeWithTagsRpcArgs = Extract<
    Database['public']['Functions']['create_recipe_with_tags'],
    { Args: { p_tips_raw?: string; p_is_grill?: boolean; p_is_air_fryer?: boolean } }
>['Args'];

type UpdateRecipeWithTagsRpcArgs = Extract<
    Database['public']['Functions']['update_recipe_with_tags'],
    { Args: { p_update_tips?: boolean } }
>['Args'];
import { getRecipeFlagsMap } from '../_shared/recipe-flags.ts';
import type {
    RecipeFlagsDto,
    RecipeFlagsState,
} from '../_shared/recipe-flags.ts';
import {
    buildRatingFields,
    getMyRatingsMap,
} from '../_shared/recipe-ratings.ts';
import type { RecipeRatingDto } from '../_shared/recipe-ratings.ts';
import { getMyRecipeNote } from '../_shared/recipe-notes.ts';
import type { RecipeNoteResponseDto } from '../_shared/recipe-notes.ts';
import {
    resolveRecipeVariantDetail,
    type RecipeVariantSummaryDto,
    type RecipeVariantResolutionDto,
} from '../_shared/recipe-variant-detail.ts';
import {
    decodeCursor,
    buildFiltersHash,
    createNextCursor,
    validateCursorConsistency,
} from '../_shared/cursor.ts';

/**
 * Recipe visibility enum type.
 */
export type RecipeVisibility = 'PRIVATE' | 'SHARED' | 'PUBLIC';

/**
 * Recipe diet type enum.
 */
export type RecipeDietType = 'MEAT' | 'VEGETARIAN' | 'VEGAN';

/**
 * Recipe cuisine enum.
 */
export type RecipeCuisine =
    | 'AFRICAN'
    | 'AMERICAN'
    | 'ASIAN'
    | 'BALKAN'
    | 'BRAZILIAN'
    | 'BRITISH'
    | 'CARIBBEAN'
    | 'CHINESE'
    | 'FRENCH'
    | 'GERMAN'
    | 'GREEK'
    | 'INDIAN'
    | 'ITALIAN'
    | 'JAPANESE'
    | 'KOREAN'
    | 'MEDITERRANEAN'
    | 'MEXICAN'
    | 'MIDDLE_EASTERN'
    | 'POLISH'
    | 'RUSSIAN'
    | 'SCANDINAVIAN'
    | 'SPANISH'
    | 'THAI'
    | 'TURKISH'
    | 'VIETNAMESE';

/**
 * Recipe difficulty enum.
 */
export type RecipeDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

/**
 * DTO for an item on the recipe list.
 * Contains a minimal set of fields for display.
 */
export interface RecipeListItemDto {
    id: number;
    name: string;
    image_path: string | null;
    image_origin: RecipeImageOrigin | null;
    created_at: string;
    visibility: RecipeVisibility;
    is_owner: boolean;
    in_my_collections: boolean;
    /** True if recipe is in authenticated user's plan */
    in_my_plan: boolean;
    author: {
        id: string;
        username: string;
    };
    category_id: number | null;
    category_name: string | null;
    servings: number | null;
    is_termorobot: boolean;
    prep_time_minutes: number | null;
    total_time_minutes: number | null;
    diet_type: RecipeDietType | null;
    cuisine: RecipeCuisine | null;
    difficulty: RecipeDifficulty | null;
    is_grill: boolean;
    is_air_fryer: boolean;
    is_favorite?: boolean;
    variant_name?: string | null;
    text_origin?: 'human' | 'ai' | null;
    diet_warning?: boolean;
    active_variant_count?: number;
    matching_variant_count?: number;
    matching_variant_names?: string[];
    matching_variant_overflow?: number;
}

/**
 * Pagination details for API responses.
 */
export interface PaginationDetails {
    currentPage: number;
    totalPages: number;
    totalItems: number;
}

/**
 * Paginated response wrapper.
 */
export interface PaginatedResponseDto<T> {
    data: T[];
    pagination: PaginationDetails;
}

/**
 * Cursor-based pagination metadata.
 */
export interface CursorPageInfo {
    hasMore: boolean;
    nextCursor: string | null;
}

/**
 * Cursor-based paginated response wrapper.
 */
export interface CursorPaginatedResponseDto<T> {
    data: T[];
    pageInfo: CursorPageInfo;
}

/**
 * Represents a single content item within a recipe's ingredients or steps.
 * Can be either a header or a regular item.
 */
export type RecipeContentItem =
    | { type: 'header'; content: string }
    | { type: 'item'; content: string };

/**
 * Represents the structured content for a recipe's ingredients or steps.
 */
export type RecipeContent = RecipeContentItem[];

/**
 * DTO for a recipe tag.
 */
export interface TagDto {
    id: number;
    name: string;
}

/**
 * Response DTO for uploading a recipe image.
 */
export interface UploadRecipeImageResponseDto {
    id: number;
    image_path: string | null;
    image_origin: RecipeImageOrigin | null;
    image_origin_locked: boolean;
    image_url?: string;
}

export interface RestoreRecipeImageResponseDto {
    id: number;
    image_path: string | null;
    image_origin: RecipeImageOrigin | null;
    image_origin_locked: boolean;
}

export type RecipeImageOrigin =
    | 'photography'
    | 'significant_modification'
    | 'full_visualization';

/**
 * Status of the normalized ingredients generation process.
 */
export type NormalizedIngredientsStatus = 'PENDING' | 'READY' | 'FAILED';

/**
 * DTO for the detailed view of a single recipe.
 * Based on the `recipe_details` view, with strongly-typed JSONB fields.
 */
export interface RecipeDetailDto {
    id: number;
    user_id: string;
    category_id: number | null;
    name: string;
    description: string | null;
    image_path: string | null;
    image_origin: RecipeImageOrigin | null;
    image_origin_locked: boolean;
    created_at: string;
    updated_at: string;
    category_name: string | null;
    visibility: RecipeVisibility;
    ingredients: RecipeContent;
    steps: RecipeContent;
    tips: RecipeContent;
    tags: TagDto[];
    servings: number | null;
    is_termorobot: boolean;
    /** True if recipe is in authenticated user's plan */
    in_my_plan: boolean;
    prep_time_minutes: number | null;
    total_time_minutes: number | null;
    diet_type: RecipeDietType | null;
    cuisine: RecipeCuisine | null;
    difficulty: RecipeDifficulty | null;
    is_grill: boolean;
    is_air_fryer: boolean;
    /** Array of collection IDs (owned by authenticated user) that contain this recipe. */
    collection_ids: number[];
    /** Current status of normalized ingredients generation. */
    normalized_ingredients_status: NormalizedIngredientsStatus;
    /** Timestamp of last normalized ingredients update (null if never processed or pending). */
    normalized_ingredients_updated_at: string | null;
    average_rating: number | null;
    ratings_count: number | null;
    my_rating?: number | null;
    my_note?: string | null;
    /** True if recipe is marked as favorite by the authenticated user. */
    is_favorite?: boolean;
    /** True if recipe is marked as wanting to try by the authenticated user. */
    is_want_to_try?: boolean;
    author: { id: string; username: string };
    variant_name: string | null;
    text_origin: 'human' | 'ai' | null;
    diet_warning: boolean;
    active_variant_count: number;
    variants?: RecipeVariantSummaryDto[];
    variant_resolution?: RecipeVariantResolutionDto | null;
}

/**
 * Recipe view type for filtering recipes.
 */
export type RecipesView = 'owned' | 'my_recipes';

/**
 * Options for querying recipes.
 */
export interface GetRecipesOptions {
    page: number;
    limit: number;
    sortField: string;
    sortDirection: 'asc' | 'desc';
    view: RecipesView;
    requesterUserId: string;
    categoryId?: number;
    tags?: string[];
    search?: string;
    termorobot?: boolean;
    dietType?: RecipeDietType;
    cuisine?: RecipeCuisine;
    difficulty?: RecipeDifficulty;
    grill?: boolean;
    airFryer?: boolean;
    isAdmin?: boolean;
}

/**
 * Options for querying recipes feed (cursor-based pagination).
 */
export interface GetRecipesFeedOptions {
    cursor?: string;
    limit: number;
    sortField: string;
    sortDirection: 'asc' | 'desc';
    view: RecipesView;
    requesterUserId: string;
    categoryId?: number;
    tags?: string[];
    search?: string;
    termorobot?: boolean;
    dietType?: RecipeDietType;
    cuisine?: RecipeCuisine;
    difficulty?: RecipeDifficulty;
    grill?: boolean;
    airFryer?: boolean;
    isAdmin?: boolean;
}

/** Columns to select for recipe list queries. */
const RECIPE_LIST_SELECT_COLUMNS = 'id, name, image_path, image_origin, created_at, visibility, servings, is_termorobot, prep_time_minutes, total_time_minutes, diet_type, cuisine, difficulty, is_grill, is_air_fryer';

/** Columns to select for recipe detail queries. */
const RECIPE_DETAIL_SELECT_COLUMNS =
    'id, user_id, category_id, name, description, image_path, image_origin, image_origin_locked, created_at, updated_at, category_name, visibility, ingredients, steps, tips, tags, servings, is_termorobot, prep_time_minutes, total_time_minutes, diet_type, cuisine, difficulty, is_grill, is_air_fryer, normalized_ingredients_status, normalized_ingredients_updated_at, ratings_count, average_rating, variant_name, active_variant_count, text_origin, diet_warning';

/** Allowed sort fields to prevent SQL injection. */
const ALLOWED_SORT_FIELDS = ['name', 'created_at', 'updated_at'];

/** Default sort field. */
const DEFAULT_SORT_FIELD = 'created_at';

/**
 * Gets the collection IDs (owned by user) that contain the specified recipe.
 * Returns sorted array of collection IDs.
 * If query fails, logs error and returns empty array (non-blocking, defensive approach).
 *
 * @param client - Authenticated Supabase client
 * @param recipeId - Recipe ID to check
 * @param userId - User ID (owner of collections)
 * @returns Sorted array of collection IDs that contain the recipe
 */
/**
 * Retrieves the IDs of all collections (owned by the specified user) that contain the given recipe.
 * Returns an empty array if no collections are found or if an error occurs.
 *
 * @param client - The Supabase client
 * @param recipeId - The recipe ID to check
 * @param userId - The user ID whose collections to check
 * @returns Array of collection IDs (sorted ascending)
 */
export async function getCollectionIdsForRecipe(
    client: TypedSupabaseClient,
    recipeId: number,
    userId: string
): Promise<number[]> {
    try {
        const { data, error } = await client
            .from('recipe_collections')
            .select('collection_id, collections!inner(user_id)')
            .eq('recipe_id', recipeId)
            .eq('collections.user_id', userId);

        if (error) {
            logger.warn('Failed to fetch collection IDs for recipe (non-critical)', {
                recipeId,
                userId,
                errorCode: error.code,
                errorMessage: error.message,
            });
            return [];
        }

        const collectionIds = data.map((r) => r.collection_id).sort((a, b) => a - b);

        logger.info('Collection IDs fetched for recipe', {
            recipeId,
            collectionCount: collectionIds.length,
        });

        return collectionIds;
    } catch (err) {
        logger.warn('Exception while fetching collection IDs for recipe (non-critical)', {
            recipeId,
            userId,
            error: err instanceof Error ? err.message : 'Unknown error',
        });
        return [];
    }
}

/**
 * Fetches the author's profile and falls back to the user ID if it is unavailable.
 * The client is supplied by the caller so PUBLIC recipes can use the service-role client.
 */
async function fetchAuthorProfile(
    client: TypedSupabaseClient,
    userId: string
): Promise<{ id: string; username: string }> {
    try {
        const { data, error } = await client
            .from('profiles')
            .select('id, username')
            .eq('id', userId)
            .single();

        if (error || !data) {
            logger.warn('Author profile not found, using fallback', {
                userId,
                errorCode: error?.code,
            });
            return { id: userId, username: userId };
        }

        return { id: data.id, username: data.username ?? userId };
    } catch (err) {
        logger.warn('Unexpected error fetching author profile, using fallback', {
            userId,
            error: err instanceof Error ? err.message : 'Unknown error',
        });
        return { id: userId, username: userId };
    }
}

/**
 * Checks which recipes from the given list are in the authenticated user's plan.
 * Returns a Set of recipe IDs that are in the plan.
 * If query fails, logs error and returns empty Set (non-blocking, defensive approach).
 *
 * @param client - Authenticated Supabase client
 * @param recipeIds - Array of recipe IDs to check
 * @param userId - Authenticated user ID
 * @returns Set of recipe IDs that are in user's plan
 */
async function getRecipeIdsInPlan(
    client: TypedSupabaseClient,
    recipeIds: number[],
    userId: string
): Promise<Set<number>> {
    if (recipeIds.length === 0) {
        return new Set<number>();
    }

    logger.info('Checking if recipes are in user plan', {
        userId,
        recipeIdsCount: recipeIds.length,
    });

    try {
        const { data, error } = await client
            .from('plan_recipes')
            .select('recipe_id')
            .eq('user_id', userId)
            .in('recipe_id', recipeIds);

        if (error) {
            logger.error('Error checking recipe plan', {
                errorCode: error.code,
                errorMessage: error.message,
                userId,
                recipeIdsCount: recipeIds.length,
            });
            // Non-blocking: return empty set
            return new Set<number>();
        }

        const recipeIdsInPlan = new Set<number>(
            (data ?? []).map((pr: { recipe_id: number }) => pr.recipe_id)
        );

        logger.info('Found recipes in user plan', {
            count: recipeIdsInPlan.size,
        });

        return recipeIdsInPlan;
    } catch (err) {
        logger.error('Unexpected error checking recipe plan', {
            error: err,
            userId,
        });
        // Non-blocking: return empty set
        return new Set<number>();
    }
}

/**
 * Resolves tag names to their IDs for the current user.
 * Only returns IDs for tags that exist.
 *
 * @param client - The authenticated Supabase client
 * @param tagNames - Array of tag names to resolve
 * @returns Array of tag IDs
 */
async function resolveTagNamesToIds(
    client: TypedSupabaseClient,
    tagNames: string[]
): Promise<number[]> {
    if (tagNames.length === 0) {
        return [];
    }

    // Normalize tag names to lowercase for case-insensitive matching
    const normalizedNames = tagNames.map((name) => name.toLowerCase());

    const { data, error } = await client
        .from('tags')
        .select('id, name')
        .in('name', normalizedNames);

    if (error) {
        logger.warn('Failed to resolve tag names', {
            errorCode: error.code,
            errorMessage: error.message,
        });
        return [];
    }

    return (data ?? []).map((tag) => tag.id);
}

/**
 * Retrieves a paginated list of recipes for the authenticated user.
 * Uses the get_recipes_list RPC function for efficient querying with proper deduplication.
 *
 * @param client - The authenticated Supabase client
 * @param options - Query options including pagination, sorting, filters, view, and requester ID
 * @returns Paginated response with recipe list items
 * @throws ApplicationError for database errors
 */
export async function getRecipes(
    client: TypedSupabaseClient,
    options: GetRecipesOptions
): Promise<PaginatedResponseDto<RecipeListItemDto>> {
    const {
        page,
        limit,
        sortField,
        sortDirection,
        view,
        requesterUserId,
        categoryId,
        tags,
        search,
        termorobot,
        dietType,
        cuisine,
        difficulty,
        grill,
        airFryer,
        isAdmin = false,
    } = options;

    logger.info('Fetching recipes', {
        page,
        limit,
        sortField,
        sortDirection,
        view,
        requesterUserId,
        categoryId,
        tagsCount: tags?.length ?? 0,
        hasSearch: !!search,
        termorobot,
    });

    // Validate sort field to prevent injection
    const validSortField = ALLOWED_SORT_FIELDS.includes(sortField)
        ? sortField
        : DEFAULT_SORT_FIELD;

    // Resolve tag names to IDs if tags filter is provided
    let tagIds: number[] | null = null;
    if (tags && tags.length > 0) {
        tagIds = await resolveTagNamesToIds(client, tags);
        logger.debug('Resolved tag names to IDs', {
            tagNames: tags,
            tagIds,
        });

        // If user requested specific tags but none were found,
        // return empty result immediately (no recipes can match)
        if (tagIds.length === 0) {
            logger.info('No matching tags found, returning empty result');
            return {
                data: [],
                pagination: {
                    currentPage: page,
                    totalPages: 0,
                    totalItems: 0,
                },
            };
        }
    }

    const { data: groupingAllowed, error: groupingError } = await client.rpc('recipe_variants_allowed', {
        p_is_admin: isAdmin,
    });
    if (groupingError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to resolve recipe grouping feature');
    }

    // Call the RPC function to get recipes
    const rpcClient = createServiceRoleClient();
    const { data, error } = await rpcClient.rpc('get_recipes_list', {
        p_user_id: requesterUserId,
        p_view: view,
        p_page: page,
        p_limit: limit,
        p_sort_field: validSortField,
        p_sort_direction: sortDirection,
        p_category_id: categoryId ?? undefined,
        p_tag_ids: tagIds ?? undefined,
        p_search: search ?? undefined,
        p_termorobot: termorobot ?? undefined,
        p_diet_type: dietType ?? undefined,
        p_cuisine: cuisine ?? undefined,
        p_difficulty: difficulty ?? undefined,
        p_grill: grill ?? undefined,
        p_air_fryer: airFryer ?? undefined,
        p_group_variants: Boolean(groupingAllowed),
    });

    if (error) {
        logger.error('RPC error while fetching recipes', {
            errorCode: error.code,
            errorMessage: error.message,
            errorDetails: error.details,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipes');
    }

    // Extract total count from first row (all rows have the same total_count)
    const totalItems = data && data.length > 0 ? Number(data[0].total_count) : 0;
    const totalPages = Math.ceil(totalItems / limit);

    logger.info('Recipes fetched successfully', {
        totalItems,
        returnedItems: data?.length ?? 0,
        page,
        totalPages,
        view,
    });

    // If no data, return empty result
    if (!data || data.length === 0) {
        return {
            data: [],
            pagination: {
                currentPage: page,
                totalPages: 0,
                totalItems: 0,
            },
        };
    }

    // Bulk check which recipes are in user's plan
    const recipeIds = data.map((recipe) => Number(recipe.id));
    const [recipeIdsInPlan, flagsMap] = await Promise.all([
        getRecipeIdsInPlan(client, recipeIds, requesterUserId),
        getRecipeFlagsMap(client, recipeIds, requesterUserId),
    ]);
    const { data: imageOriginRows, error: imageOriginError } = await rpcClient
        .from('recipes')
        .select('id, image_path, image_origin, text_origin, diet_warning')
        .in('id', recipeIds);
    if (imageOriginError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe image origins');
    }
    const imageOrigins = new Map(
        (imageOriginRows ?? []).map((row) => [
            Number(row.id),
            {
                image_origin: row.image_path?.trim()
                    ? (row.image_origin as RecipeImageOrigin | null) ?? null
                    : null,
                text_origin: row.text_origin as 'human' | 'ai' | null,
                diet_warning: Boolean(row.diet_warning),
            },
        ]),
    );

    // Map the data to DTOs
    const recipes: RecipeListItemDto[] = data.map((recipe) => ({
        id: Number(recipe.id),
        name: recipe.name,
        image_path: recipe.image_path,
        image_origin: recipe.image_path?.trim()
            ? imageOrigins.get(Number(recipe.id))?.image_origin ?? null
            : null,
        text_origin: imageOrigins.get(Number(recipe.id))?.text_origin ?? null,
        diet_warning: imageOrigins.get(Number(recipe.id))?.diet_warning ?? false,
        created_at: recipe.created_at,
        visibility: recipe.visibility as RecipeVisibility,
        is_owner: Boolean(recipe.is_owner),
        in_my_collections: Boolean(recipe.in_my_collections),
        in_my_plan: recipeIdsInPlan.has(Number(recipe.id)),
        author: {
            id: recipe.author_id,
            username: recipe.author_username,
        },
        category_id: recipe.category_id ? Number(recipe.category_id) : null,
        category_name: recipe.category_name ?? null,
        servings: recipe.servings ? Number(recipe.servings) : null,
        is_termorobot: Boolean(recipe.is_termorobot),
        prep_time_minutes: recipe.prep_time_minutes ? Number(recipe.prep_time_minutes) : null,
        total_time_minutes: recipe.total_time_minutes ? Number(recipe.total_time_minutes) : null,
        diet_type: (recipe.diet_type as RecipeDietType) ?? null,
        cuisine: (recipe.cuisine as RecipeCuisine) ?? null,
        difficulty: (recipe.difficulty as RecipeDifficulty) ?? null,
        is_grill: Boolean(recipe.is_grill),
        is_air_fryer: Boolean(recipe.is_air_fryer),
        is_favorite: flagsMap.get(Number(recipe.id))?.is_favorite ?? false,
        ...(groupingAllowed && {
            variant_name: recipe.variant_name ?? null,
            text_origin: imageOrigins.get(Number(recipe.id))?.text_origin ?? null,
            diet_warning: imageOrigins.get(Number(recipe.id))?.diet_warning ?? false,
            active_variant_count: Number(recipe.active_variant_count ?? 1),
            matching_variant_count: Number(recipe.matching_variant_count ?? 1),
            matching_variant_names: recipe.matching_variant_names ?? [],
            matching_variant_overflow: Number(recipe.matching_variant_overflow ?? 0),
        }),
    }));

    return {
        data: recipes,
        pagination: {
            currentPage: page,
            totalPages,
            totalItems,
        },
    };
}

/**
 * Fetches recipes with cursor-based pagination for the authenticated user.
 * Supports all filters and views from getRecipes, but uses cursor instead of page number.
 *
 * MVP Implementation: Uses offset-based cursor that maps to RPC page parameter.
 * Validates that offset is aligned with limit (offset % limit == 0).
 *
 * @param client - The authenticated Supabase client
 * @param options - Options including cursor, limit, filters, and view
 * @returns Cursor-based paginated response with recipe list items
 * @throws ApplicationError with VALIDATION_ERROR for invalid cursor or offset alignment
 * @throws ApplicationError with INTERNAL_ERROR for database errors
 */
export async function getRecipesFeed(
    client: TypedSupabaseClient,
    options: GetRecipesFeedOptions
): Promise<CursorPaginatedResponseDto<RecipeListItemDto>> {
    const {
        cursor,
        limit,
        sortField,
        sortDirection,
        view,
        requesterUserId,
        categoryId,
        tags,
        search,
        termorobot,
        dietType,
        cuisine,
        difficulty,
        grill,
        airFryer,
        isAdmin = false,
    } = options;

    logger.info('Fetching recipes feed', {
        limit,
        sortField,
        sortDirection,
        view,
        requesterUserId,
        hasCursor: !!cursor,
        categoryId,
        tagsCount: tags?.length ?? 0,
        hasSearch: !!search,
        termorobot,
        dietType,
        cuisine,
        difficulty,
        grill,
        airFryer,
    });

    // Validate sort field to prevent injection
    const validSortField = ALLOWED_SORT_FIELDS.includes(sortField)
        ? sortField
        : DEFAULT_SORT_FIELD;

    // Build filters hash for cursor validation
    const sortString = `${validSortField}.${sortDirection}`;
    const filtersHash = await buildFiltersHash({
        sort: sortString,
        view,
        search,
        categoryId,
        tags: tags?.sort(), // Sort for deterministic hash
        termorobot,
        dietType,
        cuisine,
        difficulty,
        grill,
    });

    // Decode cursor and validate consistency
    let offset = 0;
    let page = 1;

    if (cursor) {
        const cursorData = decodeCursor(cursor);

        // Validate that cursor matches current query parameters
        validateCursorConsistency(
            cursorData,
            limit,
            sortString,
            filtersHash
        );

        offset = cursorData.offset;

        // MVP: RPC uses page-based pagination, so offset must be aligned with limit
        if (offset % limit !== 0) {
            throw new ApplicationError(
                'VALIDATION_ERROR',
                `Cursor is invalid: offset (${offset}) is not aligned with limit (${limit})`
            );
        }

        // Calculate page from offset
        page = Math.floor(offset / limit) + 1;

        logger.info('Cursor decoded successfully', {
            offset,
            page,
            cursorLimit: cursorData.limit,
            cursorSort: cursorData.sort,
        });
    }

    // Resolve tag names to IDs if tags filter is provided
    let tagIds: number[] | null = null;
    if (tags && tags.length > 0) {
        tagIds = await resolveTagNamesToIds(client, tags);
        logger.debug('Resolved tag names to IDs', {
            tagNames: tags,
            tagIds,
        });

        // If user requested specific tags but none were found,
        // return empty result immediately (no recipes can match)
        if (tagIds.length === 0) {
            logger.info('No matching tags found, returning empty result');
            return {
                data: [],
                pageInfo: {
                    hasMore: false,
                    nextCursor: null,
                },
            };
        }
    }

    const { data: groupingAllowed, error: groupingError } = await client.rpc('recipe_variants_allowed', {
        p_is_admin: isAdmin,
    });
    if (groupingError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to resolve recipe grouping feature');
    }

    // Call the RPC function to get recipes
    const rpcClient = createServiceRoleClient();
    const { data, error } = await rpcClient.rpc('get_recipes_list', {
        p_user_id: requesterUserId,
        p_view: view,
        p_page: page,
        p_limit: limit,
        p_sort_field: validSortField,
        p_sort_direction: sortDirection,
        p_category_id: categoryId ?? undefined,
        p_tag_ids: tagIds ?? undefined,
        p_search: search ?? undefined,
        p_termorobot: termorobot ?? undefined,
        p_diet_type: dietType ?? undefined,
        p_cuisine: cuisine ?? undefined,
        p_difficulty: difficulty ?? undefined,
        p_grill: grill ?? undefined,
        p_air_fryer: airFryer ?? undefined,
        p_group_variants: Boolean(groupingAllowed),
    });

    if (error) {
        logger.error('RPC error while fetching recipes feed', {
            errorCode: error.code,
            errorMessage: error.message,
            errorDetails: error.details,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipes feed');
    }

    // Handle empty results
    if (!data || data.length === 0) {
        logger.info('No recipes found in feed - returning empty array');
        return {
            data: [],
            pageInfo: {
                hasMore: false,
                nextCursor: null,
            },
        };
    }

    // Extract total count from first row (all rows have the same total_count)
    const totalItems = Number(data[0].total_count);
    const returnedItems = data.length;

    // Determine if there are more results
    const hasMore = offset + returnedItems < totalItems;

    logger.info('Recipes feed fetched successfully', {
        totalItems,
        returnedItems,
        offset,
        page,
        hasMore,
        view,
    });

    // Bulk check which recipes are in user's plan
    const recipeIds = data.map((recipe) => Number(recipe.id));
    const [recipeIdsInPlan, flagsMap] = await Promise.all([
        getRecipeIdsInPlan(client, recipeIds, requesterUserId),
        getRecipeFlagsMap(client, recipeIds, requesterUserId),
    ]);
    const { data: imageOriginRows, error: imageOriginError } = await rpcClient
        .from('recipes')
        .select('id, image_path, image_origin, text_origin, diet_warning')
        .in('id', recipeIds);
    if (imageOriginError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe image origins');
    }
    const imageOrigins = new Map(
        (imageOriginRows ?? []).map((row) => [
            Number(row.id),
            {
                image_origin: row.image_path?.trim()
                    ? (row.image_origin as RecipeImageOrigin | null) ?? null
                    : null,
                text_origin: row.text_origin as 'human' | 'ai' | null,
                diet_warning: Boolean(row.diet_warning),
            },
        ]),
    );

    // Map the data to DTOs
    const recipes: RecipeListItemDto[] = data.map((recipe) => ({
        id: Number(recipe.id),
        name: recipe.name,
        image_path: recipe.image_path,
        image_origin: recipe.image_path?.trim()
            ? imageOrigins.get(Number(recipe.id))?.image_origin ?? null
            : null,
        text_origin: imageOrigins.get(Number(recipe.id))?.text_origin ?? null,
        diet_warning: imageOrigins.get(Number(recipe.id))?.diet_warning ?? false,
        created_at: recipe.created_at,
        visibility: recipe.visibility as RecipeVisibility,
        is_owner: Boolean(recipe.is_owner),
        in_my_collections: Boolean(recipe.in_my_collections),
        in_my_plan: recipeIdsInPlan.has(Number(recipe.id)),
        author: {
            id: recipe.author_id,
            username: recipe.author_username,
        },
        category_id: recipe.category_id ? Number(recipe.category_id) : null,
        category_name: recipe.category_name ?? null,
        servings: recipe.servings ? Number(recipe.servings) : null,
        is_termorobot: Boolean(recipe.is_termorobot),
        prep_time_minutes: recipe.prep_time_minutes ? Number(recipe.prep_time_minutes) : null,
        total_time_minutes: recipe.total_time_minutes ? Number(recipe.total_time_minutes) : null,
        diet_type: (recipe.diet_type as RecipeDietType) ?? null,
        cuisine: (recipe.cuisine as RecipeCuisine) ?? null,
        difficulty: (recipe.difficulty as RecipeDifficulty) ?? null,
        is_grill: Boolean(recipe.is_grill),
        is_air_fryer: Boolean(recipe.is_air_fryer),
        is_favorite: flagsMap.get(Number(recipe.id))?.is_favorite ?? false,
        ...(groupingAllowed && {
            variant_name: recipe.variant_name ?? null,
            active_variant_count: Number(recipe.active_variant_count ?? 1),
            matching_variant_count: Number(recipe.matching_variant_count ?? 1),
            matching_variant_names: recipe.matching_variant_names ?? [],
            matching_variant_overflow: Number(recipe.matching_variant_overflow ?? 0),
        }),
    }));

    // Create next cursor if there are more results
    const nextCursor = hasMore
        ? createNextCursor(offset, returnedItems, limit, sortString, filtersHash)
        : null;

    return {
        data: recipes,
        pageInfo: {
            hasMore,
            nextCursor,
        },
    };
}

/**
 * Parses JSONB content (ingredients or steps) to strongly-typed RecipeContent array.
 *
 * @param jsonContent - Raw JSONB content from the database
 * @returns Parsed RecipeContent array
 */
function parseRecipeContent(jsonContent: Json | null): RecipeContent {
    if (!jsonContent || !Array.isArray(jsonContent)) {
        return [];
    }

    return jsonContent
        .filter(
            (item): item is { type: string; content: string } =>
                typeof item === 'object' &&
                item !== null &&
                'type' in item &&
                'content' in item
        )
        .map((item) => ({
            type: item.type === 'header' ? 'header' : 'item',
            content: String(item.content),
        })) as RecipeContent;
}

/**
 * Parses JSONB tags to strongly-typed TagDto array.
 *
 * @param jsonTags - Raw JSONB tags from the database
 * @returns Parsed TagDto array
 */
function parseTagsContent(jsonTags: Json | null): TagDto[] {
    if (!jsonTags || !Array.isArray(jsonTags)) {
        return [];
    }

    return jsonTags
        .filter(
            (item): item is { id: number; name: string } =>
                typeof item === 'object' &&
                item !== null &&
                'id' in item &&
                'name' in item
        )
        .map((item) => ({
            id: Number(item.id),
            name: String(item.name),
        }));
}

/**
 * Retrieves a single recipe by its ID for the authenticated user.
 * Uses the `recipe_details` view which includes joined data from categories and tags.
 * RLS policies automatically filter by user_id and deleted_at IS NULL.
 *
 * @param client - The authenticated Supabase client
 * @param id - The recipe ID to retrieve
 * @returns RecipeDetailDto with full recipe details
 * @throws ApplicationError with NOT_FOUND if recipe doesn't exist or user has no access
 * @throws ApplicationError with INTERNAL_ERROR for database errors
 */
/**
 * Retrieves a single recipe by ID with proper access control.
 *
 * Access rules:
 * - Returns 200 if user is the owner (regardless of visibility)
 * - Returns 200 if recipe is PUBLIC (regardless of ownership)
 * - Returns 403 if recipe exists, is not PUBLIC, and user is not the owner
 * - Returns 404 if recipe does not exist or is soft-deleted
 *
 * @param client - Authenticated Supabase client
 * @param id - Recipe ID
 * @param requesterUserId - ID of the user making the request
 * @returns RecipeDetailDto with full recipe details
 * @throws ApplicationError with NOT_FOUND if recipe doesn't exist or is deleted
 * @throws ApplicationError with FORBIDDEN if user doesn't have access to private/shared recipe
 * @throws ApplicationError with INTERNAL_ERROR on database errors
 */
export async function getRecipeById(
    client: TypedSupabaseClient,
    id: number,
    requesterUserId: string,
    options: { variant?: string; isAdmin?: boolean } = {},
): Promise<RecipeDetailDto> {
    logger.info('Fetching recipe by ID', { recipeId: id, requesterUserId });
    const variantResolution = await resolveRecipeVariantDetail({
        client: createServiceRoleClient(),
        recipeId: id,
        requesterUserId,
        rawVariantId: options.variant,
        isAdmin: options.isAdmin,
        endpoint: 'recipes',
    });
    const targetId = variantResolution.selectedId;
    const serviceClient = createServiceRoleClient();

    const { data: recipeCheck, error: checkError } = await serviceClient
        .from('recipes')
        .select('id, user_id, visibility, deleted_at')
        .eq('id', targetId)
        .maybeSingle();

    if (checkError) {
        logger.error('Database error while checking recipe existence', {
            recipeId: targetId,
            errorCode: checkError.code,
            errorMessage: checkError.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe');
    }

    if (!recipeCheck || recipeCheck.deleted_at !== null) {
        throw new ApplicationError('NOT_FOUND', `Recipe with ID ${id} not found`);
    }

    if (recipeCheck.visibility !== 'PUBLIC' && recipeCheck.user_id !== requesterUserId) {
        throw new ApplicationError('FORBIDDEN', 'You do not have permission to access this recipe');
    }

    // The detail view is read with service role so rating aggregates include all votes.
    const { data: rawData, error } = await serviceClient
        .from('recipe_details')
        .select(RECIPE_DETAIL_SELECT_COLUMNS as any)
        .eq('id', targetId)
        .single();
    const data = rawData as unknown as ({ name: string; user_id: string } & Record<string, unknown>) | null;

    // Happy path: RLS allowed access
    if (data && !error) {
        logger.info('Recipe fetched successfully via authenticated client', {
            recipeId: id,
            recipeName: data.name,
        });

        const [recipeIdsInPlan, collectionIds, flagsMap, ratingsMap, myNote, author] = await Promise.all([
            getRecipeIdsInPlan(client, [targetId], requesterUserId),
            getCollectionIdsForRecipe(client, targetId, requesterUserId),
            getRecipeFlagsMap(client, [targetId], requesterUserId),
            getMyRatingsMap(client, [targetId], requesterUserId),
            getMyRecipeNote(client, targetId, requesterUserId),
            fetchAuthorProfile(serviceClient, data.user_id!),
        ]);
        const inMyPlan = recipeIdsInPlan.has(targetId);
        return mapToRecipeDetailDto(
            data,
            inMyPlan,
            collectionIds,
            author,
            flagsMap.get(targetId),
            ratingsMap.get(targetId),
            myNote,
            variantResolution,
        );
    }

    // Step B: If PGRST116 (not found by RLS), distinguish between 403 and 404
    if (error && error.code === 'PGRST116') {
        logger.info('Recipe not found via RLS, checking visibility with service role', {
            recipeId: id,
        });

        // Import service role client at the top of the function call
        const { createServiceRoleClient } = await import('../_shared/supabase-client.ts');
        const serviceClient = createServiceRoleClient();

        // Check if recipe exists and get its visibility/ownership status
        const { data: recipeCheck, error: checkError } = await serviceClient
            .from('recipes')
            .select('id, user_id, visibility, deleted_at')
            .eq('id', targetId)
            .maybeSingle();

        if (checkError) {
            logger.error('Database error while checking recipe existence', {
                recipeId: targetId,
                errorCode: checkError.code,
                errorMessage: checkError.message,
            });
            throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe');
        }

        // Recipe doesn't exist or is soft-deleted → 404
        if (!recipeCheck || recipeCheck.deleted_at !== null) {
            logger.warn('Recipe not found or deleted', {
                recipeId: id,
                exists: !!recipeCheck,
                deleted: recipeCheck?.deleted_at !== null,
            });
            throw new ApplicationError(
                'NOT_FOUND',
                `Recipe with ID ${id} not found`
            );
        }

        // Recipe exists but is not PUBLIC and user is not owner → 403
        if (recipeCheck.visibility !== 'PUBLIC' && recipeCheck.user_id !== requesterUserId) {
            logger.warn('Access denied to private/shared recipe', {
                recipeId: id,
                visibility: recipeCheck.visibility,
                ownerId: recipeCheck.user_id,
                requesterId: requesterUserId,
            });
            throw new ApplicationError(
                'FORBIDDEN',
                'You do not have permission to access this recipe'
            );
        }

        // Recipe is PUBLIC → fetch full details with service role
        logger.info('Fetching PUBLIC recipe with service role', {
            recipeId: id,
        });

        const { data: rawPublicRecipe, error: publicError } = await serviceClient
            .from('recipe_details')
            .select(RECIPE_DETAIL_SELECT_COLUMNS as any)
            .eq('id', targetId)
            .single();
        const publicRecipe = rawPublicRecipe as unknown as ({ name: string; user_id: string } & Record<string, unknown>) | null;

        if (publicError || !publicRecipe) {
            logger.error('Failed to fetch PUBLIC recipe details', {
                recipeId: id,
                errorCode: publicError?.code,
                errorMessage: publicError?.message,
            });
            throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe');
        }

        logger.info('PUBLIC recipe fetched successfully', {
            recipeId: id,
            recipeName: publicRecipe.name,
        });

        const [recipeIdsInPlan, collectionIds, flagsMap, ratingsMap, myNote, author] = await Promise.all([
            getRecipeIdsInPlan(client, [targetId], requesterUserId),
            getCollectionIdsForRecipe(client, targetId, requesterUserId),
            getRecipeFlagsMap(client, [targetId], requesterUserId),
            getMyRatingsMap(client, [targetId], requesterUserId),
            getMyRecipeNote(client, targetId, requesterUserId),
            fetchAuthorProfile(serviceClient, publicRecipe.user_id!),
        ]);
        const inMyPlan = recipeIdsInPlan.has(targetId);
        return mapToRecipeDetailDto(
            publicRecipe,
            inMyPlan,
            collectionIds,
            author,
            flagsMap.get(targetId),
            ratingsMap.get(targetId),
            myNote,
            variantResolution,
        );
    }

    // Other database errors
    logger.error('Database error while fetching recipe', {
        recipeId: id,
        errorCode: error?.code,
        errorMessage: error?.message,
    });
    throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe');
}

/**
 * Maps raw recipe_details view data to RecipeDetailDto.
 * Helper function to avoid code duplication.
 */
export function mapToRecipeDetailDto(
    data: any,
    inMyPlan: boolean,
    collectionIds: number[],
    author: { id: string; username: string },
    flags?: RecipeFlagsState,
    myRating?: number,
    myNote?: string | null,
    variantResolution?: {
        enabled: boolean;
        summaries: RecipeVariantSummaryDto[];
        resolution: RecipeVariantResolutionDto | null;
    },
): RecipeDetailDto {
    return {
        id: data.id!,
        user_id: data.user_id!,
        category_id: data.category_id,
        name: data.name!,
        description: data.description,
        image_path: data.image_path,
        image_origin: data.image_path?.trim()
            ? (data.image_origin as RecipeImageOrigin | null) ?? null
            : null,
        image_origin_locked: Boolean(data.image_origin_locked),
        created_at: data.created_at!,
        updated_at: data.updated_at!,
        category_name: data.category_name,
        visibility: data.visibility as RecipeVisibility,
        ingredients: parseRecipeContent(data.ingredients),
        steps: parseRecipeContent(data.steps),
        tips: parseRecipeContent(data.tips),
        tags: parseTagsContent(data.tags),
        servings: data.servings ? Number(data.servings) : null,
        is_termorobot: Boolean(data.is_termorobot),
        in_my_plan: inMyPlan,
        prep_time_minutes: data.prep_time_minutes ? Number(data.prep_time_minutes) : null,
        total_time_minutes: data.total_time_minutes ? Number(data.total_time_minutes) : null,
        diet_type: (data.diet_type as RecipeDietType) ?? null,
        cuisine: (data.cuisine as RecipeCuisine) ?? null,
        difficulty: (data.difficulty as RecipeDifficulty) ?? null,
        is_grill: Boolean(data.is_grill),
        is_air_fryer: Boolean(data.is_air_fryer),
        is_favorite: flags?.is_favorite ?? false,
        is_want_to_try: flags?.is_want_to_try ?? false,
        collection_ids: collectionIds,
        normalized_ingredients_status: (data.normalized_ingredients_status as NormalizedIngredientsStatus) ?? 'PENDING',
        normalized_ingredients_updated_at: data.normalized_ingredients_updated_at ?? null,
        ...buildRatingFields(data, myRating, true),
        ...(myNote !== undefined && { my_note: myNote }),
        author,
        variant_name: data.variant_name ?? null,
        text_origin: data.text_origin ?? null,
        diet_warning: Boolean(data.diet_warning),
        active_variant_count: Number(data.active_variant_count ?? 1),
        ...(variantResolution?.enabled && {
            variants: variantResolution.summaries,
            variant_resolution: variantResolution.resolution,
        }),
    };
}

/**
 * Input data for creating a new recipe.
 */
export interface CreateRecipeInput {
    name: string;
    description: string | null;
    category_id: number | null;
    ingredients_raw: string;
    steps_raw: string;
    tips_raw: string | null;
    tags: string[];
    visibility: RecipeVisibility;
    servings: number | null;
    is_termorobot: boolean;
    prep_time_minutes: number | null;
    total_time_minutes: number | null;
    diet_type: RecipeDietType | null;
    cuisine: RecipeCuisine | null;
    difficulty: RecipeDifficulty | null;
    is_grill: boolean;
    is_air_fryer: boolean;
}

/**
 * Input data for updating an existing recipe.
 * All fields are optional - only provided fields will be updated.
 */
export interface UpdateRecipeInput {
    name?: string;
    description?: string | null;
    category_id?: number | null;
    ingredients_raw?: string;
    steps_raw?: string;
    tips_raw?: string | null;
    tags?: string[];
    visibility?: RecipeVisibility;
    image_path?: string | null;
    image_origin?: RecipeImageOrigin | null;
    servings?: number | null;
    is_termorobot?: boolean;
    prep_time_minutes?: number | null;
    total_time_minutes?: number | null;
    diet_type?: RecipeDietType | null;
    cuisine?: RecipeCuisine | null;
    difficulty?: RecipeDifficulty | null;
    is_grill?: boolean;
    is_air_fryer?: boolean;
}

/**
 * Input data for uploading a recipe image.
 */
export interface UploadRecipeImageInput {
    recipeId: number;
    userId: string;
    file: File;
    origin: RecipeImageOrigin;
    source: 'manual' | 'generator';
}

/**
 * Input data for setting recipe collections.
 * Used by PUT /recipes/{id}/collections endpoint.
 */
export interface SetRecipeCollectionsInput {
    /** Recipe ID to update. */
    recipeId: number;
    /** Target list of collection IDs (owned by user). Can be empty array. */
    collectionIds: number[];
    /** ID of the user making the request. */
    requesterUserId: string;
}

export interface SetRecipeFlagsInput {
    recipeId: number;
    isFavorite?: boolean;
    isWantToTry?: boolean;
}

export interface SetRecipeRatingInput {
    recipeId: number;
    rating: number | null;
}

/** Sets or removes the authenticated user's rating through the atomic database RPC. */
export async function setRecipeRating(
    client: TypedSupabaseClient,
    input: SetRecipeRatingInput
): Promise<RecipeRatingDto> {
    const { data, error } = await client.rpc('set_recipe_rating', {
        p_recipe_id: input.recipeId,
        p_rating: input.rating ?? undefined,
    });

    if (error?.code === 'P0002') {
        throw new ApplicationError('NOT_FOUND', 'Recipe not found');
    }

    if (error?.code === 'P0403') {
        throw new ApplicationError('FORBIDDEN', 'Authors cannot rate their own recipes');
    }

    if (error?.code === '22023') {
        throw new ApplicationError('VALIDATION_ERROR', 'Rating must be between 1 and 5 or null');
    }

    if (error?.code === '42501') {
        throw new ApplicationError('UNAUTHORIZED', 'Authentication required');
    }

    const row = data?.[0];
    if (error || !row) {
        logger.error('Error setting recipe rating', {
            errorCode: error?.code,
            errorMessage: error?.message,
            recipeId: input.recipeId,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to set recipe rating');
    }

    const ratingsCount = Number(row.out_ratings_count);
    return {
        recipe_id: Number(row.out_recipe_id),
        my_rating: row.out_my_rating ?? null,
        average_rating: ratingsCount === 0 ? null : Number(row.out_average_rating),
        ratings_count: ratingsCount,
    };
}

/**
 * Sets the authenticated user's recipe flags using the atomic database RPC.
 */
export async function setRecipeFlags(
    client: TypedSupabaseClient,
    input: SetRecipeFlagsInput
): Promise<RecipeFlagsDto> {
    const { data, error } = await client.rpc('set_recipe_flags', {
        p_recipe_id: input.recipeId,
        p_is_favorite: input.isFavorite ?? undefined,
        p_is_want_to_try: input.isWantToTry ?? undefined,
    });

    if (error) {
        if (error.code === 'P0002') {
            throw new ApplicationError('NOT_FOUND', 'Recipe not found');
        }

        if (error.code === '22023') {
            throw new ApplicationError('VALIDATION_ERROR', 'At least one recipe flag is required');
        }

        if (error.code === '42501') {
            throw new ApplicationError('UNAUTHORIZED', 'Authentication required');
        }

        logger.error('Error setting recipe flags', {
            errorCode: error.code,
            errorMessage: error.message,
            recipeId: input.recipeId,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to set recipe flags');
    }

    const row = data?.[0];

    if (!row) {
        logger.error('Recipe flags RPC returned no data', {
            recipeId: input.recipeId,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to set recipe flags');
    }

    return {
        recipe_id: Number(row.out_recipe_id),
        is_favorite: row.out_is_favorite,
        is_want_to_try: row.out_is_want_to_try,
    };
}

export interface SetRecipeNoteInput {
    recipeId: number;
    note: string | null;
}

export async function setRecipeNote(
    client: TypedSupabaseClient,
    input: SetRecipeNoteInput
): Promise<RecipeNoteResponseDto> {
    const { data, error } = await client.rpc('set_recipe_note', {
        p_recipe_id: input.recipeId,
        p_note: input.note ?? undefined,
    });

    if (error) {
        if (error.code === 'P0002') {
            throw new ApplicationError('NOT_FOUND', 'Recipe not found');
        }
        if (error.code === '22023') {
            throw new ApplicationError(
                'VALIDATION_ERROR',
                'Recipe note must be at most 2000 characters'
            );
        }
        if (error.code === '42501') {
            throw new ApplicationError('UNAUTHORIZED', 'Authentication required');
        }
        logger.error('Error setting recipe note', {
            errorCode: error.code,
            errorMessage: error.message,
            recipeId: input.recipeId,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to set recipe note');
    }

    const row = data?.[0];
    if (!row) {
        logger.error('Recipe note RPC returned no data', { recipeId: input.recipeId });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to set recipe note');
    }

    return {
        recipe_id: Number(row.out_recipe_id),
        note: row.out_note ?? null,
        updated_at: row.out_updated_at ?? null,
    };
}

/**
 * Result of setting recipe collections.
 * Contains final state and diff information.
 */
export interface SetRecipeCollectionsResult {
    /** Recipe ID that was updated. */
    recipe_id: number;
    /** Final list of collection IDs after the operation (sorted ascending). */
    collection_ids: number[];
    /** Collection IDs that were added in this operation. */
    added_ids: number[];
    /** Collection IDs that were removed in this operation. */
    removed_ids: number[];
}

/**
 * Creates a new recipe with associated tags for the authenticated user.
 * Uses the `create_recipe_with_tags` RPC function to ensure atomicity.
 *
 * @param client - The authenticated Supabase client
 * @param userId - The ID of the authenticated user
 * @param input - The recipe data to create
 * @returns RecipeDetailDto with full details of the newly created recipe
 * @throws ApplicationError with NOT_FOUND if category doesn't exist
 * @throws ApplicationError with VALIDATION_ERROR if ingredients or steps are empty after parsing
 * @throws ApplicationError with INTERNAL_ERROR for database errors
 */
export async function createRecipe(
    client: TypedSupabaseClient,
    userId: string,
    input: CreateRecipeInput
): Promise<RecipeDetailDto> {
    logger.info('Creating new recipe', {
        userId,
        name: input.name,
        hasDescription: !!input.description,
        categoryId: input.category_id,
        tagsCount: input.tags.length,
        servings: input.servings,
        is_termorobot: input.is_termorobot,
        prep_time_minutes: input.prep_time_minutes,
        total_time_minutes: input.total_time_minutes,
        diet_type: input.diet_type,
        cuisine: input.cuisine,
        difficulty: input.difficulty,
        is_grill: input.is_grill,
        is_air_fryer: input.is_air_fryer,
    });

    // Call the RPC function to create the recipe with tags atomically
    const { data: recipeId, error: rpcError } = await client.rpc(
        'create_recipe_with_tags',
        {
            p_user_id: userId,
            p_name: input.name,
            p_description: input.description ?? '',
            p_category_id: input.category_id ?? null,
            p_ingredients_raw: input.ingredients_raw,
            p_steps_raw: input.steps_raw,
            p_tag_names: input.tags,
            p_visibility: input.visibility,
            p_servings: input.servings ?? undefined,
            p_is_termorobot: input.is_termorobot,
            p_prep_time_minutes: input.prep_time_minutes ?? undefined,
            p_total_time_minutes: input.total_time_minutes ?? undefined,
            p_diet_type: input.diet_type ?? undefined,
            p_cuisine: input.cuisine ?? undefined,
            p_difficulty: input.difficulty ?? undefined,
            p_is_grill: input.is_grill,
            p_is_air_fryer: input.is_air_fryer,
            p_tips_raw: input.tips_raw ?? undefined,
        } as CreateRecipeWithTagsRpcArgs,
    );

    if (rpcError) {
        logger.error('RPC error while creating recipe', {
            errorCode: rpcError.code,
            errorMessage: rpcError.message,
            errorDetails: rpcError.details,
        });

        throw mapPostgrestErrorToApplicationError(rpcError, {
            fallbackMessage: 'Failed to create recipe',
        });
    }

    if (!recipeId) {
        logger.error('RPC returned null recipe ID');
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to create recipe');
    }

    logger.info('Recipe created successfully, fetching details', {
        recipeId,
    });

    // Fetch the complete recipe details using the existing function
    const recipeDetail = await getRecipeById(client, recipeId, userId);

    // Best-effort: Enqueue normalized ingredients job (non-blocking)
    // This runs after successful recipe creation and doesn't fail the request if it errors
    await tryEnqueueNormalizedIngredientsJob(client, recipeId, userId);

    logger.info('Recipe creation completed', {
        recipeId: recipeDetail.id,
        recipeName: recipeDetail.name,
        tagsCount: recipeDetail.tags.length,
    });

    return recipeDetail;
}

/**
 * Updates an existing recipe with associated tags for the authenticated user.
 * Uses the `update_recipe_with_tags` RPC function to ensure atomicity.
 *
 * @param client - The authenticated Supabase client
 * @param recipeId - The ID of the recipe to update
 * @param userId - The ID of the authenticated user (must be the owner)
 * @param input - The recipe data to update (only provided fields will be updated)
 * @returns RecipeDetailDto with full details of the updated recipe
 * @throws ApplicationError with NOT_FOUND if recipe doesn't exist or user has no access
 * @throws ApplicationError with NOT_FOUND if category doesn't exist
 * @throws ApplicationError with VALIDATION_ERROR if ingredients or steps are empty after parsing
 * @throws ApplicationError with INTERNAL_ERROR for database errors
 */
export async function updateRecipe(
    client: TypedSupabaseClient,
    recipeId: number,
    userId: string,
    input: UpdateRecipeInput
): Promise<RecipeDetailDto> {
    logger.info('Updating recipe', {
        recipeId,
        userId,
        updatingName: input.name !== undefined,
        updatingDescription: input.description !== undefined,
        updatingCategory: input.category_id !== undefined,
        updatingIngredients: input.ingredients_raw !== undefined,
        updatingSteps: input.steps_raw !== undefined,
        updatingTips: input.tips_raw !== undefined,
        updatingTags: input.tags !== undefined,
        updatingImagePath: input.image_path !== undefined,
        updatingServings: input.servings !== undefined,
        updatingIsTermorobot: input.is_termorobot !== undefined,
        updatingPrepTime: input.prep_time_minutes !== undefined,
        updatingTotalTime: input.total_time_minutes !== undefined,
        updatingDietType: input.diet_type !== undefined,
        updatingCuisine: input.cuisine !== undefined,
        updatingDifficulty: input.difficulty !== undefined,
        updatingIsGrill: input.is_grill !== undefined,
        updatingIsAirFryer: input.is_air_fryer !== undefined,
    });

    // Determine if tags should be updated
    const updateTags = input.tags !== undefined;

    // Determine if category should be updated
    const updateCategory = input.category_id !== undefined;

    // Determine if servings should be updated
    const updateServings = input.servings !== undefined;

    // Determine if termorobot flag should be updated
    const updateIsTermorobot = input.is_termorobot !== undefined;

    // Determine if prep time should be updated
    const updatePrepTime = input.prep_time_minutes !== undefined;

    // Determine if total time should be updated
    const updateTotalTime = input.total_time_minutes !== undefined;

    // Determine if diet type should be updated
    const updateDietType = input.diet_type !== undefined;

    // Determine if cuisine should be updated
    const updateCuisine = input.cuisine !== undefined;

    // Determine if difficulty should be updated
    const updateDifficulty = input.difficulty !== undefined;

    // Determine if grill flag should be updated
    const updateIsGrill = input.is_grill !== undefined;
    const updateIsAirFryer = input.is_air_fryer !== undefined;

    // Determine if tips should be updated
    const updateTips = input.tips_raw !== undefined;

    // Call the RPC function to update the recipe with tags atomically
    const { data: updatedRecipeId, error: rpcError } = await client.rpc(
        'update_recipe_with_tags',
        {
            p_recipe_id: recipeId,
            p_user_id: userId,
            p_name: input.name ?? null,
            p_description: input.description ?? null,
            p_category_id: input.category_id ?? null,
            p_ingredients_raw: input.ingredients_raw ?? null,
            p_steps_raw: input.steps_raw ?? null,
            p_tag_names: input.tags ?? null,
            p_update_tags: updateTags,
            p_visibility: input.visibility ?? null,
            p_image_path: input.image_path ?? null,
            p_update_category: updateCategory,
            p_servings: input.servings ?? null,
            p_update_servings: updateServings,
            p_is_termorobot: input.is_termorobot ?? null,
            p_update_is_termorobot: updateIsTermorobot,
            p_prep_time_minutes: input.prep_time_minutes ?? null,
            p_update_prep_time: updatePrepTime,
            p_total_time_minutes: input.total_time_minutes ?? null,
            p_update_total_time: updateTotalTime,
            p_diet_type: input.diet_type ?? null,
            p_update_diet_type: updateDietType,
            p_cuisine: input.cuisine ?? null,
            p_update_cuisine: updateCuisine,
            p_difficulty: input.difficulty ?? null,
            p_update_difficulty: updateDifficulty,
            p_is_grill: input.is_grill ?? null,
            p_update_is_grill: updateIsGrill,
            p_tips_raw: input.tips_raw ?? null,
            p_update_tips: updateTips,
            p_is_air_fryer: input.is_air_fryer ?? null,
            p_update_is_air_fryer: updateIsAirFryer,
            p_image_origin: input.image_origin ?? null,
            p_update_image_origin: input.image_origin !== undefined,
        } as UpdateRecipeWithTagsRpcArgs,
    );

    if (rpcError) {
        logger.error('RPC error while updating recipe', {
            recipeId,
            errorCode: rpcError.code,
            errorMessage: rpcError.message,
            errorDetails: rpcError.details,
        });

        // Handle specific error cases based on PostgreSQL error codes/messages
        // P0002 = no_data_found (recipe not found, access denied, or category not found)
        if (rpcError.code === 'P0002') {
            // Distinguish between recipe not found and category not found
            if (rpcError.message?.includes('Category')) {
                throw new ApplicationError(
                    'NOT_FOUND',
                    'The specified category does not exist'
                );
            }
            throw new ApplicationError(
                'NOT_FOUND',
                `Recipe with ID ${recipeId} not found`
            );
        }

        // P0001 = raise_exception (validation error from RPC)
        if (rpcError.code === 'P0001') {
            throw new ApplicationError(
                'VALIDATION_ERROR',
                rpcError.message || 'Validation error occurred'
            );
        }

        if (rpcError.code === 'P0009') {
            throw new ApplicationError('CONFLICT', rpcError.message || 'Recipe image origin is locked');
        }

        throw new ApplicationError('INTERNAL_ERROR', 'Failed to update recipe');
    }

    if (!updatedRecipeId) {
        logger.error('RPC returned null recipe ID', { recipeId });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to update recipe');
    }

    logger.info('Recipe updated successfully, fetching details', {
        recipeId: updatedRecipeId,
    });

    // Fetch the complete recipe details using the existing function
    const recipeDetail = await getRecipeById(client, updatedRecipeId, userId);

    // Best-effort: Enqueue normalized ingredients job if ingredients were updated (non-blocking)
    // This runs after successful recipe update and doesn't fail the request if it errors
    const ingredientsUpdated = input.ingredients_raw !== undefined;
    if (ingredientsUpdated) {
        await tryEnqueueNormalizedIngredientsJob(client, updatedRecipeId, userId);
    }

    logger.info('Recipe update completed', {
        recipeId: recipeDetail.id,
        recipeName: recipeDetail.name,
        tagsCount: recipeDetail.tags.length,
        ingredientsUpdated,
    });

    return recipeDetail;
}

/**
 * Parses raw text to extract recipe name, description, ingredients, and steps.
 * Expected format:
 * - Title: Line starting with `#` (required)
 * - Main sections: Lines starting with `##` (e.g., "## Opis", "## Składniki", "## Kroki")
 * - Subsections: Lines starting with `###` (headers within sections)
 * - Items: Lines starting with `-` (ingredients or steps)
 *
 * @param rawText - The raw text block containing the recipe
 * @returns Parsed recipe components
 * @throws ApplicationError with VALIDATION_ERROR if title is missing
 */
function parseRecipeText(rawText: string): {
    name: string;
    description: string | null;
    ingredientsRaw: string;
    stepsRaw: string;
} {
    logger.info('Parsing recipe text', { textLength: rawText.length });

    const lines = rawText.split('\n').map((line) => line.trim());

    let name = '';
    let description = '';
    let ingredientsRaw = '';
    let stepsRaw = '';
    let currentSection: 'none' | 'description' | 'ingredients' | 'steps' = 'none';

    for (const line of lines) {
        // Skip empty lines
        if (line.length === 0) {
            continue;
        }

        // Extract title (# Title)
        if (line.startsWith('# ')) {
            name = line.substring(2).trim();
            logger.debug('Found recipe title', { name });
            continue;
        }

        // Detect main sections (## Section Name)
        if (line.startsWith('## ')) {
            const sectionName = line.substring(3).trim().toLowerCase();

            // Detect "Opis" section (description)
            if (sectionName.includes('opis') || sectionName.includes('description')) {
                currentSection = 'description';
                logger.debug('Entering description section');
            }
            // Detect "Składniki" section (ingredients)
            else if (sectionName.includes('składnik') || sectionName.includes('ingredient')) {
                currentSection = 'ingredients';
                logger.debug('Entering ingredients section');
            }
            // Detect "Kroki" or "Przygotowanie" section (steps)
            else if (
                sectionName.includes('krok') ||
                sectionName.includes('przygotowanie') ||
                sectionName.includes('step') ||
                sectionName.includes('instruction')
            ) {
                currentSection = 'steps';
                logger.debug('Entering steps section');
            } else {
                // Unknown section, skip
                currentSection = 'none';
            }
            continue;
        }

        // Add content to the appropriate section
        if (currentSection === 'description') {
            // For description, collect all lines as plain text
            description += line + '\n';
        }
        // Transform ### to # for subsection headers (as per ingredients_raw/steps_raw format)
        else if (currentSection === 'ingredients' || currentSection === 'steps') {
            let transformedLine = line;

            // Convert ### subsection headers to # format expected by parse_text_to_jsonb
            if (line.startsWith('###')) {
                transformedLine = line.replace(/^###\s*/, '# ');
            }

            if (currentSection === 'ingredients') {
                ingredientsRaw += transformedLine + '\n';
            } else {
                stepsRaw += transformedLine + '\n';
            }
        }
    }

    // Validate that we have a title
    if (!name || name.length === 0) {
        logger.warn('Recipe import failed: missing title');
        throw new ApplicationError(
            'VALIDATION_ERROR',
            'Invalid recipe format. A title (#) is required.'
        );
    }

    // Trim the collected raw text
    description = description.trim();
    ingredientsRaw = ingredientsRaw.trim();
    stepsRaw = stepsRaw.trim();

    logger.info('Recipe text parsed successfully', {
        name,
        hasDescription: !!description,
        descriptionLength: description.length,
        ingredientsLength: ingredientsRaw.length,
        stepsLength: stepsRaw.length,
    });

    return {
        name,
        description: description.length > 0 ? description : null,
        ingredientsRaw,
        stepsRaw,
    };
}

/**
 * Creates a new recipe from a raw text block for the authenticated user.
 * Parses the text to extract the recipe name, ingredients, and steps,
 * then delegates to the createRecipe function.
 *
 * @param client - The authenticated Supabase client
 * @param userId - The ID of the authenticated user
 * @param rawText - The raw text block containing the recipe
 * @returns RecipeDetailDto with full details of the newly created recipe
 * @throws ApplicationError with VALIDATION_ERROR if text is empty or missing required fields
 * @throws ApplicationError with INTERNAL_ERROR for database errors
 */
export async function importRecipeFromText(
    client: TypedSupabaseClient,
    userId: string,
    rawText: string
): Promise<RecipeDetailDto> {
    logger.info('Importing recipe from text', {
        userId,
        textLength: rawText.length,
    });

    // Validate that raw text is not empty
    if (!rawText || rawText.trim().length === 0) {
        throw new ApplicationError(
            'VALIDATION_ERROR',
            'Raw text cannot be empty'
        );
    }

    // Parse the raw text to extract recipe components
    const { name, description, ingredientsRaw, stepsRaw } = parseRecipeText(rawText);

    // Prepare input for createRecipe
    const createRecipeInput: CreateRecipeInput = {
        name,
        description, // Use parsed description from text
        category_id: null,
        ingredients_raw: ingredientsRaw || '- (empty)', // Provide fallback if empty
        steps_raw: stepsRaw || '- (empty)', // Provide fallback if empty
        tags: [],
        visibility: 'PRIVATE', // Import always creates private recipes
        servings: null, // No servings information from import
        is_termorobot: false, // Import nie ustawia flagi termorobot
        prep_time_minutes: null, // No time information from import
        total_time_minutes: null, // No time information from import
        diet_type: null, // No classification from import
        cuisine: null, // No classification from import
        difficulty: null, // No classification from import
        tips_raw: null,
        is_grill: false,
        is_air_fryer: false,
    };

    logger.info('Creating recipe from parsed text', { name });

    // Delegate to the existing createRecipe function
    const recipeDetail = await createRecipe(client, userId, createRecipeInput);

    logger.info('Recipe imported successfully', {
        recipeId: recipeDetail.id,
        recipeName: recipeDetail.name,
    });

    return recipeDetail;
}

/**
 * Soft-deletes a recipe by setting its deleted_at timestamp.
 * Uses the recipes table directly with RLS ensuring user ownership.
 *
 * @param client - The authenticated Supabase client
 * @param recipeId - The ID of the recipe to delete
 * @param userId - The ID of the authenticated user (must be the owner)
 * @throws ApplicationError with NOT_FOUND if recipe doesn't exist, is already deleted, or user has no access
 * @throws ApplicationError with INTERNAL_ERROR for database errors
 */
export async function deleteRecipe(
    client: TypedSupabaseClient,
    recipeId: number,
    userId: string
): Promise<void> {
    logger.info('Soft-deleting recipe', {
        recipeId,
        userId,
    });

    const { data: wasDeleted, error } = await client.rpc(
        'soft_delete_recipe',
        { p_recipe_id: recipeId, p_user_id: userId }
    );

    if (error) {
        logger.error('Database error while deleting recipe', {
            recipeId,
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to delete recipe');
    }

    if (!wasDeleted) {
        logger.warn('Recipe not found for deletion', {
            recipeId,
            userId,
        });
        throw new ApplicationError(
            'NOT_FOUND',
            `Recipe with ID ${recipeId} not found`
        );
    }

    logger.info('Recipe soft-deleted successfully', {
        recipeId,
    });
}

/**
 * Input parameters for deleting a recipe image.
 */
export interface DeleteRecipeImageParams {
    recipeId: number;
    userId: string;
}

/**
 * Maps MIME type to file extension for image uploads.
 *
 * @param mimeType - The MIME type of the file
 * @returns File extension without dot (e.g., 'png', 'jpg', 'webp')
 */
function getFileExtensionFromMimeType(mimeType: string): string {
    const mimeToExtMap: Record<string, string> = {
        'image/png': 'png',
        'image/jpeg': 'jpg',
        'image/webp': 'webp',
    };

    return mimeToExtMap[mimeType] || 'jpg'; // Default to jpg if unknown
}

/**
 * Uploads or replaces a recipe image in Supabase Storage.
 *
 * Process:
 * 1. Verifies recipe exists and user is the owner (using authenticated client with RLS)
 * 2. Uploads the new image to Storage bucket 'recipe-images' under path: /{userId}/{recipeId}/cover_{timestamp}.{ext}
 * 3. Updates the recipes.image_path column in the database
 * 4. If database update fails, performs rollback by removing the newly uploaded file
 * 5. Best-effort deletion of the old image file (if it existed)
 *
 * @param client - The authenticated Supabase client (RLS enforces ownership)
 * @param input - Upload input containing recipeId, userId, and file
 * @returns UploadRecipeImageResponseDto with id, image_path, and optional image_url
 * @throws ApplicationError with NOT_FOUND if recipe doesn't exist or user doesn't own it
 * @throws ApplicationError with INTERNAL_ERROR for storage or database errors
 */
export async function uploadRecipeImage(
    client: TypedSupabaseClient,
    input: UploadRecipeImageInput
): Promise<UploadRecipeImageResponseDto> {
    const { recipeId, userId, file, origin, source } = input;

    logger.info('Starting recipe image upload', {
        recipeId,
        userId,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
    });

    // Step 1: Verify recipe exists, user owns it, and it's not deleted
    // Fetch current image_path to enable cleanup of old file
    const { data: recipe, error: fetchError } = await client
        .from('recipes')
        .select('id, image_path, image_origin, image_origin_locked')
        .eq('id', recipeId)
        .eq('user_id', userId)
        .is('deleted_at', null)
        .maybeSingle();

    if (fetchError) {
        logger.error('Database error while fetching recipe for image upload', {
            recipeId,
            userId,
            errorCode: fetchError.code,
            errorMessage: fetchError.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to verify recipe ownership');
    }

    if (!recipe) {
        logger.warn('Recipe not found or access denied for image upload', {
            recipeId,
            userId,
        });
        throw new ApplicationError(
            'NOT_FOUND',
            `Recipe with ID ${recipeId} not found`
        );
    }

    const oldImagePath = recipe.image_path;

    if (source === 'manual' && !origin) {
        throw new ApplicationError('VALIDATION_ERROR', 'Image origin is required');
    }

    const effectiveOrigin: RecipeImageOrigin =
        source === 'generator' ? 'full_visualization' : origin;
    const snapshotClient = createServiceRoleClient();
    const { error: snapshotError } = await snapshotClient.rpc('save_recipe_image_snapshot', {
        p_recipe_id: recipeId,
        p_user_id: userId,
    });
    if (snapshotError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to save image snapshot');
    }

    logger.info('Recipe verified, proceeding with upload', {
        recipeId,
        hasOldImage: !!oldImagePath,
        oldImagePath,
    });

    // Step 2: Generate storage path for the new image
    const timestamp = Date.now();
    const fileExtension = getFileExtensionFromMimeType(file.type);
    const storagePath = `${userId}/${recipeId}/cover_${timestamp}.${fileExtension}`;

    logger.info('Generated storage path', {
        storagePath,
        fileExtension,
    });

    // Step 3: Upload file to Supabase Storage
    const fileBuffer = await file.arrayBuffer();
    const { data: uploadData, error: uploadError } = await client.storage
        .from('recipe-images')
        .upload(storagePath, fileBuffer, {
            contentType: file.type,
            upsert: false, // Never overwrite - use unique timestamp in filename
        });

    if (uploadError) {
        logger.error('Storage upload error', {
            recipeId,
            storagePath,
            errorCode: uploadError.message,
        });
        throw new ApplicationError(
            'INTERNAL_ERROR',
            'Failed to upload image to storage'
        );
    }

    logger.info('File uploaded to storage successfully', {
        storagePath: uploadData.path,
    });

    // Step 4: Update recipes.image_path in database
    const { data: updatedRecipe, error: updateError } = await snapshotClient
        .from('recipes')
        .update({
            image_path: storagePath,
            image_origin: effectiveOrigin,
            image_origin_locked: source === 'generator',
        })
        .eq('id', recipeId)
        .eq('user_id', userId)
        .is('deleted_at', null)
        .select('id')
        .maybeSingle();

    if (updateError || !updatedRecipe) {
        logger.error('Database update error after upload, performing rollback', {
            recipeId,
            storagePath,
            errorCode: updateError?.code,
            errorMessage: updateError?.message,
        });

        // Rollback: Remove the newly uploaded file
        const { error: rollbackError } = await client.storage
            .from('recipe-images')
            .remove([storagePath]);

        if (rollbackError) {
            logger.error('Rollback failed - orphaned file in storage', {
                storagePath,
                rollbackError: rollbackError.message,
            });
        } else {
            logger.info('Rollback successful - removed uploaded file', {
                storagePath,
            });
        }

        throw new ApplicationError(
            'INTERNAL_ERROR',
            'Failed to update recipe with new image path'
        );
    }

    logger.info('Database updated with new image path', {
        recipeId,
        newImagePath: storagePath,
    });

    // The old file is retained until the snapshot expires or is restored.
    // Step 5: Generate public URL for the image (optional)
    // Note: This assumes bucket is configured as public.
    // For private buckets, use createSignedUrl() instead.
    const { data: publicUrlData } = client.storage
        .from('recipe-images')
        .getPublicUrl(storagePath);

    const imageUrl = publicUrlData?.publicUrl || undefined;

    logger.info('Recipe image upload completed successfully', {
        recipeId,
        imagePath: storagePath,
        hasPublicUrl: !!imageUrl,
    });

    return {
        id: recipeId,
        image_path: storagePath,
        image_origin: effectiveOrigin,
        image_origin_locked: source === 'generator',
        image_url: imageUrl,
    };
}

/**
 * Deletes a recipe image by setting image_path to NULL in the database.
 * Also performs best-effort deletion of the image file from Supabase Storage.
 *
 * Process:
 * 1. Fetches the current image_path for the recipe (verifies ownership and existence)
 * 2. If image_path is already NULL, returns success (idempotent operation)
 * 3. Updates the recipes.image_path column to NULL in the database
 * 4. Best-effort: Attempts to delete the image file from Storage (non-blocking)
 *
 * @param client - The authenticated Supabase client (RLS enforces ownership)
 * @param params - Delete parameters containing recipeId and userId
 * @throws ApplicationError with NOT_FOUND if recipe doesn't exist, is soft-deleted, or user doesn't own it
 * @throws ApplicationError with INTERNAL_ERROR for database errors
 */
export async function deleteRecipeImage(
    client: TypedSupabaseClient,
    params: DeleteRecipeImageParams
): Promise<void> {
    const { recipeId, userId } = params;

    logger.info('Starting recipe image deletion', {
        recipeId,
        userId,
    });

    // Step 1: Fetch current image_path to verify recipe exists and get path for cleanup
    const { data: recipe, error: fetchError } = await client
        .from('recipes')
        .select('id, image_path, image_origin, image_origin_locked')
        .eq('id', recipeId)
        .eq('user_id', userId)
        .is('deleted_at', null)
        .maybeSingle();

    if (fetchError) {
        logger.error('Database error while fetching recipe for image deletion', {
            recipeId,
            userId,
            errorCode: fetchError.code,
            errorMessage: fetchError.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to verify recipe ownership');
    }

    if (!recipe) {
        logger.warn('Recipe not found or access denied for image deletion', {
            recipeId,
            userId,
        });
        throw new ApplicationError(
            'NOT_FOUND',
            `Recipe with ID ${recipeId} not found`
        );
    }

    const oldImagePath = recipe.image_path;

    const snapshotClient = createServiceRoleClient();
    const { error: snapshotError } = await snapshotClient.rpc('save_recipe_image_snapshot', {
        p_recipe_id: recipeId,
        p_user_id: userId,
    });
    if (snapshotError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to save image snapshot');
    }

    // Step 2: If image_path is already NULL, operation is idempotent - return success
    if (!oldImagePath) {
        logger.info('Recipe image_path already NULL, operation is idempotent', {
            recipeId,
        });
        return;
    }

    logger.info('Current image path found, proceeding with deletion', {
        recipeId,
        oldImagePath,
    });

    // Step 3: Update recipes.image_path to NULL in database
    const { data: updatedRecipe, error: updateError } = await snapshotClient
        .from('recipes')
        .update({
            image_path: null,
            image_origin: null,
            image_origin_locked: false,
        })
        .eq('id', recipeId)
        .eq('user_id', userId)
        .is('deleted_at', null)
        .select('id')
        .maybeSingle();

    if (updateError || !updatedRecipe) {
        logger.error('Database error while updating recipe to remove image', {
            recipeId,
            errorCode: updateError?.code,
            errorMessage: updateError?.message,
        });
        throw new ApplicationError(
            'INTERNAL_ERROR',
            'Failed to remove image from recipe'
        );
    }

    logger.info('Database updated - image_path set to NULL', {
        recipeId,
    });

    // Step 4: Best-effort deletion of image file from Storage
    // This is non-critical and should not block the response
    logger.info('Attempting best-effort deletion of image file from Storage', {
        oldImagePath,
    });

    const { error: deleteStorageError } = await client.storage
        .from('recipe-images')
        .remove([oldImagePath]);

    if (deleteStorageError) {
        logger.warn('Failed to delete image file from Storage (non-critical)', {
            oldImagePath,
            errorMessage: deleteStorageError.message,
        });
    } else {
        logger.info('Image file deleted from Storage successfully', {
            oldImagePath,
        });
    }

    logger.info('Recipe image deletion completed successfully', {
        recipeId,
    });
}

export async function restoreRecipeImage(
    client: TypedSupabaseClient,
    params: DeleteRecipeImageParams,
): Promise<RestoreRecipeImageResponseDto> {
    const serviceClient = createServiceRoleClient();
    const { data, error } = await serviceClient.rpc('restore_recipe_image', {
        p_recipe_id: params.recipeId,
        p_user_id: params.userId,
    });
    if (error) {
        if (error.code === 'P0002') {
            throw new ApplicationError('NOT_FOUND', 'Recipe not found');
        }
        if (error.code === 'P0009') {
            throw new ApplicationError('CONFLICT', 'No restorable image snapshot');
        }
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to restore recipe image');
    }
    const restored = data as unknown as {
        id: number;
        image_path: string | null;
        image_origin: RecipeImageOrigin | null;
        image_origin_locked: boolean;
    };
    return restored;
}

/**
 * Atomically sets the target list of collections for a recipe.
 * This is an idempotent operation that computes the diff from current state.
 *
 * Process:
 * 1. Verify recipe exists, is not soft-deleted, and user has access (owner)
 * 2. Validate all target collections exist and belong to the user
 * 3. Read current state of recipe_collections
 * 4. Compute diff (added/removed)
 * 5. Execute atomic update (DELETE removed, INSERT added)
 * 6. Return final state with diff information
 *
 * @param client - The authenticated Supabase client
 * @param input - SetRecipeCollectionsInput with recipeId, collectionIds, requesterUserId
 * @returns SetRecipeCollectionsResult with final state and diff
 * @throws ApplicationError on validation or access control failures
 */
export async function setRecipeCollections(
    client: TypedSupabaseClient,
    input: SetRecipeCollectionsInput
): Promise<SetRecipeCollectionsResult> {
    const { recipeId, collectionIds, requesterUserId } = input;

    logger.info('Starting set recipe collections operation', {
        recipeId,
        requesterUserId,
        targetCollectionCount: collectionIds.length,
    });

    // Step 1: Verify recipe exists, is not deleted, and user has access (owner or public)
    const { data: recipe, error: recipeError } = await client
        .from('recipes')
        .select('id, user_id, visibility')
        .eq('id', recipeId)
        .is('deleted_at', null)
        .maybeSingle();

    if (recipeError) {
        logger.error('Database error while fetching recipe', {
            recipeId,
            errorCode: recipeError.code,
            errorMessage: recipeError.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to verify recipe access');
    }

    if (!recipe) {
        logger.warn('Recipe not found or is soft-deleted', {
            recipeId,
            requesterUserId,
        });
        throw new ApplicationError(
            'NOT_FOUND',
            `Recipe with ID ${recipeId} not found`
        );
    }

    const isOwner = recipe.user_id === requesterUserId;
    const isPublic = recipe.visibility === 'PUBLIC';

    if (!isOwner && !isPublic) {
        logger.warn('User cannot access recipe for collection assignment', {
            recipeId,
            ownerId: recipe.user_id,
            requesterId: requesterUserId,
            visibility: recipe.visibility,
        });
        throw new ApplicationError('FORBIDDEN', 'Recipe is not accessible');
    }

    logger.info('Recipe access verified', { recipeId });

    // Step 2: Validate all target collections exist and belong to user (if any provided)
    if (collectionIds.length > 0) {
        const { data: collections, error: collectionsError } = await client
            .from('collections')
            .select('id')
            .eq('user_id', requesterUserId)
            .in('id', collectionIds);

        if (collectionsError) {
            logger.error('Database error while fetching collections', {
                errorCode: collectionsError.code,
                errorMessage: collectionsError.message,
            });
            throw new ApplicationError(
                'INTERNAL_ERROR',
                'Failed to validate collections'
            );
        }

        const foundCollectionIds = new Set(collections.map((c) => c.id));
        const missingIds = collectionIds.filter((id) => !foundCollectionIds.has(id));

        if (missingIds.length > 0) {
            logger.warn('Some collection IDs not found or not owned by user', {
                recipeId,
                requesterUserId,
                missingIds,
            });
            throw new ApplicationError(
                'NOT_FOUND',
                `Collection(s) not found: ${missingIds.join(', ')}`
            );
        }

        logger.info('All target collections validated', {
            collectionCount: collectionIds.length,
        });
    }

    // Step 3: Read current state of recipe_collections for this recipe (user's collections only)
    const { data: currentRelations, error: currentError } = await client
        .from('recipe_collections')
        .select('collection_id, collections!inner(user_id)')
        .eq('recipe_id', recipeId)
        .eq('collections.user_id', requesterUserId);

    if (currentError) {
        logger.error('Database error while fetching current recipe_collections', {
            recipeId,
            errorCode: currentError.code,
            errorMessage: currentError.message,
        });
        throw new ApplicationError(
            'INTERNAL_ERROR',
            'Failed to read current collections state'
        );
    }

    const currentCollectionIds = currentRelations.map((r) => r.collection_id);

    logger.info('Current collections state read', {
        recipeId,
        currentCount: currentCollectionIds.length,
        currentIds: currentCollectionIds,
    });

    // Step 4: Compute diff
    const currentSet = new Set(currentCollectionIds);
    const targetSet = new Set(collectionIds);

    const toAdd = collectionIds.filter((id) => !currentSet.has(id));
    const toRemove = currentCollectionIds.filter((id) => !targetSet.has(id));

    logger.info('Computed diff for recipe collections', {
        recipeId,
        toAddCount: toAdd.length,
        toRemoveCount: toRemove.length,
        toAdd,
        toRemove,
    });

    // Step 5: Execute atomic update - DELETE removed, INSERT added
    // Use transaction-like approach: do deletes first, then inserts
    // If both are no-ops, this is idempotent

    if (toRemove.length > 0) {
        const { error: deleteError } = await client
            .from('recipe_collections')
            .delete()
            .eq('recipe_id', recipeId)
            .in('collection_id', toRemove);

        if (deleteError) {
            logger.error('Database error while removing collections from recipe', {
                recipeId,
                toRemove,
                errorCode: deleteError.code,
                errorMessage: deleteError.message,
            });
            throw new ApplicationError(
                'INTERNAL_ERROR',
                'Failed to remove collections from recipe'
            );
        }

        logger.info('Removed collections from recipe', {
            recipeId,
            removedCount: toRemove.length,
        });
    }

    if (toAdd.length > 0) {
        const rowsToInsert = toAdd.map((collectionId) => ({
            recipe_id: recipeId,
            collection_id: collectionId,
        }));

        const { error: insertError } = await client
            .from('recipe_collections')
            .insert(rowsToInsert);

        if (insertError) {
            logger.error('Database error while adding collections to recipe', {
                recipeId,
                toAdd,
                errorCode: insertError.code,
                errorMessage: insertError.message,
            });
            throw new ApplicationError(
                'INTERNAL_ERROR',
                'Failed to add collections to recipe'
            );
        }

        logger.info('Added collections to recipe', {
            recipeId,
            addedCount: toAdd.length,
        });
    }

    // Step 6: Return final state with diff
    const finalCollectionIds = [...collectionIds].sort((a, b) => a - b);

    const result: SetRecipeCollectionsResult = {
        recipe_id: recipeId,
        collection_ids: finalCollectionIds,
        added_ids: toAdd.sort((a, b) => a - b),
        removed_ids: toRemove.sort((a, b) => a - b),
    };

    logger.info('Set recipe collections completed successfully', {
        recipeId,
        finalCount: finalCollectionIds.length,
        addedCount: toAdd.length,
        removedCount: toRemove.length,
    });

    return result;
}

// #region --- Normalized Ingredients ---

/**
 * Supported unit types for normalized ingredients (MVP controlled list).
 */
export type NormalizedIngredientUnit =
    | 'g'
    | 'ml'
    | 'szt.'
    | 'ząbek'
    | 'łyżeczka'
    | 'łyżka'
    | 'szczypta'
    | 'pęczek';

/**
 * DTO for a single normalized ingredient item.
 */
export interface NormalizedIngredientDto {
    amount: number | null;
    unit: NormalizedIngredientUnit | null;
    name: string;
}

/**
 * Response DTO for GET /recipes/{id}/normalized-ingredients endpoint.
 */
export interface GetRecipeNormalizedIngredientsResult {
    recipe_id: number;
    status: NormalizedIngredientsStatus;
    updated_at: string | null;
    items: NormalizedIngredientDto[];
}

/**
 * Fetches normalized ingredients for a recipe.
 *
 * Business rules:
 * - Only recipe owner can access normalized ingredients (enforced by RLS)
 * - Respects soft-delete (deleted_at IS NULL)
 * - Returns empty items array when status is PENDING or FAILED
 * - Returns items from recipe_normalized_ingredients table when status is READY
 *
 * @param client - Authenticated Supabase client (with user JWT)
 * @param recipeId - Recipe ID to fetch normalized ingredients for
 * @param userId - Authenticated user ID (for logging and validation)
 * @returns GetRecipeNormalizedIngredientsResult with status and items
 * @throws ApplicationError NOT_FOUND if recipe doesn't exist, is deleted, or user doesn't own it
 * @throws ApplicationError INTERNAL_ERROR on database errors or data inconsistency
 */
export async function getRecipeNormalizedIngredients(
    client: TypedSupabaseClient,
    recipeId: number,
    userId: string
): Promise<GetRecipeNormalizedIngredientsResult> {
    logger.info('Fetching normalized ingredients for recipe', {
        recipeId,
        userId,
    });

    // Step 1: Fetch status and updated_at from recipes table (respects RLS + soft-delete)
    const { data: recipeData, error: recipeError } = await client
        .from('recipes')
        .select('id, normalized_ingredients_status, normalized_ingredients_updated_at')
        .eq('id', recipeId)
        .is('deleted_at', null)
        .maybeSingle();

    // Handle database errors
    if (recipeError) {
        logger.error('Database error while fetching recipe normalization status', {
            recipeId,
            userId,
            errorCode: recipeError.code,
            errorMessage: recipeError.message,
        });
        throw new ApplicationError(
            'INTERNAL_ERROR',
            'Failed to fetch recipe normalization status'
        );
    }

    // Recipe not found or user doesn't have access (RLS blocks it)
    if (!recipeData) {
        logger.warn('Recipe not found or access denied for normalized ingredients', {
            recipeId,
            userId,
        });
        throw new ApplicationError(
            'NOT_FOUND',
            `Recipe with ID ${recipeId} not found`
        );
    }

    const status = recipeData.normalized_ingredients_status as NormalizedIngredientsStatus;
    const updatedAt = recipeData.normalized_ingredients_updated_at;

    logger.info('Recipe normalization status fetched', {
        recipeId,
        status,
        hasUpdatedAt: !!updatedAt,
    });

    // Step 2: If status is not READY, return empty items
    if (status !== 'READY') {
        logger.info('Normalized ingredients not ready, returning empty items', {
            recipeId,
            status,
        });

        return {
            recipe_id: recipeId,
            status,
            updated_at: updatedAt,
            items: [],
        };
    }

    // Step 3: Status is READY - fetch items from recipe_normalized_ingredients table
    const { data: normalizedData, error: normalizedError } = await client
        .from('recipe_normalized_ingredients')
        .select('items, updated_at')
        .eq('recipe_id', recipeId)
        .maybeSingle();

    // Handle database errors
    if (normalizedError) {
        logger.error('Database error while fetching normalized ingredients items', {
            recipeId,
            userId,
            errorCode: normalizedError.code,
            errorMessage: normalizedError.message,
        });
        throw new ApplicationError(
            'INTERNAL_ERROR',
            'Failed to fetch normalized ingredients'
        );
    }

    // Data inconsistency: status is READY but no data in normalized table
    if (!normalizedData) {
        logger.error('Data inconsistency: status is READY but no normalized ingredients found', {
            recipeId,
            userId,
            status,
        });
        throw new ApplicationError(
            'INTERNAL_ERROR',
            'Normalized ingredients data inconsistency'
        );
    }

    // Step 4: Parse and validate items from JSONB
    let items: NormalizedIngredientDto[];

    try {
        const parsedItems = normalizedData.items as unknown;

        // Validate that items is an array
        if (!Array.isArray(parsedItems)) {
            logger.error('Invalid normalized ingredients format: not an array', {
                recipeId,
                itemsType: typeof parsedItems,
            });
            throw new ApplicationError(
                'INTERNAL_ERROR',
                'Invalid normalized ingredients format'
            );
        }

        // Type-cast and validate structure (basic validation)
        items = parsedItems.map((item: unknown, index: number) => {
            if (typeof item !== 'object' || item === null) {
                logger.error('Invalid normalized ingredient item: not an object', {
                    recipeId,
                    itemIndex: index,
                });
                throw new ApplicationError(
                    'INTERNAL_ERROR',
                    'Invalid normalized ingredient item format'
                );
            }

            const typedItem = item as Record<string, unknown>;

            // Validate required fields
            if (typeof typedItem.name !== 'string') {
                logger.error('Invalid normalized ingredient: missing or invalid name', {
                    recipeId,
                    itemIndex: index,
                });
                throw new ApplicationError(
                    'INTERNAL_ERROR',
                    'Invalid normalized ingredient: name must be a string'
                );
            }

            return {
                amount: typedItem.amount === null ? null : Number(typedItem.amount),
                unit: (typedItem.unit as NormalizedIngredientUnit | null) ?? null,
                name: typedItem.name,
            };
        });

        logger.info('Normalized ingredients fetched successfully', {
            recipeId,
            itemsCount: items.length,
            status,
        });

    } catch (error) {
        // Catch any parsing errors
        if (error instanceof ApplicationError) {
            throw error; // Re-throw ApplicationErrors
        }

        logger.error('Failed to parse normalized ingredients', {
            recipeId,
            userId,
            error: error instanceof Error ? error.message : 'Unknown error',
        });

        throw new ApplicationError(
            'INTERNAL_ERROR',
            'Failed to parse normalized ingredients'
        );
    }

    // Step 5: Return result with items
    return {
        recipe_id: recipeId,
        status,
        updated_at: updatedAt,
        items,
    };
}

/**
 * Best-effort enqueue of normalized ingredients job after recipe write operations.
 *
 * This is a non-blocking helper function called after successful recipe create/update.
 * It attempts to enqueue a normalization job but logs errors instead of throwing them,
 * ensuring that recipe write operations succeed even if job enqueuing fails.
 *
 * Use case: Called after createRecipe() and updateRecipe() to trigger async normalization.
 *
 * @param client - Caller client, kept for signature compatibility (not used for this RPC)
 * @param recipeId - Recipe ID to enqueue normalization for
 * @param userId - Verified user ID passed to the RPC as p_user_id
 * @param serviceRoleClient - Optional service-role client (tests); defaults to createServiceRoleClient()
 */
async function tryEnqueueNormalizedIngredientsJob(
    client: TypedSupabaseClient,
    recipeId: number,
    userId: string,
    serviceRoleClient?: TypedSupabaseClient
): Promise<void> {
    void client;
    try {
        logger.info('Attempting to enqueue normalized ingredients job', {
            recipeId,
            userId,
        });

        const rpcClient = serviceRoleClient ?? createServiceRoleClient();
        const { data, error } = await rpcClient.rpc(
            'enqueue_normalized_ingredients_refresh',
            {
                p_recipe_id: recipeId,
                p_user_id: userId,
            }
        );

        if (error) {
            // Log as warning (not error) since this is best-effort
            logger.warn('Failed to enqueue normalized ingredients job (non-blocking)', {
                recipeId,
                userId,
                errorCode: error.code,
                errorMessage: error.message,
            });
            return;
        }

        if (!data) {
            logger.warn('Enqueue RPC returned null data', { recipeId, userId });
            return;
        }

        const enqueuePayload = data as Record<string, Json> | null;
        logger.info('Successfully enqueued normalized ingredients job', {
            recipeId,
            userId,
            status: typeof enqueuePayload?.status === 'string'
                ? enqueuePayload.status
                : undefined,
        });
    } catch (err) {
        // Catch any unexpected errors and log as warning
        logger.warn('Unexpected error while enqueuing normalized ingredients job', {
            recipeId,
            userId,
            error: err instanceof Error ? err.message : String(err),
        });
    }
}

/**
 * Enqueues a normalization refresh job for a recipe's ingredients.
 *
 * This function atomically resets the recipe's normalization status to PENDING
 * and creates/updates a job in the queue for worker processing.
 *
 * Business rules:
 * - Only recipe owner can enqueue refresh (enforced by RPC + RLS)
 * - Respects soft-delete (cannot refresh deleted recipes)
 * - Idempotent: multiple calls for same recipe don't create duplicate jobs
 * - Deduplication enforced via unique index on recipe_id in jobs table
 *
 * @param client - Caller client, kept for signature compatibility (not used for this RPC)
 * @param recipeId - Recipe ID to refresh normalized ingredients for
 * @param userId - Verified user ID passed to the RPC as p_user_id
 * @param serviceRoleClient - Optional service-role client (tests); defaults to createServiceRoleClient()
 * @returns Object with recipe_id and status ('PENDING')
 * @throws ApplicationError NOT_FOUND if recipe doesn't exist, is deleted, or user doesn't own it
 * @throws ApplicationError INTERNAL_ERROR on database errors
 */
export async function enqueueRecipeNormalizedIngredientsRefresh(
    client: TypedSupabaseClient,
    recipeId: number,
    userId: string,
    serviceRoleClient?: TypedSupabaseClient
): Promise<{ recipe_id: number; status: NormalizedIngredientsStatus }> {
    void client;
    logger.info('Enqueuing normalized ingredients refresh', {
        recipeId,
        userId,
    });

    const rpcClient = serviceRoleClient ?? createServiceRoleClient();
    const { data, error } = await rpcClient.rpc(
        'enqueue_normalized_ingredients_refresh',
        {
            p_recipe_id: recipeId,
            p_user_id: userId,
        }
    );

    // Handle RPC errors
    if (error) {
        logger.error('RPC error while enqueuing normalized ingredients refresh', {
            recipeId,
            userId,
            errorCode: error.code,
            errorMessage: error.message,
            errorDetails: error.details,
        });

        // 28000 = Unauthorized (p_user_id was null)
        if (error.code === '28000' || error.message?.includes('Unauthorized')) {
            throw new ApplicationError(
                'UNAUTHORIZED',
                'Authentication required'
            );
        }

        // NOTFD = Recipe not found or access denied
        if (error.code === 'NOTFD' || error.message?.includes('not found') || error.message?.includes('access denied')) {
            logger.warn('Recipe not found or access denied for refresh', {
                recipeId,
                userId,
            });
            throw new ApplicationError(
                'NOT_FOUND',
                `Recipe with ID ${recipeId} not found`
            );
        }

        // P0001 = raise_exception (other validation errors from RPC)
        if (error.code === 'P0001') {
            throw new ApplicationError(
                'VALIDATION_ERROR',
                error.message || 'Validation error occurred'
            );
        }

        // Generic error fallback
        throw new ApplicationError(
            'INTERNAL_ERROR',
            'Failed to enqueue normalized ingredients refresh'
        );
    }

    // Validate RPC response
    if (!data || typeof data !== 'object') {
        logger.error('RPC returned invalid data format', {
            recipeId,
            userId,
            data,
        });
        throw new ApplicationError(
            'INTERNAL_ERROR',
            'Invalid response from refresh operation'
        );
    }

    // Extract and validate response fields
    const result = data as { recipe_id?: number; status?: string };

    if (typeof result.recipe_id !== 'number' || result.recipe_id !== recipeId) {
        logger.error('RPC returned mismatched recipe_id', {
            recipeId,
            userId,
            returnedId: result.recipe_id,
        });
        throw new ApplicationError(
            'INTERNAL_ERROR',
            'Data inconsistency in refresh operation'
        );
    }

    if (result.status !== 'PENDING') {
        logger.error('RPC returned unexpected status', {
            recipeId,
            userId,
            status: result.status,
        });
        throw new ApplicationError(
            'INTERNAL_ERROR',
            'Unexpected status in refresh operation'
        );
    }

    logger.info('Normalized ingredients refresh enqueued successfully', {
        recipeId,
        userId,
        status: result.status,
    });

    return {
        recipe_id: result.recipe_id,
        status: result.status as NormalizedIngredientsStatus,
    };
}

// #endregion
