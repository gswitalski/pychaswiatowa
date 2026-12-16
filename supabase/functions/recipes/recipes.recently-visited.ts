/**
 * Recently visited recipes (PS-152)
 * Serwis dla GET /recipes/recently-visited: wywołuje RPC `get_recently_visited_recipes`
 * (agregacja historii wejść zalogowanego użytkownika) i mapuje wiersze na DTO.
 */

import { ApplicationError } from '../_shared/errors.ts';
import { logger } from '../_shared/logger.ts';
import { getRecipeFlagsMap } from '../_shared/recipe-flags.ts';
import { createServiceRoleClient } from '../_shared/supabase-client.ts';
import type { TypedSupabaseClient } from '../_shared/supabase-client.ts';

/** Liczba kart w każdej z sekcji. */
export const RECENTLY_VISITED_SECTION_LIMIT = 4;

export type RecentlyVisitedVisibility = 'PRIVATE' | 'SHARED' | 'PUBLIC';

export interface RecentlyVisitedRecipeDto {
    id: number;
    name: string;
    image_path: string | null;
    image_origin?: 'photography' | 'significant_modification' | 'full_visualization' | null;
    category_id: number | null;
    category_name: string | null;
    visibility: RecentlyVisitedVisibility;
    is_owner: boolean;
    is_termorobot: boolean;
    is_grill: boolean;
    is_air_fryer: boolean;
    is_favorite: boolean;
    variant_name?: string | null;
    active_variant_count?: number;
}

export interface RecentlyVisitedRecipesResponseDto {
    recent: RecentlyVisitedRecipeDto[];
    frequent: RecentlyVisitedRecipeDto[];
}

/** Wiersz zwracany przez RPC `get_recently_visited_recipes`. */
export interface RecentlyVisitedRpcRow {
    bucket: string;
    rank: number;
    id: number;
    name: string;
    image_path: string | null;
    category_id: number | null;
    category_name: string | null;
    visibility: string;
    is_owner: boolean;
    is_termorobot: boolean;
    is_grill: boolean;
    is_air_fryer: boolean;
    variant_name: string | null;
    active_variant_count: number | null;
}

export interface RecentlyVisitedRpcClient {
    rpc(
        fn: 'get_recently_visited_recipes',
        args: { p_user_id: string; p_recent_limit: number; p_frequent_limit: number },
    ): PromiseLike<{
        data: RecentlyVisitedRpcRow[] | null;
        error: { code?: string; message: string; details?: string } | null;
    }>;
}

export interface GetRecentlyVisitedRecipesParams {
    userId: string;
    isAdmin: boolean;
    /** Wstrzykiwany w testach; domyślnie klient `service_role`. */
    rpcClient?: RecentlyVisitedRpcClient;
}

function mapRow(
    row: RecentlyVisitedRpcRow,
    groupingAllowed: boolean,
    favorites: Map<number, { is_favorite: boolean }>,
    imageOrigins: Map<number, RecentlyVisitedRecipeDto['image_origin']>,
): RecentlyVisitedRecipeDto {
    const id = Number(row.id);
    const dto: RecentlyVisitedRecipeDto = {
        id,
        name: row.name,
        image_path: row.image_path ?? null,
        image_origin: row.image_path?.trim()
            ? imageOrigins.get(id) ?? null
            : null,
        category_id: row.category_id === null || row.category_id === undefined
            ? null
            : Number(row.category_id),
        category_name: row.category_name ?? null,
        visibility: row.visibility as RecentlyVisitedVisibility,
        is_owner: Boolean(row.is_owner),
        is_termorobot: Boolean(row.is_termorobot),
        is_grill: Boolean(row.is_grill),
        is_air_fryer: Boolean(row.is_air_fryer),
        is_favorite: favorites.get(id)?.is_favorite ?? false,
    };

    if (!groupingAllowed) {
        return dto;
    }

    dto.variant_name = row.variant_name ?? null;
    dto.active_variant_count = Number(row.active_variant_count ?? 1);
    return dto;
}

/**
 * Zwraca do 4 ostatnio i do 4 najczęściej odwiedzonych przepisów użytkownika.
 * `userId` pochodzi wyłącznie z JWT (nigdy z parametrów klienta).
 *
 * @throws ApplicationError INTERNAL_ERROR gdy RPC lub flaga grupowania zawiodą
 */
export async function getRecentlyVisitedRecipes(
    client: TypedSupabaseClient,
    params: GetRecentlyVisitedRecipesParams,
): Promise<RecentlyVisitedRecipesResponseDto> {
    const { userId, isAdmin } = params;

    const { data: groupingAllowed, error: groupingError } = await client.rpc(
        'recipe_variants_allowed',
        { p_is_admin: isAdmin },
    );
    if (groupingError) {
        logger.error('Failed to resolve recipe grouping feature for recently visited', {
            errorCode: groupingError.code,
            errorMessage: groupingError.message,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to resolve recipe grouping feature');
    }

    const rpcClient: RecentlyVisitedRpcClient = params.rpcClient ??
        (createServiceRoleClient() as unknown as RecentlyVisitedRpcClient);
    const { data, error } = await rpcClient.rpc('get_recently_visited_recipes', {
        p_user_id: userId,
        p_recent_limit: RECENTLY_VISITED_SECTION_LIMIT,
        p_frequent_limit: RECENTLY_VISITED_SECTION_LIMIT,
    });

    if (error) {
        logger.error('RPC error while fetching recently visited recipes', {
            errorCode: error.code,
            errorMessage: error.message,
            errorDetails: error.details,
        });
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recently visited recipes');
    }

    const rows = data ?? [];
    if (rows.length === 0) {
        return { recent: [], frequent: [] };
    }

    const favorites = await getRecipeFlagsMap(
        client,
        rows.map((row) => Number(row.id)),
        userId,
    );
    const { data: imageRows, error: imageError } = await client
        .from('recipes')
        .select('id, image_path, image_origin')
        .in('id', rows.map((row) => Number(row.id)));
    if (imageError) {
        throw new ApplicationError('INTERNAL_ERROR', 'Failed to fetch recently visited image origins');
    }
    const imageOrigins = new Map(
        (imageRows ?? []).map((row) => [
            Number(row.id),
            row.image_path?.trim()
                ? (row.image_origin as RecentlyVisitedRecipeDto['image_origin']) ?? null
                : null,
        ]),
    );

    const sortedRows = [...rows].sort((a, b) => Number(a.rank) - Number(b.rank));
    const mapBucket = (bucket: 'recent' | 'frequent'): RecentlyVisitedRecipeDto[] =>
        sortedRows
            .filter((row) => row.bucket === bucket)
            .map((row) => mapRow(row, Boolean(groupingAllowed), favorites, imageOrigins));

    return {
        recent: mapBucket('recent'),
        frequent: mapBucket('frequent'),
    };
}
