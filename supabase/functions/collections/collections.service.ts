/**
 * Collections Service
 * Contains business logic for collection-related operations.
 */

import { TypedSupabaseClient } from '../_shared/supabase-client.ts';
import { ApplicationError } from '../_shared/errors.ts';
import { logger } from '../_shared/logger.ts';
import { getRecipeFlagsMap } from '../_shared/recipe-flags.ts';
import { groupRecipeListCandidates } from '../_shared/recipe-list-grouping.ts';
import {
    CollectionListItemDto,
    CollectionDetailDto,
    RecipeListItemDto,
    RecipeSidebarListItemDto,
    GetCollectionRecipesResponseDto,
    CreateCollectionCommand,
    UpdateCollectionCommand,
    SetCollectionFavoriteCommand,
    SetCollectionCoverCommand,
    CollectionCoverDto,
} from './collections.types.ts';

/** Columns to select for collection list queries. */
const COLLECTION_SELECT_COLUMNS = 'id, name, description, is_favorite, cover_recipe_id';

function toCollectionDto(collection: {
    id: number;
    name: string;
    description: string | null;
    is_favorite: boolean;
}, cover: CollectionCoverDto | null = null): CollectionListItemDto {
    return {
        id: collection.id,
        name: collection.name,
        description: collection.description,
        is_favorite: collection.is_favorite,
        cover,
    };
}

async function getCollectionCover(
    client: TypedSupabaseClient,
    userId: string,
    collectionId: number,
    coverRecipeId: number | null
): Promise<CollectionCoverDto | null> {
    if (!coverRecipeId) {
        return null;
    }

    const { data, error } = await client
        .from('recipes')
        .select('id, image_path, image_origin, user_id, visibility, recipe_collections!inner(collection_id)')
        .eq('id', coverRecipeId)
        .eq('recipe_collections.collection_id', collectionId)
        .is('deleted_at', null)
        .or(`user_id.eq.${userId},visibility.eq.PUBLIC`)
        .maybeSingle();

    if (error && error.code !== 'PGRST116') {
        logger.error('Database error while resolving collection cover', {
            userId,
            collectionId,
            coverRecipeId,
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to resolve collection cover');
    }

    if (!data || typeof data.image_path !== 'string' || data.image_path.trim() === '') {
        return null;
    }

    return {
        recipe_id: Number(data.id),
        image_path: data.image_path,
        image_origin: data.image_path?.trim()
            ? (data.image_origin as 'photography' | 'significant_modification' | 'full_visualization' | null) ?? null
            : null,
    };
}

/**
 * Columns to select for recipe list in collection.
 * Zawiera wszystkie pola wymagane przez RecipeListItemDto.
 */
const RECIPE_SELECT_COLUMNS = `
    id,
    name,
    image_path,
    image_origin,
    created_at,
    visibility,
    user_id,
    category_id,
    servings,
    is_termorobot,
    is_grill,
    is_air_fryer,
    recipe_family_id,
    variant_name,
    is_default,
    sort_order
`;

/** Columns to select for sidebar recipe list in collection. */
const RECIPE_SIDEBAR_SELECT_COLUMNS = 'id, name, image_path, image_origin, recipe_family_id, variant_name, is_default, sort_order, created_at';

// #region --- Collection CRUD Operations ---

/**
 * Retrieves all collections belonging to a specific user.
 *
 * @param client - The authenticated Supabase client
 * @param userId - The ID of the authenticated user
 * @returns Array of CollectionListItemDto objects sorted by name
 * @throws ApplicationError with INTERNAL_ERROR code for database errors
 */
export async function getCollections(
    client: TypedSupabaseClient,
    userId: string
): Promise<CollectionListItemDto[]> {
    logger.info('Fetching collections for user', { userId });

    const { data, error } = await client
        .from('collections')
        .select(COLLECTION_SELECT_COLUMNS)
        .eq('user_id', userId)
        .order('name', { ascending: true });

    if (error) {
        logger.error('Database error while fetching collections', {
            userId,
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch collections');
    }

    logger.info('Collections fetched successfully', { userId, count: data?.length ?? 0 });

    return Promise.all(
        (data ?? []).map(async (collection) =>
            toCollectionDto(
                collection,
                await getCollectionCover(client, userId, collection.id, collection.cover_recipe_id)
            )
        )
    );
}

/**
 * Retrieves a single collection by ID with batch of recipes (no UI pagination).
 *
 * @param client - The authenticated Supabase client
 * @param userId - The ID of the authenticated user
 * @param collectionId - The ID of the collection to retrieve
 * @param limit - Maximum number of recipes to return (1-500)
 * @param sortField - Field to sort by ('created_at' or 'name')
 * @param sortDirection - Sort direction ('asc' or 'desc')
 * @returns CollectionDetailDto with batch of recipes and pageInfo
 * @throws ApplicationError with NOT_FOUND if collection doesn't exist or doesn't belong to user
 */
export async function getCollectionById(
    client: TypedSupabaseClient,
    userId: string,
    collectionId: number,
    limit: number = 500,
    sortField: string = 'created_at',
    sortDirection: 'asc' | 'desc' = 'desc',
    isAdmin = false
): Promise<CollectionDetailDto> {
    logger.info('Fetching collection by ID (batch mode)', { 
        userId, 
        collectionId, 
        limit, 
        sortField, 
        sortDirection 
    });

    // Fetch collection
    const { data: collection, error: collectionError } = await client
        .from('collections')
        .select(COLLECTION_SELECT_COLUMNS)
        .eq('id', collectionId)
        .eq('user_id', userId)
        .single();

    if (collectionError) {
        if (collectionError.code === 'PGRST116') {
            logger.warn('Collection not found', { userId, collectionId });
            throw new ApplicationError('NOT_FOUND', 'Collection not found');
        }
        logger.error('Database error while fetching collection', {
            userId,
            collectionId,
            errorCode: collectionError.code,
            errorMessage: collectionError.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch collection');
    }

    const cover = await getCollectionCover(client, userId, collectionId, collection.cover_recipe_id);

    const { data: groupingAllowed, error: groupingError } = await client.rpc('recipe_variants_allowed', {
        p_is_admin: isAdmin,
    });
    if (groupingError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to resolve recipe grouping feature');
    }

    // Get total count of recipes in collection (only non-deleted)
    // We need to count through recipes table to respect deleted_at
    const { count: totalItems, error: countError } = await client
        .from('recipe_collections')
        .select('recipe_id, recipes!inner(id)', { count: 'exact', head: true })
        .eq('collection_id', collectionId)
        .is('recipes.deleted_at', null);

    if (countError) {
        logger.error('Database error while counting recipes', {
            collectionId,
            errorCode: countError.code,
            errorMessage: countError.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to count recipes in collection');
    }

    let totalCount = totalItems ?? 0;

    // Fetch recipes in batch with sorting and limit (limit AFTER sort)
    const ascending = sortDirection === 'asc';
    let recipesQuery = client
        .from('recipes')
        .select(`${RECIPE_SELECT_COLUMNS}, recipe_collections!inner(collection_id)`)
        .eq('recipe_collections.collection_id', collectionId)
        .is('deleted_at', null)
        .order(sortField, { ascending })
        .order('id', { ascending: true });
    if (!groupingAllowed) {
        recipesQuery = recipesQuery.range(0, limit - 1);
    }
    const { data: fetchedRecipeData, error: recipeDetailsError } = await recipesQuery;

    if (recipeDetailsError) {
        logger.error('Database error while fetching recipe details', {
            collectionId,
            errorCode: recipeDetailsError.code,
            errorMessage: recipeDetailsError.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recipe details');
    }

    let recipeData = fetchedRecipeData ?? [];
    const groupingMetadata = new Map<number, ReturnType<typeof groupRecipeListCandidates>[number]>();
    if (groupingAllowed) {
        const grouped = groupRecipeListCandidates(recipeData.map((recipe: any) => ({
            id: Number(recipe.id),
            name: recipe.name,
            recipe_family_id: recipe.recipe_family_id,
            variant_name: recipe.variant_name,
            is_default: Boolean(recipe.is_default),
            sort_order: Number(recipe.sort_order ?? 0),
            created_at: recipe.created_at,
            matches: true,
        }))).sort((left, right) => {
            if (sortField === 'name') {
                return left.representative.name.localeCompare(right.representative.name)
                    * (ascending ? 1 : -1);
            }
            return (new Date(right.representative.created_at).getTime()
                - new Date(left.representative.created_at).getTime()) * (ascending ? -1 : 1);
        });
        for (const group of grouped) {
            groupingMetadata.set(group.representative.id, group);
        }
        totalCount = grouped.length;
        const byId = new Map(recipeData.map((recipe: any) => [Number(recipe.id), recipe]));
        recipeData = grouped.slice(0, limit)
            .map((group) => byId.get(group.representative.id))
            .filter((recipe): recipe is NonNullable<typeof recipe> => recipe !== undefined);
    }

    // Pobierz unikalne user_id przepisów
    const uniqueUserIds = [...new Set(recipeData?.map((r: any) => r.user_id) || [])];

    // Pobierz profile autorów
    const { data: profilesData, error: profilesError } = await client
        .from('profiles')
        .select('id, username')
        .in('id', uniqueUserIds);

    if (profilesError) {
        logger.error('Database error while fetching profiles', {
            collectionId,
            userIds: uniqueUserIds,
            errorCode: profilesError.code,
            errorMessage: profilesError.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch author profiles');
    }

    // Pobierz unikalne category_id (non-null)
    const uniqueCategoryIds = [...new Set(
        recipeData?.map((r: any) => r.category_id).filter((id: any) => id !== null) || []
    )];

    // Pobierz kategorie
    let categoriesData: any[] = [];
    if (uniqueCategoryIds.length > 0) {
        const { data: cats, error: categoriesError } = await client
            .from('categories')
            .select('id, name')
            .in('id', uniqueCategoryIds);

        if (categoriesError) {
            logger.error('Database error while fetching categories', {
                collectionId,
                categoryIds: uniqueCategoryIds,
                errorCode: categoriesError.code,
                errorMessage: categoriesError.message,
            });
            // Don't throw - categories are optional, continue with null names
        } else {
            categoriesData = cats || [];
        }
    }

    // Stwórz mapy dla szybkiego dostępu
    const profilesMap = new Map(
        (profilesData || []).map((p: any) => [p.id, p])
    );
    const categoriesMap = new Map(
        categoriesData.map((c: any) => [c.id, c.name])
    );
    const flagsMap = await getRecipeFlagsMap(
        client,
        (recipeData ?? []).map((recipe: any) => Number(recipe.id)),
        userId
    );

    // Mapujemy dane z bazy na RecipeListItemDto
    const recipes: RecipeListItemDto[] = (recipeData ?? []).map((recipe: any) => {
        const profile = profilesMap.get(recipe.user_id);
        const categoryName = recipe.category_id ? categoriesMap.get(recipe.category_id) || null : null;

        return {
            id: recipe.id,
            name: recipe.name,
            image_path: recipe.image_path,
            image_origin: recipe.image_path?.trim() ? recipe.image_origin ?? null : null,
            created_at: recipe.created_at,
            visibility: recipe.visibility as 'PRIVATE' | 'SHARED' | 'PUBLIC',
            is_owner: recipe.user_id === userId,
            in_my_collections: true, // Zawsze true, bo przepis jest w aktualnie przeglądanej kolekcji
            author: {
                id: recipe.user_id,
                username: profile?.username || 'Unknown',
            },
            category_id: recipe.category_id,
            category_name: categoryName,
            servings: recipe.servings,
            is_termorobot: recipe.is_termorobot,
            is_grill: Boolean(recipe.is_grill),
            is_air_fryer: Boolean(recipe.is_air_fryer),
            is_favorite: flagsMap.get(Number(recipe.id))?.is_favorite ?? false,
            ...(groupingMetadata.has(Number(recipe.id)) && {
                variant_name: recipe.variant_name,
                active_variant_count: groupingMetadata.get(Number(recipe.id))?.active_variant_count,
                matching_variant_count: groupingMetadata.get(Number(recipe.id))?.matching_variant_count,
                matching_variant_names: groupingMetadata.get(Number(recipe.id))?.matching_variant_names,
                matching_variant_overflow: groupingMetadata.get(Number(recipe.id))?.matching_variant_overflow,
            }),
        };
    });

    // Build pageInfo
    const returned = recipes.length;
    const truncated = totalCount > limit;

    logger.info('Collection fetched successfully (batch mode)', {
        userId,
        collectionId,
        returned,
        totalCount,
        truncated,
    });

    return {
        id: collection.id,
        name: collection.name,
        description: collection.description,
        is_favorite: collection.is_favorite,
        cover,
        recipes: {
            data: recipes,
            pageInfo: {
                limit,
                returned,
                truncated,
            },
        },
    };
}

/**
 * Retrieves recipes in a collection for sidebar list (minimal fields).
 *
 * @param client - The authenticated Supabase client
 * @param userId - The ID of the authenticated user
 * @param collectionId - The ID of the collection to retrieve
 * @param limit - Maximum number of recipes to return (1-500)
 * @param sortField - Field to sort by ('created_at' or 'name')
 * @param sortDirection - Sort direction ('asc' or 'desc')
 * @returns GetCollectionRecipesResponseDto
 * @throws ApplicationError with NOT_FOUND if collection doesn't exist or doesn't belong to user
 */
export async function getCollectionRecipes(
    client: TypedSupabaseClient,
    userId: string,
    collectionId: number,
    limit: number = 500,
    sortField: string = 'name',
    sortDirection: 'asc' | 'desc' = 'asc',
    isAdmin = false
): Promise<GetCollectionRecipesResponseDto> {
    logger.info('Fetching collection recipes (sidebar list)', {
        userId,
        collectionId,
        limit,
        sortField,
        sortDirection,
    });

    const { data: groupingAllowed, error: groupingError } = await client.rpc('recipe_variants_allowed', {
        p_is_admin: isAdmin,
    });
    if (groupingError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to resolve recipe grouping feature');
    }

    const { error: collectionError } = await client
        .from('collections')
        .select('id')
        .eq('id', collectionId)
        .eq('user_id', userId)
        .single();

    if (collectionError) {
        if (collectionError.code === 'PGRST116') {
            logger.warn('Collection not found', { userId, collectionId });
            throw new ApplicationError('NOT_FOUND', 'Collection not found');
        }
        logger.error('Database error while verifying collection', {
            userId,
            collectionId,
            errorCode: collectionError.code,
            errorMessage: collectionError.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to verify collection');
    }

    const { count: totalItems, error: countError } = await client
        .from('recipes')
        .select('id, recipe_collections!inner(collection_id)', { count: 'exact', head: true })
        .eq('recipe_collections.collection_id', collectionId)
        .is('deleted_at', null);

    if (countError) {
        logger.error('Database error while counting collection recipes', {
            collectionId,
            errorCode: countError.code,
            errorMessage: countError.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to count collection recipes');
    }

    const ascending = sortDirection === 'asc';
    let recipesQuery = client
        .from('recipes')
        .select(`${RECIPE_SIDEBAR_SELECT_COLUMNS}, recipe_collections!inner(collection_id)`)
        .eq('recipe_collections.collection_id', collectionId)
        .is('deleted_at', null)
        .order(sortField, { ascending })
        .order('id', { ascending: true });
    if (!groupingAllowed) {
        recipesQuery = recipesQuery.range(0, limit - 1);
    }
    const { data: fetchedRecipesData, error: recipesError } = await recipesQuery;

    if (recipesError) {
        logger.error('Database error while fetching collection recipes', {
            collectionId,
            errorCode: recipesError.code,
            errorMessage: recipesError.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch collection recipes');
    }

    let recipesData = fetchedRecipesData ?? [];
    const sidebarGrouping = new Map<number, ReturnType<typeof groupRecipeListCandidates>[number]>();
    if (groupingAllowed) {
        const grouped = groupRecipeListCandidates(recipesData.map((recipe: any) => ({
            id: Number(recipe.id),
            name: recipe.name,
            recipe_family_id: recipe.recipe_family_id,
            variant_name: recipe.variant_name,
            is_default: Boolean(recipe.is_default),
            sort_order: Number(recipe.sort_order ?? 0),
            created_at: recipe.created_at,
            matches: true,
        })));
        const byId = new Map(recipesData.map((recipe: any) => [Number(recipe.id), recipe]));
        recipesData = grouped.slice(0, limit)
            .map((group) => {
                sidebarGrouping.set(group.representative.id, group);
                return byId.get(group.representative.id);
            })
            .filter((recipe): recipe is NonNullable<typeof recipe> => recipe !== undefined);
    }

    const recipes: RecipeSidebarListItemDto[] = recipesData.map((recipe: any) => ({
        id: recipe.id,
        name: recipe.name,
        image_path: recipe.image_path,
        image_origin: recipe.image_path?.trim() ? recipe.image_origin ?? null : null,
        ...(sidebarGrouping.has(Number(recipe.id)) && {
            variant_name: recipe.variant_name,
            active_variant_count: sidebarGrouping.get(Number(recipe.id))?.active_variant_count,
            matching_variant_count: sidebarGrouping.get(Number(recipe.id))?.matching_variant_count,
            matching_variant_names: sidebarGrouping.get(Number(recipe.id))?.matching_variant_names,
            matching_variant_overflow: sidebarGrouping.get(Number(recipe.id))?.matching_variant_overflow,
        }),
    }));

    const returned = recipes.length;
    const totalCount = groupingAllowed
        ? new Set((fetchedRecipesData ?? []).map((recipe: any) => recipe.recipe_family_id ?? `recipe:${recipe.id}`)).size
        : (totalItems ?? 0);
    const truncated = totalCount > limit;

    logger.info('Collection recipes fetched successfully', {
        userId,
        collectionId,
        returned,
        totalCount,
        truncated,
    });

    return {
        collection_id: collectionId,
        data: recipes,
        pageInfo: {
            limit,
            returned,
            truncated,
        },
    };
}

/**
 * Creates a new collection for the authenticated user.
 *
 * @param client - The authenticated Supabase client
 * @param userId - The ID of the authenticated user
 * @param command - The creation command with name and optional description
 * @returns The newly created CollectionListItemDto
 * @throws ApplicationError with CONFLICT if collection name already exists for user
 */
export async function createCollection(
    client: TypedSupabaseClient,
    userId: string,
    command: CreateCollectionCommand
): Promise<CollectionListItemDto> {
    logger.info('Creating new collection', { userId, name: command.name });

    // Check if collection with the same name already exists
    const { data: existing } = await client
        .from('collections')
        .select('id')
        .eq('user_id', userId)
        .eq('name', command.name)
        .single();

    if (existing) {
        logger.warn('Collection name already exists', { userId, name: command.name });
        throw new ApplicationError('CONFLICT', 'A collection with this name already exists');
    }

    const { data, error } = await client
        .from('collections')
        .insert({
            user_id: userId,
            name: command.name,
            description: command.description ?? null,
        })
        .select(COLLECTION_SELECT_COLUMNS)
        .single();

    if (error) {
        // Handle unique constraint violation
        if (error.code === '23505') {
            logger.warn('Collection name conflict during insert', { userId, name: command.name });
            throw new ApplicationError('CONFLICT', 'A collection with this name already exists');
        }
        logger.error('Database error while creating collection', {
            userId,
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to create collection');
    }

    logger.info('Collection created successfully', { userId, collectionId: data.id });

    return {
        id: data.id,
        name: data.name,
        description: data.description,
        is_favorite: data.is_favorite,
        cover: null,
    };
}

/**
 * Updates an existing collection.
 *
 * @param client - The authenticated Supabase client
 * @param userId - The ID of the authenticated user
 * @param collectionId - The ID of the collection to update
 * @param command - The update command with optional name and description
 * @returns The updated CollectionListItemDto
 * @throws ApplicationError with NOT_FOUND if collection doesn't exist
 * @throws ApplicationError with CONFLICT if new name already exists
 */
export async function updateCollection(
    client: TypedSupabaseClient,
    userId: string,
    collectionId: number,
    command: UpdateCollectionCommand
): Promise<CollectionListItemDto> {
    logger.info('Updating collection', { userId, collectionId, command });

    // First verify the collection exists and belongs to user
    const { data: existing, error: fetchError } = await client
        .from('collections')
        .select('id, name, description, is_favorite, cover_recipe_id')
        .eq('id', collectionId)
        .eq('user_id', userId)
        .single();

    if (fetchError || !existing) {
        logger.warn('Collection not found for update', { userId, collectionId });
        throw new ApplicationError('NOT_FOUND', 'Collection not found');
    }

    // If name is being changed, check for conflicts
    if (command.name && command.name !== existing.name) {
        const { data: nameConflict } = await client
            .from('collections')
            .select('id')
            .eq('user_id', userId)
            .eq('name', command.name)
            .neq('id', collectionId)
            .single();

        if (nameConflict) {
            logger.warn('Collection name conflict during update', {
                userId,
                collectionId,
                newName: command.name,
            });
            throw new ApplicationError('CONFLICT', 'A collection with this name already exists');
        }
    }

    // Build update object with only provided fields
    const updateData: Record<string, unknown> = {};
    if (command.name !== undefined) {
        updateData.name = command.name;
    }
    if (command.description !== undefined) {
        updateData.description = command.description;
    }

    // If no fields to update, return existing collection
    if (Object.keys(updateData).length === 0) {
        logger.info('No fields to update, returning existing collection', { collectionId });
        return {
            id: existing.id,
            name: existing.name,
            description: existing.description,
            is_favorite: existing.is_favorite,
            cover: await getCollectionCover(
                client,
                userId,
                collectionId,
                existing.cover_recipe_id
            ),
        };
    }

    const { data, error } = await client
        .from('collections')
        .update(updateData)
        .eq('id', collectionId)
        .eq('user_id', userId)
        .select(COLLECTION_SELECT_COLUMNS)
        .single();

    if (error) {
        if (error.code === '23505') {
            logger.warn('Collection name conflict during update', { userId, collectionId });
            throw new ApplicationError('CONFLICT', 'A collection with this name already exists');
        }
        logger.error('Database error while updating collection', {
            userId,
            collectionId,
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to update collection');
    }

    logger.info('Collection updated successfully', { userId, collectionId });

    return {
        id: data.id,
        name: data.name,
        description: data.description,
        is_favorite: data.is_favorite,
        cover: await getCollectionCover(client, userId, collectionId, data.cover_recipe_id),
    };
}

/**
 * Sets the favorite state of a collection owned by the authenticated user.
 */
export async function setCollectionFavorite(
    client: TypedSupabaseClient,
    userId: string,
    collectionId: number,
    command: SetCollectionFavoriteCommand
): Promise<CollectionListItemDto> {
    logger.info('Setting collection favorite state', {
        userId,
        collectionId,
        isFavorite: command.is_favorite,
    });

    const { data, error } = await client
        .from('collections')
        .update({ is_favorite: command.is_favorite })
        .eq('id', collectionId)
        .eq('user_id', userId)
        .select(COLLECTION_SELECT_COLUMNS)
        .single();

    if (error) {
        if (error.code === 'PGRST116') {
            logger.warn('Collection not found for favorite update', { userId, collectionId });
            throw new ApplicationError('NOT_FOUND', 'Collection not found');
        }
        logger.error('Database error while updating collection favorite state', {
            userId,
            collectionId,
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to update collection favorite state');
    }

    logger.info('Collection favorite state updated successfully', { userId, collectionId });
    return toCollectionDto(
        data,
        await getCollectionCover(client, userId, collectionId, data.cover_recipe_id)
    );
}

/**
 * Sets the recipe selected as a collection cover.
 * The selected recipe must remain a visible, non-deleted member with an image.
 */
export async function setCollectionCover(
    client: TypedSupabaseClient,
    userId: string,
    collectionId: number,
    command: SetCollectionCoverCommand
): Promise<CollectionListItemDto> {
    const { data: collection, error: collectionError } = await client
        .from('collections')
        .select(COLLECTION_SELECT_COLUMNS)
        .eq('id', collectionId)
        .eq('user_id', userId)
        .single();

    if (collectionError || !collection) {
        throw new ApplicationError(
            'NOT_FOUND',
            'Nie znaleziono kolekcji. Być może została usunięta.'
        );
    }

    const { data: profile, error: profileError } = await client
        .from('profiles')
        .select('id, username')
        .eq('id', userId)
        .maybeSingle();

    if (profileError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to verify profile');
    }
    if (!profile || typeof profile.username !== 'string' || profile.username.trim() === '') {
        throw new ApplicationError('FORBIDDEN', 'Profile must be completed');
    }

    const { data: recipe, error: recipeError } = await client
        .from('recipes')
        .select('id, user_id, visibility, image_path, recipe_collections!inner(collection_id)')
        .eq('id', command.recipe_id)
        .eq('recipe_collections.collection_id', collectionId)
        .is('deleted_at', null)
        .maybeSingle();

    if (recipeError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to verify cover recipe');
    }
    if (!recipe) {
        throw new ApplicationError('NOT_FOUND', 'Recipe not found or is not in this collection');
    }

    const isVisible = recipe.user_id === userId || recipe.visibility === 'PUBLIC';
    if (!isVisible || typeof recipe.image_path !== 'string' || recipe.image_path.trim() === '') {
        throw new ApplicationError('NOT_FOUND', 'Recipe not found or is not available');
    }

    const { data, error } = await client
        .from('collections')
        .update({ cover_recipe_id: command.recipe_id })
        .eq('id', collectionId)
        .eq('user_id', userId)
        .select(COLLECTION_SELECT_COLUMNS)
        .single();

    if (error || !data) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to set collection cover');
    }

    return toCollectionDto(
        data,
        await getCollectionCover(client, userId, collectionId, data.cover_recipe_id)
    );
}

/**
 * Deletes a collection. Does not delete recipes in the collection.
 *
 * @param client - The authenticated Supabase client
 * @param userId - The ID of the authenticated user
 * @param collectionId - The ID of the collection to delete
 * @throws ApplicationError with NOT_FOUND if collection doesn't exist
 */
export async function deleteCollection(
    client: TypedSupabaseClient,
    userId: string,
    collectionId: number
): Promise<void> {
    logger.info('Deleting collection', { userId, collectionId });

    // Verify collection exists and belongs to user
    const { data: existing, error: fetchError } = await client
        .from('collections')
        .select('id')
        .eq('id', collectionId)
        .eq('user_id', userId)
        .single();

    if (fetchError || !existing) {
        logger.warn('Collection not found for deletion', { userId, collectionId });
        throw new ApplicationError('NOT_FOUND', 'Collection not found');
    }

    // Delete recipe-collection associations first (CASCADE should handle this, but being explicit)
    await client
        .from('recipe_collections')
        .delete()
        .eq('collection_id', collectionId);

    // Delete the collection
    const { error } = await client
        .from('collections')
        .delete()
        .eq('id', collectionId)
        .eq('user_id', userId);

    if (error) {
        logger.error('Database error while deleting collection', {
            userId,
            collectionId,
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to delete collection');
    }

    logger.info('Collection deleted successfully', { userId, collectionId });
}

// #endregion

// #region --- Recipe-Collection Operations ---

/**
 * Adds a recipe to a collection.
 *
 * @param client - The authenticated Supabase client
 * @param userId - The ID of the authenticated user
 * @param collectionId - The ID of the collection
 * @param recipeId - The ID of the recipe to add
 * @throws ApplicationError with NOT_FOUND if collection or recipe doesn't exist
 * @throws ApplicationError with CONFLICT if recipe is already in collection
 */
export async function addRecipeToCollection(
    client: TypedSupabaseClient,
    userId: string,
    collectionId: number,
    recipeId: number
): Promise<void> {
    logger.info('Adding recipe to collection', { userId, collectionId, recipeId });

    // Verify collection exists and belongs to user
    const { data: collection, error: collectionError } = await client
        .from('collections')
        .select('id')
        .eq('id', collectionId)
        .eq('user_id', userId)
        .single();

    if (collectionError || !collection) {
        logger.warn('Collection not found for adding recipe', { userId, collectionId });
        throw new ApplicationError('NOT_FOUND', 'Collection not found');
    }

    // Verify recipe exists, is accessible (owner or PUBLIC), and is not deleted
    const { data: recipe, error: recipeError } = await client
        .from('recipes')
        .select('id, user_id, visibility')
        .eq('id', recipeId)
        .is('deleted_at', null)
        .single();

    if (recipeError || !recipe) {
        logger.warn('Recipe not found for adding to collection', { userId, recipeId });
        throw new ApplicationError('NOT_FOUND', 'Recipe not found');
    }

    const isOwner = recipe.user_id === userId;
    const isPublic = recipe.visibility === 'PUBLIC';

    if (!isOwner && !isPublic) {
        logger.warn('Recipe not accessible for adding to collection', {
            collectionId,
            recipeId,
            userId,
            visibility: recipe.visibility,
        });
        throw new ApplicationError('FORBIDDEN', 'You can only add your own or public recipes');
    }

    // Check if recipe is already in collection
    const { data: existing } = await client
        .from('recipe_collections')
        .select('recipe_id')
        .eq('collection_id', collectionId)
        .eq('recipe_id', recipeId)
        .single();

    if (existing) {
        logger.warn('Recipe already in collection', { collectionId, recipeId });
        throw new ApplicationError('CONFLICT', 'Recipe is already in this collection');
    }

    // Add recipe to collection
    const { error: insertError } = await client
        .from('recipe_collections')
        .insert({
            collection_id: collectionId,
            recipe_id: recipeId,
        });

    if (insertError) {
        if (insertError.code === '23505') {
            logger.warn('Recipe already in collection (constraint)', { collectionId, recipeId });
            throw new ApplicationError('CONFLICT', 'Recipe is already in this collection');
        }
        logger.error('Database error while adding recipe to collection', {
            collectionId,
            recipeId,
            errorCode: insertError.code,
            errorMessage: insertError.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to add recipe to collection');
    }

    logger.info('Recipe added to collection successfully', { collectionId, recipeId });
}

/**
 * Removes a recipe from a collection.
 *
 * @param client - The authenticated Supabase client
 * @param userId - The ID of the authenticated user
 * @param collectionId - The ID of the collection
 * @param recipeId - The ID of the recipe to remove
 * @throws ApplicationError with NOT_FOUND if collection doesn't exist or recipe is not in collection
 */
export async function removeRecipeFromCollection(
    client: TypedSupabaseClient,
    userId: string,
    collectionId: number,
    recipeId: number
): Promise<void> {
    logger.info('Removing recipe from collection', { userId, collectionId, recipeId });

    // Verify collection exists and belongs to user
    const { data: collection, error: collectionError } = await client
        .from('collections')
        .select('id')
        .eq('id', collectionId)
        .eq('user_id', userId)
        .single();

    if (collectionError || !collection) {
        logger.warn('Collection not found for removing recipe', { userId, collectionId });
        throw new ApplicationError('NOT_FOUND', 'Collection not found');
    }

    // Check if recipe is in collection
    const { data: existing } = await client
        .from('recipe_collections')
        .select('recipe_id')
        .eq('collection_id', collectionId)
        .eq('recipe_id', recipeId)
        .single();

    if (!existing) {
        logger.warn('Recipe not in collection', { collectionId, recipeId });
        throw new ApplicationError('NOT_FOUND', 'Recipe is not in this collection');
    }

    // Remove recipe from collection
    const { error } = await client
        .from('recipe_collections')
        .delete()
        .eq('collection_id', collectionId)
        .eq('recipe_id', recipeId);

    if (error) {
        logger.error('Database error while removing recipe from collection', {
            collectionId,
            recipeId,
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to remove recipe from collection');
    }

    logger.info('Recipe removed from collection successfully', { collectionId, recipeId });
}

// #endregion
