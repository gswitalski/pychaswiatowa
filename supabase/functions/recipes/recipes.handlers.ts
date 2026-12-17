/**
 * Recipes Handlers
 * HTTP request handlers for recipe-related endpoints.
 */

import { z } from 'npm:zod@3.22.4';
import { getAuthenticatedContext, createServiceRoleClient } from '../_shared/supabase-client.ts';
import { handleError, ApplicationError } from '../_shared/errors.ts';
import { logger } from '../_shared/logger.ts';
import { recordRecipeDetailVisitIfRequested } from '../_shared/recipe-visits.ts';
import { getRecentlyVisitedRecipes } from './recipes.recently-visited.ts';
import {
    getRecipes,
    getRecipeById,
    createRecipe,
    updateRecipe,
    importRecipeFromText,
    deleteRecipe,
    uploadRecipeImage,
    deleteRecipeImage,
    restoreRecipeImage,
    getRecipesFeed,
    setRecipeCollections,
    getRecipeNormalizedIngredients,
    enqueueRecipeNormalizedIngredientsRefresh,
    PaginatedResponseDto,
    RecipeListItemDto,
    RecipeDetailDto,
    CreateRecipeInput,
    UpdateRecipeInput,
    UploadRecipeImageResponseDto,
    SetRecipeCollectionsInput,
    SetRecipeCollectionsResult,
    setRecipeFlags,
    SetRecipeFlagsInput,
    setRecipeRating,
    SetRecipeRatingInput,
    setRecipeNote,
    SetRecipeNoteInput,
    type RecipeImageOrigin,
} from './recipes.service.ts';
import {
    listRecipeVariants,
    createRecipeVariant,
    renameRecipeVariant,
    updateRecipeFamily,
    setDefaultRecipeVariant,
    reorderRecipeVariants,
    getRecipeVariantUsage,
    deleteRecipeVariant,
    deleteRecipeFamily,
    createAiRecipeVariant,
} from './recipes.variants.ts';
import { extractAndValidateAppRole, extractAuthToken } from '../_shared/auth.ts';
import {
    normalizeRecipeNote,
    countRecipeNoteCharacters,
    RECIPE_NOTE_MAX_LENGTH,
} from '../_shared/recipe-notes.ts';

/** Maximum allowed limit for pagination. */
const MAX_LIMIT = 100;

/** Default limit for pagination. */
const DEFAULT_LIMIT = 20;

/** Default page number. */
const DEFAULT_PAGE = 1;

function getIsAdmin(req: Request): boolean {
    return extractAndValidateAppRole(extractAuthToken(req)).app_role === 'admin';
}

/** Maximum allowed file size for recipe images (10 MB in bytes). */
const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10 MB

/** Allowed MIME types for recipe images. */
const ALLOWED_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const imageOriginSchema = z.enum([
    'photography',
    'significant_modification',
    'full_visualization',
]);

/**
 * Schema for validating POST /recipes request body.
 * Validates the CreateRecipeCommand model.
 */
const createRecipeSchema = z.object({
    name: z
        .string({
            required_error: 'Recipe name is required',
            invalid_type_error: 'Recipe name must be a string',
        })
        .min(1, 'Recipe name cannot be empty')
        .max(150, 'Recipe name cannot exceed 150 characters')
        .transform((val) => val.trim()),
    description: z
        .string()
        .nullable()
        .optional()
        .transform((val) => val?.trim() || null),
    category_id: z
        .number({
            invalid_type_error: 'Category ID must be a number',
        })
        .int('Category ID must be an integer')
        .positive('Category ID must be a positive integer')
        .nullable()
        .optional()
        .transform((val) => val ?? null),
    ingredients_raw: z
        .string({
            required_error: 'Ingredients are required',
            invalid_type_error: 'Ingredients must be a string',
        })
        .min(1, 'Ingredients cannot be empty'),
    steps_raw: z
        .string({
            required_error: 'Steps are required',
            invalid_type_error: 'Steps must be a string',
        })
        .min(1, 'Steps cannot be empty'),
    tips_raw: z
        .string({
            invalid_type_error: 'Tips must be a string',
        })
        .optional()
        .transform((val) => val?.trim() || null),
    tags: z
        .array(
            z
                .string()
                .min(1, 'Tag name cannot be empty')
                .max(50, 'Tag name cannot exceed 50 characters')
                .transform((val) => val.trim())
        )
        .optional()
        .default([]),
    visibility: z.enum(['PRIVATE', 'SHARED', 'PUBLIC'], {
        required_error: 'Visibility is required',
        invalid_type_error: 'Visibility must be one of: PRIVATE, SHARED, PUBLIC',
    }),
    servings: z
        .number({
            invalid_type_error: 'Servings must be a number',
        })
        .int('Servings must be an integer')
        .min(1, 'Servings must be at least 1')
        .max(99, 'Servings cannot exceed 99')
        .nullable()
        .optional()
        .transform((val) => val ?? null),
    is_termorobot: z
        .boolean({
            invalid_type_error: 'is_termorobot must be a boolean',
        })
        .optional()
        .default(false),
    prep_time_minutes: z
        .number({
            invalid_type_error: 'Preparation time must be a number',
        })
        .int('Preparation time must be an integer')
        .min(0, 'Preparation time must be at least 0')
        .max(999, 'Preparation time cannot exceed 999')
        .nullable()
        .optional()
        .transform((val) => val ?? null),
    total_time_minutes: z
        .number({
            invalid_type_error: 'Total time must be a number',
        })
        .int('Total time must be an integer')
        .min(0, 'Total time must be at least 0')
        .max(999, 'Total time cannot exceed 999')
        .nullable()
        .optional()
        .transform((val) => val ?? null),
    diet_type: z
        .enum(['MEAT', 'VEGETARIAN', 'VEGAN'], {
            invalid_type_error: 'Diet type must be one of: MEAT, VEGETARIAN, VEGAN',
        })
        .nullable()
        .optional()
        .transform((val) => val ?? null),
    cuisine: z
        .enum([
            'AFRICAN',
            'AMERICAN',
            'ASIAN',
            'BALKAN',
            'BRAZILIAN',
            'BRITISH',
            'CARIBBEAN',
            'CHINESE',
            'FRENCH',
            'GERMAN',
            'GREEK',
            'INDIAN',
            'ITALIAN',
            'JAPANESE',
            'KOREAN',
            'MEDITERRANEAN',
            'MEXICAN',
            'MIDDLE_EASTERN',
            'POLISH',
            'RUSSIAN',
            'SCANDINAVIAN',
            'SPANISH',
            'THAI',
            'TURKISH',
            'VIETNAMESE',
        ], {
            invalid_type_error: 'Cuisine must be one of: AFRICAN, AMERICAN, ASIAN, BALKAN, BRAZILIAN, BRITISH, CARIBBEAN, CHINESE, FRENCH, GERMAN, GREEK, INDIAN, ITALIAN, JAPANESE, KOREAN, MEDITERRANEAN, MEXICAN, MIDDLE_EASTERN, POLISH, RUSSIAN, SCANDINAVIAN, SPANISH, THAI, TURKISH, VIETNAMESE',
        })
        .nullable()
        .optional()
        .transform((val) => val ?? null),
    difficulty: z
        .enum(['EASY', 'MEDIUM', 'HARD'], {
            invalid_type_error: 'Difficulty must be one of: EASY, MEDIUM, HARD',
        })
        .nullable()
        .optional()
        .transform((val) => val ?? null),
    is_grill: z
        .boolean({
            invalid_type_error: 'is_grill must be a boolean',
        })
        .optional()
        .default(false),
    is_air_fryer: z
        .boolean({
            invalid_type_error: 'is_air_fryer must be a boolean',
        })
        .optional()
        .default(false),
}).refine(
    (data) => {
        // Cross-field validation: total_time_minutes >= prep_time_minutes (when both are set)
        if (data.prep_time_minutes !== null && data.total_time_minutes !== null) {
            return data.total_time_minutes >= data.prep_time_minutes;
        }
        return true;
    },
    {
        message: 'Total time must be greater than or equal to preparation time',
        path: ['total_time_minutes'],
    }
);

/**
 * Schema for validating PUT /recipes/{id} request body.
 * All fields are optional, but at least one field must be provided.
 * Validates the UpdateRecipeCommand model.
 */
const updateRecipeSchema = z
    .object({
        name: z
            .string({
                invalid_type_error: 'Recipe name must be a string',
            })
            .min(1, 'Recipe name cannot be empty')
            .max(150, 'Recipe name cannot exceed 150 characters')
            .transform((val) => val.trim())
            .optional(),
        description: z
            .string()
            .nullable()
            .transform((val) => val?.trim() || null)
            .optional(),
        category_id: z
            .number({
                invalid_type_error: 'Category ID must be a number',
            })
            .int('Category ID must be an integer')
            .positive('Category ID must be a positive integer')
            .nullable()
            .optional(),
        ingredients_raw: z
            .string({
                invalid_type_error: 'Ingredients must be a string',
            })
            .min(1, 'Ingredients cannot be empty')
            .optional(),
        steps_raw: z
            .string({
                invalid_type_error: 'Steps must be a string',
            })
            .min(1, 'Steps cannot be empty')
            .optional(),
        tips_raw: z
            .string({
                invalid_type_error: 'Tips must be a string',
            })
            .transform((val) => val?.trim() || null)
            .optional(),
        tags: z
            .array(
                z
                    .string()
                    .min(1, 'Tag name cannot be empty')
                    .max(50, 'Tag name cannot exceed 50 characters')
                    .transform((val) => val.trim())
            )
            .optional(),
        visibility: z
            .enum(['PRIVATE', 'SHARED', 'PUBLIC'], {
                invalid_type_error: 'Visibility must be one of: PRIVATE, SHARED, PUBLIC',
            })
            .optional(),
        servings: z
            .number({
                invalid_type_error: 'Servings must be a number',
            })
            .int('Servings must be an integer')
            .min(1, 'Servings must be at least 1')
            .max(99, 'Servings cannot exceed 99')
            .nullable()
            .optional(),
        image_path: z
            .string({
                invalid_type_error: 'Image path must be a string',
            })
            .nullable()
            .optional(),
        image_origin: imageOriginSchema.nullable().optional(),
        is_termorobot: z
            .boolean({
                invalid_type_error: 'is_termorobot must be a boolean',
            })
            .optional(),
        prep_time_minutes: z
            .number({
                invalid_type_error: 'Preparation time must be a number',
            })
            .int('Preparation time must be an integer')
            .min(0, 'Preparation time must be at least 0')
            .max(999, 'Preparation time cannot exceed 999')
            .nullable()
            .optional(),
        total_time_minutes: z
            .number({
                invalid_type_error: 'Total time must be a number',
            })
            .int('Total time must be an integer')
            .min(0, 'Total time must be at least 0')
            .max(999, 'Total time cannot exceed 999')
            .nullable()
            .optional(),
        diet_type: z
            .enum(['MEAT', 'VEGETARIAN', 'VEGAN'], {
                invalid_type_error: 'Diet type must be one of: MEAT, VEGETARIAN, VEGAN',
            })
            .nullable()
            .optional(),
        cuisine: z
            .enum([
                'AFRICAN',
                'AMERICAN',
                'ASIAN',
                'BALKAN',
                'BRAZILIAN',
                'BRITISH',
                'CARIBBEAN',
                'CHINESE',
                'FRENCH',
                'GERMAN',
                'GREEK',
                'INDIAN',
                'ITALIAN',
                'JAPANESE',
                'KOREAN',
                'MEDITERRANEAN',
                'MEXICAN',
                'MIDDLE_EASTERN',
                'POLISH',
                'RUSSIAN',
                'SCANDINAVIAN',
                'SPANISH',
                'THAI',
                'TURKISH',
                'VIETNAMESE',
            ], {
                invalid_type_error: 'Cuisine must be one of: AFRICAN, AMERICAN, ASIAN, BALKAN, BRAZILIAN, BRITISH, CARIBBEAN, CHINESE, FRENCH, GERMAN, GREEK, INDIAN, ITALIAN, JAPANESE, KOREAN, MEDITERRANEAN, MEXICAN, MIDDLE_EASTERN, POLISH, RUSSIAN, SCANDINAVIAN, SPANISH, THAI, TURKISH, VIETNAMESE',
            })
            .nullable()
            .optional(),
        difficulty: z
            .enum(['EASY', 'MEDIUM', 'HARD'], {
                invalid_type_error: 'Difficulty must be one of: EASY, MEDIUM, HARD',
            })
            .nullable()
            .optional(),
        is_grill: z
            .boolean({
                invalid_type_error: 'is_grill must be a boolean',
            })
            .optional(),
        is_air_fryer: z
            .boolean({
                invalid_type_error: 'is_air_fryer must be a boolean',
            })
            .optional(),
    })
    .refine(
        (data) => {
            // At least one field must be provided
            return Object.values(data).some((value) => value !== undefined);
        },
        {
            message: 'At least one field must be provided for update',
        }
    )
    .refine(
        (data) => {
            // Cross-field validation: total_time_minutes >= prep_time_minutes (when both are set)
            if (data.prep_time_minutes !== null && data.prep_time_minutes !== undefined
                && data.total_time_minutes !== null && data.total_time_minutes !== undefined) {
                return data.total_time_minutes >= data.prep_time_minutes;
            }
            return true;
        },
        {
            message: 'Total time must be greater than or equal to preparation time',
            path: ['total_time_minutes'],
        }
    );

/**
 * Schema for validating POST /recipes/import request body.
 * Validates the ImportRecipeCommand model.
 */
const importRecipeSchema = z.object({
    raw_text: z
        .string({
            required_error: 'Raw text is required',
            invalid_type_error: 'Raw text must be a string',
        })
        .min(1, 'Raw text cannot be empty')
        .transform((val) => val.trim()),
});

/**
 * Maximum number of collections that can be set in a single request.
 * Prevents abuse and DoS attacks.
 */
const MAX_COLLECTIONS_PER_REQUEST = 200;

/**
 * Schema for validating PUT /recipes/{id}/collections request body.
 * Validates the SetRecipeCollectionsCommand model.
 */
const setRecipeCollectionsSchema = z.object({
    collection_ids: z
        .array(
            z
                .number({
                    invalid_type_error: 'Collection IDs must be numbers',
                })
                .int('Collection IDs must be integers')
                .positive('Collection IDs must be positive integers'),
            {
                required_error: 'collection_ids is required',
                invalid_type_error: 'collection_ids must be an array',
            }
        )
        .max(
            MAX_COLLECTIONS_PER_REQUEST,
            `Cannot set more than ${MAX_COLLECTIONS_PER_REQUEST} collections at once`
        )
        .refine(
            (ids) => {
                // Check for duplicates
                const uniqueIds = new Set(ids);
                return uniqueIds.size === ids.length;
            },
            {
                message: 'collection_ids must not contain duplicates',
            }
        ),
});

/**
 * Schema for validating PUT /recipes/{id}/flags request body.
 * At least one flag must be provided; unknown properties are rejected.
 */
const setRecipeFlagsSchema = z
    .object({
        is_favorite: z
            .boolean({ invalid_type_error: 'is_favorite must be a boolean' })
            .optional(),
        is_want_to_try: z
            .boolean({ invalid_type_error: 'is_want_to_try must be a boolean' })
            .optional(),
    })
    .strict()
    .refine(
        (body) => body.is_favorite !== undefined || body.is_want_to_try !== undefined,
        { message: 'At least one of is_favorite, is_want_to_try is required' }
    );

/** Schema for PUT /recipes/{id}/rating. Null removes the caller's rating. */
const setRecipeRatingSchema = z
    .object({
        rating: z
            .number({
                required_error: 'rating is required',
                invalid_type_error: 'rating must be an integer between 1 and 5 or null',
            })
            .int('rating must be an integer')
            .min(1, 'rating must be at least 1')
            .max(5, 'rating must be at most 5')
            .nullable(),
    })
    .strict();

export const setRecipeNoteSchema = z
    .object({
        note: z
            .string({
                required_error: 'note is required',
                invalid_type_error: 'note must be a string or null',
            })
            .max(20000, 'note is too long')
            .refine((value) => !value.includes('\u0000'), {
                message: 'note must not contain NUL characters',
            })
            .nullable(),
    })
    .strict()
    .transform((body, ctx) => {
        const note = normalizeRecipeNote(body.note);
        if (note !== null && countRecipeNoteCharacters(note) > RECIPE_NOTE_MAX_LENGTH) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ['note'],
                message: `note must be at most ${RECIPE_NOTE_MAX_LENGTH} characters`,
            });
            return z.NEVER;
        }
        return { note };
    });

/**
 * Schema for validating GET /recipes query parameters.
 */
const getRecipesQuerySchema = z.object({
    page: z
        .string()
        .optional()
        .transform((val) => {
            const parsed = parseInt(val ?? '', 10);
            return isNaN(parsed) || parsed < 1 ? DEFAULT_PAGE : parsed;
        }),
    limit: z
        .string()
        .optional()
        .transform((val) => {
            const parsed = parseInt(val ?? '', 10);
            if (isNaN(parsed) || parsed < 1) return DEFAULT_LIMIT;
            return Math.min(parsed, MAX_LIMIT);
        }),
    sort: z
        .string()
        .optional()
        .transform((val) => {
            if (!val) return { field: 'created_at', direction: 'desc' as const };

            const parts = val.split('.');
            const field = parts[0] || 'created_at';
            const direction = parts[1] === 'asc' ? 'asc' as const : 'desc' as const;

            return { field, direction };
        }),
    view: z
        .enum(['owned', 'my_recipes'], {
            invalid_type_error: 'View must be one of: owned, my_recipes',
        })
        .optional()
        .default('owned'),
    'filter[category_id]': z
        .string()
        .optional()
        .transform((val) => {
            if (!val) return undefined;
            const parsed = parseInt(val, 10);
            return isNaN(parsed) ? undefined : parsed;
        }),
    'filter[tags]': z
        .string()
        .optional()
        .transform((val) => {
            if (!val || val.trim().length === 0) return undefined;
            return val.split(',').map((tag) => tag.trim()).filter((tag) => tag.length > 0);
        }),
    'filter[termorobot]': z
        .string()
        .optional()
        .transform((val) => {
            if (!val) return undefined;
            const lowerVal = val.toLowerCase().trim();
            if (lowerVal === 'true' || lowerVal === '1') return true;
            if (lowerVal === 'false' || lowerVal === '0') return false;
            throw new Error('filter[termorobot] must be true, false, 1, or 0');
        }),
    search: z
        .string()
        .optional()
        .transform((val) => val?.trim() || undefined),
    'filter[diet_type]': z
        .enum(['MEAT', 'VEGETARIAN', 'VEGAN'], {
            invalid_type_error: 'Diet type must be one of: MEAT, VEGETARIAN, VEGAN',
        })
        .optional(),
    'filter[cuisine]': z
        .enum(['POLISH', 'ASIAN', 'MEXICAN', 'MIDDLE_EASTERN'], {
            invalid_type_error: 'Cuisine must be one of: POLISH, ASIAN, MEXICAN, MIDDLE_EASTERN',
        })
        .optional(),
    'filter[difficulty]': z
        .enum(['EASY', 'MEDIUM', 'HARD'], {
            invalid_type_error: 'Difficulty must be one of: EASY, MEDIUM, HARD',
        })
        .optional(),
    'filter[grill]': z
        .string()
        .optional()
        .transform((val) => {
            if (!val) return undefined;
            const lowerVal = val.toLowerCase().trim();
            if (lowerVal === 'true' || lowerVal === '1') return true;
            if (lowerVal === 'false' || lowerVal === '0') return false;
            throw new Error('filter[grill] must be true, false, 1, or 0');
        }),
});

/**
 * Schema for validating GET /recipes/feed query parameters.
 * Uses cursor-based pagination and supports all filters from GET /recipes.
 */
const getRecipesFeedQuerySchema = z.object({
    cursor: z.string().optional(),
    limit: z
        .string()
        .optional()
        .default('12')
        .transform((val) => {
            const parsed = parseInt(val, 10);
            if (isNaN(parsed) || parsed < 1) {
                throw new Error('Limit must be a positive integer');
            }
            if (parsed > MAX_LIMIT) {
                throw new Error(`Limit cannot exceed ${MAX_LIMIT}`);
            }
            return parsed;
        }),
    sort: z
        .string()
        .optional()
        .default('created_at.desc')
        .transform((val) => {
            const parts = val.split('.');
            if (parts.length !== 2) {
                throw new Error('Sort must be in format: {field}.{direction}');
            }
            const [field, direction] = parts;

            // For recipes feed, allowed fields: name, created_at, updated_at
            if (!['name', 'created_at', 'updated_at'].includes(field)) {
                throw new Error('Sort field must be one of: name, created_at, updated_at');
            }
            if (!['asc', 'desc'].includes(direction)) {
                throw new Error('Sort direction must be one of: asc, desc');
            }

            return {
                field: field as 'name' | 'created_at' | 'updated_at',
                direction: direction as 'asc' | 'desc',
            };
        }),
    view: z
        .enum(['owned', 'my_recipes'], {
            invalid_type_error: 'View must be one of: owned, my_recipes',
        })
        .optional()
        .default('owned'),
    'filter[category_id]': z
        .string()
        .optional()
        .transform((val) => {
            if (!val) return undefined;
            const parsed = parseInt(val, 10);
            if (isNaN(parsed) || parsed < 1) {
                throw new Error('Category ID must be a positive integer');
            }
            return parsed;
        }),
    'filter[tags]': z
        .string()
        .optional()
        .transform((val) => {
            if (!val || val.trim().length === 0) return undefined;
            const tags = val.split(',').map((tag) => tag.trim()).filter((tag) => tag.length > 0);
            return tags.length > 0 ? tags : undefined;
        }),
    'filter[termorobot]': z
        .string()
        .optional()
        .transform((val) => {
            if (!val) return undefined;
            const lowerVal = val.toLowerCase().trim();
            if (lowerVal === 'true' || lowerVal === '1') return true;
            if (lowerVal === 'false' || lowerVal === '0') return false;
            throw new Error('filter[termorobot] must be true, false, 1, or 0');
        }),
    search: z
        .string()
        .optional()
        .transform((val) => val?.trim() || undefined),
    'filter[diet_type]': z
        .enum(['MEAT', 'VEGETARIAN', 'VEGAN'], {
            invalid_type_error: 'Diet type must be one of: MEAT, VEGETARIAN, VEGAN',
        })
        .optional(),
    'filter[cuisine]': z
        .enum(['POLISH', 'ASIAN', 'MEXICAN', 'MIDDLE_EASTERN'], {
            invalid_type_error: 'Cuisine must be one of: POLISH, ASIAN, MEXICAN, MIDDLE_EASTERN',
        })
        .optional(),
    'filter[difficulty]': z
        .enum(['EASY', 'MEDIUM', 'HARD'], {
            invalid_type_error: 'Difficulty must be one of: EASY, MEDIUM, HARD',
        })
        .optional(),
    'filter[grill]': z
        .string()
        .optional()
        .transform((val) => {
            if (!val) return undefined;
            const lowerVal = val.toLowerCase().trim();
            if (lowerVal === 'true' || lowerVal === '1') return true;
            if (lowerVal === 'false' || lowerVal === '0') return false;
            throw new Error('filter[grill] must be true, false, 1, or 0');
        }),
});

/**
 * Parses query parameters from URL.
 */
function parseQueryParams(url: URL): Record<string, string> {
    const params: Record<string, string> = {};
    url.searchParams.forEach((value, key) => {
        params[key] = value;
    });
    return params;
}

/**
 * Creates a successful JSON response with the given data.
 */
function createSuccessResponse<T>(data: T, status = 200, extraHeaders?: Record<string, string>): Response {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json', ...extraHeaders },
    });
}

/**
 * Handles GET /recipes request.
 * Returns a paginated list of recipes for the authenticated user.
 * Supports 'owned' and 'my_recipes' views.
 *
 * @param req - The incoming HTTP request
 * @returns Response with PaginatedResponseDto<RecipeListItemDto> on success, or error response
 */
export async function handleGetRecipes(req: Request): Promise<Response> {
    try {
        logger.info('Handling GET /recipes request');

        // Get authenticated context (client + user)
        const { client, user } = await getAuthenticatedContext(req);

        // Parse and validate query parameters
        const url = new URL(req.url);
        const rawParams = parseQueryParams(url);

        const validationResult = getRecipesQuerySchema.safeParse(rawParams);

        if (!validationResult.success) {
            const errorDetails = validationResult.error.issues
                .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
                .join(', ');

            logger.warn('Invalid query parameters', {
                errors: errorDetails,
            });

            throw new ApplicationError(
                'VALIDATION_ERROR',
                `Invalid input: ${errorDetails}`
            );
        }

        const params = validationResult.data;

        // Call the service to get recipes
        const result: PaginatedResponseDto<RecipeListItemDto> = await getRecipes(
            client,
            {
                page: params.page,
                limit: params.limit,
                sortField: params.sort.field,
                sortDirection: params.sort.direction,
                view: params.view,
                requesterUserId: user.id,
                categoryId: params['filter[category_id]'],
                tags: params['filter[tags]'],
                search: params.search,
                termorobot: params['filter[termorobot]'],
                dietType: params['filter[diet_type]'],
                cuisine: params['filter[cuisine]'],
                difficulty: params['filter[difficulty]'],
                grill: params['filter[grill]'],
                isAdmin: user.app_metadata?.['app_role'] === 'admin',
            }
        );

        logger.info('GET /recipes completed successfully', {
            userId: user.id,
            view: params.view,
            totalItems: result.pagination.totalItems,
            page: result.pagination.currentPage,
        });

        return createSuccessResponse(result);
    } catch (error) {
        return handleError(error);
    }
}

/**
 * Validates and parses a recipe ID from URL path segment.
 *
 * @param recipeIdParam - The raw ID string from URL path
 * @returns The parsed recipe ID as a positive integer
 * @throws ApplicationError with VALIDATION_ERROR if ID is not a valid positive integer
 */
function parseAndValidateRecipeId(recipeIdParam: string): number {
    const recipeId = Number(recipeIdParam);

    if (!Number.isInteger(recipeId) || recipeId <= 0) {
        throw new ApplicationError(
            'VALIDATION_ERROR',
            `Invalid recipe ID: '${recipeIdParam}'. ID must be a positive integer.`
        );
    }

    return recipeId;
}

export function getRequestedVariant(req: Request): string | undefined {
    return new URL(req.url).searchParams.get('variant') ?? undefined;
}

/**
 * Handles GET /recipes/{id} request.
 * Returns detailed information about a single recipe for the authenticated user.
 *
 * @param req - The incoming HTTP request
 * @param recipeIdParam - The recipe ID extracted from the URL path
 * @returns Response with RecipeDetailDto on success, or error response
 */
/**
 * Handler for GET /recipes/{id}
 * Returns detailed information about a single recipe with proper access control.
 *
 * Access rules:
 * - User can access their own recipes regardless of visibility
 * - User can access PUBLIC recipes from other users
 * - Returns 403 if recipe is not PUBLIC and user is not the owner
 * - Returns 404 if recipe doesn't exist or is soft-deleted
 *
 * @param req - The incoming HTTP request
 * @param recipeIdParam - Recipe ID from URL path
 * @returns Response with RecipeDetailDto on success, or error response
 */
export async function handleGetRecipeById(
    req: Request,
    recipeIdParam: string
): Promise<Response> {
    try {
        logger.info('Handling GET /recipes/{id} request', {
            recipeIdParam,
        });

        // Validate recipe ID parameter
        const recipeId = parseAndValidateRecipeId(recipeIdParam);

        // Get authenticated context (client + user)
        const { client, user } = await getAuthenticatedContext(req);

        // Call the service to get recipe details with access control
        const result: RecipeDetailDto = await getRecipeById(
            client,
            recipeId,
            user.id,
            {
                variant: getRequestedVariant(req),
                isAdmin: getIsAdmin(req),
            },
        );

        // Wpis wejścia powstaje przed odpowiedzią (await); ?record_visit=false go pomija.
        await recordRecipeDetailVisitIfRequested(
            req,
            createServiceRoleClient,
            result.id,
            user.id,
        );

        logger.info('GET /recipes/{id} completed successfully', {
            userId: user.id,
            recipeId: result.id,
            recipeName: result.name,
        });

        return createSuccessResponse(result, 200, { 'Cache-Control': 'no-store' });
    } catch (error) {
        return handleError(error);
    }
}

/**
 * Creates a successful JSON response with 201 Created status.
 */
function createCreatedResponse<T>(data: T): Response {
    return new Response(JSON.stringify(data), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
    });
}

/**
 * Handles POST /recipes request.
 * Creates a new recipe for the authenticated user.
 *
 * @param req - The incoming HTTP request
 * @returns Response with RecipeDetailDto on success (201), or error response
 */
export async function handleCreateRecipe(req: Request): Promise<Response> {
    try {
        logger.info('Handling POST /recipes request');

        // Get authenticated context (client + user)
        const { client, user } = await getAuthenticatedContext(req);

        // Parse and validate request body
        let requestBody: unknown;
        try {
            requestBody = await req.json();
        } catch {
            throw new ApplicationError(
                'VALIDATION_ERROR',
                'Invalid JSON in request body'
            );
        }

        const validationResult = createRecipeSchema.safeParse(requestBody);

        if (!validationResult.success) {
            const errorDetails = validationResult.error.issues
                .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
                .join(', ');

            logger.warn('Invalid request body for POST /recipes', {
                errors: errorDetails,
            });

            throw new ApplicationError(
                'VALIDATION_ERROR',
                `Invalid input: ${errorDetails}`
            );
        }

        const validatedData = validationResult.data;

        // Prepare input for the service
        const createRecipeInput: CreateRecipeInput = {
            name: validatedData.name,
            description: validatedData.description,
            category_id: validatedData.category_id,
            ingredients_raw: validatedData.ingredients_raw,
            steps_raw: validatedData.steps_raw,
            tips_raw: validatedData.tips_raw,
            tags: validatedData.tags,
            visibility: validatedData.visibility,
            servings: validatedData.servings,
            is_termorobot: validatedData.is_termorobot,
            prep_time_minutes: validatedData.prep_time_minutes,
            total_time_minutes: validatedData.total_time_minutes,
            diet_type: validatedData.diet_type,
            cuisine: validatedData.cuisine,
            difficulty: validatedData.difficulty,
            is_grill: validatedData.is_grill,
            is_air_fryer: validatedData.is_air_fryer,
        };

        // Call the service to create the recipe
        const result: RecipeDetailDto = await createRecipe(
            createServiceRoleClient(),
            user.id,
            createRecipeInput
        );

        logger.info('POST /recipes completed successfully', {
            userId: user.id,
            recipeId: result.id,
            recipeName: result.name,
            tagsCount: result.tags.length,
        });

        return createCreatedResponse(result);
    } catch (error) {
        return handleError(error);
    }
}

/**
 * Handles PUT /recipes/{id} request.
 * Updates an existing recipe for the authenticated user.
 *
 * @param req - The incoming HTTP request
 * @param recipeIdParam - The recipe ID extracted from the URL path
 * @returns Response with RecipeDetailDto on success (200), or error response
 */
export async function handleUpdateRecipe(
    req: Request,
    recipeIdParam: string
): Promise<Response> {
    try {
        logger.info('Handling PUT /recipes/{id} request', {
            recipeIdParam,
        });

        // Validate recipe ID parameter
        const recipeId = parseAndValidateRecipeId(recipeIdParam);

        // Get authenticated context (client + user)
        const { client, user } = await getAuthenticatedContext(req);

        // Parse and validate request body
        let requestBody: unknown;
        try {
            requestBody = await req.json();
        } catch {
            throw new ApplicationError(
                'VALIDATION_ERROR',
                'Invalid JSON in request body'
            );
        }

        const validationResult = updateRecipeSchema.safeParse(requestBody);

        if (!validationResult.success) {
            const errorDetails = validationResult.error.issues
                .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
                .join(', ');

            logger.warn('Invalid request body for PUT /recipes/{id}', {
                recipeId,
                errors: errorDetails,
            });

            throw new ApplicationError(
                'VALIDATION_ERROR',
                `Invalid input: ${errorDetails}`
            );
        }

        const validatedData = validationResult.data;

        // Prepare input for the service
        const updateRecipeInput: UpdateRecipeInput = {
            name: validatedData.name,
            description: validatedData.description,
            category_id: validatedData.category_id,
            ingredients_raw: validatedData.ingredients_raw,
            steps_raw: validatedData.steps_raw,
            tips_raw: validatedData.tips_raw,
            tags: validatedData.tags,
            visibility: validatedData.visibility,
            image_path: validatedData.image_path,
            image_origin: validatedData.image_origin,
            servings: validatedData.servings,
            is_termorobot: validatedData.is_termorobot,
            prep_time_minutes: validatedData.prep_time_minutes,
            total_time_minutes: validatedData.total_time_minutes,
            diet_type: validatedData.diet_type,
            cuisine: validatedData.cuisine,
            difficulty: validatedData.difficulty,
            is_grill: validatedData.is_grill,
            is_air_fryer: validatedData.is_air_fryer,
        };

        // Call the service to update the recipe
        const result: RecipeDetailDto = await updateRecipe(
            createServiceRoleClient(),
            recipeId,
            user.id,
            updateRecipeInput
        );

        logger.info('PUT /recipes/{id} completed successfully', {
            userId: user.id,
            recipeId: result.id,
            recipeName: result.name,
            tagsCount: result.tags.length,
        });

        return createSuccessResponse(result);
    } catch (error) {
        return handleError(error);
    }
}

/**
 * Handles POST /recipes/import request.
 * Creates a new recipe from a raw text block for the authenticated user.
 * The server parses the text to extract the recipe name, ingredients, and steps.
 *
 * @param req - The incoming HTTP request
 * @returns Response with RecipeDetailDto on success (201), or error response
 */
export async function handleImportRecipe(req: Request): Promise<Response> {
    try {
        logger.info('Handling POST /recipes/import request');

        // Get authenticated context (client + user)
        const { client, user } = await getAuthenticatedContext(req);

        // Parse and validate request body
        let requestBody: unknown;
        try {
            requestBody = await req.json();
        } catch {
            throw new ApplicationError(
                'VALIDATION_ERROR',
                'Invalid JSON in request body'
            );
        }

        const validationResult = importRecipeSchema.safeParse(requestBody);

        if (!validationResult.success) {
            const errorDetails = validationResult.error.issues
                .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
                .join(', ');

            logger.warn('Invalid request body for POST /recipes/import', {
                errors: errorDetails,
            });

            throw new ApplicationError(
                'VALIDATION_ERROR',
                `Invalid input: ${errorDetails}`
            );
        }

        const validatedData = validationResult.data;

        // Call the service to import the recipe
        const result: RecipeDetailDto = await importRecipeFromText(
            client,
            user.id,
            validatedData.raw_text
        );

        logger.info('POST /recipes/import completed successfully', {
            userId: user.id,
            recipeId: result.id,
            recipeName: result.name,
        });

        return createCreatedResponse(result);
    } catch (error) {
        return handleError(error);
    }
}

/**
 * Handles DELETE /recipes/{id} request.
 * Soft-deletes an existing recipe for the authenticated user.
 *
 * @param req - The incoming HTTP request
 * @param recipeIdParam - The recipe ID extracted from the URL path
 * @returns Response with 204 No Content on success, or error response
 */
export async function handleDeleteRecipe(
    req: Request,
    recipeIdParam: string
): Promise<Response> {
    try {
        logger.info('Handling DELETE /recipes/{id} request', {
            recipeIdParam,
        });

        // Validate recipe ID parameter
        const recipeId = parseAndValidateRecipeId(recipeIdParam);

        // Get authenticated context (client + user)
        const { client, user } = await getAuthenticatedContext(req);

        // Call the service to delete the recipe (soft delete)
        await deleteRecipe(createServiceRoleClient(), recipeId, user.id);

        logger.info('DELETE /recipes/{id} completed successfully', {
            userId: user.id,
            recipeId,
        });

        // Return 204 No Content for successful deletion
        return new Response(null, {
            status: 204,
        });
    } catch (error) {
        return handleError(error);
    }
}

/**
 * Handles PUT /recipes/{id}/collections request.
 * Atomically sets the target list of collections for a recipe.
 * 
 * This is an idempotent operation that:
 * - Accepts an array of collection IDs (can be empty)
 * - Validates all collections exist and belong to the authenticated user
 * - Computes the diff (added/removed) from the current state
 * - Updates the recipe_collections junction table atomically
 * - Returns the final state with diff information
 *
 * Validation:
 * - Recipe ID must be a positive integer
 * - collection_ids must be an array of unique positive integers
 * - Maximum 200 collections per request
 * - Recipe must exist, not be soft-deleted, and be accessible by user
 * - All collection IDs must exist and belong to the authenticated user
 *
 * @param req - The incoming HTTP request
 * @param recipeIdParam - The recipe ID extracted from the URL path
 * @returns Response with SetRecipeCollectionsResponseDto on success (200), or error response
 */
export async function handleSetRecipeCollections(
    req: Request,
    recipeIdParam: string
): Promise<Response> {
    try {
        logger.info('Handling PUT /recipes/{id}/collections request', {
            recipeIdParam,
        });

        // Validate recipe ID parameter
        const recipeId = parseAndValidateRecipeId(recipeIdParam);

        // Get authenticated context (client + user)
        const { client, user } = await getAuthenticatedContext(req);

        // Parse and validate request body
        let requestBody: unknown;
        try {
            requestBody = await req.json();
        } catch {
            throw new ApplicationError(
                'VALIDATION_ERROR',
                'Invalid JSON in request body'
            );
        }

        const validationResult = setRecipeCollectionsSchema.safeParse(requestBody);

        if (!validationResult.success) {
            const errorDetails = validationResult.error.issues
                .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
                .join(', ');

            logger.warn('Invalid request body for PUT /recipes/{id}/collections', {
                recipeId,
                errors: errorDetails,
            });

            throw new ApplicationError(
                'VALIDATION_ERROR',
                `Invalid input: ${errorDetails}`
            );
        }

        const { collection_ids } = validationResult.data;

        // Call the service to set recipe collections
        const result: SetRecipeCollectionsResult = await setRecipeCollections(client, {
            recipeId,
            collectionIds: collection_ids,
            requesterUserId: user.id,
        });

        logger.info('PUT /recipes/{id}/collections completed successfully', {
            userId: user.id,
            recipeId,
            collectionCount: result.collection_ids.length,
            addedCount: result.added_ids.length,
            removedCount: result.removed_ids.length,
        });

        return createSuccessResponse(result);
    } catch (error) {
        return handleError(error);
    }
}

/**
 * Handles PUT /recipes/{id}/flags request.
 * Updates one or both personal recipe flags and returns the complete state.
 */
export async function handleSetRecipeFlags(
    req: Request,
    recipeIdParam: string
): Promise<Response> {
    try {
        logger.info('Handling PUT /recipes/{id}/flags request', {
            recipeIdParam,
        });

        const recipeId = parseAndValidateRecipeId(recipeIdParam);
        const { client, user } = await getAuthenticatedContext(req);

        let requestBody: unknown;
        try {
            requestBody = await req.json();
        } catch {
            throw new ApplicationError('VALIDATION_ERROR', 'Invalid JSON in request body');
        }

        const validationResult = setRecipeFlagsSchema.safeParse(requestBody);

        if (!validationResult.success) {
            const errorDetails = validationResult.error.issues
                .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
                .join(', ');

            logger.warn('Invalid request body for PUT /recipes/{id}/flags', {
                recipeId,
                errors: errorDetails,
            });
            throw new ApplicationError('VALIDATION_ERROR', `Invalid input: ${errorDetails}`);
        }

        const { is_favorite, is_want_to_try } = validationResult.data;
        const result = await setRecipeFlags(client, {
            recipeId,
            isFavorite: is_favorite,
            isWantToTry: is_want_to_try,
        } satisfies SetRecipeFlagsInput);

        logger.info('PUT /recipes/{id}/flags completed successfully', {
            userId: user.id,
            recipeId: result.recipe_id,
        });

        return createSuccessResponse(result);
    } catch (error) {
        return handleError(error);
    }
}

/**
 * Handles PUT /recipes/{id}/rating.
 * Sets, changes, or removes the authenticated user's rating of a public recipe.
 */
export async function handleSetRecipeRating(
    req: Request,
    recipeIdParam: string
): Promise<Response> {
    try {
        const recipeId = parseAndValidateRecipeId(recipeIdParam);
        const { client, user } = await getAuthenticatedContext(req);

        let requestBody: unknown;
        try {
            requestBody = await req.json();
        } catch {
            throw new ApplicationError('VALIDATION_ERROR', 'Invalid JSON in request body');
        }

        const validationResult = setRecipeRatingSchema.safeParse(requestBody);
        if (!validationResult.success) {
            const errorDetails = validationResult.error.issues
                .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
                .join(', ');
            logger.warn('Invalid request body for PUT /recipes/{id}/rating', {
                recipeId,
                errors: errorDetails,
            });
            throw new ApplicationError('VALIDATION_ERROR', `Invalid input: ${errorDetails}`);
        }

        const result = await setRecipeRating(client, {
            recipeId,
            rating: validationResult.data.rating,
        } satisfies SetRecipeRatingInput);

        logger.info('PUT /recipes/{id}/rating completed successfully', {
            userId: user.id,
            recipeId,
        });
        return createSuccessResponse(result);
    } catch (error) {
        return handleError(error);
    }
}

/** Handles PUT /recipes/{id}/note. */
export async function handleSetRecipeNote(
    req: Request,
    recipeIdParam: string
): Promise<Response> {
    try {
        const recipeId = parseAndValidateRecipeId(recipeIdParam);
        const { client, user } = await getAuthenticatedContext(req);

        let requestBody: unknown;
        try {
            requestBody = await req.json();
        } catch {
            throw new ApplicationError('VALIDATION_ERROR', 'Invalid JSON in request body');
        }

        const validationResult = setRecipeNoteSchema.safeParse(requestBody);
        if (!validationResult.success) {
            const errorDetails = validationResult.error.issues
                .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
                .join(', ');
            throw new ApplicationError('VALIDATION_ERROR', `Invalid input: ${errorDetails}`);
        }

        const result = await setRecipeNote(client, {
            recipeId,
            note: validationResult.data.note,
        } satisfies SetRecipeNoteInput);

        logger.info('PUT /recipes/{id}/note completed successfully', {
            userId: user.id,
            recipeId,
            noteLength: result.note === null ? 0 : Array.from(result.note).length,
        });
        return createSuccessResponse(result, 200, { 'Cache-Control': 'no-store' });
    } catch (error) {
        return handleError(error);
    }
}

/**
 * Handles POST /recipes/{id}/image request.
 * Uploads or replaces a recipe image for the authenticated user.
 * Accepts multipart/form-data with a 'file' field containing the image.
 *
 * Validation:
 * - Recipe ID must be a positive integer
 * - Content-Type must be multipart/form-data
 * - File field must be present
 * - File MIME type must be image/png, image/jpeg, or image/webp
 * - File size must not exceed 10 MB
 *
 * @param req - The incoming HTTP request
 * @param recipeIdParam - The recipe ID extracted from the URL path
 * @returns Response with UploadRecipeImageResponseDto on success (200), or error response
 */
export async function handleUploadRecipeImage(
    req: Request,
    recipeIdParam: string
): Promise<Response> {
    try {
        logger.info('Handling POST /recipes/{id}/image request', {
            recipeIdParam,
        });

        // Validate recipe ID parameter
        const recipeId = parseAndValidateRecipeId(recipeIdParam);

        // Get authenticated context (client + user)
        const { client, user } = await getAuthenticatedContext(req);

        // Check Content-Type header
        const contentType = req.headers.get('Content-Type');
        if (!contentType || !contentType.includes('multipart/form-data')) {
            logger.warn('Invalid Content-Type for image upload', {
                contentType,
            });
            throw new ApplicationError(
                'VALIDATION_ERROR',
                'Content-Type must be multipart/form-data'
            );
        }

        // Parse FormData
        let formData: FormData;
        try {
            formData = await req.formData();
        } catch (error) {
            logger.warn('Failed to parse FormData', {
                error: error instanceof Error ? error.message : 'Unknown error',
            });
            throw new ApplicationError(
                'VALIDATION_ERROR',
                'Failed to parse multipart/form-data'
            );
        }

        // Extract file from FormData
        const file = formData.get('file');

        if (!file) {
            logger.warn('Missing file in FormData');
            throw new ApplicationError(
                'VALIDATION_ERROR',
                'File field is required'
            );
        }

        if (!(file instanceof File)) {
            logger.warn('File field is not a File object', {
                fileType: typeof file,
            });
            throw new ApplicationError(
                'VALIDATION_ERROR',
                'File field must contain a valid file'
            );
        }

        const sourceValue = formData.get('source');
        if (sourceValue !== null && sourceValue !== 'manual' && sourceValue !== 'generator') {
            throw new ApplicationError('VALIDATION_ERROR', 'Invalid image source');
        }
        const source = sourceValue === 'generator' ? 'generator' : 'manual';
        const originValue = formData.get('origin');
        const origin = imageOriginSchema.safeParse(originValue).success
            ? originValue as RecipeImageOrigin
            : null;
        if (source === 'manual' && !origin) {
            throw new ApplicationError('VALIDATION_ERROR', 'Image origin is required');
        }

        // Validate file MIME type
        if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type)) {
            logger.warn('Invalid file MIME type', {
                mimeType: file.type,
                allowedTypes: ALLOWED_IMAGE_MIME_TYPES,
            });
            throw new ApplicationError(
                'VALIDATION_ERROR',
                `Invalid file type. Allowed types: ${ALLOWED_IMAGE_MIME_TYPES.join(', ')}`
            );
        }

        // Validate file size
        if (file.size > MAX_IMAGE_SIZE) {
            logger.warn('File size exceeds limit', {
                fileSize: file.size,
                maxSize: MAX_IMAGE_SIZE,
            });
            throw new ApplicationError(
                'VALIDATION_ERROR',
                `File size exceeds maximum allowed size of ${MAX_IMAGE_SIZE / 1024 / 1024} MB`
            );
        }

        logger.info('File validation passed', {
            fileName: file.name,
            fileSize: file.size,
            mimeType: file.type,
        });

        // Call the service to upload the image
        const result: UploadRecipeImageResponseDto = await uploadRecipeImage(
            client,
            {
                recipeId,
                userId: user.id,
                file,
                origin: origin ?? 'full_visualization',
                source,
            }
        );

        logger.info('POST /recipes/{id}/image completed successfully', {
            userId: user.id,
            recipeId: result.id,
            imagePath: result.image_path,
        });

        return createSuccessResponse(result);
    } catch (error) {
        return handleError(error);
    }
}

/**
 * Checks if the URL path matches /recipes/import.
 *
 * @param url - The URL object to check
 * @returns True if the path is /recipes/import, false otherwise
 */
function isImportPath(url: URL): boolean {
    const pathname = url.pathname;
    return /\/recipes\/import\/?$/.test(pathname);
}

/**
 * Extracts the recipe ID from a URL path if it matches /recipes/{id}/image pattern.
 * Returns null if the path doesn't match the pattern.
 *
 * @param url - The URL object to extract path from
 * @returns The recipe ID string if present, null otherwise
 */
function extractRecipeIdFromImagePath(url: URL): string | null {
    // Match pattern: /recipes/{id}/image where id is captured
    // This handles both local (/recipes/123/image) and deployed (/functions/v1/recipes/123/image) paths
    const pathname = url.pathname;
    const imagePathMatch = pathname.match(/\/recipes\/([^/]+)\/image\/?$/);

    if (imagePathMatch && imagePathMatch[1]) {
        return imagePathMatch[1];
    }

    return null;
}

/**
 * Extracts the recipe ID from /recipes/{id}/collections path.
 * Used to route PUT /recipes/{id}/collections requests.
 */
function extractRecipeIdFromCollectionsPath(url: URL): string | null {
    // Match pattern: /recipes/{id}/collections where id is captured
    // This handles both local (/recipes/123/collections) and deployed (/functions/v1/recipes/123/collections) paths
    const pathname = url.pathname;
    const collectionsPathMatch = pathname.match(/\/recipes\/([^/]+)\/collections\/?$/);

    if (collectionsPathMatch && collectionsPathMatch[1]) {
        return collectionsPathMatch[1];
    }

    return null;
}

/**
 * Extracts the recipe ID from /recipes/{id}/flags path.
 */
function extractRecipeIdFromFlagsPath(url: URL): string | null {
    const flagsPathMatch = url.pathname.match(/\/recipes\/([^/]+)\/flags\/?$/);

    if (flagsPathMatch && flagsPathMatch[1]) {
        return flagsPathMatch[1];
    }

    return null;
}

/** Extracts the recipe ID from /recipes/{id}/rating. */
function extractRecipeIdFromRatingPath(url: URL): string | null {
    const ratingPathMatch = url.pathname.match(/\/recipes\/([^/]+)\/rating\/?$/);

    if (ratingPathMatch && ratingPathMatch[1]) {
        return ratingPathMatch[1];
    }

    return null;
}

/** Extracts the recipe ID from /recipes/{id}/note. */
function extractRecipeIdFromNotePath(url: URL): string | null {
    const match = url.pathname.match(/\/recipes\/([^/]+)\/note\/?$/);
    return match?.[1] ?? null;
}

/**
 * Extracts the recipe ID from /recipes/{id}/normalized-ingredients path.
 * Used to route GET /recipes/{id}/normalized-ingredients requests.
 */
/**
 * Extracts recipe ID from /recipes/{id}/normalized-ingredients/refresh path.
 * @param url - The request URL
 * @returns Recipe ID string if path matches, null otherwise
 */
function extractRecipeIdFromNormalizedIngredientsRefreshPath(url: URL): string | null {
    // Match pattern: /recipes/{id}/normalized-ingredients/refresh where id is captured
    // This handles both local (/recipes/123/normalized-ingredients/refresh) and deployed (/functions/v1/recipes/123/normalized-ingredients/refresh) paths
    const pathname = url.pathname;
    const refreshPathMatch = pathname.match(/\/recipes\/([^/]+)\/normalized-ingredients\/refresh\/?$/);

    if (refreshPathMatch && refreshPathMatch[1]) {
        return refreshPathMatch[1];
    }

    return null;
}

/**
 * Extracts recipe ID from /recipes/{id}/normalized-ingredients path.
 * @param url - The request URL
 * @returns Recipe ID string if path matches, null otherwise
 */
function extractRecipeIdFromNormalizedIngredientsPath(url: URL): string | null {
    // Match pattern: /recipes/{id}/normalized-ingredients where id is captured
    // This handles both local (/recipes/123/normalized-ingredients) and deployed (/functions/v1/recipes/123/normalized-ingredients) paths
    const pathname = url.pathname;
    const normalizedIngredientsPathMatch = pathname.match(/\/recipes\/([^/]+)\/normalized-ingredients\/?$/);

    if (normalizedIngredientsPathMatch && normalizedIngredientsPathMatch[1]) {
        return normalizedIngredientsPathMatch[1];
    }

    return null;
}

/**
 * Handles DELETE /recipes/{id}/image request.
 * Removes the image from a recipe by setting image_path to NULL.
 * Also performs best-effort deletion of the image file from Storage.
 *
 * @param req - The incoming HTTP request
 * @param recipeIdParam - The recipe ID extracted from the URL path
 * @returns Response with 204 No Content on success, or error response
 */
export async function handleDeleteRecipeImage(
    req: Request,
    recipeIdParam: string
): Promise<Response> {
    try {
        logger.info('Handling DELETE /recipes/{id}/image request', {
            recipeIdParam,
        });

        // Validate recipe ID parameter
        const recipeId = parseAndValidateRecipeId(recipeIdParam);

        // Get authenticated context (client + user)
        const { client, user } = await getAuthenticatedContext(req);

        // Call the service to delete the recipe image
        await deleteRecipeImage(client, { recipeId, userId: user.id });

        logger.info('DELETE /recipes/{id}/image completed successfully', {
            userId: user.id,
            recipeId,
        });

        // Return 204 No Content for successful deletion
        return new Response(null, {
            status: 204,
        });
    } catch (error) {
        return handleError(error);
    }
}

export async function handleRestoreRecipeImage(
    req: Request,
    recipeIdParam: string,
): Promise<Response> {
    try {
        const recipeId = parseAndValidateRecipeId(recipeIdParam);
        const { client, user } = await getAuthenticatedContext(req);
        return createSuccessResponse(await restoreRecipeImage(client, {
            recipeId,
            userId: user.id,
        }));
    } catch (error) {
        return handleError(error);
    }
}

/**
 * Handles GET /recipes/feed request.
 * Returns cursor-based paginated list of recipes for the authenticated user.
 * Supports all filters and views from GET /recipes, plus cursor-based pagination.
 *
 * @param req - The incoming HTTP request
 * @returns Response with CursorPaginatedResponseDto<RecipeListItemDto> on success, or error response
 */
export async function handleGetRecipesFeed(req: Request): Promise<Response> {
    try {
        logger.info('Handling GET /recipes/feed request');

        // Get authenticated context (client + user)
        const { client, user } = await getAuthenticatedContext(req);

        // Parse and validate query parameters
        const url = new URL(req.url);
        const rawParams = parseQueryParams(url);

        const validationResult = getRecipesFeedQuerySchema.safeParse(rawParams);

        if (!validationResult.success) {
            const errorDetails = validationResult.error.issues
                .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
                .join(', ');

            logger.warn('Invalid query parameters for GET /recipes/feed', {
                errors: errorDetails,
            });

            throw new ApplicationError(
                'VALIDATION_ERROR',
                `Invalid input: ${errorDetails}`
            );
        }

        const params = validationResult.data;

        logger.info('Query parameters validated', {
            userId: user.id,
            view: params.view,
            hasSearch: params.search !== undefined,
            hasCursor: params.cursor !== undefined,
            limit: params.limit,
            sort: `${params.sort.field}.${params.sort.direction}`,
        });

        // Call the service to get recipes feed
        const result = await getRecipesFeed(client, {
            cursor: params.cursor,
            limit: params.limit,
            sortField: params.sort.field,
            sortDirection: params.sort.direction,
            view: params.view,
            requesterUserId: user.id,
            categoryId: params['filter[category_id]'],
            tags: params['filter[tags]'],
            search: params.search,
            termorobot: params['filter[termorobot]'],
            dietType: params['filter[diet_type]'],
            cuisine: params['filter[cuisine]'],
            difficulty: params['filter[difficulty]'],
            grill: params['filter[grill]'],
            isAdmin: user.app_metadata?.['app_role'] === 'admin',
        });

        logger.info('GET /recipes/feed completed successfully', {
            userId: user.id,
            view: params.view,
            recipesCount: result.data.length,
            hasMore: result.pageInfo.hasMore,
        });

        return createSuccessResponse(result);
    } catch (error) {
        return handleError(error);
    }
}

/** Zależności handlera GET /recipes/recently-visited (podmieniane w testach). */
export interface RecentlyVisitedHandlerDeps {
    authenticate: typeof getAuthenticatedContext;
    isAdmin: (req: Request) => boolean;
    load: typeof getRecentlyVisitedRecipes;
}

const defaultRecentlyVisitedDeps: RecentlyVisitedHandlerDeps = {
    authenticate: getAuthenticatedContext,
    isAdmin: getIsAdmin,
    load: getRecentlyVisitedRecipes,
};

/**
 * Handles GET /recipes/recently-visited request.
 * Zwraca do 4 ostatnio i do 4 najczęściej odwiedzonych przepisów zalogowanego
 * użytkownika. Identyfikator użytkownika pochodzi wyłącznie z JWT; parametry
 * query są ignorowane.
 *
 * @param req - The incoming HTTP request
 * @param deps - Zależności (domyślnie produkcyjne)
 * @returns Response with RecentlyVisitedRecipesResponseDto (Cache-Control: no-store)
 */
export async function handleGetRecentlyVisited(
    req: Request,
    deps: RecentlyVisitedHandlerDeps = defaultRecentlyVisitedDeps,
): Promise<Response> {
    try {
        logger.info('Handling GET /recipes/recently-visited request');

        const { client, user } = await deps.authenticate(req);
        const isAdmin = deps.isAdmin(req);

        const result = await deps.load(client, { userId: user.id, isAdmin });

        logger.info('GET /recipes/recently-visited completed successfully', {
            userId: user.id,
            recentCount: result.recent.length,
            frequentCount: result.frequent.length,
        });

        return createSuccessResponse(result, 200, { 'Cache-Control': 'no-store' });
    } catch (error) {
        return handleError(error);
    }
}

/**
 * Extracts the recipe ID from a URL path if it matches /recipes/{id} pattern.
 * Returns null if the path doesn't match the pattern or is the base /recipes path.
 *
 * @param url - The URL object to extract path from
 * @returns The recipe ID string if present, null otherwise
 */
function extractRecipeIdFromPath(url: URL): string | null {
    // Get the pathname and extract the part after /recipes/
    // Expected format: /functions/v1/recipes or /functions/v1/recipes/{id}
    const pathname = url.pathname;

    // Match pattern: /recipes/{id} where id is captured
    // This handles both local (/recipes/123) and deployed (/functions/v1/recipes/123) paths
    const recipeIdMatch = pathname.match(/\/recipes\/([^/]+)$/);

    if (recipeIdMatch && recipeIdMatch[1]) {
        return recipeIdMatch[1];
    }

    return null;
}

/**
 * Handler for GET /recipes/{id}/normalized-ingredients
 * Returns normalized ingredients for a recipe along with generation status.
 *
 * Access rules:
 * - Only recipe owner can access normalized ingredients (enforced by RLS)
 * - Respects soft-delete (deleted_at IS NULL)
 * - Returns empty items array when status is PENDING or FAILED
 *
 * Response structure:
 * - recipe_id: number
 * - status: 'PENDING' | 'READY' | 'FAILED'
 * - updated_at: string | null (timestamp of last successful normalization)
 * - items: Array of {amount, unit, name} objects (empty if not READY)
 *
 * @param req - The incoming HTTP request
 * @param recipeIdParam - Recipe ID from URL path
 * @returns Response with GetRecipeNormalizedIngredientsResponseDto on success, or error response
 */
export async function handleGetRecipeNormalizedIngredients(
    req: Request,
    recipeIdParam: string
): Promise<Response> {
    try {
        logger.info('Handling GET /recipes/{id}/normalized-ingredients request', {
            recipeIdParam,
        });

        // Validate recipe ID parameter
        const recipeId = parseAndValidateRecipeId(recipeIdParam);

        // Get authenticated context (client + user)
        const { client, user } = await getAuthenticatedContext(req);

        logger.info('Fetching normalized ingredients for recipe', {
            recipeId,
            userId: user.id,
        });

        // Call service layer to fetch normalized ingredients
        const result = await getRecipeNormalizedIngredients(client, recipeId, user.id);

        logger.info('Successfully fetched normalized ingredients', {
            recipeId,
            status: result.status,
            itemsCount: result.items.length,
        });

        // Return 200 OK with DTO
        return new Response(JSON.stringify(result), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (error) {
        return handleError(error);
    }
}

/**
 * Handler for POST /recipes/{id}/normalized-ingredients/refresh
 * 
 * Manually enqueues a normalization refresh job for a recipe's ingredients.
 * This is a dev/test endpoint for triggering re-normalization without modifying the recipe.
 * 
 * The operation is asynchronous - it enqueues a job for worker processing and returns immediately.
 * 
 * @param req - The incoming HTTP request (requires JWT authentication)
 * @param recipeIdParam - Recipe ID from URL path parameter
 * @returns 202 Accepted with { recipe_id, status: 'PENDING' }
 * @throws 400 Bad Request if recipe ID is invalid
 * @throws 401 Unauthorized if not authenticated
 * @throws 404 Not Found if recipe doesn't exist, is deleted, or user doesn't own it
 * @throws 500 Internal Server Error on database errors
 */
export async function handlePostRecipeNormalizedIngredientsRefresh(
    req: Request,
    recipeIdParam: string
): Promise<Response> {
    try {
        logger.info('Handling POST /recipes/{id}/normalized-ingredients/refresh request', {
            recipeIdParam,
        });

        // Validate recipe ID parameter (guard clause)
        const recipeId = parseAndValidateRecipeId(recipeIdParam);

        // Get authenticated context (client + user) - throws 401 if not authenticated
        const { client, user } = await getAuthenticatedContext(req);

        logger.info('Enqueuing normalized ingredients refresh', {
            recipeId,
            userId: user.id,
        });

        // Call service layer to enqueue refresh job
        const result = await enqueueRecipeNormalizedIngredientsRefresh(
            client,
            recipeId,
            user.id
        );

        logger.info('Successfully enqueued normalized ingredients refresh', {
            recipeId,
            userId: user.id,
            status: result.status,
        });

        // Return 202 Accepted (async operation enqueued)
        return new Response(JSON.stringify(result), {
            status: 202,
            headers: { 'Content-Type': 'application/json' },
        });
    } catch (error) {
        return handleError(error);
    }
}

export const createVariantSchema = z.object({
    variant_name: z.string().min(1).max(150).transform((value) => value.trim()),
    source_recipe_id: z.number().int().positive().nullable().optional(),
}).strict();
const familySchema = z.object({
    name: z.string().min(1).max(150).optional(),
    visibility: z.enum(['PRIVATE', 'SHARED', 'PUBLIC']).optional(),
}).strict();
export const reorderSchema = z.object({
    recipe_ids: z.array(z.number().int().positive()),
}).strict();
export const variantNameSchema = z.object({ variant_name: z.string().min(1).max(150).transform((value) => value.trim()) }).strict();
export const createAiRecipeVariantSchema = z.object({
    variant_name: z.string().min(1).max(150).transform((value) => value.trim()),
    family_name: z.string().min(1).max(150).transform((value) => value.trim()).nullable(),
    visibility: z.enum(['PRIVATE', 'SHARED', 'PUBLIC']),
    description: z.string().nullable().transform((value) => value?.trim() || null),
    ingredients_raw: z.string().min(1).transform((value) => value.trim()),
    steps_raw: z.string().min(1).transform((value) => value.trim()),
    tags: z.array(z.string().min(1).max(50).transform((value) => value.trim())).max(20).default([]),
    tips_raw: z.string().optional().transform((value) => value?.trim() || null),
    category_id: z.number().int().positive().nullable(),
    servings: z.number().int().min(1).max(99).nullable(),
    prep_time_minutes: z.number().int().min(0).max(999).nullable(),
    total_time_minutes: z.number().int().min(0).max(999).nullable(),
    diet_type: z.enum(['MEAT', 'VEGETARIAN', 'VEGAN']).nullable(),
    cuisine: z.enum([
        'AFRICAN', 'AMERICAN', 'ASIAN', 'BALKAN', 'BRAZILIAN', 'BRITISH',
        'CARIBBEAN', 'CHINESE', 'FRENCH', 'GERMAN', 'GREEK', 'INDIAN',
        'ITALIAN', 'JAPANESE', 'KOREAN', 'MEDITERRANEAN', 'MEXICAN',
        'MIDDLE_EASTERN', 'POLISH', 'RUSSIAN', 'SCANDINAVIAN', 'SPANISH',
        'THAI', 'TURKISH', 'VIETNAMESE',
    ]).nullable(),
    difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).nullable(),
    is_termorobot: z.boolean(),
    is_grill: z.boolean(),
    is_air_fryer: z.boolean().optional().default(false),
    instruction: z.string().max(500).nullable().optional(),
}).strip().refine(
    (data) => data.total_time_minutes === null
        || data.prep_time_minutes === null
        || data.total_time_minutes >= data.prep_time_minutes,
    { message: 'Total time must be greater than or equal to preparation time', path: ['total_time_minutes'] },
);

async function getVariantContext(req: Request) {
    const context = await getAuthenticatedContext(req);
    // RPC wariantów mają EXECUTE wyłącznie dla service_role; user_id pochodzi z zweryfikowanego JWT.
    return { ...context, client: createServiceRoleClient(), isAdmin: getIsAdmin(req) };
}

function jsonBodyError(result: z.SafeParseError<unknown>): never {
    throw new ApplicationError('VALIDATION_ERROR', result.error.issues.map((issue) => issue.message).join(', '));
}

export async function handleListRecipeVariants(req: Request, recipeIdParam: string): Promise<Response> {
    try {
        const recipeId = parseAndValidateRecipeId(recipeIdParam);
        const { client, user, isAdmin } = await getVariantContext(req);
        return createSuccessResponse(await listRecipeVariants(client, recipeId, user.id, isAdmin));
    } catch (error) { return handleError(error); }
}

export async function handleCreateRecipeVariant(req: Request, recipeIdParam: string): Promise<Response> {
    try {
        const recipeId = parseAndValidateRecipeId(recipeIdParam);
        const { client, user, isAdmin } = await getVariantContext(req);
        const parsed = createVariantSchema.safeParse(await req.json());
        if (!parsed.success) jsonBodyError(parsed);
        const result = await createRecipeVariant(client, recipeId, user.id, parsed.data.variant_name, parsed.data.source_recipe_id ?? null, isAdmin);
        return createCreatedResponse(result);
    } catch (error) { return handleError(error); }
}

export async function handleCreateAiRecipeVariant(req: Request, recipeIdParam: string): Promise<Response> {
    try {
        const recipeId = parseAndValidateRecipeId(recipeIdParam);
        const { client, user, isAdmin } = await getVariantContext(req);
        let body: unknown;
        try {
            body = await req.json();
        } catch {
            throw new ApplicationError('VALIDATION_ERROR', 'Invalid JSON in request body');
        }
        const parsed = createAiRecipeVariantSchema.safeParse(body);
        if (!parsed.success) jsonBodyError(parsed);
        const createdRecipeId = await createAiRecipeVariant(client, recipeId, user.id, {
            variantName: parsed.data.variant_name,
            familyName: parsed.data.family_name,
            visibility: parsed.data.visibility,
            description: parsed.data.description,
            ingredientsRaw: parsed.data.ingredients_raw,
            stepsRaw: parsed.data.steps_raw,
            tags: parsed.data.tags,
            tipsRaw: parsed.data.tips_raw ?? null,
            categoryId: parsed.data.category_id,
            servings: parsed.data.servings,
            prepTimeMinutes: parsed.data.prep_time_minutes,
            totalTimeMinutes: parsed.data.total_time_minutes,
            dietType: parsed.data.diet_type,
            cuisine: parsed.data.cuisine,
            difficulty: parsed.data.difficulty,
            isTermorobot: parsed.data.is_termorobot,
            isGrill: parsed.data.is_grill,
            isAirFryer: parsed.data.is_air_fryer,
            instruction: parsed.data.instruction ?? null,
        }, isAdmin);
        const recipe = await getRecipeById(client, createdRecipeId, user.id, { isAdmin });
        return createCreatedResponse({ recipe_id: createdRecipeId, recipe });
    } catch (error) {
        return handleError(error);
    }
}

export async function handleRenameRecipeVariant(req: Request, recipeIdParam: string): Promise<Response> {
    try {
        const recipeId = parseAndValidateRecipeId(recipeIdParam);
        const { client, user, isAdmin } = await getVariantContext(req);
        const parsed = variantNameSchema.safeParse(await req.json());
        if (!parsed.success) jsonBodyError(parsed);
        await renameRecipeVariant(client, recipeId, user.id, parsed.data.variant_name, isAdmin);
        return createSuccessResponse({ ok: true });
    } catch (error) { return handleError(error); }
}

export async function handleUpdateRecipeFamily(req: Request, recipeIdParam: string): Promise<Response> {
    try {
        const recipeId = parseAndValidateRecipeId(recipeIdParam);
        const { client, user, isAdmin } = await getVariantContext(req);
        const parsed = familySchema.safeParse(await req.json());
        if (!parsed.success) jsonBodyError(parsed);
        await updateRecipeFamily(client, recipeId, user.id, parsed.data.name ?? null, parsed.data.visibility ?? null, isAdmin);
        return createSuccessResponse({ ok: true });
    } catch (error) { return handleError(error); }
}

export async function handleSetDefaultRecipeVariant(req: Request, recipeIdParam: string): Promise<Response> {
    try {
        const recipeId = parseAndValidateRecipeId(recipeIdParam);
        const { client, user, isAdmin } = await getVariantContext(req);
        await setDefaultRecipeVariant(client, recipeId, user.id, isAdmin);
        return createSuccessResponse({ ok: true });
    } catch (error) { return handleError(error); }
}

export async function handleReorderRecipeVariants(req: Request, recipeIdParam: string): Promise<Response> {
    try {
        const recipeId = parseAndValidateRecipeId(recipeIdParam);
        const { client, user, isAdmin } = await getVariantContext(req);
        const parsed = reorderSchema.safeParse(await req.json());
        if (!parsed.success) jsonBodyError(parsed);
        await reorderRecipeVariants(client, recipeId, user.id, parsed.data.recipe_ids, isAdmin);
        return createSuccessResponse({ ok: true });
    } catch (error) { return handleError(error); }
}

export async function handleRecipeVariantUsage(req: Request, recipeIdParam: string): Promise<Response> {
    try {
        const recipeId = parseAndValidateRecipeId(recipeIdParam);
        const { client, user, isAdmin } = await getVariantContext(req);
        return createSuccessResponse(await getRecipeVariantUsage(client, recipeId, user.id, isAdmin));
    } catch (error) { return handleError(error); }
}

export async function handleDeleteRecipeVariant(req: Request, recipeIdParam: string, variantIdParam?: string): Promise<Response> {
    try {
        const recipeId = parseAndValidateRecipeId(variantIdParam ?? recipeIdParam);
        const { client, user, isAdmin } = await getVariantContext(req);
        await deleteRecipeVariant(client, recipeId, user.id, isAdmin);
        return createSuccessResponse({ ok: true });
    } catch (error) { return handleError(error); }
}

export async function handleDeleteRecipeFamily(req: Request, recipeIdParam: string): Promise<Response> {
    try {
        const recipeId = parseAndValidateRecipeId(recipeIdParam);
        const { client, user, isAdmin } = await getVariantContext(req);
        await deleteRecipeFamily(client, recipeId, user.id, isAdmin);
        return createSuccessResponse({ ok: true });
    } catch (error) { return handleError(error); }
}

/**
 * Recipes router - routes HTTP methods to appropriate handlers.
 * Supports:
 * - GET /recipes - List all recipes (paginated)
 * - GET /recipes/feed - List recipes with cursor-based pagination
 * - GET /recipes/recently-visited - Recently and most often visited recipes (max 4 + 4)
 * - GET /recipes/{id} - Get single recipe by ID
 * - GET /recipes/{id}/normalized-ingredients - Get normalized ingredients for a recipe
 * - POST /recipes - Create a new recipe
 * - POST /recipes/import - Import a recipe from raw text
 * - POST /recipes/{id}/image - Upload or replace recipe image
 * - POST /recipes/{id}/normalized-ingredients/refresh - Enqueue normalization refresh (dev/test)
 * - PUT /recipes/{id} - Update an existing recipe
 * - PUT /recipes/{id}/collections - Set recipe collections (atomic)
 * - PUT /recipes/{id}/rating - Set or remove the caller's rating
 * - PUT /recipes/{id}/note - Set or remove the caller's private note
 * - DELETE /recipes/{id} - Soft-delete a recipe
 * - DELETE /recipes/{id}/image - Remove recipe image
 *
 * @param req - The incoming HTTP request
 * @returns Response from the appropriate handler, or 405 Method Not Allowed
 */
export async function recipesRouter(req: Request): Promise<Response> {
    const method = req.method.toUpperCase();
    const url = new URL(req.url);

    // Check for /recipes/feed path first (before checking for recipe ID)
    // CRITICAL: Must be checked before extracting recipe ID to avoid treating "feed" as an ID
    const isFeed = url.pathname.match(/\/recipes\/feed\/?$/);

    // Check for /recipes/recently-visited path (PS-152) before extracting recipe ID,
    // otherwise "recently-visited" would be validated as a recipe ID (400).
    const isRecentlyVisited = url.pathname.match(/\/recipes\/recently-visited\/?$/);

    // Check for /recipes/import path first (before checking for recipe ID)
    const isImport = isImportPath(url);

    // Check for /recipes/{id}/normalized-ingredients/refresh path (MUST be before /normalized-ingredients to avoid false match)
    const refreshNormalizedIngredientsRecipeId = extractRecipeIdFromNormalizedIngredientsRefreshPath(url);

    // Check for /recipes/{id}/normalized-ingredients path (must be checked before extracting simple recipe ID)
    const normalizedIngredientsRecipeId = extractRecipeIdFromNormalizedIngredientsPath(url);

    // Check for /recipes/{id}/collections path (must be checked before extracting simple recipe ID)
    const collectionsRecipeId = extractRecipeIdFromCollectionsPath(url);

    // Check for /recipes/{id}/flags path (must be checked before extracting simple recipe ID)
    const flagsRecipeId = extractRecipeIdFromFlagsPath(url);

    // Check for /recipes/{id}/rating path (must be checked before extracting simple recipe ID)
    const ratingRecipeId = extractRecipeIdFromRatingPath(url);

    const noteRecipeId = extractRecipeIdFromNotePath(url);
    const variantsPath = url.pathname.match(/\/recipes\/([^/]+)\/variants\/?$/);
    const aiVariantPath = url.pathname.match(/\/recipes\/([^/]+)\/variants\/ai\/?$/);
    const variantNamePath = url.pathname.match(/\/recipes\/([^/]+)\/variant-name\/?$/);
    const familyPath = url.pathname.match(/\/recipes\/([^/]+)\/family\/?$/);
    const defaultPath = url.pathname.match(/\/recipes\/([^/]+)\/default\/?$/);
    const orderPath = url.pathname.match(/\/recipes\/([^/]+)\/order\/?$/);
    const usagePath = url.pathname.match(/\/recipes\/([^/]+)\/usage\/?$/);
    const variantDeletePath = url.pathname.match(/\/recipes\/([^/]+)\/variants\/([^/]+)\/?$/);

    // Check for /recipes/{id}/image path (must be checked before extracting simple recipe ID)
    const imageRecipeId = extractRecipeIdFromImagePath(url);
    const restoreImageRecipeId = url.pathname.match(/\/recipes\/([^/]+)\/image\/restore\/?$/)?.[1] ?? null;

    // Extract recipe ID from path (if present and not import/feed path)
    const recipeId = (isImport || isFeed || isRecentlyVisited) ? null : extractRecipeIdFromPath(url);

    // Handle CORS preflight request
    if (method === 'OPTIONS') {
        return new Response(null, {
            status: 204,
            headers: {
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
                'Access-Control-Allow-Headers': 'Authorization, X-Client-Info, Content-Type, Apikey',
            },
        });
    }

    if (isRecentlyVisited) {
        if (method === 'GET') {
            return handleGetRecentlyVisited(req);
        }
        return new Response(
            JSON.stringify({
                code: 'METHOD_NOT_ALLOWED',
                message: `Method ${method} not allowed for /recipes/recently-visited. Use GET.`,
            }),
            {
                status: 405,
                headers: {
                    'Content-Type': 'application/json',
                    'Allow': 'GET, OPTIONS',
                },
            }
        );
    }

    if (variantDeletePath && method === 'DELETE') {
        return handleDeleteRecipeVariant(req, variantDeletePath[1], variantDeletePath[2]);
    }
    if (aiVariantPath) {
        if (method === 'POST') {
            return handleCreateAiRecipeVariant(req, aiVariantPath[1]);
        }
        return new Response(JSON.stringify({
            code: 'METHOD_NOT_ALLOWED',
            message: `Method ${method} not allowed for /recipes/{id}/variants/ai. Use POST.`,
        }), {
            status: 405,
            headers: { 'Content-Type': 'application/json', 'Allow': 'POST, OPTIONS' },
        });
    }
    if (familyPath) {
        if (method === 'PUT') return handleUpdateRecipeFamily(req, familyPath[1]);
        if (method === 'DELETE') return handleDeleteRecipeFamily(req, familyPath[1]);
    }
    if (variantsPath) {
        if (method === 'GET') return handleListRecipeVariants(req, variantsPath[1]);
        if (method === 'POST') return handleCreateRecipeVariant(req, variantsPath[1]);
    }
    if (variantNamePath && method === 'PUT') return handleRenameRecipeVariant(req, variantNamePath[1]);
    if (defaultPath && method === 'PUT') return handleSetDefaultRecipeVariant(req, defaultPath[1]);
    if (orderPath && method === 'PUT') return handleReorderRecipeVariants(req, orderPath[1]);
    if (usagePath && method === 'GET') return handleRecipeVariantUsage(req, usagePath[1]);

    if (noteRecipeId) {
        if (method === 'PUT') {
            return handleSetRecipeNote(req, noteRecipeId);
        }
        return new Response(
            JSON.stringify({
                code: 'METHOD_NOT_ALLOWED',
                message: `Method ${method} not allowed for /recipes/{id}/note. Use PUT.`,
            }),
            {
                status: 405,
                headers: {
                    'Content-Type': 'application/json',
                    'Allow': 'PUT, OPTIONS',
                },
            }
        );
    }

    if (flagsRecipeId) {
        if (method === 'PUT') {
            return handleSetRecipeFlags(req, flagsRecipeId);
        }

        return new Response(
            JSON.stringify({
                code: 'METHOD_NOT_ALLOWED',
                message: `Method ${method} not allowed for /recipes/{id}/flags. Use PUT.`,
            }),
            {
                status: 405,
                headers: {
                    'Content-Type': 'application/json',
                    'Allow': 'PUT, OPTIONS',
                },
            }
        );
    }

    if (ratingRecipeId) {
        if (method === 'PUT') {
            return handleSetRecipeRating(req, ratingRecipeId);
        }

        return new Response(
            JSON.stringify({
                code: 'METHOD_NOT_ALLOWED',
                message: `Method ${method} not allowed for /recipes/{id}/rating. Use PUT.`,
            }),
            {
                status: 405,
                headers: {
                    'Content-Type': 'application/json',
                    'Allow': 'PUT, OPTIONS',
                },
            }
        );
    }

    // Route GET requests
    if (method === 'GET') {
        // GET /recipes/feed - cursor-based pagination feed
        if (isFeed) {
            return handleGetRecipesFeed(req);
        }

        // GET /recipes/{id}/normalized-ingredients - get normalized ingredients for recipe (must be before /recipes/{id})
        if (normalizedIngredientsRecipeId) {
            return handleGetRecipeNormalizedIngredients(req, normalizedIngredientsRecipeId);
        }

        // GET /recipes/import is not allowed
        if (isImport) {
            logger.warn('GET /recipes/import not allowed');
            return new Response(
                JSON.stringify({
                    code: 'METHOD_NOT_ALLOWED',
                    message: 'GET method is not allowed for /recipes/import. Use POST.',
                }),
                {
                    status: 405,
                    headers: {
                        'Content-Type': 'application/json',
                        'Allow': 'POST, OPTIONS',
                    },
                }
            );
        }

        // If recipe ID is present, get single recipe
        if (recipeId) {
            return handleGetRecipeById(req, recipeId);
        }

        // Otherwise, list all recipes
        return handleGetRecipes(req);
    }

    // Route POST requests
    if (method === 'POST') {
        // Handle POST /recipes/{id}/normalized-ingredients/refresh (most specific normalized-ingredients path, check first)
        if (refreshNormalizedIngredientsRecipeId) {
            return handlePostRecipeNormalizedIngredientsRefresh(req, refreshNormalizedIngredientsRecipeId);
        }

        // Handle POST /recipes/{id}/image (most specific path, check after refresh)
        if (restoreImageRecipeId) {
            return handleRestoreRecipeImage(req, restoreImageRecipeId);
        }
        if (imageRecipeId) {
            return handleUploadRecipeImage(req, imageRecipeId);
        }

        // Handle POST /recipes/import
        if (isImport) {
            return handleImportRecipe(req);
        }

        // POST with recipe ID is not allowed (use PUT for updates)
        if (recipeId) {
            logger.warn('POST with recipe ID not allowed', { recipeId });
            return new Response(
                JSON.stringify({
                    code: 'METHOD_NOT_ALLOWED',
                    message: 'POST with recipe ID is not allowed. Use PUT to update a recipe.',
                }),
                {
                    status: 405,
                    headers: {
                        'Content-Type': 'application/json',
                        'Allow': 'GET, PUT, DELETE, OPTIONS',
                    },
                }
            );
        }

        // Create new recipe
        return handleCreateRecipe(req);
    }

    // Route PUT requests (only for /recipes/{id} path)
    if (method === 'PUT') {
        // PUT /recipes/{id}/collections - set recipe collections (most specific, check first)
        if (collectionsRecipeId) {
            return handleSetRecipeCollections(req, collectionsRecipeId);
        }

        // PUT /recipes/import is not allowed
        if (isImport) {
            logger.warn('PUT /recipes/import not allowed');
            return new Response(
                JSON.stringify({
                    code: 'METHOD_NOT_ALLOWED',
                    message: 'PUT method is not allowed for /recipes/import. Use POST.',
                }),
                {
                    status: 405,
                    headers: {
                        'Content-Type': 'application/json',
                        'Allow': 'POST, OPTIONS',
                    },
                }
            );
        }

        // PUT without recipe ID is not allowed
        if (!recipeId) {
            logger.warn('PUT without recipe ID not allowed');
            return new Response(
                JSON.stringify({
                    code: 'METHOD_NOT_ALLOWED',
                    message: 'PUT requires a recipe ID. Use POST to create a new recipe.',
                }),
                {
                    status: 405,
                    headers: {
                        'Content-Type': 'application/json',
                        'Allow': 'GET, POST, OPTIONS',
                    },
                }
            );
        }

        // Update existing recipe
        return handleUpdateRecipe(req, recipeId);
    }

    // Route DELETE requests
    if (method === 'DELETE') {
        // Handle DELETE /recipes/{id}/image (most specific path, check first)
        if (imageRecipeId) {
            return handleDeleteRecipeImage(req, imageRecipeId);
        }

        // DELETE /recipes/import is not allowed
        if (isImport) {
            logger.warn('DELETE /recipes/import not allowed');
            return new Response(
                JSON.stringify({
                    code: 'METHOD_NOT_ALLOWED',
                    message: 'DELETE method is not allowed for /recipes/import. Use POST.',
                }),
                {
                    status: 405,
                    headers: {
                        'Content-Type': 'application/json',
                        'Allow': 'POST, OPTIONS',
                    },
                }
            );
        }

        // DELETE without recipe ID is not allowed
        if (!recipeId) {
            logger.warn('DELETE without recipe ID not allowed');
            return new Response(
                JSON.stringify({
                    code: 'METHOD_NOT_ALLOWED',
                    message: 'DELETE requires a recipe ID.',
                }),
                {
                    status: 405,
                    headers: {
                        'Content-Type': 'application/json',
                        'Allow': 'GET, POST, OPTIONS',
                    },
                }
            );
        }

        // Delete existing recipe (soft delete)
        return handleDeleteRecipe(req, recipeId);
    }

    // Method not allowed - determine allowed methods based on path
    logger.warn('Method not allowed', { method, path: url.pathname });
    let allowedMethods = 'GET, POST, OPTIONS';

    if (isImport) {
        allowedMethods = 'POST, OPTIONS';
    } else if (recipeId) {
        allowedMethods = 'GET, PUT, DELETE, OPTIONS';
    }

    return new Response(
        JSON.stringify({
            code: 'METHOD_NOT_ALLOWED',
            message: `Method ${method} not allowed`,
        }),
        {
            status: 405,
            headers: {
                'Content-Type': 'application/json',
                'Allow': allowedMethods,
            },
        }
    );
}

