import { createServiceRoleClient, type TypedSupabaseClient } from '../_shared/supabase-client.ts';
import { ApplicationError } from '../_shared/errors.ts';
import { logger } from '../_shared/logger.ts';

export interface RecipeVariantSummaryDto {
    recipe_id: number;
    variant_name: string;
    is_default: boolean;
    sort_order: number;
    image_path: string | null;
    text_origin: 'human' | 'ai' | null;
    diet_warning: boolean;
    chips: {
        diet_type: string | null;
        is_termorobot: boolean;
        is_grill: boolean;
        is_air_fryer: boolean;
        difficulty: string | null;
        servings: number | null;
    };
}

export interface RecipeVariantsResponseDto {
    data: RecipeVariantSummaryDto[];
}

export interface RecipeUsageDto {
    plan: number;
    collections: number;
    shopping_list: number;
}

function mapRpcError(error: { code?: string; message?: string }): never {
    if (error.code === 'P0003') throw new ApplicationError('FORBIDDEN', 'Recipe variants feature is disabled');
    if (error.code === 'P0002') throw new ApplicationError('NOT_FOUND', 'Recipe not found');
    if (error.code === 'P0009') throw new ApplicationError('CONFLICT', error.message ?? 'Operation conflicts with recipe variant rules');
    if (error.code === '23505') throw new ApplicationError('CONFLICT', 'Variant name already exists');
    if (error.code === 'P0001') throw new ApplicationError('VALIDATION_ERROR', error.message ?? 'Invalid recipe content');
    if (error.code === '22023') throw new ApplicationError('VALIDATION_ERROR', error.message ?? 'Invalid variant data');
    logger.error('Recipe variant RPC failed', {
        errorCode: error.code,
        errorMessage: error.message,
    });
    throw new ApplicationError('INTERNAL_ERROR', 'Recipe variant operation failed');
}

interface RpcClient {
    rpc(name: string, args: Record<string, unknown>): Promise<{ data: unknown; error: { code?: string; message?: string } | null }>;
}

interface VariantRow {
    recipe_id: number;
    variant_name: string;
    is_default: boolean;
    sort_order: number;
    image_path: string | null;
    text_origin: 'human' | 'ai' | null;
    diet_warning: boolean;
    diet_type: string | null;
    is_termorobot: boolean;
    is_grill: boolean;
    is_air_fryer: boolean;
    difficulty: string | null;
    servings: number | null;
    image_origin?: 'photography' | 'significant_modification' | 'full_visualization' | null;
    image_origin_locked?: boolean;
}

type RecipeImageOrigin =
    | 'photography'
    | 'significant_modification'
    | 'full_visualization';

async function getVariantImageOrigins(
    client: TypedSupabaseClient,
    rows: VariantRow[],
): Promise<Map<number, RecipeImageOrigin | null>> {
    const ids = rows.map((row) => Number(row.recipe_id));
    if (ids.length === 0) return new Map();

    const { data, error } = await client
        .from('recipes')
        .select('id, image_path, image_origin')
        .in('id', ids);
    if (error) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe image origins');
    }

    return new Map((data ?? []).map((row) => {
        const value = row as {
            id: number;
            image_path: string | null;
            image_origin: RecipeImageOrigin | null;
        };
        return [
            Number(value.id),
            value.image_path?.trim() ? value.image_origin ?? null : null,
        ];
    }));
}
interface CreateVariantResult {
    recipe_id: number;
    source_image_path?: string | null;
    source_image_origin?: VariantRow['image_origin'];
    source_image_origin_locked?: boolean;
    image_warning?: string | null;
}
export interface CreateAiRecipeVariantInput {
    variantName: string;
    familyName: string | null;
    visibility: 'PRIVATE' | 'SHARED' | 'PUBLIC';
    description: string | null;
    ingredientsRaw: string;
    stepsRaw: string;
    tags: string[];
    tipsRaw: string | null;
    categoryId: number | null;
    servings: number | null;
    prepTimeMinutes: number | null;
    totalTimeMinutes: number | null;
    dietType: string | null;
    cuisine: string | null;
    difficulty: string | null;
    isTermorobot: boolean;
    isGrill: boolean;
    isAirFryer?: boolean;
    instruction?: string | null;
}
interface UsageResult { plan: number; collections: number; shopping_list: number }

function rpcClient(client?: TypedSupabaseClient): RpcClient {
    return (client ?? createServiceRoleClient()) as unknown as RpcClient;
}

export async function listRecipeVariants(
    _client: TypedSupabaseClient,
    recipeId: number,
    userId: string,
    isAdmin: boolean,
): Promise<RecipeVariantsResponseDto> {
    const { data, error } = await rpcClient(_client).rpc('recipe_variants_list', {
        p_recipe_id: recipeId, p_user_id: userId, p_is_admin: isAdmin,
    });
    if (error) mapRpcError(error);
    const rows = data as VariantRow[] | null ?? [];
    const origins = await getVariantImageOrigins(_client, rows);
    return {
        data: rows.map((row) => ({
            recipe_id: Number(row.recipe_id),
            variant_name: row.variant_name,
            is_default: Boolean(row.is_default),
            sort_order: Number(row.sort_order),
            image_path: row.image_path ?? null,
            text_origin: row.text_origin ?? null,
            diet_warning: Boolean(row.diet_warning),
            image_origin: row.image_path?.trim()
                ? origins.get(Number(row.recipe_id)) ?? null
                : null,
            chips: {
                diet_type: row.diet_type ?? null,
                is_termorobot: Boolean(row.is_termorobot),
                is_grill: Boolean(row.is_grill),
                is_air_fryer: Boolean(row.is_air_fryer),
                difficulty: row.difficulty ?? null,
                servings: row.servings === null ? null : Number(row.servings),
            },
        })),
    };
}

async function callBooleanRpc(client: TypedSupabaseClient, name: string, args: Record<string, unknown>): Promise<void> {
    const { error } = await rpcClient(client).rpc(name, args);
    if (error) mapRpcError(error);
}

export async function createRecipeVariant(
    _client: TypedSupabaseClient,
    recipeId: number,
    userId: string,
    variantName: string,
    sourceRecipeId: number | null,
    isAdmin: boolean,
): Promise<{ recipe_id: number; image_warning: string | null }> {
    const { data, error } = await rpcClient(_client).rpc('create_recipe_variant', {
        p_recipe_id: recipeId, p_user_id: userId, p_variant_name: variantName,
        p_source_recipe_id: sourceRecipeId, p_is_admin: isAdmin,
    });
    if (error) mapRpcError(error);
    const result = data as CreateVariantResult;
    const recipeIdCreated = Number(result.recipe_id);
    if (!result.source_image_path) {
        return { recipe_id: recipeIdCreated, image_warning: result.image_warning ?? null };
    }

    const sourceImage = await readSourceRecipeImagePath(
        _client ?? createServiceRoleClient(),
        sourceRecipeId ?? recipeId,
        userId,
    );
    const imageWarning = await copyVariantCoverImage(
        _client ?? createServiceRoleClient(),
        userId,
        recipeIdCreated,
        result.source_image_path,
        sourceImage?.image_origin ?? null,
        sourceImage?.image_origin_locked ?? false,
    );
    return { recipe_id: recipeIdCreated, image_warning: imageWarning };
}

export async function createAiRecipeVariant(
    client: TypedSupabaseClient,
    recipeId: number,
    userId: string,
    input: CreateAiRecipeVariantInput,
    isAdmin: boolean,
): Promise<number> {
    const { data, error } = await rpcClient(client).rpc('create_recipe_variant_from_ai', {
        p_recipe_id: recipeId,
        p_user_id: userId,
        p_is_admin: isAdmin,
        p_variant_name: input.variantName,
        p_family_name: input.familyName,
        p_visibility: input.visibility,
        p_description: input.description,
        p_ingredients_raw: input.ingredientsRaw,
        p_steps_raw: input.stepsRaw,
        p_tag_names: input.tags,
        p_tips_raw: input.tipsRaw,
        p_category_id: input.categoryId,
        p_servings: input.servings,
        p_prep_time_minutes: input.prepTimeMinutes,
        p_total_time_minutes: input.totalTimeMinutes,
        p_diet_type: input.dietType,
        p_cuisine: input.cuisine,
        p_difficulty: input.difficulty,
        p_is_termorobot: input.isTermorobot,
        p_is_grill: input.isGrill,
        p_is_air_fryer: input.isAirFryer ?? false,
        p_instruction: input.instruction ?? null,
    });
    if (error) mapRpcError(error);
    const result = data as { recipe_id?: number } | null;
    if (!result?.recipe_id) {
        throw new ApplicationError('INTERNAL_ERROR', 'Recipe variant RPC returned no recipe ID');
    }
    const newRecipeId = Number(result.recipe_id);
    await attachSourceImageToAiVariant(client, recipeId, userId, newRecipeId);
    return newRecipeId;
}

function getImageExtension(path: string): string {
    const match = path.match(/(\.[a-z0-9]+)$/i);
    return match ? match[1] : '.jpg';
}

async function copyVariantCoverImage(
    client: TypedSupabaseClient,
    userId: string,
    recipeId: number,
    sourceImagePath: string,
    sourceImageOrigin: VariantRow['image_origin'],
    sourceImageOriginLocked: boolean,
): Promise<string | null> {
    const destination = `${userId}/${recipeId}/cover_${Date.now()}${getImageExtension(sourceImagePath)}`;
    const storage = client.storage.from('recipe-images');
    const { error: copyError } = await storage.copy(sourceImagePath, destination);
    if (copyError) {
        return 'Nie udało się skopiować zdjęcia wariantu.';
    }

    const { error: updateError } = await client
        .from('recipes')
        .update({
            image_path: destination,
            image_origin: sourceImageOrigin,
            image_origin_locked: sourceImageOriginLocked,
        })
        .eq('id', recipeId)
        .eq('user_id', userId);
    if (updateError) {
        await storage.remove([destination]);
        return 'Nie udało się przypisać skopiowanego zdjęcia.';
    }

    return null;
}

async function readSourceRecipeImagePath(
    client: TypedSupabaseClient,
    recipeId: number,
    userId: string,
): Promise<{
    image_path: string;
    image_origin: VariantRow['image_origin'];
    image_origin_locked: boolean;
} | null> {
    const { data, error } = await client
        .from('recipes')
        .select('image_path, image_origin, image_origin_locked')
        .eq('id', recipeId)
        .eq('user_id', userId)
        .is('deleted_at', null)
        .maybeSingle();
    if (error) {
        logger.warn('Failed to read source image for AI recipe variant', {
            sourceRecipeId: recipeId,
            userId,
            errorCode: error.code,
            errorMessage: error.message,
        });
        return null;
    }

    if (!data?.image_path) return null;
    return {
        image_path: data.image_path,
            image_origin: data.image_origin === 'photography' ||
                data.image_origin === 'significant_modification' ||
                data.image_origin === 'full_visualization'
                ? data.image_origin
                : null,
        image_origin_locked: Boolean(data.image_origin_locked),
    };
}

async function attachSourceImageToAiVariant(
    client: TypedSupabaseClient,
    sourceRecipeId: number,
    userId: string,
    newRecipeId: number,
): Promise<void> {
    try {
        const serviceClient = client ?? createServiceRoleClient();
        const sourceImage = await readSourceRecipeImagePath(serviceClient, sourceRecipeId, userId);
        if (!sourceImage) return;

        const imageWarning = await copyVariantCoverImage(
            serviceClient,
            userId,
            newRecipeId,
            sourceImage.image_path,
            sourceImage.image_origin,
            sourceImage.image_origin_locked,
        );
        if (!imageWarning) return;

        logger.warn('Failed to copy source image for AI recipe variant', {
            sourceRecipeId,
            recipeId: newRecipeId,
            userId,
            imageWarning,
        });
    } catch (imageError) {
        logger.warn('Failed to copy source image for AI recipe variant', {
            sourceRecipeId,
            recipeId: newRecipeId,
            userId,
            errorMessage: imageError instanceof Error ? imageError.message : String(imageError),
        });
    }
}

export async function renameRecipeVariant(_client: TypedSupabaseClient, recipeId: number, userId: string, name: string, isAdmin: boolean) {
    return await callBooleanRpc(_client, 'rename_recipe_variant', { p_recipe_id: recipeId, p_user_id: userId, p_variant_name: name, p_is_admin: isAdmin });
}

export async function updateRecipeFamily(_client: TypedSupabaseClient, recipeId: number, userId: string, name: string | null, visibility: 'PRIVATE' | 'SHARED' | 'PUBLIC' | null, isAdmin: boolean) {
    return await callBooleanRpc(_client, 'update_recipe_family', { p_recipe_id: recipeId, p_user_id: userId, p_name: name, p_visibility: visibility, p_is_admin: isAdmin });
}

export async function setDefaultRecipeVariant(_client: TypedSupabaseClient, recipeId: number, userId: string, isAdmin: boolean) {
    return await callBooleanRpc(_client, 'set_default_recipe_variant', { p_recipe_id: recipeId, p_user_id: userId, p_is_admin: isAdmin });
}

export async function reorderRecipeVariants(_client: TypedSupabaseClient, recipeId: number, userId: string, ids: number[], isAdmin: boolean) {
    return await callBooleanRpc(_client, 'reorder_recipe_variants', { p_recipe_id: recipeId, p_user_id: userId, p_recipe_ids: ids, p_is_admin: isAdmin });
}

export async function getRecipeVariantUsage(_client: TypedSupabaseClient, recipeId: number, userId: string, isAdmin: boolean): Promise<RecipeUsageDto> {
    const { data, error } = await rpcClient(_client).rpc('recipe_variant_usage', { p_recipe_id: recipeId, p_user_id: userId, p_is_admin: isAdmin });
    if (error) mapRpcError(error);
    const result = data as UsageResult;
    return { plan: Number(result.plan), collections: Number(result.collections), shopping_list: Number(result.shopping_list) };
}

export async function deleteRecipeVariant(_client: TypedSupabaseClient, recipeId: number, userId: string, isAdmin: boolean) {
    return await callBooleanRpc(_client, 'delete_recipe_variant', { p_recipe_id: recipeId, p_user_id: userId, p_is_admin: isAdmin });
}

export async function deleteRecipeFamily(_client: TypedSupabaseClient, recipeId: number, userId: string, isAdmin: boolean) {
    return await callBooleanRpc(_client, 'delete_recipe_family', { p_recipe_id: recipeId, p_user_id: userId, p_is_admin: isAdmin });
}
