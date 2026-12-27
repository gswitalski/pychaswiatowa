/**
 * This file contains the Data Transfer Objects (DTOs) and Command Models
 * used for the REST API communication.
 *
 * These types are derived from the database schema types to ensure consistency
 * and type safety between the frontend and the backend.
 */
import { Tables, TablesInsert, TablesUpdate } from '../types/database.types';
import type { MarketingConsentTextVersion } from './marketing-consent';

// #region --- Base Entity Type Aliases ---

/** Alias for the 'recipes' table row type. */
export type Recipe = Tables<'recipes'>;

/** Alias for the 'recipe_families' table row type. */
export type RecipeFamily = Tables<'recipe_families'>;

/** Alias for the 'recipe_details' view row type. */
export type RecipeDetail = Tables<'recipe_details'>;

/** Alias for the 'categories' table row type. */
export type Category = Tables<'categories'>;

/** Alias for the 'tags' table row type. */
export type Tag = Tables<'tags'>;

/** Alias for the 'collections' table row type. */
export type Collection = Tables<'collections'>;

/** Alias for the 'profiles' table row type. */
export type Profile = Tables<'profiles'>;

// #endregion

// #region --- Generic API Structures ---

/**
 * Defines the structure for pagination details in API responses.
 */
export interface PaginationDetails {
    currentPage: number;
    totalPages: number;
    totalItems: number;
}

/**
 * A generic wrapper for paginated API responses.
 * @template T The type of the data items in the response.
 */
export interface PaginatedResponseDto<T> {
    data: T[];
    pagination: PaginationDetails;
}

/**
 * Defines the structure for collection recipes page info (batch response without UI pagination).
 */
export interface CollectionRecipesPageInfoDto {
    /** Effective limit applied to the batch. */
    limit: number;
    /** Number of items actually returned in the data array. */
    returned: number;
    /** True if the collection contains more recipes than the limit (response was truncated). */
    truncated: boolean;
}

/**
 * Defines the structure for cursor-based pagination metadata.
 */
export interface CursorPageInfoDto {
    /** Indicates if there are more items available after the current page. */
    hasMore: boolean;
    /** Opaque cursor token for fetching the next page. Null if hasMore is false. */
    nextCursor: string | null;
}

/**
 * A generic wrapper for cursor-based paginated API responses.
 * @template T The type of the data items in the response.
 */
export interface CursorPaginatedResponseDto<T> {
    data: T[];
    pageInfo: CursorPageInfoDto;
}

// #endregion

// #region --- Recipes ---

/**
 * Recipe visibility enum.
 * Defines who can see a recipe.
 */
export type RecipeVisibility = 'PRIVATE' | 'SHARED' | 'PUBLIC';

export type RecipeTextOrigin = 'human' | 'ai';

/**
 * Recipe diet type enum.
 * Defines the dietary classification of a recipe.
 */
export type RecipeDietType = 'MEAT' | 'VEGETARIAN' | 'VEGAN';

/**
 * Recipe cuisine enum.
 * Defines the cuisine type of a recipe.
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
 * Defines the difficulty level of a recipe.
 */
export type RecipeDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

export type RecipeImageOrigin =
    | 'photography'
    | 'significant_modification'
    | 'full_visualization';

/**
 * DTO for an item on the recipe list.
 * Contains a minimal set of fields for display.
 */
export type RecipeListItemDto = Pick<
    Recipe,
    'id' | 'name' | 'image_path' | 'created_at'
> & {
    image_origin?: RecipeImageOrigin | null;
    image_origin_locked?: boolean;
    text_origin?: RecipeTextOrigin | null;
    diet_warning?: boolean;
    /** Variant metadata is returned only when recipe grouping is enabled. */
    variant_name?: string | null;
    active_variant_count?: number;
    matching_variant_count?: number;
    matching_variant_names?: string[];
    matching_variant_overflow?: number;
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
    /** True if recipe is marked as favorite by the authenticated user. */
    is_favorite?: boolean;
};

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
 * Used for public recipes (supports optional authentication).
 * When user is authenticated, includes information about collections.
 */
export interface PublicRecipeListItemDto {
    id: number;
    name: string;
    description: string | null;
    image_path: string;
    image_origin?: RecipeImageOrigin | null;
    text_origin?: RecipeTextOrigin | null;
    diet_warning?: boolean;
    image_origin_locked?: boolean;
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
    /** True if recipe is marked as favorite by the authenticated user. */
    is_favorite?: boolean;
    /** Search relevance metadata. Present when q parameter is provided and valid, null otherwise. */
    search: RecipeSearchMeta | null;
    /** Variant metadata is returned only when recipe grouping is enabled. */
    variant_name?: string | null;
    active_variant_count?: number;
    matching_variant_count?: number;
    matching_variant_names?: string[];
    matching_variant_overflow?: number;
}

/** Response for GET /public/recipes/try. */
export interface TryRandomRecipesResponseDto {
    data: PublicRecipeListItemDto[];
}

/** DTO for a promoted cookbook card on the public homepage. */
export interface PublicPromotedCookbookDto {
    id: number;
    title: string;
    subtitle: string;
    title_color: string;
    cover_image_path: string;
    cover_image_origin: RecipeImageOrigin | null;
}

/** Response for GET /public/cookbooks/promoted. */
export interface PublicPromotedCookbooksResponseDto {
    data: PublicPromotedCookbookDto[];
}

/** Card on GET /public/cookbooks. A missing cover is null. */
export interface PublicCookbookCardDto {
    id: number;
    title: string;
    subtitle: string;
    title_color: string;
    cover_image_path: string | null;
    cover_image_origin: RecipeImageOrigin | null;
}

/** Response for GET /public/cookbooks. */
export interface PublicCookbooksResponseDto {
    data: PublicCookbookCardDto[];
}

/** DTO for a single public cookbook and its currently public recipes. */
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

/** Recipe card DTO used by the public cookbook detail page. */
export interface PublicCookbookRecipeDto {
    id: number;
    name: string;
    image_path: string | null;
    image_origin: RecipeImageOrigin | null;
    text_origin: RecipeTextOrigin | null;
    diet_warning: boolean;
    category: CategoryDto | null;
    author: ProfileDto;
    variant_name: string | null;
    active_variant_count: number;
    is_termorobot: boolean;
    is_grill: boolean;
    is_air_fryer: boolean;
    is_owner: boolean;
    in_my_collections: boolean;
    is_favorite: boolean;
}

/**
 * DTO for detailed view of a single public recipe.
 * Used for anonymous access to full recipe details (no authentication required).
 */
export interface PublicRecipeDetailDto {
    id: number;
    name: string;
    description: string | null;
    image_path: string | null;
    image_origin: RecipeImageOrigin | null;
    text_origin: RecipeTextOrigin | null;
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
    /** True if recipe is marked as favorite by the authenticated user. */
    is_favorite?: boolean;
    /** True if recipe is marked as wanting to try by the authenticated user. */
    is_want_to_try?: boolean;
    /** Average rating to one decimal place, or null when there are no ratings. */
    average_rating: number | null;
    /** Number of ratings for this public recipe. */
    ratings_count: number;
    /** Authenticated user's rating, omitted for anonymous responses. */
    my_rating?: number | null;
    /** Authenticated user's private recipe note, omitted for anonymous responses. */
    my_note?: string | null;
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
 * DTO for the detailed view of a single recipe.
 * Based on the `recipe_details` view, but with strongly-typed JSONB fields.
 */
export type RecipeDetailDto = Omit<
    RecipeDetail,
    | 'ingredients'
    | 'steps'
    | 'tips'
    | 'tags'
    | 'collections'
    | 'average_rating'
    | 'ratings_count'
> & {
    /** Structured ingredients list. */
    ingredients: RecipeContent;
    /** Structured steps list. */
    steps: RecipeContent;
    /** Structured tips/hints list (can be empty). */
    tips: RecipeContent;
    /** Recipe author profile. */
    author: ProfileDto;
    /** Array of tags associated with the recipe. */
    tags: TagDto[];
    /** Recipe visibility setting. */
    visibility: RecipeVisibility;
    /** Number of servings the recipe yields (1-99 or null if not specified). */
    servings: number | null;
    /** True if recipe is in authenticated user's plan */
    in_my_plan: boolean;
    /** Preparation time in minutes (0-999 or null if not specified). */
    prep_time_minutes: number | null;
    /** Total time in minutes (0-999 or null if not specified). */
    total_time_minutes: number | null;
    /** Diet type classification (nullable). */
    diet_type: RecipeDietType | null;
    /** Cuisine classification (nullable). */
    cuisine: RecipeCuisine | null;
    /** Difficulty level (nullable). */
    difficulty: RecipeDifficulty | null;
    /** Flag indicating recipe is designed for grill/barbecue cooking. */
    is_grill: boolean;
    /** Flag indicating recipe is designed for an air fryer. */
    is_air_fryer: boolean;
    /** Array of collection IDs (owned by authenticated user) that contain this recipe. */
    collection_ids: number[];
    /** Current status of normalized ingredients generation. */
    normalized_ingredients_status: NormalizedIngredientsStatus;
    /** Timestamp of last normalized ingredients update (null if never processed or pending). */
    normalized_ingredients_updated_at: string | null;
    /** True if recipe is marked as favorite by the authenticated user. */
    is_favorite?: boolean;
    /** True if recipe is marked as wanting to try by the authenticated user. */
    is_want_to_try?: boolean;
    /** Average rating to one decimal place; hidden for non-public recipes. */
    average_rating: number | null;
    /** Number of ratings; null when ratings are hidden for a non-public recipe. */
    ratings_count: number | null;
    /** Authenticated user's rating, omitted for anonymous responses. */
    my_rating?: number | null;
    /** Authenticated user's private recipe note, omitted for anonymous responses. */
    my_note?: string | null;
    /** Nazwa bieżącego wariantu (rekord recipes). */
    variant_name: string | null;
    text_origin: RecipeTextOrigin | null;
    diet_warning: boolean;
    /** Liczba aktywnych wariantów w tej samej rodzinie przepisu. */
    active_variant_count: number;
    /** Dostępne warianty bieżącej rodziny, gdy flaga jest aktywna. */
    variants?: RecipeVariantSummaryDto[];
    /** Informacja o przełączeniu na wariant domyślny. */
    variant_resolution?: {
        reason: 'INVALID_PARAMETER' | 'VARIANT_DELETED';
        message: string;
    } | null;
};

/** Request body for PUT /recipes/{id}/note. */
export interface SetRecipeNoteRequestDto {
    note: string | null;
}

/** Response body for PUT /recipes/{id}/note. */
export interface RecipeNoteResponseDto {
    recipe_id: number;
    note: string | null;
    updated_at: string | null;
}

/** State of the authenticated user's personal flags for a recipe. */
export interface RecipeFlagsDto {
    recipe_id: number;
    is_favorite: boolean;
    is_want_to_try: boolean;
}

/** Command model for PUT /recipes/{id}/flags. */
export interface UpdateRecipeFlagsCommand {
    is_favorite?: boolean;
    is_want_to_try?: boolean;
}

/** Complete rating state returned by PUT /recipes/{id}/rating. */
export interface RecipeRatingDto {
    recipe_id: number;
    my_rating: number | null;
    average_rating: number | null;
    ratings_count: number;
}

/** Command model for PUT /recipes/{id}/rating. Null removes the rating. */
export interface UpdateRecipeRatingCommand {
    rating: number | null;
}

/**
 * Command model for creating a new recipe.
 * Raw text for ingredients and steps is provided for server-side parsing.
 */
export type CreateRecipeCommand = Pick<
    Recipe,
    'name' | 'description' | 'category_id'
> & {
    ingredients_raw: string;
    steps_raw: string;
    /** Optional raw text for recipe tips/hints (newline-separated, # for headers). */
    tips_raw?: string;
    /** A list of tag names to associate with the recipe. */
    tags: string[];
    /** Recipe visibility setting (required). */
    visibility: RecipeVisibility;
    /** Number of servings the recipe yields (1-99 or null if not specified). */
    servings?: number | null;
    /** Flag indicating recipe is designed for Thermomix/Lidlomix (Termorobot). Defaults to false if not provided. */
    is_termorobot?: boolean;
    /** Preparation time in minutes (0-999 or null if not specified). */
    prep_time_minutes?: number | null;
    /** Total time in minutes (0-999 or null if not specified). */
    total_time_minutes?: number | null;
    /** Diet type classification (optional, nullable). */
    diet_type?: RecipeDietType | null;
    /** Cuisine classification (optional, nullable). */
    cuisine?: RecipeCuisine | null;
    /** Difficulty level (optional, nullable). */
    difficulty?: RecipeDifficulty | null;
    /** Flag indicating recipe is designed for grill/barbecue cooking. Defaults to false if not provided. */
    is_grill?: boolean;
    is_air_fryer?: boolean;
};

/**
 * Command model for updating an existing recipe.
 * All fields are optional.
 */
export type UpdateRecipeCommand = Partial<CreateRecipeCommand> & {
    /** URL or storage path to recipe image (nullable). */
    image_path?: string | null;
    image_origin?: RecipeImageOrigin | null;
};

export interface RecipeVariantSummaryDto {
    recipe_id: number;
    variant_name: string;
    is_default: boolean;
    sort_order: number;
    image_path: string | null;
    image_origin?: RecipeImageOrigin | null;
    text_origin?: RecipeTextOrigin | null;
    diet_warning?: boolean;
    chips: {
        diet_type: RecipeDietType | null;
        is_termorobot: boolean;
        is_grill: boolean;
        is_air_fryer: boolean;
        difficulty: RecipeDifficulty | null;
        servings: number | null;
    };
    user_action_state?: RecipeVariantUserActionState;
}

export interface RecipeVariantUserActionState {
    is_favorite: boolean;
    wants_to_try: boolean;
    in_plan: boolean;
    in_collection: boolean;
    has_note: boolean;
    my_rating: number | null;
}

export interface RecipeVariantsResponseDto { data: RecipeVariantSummaryDto[]; }
export interface CreateRecipeVariantCommand {
    variant_name: string;
    source_recipe_id?: number | null;
}
export interface CreateAiRecipeVariantCommand {
    variant_name: string;
    family_name: string | null;
    visibility: RecipeVisibility;
    description: string | null;
    ingredients_raw: string;
    steps_raw: string;
    tips_raw?: string;
    tags?: string[];
    category_id: number | null;
    servings: number | null;
    prep_time_minutes: number | null;
    total_time_minutes: number | null;
    diet_type: RecipeDietType | null;
    cuisine: RecipeCuisine | null;
    difficulty: RecipeDifficulty | null;
    is_termorobot: boolean;
    is_grill: boolean;
    is_air_fryer: boolean;
    instruction?: string | null;
}
export interface CreateAiRecipeVariantResponseDto {
    recipe_id: number;
    recipe: RecipeDetailDto;
}
export interface RenameRecipeVariantCommand {
    variant_name: string;
}
export interface UpdateRecipeFamilyCommand {
    name?: string;
    visibility?: RecipeVisibility;
}
export interface SetDefaultVariantCommand {}
export interface ReorderRecipeVariantsCommand { recipe_ids: number[]; }
export interface RecipeUsageDto {
    plan: number;
    collections: number;
    shopping_list: number;
}

/**
 * Command model for importing a new recipe from a raw text block.
 */
export type ImportRecipeCommand = {
    raw_text: string;
};

/**
 * Response DTO for uploading a recipe image.
 * Returns the recipe ID, image path in storage, and optional public URL.
 */
export interface UploadRecipeImageResponseDto {
    /** Recipe ID. */
    id: number;
    /** Storage path of the uploaded image (e.g., "recipe-images/userId/recipeId/cover_timestamp.webp"). */
    image_path: string;
    image_origin: RecipeImageOrigin | null;
    image_origin_locked: boolean;
    /** Optional public URL for immediate display (may be null for private buckets). */
    image_url?: string;
}

export interface UploadRecipeImageRequestDto {
    origin?: RecipeImageOrigin;
    source?: 'manual' | 'generator';
}

export interface RestoreRecipeImageResponseDto
    extends Omit<UploadRecipeImageResponseDto, 'image_path'> {
    image_path: string | null;
}

export interface AdminRecipeImageOriginCommand {
    image_origin: RecipeImageOrigin;
}

export interface AdminRecipeImageOriginResponseDto {
    recipe_id: number;
    image_origin: RecipeImageOrigin;
    image_origin_locked: boolean;
}

// #endregion

// #region --- Categories ---

/**
 * DTO for a recipe category.
 */
export type CategoryDto = Pick<Category, 'id' | 'name'>;

// #endregion

// #region --- Tags ---

/**
 * DTO for a recipe tag.
 */
export type TagDto = Pick<Tag, 'id' | 'name'>;

// #endregion

// #region --- Collections ---

/**
 * DTO for an item on the collection list.
 */
export type CollectionListItemDto = Pick<
    Collection,
    'id' | 'name' | 'description' | 'is_favorite'
> & {
    cover: {
        recipe_id: number;
        image_path: string;
        image_origin: RecipeImageOrigin | null;
    } | null;
};

/**
 * DTO for a recipe item within a collection detail view.
 */
export type RecipeInCollectionDto = Pick<Recipe, 'id' | 'name'> & {
    variant_name?: string | null;
    active_variant_count?: number;
    matching_variant_count?: number;
    matching_variant_names?: string[];
    matching_variant_overflow?: number;
};

/**
 * DTO for a minimal recipe item in the sidebar list.
 */
export type RecipeSidebarListItemDto = Pick<Recipe, 'id' | 'name' | 'image_path'> & {
    image_origin: RecipeImageOrigin | null;
    variant_name?: string | null;
    active_variant_count?: number;
    matching_variant_count?: number;
    matching_variant_names?: string[];
    matching_variant_overflow?: number;
};

/**
 * Karta przepisu w sekcji „Ostatnio odwiedzone” (GET /recipes/recently-visited).
 * `id` to wariant otwierany przez kartę. Odpowiedź nie zawiera wejść, dat ani liczników.
 */
export interface RecentlyVisitedRecipeDto {
    id: number;
    name: string;
    image_path: string | null;
    image_origin: RecipeImageOrigin | null;
    category_id: number | null;
    category_name: string | null;
    visibility: RecipeVisibility;
    is_owner: boolean;
    is_termorobot: boolean;
    is_grill: boolean;
    is_air_fryer: boolean;
    is_favorite: boolean;
    /** Zwracane tylko gdy grupowanie wariantów jest dozwolone. */
    variant_name?: string | null;
    /** Zwracane tylko gdy grupowanie wariantów jest dozwolone. */
    active_variant_count?: number;
}

/** Response for GET /recipes/recently-visited. */
export interface RecentlyVisitedRecipesResponseDto {
    /** 0–4 ostatnio odwiedzone przepisy. */
    recent: RecentlyVisitedRecipeDto[];
    /** 0–4 najczęściej odwiedzane przepisy, bez przepisów z `recent`. */
    frequent: RecentlyVisitedRecipeDto[];
}

/**
 * DTO for the detailed view of a single collection, including a batch list of its recipes.
 * Uses RecipeListItemDto to allow displaying full recipe cards with images.
 * Returns all recipes in one batch (no UI pagination) with truncated flag.
 */
export type CollectionDetailDto = CollectionListItemDto & {
    recipes: {
        data: RecipeListItemDto[];
        pageInfo: CollectionRecipesPageInfoDto;
    };
};

/**
 * DTO for GET /collections/{id}/recipes response (sidebar list).
 */
export interface GetCollectionRecipesResponseDto {
    collection_id: number;
    data: RecipeSidebarListItemDto[];
    pageInfo: CollectionRecipesPageInfoDto;
}

/**
 * Command model for creating a new collection.
 */
export type CreateCollectionCommand = Pick<Collection, 'name' | 'description'>;

/**
 * Command model for updating an existing collection.
 * All fields are optional.
 */
export type UpdateCollectionCommand = Partial<CreateCollectionCommand>;

/** Command model for PUT /collections/{id}/favorite. */
export interface SetCollectionFavoriteCommand {
    is_favorite: boolean;
}

/** Command model for PUT /collections/{id}/cover. */
export interface SetCollectionCoverCommand {
    recipe_id: number;
}

/**
 * Command model for adding a recipe to a collection.
 */
export type AddRecipeToCollectionCommand = {
    recipe_id: number;
};

/**
 * Command model for setting recipe collections (PUT /recipes/{id}/collections).
 * Atomically sets the target list of collections for a recipe.
 * Empty array removes recipe from all user's collections.
 */
export interface SetRecipeCollectionsCommand {
    /** Array of collection IDs (must be unique, positive integers). Can be empty. */
    collection_ids: number[];
}

/**
 * Response DTO for PUT /recipes/{id}/collections endpoint.
 * Returns the final state and diff information.
 */
export interface SetRecipeCollectionsResponseDto {
    /** Recipe ID that was updated. */
    recipe_id: number;
    /** Final list of collection IDs after the operation (sorted ascending). */
    collection_ids: number[];
    /** Collection IDs that were added in this operation. */
    added_ids: number[];
    /** Collection IDs that were removed in this operation. */
    removed_ids: number[];
}

// #endregion

// #region --- Profiles ---

/**
 * DTO for the user profile.
 */
export type ProfileDto = Pick<Profile, 'id' | 'username'>;

/**
 * Command model for updating a user's profile.
 */
export type UpdateProfileCommand = Partial<Pick<Profile, 'username'>>;

/**
 * DTO for profile settings page.
 * Contains read-only auth email and editable profile fields.
 */
export interface ProfileSettingsDto {
    id: string;
    email: string;
    username: string;
    marketing_consent: boolean;
    marketing_consent_updated_at: string | null;
    marketing_consent_text_version: MarketingConsentTextVersion | null;
}

/**
 * Command model for updating profile settings.
 */
export interface UpdateProfileSettingsCommand {
    username: string;
    marketing_consent: boolean;
    marketing_consent_text_version: MarketingConsentTextVersion | null;
}

/**
 * Command model for profile password change.
 */
export interface ChangePasswordCommand {
    current_password: string;
    new_password: string;
}

/**
 * Response DTO for successful password change.
 */
export interface ChangePasswordResponseDto {
    status: 'ok';
    message: string;
}

// #endregion

// #region --- Search ---

/**
 * DTO for a single recipe search result.
 * Contains minimal fields for display in search dropdown.
 */
export interface SearchRecipeDto {
    id: number;
    name: string;
    category: string | null;
    variant_name?: string | null;
    active_variant_count?: number;
    text_origin?: RecipeTextOrigin | null;
    diet_warning?: boolean;
}

/**
 * DTO for a single collection search result.
 * Contains minimal fields for display in search dropdown.
 */
export interface SearchCollectionDto {
    id: number;
    name: string;
}

/**
 * Main response DTO for global search endpoint.
 * Aggregates search results from recipes and collections.
 */
export interface GlobalSearchResponseDto {
    recipes: SearchRecipeDto[];
    collections: SearchCollectionDto[];
}

/**
 * Application role enum for RBAC.
 * Defines access levels for users across the application.
 */
export type AppRole = 'user' | 'premium' | 'admin';

// #region --- AI Credits ---

/**
 * Type of AI credit limit assigned to a user.
 */
export type AiCreditLimitType = 'lifetime' | 'monthly' | 'unlimited';

/**
 * Balance of a single AI credit type.
 * Null values represent unlimited credits.
 */
export interface AiCreditBalanceDto {
    total: number | null;
    used: number | null;
    remaining: number | null;
}

/**
 * DTO for GET /ai/credits endpoint response.
 */
export interface AiCreditsResponseDto {
    limit_type: AiCreditLimitType;
    draft: AiCreditBalanceDto;
    image: AiCreditBalanceDto;
    next_reset_at: string | null;
}

/**
 * Error DTO returned when an AI credit pool is exhausted.
 */
export interface AiCreditsExhaustedErrorDto {
    error: 'AI_CREDITS_EXHAUSTED';
    message: string;
    details: {
        credit_type: 'draft' | 'image';
        credits_used: number;
        credits_total: number;
        limit_type: AiCreditLimitType;
        next_reset_at?: string | null;
        upgrade_url: string;
    };
}

/**
 * Command model for PATCH /admin/users/{userId}/ai-credits.
 */
export interface UpdateAdminUserAiCreditsCommand {
    draft_credits_total?: number;
    draft_credits_used?: number;
    image_credits_total?: number;
    image_credits_used?: number;
    limit_type?: 'lifetime' | 'monthly';
    next_reset_at?: string | null;
}

/**
 * DTO for PATCH /admin/users/{userId}/ai-credits endpoint response.
 */
export interface UpdateAdminUserAiCreditsResponseDto {
    user_id: string;
    draft: AiCreditBalanceDto;
    image: AiCreditBalanceDto;
    limit_type: AiCreditLimitType;
    next_reset_at: string | null;
    updated_at: string | null;
}

/**
 * DTO for POST /internal/ai-credits/monthly-reset endpoint response.
 */
export interface AiCreditsMonthlyResetResponseDto {
    reset_count: number;
    processed_at: string;
}

/**
 * Compact AI credit balance included in the /me response.
 */
export interface MeAiCreditsDto {
    draft_remaining: number | null;
    image_remaining: number | null;
    limit_type: AiCreditLimitType;
    next_reset_at: string | null;
}

// #endregion

/**
 * DTO for /me endpoint response.
 * Contains minimal user identity data for App Shell bootstrap.
 */
export interface MeDto {
    id: string;
    username: string;
    app_role: AppRole;
    ai_credits: MeAiCreditsDto | null;
    subscription_status: SubscriptionStatus | null;
    subscription_plan_id: SubscriptionPlanId | null;
    current_period_end: string | null;
    auto_renew: boolean | null;
    trial_ends_at: string | null;
    payment_method_type: SubscriptionPaymentMethod | null;
    grace_period_end: string | null;
    features: {
        recipe_variants: {
            enabled: boolean;
            mode: 'disabled' | 'admin' | 'all';
        };
    };
}

/**
 * DTO for GET /admin/summary endpoint response.
 * Provides admin dashboard summary placeholder data in MVP.
 */
export interface AdminSummaryDto {
    version: string;
    generated_at: string;
    notes: string;
    metrics: {
        users_total: number | null;
        recipes_total: number | null;
        public_recipes_total: number | null;
    };
}

/**
 * DTO for GET /admin/health endpoint response.
 * Provides basic health check status for admin area.
 */
export interface AdminHealthDto {
    status: 'ok';
    checked_at: string;
}

/** DTO for a single cookbook in the admin list. */
export interface AdminCookbookDto {
    id: number;
    title: string;
    description: string;
    subtitle: string;
    title_color: string;
    is_published: boolean;
    is_promoted: boolean;
    created_at: string;
}

/** DTO for an item on the admin cookbook list. */
export interface AdminCookbookListItemDto extends AdminCookbookDto {
    cover_image_path: string | null;
    cover_image_origin: RecipeImageOrigin | null;
    cover_image_origin_locked: boolean;
    recipes_count: number;
}

export interface AdminCookbookCoverDto {
    cover_image_path: string | null;
    cover_recipe_id: number | null;
    cover_image_origin: RecipeImageOrigin | null;
    cover_image_origin_locked: boolean;
}

/** Response for GET /admin/cookbooks. */
export interface GetAdminCookbooksResponseDto {
    data: AdminCookbookListItemDto[];
}

/** Command model for POST /admin/cookbooks. */
export interface CreateAdminCookbookCommand {
    title: string;
}

/** Response for POST /admin/cookbooks. */
export interface CreateAdminCookbookResponseDto {
    data: AdminCookbookDto;
}

/** Command model for PATCH /admin/cookbooks/{id}/field. */
export interface UpdateAdminCookbookFieldCommand {
    field: 'title' | 'subtitle' | 'description';
    value: string;
}

/** Response for PATCH /admin/cookbooks/{id}/field. */
export interface UpdateAdminCookbookFieldResponseDto {
    data: AdminCookbookDto;
}

/** Command model for PATCH /admin/cookbooks/{id}/title-color. */
export interface UpdateAdminCookbookColorCommand {
    title_color: string;
}

/** Response for PATCH /admin/cookbooks/{id}/title-color. */
export interface UpdateAdminCookbookColorResponseDto {
    data: AdminCookbookDetailsDto;
}

/** Command model for PATCH /admin/cookbooks/{id}/flags. */
export interface UpdateAdminCookbookFlagCommand {
    flag: 'is_published' | 'is_promoted';
    value: boolean;
}

/** Response for PATCH /admin/cookbooks/{id}/flags. */
export interface UpdateAdminCookbookFlagResponseDto {
    data: {
        id: number;
        flag: UpdateAdminCookbookFlagCommand['flag'];
        value: boolean;
    };
}

export interface AdminCookbookRecipeDto {
    recipe_id: number;
    title: string | null;
    variant_name: string | null;
    author_username: string | null;
    image_path: string | null;
    image_origin: RecipeImageOrigin | null;
    text_origin?: RecipeTextOrigin | null;
    diet_warning?: boolean;
    is_public: boolean;
    is_deleted: boolean;
    position: number;
}

export interface AdminCookbookDetailsDto {
    cookbook: AdminCookbookDto & AdminCookbookCoverDto;
    recipes: AdminCookbookRecipeDto[];
}

export interface SetAdminCookbookCoverCommand {
    recipe_id: number;
}

export interface SetAdminCookbookCoverResponseDto {
    data: AdminCookbookDetailsDto;
}
export type AdminCookbookAiCoverMimeType =
    | 'image/jpeg'
    | 'image/png'
    | 'image/webp';

export interface AdminCookbookAiCoverImageDto {
    mime_type: AdminCookbookAiCoverMimeType;
    data_base64: string;
}

export interface GenerateAdminCookbookAiCoverRequestDto {}

export interface GenerateAdminCookbookAiCoverResponseDto {
    data: {
        image: AdminCookbookAiCoverImageDto;
    };
}

export interface SetAdminCookbookAiCoverCommand {
    image: AdminCookbookAiCoverImageDto;
    title_color: string;
}

export interface SetAdminCookbookAiCoverResponseDto {
    data: AdminCookbookDetailsDto;
}

export interface GenerateAdminCookbookTextResponseDto {
    data: {
        subtitle: string;
        description: string;
    };
}

export interface UpdateAdminCookbookTextsCommand {
    subtitle: string;
    description: string;
    expected_subtitle: string;
    expected_description: string;
}

export interface UpdateAdminCookbookTextsResponseDto {
    data: AdminCookbookDetailsDto;
}

export interface GetAdminCookbookDetailsResponseDto {
    data: AdminCookbookDetailsDto;
}

export interface AdminCookbookRecipeSearchDto {
    id: number;
    title: string;
    variant_name: string;
    author_username: string | null;
    in_cookbook: boolean;
}

export interface AdminCookbookRecipeTargetDto {
    id: number;
    title: string;
    is_published: boolean;
    in_cookbook: boolean;
}

export interface GetAdminCookbookRecipeTargetsResponseDto {
    data: AdminCookbookRecipeTargetDto[];
}

export interface AddAdminRecipeToCookbooksCommand {
    recipe_id: number;
    cookbook_ids: number[];
}

export interface AddAdminRecipeToCookbooksResponseDto {
    added_cookbook_ids: number[];
}

export interface SearchAdminCookbookRecipesResponseDto {
    data: AdminCookbookRecipeSearchDto[];
    has_more: boolean;
}

export interface AddAdminCookbookRecipesCommand {
    recipe_ids: number[];
}

export interface AddAdminCookbookRecipesResponseDto {
    data: AdminCookbookDetailsDto;
    added_recipe_ids: number[];
}

export interface ReorderAdminCookbookRecipesCommand {
    recipe_ids: number[];
}

/**
 * Allowed sort fields for GET /admin/users endpoint.
 */
export type AdminUsersSortBy =
    | 'created_at'
    | 'login'
    | 'last_sign_in_at'
    | 'recipes_count';

/**
 * Generic sort direction used by admin endpoints.
 */
export type SortDirection = 'asc' | 'desc';

/**
 * Query DTO for GET /admin/users endpoint.
 */
export interface GetAdminUsersQueryDto {
    page?: number;
    page_size?: number;
    sort_by?: AdminUsersSortBy;
    sort_dir?: SortDirection;
}

/**
 * DTO for a single user row in admin users table.
 */
export interface AdminUserListItemDto {
    id: string;
    login: string;
    username: string;
    role: AppRole;
    created_at: string;
    last_sign_in_at: string | null;
    recipes_count: number;
    variants_count?: number;
}

/**
 * DTO for GET /admin/users endpoint response.
 */
export interface GetAdminUsersResponseDto {
    data: AdminUserListItemDto[];
    pagination: {
        currentPage: number;
        pageSize: number;
        totalPages: number;
        totalItems: number;
    };
    sorting: {
        sort_by: AdminUsersSortBy;
        sort_dir: SortDirection;
    };
}

export type AdminRecipesSortBy =
    | 'name'
    | 'author'
    | 'category'
    | 'created_at'
    | 'average_rating'
    | 'ratings_count'
    | 'visit_count';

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
    is_air_fryer?: boolean;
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

export type RecipeDetailVisitVisitorDto =
    | { kind: 'user'; label: string; email: string | null }
    | { kind: 'guest'; label: 'Gość' }
    | { kind: 'deleted'; label: 'Konto usunięte' };

export interface AdminRecipeDetailVisitDto {
    id: number;
    variant_name: string | null;
    visited_at: string;
    visitor: RecipeDetailVisitVisitorDto;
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

export type AdminRecipeIngredientsStatus = 'PENDING' | 'READY' | 'FAILED';

export interface AdminRecipeIngredientDto {
    type: 'header' | 'item';
    content: string;
}

export interface GetAdminRecipeIngredientsResponseDto {
    recipe_id: number;
    recipe_name: string;
    variant_name: string | null;
    ingredients: AdminRecipeIngredientDto[];
    normalized_ingredients_status: AdminRecipeIngredientsStatus;
    normalized_names: string[];
}

/** Response DTO for POST /admin/recipes/{id}/ingredients/normalize. */
export interface AdminRecipeIngredientsNormalizationResponseDto {
    recipe_id: number;
    status: 'PENDING';
}

/**
 * Command model for PATCH /admin/users/{userId}/role.
 */
export interface UpdateAdminUserRoleCommand {
    app_role: AppRole;
}

/**
 * Response DTO for PATCH /admin/users/{userId}/role.
 */
export interface UpdateAdminUserRoleResponseDto {
    user: AdminUserListItemDto;
}

// #endregion

// #region --- Auth ---

/**
 * Response DTO for GET /profile/username-available endpoint.
 * Indicates whether a username can be used during profile completion.
 */
export interface UsernameAvailableResponseDto {
    /** True when no profile uses this username (case-insensitive). */
    available: boolean;
}

/**
 * DTO for sending sign-in request to Supabase.
 */
export interface SignInRequestDto {
    email: string;
    password: string;
}

/**
 * DTO for sending sign-up request to Supabase.
 */
export interface MarketingConsentSignupDto {
    accepted: boolean;
    text_version: MarketingConsentTextVersion | null;
}

/**
 * DTO for sending sign-up request in application domain format.
 */
export interface SignUpRequestDto {
    email: string;
    password: string;
    username: string;
    marketing_consent: MarketingConsentSignupDto;
}

/**
 * Simplified type for handling API errors.
 */
export interface ApiError {
    message: string;
    status: number;
}

// #endregion

// #region --- Billing ---

export type SubscriptionPlanId = 'premium_monthly' | 'premium_yearly';
export type SubscriptionPaymentMethod = 'card' | 'blik';
export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'expired';
export type SubscriptionPaymentStatus = 'paid' | 'failed';

/** Command model for POST /checkout/sessions. */
export interface CreateCheckoutSessionCommand {
    plan_id: SubscriptionPlanId;
    payment_method: SubscriptionPaymentMethod;
    accepted_terms: true;
    accepted_digital_content_waiver: true;
}

/** Response DTO for POST /checkout/sessions (201). */
export interface CheckoutSessionResponseDto {
    checkout_url: string;
    session_id: string;
    expires_at: string;
}

/** Single payment row for GET /billing/payments. Amounts are expressed in grosze. */
export interface BillingPaymentDto {
    id: number;
    plan_id: SubscriptionPlanId;
    payment_method_type: SubscriptionPaymentMethod;
    amount_gross: number;
    currency: 'PLN';
    status: SubscriptionPaymentStatus;
    paid_at: string | null;
    document_number: string | null;
    document_url: string | null;
    document_pdf_url: string | null;
}

/** Response DTO for GET /billing/payments (200). */
export interface GetBillingPaymentsResponseDto {
    data: BillingPaymentDto[];
}

export interface BillingSubscriptionDto {
    status: SubscriptionStatus;
    plan_id: SubscriptionPlanId;
    payment_method_type: SubscriptionPaymentMethod;
    current_period_start: string;
    current_period_end: string;
    auto_renew: boolean;
    canceled_at: string | null;
    grace_period_end: string | null;
}

export interface BillingSubscriptionResponseDto {
    data: BillingSubscriptionDto;
}

export interface CustomerPortalResponseDto {
    url: string;
}

// #endregion

// #region --- Plan (My Plan) ---

/**
 * Error DTO returned when a Free user exceeds their plan item limit.
 */
export interface PlanLimitExceededFreeErrorDto {
    error: 'PLAN_LIMIT_EXCEEDED_FREE';
    message: string;
    details: {
        /** Current Free plan limit configured by the backend. */
        free_limit: number;
        /** Premium plan limit. */
        premium_limit: 50;
        /** URL of the plan upgrade page. */
        upgrade_url: '/pricing';
    };
}

/**
 * Command model for adding a recipe to user's plan.
 */
export type AddRecipeToPlanCommand = {
    recipe_id: number;
};

/**
 * DTO for a single item in user's plan list.
 * Minimal recipe data for display in plan view.
 */
export interface PlanListItemDto {
    recipe_id: number;
    added_at: string;
    recipe: {
        id: number;
        name: string;
        image_path: string | null;
        image_origin: RecipeImageOrigin | null;
        variant_name?: string | null;
        active_variant_count?: number;
    };
}

/**
 * Response DTO for GET /plan endpoint.
 * Returns user's plan list with metadata.
 */
export interface GetPlanResponseDto {
    data: PlanListItemDto[];
    meta: {
        total: number;
        limit: 50;
    };
}

// #endregion

// #region --- Shopping List ---

/**
 * Shopping list item kind enum.
 * Defines the source/type of the shopping list item.
 */
export type ShoppingListItemKind = 'RECIPE' | 'MANUAL';

/**
 * Base interface for shopping list items (common fields).
 */
interface ShoppingListItemBase {
    id: number;
    user_id: string;
    kind: ShoppingListItemKind;
    is_owned: boolean;
    created_at: string;
    updated_at: string;
}

/**
 * DTO for a shopping list item derived from recipe normalized ingredients.
 * Contains raw ingredient data per recipe (no aggregation).
 */
export interface ShoppingListItemRecipeDto extends ShoppingListItemBase {
    kind: 'RECIPE';
    /** Recipe ID that contributed this row. */
    recipe_id: number;
    /** Whether the source recipe can be opened by the authenticated user. */
    recipe_available: boolean;
    /** Snapshot of recipe name at time of insertion. */
    recipe_name: string;
    /** Snapshot of the recipe variant name at insertion time. */
    variant_name?: string | null;
    /** Number of active variants in the recipe family. */
    active_variant_count?: number;
    /** Ingredient name (normalized, singular nominative). */
    name: string;
    /** Raw amount from normalized ingredient, or null if unspecified. */
    amount: number | null;
    /** Ingredient unit (from normalized ingredients), or null for name-only items. */
    unit: NormalizedIngredientUnit | null;
}

/**
 * DTO for a manually added shopping list item (free-text).
 */
export interface ShoppingListItemManualDto extends ShoppingListItemBase {
    kind: 'MANUAL';
    /** User-provided free-text item. */
    text: string;
}

/**
 * Discriminated union type for shopping list items.
 */
export type ShoppingListItemDto = ShoppingListItemRecipeDto | ShoppingListItemManualDto;

/**
 * Response DTO for GET /shopping-list endpoint.
 * Returns user's shopping list with metadata.
 */
export interface GetShoppingListResponseDto {
    data: ShoppingListItemDto[];
    meta: {
        total: number;
        recipe_items: number;
        manual_items: number;
    };
}

/**
 * Command model for adding a manual item to shopping list.
 */
export interface AddManualShoppingListItemCommand {
    text: string;
}

/**
 * Command model for updating shopping list item ownership flag.
 */
export interface UpdateShoppingListItemCommand {
    is_owned: boolean;
}

/**
 * Command model for deleting a group of recipe-derived shopping list items.
 * Deletes all RECIPE items matching (name, unit, is_owned).
 */
export interface DeleteRecipeItemsGroupCommand {
    name: string;
    unit: NormalizedIngredientUnit | null;
    is_owned: boolean;
}

/**
 * Response DTO for DELETE /shopping-list/recipe-items/group endpoint.
 */
export interface DeleteRecipeItemsGroupResponseDto {
    deleted: number;
}

// #endregion

// #region --- AI Recipe Draft ---

/**
 * Source type for AI recipe draft generation.
 */
export type AiRecipeDraftSource = 'text' | 'image' | 'url' | 'variant_instruction' | 'web_search';

/**
 * Allowed MIME types for image source.
 */
export type AiRecipeDraftImageMimeType = 'image/png' | 'image/jpeg' | 'image/webp';

/**
 * DTO for image data in AI recipe draft request.
 */
export interface AiRecipeDraftImageDto {
    mime_type: AiRecipeDraftImageMimeType;
    data_base64: string;
}

/**
 * Request DTO for AI recipe draft generation endpoint.
 * Supports text, image, and URL source variants.
 */
export type AiRecipeDraftRequestDto =
    | {
          source: 'text';
          text: string;
          output_format: 'pycha_recipe_draft_v1';
          language?: string;
      }
    | {
          source: 'image';
          /** @deprecated Użyj `images`. */
          image: AiRecipeDraftImageDto;
          images?: never;
          /** Opcjonalna wskazówka dla analizy obrazu. */
          text?: string;
          output_format: 'pycha_recipe_draft_v1';
          language?: string;
      }
    | {
          source: 'image';
          /** Zdjęcia jednego przepisu, w kolejności stron (1–5). */
          images: AiRecipeDraftImageDto[];
          image?: never;
          /** Opcjonalna wskazówka dla analizy obrazu. */
          text?: string;
          output_format: 'pycha_recipe_draft_v1';
          language?: string;
      }
    | {
          source: 'url';
          url: string;
          output_format: 'pycha_recipe_draft_v1';
          language?: string;
      }
    | {
          source: 'variant_instruction';
          recipe_id: number;
          instruction: string;
          output_format: 'pycha_recipe_draft_v1';
          language?: string;
      };

/**
 * DTO for generated recipe draft.
 * Contains structured data ready for pre-filling the recipe creation form.
 */
export interface AiRecipeDraftDto {
    /** Recipe name (max 150 characters) */
    name: string;
    /** Optional recipe description */
    description: string | null;
    /** Raw ingredients text (newline-separated, # for headers) */
    ingredients_raw: string;
    /** Raw steps text (newline-separated, # for headers) */
    steps_raw: string;
    /** Optional raw tips/hints text (newline-separated, # for headers) */
    tips_raw?: string;
    /** Suggested category name (if recognized) */
    category_name: string | null;
    /** Suggested tags (deduplicated, max 20) */
    tags: string[];
    /** Number of servings (1-99) or null if unknown */
    servings: number | null;
    /** Preparation time in minutes (0-999) or null */
    prep_time_minutes: number | null;
    /** Total time in minutes (0-999, >= prep_time_minutes) or null */
    total_time_minutes: number | null;
    /** Diet type or null */
    diet_type: RecipeDietType | null;
    /** Cuisine or null when no supported cuisine matches */
    cuisine: RecipeCuisine | null;
    /** Difficulty or null */
    difficulty: RecipeDifficulty | null;
    /** Whether the recipe uses a thermo-cooker (Thermomix etc.) */
    is_termorobot: boolean;
    /** Whether the recipe is for grill */
    is_grill: boolean;
    /** Whether the recipe is for an air fryer */
    is_air_fryer: boolean;
}

/**
 * Meta information about AI draft generation.
 */
export interface AiRecipeDraftMetaDto {
    /** Confidence score (0-1) of the extraction */
    confidence: number;
    /** Warnings about potential issues with the extraction */
    warnings: string[];
    /** Pomijane, gdy żadne przesłane zdjęcie nie było nieczytelne. */
    image_warnings?: AiRecipeDraftImageWarningDto[];
    /** Informacyjne podsumowanie zmian dla source=variant_instruction oraz korekty edytorskiej. */
    changes_summary?: string[];
}

export interface AiRecipeDraftImageWarningDto {
    code: 'IMAGE_UNREADABLE';
    /** Numer zdjęcia od 1, zgodny z kolejnością w żądaniu. */
    image_index: number;
}

export interface AiRecipeDraftPayloadTooLargeDto {
    code: 'PAYLOAD_TOO_LARGE';
    message: string;
    details?: {
        limit: 'per_file' | 'total';
        max_bytes: number;
    };
}

/**
 * Response DTO for successful AI recipe draft generation.
 */
export interface AiRecipeDraftResponseDto {
    draft: AiRecipeDraftDto;
    meta: AiRecipeDraftMetaDto;
}

/**
 * Response DTO for 422 Unprocessable Entity errors.
 * Returned when the input does not describe a valid single recipe.
 */
export interface AiRecipeDraftUnprocessableEntityDto {
    message: string;
    reasons: string[];
}

/**
 * Request DTO for editorial correction of a saved recipe variant.
 * Recipe content is loaded on the server; the client may send an empty object.
 */
export interface AiRecipeEditorialCorrectionRequestDto {
    language?: string;
}

/**
 * Response DTO for successful editorial correction.
 * Same draft shape as AI recipe draft; nothing is persisted.
 */
export interface AiRecipeEditorialCorrectionResponseDto {
    draft: AiRecipeDraftDto;
    meta: AiRecipeDraftMetaDto;
}

// #endregion

// #region --- Admin web recipe search ---

export interface AiAdminWebRecipeSearchRequestDto {
    instruction: string;
    output_format: 'pycha_recipe_draft_v1';
    language?: string;
}

export interface AiAdminWebRecipeSearchMetaDto {
    confidence: number;
    warnings: string[];
    source_url: string;
}

export interface AiAdminWebRecipeSearchImageDto {
    mime_type: 'image/jpeg' | 'image/png' | 'image/webp';
    data_base64: string;
}

export interface AiAdminWebRecipeSearchResponseDto {
    draft: AiRecipeDraftDto;
    meta: AiAdminWebRecipeSearchMetaDto;
    source_image: AiAdminWebRecipeSearchImageDto | null;
}

// #endregion

// #region --- Utils (Slugify) ---

/**
 * Request DTO for POST /utils/slugify endpoint.
 */
export interface SlugifyRequestDto {
    /** Text to convert to URL-safe slug. */
    text: string;
    /** Maximum length of the generated slug (defaults to 80 on backend). */
    max_length?: number;
    /** Fallback slug if text produces empty result (defaults to "przepis" on backend). */
    fallback?: string;
}

/**
 * Response DTO for POST /utils/slugify endpoint.
 */
export interface SlugifyResponseDto {
    /** Generated URL-safe slug. */
    slug: string;
}

// #endregion

// #region --- AI Normalized Ingredients ---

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
    /** Amount of ingredient (or null if ambiguous/unspecified). */
    amount: number | null;
    /** Unit from allowed_units (or null if ambiguous/unspecified). */
    unit: NormalizedIngredientUnit | null;
    /** Ingredient name in singular nominative form (Polish). */
    name: string;
}

/**
 * Request DTO for AI normalized ingredients endpoint.
 */
export interface AiNormalizedIngredientsRequestDto {
    /** Recipe ID to verify access (anti-leak). */
    recipe_id: number;
    /** Output language (defaults to 'pl'). */
    language?: string;
    /** Required output format identifier. */
    output_format: 'pycha_normalized_ingredients_v1';
    /** Recipe ingredients in structured format. */
    ingredients: RecipeContent;
    /** Whitelist of allowed units for normalization. */
    allowed_units: NormalizedIngredientUnit[];
}

/**
 * Meta information for normalized ingredients response.
 */
export interface AiNormalizedIngredientsMetaDto {
    /** Confidence score (0-1) for the normalization quality. */
    confidence: number;
    /** Warnings about potential issues. */
    warnings: string[];
}

/**
 * Response DTO for successful AI normalized ingredients generation.
 */
export interface AiNormalizedIngredientsResponseDto {
    /** Normalized ingredients list. */
    normalized_ingredients: NormalizedIngredientDto[];
    /** Meta information about the normalization. */
    meta: AiNormalizedIngredientsMetaDto;
}

/**
 * Status of the normalized ingredients generation process.
 * - PENDING: normalization has not yet started or is in progress
 * - READY: normalization completed successfully, items available
 * - FAILED: normalization failed, no items available
 */
export type NormalizedIngredientsStatus = 'PENDING' | 'READY' | 'FAILED';

/**
 * Response DTO for GET /recipes/{id}/normalized-ingredients endpoint.
 * Returns the normalized ingredients for a recipe along with generation status.
 */
export interface GetRecipeNormalizedIngredientsResponseDto {
    /** Recipe ID. */
    recipe_id: number;
    /** Current status of the normalization process. */
    status: NormalizedIngredientsStatus;
    /** Timestamp of last successful normalization (null if never completed or status is PENDING). */
    updated_at: string | null;
    /** Array of normalized ingredient items (empty if status is not READY). */
    items: NormalizedIngredientDto[];
}

/**
 * Response DTO for POST /recipes/{id}/normalized-ingredients/refresh endpoint.
 * Returns minimal status information after enqueuing the normalization job.
 */
export interface RefreshRecipeNormalizedIngredientsResponseDto {
    /** Recipe ID. */
    recipe_id: number;
    /** Current status (always 'PENDING' after refresh). */
    status: NormalizedIngredientsStatus;
}

// #endregion

// #region --- AI Recipe Image Generation ---

/**
 * Allowed output MIME types for AI recipe image generation.
 */
export type AiRecipeImageMimeType = 'image/webp' | 'image/png' | 'image/jpeg';

/**
 * AI recipe image generation mode.
 * - auto: automatically choose based on presence of reference_image
 * - recipe_only: generate only from recipe text data
 * - with_reference: generate with optional reference image (for understanding appearance, not copying composition)
 */
export type AiRecipeImageMode = 'auto' | 'recipe_only' | 'with_reference';

/**
 * Recipe content item for image generation request.
 */
export interface AiRecipeImageContentItem {
    type: 'header' | 'item';
    content: string;
}

/**
 * Recipe data for AI image generation request.
 */
export interface AiRecipeImageRecipeDto {
    id?: number | null;
    name: string;
    description?: string | null;
    servings?: number | null;
    is_termorobot?: boolean;
    is_grill?: boolean;
    is_air_fryer?: boolean;
    diet_type?: RecipeDietType | null;
    cuisine?: RecipeCuisine | null;
    difficulty?: RecipeDifficulty | null;
    category_name?: string | null;
    ingredients: AiRecipeImageContentItem[];
    steps: AiRecipeImageContentItem[];
    tags?: string[];
    prep_time_minutes?: number | null;
    total_time_minutes?: number | null;
}

/**
 * Output configuration for AI image generation request.
 */
export interface AiRecipeImageOutputDto {
    mime_type: AiRecipeImageMimeType;
    width: 1024;
    height: 1024;
}

/**
 * Reference image for AI generation - discriminated union by source.
 * - storage_path: reference existing image from Supabase Storage
 * - base64: provide image data directly as base64-encoded string
 */
export type AiRecipeImageReferenceImageDto =
    | {
          source: 'storage_path';
          image_path: string;
      }
    | {
          source: 'base64';
          mime_type: AiRecipeDraftImageMimeType;
          data_base64: string;
      };

/**
 * Request DTO for AI recipe image generation endpoint.
 */
export interface AiRecipeImageRequestDto {
    recipe: AiRecipeImageRecipeDto;
    output: AiRecipeImageOutputDto;
    prompt_hint?: string;
    language?: string;
    output_format: 'pycha_recipe_image_v1';
    mode?: AiRecipeImageMode;
    reference_image?: AiRecipeImageReferenceImageDto;
}

/**
 * Style contract metadata for generated image.
 * Confirms adherence to agreed visual style guidelines.
 */
export interface AiRecipeImageStyleContractDto {
    photorealistic: boolean;
    rustic_table: boolean;
    natural_light: boolean;
    no_people: boolean;
    no_text: boolean;
    no_watermark: boolean;
}

/**
 * Meta information for image generation response.
 * Includes resolved mode (never 'auto', always 'recipe_only' or 'with_reference').
 */
export interface AiRecipeImageMetaDto {
    mode: Exclude<AiRecipeImageMode, 'auto'>;
    style_contract: AiRecipeImageStyleContractDto;
    warnings: string[];
}

/**
 * Response DTO for successful AI recipe image generation.
 */
export interface AiRecipeImageResponseDto {
    image: {
        mime_type: AiRecipeImageMimeType;
        data_base64: string;
    };
    meta: AiRecipeImageMetaDto;
}

/**
 * Response DTO for 422 Unprocessable Entity errors in image generation.
 * Returned when the recipe data is insufficient to generate a sensible dish image.
 */
export interface AiRecipeImageUnprocessableEntityDto {
    message: string;
    reasons: string[];
}

// #endregion

// #region --- Internal Workers ---

/**
 * Response DTO for internal worker endpoints.
 * Returns processing summary statistics.
 */
export interface NormalizedIngredientsWorkerRunResponseDto {
    /** Total number of jobs processed in this run. */
    processed: number;
    /** Number of jobs that completed successfully. */
    succeeded: number;
    /** Number of jobs that failed (including those scheduled for retry). */
    failed: number;
    /** Number of jobs that were skipped (e.g., no items to normalize). */
    skipped: number;
}

// #endregion
