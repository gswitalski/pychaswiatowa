/**
 * Public API Types
 * Type definitions specific to public (anonymous) endpoints.
 */

/**
 * Recipe diet type enum (public API).
 */
export type RecipeDietType = 'MEAT' | 'VEGETARIAN' | 'VEGAN';

/**
 * New diet filter used by the explore recipes API.
 * `vege_plus` includes both vegetarian and vegan recipes.
 */
export type PublicRecipesDietFilter = 'vege_plus' | 'vegan';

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

/**
 * Query parameters for fetching public recipes.
 */
export interface GetPublicRecipesQuery {
    page: number;
    limit: number;
    sortField: 'created_at' | 'name' | 'relevance';
    sortDirection: 'asc' | 'desc';
    q?: string;
    termorobot?: boolean;
    dietType?: RecipeDietType;
    diet?: PublicRecipesDietFilter;
    cuisine?: RecipeCuisine;
    difficulty?: RecipeDifficulty;
    grill?: boolean;
    air_fryer?: boolean;
    favorite?: boolean;
    wantToTry?: boolean;
}

/**
 * Parameters for fetching a single public recipe by ID.
 */
export interface GetPublicRecipeByIdParams {
    id: number;
}

/** Path parameters for GET /public/cookbooks/{id}. */
export interface CookbookIdParam {
    id: number;
}

/**
 * Query parameters for fetching public recipes feed (cursor-based pagination).
 */
export interface GetPublicRecipesFeedQuery {
    cursor?: string;
    limit: number;
    sortField: 'created_at' | 'name' | 'relevance';
    sortDirection: 'asc' | 'desc';
    q?: string;
    termorobot?: boolean;
    dietType?: RecipeDietType;
    diet?: PublicRecipesDietFilter;
    cuisine?: RecipeCuisine;
    difficulty?: RecipeDifficulty;
    grill?: boolean;
    air_fryer?: boolean;
    favorite?: boolean;
    wantToTry?: boolean;
}

/** Query parameters for GET /public/recipes/try. */
export interface GetTryRandomRecipesQuery {
    limit: number;
    excludeIds: number[];
}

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
