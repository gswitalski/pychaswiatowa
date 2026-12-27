/**
 * AI Handlers
 * HTTP request handlers for AI-powered recipe draft generation endpoint.
 * Includes routing, validation with Zod schemas, and response formatting.
 */

import { z } from 'npm:zod@3.22.4';
import {
    createServiceRoleClient,
    getAuthenticatedContext,
    getSupabaseClientWithAuth,
} from '../_shared/supabase-client.ts';
import { handleError, ApplicationError } from '../_shared/errors.ts';
import { logger } from '../_shared/logger.ts';
import { extractAuthToken, extractAndValidateAppRole } from '../_shared/auth.ts';
import { checkAiImageRateLimitWithStorage } from '../_shared/rate-limit.ts';
import {
    checkAndDeductCredits,
    deductCreditAfterSuccess,
    refundCreditAfterFailure,
} from '../_shared/ai-credits.ts';
import { generateRecipeCorrection, generateRecipeDraft, generateRecipeImage, generateNormalizedIngredients } from './ai.service.ts';
import { searchWebRecipeDraft } from './ai-web-recipe-search.ts';
import { handleGetAiCredits } from './ai-credits.handlers.ts';
import {
    AiNormalizedIngredientsRequestSchema,
    AiNormalizedIngredientsResponseDto,
    AiRecipeCorrectIdSchema,
    AiRecipeCorrectRequestSchema,
    AiRecipeDraftRequestSchema,
    AiRecipeDraftResponseDto,
    AiRecipeDraftUnprocessableEntityDto,
    AiRecipeImageRequestSchema,
    AiRecipeImageResponseDto,
    AiRecipeImageUnprocessableEntityDto,
    AiRecipeImageMode,
    AiAdminWebRecipeSearchRequestSchema,
    AiAdminWebRecipeSearchResponseDto,
    ReferenceImageData,
    MAX_IMAGE_SIZE_BYTES,
    MAX_IMAGE_REQUEST_PAYLOAD_SIZE,
    MAX_REFERENCE_IMAGE_SIZE_BYTES,
} from './ai.types.ts';
import {
    DRAFT_IMAGE_DETAIL,
    MAX_DRAFT_REQUEST_BODY_BYTES,
    MAX_IMAGE_SIZE_BYTES as MAX_DRAFT_IMAGE_SIZE_BYTES,
    MAX_TOTAL_DRAFT_IMAGES_SIZE_BYTES,
    decodeDraftImages,
    resolveDraftImages,
    tryDecodeBase64,
} from './ai-draft-images.ts';

// #region --- Response Helpers ---

/**
 * Creates a successful JSON response with the given data.
 */
function createSuccessResponse<T>(data: T, status = 200): Response {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

/**
 * Creates a validation error response (400 Bad Request).
 */
function createValidationErrorResponse(errors: z.ZodError): Response {
    const errorMessages = errors.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message,
    }));

    return new Response(
        JSON.stringify({
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            errors: errorMessages,
        }),
        {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
        }
    );
}

function createFieldValidationErrorResponse(field: string, message: string): Response {
    return new Response(
        JSON.stringify({
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            errors: [{ field, message }],
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
}

/**
 * Creates the public error response for malformed URL source requests.
 */
function createInvalidUrlResponse(errors: z.ZodError): Response {
    return new Response(
        JSON.stringify({
            code: 'INVALID_URL',
            message: 'URL must start with http:// or https:// and have valid syntax',
            errors: errors.errors.map((error) => ({
                field: error.path.join('.'),
                message: error.message,
            })),
        }),
        {
            status: 400,
            headers: { 'Content-Type': 'application/json' },
        },
    );
}

/**
 * Creates a 405 Method Not Allowed response.
 */
function createMethodNotAllowedResponse(allowedMethods: string[]): Response {
    return new Response(
        JSON.stringify({
            code: 'METHOD_NOT_ALLOWED',
            message: `Method not allowed. Allowed methods: ${allowedMethods.join(', ')}`,
        }),
        {
            status: 405,
            headers: {
                'Content-Type': 'application/json',
                Allow: allowedMethods.join(', '),
            },
        }
    );
}

/**
 * Creates a 413 Payload Too Large response.
 */
function createPayloadTooLargeResponse(
    message: string,
    details?: { limit: 'per_file' | 'total'; max_bytes: number },
): Response {
    return new Response(
        JSON.stringify({
            code: 'PAYLOAD_TOO_LARGE',
            message,
            ...(details ? { details } : {}),
        }),
        {
            status: 413,
            headers: { 'Content-Type': 'application/json' },
        }
    );
}

/**
 * Creates a 422 Unprocessable Entity response for recipe draft.
 */
function createUnprocessableEntityResponse(data: AiRecipeDraftUnprocessableEntityDto): Response {
    return new Response(JSON.stringify(data), {
        status: 422,
        headers: { 'Content-Type': 'application/json' },
    });
}

/**
 * Creates a 422 Unprocessable Entity response for recipe image.
 */
function createImageUnprocessableEntityResponse(data: AiRecipeImageUnprocessableEntityDto): Response {
    return new Response(JSON.stringify(data), {
        status: 422,
        headers: { 'Content-Type': 'application/json' },
    });
}

/**
 * Creates a 403 Forbidden response for premium gating.
 */
function createForbiddenPremiumResponse(): Response {
    return new Response(
        JSON.stringify({
            code: 'FORBIDDEN',
            message: 'Premium feature. Upgrade required.',
        }),
        {
            status: 403,
            headers: { 'Content-Type': 'application/json' },
        }
    );
}

function createForbiddenVariantsResponse(): Response {
    return new Response(
        JSON.stringify({
            code: 'FORBIDDEN',
            message: 'Recipe variants feature is disabled',
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } },
    );
}

/**
 * Creates a 404 Not Found response.
 */
function createNotFoundResponse(message: string): Response {
    return new Response(
        JSON.stringify({
            code: 'NOT_FOUND',
            message,
        }),
        {
            status: 404,
            headers: { 'Content-Type': 'application/json' },
        }
    );
}

/**
 * Creates a 429 Too Many Requests response.
 */
function createTooManyRequestsResponse(message: string, retryAfterSeconds?: number): Response {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (retryAfterSeconds) {
        headers['Retry-After'] = String(retryAfterSeconds);
    }

    return new Response(
        JSON.stringify({
            code: 'TOO_MANY_REQUESTS',
            message,
        }),
        {
            status: 429,
            headers,
        }
    );
}

function recipeContentToPrompt(value: unknown): Array<{ type: 'header' | 'item'; content: string }> {
    if (!Array.isArray(value)) return [];
    return value
        .filter((item): item is { type?: string; content?: unknown } =>
            typeof item === 'object' && item !== null && 'content' in item)
        .map((item) => ({
            type: item.type === 'header' ? 'header' as const : 'item' as const,
            content: String(item.content),
        }));
}

async function loadVariantSourceRecipe(
    recipeId: number,
    userId: string,
    appRole: string,
) {
    const client = createServiceRoleClient();
    const { data: feature, error: featureError } = await client
        .from('feature_flags')
        .select('mode')
        .eq('name', 'recipe_variants')
        .maybeSingle();
    if (featureError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch feature flags');
    }
    const enabled = feature?.mode === 'all' || (feature?.mode === 'admin' && appRole === 'admin');
    if (!enabled) {
        return { response: createForbiddenVariantsResponse() };
    }

    const { data: recipe, error: recipeError } = await client
        .from('recipe_details')
        .select('id, user_id, deleted_at, recipe_family_id, name, description, ingredients, steps, tips, category_name, tags, servings, prep_time_minutes, total_time_minutes, diet_type, cuisine, difficulty, is_termorobot, is_grill, is_air_fryer')
        .eq('id', recipeId)
        .eq('user_id', userId)
        .is('deleted_at', null)
        .maybeSingle();
    if (recipeError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch source recipe');
    }
    if (!recipe || !recipe.recipe_family_id) {
        return { response: createNotFoundResponse('Recipe not found or you do not have access to it') };
    }

    const { count, error: countError } = await client
        .from('recipes')
        .select('id', { count: 'exact', head: true })
        .eq('recipe_family_id', recipe.recipe_family_id)
        .is('deleted_at', null);
    if (countError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe variants');
    }
    if ((count ?? 0) >= 10) {
        return { response: createUnprocessableEntityResponse({
            message: 'Nie można utworzyć kolejnego wariantu przepisu.',
            reasons: ['Osiągnięto limit 10 aktywnych wariantów.'],
        }) };
    }

    const tags = Array.isArray(recipe.tags)
        ? (recipe.tags as unknown[])
            .filter((tag): tag is Record<string, unknown> => typeof tag === 'object' && tag !== null)
            .map((tag) => String(tag.name ?? '').trim())
            .filter(Boolean)
        : [];
    return {
        recipe: {
            name: recipe.name ?? '',
            description: recipe.description ?? null,
            ingredients: recipeContentToPrompt(recipe.ingredients),
            steps: recipeContentToPrompt(recipe.steps),
            tips: recipeContentToPrompt(recipe.tips),
            categoryName: recipe.category_name ?? null,
            tags,
            servings: recipe.servings ?? null,
            prepTimeMinutes: recipe.prep_time_minutes ?? null,
            totalTimeMinutes: recipe.total_time_minutes ?? null,
            dietType: recipe.diet_type ?? null,
            cuisine: recipe.cuisine ?? null,
            difficulty: recipe.difficulty ?? null,
            isTermorobot: Boolean(recipe.is_termorobot),
            isGrill: Boolean(recipe.is_grill),
            isAirFryer: Boolean(recipe.is_air_fryer),
        },
    };
}

const CORRECTION_RECIPE_SELECT =
    'id, user_id, deleted_at, name, variant_name, description, ingredients, steps, tips, category_name, tags, servings, prep_time_minutes, total_time_minutes, diet_type, cuisine, difficulty, is_termorobot, is_grill, is_air_fryer';

async function loadCorrectionSourceRecipe(
    recipeId: number,
    userId: string,
) {
    const client = createServiceRoleClient();
    const { data: recipe, error: recipeError } = await client
        .from('recipe_details')
        .select(CORRECTION_RECIPE_SELECT)
        .eq('id', recipeId)
        .eq('user_id', userId)
        .is('deleted_at', null)
        .maybeSingle();
    if (recipeError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch source recipe');
    }
    if (!recipe) {
        return { response: createNotFoundResponse('Recipe not found or you do not have access to it') };
    }

    const tags = Array.isArray(recipe.tags)
        ? (recipe.tags as unknown[])
            .filter((tag): tag is Record<string, unknown> => typeof tag === 'object' && tag !== null)
            .map((tag) => String(tag.name ?? '').trim())
            .filter(Boolean)
        : [];

    return {
        recipe: {
            name: recipe.name ?? '',
            variantName: recipe.variant_name ?? null,
            description: recipe.description ?? null,
            ingredients: recipeContentToPrompt(recipe.ingredients),
            steps: recipeContentToPrompt(recipe.steps),
            tips: recipeContentToPrompt(recipe.tips),
            categoryName: recipe.category_name ?? null,
            tags,
            servings: recipe.servings ?? null,
            prepTimeMinutes: recipe.prep_time_minutes ?? null,
            totalTimeMinutes: recipe.total_time_minutes ?? null,
            dietType: recipe.diet_type ?? null,
            cuisine: recipe.cuisine ?? null,
            difficulty: recipe.difficulty ?? null,
            isTermorobot: Boolean(recipe.is_termorobot),
            isGrill: Boolean(recipe.is_grill),
            isAirFryer: Boolean(recipe.is_air_fryer),
        },
    };
}

async function parseOptionalJsonBody(req: Request): Promise<{ ok: true; body: unknown } | { ok: false }> {
    const rawBody = await req.text();
    if (!rawBody.trim()) {
        return { ok: true, body: {} };
    }

    try {
        return { ok: true, body: JSON.parse(rawBody) };
    } catch {
        return { ok: false };
    }
}

// #endregion

// #region --- URL Parsing Helpers ---

/**
 * Extracts the path after /functions/v1/ai from the URL.
 */
function getPathFromUrl(url: string): string {
    const urlObj = new URL(url);
    const pathname = urlObj.pathname;

    // Match patterns like /functions/v1/ai or /ai
    const match = pathname.match(/(?:\/functions\/v1)?\/ai(.*)/);
    return match ? match[1] : '';
}

// #endregion

// #region --- Helpers ---

/**
 * Decodes base64 string to Uint8Array.
 * Throws ApplicationError if decoding fails.
 */
function decodeBase64(base64String: string): Uint8Array {
    const bytes = tryDecodeBase64(base64String);
    if (bytes !== null) return bytes;
    throw new ApplicationError('VALIDATION_ERROR', 'Invalid base64 encoding in image data');
}

// #endregion

// #region --- Handlers ---

/**
 * Handles POST /ai/recipes/draft request.
 * Generates a recipe draft from text, image, or URL using AI.
 *
 * Available to authenticated users with a supported application role.
 *
 * @param req - The incoming HTTP request
 * @returns Response with generated recipe draft or error
 */
async function handlePostAiRecipesDraft(req: Request): Promise<Response> {
    const startTime = Date.now();
    
    try {
        logger.info('Handling POST /ai/recipes/draft request');

        // Step 1: Authenticate user (JWT verification)
        const { user } = await getAuthenticatedContext(req);

        logger.info('User authenticated for AI recipe draft', {
            userId: user.id,
        });

        // Step 2: Read the application role used by credit enforcement
        const token = extractAuthToken(req);
        const jwtPayload = extractAndValidateAppRole(token);

        logger.info('AI recipe draft access verified', {
            userId: user.id,
            appRole: jwtPayload.app_role,
        });

        // Step 3: Reject clearly oversized bodies before JSON parsing.
        const contentLength = Number(req.headers.get('Content-Length'));
        if (Number.isFinite(contentLength) && contentLength > MAX_DRAFT_REQUEST_BODY_BYTES) {
            logger.warn('Recipe draft request body exceeds limit', { userId: user.id, contentLength });
            return createPayloadTooLargeResponse(
                'Total size of images exceeds maximum allowed size of 15 MB',
                { limit: 'total', max_bytes: MAX_TOTAL_DRAFT_IMAGES_SIZE_BYTES },
            );
        }

        // Step 4: Parse request body
        let body: unknown;
        try {
            body = await req.json();
        } catch {
            logger.warn('Invalid JSON in request body', { userId: user.id });
            return new Response(
                JSON.stringify({
                    code: 'VALIDATION_ERROR',
                    message: 'Invalid JSON in request body',
                }),
                {
                    status: 400,
                    headers: { 'Content-Type': 'application/json' },
                }
            );
        }

        // Validate request body with Zod schema
        const validationResult = AiRecipeDraftRequestSchema.safeParse(body);

        if (!validationResult.success) {
            logger.warn('Request validation failed', {
                userId: user.id,
                errors: validationResult.error.errors,
            });
            const source = typeof body === 'object' && body !== null
                ? (body as Record<string, unknown>).source
                : undefined;
            return source === 'url'
                ? createInvalidUrlResponse(validationResult.error)
                : createValidationErrorResponse(validationResult.error);
        }

        const requestData = validationResult.data;
        let variantSourceRecipe: Awaited<ReturnType<typeof loadVariantSourceRecipe>>['recipe'];
        if (requestData.source === 'variant_instruction') {
            const access = await loadVariantSourceRecipe(
                requestData.recipe_id,
                user.id,
                jwtPayload.app_role,
            );
            if (access.response) return access.response;
            variantSourceRecipe = access.recipe;
        }

        // Process based on source type
        let inputText: string | undefined;
        let images: Array<{ bytes: Uint8Array; mimeType: string }> | undefined;
        let imageDetail: 'high' | undefined;
        let usedLegacyImageField = false;
        let totalImageBytes: number | undefined;
        let inputUrl: string | undefined;

        if (requestData.source === 'text') {
            inputText = requestData.text.trim();
            
            logger.info('Processing text source', {
                userId: user.id,
                textLength: inputText.length,
            });
        } else if (requestData.source === 'image') {
            const resolvedImages = resolveDraftImages(requestData);
            usedLegacyImageField = resolvedImages.usedLegacyImageField;
            const decodedImages = decodeDraftImages(resolvedImages.images);
            if (!decodedImages.ok) {
                if (decodedImages.reason === 'INVALID_BASE64') {
                    const fieldPrefix = usedLegacyImageField ? 'image' : `images.${decodedImages.index}`;
                    return createFieldValidationErrorResponse(
                        `${fieldPrefix}.data_base64`,
                        'Invalid base64 encoding in image data',
                    );
                }
                if (decodedImages.limit === 'per_file') {
                    const imageNumber = (decodedImages.index ?? 0) + 1;
                    const message = usedLegacyImageField
                        ? 'Image size exceeds maximum allowed size of 10 MB'
                        : `Image ${imageNumber} exceeds maximum allowed size of 10 MB`;
                    logger.warn('Draft image exceeds per-file limit', {
                        userId: user.id,
                        imageIndex: decodedImages.index,
                    });
                    return createPayloadTooLargeResponse(message, {
                        limit: 'per_file',
                        max_bytes: MAX_DRAFT_IMAGE_SIZE_BYTES,
                    });
                }
                logger.warn('Draft images exceed total size limit', { userId: user.id });
                return createPayloadTooLargeResponse(
                    'Total size of images exceeds maximum allowed size of 15 MB',
                    { limit: 'total', max_bytes: MAX_TOTAL_DRAFT_IMAGES_SIZE_BYTES },
                );
            }
            images = decodedImages.images;
            totalImageBytes = decodedImages.totalBytes;
            imageDetail = usedLegacyImageField ? undefined : DRAFT_IMAGE_DETAIL;
            inputText = requestData.text;

            logger.info('Processing image source', {
                userId: user.id,
                imagesCount: images.length,
                totalImageBytes,
                usedLegacyImageField,
                imageDetail,
                textLength: inputText?.length,
            });
        } else if (requestData.source === 'url') {
            inputUrl = requestData.url;
            logger.info('Processing URL source', {
                userId: user.id,
                urlPrefix: inputUrl.substring(0, 50),
            });
        } else if (requestData.source === 'variant_instruction') {
            logger.info('Processing saved recipe variant instruction', {
                userId: user.id,
                recipeId: requestData.recipe_id,
                instructionLength: requestData.instruction.length,
            });
        }

        const supabaseAdmin = createServiceRoleClient();
        await checkAndDeductCredits({
            supabaseAdmin,
            userId: user.id,
            creditType: 'draft',
            appRole: jwtPayload.app_role,
        });

        let result: Awaited<ReturnType<typeof generateRecipeDraft>>;
        try {
            result = await generateRecipeDraft({
                userId: user.id,
                source: requestData.source,
                text: inputText,
                images,
                imageDetail,
                url: inputUrl,
                variantInstruction: requestData.source === 'variant_instruction'
                    ? requestData.instruction
                    : undefined,
                sourceRecipe: variantSourceRecipe,
                language: requestData.language,
            });
        } catch (error) {
            await refundCreditAfterFailure({
                supabaseAdmin,
                userId: user.id,
                creditType: 'draft',
                appRole: jwtPayload.app_role,
            });
            throw error;
        }

        const duration = Date.now() - startTime;

        // Handle service result
        if (!result.success) {
            await refundCreditAfterFailure({
                supabaseAdmin,
                userId: user.id,
                creditType: 'draft',
                appRole: jwtPayload.app_role,
            });

            logger.warn('Recipe draft generation failed - not a valid single recipe', {
                userId: user.id,
                reasons: result.reasons,
                duration,
            });
            return createUnprocessableEntityResponse({
                message: 'The provided content does not describe a valid single recipe',
                reasons: result.reasons,
            });
        }

        deductCreditAfterSuccess({
            userId: user.id,
            creditType: 'draft',
            appRole: jwtPayload.app_role,
        });

        logger.info('Recipe draft generated successfully', {
            userId: user.id,
            recipeName: result.data.draft.name,
            tagsCount: result.data.draft.tags.length,
            hasTips: !!result.data.draft.tips_raw,
            warningsCount: result.data.meta.warnings.length,
            hasServings: result.data.draft.servings !== null,
            hasTimes:
                result.data.draft.prep_time_minutes !== null ||
                result.data.draft.total_time_minutes !== null,
            confidence: result.data.meta.confidence,
            imageWarningsCount: result.data.meta.image_warnings?.length ?? 0,
            duration,
        });

        return createSuccessResponse<AiRecipeDraftResponseDto>(result.data);
    } catch (error) {
        const duration = Date.now() - startTime;
        
        // Handle rate limiting errors
        if (error instanceof ApplicationError && error.code === 'TOO_MANY_REQUESTS') {
            logger.warn('Rate limit exceeded', { duration });
            return createTooManyRequestsResponse(error.message, 60);
        }

        logger.error('Error in handlePostAiRecipesDraft', {
            error: error instanceof Error ? error.message : 'Unknown error',
            duration,
        });

        return handleError(error);
    }
}

async function handlePostAiRecipesWebSearchDraft(req: Request): Promise<Response> {
    try {
        const { user } = await getAuthenticatedContext(req);
        const token = extractAuthToken(req);
        const jwtPayload = extractAndValidateAppRole(token);
        if (jwtPayload.app_role !== 'admin') {
            return new Response(JSON.stringify({
                code: 'FORBIDDEN',
                message: 'Administrator role required',
            }), { status: 403, headers: { 'Content-Type': 'application/json' } });
        }

        let body: unknown;
        try {
            body = await req.json();
        } catch {
            return new Response(JSON.stringify({
                code: 'VALIDATION_ERROR',
                message: 'Invalid JSON in request body',
            }), { status: 400, headers: { 'Content-Type': 'application/json' } });
        }
        const parsed = AiAdminWebRecipeSearchRequestSchema.safeParse(body);
        if (!parsed.success) return createValidationErrorResponse(parsed.error);

        const result = await searchWebRecipeDraft(user.id, parsed.data.instruction);
        return createSuccessResponse<AiAdminWebRecipeSearchResponseDto>(result);
    } catch (error) {
        return handleError(error);
    }
}

/**
 * Handles POST /ai/recipes/{id}/correct request.
 * Runs editorial correction of the current saved variant without persisting it.
 */
async function handlePostAiRecipesCorrect(req: Request, rawRecipeId: string): Promise<Response> {
    const startTime = Date.now();

    try {
        logger.info('Handling POST /ai/recipes/{id}/correct request');

        const { user } = await getAuthenticatedContext(req);
        const token = extractAuthToken(req);
        const jwtPayload = extractAndValidateAppRole(token);

        const idResult = AiRecipeCorrectIdSchema.safeParse(rawRecipeId);
        if (!idResult.success) {
            logger.warn('Editorial correction recipe id validation failed', {
                userId: user.id,
                errors: idResult.error.errors,
            });
            return createValidationErrorResponse(idResult.error);
        }

        const parsedBody = await parseOptionalJsonBody(req);
        if (!parsedBody.ok) {
            logger.warn('Invalid JSON in editorial correction request body', { userId: user.id });
            return new Response(
                JSON.stringify({
                    code: 'VALIDATION_ERROR',
                    message: 'Invalid JSON in request body',
                }),
                {
                    status: 400,
                    headers: { 'Content-Type': 'application/json' },
                },
            );
        }

        const bodyResult = AiRecipeCorrectRequestSchema.safeParse(parsedBody.body);
        if (!bodyResult.success) {
            logger.warn('Editorial correction request validation failed', {
                userId: user.id,
                errors: bodyResult.error.errors,
            });
            return createValidationErrorResponse(bodyResult.error);
        }

        const recipeId = idResult.data;
        const access = await loadCorrectionSourceRecipe(recipeId, user.id);
        if (access.response) {
            logger.warn('Editorial correction source recipe not found', {
                userId: user.id,
                recipeId,
            });
            return access.response;
        }

        const supabaseAdmin = createServiceRoleClient();
        await checkAndDeductCredits({
            supabaseAdmin,
            userId: user.id,
            creditType: 'draft',
            appRole: jwtPayload.app_role,
        });

        let result: Awaited<ReturnType<typeof generateRecipeCorrection>>;
        try {
            result = await generateRecipeCorrection({
                userId: user.id,
                sourceRecipe: access.recipe,
                language: bodyResult.data.language?.trim() || 'pl',
            });
        } catch (error) {
            await refundCreditAfterFailure({
                supabaseAdmin,
                userId: user.id,
                creditType: 'draft',
                appRole: jwtPayload.app_role,
            });
            throw error;
        }

        if (!result.success) {
            await refundCreditAfterFailure({
                supabaseAdmin,
                userId: user.id,
                creditType: 'draft',
                appRole: jwtPayload.app_role,
            });
            logger.warn('Editorial correction rejected by model or validation', {
                userId: user.id,
                recipeId,
                reasons: result.reasons,
                duration: Date.now() - startTime,
            });
            return createUnprocessableEntityResponse({
                message: 'The provided content does not describe a valid single recipe',
                reasons: result.reasons,
            });
        }

        try {
            const stillOwned = await loadCorrectionSourceRecipe(recipeId, user.id);
            if (stillOwned.response) {
                await refundCreditAfterFailure({
                    supabaseAdmin,
                    userId: user.id,
                    creditType: 'draft',
                    appRole: jwtPayload.app_role,
                });
                logger.warn('Editorial correction source disappeared during generation', {
                    userId: user.id,
                    recipeId,
                });
                return stillOwned.response;
            }
        } catch (error) {
            await refundCreditAfterFailure({
                supabaseAdmin,
                userId: user.id,
                creditType: 'draft',
                appRole: jwtPayload.app_role,
            });
            throw error;
        }

        deductCreditAfterSuccess({
            userId: user.id,
            creditType: 'draft',
            appRole: jwtPayload.app_role,
        });

        logger.info('Editorial correction generated successfully', {
            userId: user.id,
            recipeId,
            recipeName: result.data.draft.name,
            changesSummaryCount: result.data.meta.changes_summary?.length ?? 0,
            duration: Date.now() - startTime,
        });

        return createSuccessResponse<AiRecipeDraftResponseDto>(result.data);
    } catch (error) {
        logger.error('Error in handlePostAiRecipesCorrect', {
            error: error instanceof Error ? error.message : 'Unknown error',
            duration: Date.now() - startTime,
        });
        return handleError(error);
    }
}

/**
 * Handles POST /ai/recipes/image request.
 * Generates a preview image of a recipe dish using AI.
 * 
 * Premium feature - requires app_role of 'premium' or 'admin'.
 *
 * @param req - The incoming HTTP request
 * @returns Response with generated image (base64) or error
 */
async function handlePostAiRecipesImage(req: Request): Promise<Response> {
    const startTime = Date.now();

    try {
        logger.info('Handling POST /ai/recipes/image request');

        // Step 1: Authenticate user (JWT verification)
        const { user } = await getAuthenticatedContext(req);

        logger.info('User authenticated for AI recipe image', {
            userId: user.id,
        });

        // Step 2: Premium gating - verify app_role
        const token = extractAuthToken(req);
        const jwtPayload = extractAndValidateAppRole(token);

        if (jwtPayload.app_role === 'user') {
            logger.warn('Non-premium user attempted to access recipe image generation', {
                userId: user.id,
                appRole: jwtPayload.app_role,
            });
            return createForbiddenPremiumResponse();
        }

        logger.info('Premium access verified', {
            userId: user.id,
            appRole: jwtPayload.app_role,
        });

        // Step 3: Parse request body
        let body: unknown;
        let rawBodyString: string;
        try {
            rawBodyString = await req.text();
            
            // Check payload size limit (DoS protection)
            if (rawBodyString.length > MAX_IMAGE_REQUEST_PAYLOAD_SIZE) {
                logger.warn('Request payload too large', {
                    userId: user.id,
                    size: rawBodyString.length,
                    maxSize: MAX_IMAGE_REQUEST_PAYLOAD_SIZE,
                });
                return createPayloadTooLargeResponse(
                    `Request payload exceeds maximum allowed size of ${MAX_IMAGE_REQUEST_PAYLOAD_SIZE} characters`
                );
            }
            
            body = JSON.parse(rawBodyString);
        } catch {
            logger.warn('Invalid JSON in request body', { userId: user.id });
            return new Response(
                JSON.stringify({
                    code: 'VALIDATION_ERROR',
                    message: 'Invalid JSON in request body',
                }),
                {
                    status: 400,
                    headers: { 'Content-Type': 'application/json' },
                }
            );
        }

        // Step 4: Validate request body with Zod schema
        const validationResult = AiRecipeImageRequestSchema.safeParse(body);

        if (!validationResult.success) {
            logger.warn('Request validation failed', {
                userId: user.id,
                errors: validationResult.error.errors,
            });
            return createValidationErrorResponse(validationResult.error);
        }

        const requestData = validationResult.data;
        const recipeId = requestData.recipe.id ?? null;
        let supabase = getSupabaseClientWithAuth(token);

        // Step 5: Ownership check - only for edit flow (when recipe.id is provided)
        if (recipeId !== null) {
            const { data: recipeExists, error: recipeError } = await supabase
                .from('recipes')
                .select('id')
                .eq('id', recipeId)
                .is('deleted_at', null)
                .single();

            if (recipeError || !recipeExists) {
                logger.warn('Recipe not found or not owned by user', {
                    userId: user.id,
                    recipeId,
                    error: recipeError?.message,
                });
                return createNotFoundResponse(
                    'Recipe not found or you do not have access to it'
                );
            }

            logger.info('Recipe ownership verified', {
                userId: user.id,
                recipeId,
            });
        } else {
            logger.info('Skipping recipe ownership check for create flow (no recipe.id)', {
                userId: user.id,
            });
        }

        // Step 6: Resolve mode (auto -> recipe_only or with_reference)
        const requestMode = requestData.mode || 'auto';
        const hasReferenceImage = !!requestData.reference_image;
        
        let resolvedMode: Exclude<AiRecipeImageMode, 'auto'>;
        if (requestMode === 'auto') {
            resolvedMode = hasReferenceImage ? 'with_reference' : 'recipe_only';
            logger.info('Mode auto-resolved', {
                userId: user.id,
                recipeId,
                hasReferenceImage,
                resolvedMode,
            });
        } else {
            resolvedMode = requestMode as Exclude<AiRecipeImageMode, 'auto'>;
            logger.info('Mode explicitly set', {
                userId: user.id,
                recipeId,
                resolvedMode,
            });
        }

        // Step 7: Enforce server-side rate limit per user (cost protection)
        const rateLimitCheck = await checkAiImageRateLimitWithStorage({
            userId: user.id,
            supabaseClient: supabase,
            appRole: jwtPayload.app_role,
        });
        if (!rateLimitCheck.allowed) {
            logger.warn('AI image rate limit exceeded', {
                userId: user.id,
                recipeId,
                violatedWindow: rateLimitCheck.violatedWindow,
                retryAfterSeconds: rateLimitCheck.retryAfterSeconds,
            });
            return createTooManyRequestsResponse(
                'Rate limit exceeded for AI image generation. Please try again later.',
                rateLimitCheck.retryAfterSeconds
            );
        }

        // Step 8: Handle reference image (if present)
        let referenceImageData: ReferenceImageData | undefined;
        const warnings: string[] = [];

        if (requestData.reference_image) {
            try {
                if (requestData.reference_image.source === 'storage_path') {
                    // Download from Supabase Storage
                    const imagePath = requestData.reference_image.image_path;
                    
                    logger.info('Downloading reference image from storage', {
                        userId: user.id,
                        recipeId,
                        imagePath: imagePath.substring(0, 50) + '...', // log prefix only for security
                    });

                    // Bucket name is fixed (image_path contains only the file path within the bucket)
                    const bucket = 'recipe-images';
                    const filePath = imagePath;

                    const { data: imageBlob, error: downloadError } = await supabase
                        .storage
                        .from(bucket)
                        .download(filePath);

                    if (downloadError || !imageBlob) {
                        logger.warn('Failed to download reference image from storage', {
                            userId: user.id,
                            recipeId,
                            bucket,
                            filePath,
                            error: downloadError,
                        });
                        
                        // Fallback: if mode=auto, switch to recipe_only
                        if (requestMode === 'auto') {
                            resolvedMode = 'recipe_only';
                            warnings.push('Reference image could not be loaded, using recipe_only mode');
                            logger.info('Falling back to recipe_only mode', {
                                userId: user.id,
                                recipeId,
                            });
                        } else {
                            return createNotFoundResponse(
                                'Reference image not found or you do not have access to it'
                            );
                        }
                    } else {
                        // Convert Blob to Uint8Array
                        const arrayBuffer = await imageBlob.arrayBuffer();
                        const bytes = new Uint8Array(arrayBuffer);

                        // Validate size
                        if (bytes.length > MAX_REFERENCE_IMAGE_SIZE_BYTES) {
                            const maxSizeMB = MAX_REFERENCE_IMAGE_SIZE_BYTES / (1024 * 1024);
                            logger.warn('Reference image from storage exceeds size limit', {
                                userId: user.id,
                                recipeId,
                                imageSize: bytes.length,
                                maxSize: MAX_REFERENCE_IMAGE_SIZE_BYTES,
                            });
                            return createPayloadTooLargeResponse(
                                `Reference image size exceeds maximum allowed size of ${maxSizeMB} MB`
                            );
                        }

                        referenceImageData = {
                            bytes,
                            mimeType: imageBlob.type || 'image/jpeg', // default fallback
                            source: 'storage_path',
                        };

                        logger.info('Reference image loaded from storage', {
                            userId: user.id,
                            recipeId,
                            imageSize: bytes.length,
                            mimeType: referenceImageData.mimeType,
                        });
                    }
                } else if (requestData.reference_image.source === 'base64') {
                    // Decode base64
                    logger.info('Decoding reference image from base64', {
                        userId: user.id,
                        recipeId,
                    });

                    const bytes = decodeBase64(requestData.reference_image.data_base64);

                    // Validate size
                    if (bytes.length > MAX_REFERENCE_IMAGE_SIZE_BYTES) {
                        const maxSizeMB = MAX_REFERENCE_IMAGE_SIZE_BYTES / (1024 * 1024);
                        logger.warn('Reference image from base64 exceeds size limit', {
                            userId: user.id,
                            recipeId,
                            imageSize: bytes.length,
                            maxSize: MAX_REFERENCE_IMAGE_SIZE_BYTES,
                        });
                        return createPayloadTooLargeResponse(
                            `Reference image size exceeds maximum allowed size of ${maxSizeMB} MB`
                        );
                    }

                    referenceImageData = {
                        bytes,
                        mimeType: requestData.reference_image.mime_type,
                        source: 'base64',
                    };

                    logger.info('Reference image decoded from base64', {
                        userId: user.id,
                        recipeId,
                        imageSize: bytes.length,
                        mimeType: referenceImageData.mimeType,
                    });
                }
            } catch (error) {
                logger.error('Error processing reference image', {
                    userId: user.id,
                    recipeId,
                    error: error instanceof Error ? error.message : 'Unknown error',
                });

                // Fallback: if mode=auto, switch to recipe_only
                if (requestMode === 'auto') {
                    resolvedMode = 'recipe_only';
                    warnings.push('Reference image processing failed, using recipe_only mode');
                    referenceImageData = undefined;
                } else {
                    throw error;
                }
            }
        }

        const supabaseAdmin = createServiceRoleClient();
        await checkAndDeductCredits({
            supabaseAdmin,
            userId: user.id,
            creditType: 'image',
            appRole: jwtPayload.app_role,
        });

        // Step 9: Call service to generate recipe image
        let result: Awaited<ReturnType<typeof generateRecipeImage>>;
        try {
            result = await generateRecipeImage({
                userId: user.id,
                recipe: requestData.recipe,
                language: requestData.language,
                promptHint: requestData.prompt_hint,
                resolvedMode,
                referenceImage: referenceImageData,
            });
        } catch (error) {
            await refundCreditAfterFailure({
                supabaseAdmin,
                userId: user.id,
                creditType: 'image',
                appRole: jwtPayload.app_role,
            });
            throw error;
        }

        const duration = Date.now() - startTime;

        // Step 10: Handle service result
        if (!result.success) {
            await refundCreditAfterFailure({
                supabaseAdmin,
                userId: user.id,
                creditType: 'image',
                appRole: jwtPayload.app_role,
            });

            logger.warn('Recipe image generation failed - insufficient information', {
                userId: user.id,
                recipeId,
                reasons: result.reasons,
                duration,
            });
            return createImageUnprocessableEntityResponse({
                message: 'Insufficient information to generate a sensible dish image',
                reasons: result.reasons,
            });
        }

        // Merge handler warnings with service warnings
        if (warnings.length > 0) {
            result.data.meta.warnings = [...warnings, ...result.data.meta.warnings];
        }

        deductCreditAfterSuccess({
            userId: user.id,
            creditType: 'image',
            appRole: jwtPayload.app_role,
        });

        logger.info('Recipe image generated successfully', {
            userId: user.id,
            recipeId,
            mode: result.data.meta.mode,
            hasWarnings: result.data.meta.warnings.length > 0,
            duration,
        });

        return createSuccessResponse<AiRecipeImageResponseDto>(result.data);
    } catch (error) {
        const duration = Date.now() - startTime;

        // Handle rate limiting errors
        if (error instanceof ApplicationError && error.code === 'TOO_MANY_REQUESTS') {
            logger.warn('Rate limit exceeded for image generation', { duration });
            return createTooManyRequestsResponse(error.message, 60);
        }

        logger.error('Error in handlePostAiRecipesImage', {
            error: error instanceof Error ? error.message : 'Unknown error',
            duration,
        });

        return handleError(error);
    }
}

/**
 * Handles POST /ai/recipes/normalized-ingredients request.
 * Normalizes recipe ingredients to structured format for shopping lists.
 *
 * @param req - The incoming HTTP request
 * @returns Response with normalized ingredients or error
 */
async function handlePostAiRecipesNormalizedIngredients(req: Request): Promise<Response> {
    const startTime = Date.now();

    try {
        logger.info('Handling POST /ai/recipes/normalized-ingredients request');

        // Step 1: Authenticate user
        const { user } = await getAuthenticatedContext(req);

        logger.info('User authenticated for AI normalized ingredients', {
            userId: user.id,
        });

        // Step 2: Parse request body
        let body: unknown;
        try {
            body = await req.json();
        } catch {
            logger.warn('Invalid JSON in request body', { userId: user.id });
            return new Response(
                JSON.stringify({
                    code: 'VALIDATION_ERROR',
                    message: 'Invalid JSON in request body',
                }),
                {
                    status: 400,
                    headers: { 'Content-Type': 'application/json' },
                }
            );
        }

        // Step 3: Validate request body with Zod schema
        const validationResult = AiNormalizedIngredientsRequestSchema.safeParse(body);

        if (!validationResult.success) {
            logger.warn('Request validation failed', {
                userId: user.id,
                errors: validationResult.error.errors,
            });
            return createValidationErrorResponse(validationResult.error);
        }

        const requestData = validationResult.data;

        // Step 4: Verify recipe access (RLS + anti-leak check)
        const token = extractAuthToken(req);
        const supabase = getSupabaseClientWithAuth(token);
        
        const { data: recipeExists, error: recipeError } = await supabase
            .from('recipes')
            .select('id')
            .eq('id', requestData.recipe_id)
            .is('deleted_at', null)
            .single();

        if (recipeError || !recipeExists) {
            logger.warn('Recipe not found or not owned by user', {
                userId: user.id,
                recipeId: requestData.recipe_id,
                error: recipeError?.message,
            });
            return createNotFoundResponse(
                'Recipe not found or you do not have access to it'
            );
        }

        logger.info('Recipe access verified', {
            userId: user.id,
            recipeId: requestData.recipe_id,
        });

        // Step 5: Pre-processing - filter only type='item'
        const ingredientItems = requestData.ingredients.filter(item => item.type === 'item');

        if (ingredientItems.length === 0) {
            logger.warn('No ingredient items to normalize', {
                userId: user.id,
                recipeId: requestData.recipe_id,
                totalItems: requestData.ingredients.length,
            });
            return new Response(
                JSON.stringify({
                    code: 'VALIDATION_ERROR',
                    message: 'No ingredient items to normalize (only headers or empty list)',
                }),
                {
                    status: 400,
                    headers: { 'Content-Type': 'application/json' },
                }
            );
        }

        logger.info('Pre-processing completed', {
            userId: user.id,
            recipeId: requestData.recipe_id,
            originalCount: requestData.ingredients.length,
            itemsCount: ingredientItems.length,
        });

        // Step 6: Call service to generate normalized ingredients
        const result = await generateNormalizedIngredients({
            userId: user.id,
            recipeId: requestData.recipe_id,
            ingredientItems,
            allowedUnits: requestData.allowed_units,
            language: requestData.language,
        });

        const duration = Date.now() - startTime;

        // Step 7: Handle service result
        if (!result.success) {
            logger.warn('Normalized ingredients generation failed', {
                userId: user.id,
                recipeId: requestData.recipe_id,
                reasons: result.reasons,
                duration,
            });
            return new Response(
                JSON.stringify({
                    message: 'Failed to normalize ingredients',
                    reasons: result.reasons,
                }),
                {
                    status: 422,
                    headers: { 'Content-Type': 'application/json' },
                }
            );
        }

        logger.info('Normalized ingredients generated successfully', {
            userId: user.id,
            recipeId: requestData.recipe_id,
            normalizedCount: result.data.normalized_ingredients.length,
            confidence: result.data.meta.confidence,
            duration,
        });

        return createSuccessResponse<AiNormalizedIngredientsResponseDto>(result.data);
    } catch (error) {
        const duration = Date.now() - startTime;

        // Handle rate limiting errors
        if (error instanceof ApplicationError && error.code === 'TOO_MANY_REQUESTS') {
            logger.warn('Rate limit exceeded for normalized ingredients', { duration });
            return createTooManyRequestsResponse(error.message, 60);
        }

        logger.error('Error in handlePostAiRecipesNormalizedIngredients', {
            error: error instanceof Error ? error.message : 'Unknown error',
            duration,
        });

        return handleError(error);
    }
}

// #endregion

// #region --- Router ---

/**
 * AI router - routes HTTP requests to appropriate handlers.
 * Handles all AI-related endpoints with URL pattern matching.
 *
 * Supported routes:
 * - GET /ai/credits - Return the authenticated user's AI credit balance
 * - POST /ai/recipes/draft - Generate recipe draft from text, image, or URL
 * - POST /ai/recipes/{id}/correct - Editorial correction of a saved recipe variant
 * - POST /ai/recipes/image - Generate preview image of a recipe dish (premium)
 * - POST /ai/recipes/normalized-ingredients - Normalize ingredients for shopping lists
 */
export async function aiRouter(req: Request): Promise<Response> {
    const method = req.method.toUpperCase();
    const path = getPathFromUrl(req.url);

    logger.debug('Routing AI request', { method, path });

    // Route: GET /ai/credits
    if (path === '/credits' || path === '/credits/') {
        if (method === 'GET') {
            return handleGetAiCredits(req);
        }
        return createMethodNotAllowedResponse(['GET']);
    }

    // Route: POST /ai/recipes/normalized-ingredients (check first - most specific path)
    if (path === '/recipes/normalized-ingredients' || path === '/recipes/normalized-ingredients/') {
        if (method === 'POST') {
            return handlePostAiRecipesNormalizedIngredients(req);
        }
        return createMethodNotAllowedResponse(['POST']);
    }

    // Route: POST /ai/recipes/image
    if (path === '/recipes/image' || path === '/recipes/image/') {
        if (method === 'POST') {
            return handlePostAiRecipesImage(req);
        }
        return createMethodNotAllowedResponse(['POST']);
    }

    // Route: POST /ai/recipes/web-search-draft
    if (path === '/recipes/web-search-draft' || path === '/recipes/web-search-draft/') {
        if (method === 'POST') {
            return handlePostAiRecipesWebSearchDraft(req);
        }
        return createMethodNotAllowedResponse(['POST']);
    }

    // Route: POST /ai/recipes/{id}/correct (before /recipes/draft)
    const correctionMatch = path.match(/^\/recipes\/([^/]+)\/correct\/?$/);
    if (correctionMatch) {
        if (method === 'POST') {
            return handlePostAiRecipesCorrect(req, correctionMatch[1]);
        }
        return createMethodNotAllowedResponse(['POST']);
    }

    // Route: POST /ai/recipes/draft
    if (path === '/recipes/draft' || path === '/recipes/draft/') {
        if (method === 'POST') {
            return handlePostAiRecipesDraft(req);
        }
        return createMethodNotAllowedResponse(['POST']);
    }

    // No matching route found
    logger.warn('AI route not found', { method, path });
    return new Response(
        JSON.stringify({
            code: 'NOT_FOUND',
            message: 'Endpoint not found',
        }),
        {
            status: 404,
            headers: { 'Content-Type': 'application/json' },
        }
    );
}

// #endregion

