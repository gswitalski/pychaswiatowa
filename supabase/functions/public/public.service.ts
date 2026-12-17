/**
 * Public Service
 * Contains business logic for public (anonymous) API endpoints.
 */

import { TypedSupabaseClient } from '../_shared/supabase-client.ts';
import { ApplicationError } from '../_shared/errors.ts';
import { logger } from '../_shared/logger.ts';
import {
    GetPublicRecipesQuery,
    GetPublicRecipesFeedQuery,
    GetTryRandomRecipesQuery,
} from './public.types.ts';
import type { CookbookIdParam } from './public.types.ts';
import {
    decodeCursor,
    buildFiltersHash,
    createNextCursor,
    validateCursorConsistency,
} from '../_shared/cursor.ts';
import { getCollectionIdsForRecipe } from '../recipes/recipes.service.ts';
import { getRecipeFlagsMap } from '../_shared/recipe-flags.ts';
import {
    getRecipeVariantSearchText,
    groupRecipeListCandidates,
    type GroupedRecipeListItem,
} from '../_shared/recipe-list-grouping.ts';
import { buildRatingFields, getMyRatingsMap } from '../_shared/recipe-ratings.ts';
import { getMyRecipeNote } from '../_shared/recipe-notes.ts';
import { selectTryRandomRecipes, type TryRandomCandidate } from './try-random.ts';

export interface PromotedCookbookRow {
    id: number;
    title: string;
    subtitle: string;
    title_color: string;
    cover_image_path: string | null;
    cover_image_origin?: RecipeImageOrigin | null;
    created_at: string;
    is_published: boolean;
    is_promoted: boolean;
}

export interface PublicPromotedCookbookDto {
    id: number;
    title: string;
    subtitle: string;
    title_color: string;
    cover_image_path: string;
    cover_image_origin: RecipeImageOrigin | null;
}

const PROMOTED_COOKBOOK_SELECT =
    'id, title, subtitle, title_color, cover_image_path, cover_image_origin, created_at, is_published, is_promoted';
const PROMOTED_COOKBOOK_LIMIT = 8;

export function selectPromotedCookbooks(
    rows: PromotedCookbookRow[],
    random = Math.random,
): { data: PublicPromotedCookbookDto[]; isRandomized: boolean } {
    const qualified = rows
        .filter((row) => row.is_published && row.is_promoted)
        .flatMap((row) => {
            const coverImagePath = row.cover_image_path?.trim();
            return coverImagePath ? [{
                ...row,
                cover_image_path: coverImagePath,
                cover_image_origin: coverImagePath
                    ? row.cover_image_origin ?? null
                    : null,
            }] : [];
        });

    if (qualified.length <= PROMOTED_COOKBOOK_LIMIT) {
        return {
            data: [...qualified]
                .sort((left, right) =>
                    new Date(right.created_at).getTime() - new Date(left.created_at).getTime()
                    || right.id - left.id
                )
                .map(toPublicPromotedCookbookDto),
            isRandomized: false,
        };
    }

    const shuffled = [...qualified];
    for (let index = shuffled.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(random() * (index + 1));
        [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
    }

    return {
        data: shuffled.slice(0, PROMOTED_COOKBOOK_LIMIT).map(toPublicPromotedCookbookDto),
        isRandomized: true,
    };
}

function toPublicPromotedCookbookDto(row: PromotedCookbookRow): PublicPromotedCookbookDto {
    return {
        id: row.id,
        title: row.title,
        subtitle: row.subtitle,
        title_color: row.title_color,
        cover_image_path: row.cover_image_path as string,
        cover_image_origin: row.cover_image_origin ?? null,
    };
}

export async function getPromotedCookbooks(
    client: TypedSupabaseClient,
): Promise<{ data: PublicPromotedCookbookDto[]; isRandomized: boolean }> {
    const { data, error } = await client
        .from('cookbooks')
        .select(PROMOTED_COOKBOOK_SELECT)
        .eq('is_published', true)
        .eq('is_promoted', true);

    if (error) {
        logger.error('Database error while fetching promoted cookbooks', {
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch promoted cookbooks');
    }

    const result = selectPromotedCookbooks((data ?? []) as unknown as PromotedCookbookRow[]);
    logger.info('Promoted cookbooks fetched successfully', {
        fetchedCount: data?.length ?? 0,
        returnedCount: result.data.length,
    });
    return result;
}

export interface PublishedCookbookRow {
    id: number;
    title: string;
    subtitle: string;
    title_color: string;
    cover_image_path: string | null;
    cover_image_origin?: RecipeImageOrigin | null;
    created_at: string;
    is_published: boolean;
    is_promoted: boolean;
}

export interface PublicCookbookCardDto {
    id: number;
    title: string;
    subtitle: string;
    title_color: string;
    cover_image_path: string | null;
    cover_image_origin: RecipeImageOrigin | null;
}

const PUBLISHED_COOKBOOK_SELECT =
    'id, title, subtitle, title_color, cover_image_path, cover_image_origin, created_at, is_published, is_promoted';

export function selectPublishedCookbooks(
    rows: PublishedCookbookRow[],
): PublicCookbookCardDto[] {
    return rows
        .filter((row) => row.is_published)
        .map((row) => {
            const coverImagePath = row.cover_image_path?.trim() ?? '';
            return {
                id: row.id,
                title: row.title,
                subtitle: row.subtitle,
                title_color: row.title_color,
                cover_image_path: coverImagePath.length > 0 ? coverImagePath : null,
                cover_image_origin: coverImagePath.length > 0
                    ? row.cover_image_origin ?? null
                    : null,
                createdAt: new Date(row.created_at).getTime(),
                isPromoted: row.is_promoted,
            };
        })
        .sort((left, right) => {
            if (left.isPromoted !== right.isPromoted) {
                return left.isPromoted ? -1 : 1;
            }
            return right.createdAt - left.createdAt || right.id - left.id;
        })
        .map(({ id, title, subtitle, title_color, cover_image_path, cover_image_origin }) => ({
            id,
            title,
            subtitle,
            title_color,
            cover_image_path,
            cover_image_origin,
        }));
}

export async function getPublishedCookbooks(
    client: TypedSupabaseClient,
): Promise<{ data: PublicCookbookCardDto[] }> {
    const { data, error } = await client
        .from('cookbooks')
        .select(PUBLISHED_COOKBOOK_SELECT)
        .eq('is_published', true);

    if (error) {
        logger.error('Database error while fetching published cookbooks', {
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch published cookbooks');
    }

    const result = selectPublishedCookbooks((data ?? []) as unknown as PublishedCookbookRow[]);
    logger.info('Published cookbooks fetched successfully', {
        fetchedCount: data?.length ?? 0,
        returnedCount: result.length,
    });
    return { data: result };
}

export interface PublicCookbookRow {
    id: number;
    title: string;
    subtitle: string;
    description: string;
    title_color: string;
    cover_image_path: string | null;
    cover_image_origin?: RecipeImageOrigin | null;
    is_published: boolean;
    is_promoted: boolean;
}

export interface PublicCookbookRecipeRow {
    id: number;
    user_id: string;
    name: string;
    image_path: string | null;
    image_origin?: RecipeImageOrigin | null;
    category_id: number | null;
    category_name: string | null;
    recipe_family_id: string | null;
    variant_name: string | null;
    text_origin?: 'human' | 'ai' | null;
    diet_warning?: boolean;
    active_variant_count: number | null;
    is_termorobot: boolean;
    is_grill: boolean;
    is_air_fryer: boolean;
}

export interface PublicCookbookRelationRow {
    position: number;
    recipe_id: number;
}

export interface PublicCookbookRecipeDto {
    id: number;
    name: string;
    image_path: string | null;
    image_origin: RecipeImageOrigin | null;
    category: { id: number; name: string } | null;
    author: { id: string; username: string };
    variant_name: string | null;
    text_origin: 'human' | 'ai' | null;
    diet_warning: boolean;
    active_variant_count: number;
    is_termorobot: boolean;
    is_grill: boolean;
    is_air_fryer: boolean;
    is_owner: boolean;
    in_my_collections: boolean;
    is_favorite: boolean;
}

export interface PublicCookbookDetailDto {
    id: number;
    title: string;
    subtitle: string;
    description: string;
    title_color: string;
    cover_image_path: string;
    cover_image_origin: RecipeImageOrigin | null;
    recipes: PublicCookbookRecipeDto[];
}

export function qualifyPublicCookbook(
    row: PublicCookbookRow | null,
): PublicCookbookRow | null {
    if (!row || !row.is_published) {
        return null;
    }

    const coverImagePath = row.cover_image_path?.trim() ?? "";
    return {
        ...row,
        cover_image_path: coverImagePath,
        cover_image_origin: coverImagePath ? row.cover_image_origin ?? null : null,
    };
}

export function mapPublicCookbookRecipes(params: {
    relations: PublicCookbookRelationRow[];
    recipes: PublicCookbookRecipeRow[];
    authors: Map<string, { id: string; username: string }>;
    collectionRecipeIds: Set<number>;
    favoriteRecipeIds: Set<number>;
    userId: string | null;
}): PublicCookbookRecipeDto[] {
    const recipesById = new Map(params.recipes.map((recipe) => [recipe.id, recipe]));

    return [...params.relations]
        .sort((left, right) => left.position - right.position || left.recipe_id - right.recipe_id)
        .flatMap((relation) => {
            const recipe = recipesById.get(relation.recipe_id);
            const author = recipe ? params.authors.get(recipe.user_id) : undefined;
            if (!recipe || !author) {
                return [];
            }

            const activeVariantCount = Math.max(
                1,
                Number(recipe.active_variant_count ?? 1),
            );
            return [{
                id: recipe.id,
                name: recipe.name,
                image_path: recipe.image_path,
                image_origin: recipe.image_path?.trim()
                    ? recipe.image_origin ?? null
                    : null,
                category: recipe.category_id !== null && recipe.category_name !== null
                    ? { id: recipe.category_id, name: recipe.category_name }
                    : null,
                author,
                variant_name: activeVariantCount > 1 ? recipe.variant_name?.trim() ?? null : null,
                text_origin: recipe.text_origin ?? null,
                diet_warning: Boolean(recipe.diet_warning),
                active_variant_count: activeVariantCount,
                is_termorobot: Boolean(recipe.is_termorobot),
                is_grill: Boolean(recipe.is_grill),
                is_air_fryer: Boolean(recipe.is_air_fryer),
                is_owner: params.userId !== null && recipe.user_id === params.userId,
                in_my_collections: params.userId !== null
                    && recipe.user_id !== params.userId
                    && params.collectionRecipeIds.has(recipe.id),
                is_favorite: params.userId !== null && params.favoriteRecipeIds.has(recipe.id),
            }];
        });
}

const PUBLIC_COOKBOOK_SELECT =
    'id, title, subtitle, description, title_color, cover_image_path, cover_image_origin, is_published, is_promoted';
const PUBLIC_COOKBOOK_RECIPE_SELECT =
    'id, user_id, name, image_path, image_origin, category_id, category_name, recipe_family_id, variant_name, active_variant_count, is_termorobot, is_grill, is_air_fryer, text_origin, diet_warning';

export async function getPublicCookbookById(
    client: TypedSupabaseClient,
    params: CookbookIdParam,
    userId: string | null = null,
): Promise<PublicCookbookDetailDto> {
    const { data: cookbookData, error: cookbookError } = await client
        .from('cookbooks')
        .select(PUBLIC_COOKBOOK_SELECT)
        .eq('id', params.id)
        .eq('is_published', true)
        .single();

    const cookbookPostgrestError = cookbookError as {
        code: string;
        message: string;
    } | null;
    if (cookbookPostgrestError?.code === 'PGRST116' || !cookbookData) {
        throw new ApplicationError('NOT_FOUND', 'Cookbook not found or not publicly accessible');
    }
    if (cookbookPostgrestError) {
        logger.error('Database error while fetching public cookbook', {
            errorCode: cookbookPostgrestError.code,
            errorMessage: cookbookPostgrestError.message,
            cookbookId: params.id,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch cookbook');
    }

    const cookbook = qualifyPublicCookbook(cookbookData as unknown as PublicCookbookRow);
    if (!cookbook) {
        throw new ApplicationError('NOT_FOUND', 'Cookbook not found or not publicly accessible');
    }

    const { data: relationData, error: relationError } = await client
        .from('cookbook_recipes')
        .select('position, recipe_id')
        .eq('cookbook_id', params.id)
        .order('position', { ascending: true })
        .order('recipe_id', { ascending: true });
    if (relationError) {
        logger.error('Database error while fetching public cookbook contents', {
            errorCode: relationError.code,
            errorMessage: relationError.message,
            cookbookId: params.id,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch cookbook recipes');
    }

    const relations = (relationData ?? []) as unknown as PublicCookbookRelationRow[];
    const recipeIds = relations.map((relation) => relation.recipe_id);
    let recipeRows: PublicCookbookRecipeRow[] = [];
    if (recipeIds.length > 0) {
        const { data, error } = await client
            .from('recipe_details')
            .select(PUBLIC_COOKBOOK_RECIPE_SELECT)
            .in('id', recipeIds)
            .eq('visibility', 'PUBLIC')
            .is('deleted_at', null);
        if (error) {
            logger.error('Database error while fetching public cookbook recipes', {
                errorCode: error.code,
                errorMessage: error.message,
                cookbookId: params.id,
            });
            throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch cookbook recipes');
        }
        recipeRows = (data ?? []) as unknown as PublicCookbookRecipeRow[];
    }

    const userIds = [...new Set(recipeRows.map((recipe) => recipe.user_id))];
    const authors = new Map<string, { id: string; username: string }>();
    if (userIds.length > 0) {
        const { data, error } = await client
            .from('profiles')
            .select('id, username')
            .in('id', userIds);
        if (error) {
            throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch cookbook recipe authors');
        }
        for (const profile of (data ?? []) as Array<{ id: string; username: string }>) {
            authors.set(profile.id, profile);
        }
    }

    const recipeIdSet = new Set(recipeRows.map((recipe) => recipe.id));
    const [collectionResults, flagsMap] = userId === null
        ? [[], new Map<number, { is_favorite: boolean; is_want_to_try: boolean }>()] as const
        : await Promise.all([
            Promise.all([...recipeIdSet].map((recipeId) =>
                getCollectionIdsForRecipe(client, recipeId, userId).then((ids) => ({
                    recipeId,
                    ids,
                }))
            )),
            getRecipeFlagsMap(client, [...recipeIdSet], userId),
        ]);
    const collectionRecipeIds = new Set(
        collectionResults.filter((result) => result.ids.length > 0).map((result) => result.recipeId),
    );
    const favoriteRecipeIds = new Set(
        [...flagsMap.entries()]
            .filter(([, flags]) => flags.is_favorite)
            .map(([recipeId]) => recipeId),
    );

    const recipes = mapPublicCookbookRecipes({
        relations,
        recipes: recipeRows,
        authors,
        collectionRecipeIds,
        favoriteRecipeIds,
        userId,
    });
    return {
        id: cookbook.id,
        title: cookbook.title,
        subtitle: cookbook.subtitle,
        description: cookbook.description,
        title_color: cookbook.title_color,
        cover_image_path: cookbook.cover_image_path as string,
        cover_image_origin: cookbook.cover_image_origin ?? null,
        recipes,
    };
}

/**
 * Returns recipe IDs matching the requested personal flags.
 * Personal filters are ignored for anonymous requests.
 */
async function getRecipeIdsMatchingPublicFlags(
    client: TypedSupabaseClient,
    query: { favorite?: boolean; wantToTry?: boolean },
    userId: string | null
): Promise<Set<number> | null> {
    const filterFavorite = userId !== null && query.favorite === true;
    const filterWantToTry = userId !== null && query.wantToTry === true;

    if (!filterFavorite && !filterWantToTry) {
        return null;
    }

    const { data, error } = await client
        .from('user_recipe_flags')
        .select('recipe_id, is_favorite, is_want_to_try')
        .eq('user_id', userId as string);

    if (error) {
        logger.error('Database error while fetching public recipe flags', {
            errorCode: error.code,
            errorMessage: error.message,
            userId,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe flags');
    }

    const matchingRecipeIds = (data ?? [])
        .filter((row) =>
            (!filterFavorite || row.is_favorite === true) &&
            (!filterWantToTry || row.is_want_to_try === true)
        )
        .map((row) => row.recipe_id);

    return new Set(matchingRecipeIds);
}

/**
 * DTO for a category (minimal subset).
 */
export interface CategoryDto {
    id: number;
    name: string;
}

/**
 * DTO for a user profile (minimal subset).
 */
export interface ProfileDto {
    id: string;
    username: string;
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
 * Recipe visibility enum.
 */
export type RecipeVisibility = 'PRIVATE' | 'SHARED' | 'PUBLIC';

/**
 * Recipe diet type enum (public API).
 */
export type RecipeDietType = 'MEAT' | 'VEGETARIAN' | 'VEGAN';

/**
 * Recipe cuisine enum (public API).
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
 * Recipe difficulty enum (public API).
 */
export type RecipeDifficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type RecipeImageOrigin =
    | 'photography'
    | 'significant_modification'
    | 'full_visualization';

/**
 * Match source for search relevance.
 * Indicates which field provided the best match.
 */
export type SearchMatchSource = 'name' | 'ingredients' | 'tags' | 'tips';

/**
 * Search metadata for relevance scoring.
 * Included in recipe list items when search query is provided.
 */
export interface RecipeSearchMeta {
    /** Relevance score (higher = better match) */
    relevance_score: number;
    /** Field that provided the best match */
    match: SearchMatchSource;
}

/**
 * DTO for a public recipe list item.
 */
export interface PublicRecipeListItemDto {
    id: number;
    name: string;
    description: string | null;
    image_path: string | null;
    image_origin: RecipeImageOrigin | null;
    visibility: RecipeVisibility;
    is_owner: boolean;
    category: CategoryDto | null;
    tags: string[];
    author: ProfileDto;
    created_at: string;
    /** True if recipe is in authenticated user's collections (always false for anonymous) */
    in_my_collections: boolean;
    /** True if recipe is in authenticated user's plan (always false for anonymous) */
    in_my_plan: boolean;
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
    /** Search relevance metadata. Present when q parameter is provided and valid, null otherwise. */
    search: RecipeSearchMeta | null;
    variant_name?: string | null;
    text_origin?: 'human' | 'ai' | null;
    diet_warning?: boolean;
    active_variant_count?: number;
    matching_variant_count?: number;
    matching_variant_names?: string[];
    matching_variant_overflow?: number;
}

/**
 * DTO for detailed view of a single public recipe.
 */
export interface PublicRecipeDetailDto {
    id: number;
    name: string;
    description: string | null;
    image_path: string | null;
    image_origin: RecipeImageOrigin | null;
    text_origin: 'human' | 'ai' | null;
    diet_warning: boolean;
    visibility: 'PUBLIC';
    category: CategoryDto | null;
    ingredients: RecipeContent;
    steps: RecipeContent;
    tips: RecipeContent;
    tags: string[];
    author: ProfileDto;
    created_at: string;
    /** True if authenticated user owns the recipe (always false for anonymous) */
    is_owner: boolean;
    /** True if recipe is in authenticated user's plan (always false for anonymous) */
    in_my_plan: boolean;
    /** Array of collection IDs (owned by authenticated user) that contain this recipe. Empty array for anonymous users. */
    collection_ids: number[];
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
    is_want_to_try?: boolean;
    average_rating: number | null;
    ratings_count: number;
    my_rating?: number | null;
    my_note?: string | null;
}

/**
 * Pagination details for the response.
 */
export interface PaginationDetails {
    currentPage: number;
    totalPages: number;
    totalItems: number;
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
export interface CursorPaginatedResponse<T> {
    data: T[];
    pageInfo: CursorPageInfo;
}

/**
 * Raw database record from recipe_details view.
 */
interface RecipeDetailsRow {
    id: number;
    user_id: string;
    name: string;
    description: string | null;
    image_path: string | null;
    image_origin: RecipeImageOrigin | null;
    text_origin: 'human' | 'ai' | null;
    diet_warning: boolean;
    visibility: string;
    category_id: number | null;
    category_name: string | null;
    tags: Array<{ id: number; name: string }> | null;
    ingredients: RecipeContent | null;
    tips: RecipeContent | null;
    created_at: string;
    servings: number | null;
    is_termorobot: boolean;
    prep_time_minutes: number | null;
    total_time_minutes: number | null;
    diet_type: string | null;
    cuisine: string | null;
    difficulty: string | null;
    is_grill: boolean;
    is_air_fryer: boolean;
    recipe_family_id: string | null;
    variant_name: string | null;
    is_default: boolean;
    sort_order: number;
    active_variant_count: number | null;
    average_rating: number | null;
    ratings_count: number | null;
}

/**
 * Raw database record from recipe_details view for single recipe (includes JSONB fields).
 */
interface RecipeDetailFullRow {
    id: number;
    user_id: string;
    name: string;
    description: string | null;
    image_path: string | null;
    image_origin: RecipeImageOrigin | null;
    text_origin: 'human' | 'ai' | null;
    diet_warning: boolean;
    visibility: string;
    category_id: number | null;
    category_name: string | null;
    ingredients: RecipeContent;
    steps: RecipeContent;
    tips: RecipeContent;
    tags: Array<{ id: number; name: string }> | null;
    created_at: string;
    deleted_at: string | null;
    servings: number | null;
    is_termorobot: boolean;
    prep_time_minutes: number | null;
    total_time_minutes: number | null;
    diet_type: string | null;
    cuisine: string | null;
    difficulty: string | null;
    is_grill: boolean;
    is_air_fryer: boolean;
    average_rating: number | null;
    ratings_count: number | null;
}

/**
 * Raw database record from profiles table.
 */
interface ProfileRow {
    id: string;
    username: string;
}

/** Columns to select from recipe_details view. */
const RECIPE_SELECT_COLUMNS = 'id, user_id, name, description, image_path, image_origin, visibility, category_id, category_name, tags, created_at, servings, is_termorobot, prep_time_minutes, total_time_minutes, diet_type, cuisine, difficulty, is_grill, is_air_fryer, recipe_family_id, variant_name, is_default, sort_order, active_variant_count, ingredients, tips, text_origin, diet_warning';

/** Columns to select from recipe_details view for single recipe (includes JSONB and user_id). */
const RECIPE_DETAIL_SELECT_COLUMNS = 'id, user_id, name, description, image_path, image_origin, visibility, category_id, category_name, ingredients, steps, tips, tags, created_at, deleted_at, servings, is_termorobot, prep_time_minutes, total_time_minutes, diet_type, cuisine, difficulty, is_grill, is_air_fryer, ratings_count, average_rating, text_origin, diet_warning';

/** Columns to select from profiles table. */
const PROFILE_SELECT_COLUMNS = 'id, username';

/** Relevance weights for different match sources */
const RELEVANCE_WEIGHTS = {
    name: 3,
    ingredients: 2,
    tags: 1,
    tips: 0.5,
} as const;

/** Maximum number of search tokens allowed (DoS protection) */
const MAX_SEARCH_TOKENS = 10;

/**
 * Tokenizes a search query into individual words.
 * Normalizes to lowercase and removes empty tokens.
 * Limits number of tokens for DoS protection.
 *
 * @param query - The search query string
 * @returns Array of normalized tokens
 */
function tokenizeSearchQuery(query: string): string[] {
    const tokens = query
        .toLowerCase()
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length > 0);

    // Limit tokens to prevent DoS
    return tokens.slice(0, MAX_SEARCH_TOKENS);
}

/**
 * Checks if text contains all search tokens (AND semantics).
 *
 * @param text - The text to search in (normalized to lowercase)
 * @param tokens - Array of search tokens
 * @returns True if all tokens are found in the text
 */
function textContainsAllTokens(text: string, tokens: string[]): boolean {
    const lowerText = text.toLowerCase();
    return tokens.every((token) => lowerText.includes(token));
}

/**
 * Checks if any tag matches all search tokens.
 * Supports exact match or prefix match for each token.
 *
 * @param tags - Array of tag names
 * @param tokens - Array of search tokens
 * @returns True if at least one tag matches (exact or prefix) all tokens
 */
function tagsMatchTokens(tags: string[], tokens: string[]): boolean {
    if (tags.length === 0 || tokens.length === 0) {
        return false;
    }

    const lowerTags = tags.map((t) => t.toLowerCase());

    // Check if all tokens match at least one tag (exact or prefix)
    return tokens.every((token) =>
        lowerTags.some((tag) => tag === token || tag.startsWith(token))
    );
}

/**
 * Extracts text content from recipe ingredients JSONB.
 *
 * @param ingredients - Recipe ingredients in JSONB format
 * @returns Concatenated text of all ingredient items
 */
function extractIngredientsText(ingredients: RecipeContent | null): string {
    if (!ingredients || !Array.isArray(ingredients)) {
        return '';
    }

    return ingredients
        .filter((item) => item.type === 'item')
        .map((item) => item.content)
        .join(' ');
}

/**
 * Extracts text content from recipe tips JSONB.
 *
 * @param tips - Recipe tips in JSONB format
 * @returns Concatenated text of all tip items
 */
function extractTipsText(tips: RecipeContent | null): string {
    if (!tips || !Array.isArray(tips)) {
        return '';
    }

    return tips
        .filter((item) => item.type === 'item')
        .map((item) => item.content)
        .join(' ');
}

/**
 * Result of relevance calculation for a recipe.
 */
interface RelevanceResult {
    /** Total relevance score */
    score: number;
    /** Primary match source (highest weight) */
    match: SearchMatchSource;
    /** Whether the recipe matches all search tokens (AND semantics) */
    matches: boolean;
}

/**
 * Calculates relevance score for a recipe based on search tokens.
 * Implements AND semantics: recipe must match ALL tokens in at least one field.
 *
 * Weights:
 * - name: 3
 * - ingredients: 2
 * - tags: 1
 * - tips: 0.5
 *
 * @param recipe - The recipe to score
 * @param tokens - Search tokens (normalized)
 * @returns Relevance result with score, match source, and match status
 */
function calculateRelevance(
    recipe: RecipeDetailsRow,
    tokens: string[]
): RelevanceResult {
    if (tokens.length === 0) {
        return { score: 0, match: 'name', matches: true };
    }

    let totalScore = 0;
    let bestMatch: SearchMatchSource = 'name';
    let bestWeight = 0;
    let hasAnyMatch = false;

    // Check name match (weight: 3)
    const nameMatches = textContainsAllTokens(
        getRecipeVariantSearchText(recipe),
        tokens
    );
    if (nameMatches) {
        totalScore += RELEVANCE_WEIGHTS.name;
        hasAnyMatch = true;
        if (RELEVANCE_WEIGHTS.name > bestWeight) {
            bestWeight = RELEVANCE_WEIGHTS.name;
            bestMatch = 'name';
        }
    }

    // Check ingredients match (weight: 2)
    const ingredientsText = extractIngredientsText(recipe.ingredients);
    const ingredientsMatch = textContainsAllTokens(ingredientsText, tokens);
    if (ingredientsMatch) {
        totalScore += RELEVANCE_WEIGHTS.ingredients;
        hasAnyMatch = true;
        if (RELEVANCE_WEIGHTS.ingredients > bestWeight) {
            bestWeight = RELEVANCE_WEIGHTS.ingredients;
            bestMatch = 'ingredients';
        }
    }

    // Check tags match (weight: 1)
    const tagNames = recipe.tags ? recipe.tags.map((t) => t.name) : [];
    const tagsMatch = tagsMatchTokens(tagNames, tokens);
    if (tagsMatch) {
        totalScore += RELEVANCE_WEIGHTS.tags;
        hasAnyMatch = true;
        if (RELEVANCE_WEIGHTS.tags > bestWeight) {
            bestWeight = RELEVANCE_WEIGHTS.tags;
            bestMatch = 'tags';
        }
    }

    // Check tips match (weight: 0.5)
    const tipsText = extractTipsText(recipe.tips);
    const tipsMatch = textContainsAllTokens(tipsText, tokens);
    if (tipsMatch) {
        totalScore += RELEVANCE_WEIGHTS.tips;
        hasAnyMatch = true;
        if (RELEVANCE_WEIGHTS.tips > bestWeight) {
            bestWeight = RELEVANCE_WEIGHTS.tips;
            bestMatch = 'tips';
        }
    }

    return {
        score: totalScore,
        match: bestMatch,
        matches: hasAnyMatch,
    };
}

/**
 * Compares two recipes for sorting by relevance (descending), then by created_at (descending), then by id (descending).
 *
 * @param a - First recipe with relevance data
 * @param b - Second recipe with relevance data
 * @returns Comparison result for sort
 */
function compareByRelevance(
    a: { relevance: RelevanceResult; recipe: RecipeDetailsRow },
    b: { relevance: RelevanceResult; recipe: RecipeDetailsRow }
): number {
    // Primary: relevance score descending
    if (b.relevance.score !== a.relevance.score) {
        return b.relevance.score - a.relevance.score;
    }

    // Secondary: created_at descending
    const aDate = new Date(a.recipe.created_at).getTime();
    const bDate = new Date(b.recipe.created_at).getTime();
    if (bDate !== aDate) {
        return bDate - aDate;
    }

    // Tertiary: id descending (stable tie-breaker)
    return b.recipe.id - a.recipe.id;
}

/**
 * Checks which recipes from the given list are in the authenticated user's plan.
 * Returns a Set of recipe IDs that are in the plan.
 * If userId is null (anonymous), returns an empty Set.
 * If query fails, logs error and returns empty Set (non-blocking, defensive approach).
 *
 * @param client - Service role Supabase client
 * @param recipeIds - Array of recipe IDs to check
 * @param userId - Authenticated user ID (or null for anonymous)
 * @returns Set of recipe IDs that are in user's plan
 */
async function getRecipeIdsInPlan(
    client: TypedSupabaseClient,
    recipeIds: number[],
    userId: string | null
): Promise<Set<number>> {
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
 * Selects a fresh, non-paginated set for the home page "Try" section.
 * Personal exclusion reads are deliberately fail-closed.
 */
export async function getTryRandomRecipes(
    client: TypedSupabaseClient,
    query: GetTryRandomRecipesQuery,
    userId: string | null = null,
): Promise<{ data: PublicRecipeListItemDto[] }> {
    const { data: groupingAllowed, error: groupingError } = await client.rpc('recipe_variants_allowed', {
        p_is_admin: false,
    });
    if (groupingError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to resolve recipe grouping feature');
    }

    let dbQuery = client
        .from('recipe_details')
        .select(RECIPE_SELECT_COLUMNS)
        .is('deleted_at', null);

    if (userId === null) {
        dbQuery = dbQuery.eq('visibility', 'PUBLIC');
    } else {
        dbQuery = dbQuery.or(`visibility.eq.PUBLIC,user_id.eq.${userId}`);
    }

    const { data, error } = await dbQuery.limit(1000);
    if (error) {
        logger.error('Database error while fetching try-random candidates', {
            errorCode: error.code,
            errorMessage: error.message,
            userId: userId ?? 'anonymous',
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch try-random recipes');
    }

    const candidates = (data ?? []) as unknown as TryRandomCandidate[];
    const excludedRecipeIds = new Set<number>();
    if (userId !== null) {
        const [flagsResult, collectionsResult] = await Promise.all([
            client
                .from('user_recipe_flags')
                .select('recipe_id, is_favorite')
                .eq('user_id', userId)
                .eq('is_favorite', true),
            client
                .from('recipe_collections')
                .select('recipe_id, collections!inner(user_id)')
                .eq('collections.user_id', userId),
        ]);

        if (flagsResult.error || collectionsResult.error) {
            logger.error('Database error while fetching try-random exclusions', {
                userId,
                flagsError: flagsResult.error?.code,
                collectionsError: collectionsResult.error?.code,
            });
            throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch try-random exclusions');
        }

        for (const row of flagsResult.data ?? []) {
            excludedRecipeIds.add(row.recipe_id);
        }
        for (const row of collectionsResult.data ?? []) {
            excludedRecipeIds.add((row as { recipe_id: number }).recipe_id);
        }
    }

    const selection = selectTryRandomRecipes(candidates, {
        limit: query.limit,
        excludeIds: query.excludeIds,
        excludedRecipeIds,
    });
    if (selection.rows.length === 0) {
        return { data: [] };
    }

    const groupingMetadata = groupingAllowed
        ? new Map(selection.groups.map((group) => [group.representative.id, group]))
        : new Map();
    const result = await buildRecipeListResponse(
        client,
        selection.rows as unknown as RecipeDetailsRow[],
        new Map(),
        false,
        userId,
        { currentPage: 1, totalPages: 1, totalItems: selection.rows.length },
        groupingMetadata,
    );

    return {
        data: result.data.map(({ is_favorite: _isFavorite, ...recipe }) => ({
            ...recipe,
            in_my_collections: false,
        })),
    };
}

/**
 * Retrieves public recipes with pagination, sorting, and optional search.
 * Supports optional authentication - when user is authenticated, includes collection information
 * and returns user's own recipes regardless of visibility.
 *
 * Search behavior:
 * - When q is provided: uses AND semantics (all tokens must match in at least one field)
 * - Relevance scoring: name=3, ingredients=2, tags=1
 * - Default sort with q: relevance.desc with created_at.desc and id.desc tie-breakers
 *
 * Security:
 * - For anonymous users: filters for visibility='PUBLIC' and deleted_at IS NULL
 * - For authenticated users: filters for (visibility='PUBLIC' OR user_id=userId) and deleted_at IS NULL
 *
 * @param client - Service role Supabase client
 * @param query - Query parameters for filtering, sorting, and pagination
 * @param userId - Optional authenticated user ID (null for anonymous)
 * @returns Object containing recipe data and pagination details
 * @throws ApplicationError with INTERNAL_ERROR code for database errors
 */
export async function getPublicRecipes(
    client: TypedSupabaseClient,
    query: GetPublicRecipesQuery,
    userId: string | null = null,
    isAdmin = false
): Promise<{
    data: PublicRecipeListItemDto[];
    pagination: PaginationDetails;
}> {
    const { data: groupingAllowed, error: groupingError } = await client.rpc('recipe_variants_allowed', {
        p_is_admin: isAdmin,
    });
    if (groupingError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to resolve recipe grouping feature');
    }

    const hasSearch = !!query.q;
    const tokens = query.q ? tokenizeSearchQuery(query.q) : [];

    // Determine effective sort: when searching, default to relevance
    const effectiveSortField = hasSearch && query.sortField === 'created_at' ? 'relevance' : query.sortField;
    const useRelevanceSort = effectiveSortField === 'relevance';

    logger.info('Fetching public recipes', {
        page: query.page,
        limit: query.limit,
        sort: `${effectiveSortField}.${query.sortDirection}`,
        hasSearch,
        tokenCount: tokens.length,
        useRelevanceSort,
        isAuthenticated: userId !== null,
        userId: userId ?? 'anonymous',
    });

    // Build base query - when searching with relevance, we need to fetch all matching and filter in app
    let dbQuery = client
        .from('recipe_details')
        .select(RECIPE_SELECT_COLUMNS, { count: hasSearch ? 'estimated' : 'exact' })
        .is('deleted_at', null);

    // Apply visibility filter based on authentication status
    if (userId !== null) {
        // Authenticated user: show PUBLIC recipes OR user's own recipes (any visibility)
        dbQuery = dbQuery.or(`visibility.eq.PUBLIC,user_id.eq.${userId}`);
        logger.info('Applied authenticated user filter', {
            userId,
            filter: 'visibility=PUBLIC OR user_id=' + userId,
        });
    } else {
        // Anonymous user: show only PUBLIC recipes
        dbQuery = dbQuery.eq('visibility', 'PUBLIC');
        logger.info('Applied anonymous user filter', {
            filter: 'visibility=PUBLIC',
        });
    }

    // Apply termorobot filter if provided
    if (query.termorobot !== undefined) {
        dbQuery = dbQuery.eq('is_termorobot', query.termorobot);
    }

    // The new diet filter takes precedence over the backward-compatible one.
    if (query.diet === 'vege_plus') {
        dbQuery = dbQuery.in('diet_type', ['VEGETARIAN', 'VEGAN']);
    } else if (query.diet === 'vegan') {
        dbQuery = dbQuery.eq('diet_type', 'VEGAN');
    } else if (query.dietType !== undefined) {
        dbQuery = dbQuery.eq('diet_type', query.dietType);
    }

    // Apply cuisine filter if provided
    if (query.cuisine !== undefined) {
        dbQuery = dbQuery.eq('cuisine', query.cuisine);
    }

    // Apply difficulty filter if provided
    if (query.difficulty !== undefined) {
        dbQuery = dbQuery.eq('difficulty', query.difficulty);
    }

    // Apply grill filter if provided
    if (query.grill !== undefined) {
        dbQuery = dbQuery.eq('is_grill', query.grill);
    }
    if (query.air_fryer !== undefined) {
        dbQuery = dbQuery.eq('is_air_fryer', query.air_fryer);
    }

    const matchingFlagRecipeIds = await getRecipeIdsMatchingPublicFlags(client, query, userId);
    if (matchingFlagRecipeIds !== null) {
        if (matchingFlagRecipeIds.size === 0) {
            return {
                data: [],
                pagination: {
                    currentPage: query.page,
                    totalPages: 0,
                    totalItems: 0,
                },
            };
        }
        dbQuery = dbQuery.in('id', [...matchingFlagRecipeIds]);
    }

    // For search queries: fetch all results to filter and sort by relevance in app
    // For non-search queries: use DB-level pagination
    if (hasSearch || groupingAllowed) {
        // Fetch more records to filter in app - use a reasonable limit
        // We'll apply pagination after filtering
        dbQuery = dbQuery.order('created_at', { ascending: false }).limit(groupingAllowed ? 1000 : 1000);
    } else {
        // No search - use DB-level sorting and pagination
        const ascending = query.sortDirection === 'asc';
        const sortField = query.sortField === 'relevance' ? 'created_at' : query.sortField;
        dbQuery = dbQuery.order(sortField, { ascending });

        const offset = (query.page - 1) * query.limit;
        dbQuery = dbQuery.range(offset, offset + query.limit - 1);
    }

    // Execute query
    const { data, error, count } = await dbQuery;

    if (error) {
        logger.error('Database error while fetching public recipes', {
            errorCode: error.code,
            errorMessage: error.message,
            query,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch public recipes');
    }

    if (!data || data.length === 0) {
        logger.info('No public recipes found - returning empty array');
        return {
            data: [],
            pagination: {
                currentPage: query.page,
                totalPages: 0,
                totalItems: 0,
            },
        };
    }

    let recipeRows = data as unknown as RecipeDetailsRow[];
    let groupingMetadata = new Map<number, GroupedRecipeListItem>();

    // For search queries: apply relevance filtering and sorting
    let relevanceMap = new Map<number, RelevanceResult>();

    if (groupingAllowed) {
        const relevanceById = new Map<number, RelevanceResult>();
        const candidates = recipeRows.map((recipe) => {
            const relevance = hasSearch
                ? calculateRelevance(recipe, tokens)
                : { matches: true, score: 0, match: 'name' as const };
            relevanceById.set(recipe.id, relevance);
            return {
                id: recipe.id,
                name: recipe.name,
                recipe_family_id: recipe.recipe_family_id,
                variant_name: recipe.variant_name,
                is_default: recipe.is_default,
                sort_order: recipe.sort_order,
                created_at: recipe.created_at,
                matches: relevance.matches,
                relevance_score: relevance.score,
            };
        });
        const grouped = groupRecipeListCandidates(candidates);
        const rowById = new Map(recipeRows.map((row) => [row.id, row]));
        const sortedGroups = grouped
            .sort((left, right) => {
                const leftRelevance = relevanceById.get(left.representative.id)?.score ?? 0;
                const rightRelevance = relevanceById.get(right.representative.id)?.score ?? 0;
                if (hasSearch && leftRelevance !== rightRelevance) {
                    return rightRelevance - leftRelevance;
                }
                if (query.sortField === 'name') {
                    return left.representative.name.localeCompare(right.representative.name);
                }
                const dateComparison = new Date(right.representative.created_at).getTime()
                    - new Date(left.representative.created_at).getTime();
                return dateComparison || right.representative.id - left.representative.id;
            });
        groupingMetadata = new Map(sortedGroups.map((group) => [group.representative.id, group]));
        const offset = (query.page - 1) * query.limit;
        const selectedGroups = sortedGroups.slice(offset, offset + query.limit);
        recipeRows = selectedGroups
            .map((group) => rowById.get(group.representative.id))
            .filter((row): row is RecipeDetailsRow => row !== undefined);
        const totalItems = sortedGroups.length;
        const totalPages = Math.ceil(totalItems / query.limit);
        const selectedRelevance = new Map<number, RelevanceResult>();
        for (const row of recipeRows) {
            const relevance = relevanceById.get(row.id);
            if (relevance) {
                selectedRelevance.set(row.id, relevance);
            }
        }
        return await buildRecipeListResponse(
            client,
            recipeRows,
            selectedRelevance,
            hasSearch,
            userId,
            { currentPage: query.page, totalPages, totalItems },
            groupingMetadata,
        );
    }

    if (hasSearch && tokens.length > 0) {
        // Calculate relevance for each recipe
        const recipesWithRelevance = recipeRows.map((recipe) => ({
            recipe,
            relevance: calculateRelevance(recipe, tokens),
        }));

        // Filter to only recipes that match ALL tokens (AND semantics)
        const matchingRecipes = recipesWithRelevance.filter((r) => r.relevance.matches);

        logger.info('Filtered recipes by search relevance', {
            beforeFilter: recipeRows.length,
            afterFilter: matchingRecipes.length,
            tokens,
        });

        // Sort by relevance (or by specified field)
        if (useRelevanceSort) {
            matchingRecipes.sort(compareByRelevance);
        } else {
            // Sort by specified field with tie-breakers
            matchingRecipes.sort((a, b) => {
                const ascending = query.sortDirection === 'asc';
                const sortField = query.sortField === 'relevance' ? 'created_at' : query.sortField;

                let comparison = 0;
                if (sortField === 'name') {
                    comparison = a.recipe.name.localeCompare(b.recipe.name);
                } else {
                    // created_at
                    comparison = new Date(a.recipe.created_at).getTime() - new Date(b.recipe.created_at).getTime();
                }

                if (!ascending) {
                    comparison = -comparison;
                }

                // Tie-breaker: id
                if (comparison === 0) {
                    comparison = b.recipe.id - a.recipe.id;
                }

                return comparison;
            });
        }

        // Build relevance map for later use
        matchingRecipes.forEach((r) => {
            relevanceMap.set(r.recipe.id, r.relevance);
        });

        // Apply pagination
        const offset = (query.page - 1) * query.limit;
        const paginatedRecipes = matchingRecipes.slice(offset, offset + query.limit);

        recipeRows = paginatedRecipes.map((r) => r.recipe);

        // Update count for pagination
        const totalItems = matchingRecipes.length;
        const totalPages = Math.ceil(totalItems / query.limit);

        logger.info('Search pagination applied', {
            totalMatching: matchingRecipes.length,
            page: query.page,
            returning: recipeRows.length,
        });

        // Continue with remaining logic using updated recipeRows
        // We need to return early here with proper pagination
        return await buildRecipeListResponse(
            client,
            recipeRows,
            relevanceMap,
            hasSearch,
            userId,
            {
                currentPage: query.page,
                totalPages,
                totalItems,
            },
            groupingMetadata,
        );
    }

    // Non-search path: use DB-level count
    const totalItems = count ?? 0;
    const totalPages = Math.ceil(totalItems / query.limit);

    return await buildRecipeListResponse(
        client,
        recipeRows,
        relevanceMap,
        hasSearch,
        userId,
        {
            currentPage: query.page,
            totalPages,
            totalItems,
        },
        groupingMetadata,
    );
}

/**
 * Helper function to build recipe list response with profiles, collections, and plan data.
 * Extracted to avoid code duplication between search and non-search paths.
 */
async function buildRecipeListResponse(
    client: TypedSupabaseClient,
    recipeRows: RecipeDetailsRow[],
    relevanceMap: Map<number, RelevanceResult>,
    hasSearch: boolean,
    userId: string | null,
    pagination: PaginationDetails,
    groupingMetadata: Map<number, GroupedRecipeListItem> = new Map(),
): Promise<{
    data: PublicRecipeListItemDto[];
    pagination: PaginationDetails;
}> {
    if (recipeRows.length === 0) {
        return {
            data: [],
            pagination,
        };
    }

    // Extract unique user IDs from recipes
    const uniqueUserIds = [...new Set(recipeRows.map((recipe) => recipe.user_id))];

    logger.info('Fetching author profiles (bulk)', {
        uniqueUserIdsCount: uniqueUserIds.length,
    });

    // Bulk fetch all author profiles
    const { data: profilesData, error: profilesError } = await client
        .from('profiles')
        .select(PROFILE_SELECT_COLUMNS)
        .in('id', uniqueUserIds);

    if (profilesError) {
        logger.error('Database error while fetching author profiles', {
            errorCode: profilesError.code,
            errorMessage: profilesError.message,
            userIds: uniqueUserIds,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe authors');
    }

    if (!profilesData) {
        logger.error('No profiles data returned for recipe authors', {
            userIds: uniqueUserIds,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe authors');
    }

    // Build a map of profiles by user ID for efficient lookup
    const profilesById = new Map<string, ProfileRow>(
        (profilesData as ProfileRow[]).map((profile) => [profile.id, profile])
    );

    logger.info('Author profiles fetched successfully', {
        profilesCount: profilesById.size,
        expectedCount: uniqueUserIds.length,
    });

    // Check if all profiles were found
    if (profilesById.size !== uniqueUserIds.length) {
        const missingUserIds = uniqueUserIds.filter((id) => !profilesById.has(id));
        logger.error('Some author profiles are missing', {
            missingUserIds,
            missingCount: missingUserIds.length,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Some recipe authors could not be found');
    }

    // If user is authenticated, fetch collection information and plan information for all recipes
    let recipeIdsInCollections = new Set<number>();
    let recipeIdsInPlan = new Set<number>();
    let flagsMap = new Map<number, { is_favorite: boolean; is_want_to_try: boolean }>();

    if (userId !== null) {
        const recipeIds = recipeRows.map(r => r.id);

        logger.info('Checking if recipes are in user collections', {
            userId,
            recipeIdsCount: recipeIds.length,
        });

        // Query recipe_collections to find which recipes are in user's collections
        const { data: collectionsData, error: collectionsError } = await client
            .from('recipe_collections')
            .select('recipe_id, collection_id, collections!inner(user_id)')
            .in('recipe_id', recipeIds)
            .eq('collections.user_id', userId);

        if (collectionsError) {
            logger.error('Error checking recipe collections', {
                errorCode: collectionsError.code,
                errorMessage: collectionsError.message,
                userId,
            });
            // Don't fail the entire request - just assume no recipes in collections
        } else if (collectionsData) {
            recipeIdsInCollections = new Set(collectionsData.map((rc: any) => rc.recipe_id));
            logger.info('Found recipes in user collections', {
                count: recipeIdsInCollections.size,
            });
        }

        [recipeIdsInPlan, flagsMap] = await Promise.all([
            getRecipeIdsInPlan(client, recipeIds, userId),
            getRecipeFlagsMap(client, recipeIds, userId),
        ]);
    }

    // Map database records to DTOs
    const recipes: PublicRecipeListItemDto[] = recipeRows.map((recipe) => {
        const author = profilesById.get(recipe.user_id);

        // This should never happen due to the check above, but TypeScript needs assurance
        if (!author) {
            throw new ApplicationError('INTERNAL_ERROR', `Author profile not found for user_id: ${recipe.user_id}`);
        }

        // Get relevance data if available
        const relevance = relevanceMap.get(recipe.id);
        const searchMeta: RecipeSearchMeta | null = hasSearch && relevance
            ? { relevance_score: relevance.score, match: relevance.match }
            : null;
        const grouping = groupingMetadata.get(recipe.id);

        return {
            id: recipe.id,
            name: recipe.name,
            description: recipe.description,
            image_path: recipe.image_path,
            image_origin: recipe.image_path?.trim()
                ? recipe.image_origin ?? null
                : null,
            text_origin: recipe.text_origin ?? null,
            diet_warning: Boolean(recipe.diet_warning),
            visibility: recipe.visibility as RecipeVisibility,
            is_owner: userId !== null && recipe.user_id === userId,
            category: recipe.category_id && recipe.category_name
                ? { id: recipe.category_id, name: recipe.category_name }
                : null,
            tags: recipe.tags ? recipe.tags.map((tag) => tag.name) : [],
            author: {
                id: author.id,
                username: author.username,
            },
            created_at: recipe.created_at,
            in_my_collections: recipeIdsInCollections.has(recipe.id),
            in_my_plan: recipeIdsInPlan.has(recipe.id),
            servings: recipe.servings,
            is_termorobot: recipe.is_termorobot,
            prep_time_minutes: recipe.prep_time_minutes,
            total_time_minutes: recipe.total_time_minutes,
            diet_type: (recipe.diet_type as RecipeDietType) ?? null,
            cuisine: (recipe.cuisine as RecipeCuisine) ?? null,
            difficulty: (recipe.difficulty as RecipeDifficulty) ?? null,
            is_grill: Boolean(recipe.is_grill),
            is_air_fryer: Boolean(recipe.is_air_fryer),
            ...(userId !== null && {
                is_favorite: flagsMap.get(recipe.id)?.is_favorite ?? false,
            }),
            search: searchMeta,
            ...(grouping && {
                variant_name: recipe.variant_name,
                active_variant_count: grouping.active_variant_count,
                matching_variant_count: grouping.matching_variant_count,
                matching_variant_names: grouping.matching_variant_names,
                matching_variant_overflow: grouping.matching_variant_overflow,
            }),
        };
    });

    logger.info('Public recipes list built successfully', {
        count: recipes.length,
        totalItems: pagination.totalItems,
        totalPages: pagination.totalPages,
        currentPage: pagination.currentPage,
    });

    return {
        data: recipes,
        pagination,
    };
}

/**
 * Retrieves a single public recipe by ID with full details.
 * This function is intended for anonymous access using service role key.
 * Supports optional authentication for additional metadata (is_owner, in_my_plan).
 *
 * Security: Always filters for visibility='PUBLIC' and deleted_at IS NULL.
 * Returns 404 if recipe doesn't exist, is not public, or is soft-deleted.
 *
 * @param client - Service role Supabase client
 * @param params - Parameters containing recipe ID
 * @param userId - Optional authenticated user ID (null for anonymous)
 * @returns Public recipe detail DTO
 * @throws ApplicationError with NOT_FOUND code if recipe not found or not public
 * @throws ApplicationError with INTERNAL_ERROR code for database errors
 */
export async function getPublicRecipeById(
    client: TypedSupabaseClient,
    params: { id: number },
    userId: string | null = null
): Promise<PublicRecipeDetailDto> {
    logger.info('Fetching public recipe by ID', { 
        recipeId: params.id,
        isAuthenticated: userId !== null,
        userId: userId ?? 'anonymous',
    });

    // Fetch recipe from recipe_details view
    const { data: recipeData, error: recipeError } = await client
        .from('recipe_details')
        .select(RECIPE_DETAIL_SELECT_COLUMNS)
        .eq('id', params.id)
        .eq('visibility', 'PUBLIC')
        .is('deleted_at', null)
        .single();

    // Handle database errors
    if (recipeError) {
        // PGRST116 means no rows returned (not found)
        if (recipeError.code === 'PGRST116') {
            logger.info('Public recipe not found or not accessible', {
                recipeId: params.id,
            });
            throw new ApplicationError(
                'NOT_FOUND',
                'Recipe not found or is not publicly accessible'
            );
        }

        logger.error('Database error while fetching public recipe', {
            errorCode: recipeError.code,
            errorMessage: recipeError.message,
            recipeId: params.id,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe details');
    }

    if (!recipeData) {
        logger.info('Public recipe not found', { recipeId: params.id });
        throw new ApplicationError(
            'NOT_FOUND',
            'Recipe not found or is not publicly accessible'
        );
    }

    const recipe = recipeData as unknown as RecipeDetailFullRow;

    // Fetch author profile
    const { data: profileData, error: profileError } = await client
        .from('profiles')
        .select(PROFILE_SELECT_COLUMNS)
        .eq('id', recipe.user_id)
        .single();

    if (profileError || !profileData) {
        logger.error('Failed to fetch recipe author profile', {
            userId: recipe.user_id,
            recipeId: params.id,
            errorCode: profileError?.code,
            errorMessage: profileError?.message,
        });
        throw new ApplicationError(
            'INTERNAL_ERROR',
            'Failed to fetch recipe author information'
        );
    }

    const profile = profileData as ProfileRow;

    // Calculate is_owner, in_my_plan, and collection_ids for authenticated users
    const isOwner = userId !== null && recipe.user_id === userId;
    let inMyPlan = false;
    let collectionIds: number[] = [];
    let flags: { is_favorite: boolean; is_want_to_try: boolean } | undefined;
    let myRating: number | undefined;
    let myNote: string | null | undefined;

    if (userId !== null) {
        const [recipeIdsInPlan, recipeFlagsMap, ratingsMap, fetchedNote] = await Promise.all([
            getRecipeIdsInPlan(client, [params.id], userId),
            getRecipeFlagsMap(client, [params.id], userId),
            getMyRatingsMap(client, [params.id], userId),
            getMyRecipeNote(client, params.id, userId),
        ]);
        inMyPlan = recipeIdsInPlan.has(params.id);
        flags = recipeFlagsMap.get(params.id);
        myRating = ratingsMap.get(params.id);
        myNote = fetchedNote;

        // Get collection IDs that contain this recipe (owned by user)
        collectionIds = await getCollectionIdsForRecipe(client, params.id, userId);
    }

    // Map to DTO
    const recipeDto: PublicRecipeDetailDto = {
        id: recipe.id,
        name: recipe.name,
        description: recipe.description,
        image_path: recipe.image_path,
        image_origin: recipe.image_path?.trim()
            ? recipe.image_origin ?? null
            : null,
        text_origin: recipe.text_origin ?? null,
        diet_warning: Boolean(recipe.diet_warning),
        visibility: 'PUBLIC',
        category: recipe.category_id && recipe.category_name
            ? { id: recipe.category_id, name: recipe.category_name }
            : null,
        ingredients: recipe.ingredients,
        steps: recipe.steps,
        tips: recipe.tips ?? [],
        tags: recipe.tags ? recipe.tags.map((tag) => tag.name) : [],
        author: {
            id: profile.id,
            username: profile.username,
        },
        created_at: recipe.created_at,
        is_owner: isOwner,
        in_my_plan: inMyPlan,
        collection_ids: collectionIds,
        servings: recipe.servings,
        is_termorobot: recipe.is_termorobot,
        prep_time_minutes: recipe.prep_time_minutes,
        total_time_minutes: recipe.total_time_minutes,
        diet_type: (recipe.diet_type as RecipeDietType) ?? null,
        cuisine: (recipe.cuisine as RecipeCuisine) ?? null,
        difficulty: (recipe.difficulty as RecipeDifficulty) ?? null,
        is_grill: Boolean(recipe.is_grill),
        is_air_fryer: Boolean(recipe.is_air_fryer),
        ...(userId !== null && {
            is_favorite: flags?.is_favorite ?? false,
            is_want_to_try: flags?.is_want_to_try ?? false,
        }),
        ...buildRatingFields(recipe, myRating, userId !== null),
        ratings_count: Number(recipe.ratings_count ?? 0),
        ...(myNote !== undefined && { my_note: myNote }),
    };

    logger.info('Public recipe fetched successfully', {
        recipeId: recipeDto.id,
        recipeName: recipeDto.name,
        authorId: recipeDto.author.id,
        isOwner,
        inMyPlan,
        collectionCount: collectionIds.length,
    });

    return recipeDto;
}

/**
 * Retrieves public recipes with cursor-based pagination, sorting, and optional search.
 * Supports optional authentication - when user is authenticated, includes collection information
 * and returns user's own recipes regardless of visibility.
 *
 * Search behavior:
 * - When q is provided: uses AND semantics (all tokens must match in at least one field)
 * - Relevance scoring: name=3, ingredients=2, tags=1
 * - Default sort with q: relevance.desc with created_at.desc and id.desc tie-breakers
 *
 * Security:
 * - For anonymous users: filters for visibility='PUBLIC' and deleted_at IS NULL
 * - For authenticated users: filters for (visibility='PUBLIC' OR user_id=userId) and deleted_at IS NULL
 *
 * @param client - Service role Supabase client
 * @param query - Query parameters for filtering, sorting, and cursor pagination
 * @param userId - Optional authenticated user ID (null for anonymous)
 * @returns Object containing recipe data and cursor-based pagination info
 * @throws ApplicationError with VALIDATION_ERROR for invalid cursor
 * @throws ApplicationError with INTERNAL_ERROR code for database errors
 */
export async function getPublicRecipesFeed(
    client: TypedSupabaseClient,
    query: GetPublicRecipesFeedQuery,
    userId: string | null = null,
    isAdmin = false
): Promise<CursorPaginatedResponse<PublicRecipeListItemDto>> {
    const { data: groupingAllowed, error: groupingError } = await client.rpc('recipe_variants_allowed', {
        p_is_admin: isAdmin,
    });
    if (groupingError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to resolve recipe grouping feature');
    }
    const hasSearch = !!query.q;
    const tokens = query.q ? tokenizeSearchQuery(query.q) : [];

    // Determine effective sort: when searching, default to relevance
    const effectiveSortField = hasSearch && query.sortField === 'created_at' ? 'relevance' : query.sortField;
    const useRelevanceSort = effectiveSortField === 'relevance';

    logger.info('Fetching public recipes feed', {
        limit: query.limit,
        sort: `${effectiveSortField}.${query.sortDirection}`,
        hasSearch,
        tokenCount: tokens.length,
        useRelevanceSort,
        hasCursor: !!query.cursor,
        isAuthenticated: userId !== null,
        userId: userId ?? 'anonymous',
    });

    // Build filters hash for cursor validation (include userId to distinguish anonymous vs authenticated)
    const sortString = `${effectiveSortField}.${query.sortDirection}`;
    const filtersHash = await buildFiltersHash({
        sort: sortString,
        q: query.q,
        termorobot: query.termorobot,
        dietType: query.dietType,
        diet: query.diet,
        cuisine: query.cuisine,
        difficulty: query.difficulty,
        grill: query.grill,
        favorite: query.favorite,
        wantToTry: query.wantToTry,
        userId: userId ?? undefined,
    });

    // Decode cursor and validate consistency
    let offset = 0;
    if (query.cursor) {
        const cursorData = decodeCursor(query.cursor);

        // Validate that cursor matches current query parameters
        validateCursorConsistency(
            cursorData,
            query.limit,
            sortString,
            filtersHash
        );

        offset = cursorData.offset;

        logger.info('Cursor decoded successfully', {
            offset,
            cursorLimit: cursorData.limit,
            cursorSort: cursorData.sort,
        });
    }

    // Build base query
    let dbQuery = client
        .from('recipe_details')
        .select(RECIPE_SELECT_COLUMNS, { count: 'estimated' })
        .is('deleted_at', null);

    // Apply visibility filter based on authentication status
    if (userId !== null) {
        // Authenticated user: show PUBLIC recipes OR user's own recipes (any visibility)
        dbQuery = dbQuery.or(`visibility.eq.PUBLIC,user_id.eq.${userId}`);
        logger.info('Applied authenticated user filter', {
            userId,
            filter: 'visibility=PUBLIC OR user_id=' + userId,
        });
    } else {
        // Anonymous user: show only PUBLIC recipes
        dbQuery = dbQuery.eq('visibility', 'PUBLIC');
        logger.info('Applied anonymous user filter', {
            filter: 'visibility=PUBLIC',
        });
    }

    // Apply termorobot filter if provided
    if (query.termorobot !== undefined) {
        dbQuery = dbQuery.eq('is_termorobot', query.termorobot);
    }

    // The new diet filter takes precedence over the backward-compatible one.
    if (query.diet === 'vege_plus') {
        dbQuery = dbQuery.in('diet_type', ['VEGETARIAN', 'VEGAN']);
    } else if (query.diet === 'vegan') {
        dbQuery = dbQuery.eq('diet_type', 'VEGAN');
    } else if (query.dietType !== undefined) {
        dbQuery = dbQuery.eq('diet_type', query.dietType);
    }

    // Apply cuisine filter if provided
    if (query.cuisine !== undefined) {
        dbQuery = dbQuery.eq('cuisine', query.cuisine);
    }

    // Apply difficulty filter if provided
    if (query.difficulty !== undefined) {
        dbQuery = dbQuery.eq('difficulty', query.difficulty);
    }

    // Apply grill filter if provided
    if (query.grill !== undefined) {
        dbQuery = dbQuery.eq('is_grill', query.grill);
    }
    if (query.air_fryer !== undefined) {
        dbQuery = dbQuery.eq('is_air_fryer', query.air_fryer);
    }

    const matchingFlagRecipeIds = await getRecipeIdsMatchingPublicFlags(client, query, userId);
    if (matchingFlagRecipeIds !== null) {
        if (matchingFlagRecipeIds.size === 0) {
            return {
                data: [],
                pageInfo: {
                    hasMore: false,
                    nextCursor: null,
                },
            };
        }
        dbQuery = dbQuery.in('id', [...matchingFlagRecipeIds]);
    }

    // For search queries: fetch all results to filter and sort by relevance in app
    // For non-search queries: use DB-level pagination
    if (hasSearch || groupingAllowed) {
        // Fetch more records to filter in app - use a reasonable limit
        dbQuery = dbQuery.order('created_at', { ascending: false }).limit(1000);
    } else {
        // No search - use DB-level sorting and pagination
        const ascending = query.sortDirection === 'asc';
        const sortField = query.sortField === 'relevance' ? 'created_at' : query.sortField;
        dbQuery = dbQuery
            .order(sortField, { ascending })
            .order('id', { ascending }); // Stable sort tie-breaker

        // Fetch limit+1 to determine if there are more results
        const fetchLimit = query.limit + 1;
        dbQuery = dbQuery.range(offset, offset + fetchLimit - 1);
    }

    // Execute query
    const { data, error } = await dbQuery;

    if (error) {
        logger.error('Database error while fetching public recipes feed', {
            errorCode: error.code,
            errorMessage: error.message,
            query,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch public recipes feed');
    }

    if (!data || data.length === 0) {
        logger.info('No public recipes found in feed - returning empty array');
        return {
            data: [],
            pageInfo: {
                hasMore: false,
                nextCursor: null,
            },
        };
    }

    let recipeRows = data as unknown as RecipeDetailsRow[];
    let relevanceMap = new Map<number, RelevanceResult>();
    let groupingMetadata = new Map<number, GroupedRecipeListItem>();
    let hasMore = false;
    let recipesToReturn: RecipeDetailsRow[];

    if (groupingAllowed) {
        const rowById = new Map(recipeRows.map((row) => [row.id, row]));
        const candidates = recipeRows.map((recipe) => {
            const relevance = hasSearch
                ? calculateRelevance(recipe, tokens)
                : { matches: true, score: 0, match: 'name' as const };
            relevanceMap.set(recipe.id, relevance);
            return {
                id: recipe.id,
                name: recipe.name,
                recipe_family_id: recipe.recipe_family_id,
                variant_name: recipe.variant_name,
                is_default: recipe.is_default,
                sort_order: recipe.sort_order,
                created_at: recipe.created_at,
                matches: relevance.matches,
                relevance_score: relevance.score,
            };
        });
        const grouped = groupRecipeListCandidates(candidates).sort((left, right) => {
            const leftScore = relevanceMap.get(left.representative.id)?.score ?? 0;
            const rightScore = relevanceMap.get(right.representative.id)?.score ?? 0;
            if (hasSearch && leftScore !== rightScore) {
                return rightScore - leftScore;
            }
            if (query.sortField === 'name') {
                return left.representative.name.localeCompare(right.representative.name);
            }
            return new Date(right.representative.created_at).getTime()
                - new Date(left.representative.created_at).getTime()
                || right.representative.id - left.representative.id;
        });
        groupingMetadata = new Map(grouped.map((group) => [group.representative.id, group]));
        const selectedGroups = grouped.slice(offset, offset + query.limit);
        recipesToReturn = selectedGroups
            .map((group) => rowById.get(group.representative.id))
            .filter((row): row is RecipeDetailsRow => row !== undefined);
        hasMore = offset + query.limit < grouped.length;
    } else if (hasSearch && tokens.length > 0) {
        // Calculate relevance for each recipe
        const recipesWithRelevance = recipeRows.map((recipe) => ({
            recipe,
            relevance: calculateRelevance(recipe, tokens),
        }));

        // Filter to only recipes that match ALL tokens (AND semantics)
        const matchingRecipes = recipesWithRelevance.filter((r) => r.relevance.matches);

        logger.info('Filtered recipes by search relevance', {
            beforeFilter: recipeRows.length,
            afterFilter: matchingRecipes.length,
            tokens,
        });

        // Sort by relevance (or by specified field)
        if (useRelevanceSort) {
            matchingRecipes.sort(compareByRelevance);
        } else {
            // Sort by specified field with tie-breakers
            matchingRecipes.sort((a, b) => {
                const ascending = query.sortDirection === 'asc';
                const sortField = query.sortField === 'relevance' ? 'created_at' : query.sortField;

                let comparison = 0;
                if (sortField === 'name') {
                    comparison = a.recipe.name.localeCompare(b.recipe.name);
                } else {
                    // created_at
                    comparison = new Date(a.recipe.created_at).getTime() - new Date(b.recipe.created_at).getTime();
                }

                if (!ascending) {
                    comparison = -comparison;
                }

                // Tie-breaker: id
                if (comparison === 0) {
                    comparison = b.recipe.id - a.recipe.id;
                }

                return comparison;
            });
        }

        // Build relevance map for later use
        matchingRecipes.forEach((r) => {
            relevanceMap.set(r.recipe.id, r.relevance);
        });

        // Apply cursor-based pagination
        const allMatchingRecipes = matchingRecipes.map((r) => r.recipe);

        // Determine if there are more results (fetch limit+1)
        const startIndex = offset;
        const endIndex = offset + query.limit + 1;
        const paginatedSlice = allMatchingRecipes.slice(startIndex, endIndex);

        hasMore = paginatedSlice.length > query.limit;
        recipesToReturn = hasMore ? paginatedSlice.slice(0, query.limit) : paginatedSlice;

        logger.info('Search cursor pagination applied', {
            totalMatching: matchingRecipes.length,
            offset,
            returning: recipesToReturn.length,
            hasMore,
        });
    } else {
        // Non-search path: use DB-level pagination (already applied)
        hasMore = recipeRows.length > query.limit;
        recipesToReturn = hasMore ? recipeRows.slice(0, query.limit) : recipeRows;

        logger.info('Recipes fetched from database', {
            fetchedCount: recipeRows.length,
            returningCount: recipesToReturn.length,
            hasMore,
        });
    }

    if (recipesToReturn.length === 0) {
        return {
            data: [],
            pageInfo: {
                hasMore: false,
                nextCursor: null,
            },
        };
    }

    // Extract unique user IDs from recipes
    const uniqueUserIds = [...new Set(recipesToReturn.map((recipe) => recipe.user_id))];

    logger.info('Fetching author profiles (bulk)', {
        uniqueUserIdsCount: uniqueUserIds.length,
    });

    // Bulk fetch all author profiles
    const { data: profilesData, error: profilesError } = await client
        .from('profiles')
        .select(PROFILE_SELECT_COLUMNS)
        .in('id', uniqueUserIds);

    if (profilesError) {
        logger.error('Database error while fetching author profiles', {
            errorCode: profilesError.code,
            errorMessage: profilesError.message,
            userIds: uniqueUserIds,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe authors');
    }

    if (!profilesData) {
        logger.error('No profiles data returned for recipe authors', {
            userIds: uniqueUserIds,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe authors');
    }

    // Build a map of profiles by user ID for efficient lookup
    const profilesById = new Map<string, ProfileRow>(
        (profilesData as ProfileRow[]).map((profile) => [profile.id, profile])
    );

    logger.info('Author profiles fetched successfully', {
        profilesCount: profilesById.size,
        expectedCount: uniqueUserIds.length,
    });

    // Check if all profiles were found
    if (profilesById.size !== uniqueUserIds.length) {
        const missingUserIds = uniqueUserIds.filter((id) => !profilesById.has(id));
        logger.error('Some author profiles are missing', {
            missingUserIds,
            missingCount: missingUserIds.length,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Some recipe authors could not be found');
    }

    // If user is authenticated, fetch collection information and plan information for all recipes
    let recipeIdsInCollections = new Set<number>();
    let recipeIdsInPlan = new Set<number>();
    let flagsMap = new Map<number, { is_favorite: boolean; is_want_to_try: boolean }>();

    if (userId !== null) {
        const recipeIds = recipesToReturn.map(r => r.id);

        logger.info('Checking if recipes are in user collections', {
            userId,
            recipeIdsCount: recipeIds.length,
        });

        // Query recipe_collections to find which recipes are in user's collections
        const { data: collectionsData, error: collectionsError } = await client
            .from('recipe_collections')
            .select('recipe_id, collection_id, collections!inner(user_id)')
            .in('recipe_id', recipeIds)
            .eq('collections.user_id', userId);

        if (collectionsError) {
            logger.error('Error checking recipe collections', {
                errorCode: collectionsError.code,
                errorMessage: collectionsError.message,
                userId,
            });
            // Don't fail the entire request - just assume no recipes in collections
        } else if (collectionsData) {
            recipeIdsInCollections = new Set(collectionsData.map((rc: any) => rc.recipe_id));
            logger.info('Found recipes in user collections', {
                count: recipeIdsInCollections.size,
            });
        }

        [recipeIdsInPlan, flagsMap] = await Promise.all([
            getRecipeIdsInPlan(client, recipeIds, userId),
            getRecipeFlagsMap(client, recipeIds, userId),
        ]);
    }

    // Map database records to DTOs
    const recipes: PublicRecipeListItemDto[] = recipesToReturn.map((recipe) => {
        const author = profilesById.get(recipe.user_id);

        // This should never happen due to the check above, but TypeScript needs assurance
        if (!author) {
            throw new ApplicationError('INTERNAL_ERROR', `Author profile not found for user_id: ${recipe.user_id}`);
        }

        // Get relevance data if available
        const relevance = relevanceMap.get(recipe.id);
        const searchMeta: RecipeSearchMeta | null = hasSearch && relevance
            ? { relevance_score: relevance.score, match: relevance.match }
            : null;
        const grouping = groupingMetadata.get(recipe.id);

        return {
            id: recipe.id,
            name: recipe.name,
            description: recipe.description,
            image_path: recipe.image_path,
            image_origin: recipe.image_path?.trim()
                ? recipe.image_origin ?? null
                : null,
            text_origin: recipe.text_origin ?? null,
            diet_warning: Boolean(recipe.diet_warning),
            visibility: recipe.visibility as RecipeVisibility,
            is_owner: userId !== null && recipe.user_id === userId,
            category: recipe.category_id && recipe.category_name
                ? { id: recipe.category_id, name: recipe.category_name }
                : null,
            tags: recipe.tags ? recipe.tags.map((tag) => tag.name) : [],
            author: {
                id: author.id,
                username: author.username,
            },
            created_at: recipe.created_at,
            in_my_collections: recipeIdsInCollections.has(recipe.id),
            in_my_plan: recipeIdsInPlan.has(recipe.id),
            servings: recipe.servings,
            is_termorobot: recipe.is_termorobot,
            prep_time_minutes: recipe.prep_time_minutes,
            total_time_minutes: recipe.total_time_minutes,
            diet_type: (recipe.diet_type as RecipeDietType) ?? null,
            cuisine: (recipe.cuisine as RecipeCuisine) ?? null,
            difficulty: (recipe.difficulty as RecipeDifficulty) ?? null,
            is_grill: Boolean(recipe.is_grill),
            is_air_fryer: Boolean(recipe.is_air_fryer),
            ...(userId !== null && {
                is_favorite: flagsMap.get(recipe.id)?.is_favorite ?? false,
            }),
            search: searchMeta,
            ...(grouping && {
                variant_name: recipe.variant_name,
                active_variant_count: grouping.active_variant_count,
                matching_variant_count: grouping.matching_variant_count,
                matching_variant_names: grouping.matching_variant_names,
                matching_variant_overflow: grouping.matching_variant_overflow,
            }),
        };
    });

    // Create next cursor if there are more results
    const nextCursor = hasMore
        ? createNextCursor(offset, recipesToReturn.length, query.limit, sortString, filtersHash)
        : null;

    logger.info('Public recipes feed fetched successfully', {
        count: recipes.length,
        hasMore,
        nextOffset: hasMore ? offset + recipesToReturn.length : null,
    });

    return {
        data: recipes,
        pageInfo: {
            hasMore,
            nextCursor,
        },
    };
}
