/**
 * AI Types
 * Data Transfer Objects (DTOs) and validation schemas for AI-powered recipe draft endpoint.
 *
 * Supported operations:
 * - POST /ai/recipes/draft - Generate recipe draft from text, image, or URL
 */

import { z } from 'npm:zod@3.22.4';
import type { AiRecipeDraftMetadata } from './ai-draft-metadata.ts';
import type { DecodedDraftImage } from './ai-draft-images.ts';

export { AiRecipeDraftMetadataSchema } from './ai-draft-metadata.ts';
export {
    MAX_IMAGE_SIZE_BYTES,
} from './ai-draft-images.ts';
import { MAX_DRAFT_IMAGES } from './ai-draft-images.ts';

// #region --- Constants ---

/** Maximum text length for recipe input (characters) */
export const MAX_TEXT_LENGTH = 50_000;

/** Maximum URL length in characters */
export const MAX_URL_LENGTH = 2048;

/** Timeout for fetching source URLs in milliseconds */
export const URL_FETCH_TIMEOUT_MS = 10_000;

/** Maximum HTML response size in bytes */
export const MAX_URL_CONTENT_BYTES = 500_000;

/** Maximum extracted source text length before AI processing */
export const MAX_URL_EXTRACTED_TEXT_LENGTH = 50_000;
export const MAX_VARIANT_INSTRUCTION_LENGTH = 500;
export const MAX_WEB_SEARCH_INSTRUCTION_LENGTH = 500;

/** Maximum number of tags in response */
export const MAX_TAGS_COUNT = 20;

/** Maximum recipe name length (consistent with DB constraint) */
export const MAX_RECIPE_NAME_LENGTH = 150;

/** Allowed image MIME types */
export const ALLOWED_IMAGE_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

/** Required output format for recipe draft */
export const REQUIRED_OUTPUT_FORMAT = 'pycha_recipe_draft_v1' as const;

/** Required output format for recipe image generation */
export const REQUIRED_IMAGE_OUTPUT_FORMAT = 'pycha_recipe_image_v1' as const;

/** Description length sent to the image prompt (longer form text is truncated, not rejected) */
export const MAX_RECIPE_DESCRIPTION_LENGTH = 500;

/** Maximum category name length */
export const MAX_CATEGORY_NAME_LENGTH = 50;

/** Maximum tag name length */
export const MAX_TAG_NAME_LENGTH = 50;

/** Maximum number of ingredients/steps (protection against cost abuse) */
export const MAX_RECIPE_CONTENT_ITEMS = 200;

/** Maximum total payload size for recipe image request (characters) */
export const MAX_IMAGE_REQUEST_PAYLOAD_SIZE = 4_000_000;

/** Output MIME types the client may request (MVP request contract) */
export const ALLOWED_IMAGE_OUTPUT_MIME_TYPES = ['image/webp'] as const;
export type AllowedImageOutputMimeType = typeof ALLOWED_IMAGE_OUTPUT_MIME_TYPES[number];

/** MIME types Gemini may return and the API passes through */
export const AI_RECIPE_IMAGE_RESPONSE_MIME_TYPES = ['image/webp', 'image/png', 'image/jpeg'] as const;
export type AiRecipeImageResponseMimeType = typeof AI_RECIPE_IMAGE_RESPONSE_MIME_TYPES[number];

/** Fixed output dimensions for recipe image (MVP) */
export const IMAGE_OUTPUT_WIDTH = 1024;
export const IMAGE_OUTPUT_HEIGHT = 1024;

/** Maximum reference image size after base64 decoding (bytes) - 2 MB */
export const MAX_REFERENCE_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;

/** Maximum prompt hint length for recipe image generation */
export const MAX_PROMPT_HINT_LENGTH = 400;

/** Required output format for normalized ingredients */
export const REQUIRED_NORMALIZED_INGREDIENTS_OUTPUT_FORMAT = 'pycha_normalized_ingredients_v1' as const;

/** Maximum number of ingredient items for normalization (protection against abuse) */
export const MAX_NORMALIZED_INGREDIENTS_ITEMS = 500;

/** Maximum length of single ingredient content line (characters) */
export const MAX_INGREDIENT_CONTENT_LENGTH = 500;

/** Maximum number of allowed units */
export const MAX_ALLOWED_UNITS_COUNT = 20;

// #endregion

// #region --- Validation Schemas ---

/**
 * Schema for image data in request.
 */
const AiRecipeDraftImageSchema = z.object({
    mime_type: z.enum(ALLOWED_IMAGE_MIME_TYPES, {
        errorMap: () => ({
            message: `Unsupported image format. Allowed: ${ALLOWED_IMAGE_MIME_TYPES.join(', ')}`
        }),
    }),
    data_base64: z.string().min(1, 'Image data cannot be empty'),
});

/**
 * Base schema with common fields for all source variants.
 */
const BaseRequestSchema = z.object({
    output_format: z.literal(REQUIRED_OUTPUT_FORMAT, {
        errorMap: () => ({
            message: `output_format must be "${REQUIRED_OUTPUT_FORMAT}"`
        }),
    }),
    language: z.string().default('pl'),
});

/**
 * Schema for text source variant.
 */
const TextSourceSchema = BaseRequestSchema.extend({
    source: z.literal('text'),
    text: z.string()
        .min(1, 'Text cannot be empty')
        .max(MAX_TEXT_LENGTH, `Text exceeds maximum length of ${MAX_TEXT_LENGTH} characters`),
    image: z.undefined().optional(),
    images: z.undefined().optional(),
});

/**
 * Schema for image source variant.
 */
const ImageSourceSchema = BaseRequestSchema.extend({
    source: z.literal('image'),
    /** @deprecated Use `images` instead. */
    image: AiRecipeDraftImageSchema.optional(),
    images: z.array(AiRecipeDraftImageSchema)
        .min(1, `images must contain between 1 and ${MAX_DRAFT_IMAGES} items`)
        .max(MAX_DRAFT_IMAGES, `images must contain between 1 and ${MAX_DRAFT_IMAGES} items`)
        .optional(),
    text: z.string()
        .max(MAX_TEXT_LENGTH, `Text exceeds maximum length of ${MAX_TEXT_LENGTH} characters`)
        .optional()
        .transform((value) => {
            const trimmed = value?.trim();
            return trimmed ? trimmed : undefined;
        }),
});

/**
 * Schema for URL source variant.
 */
const UrlSourceSchema = BaseRequestSchema.extend({
    source: z.literal('url'),
    url: z.string()
        .min(1, 'URL cannot be empty')
        .max(MAX_URL_LENGTH, `URL exceeds maximum length of ${MAX_URL_LENGTH} characters`)
        .refine(
            (value) => /^https?:\/\//i.test(value),
            'URL must start with http:// or https://',
        )
        .refine((value) => {
            try {
                new URL(value);
                return true;
            } catch {
                return false;
            }
        }, 'URL has invalid syntax'),
    text: z.undefined().optional(),
    image: z.undefined().optional(),
    images: z.undefined().optional(),
});

const VariantInstructionSourceSchema = BaseRequestSchema.extend({
    source: z.literal('variant_instruction'),
    recipe_id: z.number().int('Recipe ID must be an integer').positive('Recipe ID must be positive'),
    instruction: z.string()
        .max(MAX_VARIANT_INSTRUCTION_LENGTH, `Instruction cannot exceed ${MAX_VARIANT_INSTRUCTION_LENGTH} characters`)
        .refine((value) => value.trim().length >= 3, 'Instruction must contain at least 3 characters')
        .refine((value) => /[^\W\d_]/u.test(value), 'Instruction must contain at least one letter')
        .transform((value) => value.trim()),
});

/**
 * Main request schema - discriminated union of text, image, and URL sources.
 */
export const AiRecipeDraftRequestSchema = z.discriminatedUnion('source', [
    TextSourceSchema,
    ImageSourceSchema,
    UrlSourceSchema,
    VariantInstructionSourceSchema,
]).superRefine((data, ctx) => {
    if (data.source !== 'image') {
        return;
    }
    if (data.image !== undefined && data.images !== undefined) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Provide either image or images, not both',
            path: ['image'],
        });
        return;
    }
    if (data.image === undefined && data.images === undefined) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'images is required for source "image"',
            path: ['images'],
        });
    }
});

/**
 * Schema for the strictly validated recipe draft content.
 */
export const AiRecipeDraftContentSchema = z.object({
    name: z.string().min(1, 'Recipe name is required'),
    description: z.string().nullish().default(null),
    ingredients_raw: z.string().min(1, 'Ingredients are required'),
    steps_raw: z.string().min(1, 'Steps are required'),
    // null and blank mean no tips; omit the field. Non-empty values stay for trim in normalizeDraft.
    tips_raw: z.string().nullable().optional().transform((value) => {
        if (value == null || value.trim().length === 0) {
            return undefined;
        }
        return value;
    }),
    category_name: z.string().nullish().default(null),
    tags: z.array(z.string()).default([]),
});

/**
 * Schema for the LLM draft output.
 *
 * Metadata remains untrusted at this boundary and is normalized separately,
 * so an invalid individual metadata field cannot reject the entire draft.
 */
export const AiRecipeDraftOutputSchema = AiRecipeDraftContentSchema.extend({
    servings: z.unknown().optional(),
    prep_time_minutes: z.unknown().optional(),
    total_time_minutes: z.unknown().optional(),
    diet_type: z.unknown().optional(),
    cuisine: z.unknown().optional(),
    difficulty: z.unknown().optional(),
    is_termorobot: z.unknown().optional(),
    is_grill: z.unknown().optional(),
});

/**
 * Schema for meta information in response.
 */
export const AiRecipeDraftMetaSchema = z.object({
    confidence: z.number().min(0).max(1),
    warnings: z.array(z.string()).default([]),
    changes_summary: z.array(z.string()).optional(),
});

/**
 * Schema for complete LLM response validation.
 */
export const AiRecipeDraftLlmResponseSchema = z.object({
    draft: AiRecipeDraftOutputSchema,
    meta: AiRecipeDraftMetaSchema,
    unreadable_images: z.unknown().optional(),
});

/**
 * Path id for POST /ai/recipes/{id}/correct.
 */
export const AiRecipeCorrectIdSchema = z.string()
    .regex(/^[1-9]\d*$/, 'Recipe ID must be a positive integer')
    .transform((value) => Number(value));

/**
 * Optional body for editorial correction. Recipe content never comes from the client.
 */
export const AiRecipeCorrectRequestSchema = z.object({
    language: z.string().optional(),
}).strip();

export const AiAdminWebRecipeSearchRequestSchema = z.object({
    instruction: z.string()
        .max(MAX_WEB_SEARCH_INSTRUCTION_LENGTH)
        .refine((value) => value.trim().length >= 3, 'Instruction must contain at least 3 characters')
        .refine((value) => /[^\W\d_]/u.test(value), 'Instruction must contain at least one letter')
        .transform((value) => value.trim()),
    output_format: z.literal(REQUIRED_OUTPUT_FORMAT),
    language: z.string().default('pl'),
});

/**
 * Schema for error response when content is not a valid single recipe.
 */
export const AiRecipeDraftErrorResponseSchema = z.object({
    is_valid_recipe: z.literal(false),
    reasons: z.array(z.string()),
});

// #endregion

// #region --- Inferred Types ---

/** Type for request body */
export type AiRecipeDraftRequest = z.infer<typeof AiRecipeDraftRequestSchema>;

/** Type for text source request */
export type AiTextSourceRequest = z.infer<typeof TextSourceSchema>;

/** Type for image source request */
export type AiImageSourceRequest = z.infer<typeof ImageSourceSchema>;

/** Type for URL source request */
export type AiUrlSourceRequest = z.infer<typeof UrlSourceSchema>;
export type AiVariantInstructionSourceRequest = z.infer<typeof VariantInstructionSourceSchema>;

/** Strictly validated content fields returned for a recipe draft */
export type AiRecipeDraftContentDto = z.infer<typeof AiRecipeDraftContentSchema>;

/** Complete recipe draft returned by the API after metadata normalization */
export type AiRecipeDraftDto = AiRecipeDraftContentDto & AiRecipeDraftMetadata & {
    is_air_fryer: boolean;
};

/** Type for response meta information */
export type AiRecipeDraftMeta = z.infer<typeof AiRecipeDraftMetaSchema>;

export interface AiRecipeDraftImageWarning {
    code: 'IMAGE_UNREADABLE';
    image_index: number;
}

/** Type for complete API response */
export interface AiRecipeDraftResponseDto {
    draft: AiRecipeDraftDto;
    meta: AiRecipeDraftMeta & { image_warnings?: AiRecipeDraftImageWarning[] };
}

/** Type for 422 Unprocessable Entity response */
export interface AiRecipeDraftUnprocessableEntityDto {
    message: string;
    reasons: string[];
}

/** Type for LLM error response (invalid recipe) */
export type AiRecipeDraftLlmErrorResponse = z.infer<typeof AiRecipeDraftErrorResponseSchema>;

export type AiRecipeCorrectRequest = z.infer<typeof AiRecipeCorrectRequestSchema>;

export type AiAdminWebRecipeSearchRequest = z.infer<typeof AiAdminWebRecipeSearchRequestSchema>;

export interface AiAdminWebRecipeSearchImageDto {
    mime_type: 'image/jpeg' | 'image/png' | 'image/webp';
    data_base64: string;
}

export interface AiAdminWebRecipeSearchMetaDto {
    confidence: number;
    warnings: string[];
    source_url: string;
}

export interface AiAdminWebRecipeSearchResponseDto {
    draft: AiRecipeDraftDto;
    meta: AiAdminWebRecipeSearchMetaDto;
    source_image: AiAdminWebRecipeSearchImageDto | null;
}

// #endregion

// #region --- Service Types ---

/**
 * Parameters for the generateRecipeDraft service function.
 */
export interface EditorialCorrectionSourceRecipe {
    name: string;
    variantName: string | null;
    description: string | null;
    ingredients: Array<{ type: 'header' | 'item'; content: string }>;
    steps: Array<{ type: 'header' | 'item'; content: string }>;
    tips: Array<{ type: 'header' | 'item'; content: string }>;
    categoryName: string | null;
    tags: string[];
    servings: number | null;
    prepTimeMinutes: number | null;
    totalTimeMinutes: number | null;
    dietType: string | null;
    cuisine: string | null;
    difficulty: string | null;
    isTermorobot: boolean;
    isGrill: boolean;
    isAirFryer: boolean;
}

export interface GenerateRecipeCorrectionParams {
    userId: string;
    sourceRecipe: EditorialCorrectionSourceRecipe;
    language: string;
}

export interface GenerateRecipeDraftParams {
    userId: string;
    source: 'text' | 'image' | 'url' | 'variant_instruction';
    text?: string;
    /** Internal extraction criterion for web search results only. */
    webSearchMatchCriteria?: string;
    images?: DecodedDraftImage[];
    imageDetail?: 'high';
    url?: string;
    variantInstruction?: string;
    sourceRecipe?: {
        name: string;
        description: string | null;
        ingredients: Array<{ type: 'header' | 'item'; content: string }>;
        steps: Array<{ type: 'header' | 'item'; content: string }>;
        tips: Array<{ type: 'header' | 'item'; content: string }>;
        categoryName: string | null;
        tags: string[];
        servings: number | null;
        prepTimeMinutes: number | null;
        totalTimeMinutes: number | null;
        dietType: string | null;
        cuisine: string | null;
        difficulty: string | null;
        isTermorobot: boolean;
        isGrill: boolean;
        isAirFryer?: boolean;
    };
    language: string;
}

/**
 * Result from LLM generation - either success or validation failure.
 */
export type LlmGenerationResult =
    | { success: true; data: AiRecipeDraftResponseDto }
    | { success: false; reasons: string[] };

// #endregion

// #region --- Recipe Image Generation Types ---

/**
 * AI recipe image generation mode enum.
 */
export const AI_RECIPE_IMAGE_MODES = ['auto', 'recipe_only', 'with_reference'] as const;
export type AiRecipeImageMode = typeof AI_RECIPE_IMAGE_MODES[number];

/**
 * Schema for recipe content item (ingredient or step).
 */
const RecipeContentItemSchema = z.object({
    type: z.enum(['header', 'item']),
    content: z.string().min(1, 'Content cannot be empty after trim').transform(s => s.trim()),
});

/**
 * Schema for recipe data in image generation request.
 */
const AiRecipeImageRecipeSchema = z.object({
    id: z.number().int().positive('Recipe ID must be a positive integer').nullable().optional(),
    name: z.string()
        .min(1, 'Recipe name is required')
        .max(MAX_RECIPE_NAME_LENGTH, `Recipe name cannot exceed ${MAX_RECIPE_NAME_LENGTH} characters`)
        .transform(s => s.trim()),
    description: z
        .string()
        .nullable()
        .optional()
        .transform((value) => {
            const trimmed = value?.trim() || null;
            if (!trimmed) {
                return null;
            }
            if (trimmed.length <= MAX_RECIPE_DESCRIPTION_LENGTH) {
                return trimmed;
            }
            return trimmed.slice(0, MAX_RECIPE_DESCRIPTION_LENGTH);
        }),
    servings: z.number()
        .int()
        .min(1, 'Servings must be at least 1')
        .max(99, 'Servings cannot exceed 99')
        .nullable()
        .optional(),
    prep_time_minutes: z.number()
        .int()
        .min(0, 'Prep time must be at least 0')
        .max(999, 'Prep time cannot exceed 999')
        .nullable()
        .optional(),
    total_time_minutes: z.number()
        .int()
        .min(0, 'Total time must be at least 0')
        .max(999, 'Total time cannot exceed 999')
        .nullable()
        .optional(),
    is_termorobot: z.boolean().optional().default(false),
    is_grill: z.boolean().optional().default(false),
    diet_type: z.string().min(1).max(30).nullable().optional().transform(s => s?.trim() || null),
    cuisine: z.string().min(1).max(50).nullable().optional().transform(s => s?.trim() || null),
    difficulty: z.string().min(1).max(20).nullable().optional().transform(s => s?.trim() || null),
    category_name: z.string()
        .min(1)
        .max(MAX_CATEGORY_NAME_LENGTH, `Category name cannot exceed ${MAX_CATEGORY_NAME_LENGTH} characters`)
        .nullable()
        .optional()
        .transform(s => s?.trim() || null),
    ingredients: z.array(RecipeContentItemSchema)
        .min(1, 'Recipe must have at least one ingredient')
        .max(MAX_RECIPE_CONTENT_ITEMS, `Ingredients list cannot exceed ${MAX_RECIPE_CONTENT_ITEMS} items`),
    steps: z.array(RecipeContentItemSchema)
        .min(1, 'Recipe must have at least one step')
        .max(MAX_RECIPE_CONTENT_ITEMS, `Steps list cannot exceed ${MAX_RECIPE_CONTENT_ITEMS} items`),
    tags: z.array(z.string().transform(s => s.trim()))
        .max(MAX_TAGS_COUNT, `Tags list cannot exceed ${MAX_TAGS_COUNT} items`)
        .optional()
        .default([]),
});

/**
 * Schema for output configuration in image generation request.
 */
const AiRecipeImageOutputSchema = z.object({
    mime_type: z.enum(ALLOWED_IMAGE_OUTPUT_MIME_TYPES, {
        errorMap: () => ({ message: `Supported formats: ${ALLOWED_IMAGE_OUTPUT_MIME_TYPES.join(', ')}` }),
    }),
    width: z.literal(IMAGE_OUTPUT_WIDTH, {
        errorMap: () => ({ message: `Width must be ${IMAGE_OUTPUT_WIDTH} in MVP` }),
    }),
    height: z.literal(IMAGE_OUTPUT_HEIGHT, {
        errorMap: () => ({ message: `Height must be ${IMAGE_OUTPUT_HEIGHT} in MVP` }),
    }),
});

/**
 * Schema for reference image - discriminated union by source.
 */
const AiRecipeImageReferenceImageSchema = z.discriminatedUnion('source', [
    z.object({
        source: z.literal('storage_path'),
        image_path: z.string().min(1, 'Image path cannot be empty'),
    }),
    z.object({
        source: z.literal('base64'),
        mime_type: z.enum(ALLOWED_IMAGE_MIME_TYPES, {
            errorMap: () => ({
                message: `Unsupported image format. Allowed: ${ALLOWED_IMAGE_MIME_TYPES.join(', ')}`
            }),
        }),
        data_base64: z.string().min(1, 'Image data cannot be empty'),
    }),
]);

/**
 * Main request schema for POST /ai/recipes/image endpoint.
 * Uses superRefine for cross-field validation of mode and reference_image.
 */
export const AiRecipeImageRequestSchema = z.object({
    recipe: AiRecipeImageRecipeSchema,
    output: AiRecipeImageOutputSchema,
    prompt_hint: z.string()
        .max(MAX_PROMPT_HINT_LENGTH, `prompt_hint cannot exceed ${MAX_PROMPT_HINT_LENGTH} characters`)
        .optional()
        .transform(s => {
            const trimmed = s?.trim();
            return trimmed ? trimmed : undefined;
        }),
    language: z.string().optional().default('pl'),
    output_format: z.literal(REQUIRED_IMAGE_OUTPUT_FORMAT, {
        errorMap: () => ({ message: `output_format must be "${REQUIRED_IMAGE_OUTPUT_FORMAT}"` }),
    }),
    mode: z.enum(AI_RECIPE_IMAGE_MODES, {
        errorMap: () => ({ message: `Mode must be one of: ${AI_RECIPE_IMAGE_MODES.join(', ')}` }),
    }).optional().default('auto'),
    reference_image: AiRecipeImageReferenceImageSchema.optional(),
}).superRefine((data, ctx) => {
    // Validation: mode='with_reference' requires reference_image
    if (data.mode === 'with_reference' && !data.reference_image) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'reference_image is required when mode is "with_reference"',
            path: ['reference_image'],
        });
    }

    // Validation: storage_path reference requires recipe.id (edit mode only)
    if (
        data.reference_image?.source === 'storage_path' &&
        !data.recipe.id
    ) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'reference_image.source="storage_path" requires recipe.id',
            path: ['reference_image', 'source'],
        });
    }
});

/** Type for recipe image generation request body */
export type AiRecipeImageRequest = z.infer<typeof AiRecipeImageRequestSchema>;

/** Type for recipe data in image generation request */
export type AiRecipeImageRecipeData = z.infer<typeof AiRecipeImageRecipeSchema>;

/**
 * Style contract metadata for generated image.
 * Confirms adherence to agreed visual style guidelines.
 */
export interface AiRecipeImageStyleContract {
    photorealistic: boolean;
    rustic_table: boolean;
    natural_light: boolean;
    no_people: boolean;
    no_text: boolean;
    no_watermark: boolean;
}

/**
 * Meta information for image generation response.
 * Includes resolved mode (never 'auto').
 */
export interface AiRecipeImageMeta {
    mode: Exclude<AiRecipeImageMode, 'auto'>;
    style_contract: AiRecipeImageStyleContract;
    warnings: string[];
}

/**
 * Response DTO for successful image generation.
 */
export interface AiRecipeImageResponseDto {
    image: {
        mime_type: AiRecipeImageResponseMimeType;
        data_base64: string;
    };
    meta: AiRecipeImageMeta;
}

/**
 * Response DTO for 422 Unprocessable Entity (insufficient info for image).
 */
export interface AiRecipeImageUnprocessableEntityDto {
    message: string;
    reasons: string[];
}

/**
 * Processed reference image data (post-validation).
 */
export interface ReferenceImageData {
    bytes: Uint8Array;
    mimeType: string;
    source: 'storage_path' | 'base64';
}

/**
 * Parameters for the generateRecipeImage service function.
 */
export interface GenerateRecipeImageParams {
    userId: string;
    recipe: AiRecipeImageRecipeData;
    language: string;
    promptHint?: string;
    resolvedMode: Exclude<AiRecipeImageMode, 'auto'>;
    referenceImage?: ReferenceImageData;
}

/**
 * Result from image generation - either success or validation failure.
 */
export type ImageGenerationResult =
    | { success: true; data: AiRecipeImageResponseDto }
    | { success: false; reasons: string[] };

// #endregion

// #region --- Normalized Ingredients Types ---

/**
 * Supported unit types for normalized ingredients (MVP controlled list).
 */
export const NORMALIZED_INGREDIENT_UNITS = [
    'g',
    'ml',
    'szt.',
    'ząbek',
    'łyżeczka',
    'łyżka',
    'szczypta',
    'pęczek',
] as const;

export type NormalizedIngredientUnit = typeof NORMALIZED_INGREDIENT_UNITS[number];

/**
 * Schema for normalized ingredient item in response.
 */
const NormalizedIngredientSchema = z.object({
    amount: z.number().nullable(),
    unit: z.enum(NORMALIZED_INGREDIENT_UNITS).nullable(),
    name: z.string().min(1, 'Ingredient name cannot be empty'),
});

/**
 * Schema for request body (POST /ai/recipes/normalized-ingredients).
 */
export const AiNormalizedIngredientsRequestSchema = z.object({
    recipe_id: z.number()
        .int('Recipe ID must be an integer')
        .positive('Recipe ID must be positive'),
    language: z.string().optional().default('pl'),
    output_format: z.literal(REQUIRED_NORMALIZED_INGREDIENTS_OUTPUT_FORMAT, {
        errorMap: () => ({
            message: `output_format must be "${REQUIRED_NORMALIZED_INGREDIENTS_OUTPUT_FORMAT}"`
        }),
    }),
    ingredients: z.array(RecipeContentItemSchema)
        .min(1, 'Ingredients list cannot be empty')
        .max(MAX_NORMALIZED_INGREDIENTS_ITEMS, `Ingredients list cannot exceed ${MAX_NORMALIZED_INGREDIENTS_ITEMS} items`),
    allowed_units: z.array(z.enum(NORMALIZED_INGREDIENT_UNITS))
        .min(1, 'Allowed units list cannot be empty')
        .max(MAX_ALLOWED_UNITS_COUNT, `Allowed units list cannot exceed ${MAX_ALLOWED_UNITS_COUNT} items`),
}).superRefine((data, ctx) => {
    // Validate ingredient content length
    for (let i = 0; i < data.ingredients.length; i++) {
        const item = data.ingredients[i];
        if (item.content.length > MAX_INGREDIENT_CONTENT_LENGTH) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: `Ingredient content at index ${i} exceeds maximum length of ${MAX_INGREDIENT_CONTENT_LENGTH} characters`,
                path: ['ingredients', i, 'content'],
            });
        }
    }
});

/**
 * Schema for validating LLM output (normalized ingredients).
 */
export const AiNormalizedIngredientsLlmResponseSchema = z.object({
    normalized_ingredients: z.array(NormalizedIngredientSchema)
        .min(1, 'Normalized ingredients list cannot be empty'),
    meta: z.object({
        confidence: z.number().min(0).max(1),
        warnings: z.array(z.string()).default([]),
    }),
});

/** Type for request body */
export type AiNormalizedIngredientsRequest = z.infer<typeof AiNormalizedIngredientsRequestSchema>;

/** Type for normalized ingredient item */
export type NormalizedIngredientDto = z.infer<typeof NormalizedIngredientSchema>;

/** Type for complete API response */
export interface AiNormalizedIngredientsResponseDto {
    normalized_ingredients: NormalizedIngredientDto[];
    meta: {
        confidence: number;
        warnings: string[];
    };
}

/**
 * Parameters for the generateNormalizedIngredients service function.
 */
export interface GenerateNormalizedIngredientsParams {
    userId: string;
    recipeId: number;
    ingredientItems: Array<{ type: string; content: string }>;
    allowedUnits: NormalizedIngredientUnit[];
    language: string;
}

/**
 * Result from normalized ingredients generation - either success or validation failure.
 */
export type NormalizedIngredientsGenerationResult =
    | { success: true; data: AiNormalizedIngredientsResponseDto }
    | { success: false; reasons: string[] };

// #endregion
