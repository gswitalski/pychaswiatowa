/**
 * Explore Service
 * Contains business logic for explore API endpoints with optional authentication.
 */

import { createServiceRoleClient, TypedSupabaseClient } from '../_shared/supabase-client.ts';
import { ApplicationError } from '../_shared/errors.ts';
import { logger } from '../_shared/logger.ts';
import { getCollectionIdsForRecipe } from '../recipes/recipes.service.ts';
import { getRecipeFlagsMap } from '../_shared/recipe-flags.ts';
import { buildRatingFields, getMyRatingsMap } from '../_shared/recipe-ratings.ts';
import { getMyRecipeNote } from '../_shared/recipe-notes.ts';
import {
    resolveRecipeVariantDetail,
    type RecipeVariantSummaryDto,
    type RecipeVariantResolutionDto,
} from '../_shared/recipe-variant-detail.ts';

/**
 * DTO for a category (minimal subset).
 */
export interface CategoryDto {
    id: number;
    name: string;
}

/**
 * DTO for a tag.
 */
export interface TagDto {
    id: number;
    name: string;
}

/**
 * Represents a single content item within a recipe's ingredients or steps.
 */
export type RecipeContentItem =
    | { type: 'header'; content: string }
    | { type: 'item'; content: string };

/**
 * Represents the structured content for a recipe's ingredients or steps.
 */
export type RecipeContent = RecipeContentItem[];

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
export type RecipeImageOrigin =
    | 'photography'
    | 'significant_modification'
    | 'full_visualization';

/**
 * DTO for detailed view of a single recipe (from /explore endpoint).
 * This matches RecipeDetailDto from shared/contracts/types.ts.
 */
export interface RecipeDetailDto {
    id: number;
    user_id: string;
    category_id: number | null;
    category_name: string | null;
    name: string;
    description: string | null;
    image_path: string | null;
    image_origin: RecipeImageOrigin | null;
    visibility: 'PUBLIC' | 'SHARED' | 'PRIVATE';
    ingredients: RecipeContent;
    steps: RecipeContent;
    tips: RecipeContent;
    tags: TagDto[];
    servings: number | null;
    prep_time_minutes: number | null;
    total_time_minutes: number | null;
    is_termorobot: boolean;
    diet_type: RecipeDietType | null;
    cuisine: RecipeCuisine | null;
    difficulty: RecipeDifficulty | null;
    is_grill: boolean;
    is_air_fryer: boolean;
    created_at: string;
    updated_at: string;
    /** True if recipe is in authenticated user's plan (false for anonymous users) */
    in_my_plan: boolean;
    /** Array of collection IDs (owned by authenticated user) that contain this recipe. Empty array for anonymous users. */
    collection_ids: number[];
    is_favorite?: boolean;
    is_want_to_try?: boolean;
    average_rating: number | null;
    ratings_count: number | null;
    my_rating?: number | null;
    my_note?: string | null;
    author: { id: string; username: string };
    variant_name: string | null;
    active_variant_count: number;
    variants?: RecipeVariantSummaryDto[];
    variant_resolution?: RecipeVariantResolutionDto | null;
}

/**
 * Raw database record from recipe_details view.
 */
interface RecipeDetailFullRow {
    id: number;
    user_id: string;
    name: string;
    description: string | null;
    image_path: string | null;
    image_origin: RecipeImageOrigin | null;
    visibility: string;
    category_id: number | null;
    category_name: string | null;
    ingredients: RecipeContent;
    steps: RecipeContent;
    tips: RecipeContent;
    tags: Array<{ id: number; name: string }> | null;
    servings: number | null;
    is_termorobot: boolean | null;
    diet_type: string | null;
    cuisine: string | null;
    difficulty: string | null;
    is_grill: boolean | null;
    is_air_fryer: boolean | null;
    prep_time_minutes: number | null;
    total_time_minutes: number | null;
    created_at: string;
    updated_at: string;
    deleted_at: string | null;
    average_rating: number | null;
    ratings_count: number | null;
    variant_name: string | null;
    active_variant_count: number;
}

/**
 * Columns to select from recipe_details view for single recipe.
 * CRITICAL: Always includes deleted_at for filtering.
 */
const RECIPE_DETAIL_SELECT_COLUMNS =
    'id, user_id, name, description, image_path, image_origin, visibility, category_id, category_name, variant_name, active_variant_count, ' +
    'ingredients, steps, tips, tags, servings, prep_time_minutes, total_time_minutes, is_termorobot, diet_type, cuisine, difficulty, is_grill, is_air_fryer, created_at, updated_at, deleted_at, ratings_count, average_rating';

/**
 * Checks which recipes from the given list are in the authenticated user's plan.
 * Returns a Set of recipe IDs that are in the plan.
 * If user is anonymous (null), returns empty Set.
 * If query fails, logs error and returns empty Set (non-blocking, defensive approach).
 *
 * @param client - Supabase client (service role for anonymous, authenticated otherwise)
 * @param recipeIds - Array of recipe IDs to check
 * @param userId - User ID or null for anonymous
 * @returns Set of recipe IDs that are in user's plan
 */
async function getRecipeIdsInPlan(
    client: TypedSupabaseClient,
    recipeIds: number[],
    userId: string | null
): Promise<Set<number>> {
    // Anonymous users have no plan
    if (userId === null || recipeIds.length === 0) {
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
 * Fetches the author's public profile data.
 * Falls back to the user ID when the profile cannot be read.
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
 * Retrieves a single recipe by ID with optional authentication.
 *
 * Access rules:
 * - If visibility='PUBLIC': accessible to everyone (anonymous or authenticated)
 * - If visibility!='PUBLIC': accessible only if requester is the author
 * - Always returns 404 (not 403) to avoid leaking resource existence
 *
 * Security:
 * - Uses service role client to bypass RLS
 * - Enforces application-level access control
 * - Always filters deleted_at IS NULL
 *
 * @param params - Object containing recipeId and optional requesterUserId
 * @returns Recipe detail DTO
 * @throws ApplicationError with NOT_FOUND code if recipe not found or not accessible
 * @throws ApplicationError with INTERNAL_ERROR code for database errors
 */
export async function getExploreRecipeById(params: {
    recipeId: number;
    requesterUserId: string | null;
    rawVariantId?: string;
    isAdmin?: boolean;
}): Promise<RecipeDetailDto> {
    const { recipeId, requesterUserId } = params;

    logger.info('Fetching explore recipe by ID', {
        recipeId,
        requesterUserId: requesterUserId ?? 'anonymous',
    });

    // Create service role client (bypasses RLS)
    const client = createServiceRoleClient();
    const variantResolution = await resolveRecipeVariantDetail({
        client,
        recipeId,
        requesterUserId,
        rawVariantId: params.rawVariantId,
        isAdmin: params.isAdmin,
        endpoint: 'explore',
    });
    const targetId = variantResolution.selectedId;

    // Fetch recipe from recipe_details view
    // CRITICAL: Filter deleted_at IS NULL
    const { data: recipeData, error: recipeError } = await client
        .from('recipe_details')
        .select(RECIPE_DETAIL_SELECT_COLUMNS)
        .eq('id', targetId)
        .is('deleted_at', null)
        .single();

    // Handle database errors
    if (recipeError) {
        // PGRST116 means no rows returned (not found or soft-deleted)
        if (recipeError.code === 'PGRST116') {
            logger.info('Recipe not found or soft-deleted', { recipeId });
            throw new ApplicationError(
                'NOT_FOUND',
                'Recipe not found'
            );
        }

        logger.error('Database error while fetching recipe', {
            errorCode: recipeError.code,
            errorMessage: recipeError.message,
            recipeId,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe details');
    }

    if (!recipeData) {
        logger.info('Recipe not found', { recipeId });
        throw new ApplicationError('NOT_FOUND', 'Recipe not found');
    }

    const recipe = recipeData as unknown as RecipeDetailFullRow;

    logger.info('Recipe fetched from database', {
        recipeId: recipe.id,
        visibility: recipe.visibility,
        authorId: recipe.user_id,
    });

    // APPLICATION-LEVEL ACCESS CONTROL
    // Rule 1: If PUBLIC, allow everyone
    if (recipe.visibility === 'PUBLIC') {
        logger.info('Recipe is PUBLIC - access granted', { recipeId });
        
        // Check if recipe is in user's plan
        const [recipeIdsInPlan, flagsMap, ratingsMap, myNote, author] = await Promise.all([
            getRecipeIdsInPlan(client, [targetId], requesterUserId),
            getRecipeFlagsMap(client, [targetId], requesterUserId),
            getMyRatingsMap(client, [targetId], requesterUserId),
            getMyRecipeNote(client, targetId, requesterUserId),
            fetchAuthorProfile(client, recipe.user_id),
        ]);
        const inMyPlan = recipeIdsInPlan.has(targetId);
        
        // Get collection IDs for authenticated users
        const collectionIds = requesterUserId 
            ? await getCollectionIdsForRecipe(client, targetId, requesterUserId)
            : [];
        
        return mapToDto(
            recipe,
            inMyPlan,
            collectionIds,
            author,
            flagsMap.get(targetId),
            ratingsMap.get(targetId),
            requesterUserId !== null,
            myNote,
            variantResolution
        );
    }

    // Rule 2: If not PUBLIC, require authentication and author match
    if (requesterUserId === null) {
        logger.info('Recipe is not PUBLIC and request is anonymous - access denied', {
            recipeId,
            visibility: recipe.visibility,
        });
        // Return 404 (not 403) to avoid leaking resource existence
        throw new ApplicationError('NOT_FOUND', 'Recipe not found');
    }

    if (requesterUserId !== recipe.user_id) {
        logger.info('Recipe is not PUBLIC and requester is not the author - access denied', {
            recipeId,
            visibility: recipe.visibility,
            authorId: recipe.user_id,
            requesterId: requesterUserId,
        });
        // Return 404 (not 403) to avoid leaking resource existence
        throw new ApplicationError('NOT_FOUND', 'Recipe not found');
    }

    // Rule 3: Requester is the author - access granted
    logger.info('Recipe is not PUBLIC but requester is the author - access granted', {
        recipeId,
        visibility: recipe.visibility,
        authorId: recipe.user_id,
    });

    // Check if recipe is in user's plan
    const [recipeIdsInPlan, flagsMap, ratingsMap, myNote, author] = await Promise.all([
        getRecipeIdsInPlan(client, [targetId], requesterUserId),
        getRecipeFlagsMap(client, [targetId], requesterUserId),
        getMyRatingsMap(client, [targetId], requesterUserId),
        getMyRecipeNote(client, targetId, requesterUserId),
        fetchAuthorProfile(client, recipe.user_id),
    ]);
    const inMyPlan = recipeIdsInPlan.has(targetId);

    // Get collection IDs for authenticated users
    const collectionIds = requesterUserId 
        ? await getCollectionIdsForRecipe(client, targetId, requesterUserId)
        : [];

    return mapToDto(
        recipe,
        inMyPlan,
        collectionIds,
        author,
        flagsMap.get(targetId),
        ratingsMap.get(targetId),
        true,
        myNote,
        variantResolution
    );
}

/**
 * Maps raw database record to RecipeDetailDto.
 * Excludes deleted_at from response.
 *
 * @param recipe - Raw database record
 * @param inMyPlan - Whether recipe is in authenticated user's plan
 * @param collectionIds - Array of collection IDs that contain this recipe (empty for anonymous)
 * @returns RecipeDetailDto
 */
export function mapToDto(
    recipe: RecipeDetailFullRow,
    inMyPlan: boolean,
    collectionIds: number[],
    author: { id: string; username: string },
    flags?: { is_favorite: boolean; is_want_to_try: boolean },
    myRating?: number,
    isAuthenticated = false,
    myNote?: string | null,
    variantResolution?: {
        enabled: boolean;
        summaries: RecipeVariantSummaryDto[];
        resolution: RecipeVariantResolutionDto | null;
    }
): RecipeDetailDto {
    return {
        id: recipe.id,
        user_id: recipe.user_id,
        category_id: recipe.category_id,
        category_name: recipe.category_name,
        name: recipe.name,
        description: recipe.description,
        image_path: recipe.image_path,
        image_origin: recipe.image_path?.trim()
            ? recipe.image_origin ?? null
            : null,
        visibility: recipe.visibility as 'PUBLIC' | 'SHARED' | 'PRIVATE',
        ingredients: recipe.ingredients,
        steps: recipe.steps,
        tips: recipe.tips ?? [],
        tags: recipe.tags
            ? recipe.tags.map((tag) => ({ id: tag.id, name: tag.name }))
            : [],
        servings: recipe.servings ?? null,
        prep_time_minutes: recipe.prep_time_minutes ?? null,
        total_time_minutes: recipe.total_time_minutes ?? null,
        is_termorobot: Boolean(recipe.is_termorobot),
        diet_type: (recipe.diet_type as RecipeDietType) ?? null,
        cuisine: (recipe.cuisine as RecipeCuisine) ?? null,
        difficulty: (recipe.difficulty as RecipeDifficulty) ?? null,
        is_grill: Boolean(recipe.is_grill),
        is_air_fryer: Boolean(recipe.is_air_fryer),
        created_at: recipe.created_at,
        updated_at: recipe.updated_at,
        in_my_plan: inMyPlan,
        collection_ids: collectionIds,
        ...(flags && {
            is_favorite: flags.is_favorite,
            is_want_to_try: flags.is_want_to_try,
        }),
        ...buildRatingFields(recipe, myRating, isAuthenticated),
        ...(myNote !== undefined && { my_note: myNote }),
        author,
        variant_name: recipe.variant_name ?? null,
        active_variant_count: Number(recipe.active_variant_count ?? 1),
        ...(variantResolution?.enabled && {
            variants: variantResolution.summaries,
            variant_resolution: variantResolution.resolution,
        }),
    };
}
