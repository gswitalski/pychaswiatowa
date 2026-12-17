/**
 * Admin Service
 * Business logic for admin-only endpoints.
 */

import { logger } from "../_shared/logger.ts";
import { ApplicationError } from "../_shared/errors.ts";
import { createServiceRoleClient } from "../_shared/supabase-client.ts";
import type { AppRole } from "../_shared/auth.ts";
import { syncAiCreditsForRole } from "../_shared/ai-credits-sync.ts";
import {
    type AddAdminCookbookRecipesCommand,
    type AddAdminCookbookRecipesResponseDto,
    ADMIN_USERS_SORT_FIELDS,
    type AdminCookbookDetailsDto,
    type AdminCookbookDto,
    type AdminCookbookCoverDto,
    type AdminCookbookListItemDto,
    type AdminCookbookRecipeDto,
    type AdminCookbookRecipeSearchDto,
    type AdminCookbookRecipeTargetDto,
    type AddAdminRecipeToCookbooksCommand,
    type AddAdminRecipeToCookbooksResponseDto,
    type AdminUserListItemDto,
    type AdminUsersSortBy,
    type CreateAdminCookbookCommand,
    type CreateAdminCookbookResponseDto,
    type GetAdminCookbooksResponseDto,
    type GetAdminCookbookRecipeTargetsResponseDto,
    type GetAdminUsersQueryDto,
    type GetAdminUsersResponseDto,
    type ReorderAdminCookbookRecipesCommand,
    type SearchAdminCookbookRecipesResponseDto,
    type SetAdminCookbookCoverCommand,
    type SetAdminCookbookCoverResponseDto,
    type SortDirection,
    type UpdateAdminCookbookColorCommand,
    type UpdateAdminCookbookColorResponseDto,
    type UpdateAdminCookbookFieldCommand,
    type UpdateAdminCookbookFieldResponseDto,
    type UpdateAdminUserRoleResponseDto,
} from "./admin.types.ts";

const ADMIN_COOKBOOK_SELECT =
    "id, title, description, subtitle, title_color, is_published, is_promoted, created_at";
const ADMIN_COOKBOOK_LIST_SELECT =
    `${ADMIN_COOKBOOK_SELECT}, cover_image_path, cover_image_origin, cover_image_origin_locked, cookbook_recipes(count)`;

interface AdminCookbookRow {
    id: number | string | null;
    title: string | null;
    description: string | null;
    subtitle: string | null;
    title_color: string | null;
    is_published: boolean | null;
    is_promoted: boolean | null;
    created_at: string | null;
    cover_image_path?: string | null;
    cover_recipe_id?: number | string | null;
    cover_image_origin?: string | null;
    cover_image_origin_locked?: boolean | null;
    cookbook_recipes?: Array<{ count: number | string | null }> | null;
}

interface AdminCookbookQuery extends
    PromiseLike<{
        data: AdminCookbookRow[] | AdminCookbookRow | null;
        error: RpcErrorShape | null;
    }> {
    select(columns: string): AdminCookbookQuery;
    order(column: string, options: { ascending: boolean }): AdminCookbookQuery;
    insert(values: Record<string, unknown>): AdminCookbookQuery;
    update(values: Record<string, unknown>): AdminCookbookQuery;
    delete(): AdminCookbookQuery;
    eq(column: string, value: unknown): AdminCookbookQuery;
    in(column: string, values: unknown[]): AdminCookbookQuery;
    single(): Promise<
        { data: AdminCookbookRow | null; error: RpcErrorShape | null }
    >;
}

interface AdminCookbookStorageBucket {
    copy(
        source: string,
        destination: string,
    ): Promise<{ error: RpcErrorShape | null }>;
    upload?(
        path: string,
        body: Uint8Array,
        options?: { contentType?: string; upsert?: boolean },
    ): Promise<{ error: RpcErrorShape | null }>;
    remove(paths: string[]): Promise<{ error: RpcErrorShape | null }>;
}

interface AdminCookbookStorage {
    from(bucket: string): AdminCookbookStorageBucket;
}

export interface AdminCookbookClient {
    from(table: string): AdminCookbookQuery;
    storage?: AdminCookbookStorage;
    rpc?: (
        functionName: string,
        args: Record<string, unknown>,
    ) => Promise<{ data: unknown; error: RpcErrorShape | null }>;
}

type AdminCookbookRpcClient = AdminCookbookClient & {
    rpc: NonNullable<AdminCookbookClient["rpc"]>;
};

const DEFAULT_ADMIN_USERS_PAGE = 1;
const DEFAULT_ADMIN_USERS_PAGE_SIZE = 25;
const MAX_ADMIN_USERS_PAGE_SIZE = 100;
const DEFAULT_ADMIN_USERS_SORT_BY: AdminUsersSortBy = "created_at";
const DEFAULT_ADMIN_USERS_SORT_DIR: SortDirection = "desc";

interface NormalizedAdminUsersQueryDto {
    page: number;
    page_size: number;
    sort_by: AdminUsersSortBy;
    sort_dir: SortDirection;
}

interface AdminUsersRpcRow {
    id: string | null;
    login: string | null;
    username: string | null;
    role: string | null;
    created_at: string | null;
    last_sign_in_at: string | null;
    recipes_count: number | string | null;
    variants_count?: number | string | null;
    total_items: number | string | null;
}

interface RpcErrorShape {
    code?: string | null;
    message: string;
    details?: string | null;
}

interface AdminUsersRpcClient {
    rpc: (
        functionName: string,
        args: Record<string, unknown>,
    ) => Promise<
        {
            data: AdminUsersRpcRow[] | boolean | null;
            error: RpcErrorShape | null;
        }
    >;
}

interface AdminUpdateUserRoleRpcRow {
    id: string | null;
    login: string | null;
    username: string | null;
    role: string | null;
    created_at: string | null;
    last_sign_in_at: string | null;
    recipes_count: number | string | null;
}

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

export interface AdminHealthDto {
    status: "ok";
    checked_at: string;
}

function mapRole(rawRole: string | null): AppRole {
    if (rawRole === "admin" || rawRole === "premium" || rawRole === "user") {
        return rawRole;
    }

    return "user";
}

function toSafeNonNegativeNumber(value: number | string | null): number {
    if (value === null) {
        return 0;
    }

    const parsed = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(parsed)) {
        return 0;
    }

    return Math.max(0, Math.floor(parsed));
}

function mapCookbookRow(row: AdminCookbookRow): AdminCookbookDto {
    if (
        row.id === null || row.title === null || row.description === null ||
        row.subtitle === null || row.title_color === null ||
        row.is_published === null || row.is_promoted === null ||
        row.created_at === null
    ) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Invalid cookbook row received from database",
        );
    }

    return {
        id: typeof row.id === "number" ? row.id : Number(row.id),
        title: row.title,
        description: row.description,
        subtitle: row.subtitle,
        title_color: row.title_color,
        is_published: row.is_published,
        is_promoted: row.is_promoted,
        created_at: row.created_at,
    };
}

function mapCookbookListRow(row: AdminCookbookRow): AdminCookbookListItemDto {
    const cookbook = mapCookbookRow(row);
    const relations = row.cookbook_recipes as unknown;
    const parsedCount = parseCookbookRecipeCount(relations);

    return {
        ...cookbook,
        cover_image_path: row.cover_image_path ?? null,
        cover_image_origin: normalizeCookbookCoverOrigin(
            row.cover_image_path,
            row.cover_image_origin,
        ),
        cover_image_origin_locked: row.cover_image_origin_locked ?? false,
        recipes_count: parsedCount,
    };
}

function parseCookbookRecipeCount(rawRelations: unknown): number {
    const invalidCount = () => {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Invalid cookbook recipe count received from database",
        );
    };

    if (!Array.isArray(rawRelations)) {
        return invalidCount();
    }
    if (rawRelations.length === 0) {
        return 0;
    }
    if (rawRelations.length !== 1) {
        return invalidCount();
    }

    const relation = rawRelations[0];
    if (
        relation === null ||
        typeof relation !== "object" ||
        Array.isArray(relation) ||
        !Object.prototype.hasOwnProperty.call(relation, "count")
    ) {
        return invalidCount();
    }

    const count = (relation as { count: unknown }).count;
    if (typeof count === "number") {
        if (Number.isSafeInteger(count) && count >= 0) {
            return count;
        }
        return invalidCount();
    }

    if (typeof count !== "string" || !/^\d+$/.test(count)) {
        return invalidCount();
    }

    const parsedCount = Number(count);
    if (!Number.isSafeInteger(parsedCount)) {
        return invalidCount();
    }

    return parsedCount;
}

function mapCookbookDetailsRow(
    row: AdminCookbookRow,
): AdminCookbookDto & AdminCookbookCoverDto {
    return {
        ...mapCookbookRow(row),
        cover_image_path: row.cover_image_path ?? null,
        cover_recipe_id: row.cover_recipe_id === null ||
                row.cover_recipe_id === undefined
            ? null
            : Number(row.cover_recipe_id),
        cover_image_origin: normalizeCookbookCoverOrigin(
            row.cover_image_path,
            row.cover_image_origin,
        ),
        cover_image_origin_locked: row.cover_image_origin_locked ?? false,
    };
}

function normalizeCookbookCoverOrigin(
    path: string | null | undefined,
    origin: string | null | undefined,
): "photography" | "significant_modification" | "full_visualization" | null {
    if (!path?.trim()) {
        return null;
    }
    if (
        origin === "photography" ||
        origin === "significant_modification" ||
        origin === "full_visualization"
    ) {
        return origin;
    }
    return null;
}

function normalizeAdminUsersQuery(
    query: GetAdminUsersQueryDto,
): NormalizedAdminUsersQueryDto {
    const page = Number.isInteger(query.page) && (query.page ?? 0) >= 1
        ? (query.page as number)
        : DEFAULT_ADMIN_USERS_PAGE;
    const requestedPageSize =
        Number.isInteger(query.page_size) && (query.page_size ?? 0) >= 1
            ? (query.page_size as number)
            : DEFAULT_ADMIN_USERS_PAGE_SIZE;
    const pageSize = Math.min(requestedPageSize, MAX_ADMIN_USERS_PAGE_SIZE);
    const sortBy =
        ADMIN_USERS_SORT_FIELDS.includes(query.sort_by as AdminUsersSortBy)
            ? (query.sort_by as AdminUsersSortBy)
            : DEFAULT_ADMIN_USERS_SORT_BY;
    const sortDir = query.sort_dir === "asc" || query.sort_dir === "desc"
        ? query.sort_dir
        : DEFAULT_ADMIN_USERS_SORT_DIR;

    return {
        page,
        page_size: pageSize,
        sort_by: sortBy,
        sort_dir: sortDir,
    };
}

function mapAdminUsersRowToDto(row: AdminUsersRpcRow): AdminUserListItemDto {
    if (!row.id || !row.created_at) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Invalid admin users row received from RPC",
        );
    }

    return {
        id: row.id,
        login: row.login ?? "",
        username: row.username ?? "",
        role: mapRole(row.role),
        created_at: row.created_at,
        last_sign_in_at: row.last_sign_in_at ?? null,
        recipes_count: toSafeNonNegativeNumber(row.recipes_count),
        ...(row.variants_count !== undefined
            ? { variants_count: toSafeNonNegativeNumber(row.variants_count) }
            : {}),
    };
}

function mapAdminUpdateUserRoleRowToDto(
    row: AdminUpdateUserRoleRpcRow,
): AdminUserListItemDto {
    if (!row.id || !row.created_at) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Invalid admin user row received after role update",
        );
    }

    return {
        id: row.id,
        login: row.login ?? "",
        username: row.username ?? "",
        role: mapRole(row.role),
        created_at: row.created_at,
        last_sign_in_at: row.last_sign_in_at ?? null,
        recipes_count: toSafeNonNegativeNumber(row.recipes_count),
    };
}

function mapAdminUpdateUserRoleRpcError(
    error: RpcErrorShape,
    params: { adminUserId: string; targetUserId: string },
): never {
    const errorMessage = error.message || "";

    if (errorMessage.includes("NOT_FOUND")) {
        logger.warn("[admin] Target user not found for role update", params);
        throw new ApplicationError(
            "NOT_FOUND",
            "Uzytkownik nie zostal znaleziony.",
        );
    }

    if (errorMessage.includes("CONFLICT: Cannot change your own role")) {
        logger.warn("[admin] Self role change blocked", params);
        throw new ApplicationError(
            "CONFLICT",
            "Nie mozesz zmienic wlasnej roli.",
        );
    }

    if (
        errorMessage.includes("CONFLICT: Cannot demote the last administrator")
    ) {
        logger.warn("[admin] Last admin demotion blocked", params);
        throw new ApplicationError(
            "CONFLICT",
            "Nie mozna obnizyc roli ostatniego administratora.",
        );
    }

    if (errorMessage.includes("VALIDATION_ERROR")) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidlowa rola uzytkownika.",
        );
    }

    logger.error("[admin] RPC error while updating user role", {
        ...params,
        errorCode: error.code,
        errorMessage: error.message,
        errorDetails: error.details,
    });
    throw new ApplicationError(
        "INTERNAL_ERROR",
        "Nie udalo sie zaktualizowac roli uzytkownika.",
    );
}

async function getAdminUsersPageFromRpc(
    query: NormalizedAdminUsersQueryDto,
): Promise<AdminUsersRpcRow[]> {
    const client = createServiceRoleClient() as unknown as AdminUsersRpcClient;
    const { data: groupingAllowed, error: groupingError } = await client.rpc(
        "recipe_variants_allowed",
        { p_is_admin: true },
    );
    if (groupingError) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Failed to resolve recipe grouping feature",
        );
    }
    const { data, error } = await client.rpc(
        groupingAllowed === true
            ? "admin_get_users_page_v2"
            : "admin_get_users_page",
        {
            p_page_number: query.page,
            p_page_size: query.page_size,
            p_sort_by: query.sort_by,
            p_sort_dir: query.sort_dir,
        },
    ) as {
        data: AdminUsersRpcRow[] | null;
        error: RpcErrorShape | null;
    };

    if (error) {
        logger.error("[admin] RPC error while fetching admin users", {
            errorCode: error.code,
            errorMessage: error.message,
            errorDetails: error.details,
            page: query.page,
            pageSize: query.page_size,
            sortBy: query.sort_by,
            sortDir: query.sort_dir,
        });
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Failed to fetch admin users",
        );
    }

    return data ?? [];
}

export async function getAdminSummary(): Promise<AdminSummaryDto> {
    logger.info("[admin] Generating summary stub");

    return {
        version: "mvp-stub",
        generated_at: new Date().toISOString(),
        notes:
            "Admin dashboard placeholder; dane zostana dodane w kolejnych iteracjach.",
        metrics: {
            users_total: null,
            recipes_total: null,
            public_recipes_total: null,
        },
    };
}

export async function getAdminHealth(): Promise<AdminHealthDto> {
    logger.info("[admin] Generating health stub");

    return {
        status: "ok",
        checked_at: new Date().toISOString(),
    };
}

export async function getAdminCookbooks(params: {
    client?: AdminCookbookClient;
} = {}): Promise<GetAdminCookbooksResponseDto> {
    const client = params.client ??
        (createServiceRoleClient() as unknown as AdminCookbookClient);
    const { data, error } = await client
        .from("cookbooks")
        .select(ADMIN_COOKBOOK_LIST_SELECT)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false });

    if (error) {
        logger.error("[admin] Failed to fetch cookbooks", {
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Failed to fetch admin cookbooks",
        );
    }

    if (!Array.isArray(data)) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Invalid cookbook list received from database",
        );
    }
    return {
        data: (data as unknown as AdminCookbookRow[]).map(mapCookbookListRow),
    };
}

export async function getAdminCookbookRecipeTargets(params: {
    recipeId: number;
    client?: AdminCookbookClient;
}): Promise<GetAdminCookbookRecipeTargetsResponseDto> {
    const client = params.client ??
        (createServiceRoleClient() as unknown as AdminCookbookClient);
    const recipeLookup = await client
        .from("recipes")
        .select("id, visibility, deleted_at")
        .eq("id", params.recipeId)
        .single();
    const recipe = recipeLookup.data as unknown as {
        id: number;
        visibility: string;
        deleted_at: string | null;
    } | null;
    if (recipeLookup.error?.code === "PGRST116" || !recipe) {
        throw new ApplicationError("NOT_FOUND", "Nie znaleziono przepisu.");
    }
    if (recipe.deleted_at !== null || recipe.visibility !== "PUBLIC") {
        throw new ApplicationError(
            "CONFLICT",
            "Przepis nie jest już dostępny.",
        );
    }

    const [cookbooksResult, relationsResult] = await Promise.all([
        client.from("cookbooks")
            .select("id, title, is_published")
            .order("created_at", { ascending: false })
            .order("id", { ascending: false }),
        client.from("cookbook_recipes")
            .select("cookbook_id, recipe_id")
            .eq("recipe_id", params.recipeId),
    ]);
    if (cookbooksResult.error || relationsResult.error) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się wczytać książek.",
        );
    }
    const relations = new Set(
        ((relationsResult.data ?? []) as unknown as Array<{
            cookbook_id: number | string;
        }>).map((row) => Number(row.cookbook_id)),
    );
    const rows = (cookbooksResult.data ?? []) as unknown as Array<{
        id: number | string;
        title: string;
        is_published: boolean;
    }>;
    return {
        data: rows.map((row): AdminCookbookRecipeTargetDto => ({
            id: Number(row.id),
            title: row.title,
            is_published: row.is_published,
            in_cookbook: relations.has(Number(row.id)),
        })),
    };
}

export async function addAdminRecipeToCookbooks(params: {
    recipeId: number;
    command: AddAdminRecipeToCookbooksCommand;
    client?: AdminCookbookClient;
}): Promise<AddAdminRecipeToCookbooksResponseDto> {
    if (params.command.recipe_id !== params.recipeId) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Identyfikator przepisu nie zgadza się ze ścieżką.",
        );
    }
    const client = (params.client ?? cookbookClient()) as AdminCookbookRpcClient;
    const { data, error } = await client.rpc(
        "admin_add_recipe_to_cookbooks",
        {
            p_recipe_id: params.recipeId,
            p_cookbook_ids: params.command.cookbook_ids,
        },
    );
    if (error) {
        mapRpcDomainError(
            error,
            "Nie udało się dodać przepisu. Przepis nie jest już dostępny, książka zniknęła albo przepis jest już w wybranej książce.",
        );
    }
    const added = (data as { added_cookbook_ids?: number[] } | null)
        ?.added_cookbook_ids;
    if (!Array.isArray(added)) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się dodać przepisu.",
        );
    }
    return { added_cookbook_ids: added.map(Number) };
}

export async function createAdminCookbook(params: {
    adminUserId: string;
    command: CreateAdminCookbookCommand;
    client?: AdminCookbookClient;
}): Promise<CreateAdminCookbookResponseDto> {
    const client = params.client ??
        (createServiceRoleClient() as unknown as AdminCookbookClient);
    const { data, error } = await client
        .from("cookbooks")
        .insert({
            title: params.command.title,
            description: "",
            subtitle: "",
            is_published: false,
            is_promoted: false,
            title_color: "#FFFFFF",
            created_by: params.adminUserId,
        })
        .select(ADMIN_COOKBOOK_SELECT)
        .single();

    if (error) {
        if (error.code === "23505") {
            throw new ApplicationError(
                "CONFLICT",
                "Książka o tym tytule już istnieje.",
            );
        }
        logger.error("[admin] Failed to create cookbook", {
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Failed to create admin cookbook",
        );
    }

    if (!data) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Empty cookbook insert response",
        );
    }

    return { data: mapCookbookRow(data) };
}

const ADMIN_COOKBOOK_FIELD_COLUMNS = {
    title: "title",
    subtitle: "subtitle",
    description: "description",
} as const;

export async function updateAdminCookbookField(params: {
    cookbookId: number;
    command: UpdateAdminCookbookFieldCommand;
    client?: AdminCookbookClient;
}): Promise<UpdateAdminCookbookFieldResponseDto> {
    const client = params.client ??
        (createServiceRoleClient() as unknown as AdminCookbookClient);
    const column = ADMIN_COOKBOOK_FIELD_COLUMNS[params.command.field];
    const { data, error } = await client
        .from("cookbooks")
        .update({ [column]: params.command.value })
        .eq("id", params.cookbookId)
        .select(ADMIN_COOKBOOK_SELECT)
        .single();

    if (error?.code === "23505") {
        throw new ApplicationError(
            "CONFLICT",
            "Książka o tym tytule już istnieje.",
        );
    }
    if (error?.code === "PGRST116") {
        throw new ApplicationError("NOT_FOUND", "Nie znaleziono książki.");
    }
    if (error) {
        logger.error("[admin] Failed to update cookbook", {
            cookbookId: params.cookbookId,
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się zapisać książki.",
        );
    }
    if (!data) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Empty cookbook update response",
        );
    }

    return { data: mapCookbookRow(data) };
}

export async function updateAdminCookbookColor(params: {
    cookbookId: number;
    command: UpdateAdminCookbookColorCommand;
    client?: AdminCookbookClient;
}): Promise<UpdateAdminCookbookColorResponseDto> {
    const client = params.client ??
        (createServiceRoleClient() as unknown as AdminCookbookClient);
    const { data, error } = await client
        .from("cookbooks")
        .update({ title_color: params.command.title_color })
        .eq("id", params.cookbookId)
        .select(ADMIN_COOKBOOK_SELECT)
        .single();

    if (error?.code === "PGRST116") {
        throw new ApplicationError("NOT_FOUND", "Nie znaleziono książki.");
    }
    if (error) {
        logger.error("[admin] Failed to update cookbook title color", {
            cookbookId: params.cookbookId,
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się zapisać koloru.",
        );
    }
    if (!data) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się zapisać koloru.",
        );
    }

    const details = await getAdminCookbookDetails({
        cookbookId: params.cookbookId,
        client,
    });
    return { data: details };
}

export async function deleteAdminCookbook(params: {
    cookbookId: number;
    client?: AdminCookbookClient;
}): Promise<void> {
    const client = params.client ??
        (createServiceRoleClient() as unknown as AdminCookbookClient);
    const { data: cookbook, error: cookbookError } = await client
        .from("cookbooks")
        .select("cover_image_path")
        .eq("id", params.cookbookId)
        .single();
    if (cookbookError?.code === "PGRST116") {
        throw new ApplicationError("NOT_FOUND", "Nie znaleziono książki.");
    }
    if (cookbookError) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się usunąć książki.",
        );
    }

    const { data, error } = await client
        .from("cookbooks")
        .delete()
        .eq("id", params.cookbookId)
        .select("id")
        .single();

    if (error?.code === "PGRST116") {
        throw new ApplicationError("NOT_FOUND", "Nie znaleziono książki.");
    }
    if (error) {
        logger.error("[admin] Failed to delete cookbook", {
            cookbookId: params.cookbookId,
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się usunąć książki.",
        );
    }
    if (!data) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Empty cookbook delete response",
        );
    }

    const coverPath = (cookbook as AdminCookbookRow | null)?.cover_image_path;
    if (coverPath && client.storage) {
        const { error: cleanupError } = await client.storage
            .from("recipe-images")
            .remove([coverPath]);
        if (cleanupError) {
            logger.warn(
                "[admin] Failed to remove cookbook cover after delete",
                {
                    cookbookId: params.cookbookId,
                    coverPath,
                    errorMessage: cleanupError.message,
                },
            );
        }
    }
}

export async function getAdminUsers(
    { query }: { query: GetAdminUsersQueryDto },
): Promise<GetAdminUsersResponseDto> {
    const normalizedQuery = normalizeAdminUsersQuery(query);
    logger.info("[admin] Fetching admin users list", { ...normalizedQuery });

    const rows = await getAdminUsersPageFromRpc(normalizedQuery);
    const data = rows.map(mapAdminUsersRowToDto);
    const totalItems = rows.length > 0
        ? toSafeNonNegativeNumber(rows[0].total_items)
        : 0;
    const totalPages = totalItems === 0
        ? 0
        : Math.ceil(totalItems / normalizedQuery.page_size);

    return {
        data,
        pagination: {
            currentPage: normalizedQuery.page,
            pageSize: normalizedQuery.page_size,
            totalPages,
            totalItems,
        },
        sorting: {
            sort_by: normalizedQuery.sort_by,
            sort_dir: normalizedQuery.sort_dir,
        },
    };
}

/**
 * Updates app_role for a target user (admin-only, enforced in handler).
 * Uses transactional RPC with last-admin and self-change guards.
 * After successful role change, syncs user_ai_credits to match the new role.
 */
export async function updateUserRole(params: {
    adminUserId: string;
    targetUserId: string;
    appRole: AppRole;
}): Promise<UpdateAdminUserRoleResponseDto> {
    const { adminUserId, targetUserId, appRole } = params;
    logger.info("[admin] Updating user role", {
        adminUserId,
        targetUserId,
        appRole,
    });

    const client = createServiceRoleClient() as unknown as AdminUsersRpcClient;
    const { data, error } = await client.rpc("admin_update_user_role", {
        p_target_user_id: targetUserId,
        p_new_role: appRole,
        p_actor_user_id: adminUserId,
    });

    if (error) {
        mapAdminUpdateUserRoleRpcError(error, { adminUserId, targetUserId });
    }

    const rows = (data ?? []) as AdminUpdateUserRoleRpcRow[];
    if (rows.length === 0) {
        logger.error("[admin] Role update RPC returned no rows", {
            adminUserId,
            targetUserId,
        });
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udalo sie zaktualizowac roli uzytkownika.",
        );
    }

    await syncAiCreditsForRole({
        userId: targetUserId,
        newRole: appRole,
    });

    return {
        user: mapAdminUpdateUserRoleRowToDto(rows[0]),
    };
}

interface AdminCookbookRecipeRpcRow {
    recipe_id: number | string;
    title: string | null;
    variant_name: string | null;
    author_username: string | null;
    image_path: string | null;
    image_origin?: 'photography' | 'significant_modification' | 'full_visualization' | null;
    text_origin?: 'human' | 'ai' | null;
    diet_warning?: boolean;
    is_public: boolean;
    is_deleted: boolean;
    position: number | string;
}

function mapCookbookRecipe(
    row: AdminCookbookRecipeRpcRow,
): AdminCookbookRecipeDto {
    return {
        recipe_id: Number(row.recipe_id),
        title: row.title,
        variant_name: row.variant_name,
        author_username: row.author_username,
        image_path: row.image_path,
        ...(row.image_origin !== undefined && {
            image_origin: row.image_path?.trim() ? row.image_origin ?? null : null,
        }),
        ...(row.text_origin !== undefined && { text_origin: row.text_origin ?? null }),
        ...(row.diet_warning !== undefined && { diet_warning: Boolean(row.diet_warning) }),
        is_public: row.is_public,
        is_deleted: row.is_deleted,
        position: Number(row.position),
    };
}

function mapRpcDomainError(error: RpcErrorShape, fallback: string): never {
    const message = error.message ?? "";
    if (message.includes("NOT_FOUND")) {
        throw new ApplicationError("NOT_FOUND", "Nie znaleziono książki.");
    }
    if (message.includes("VALIDATION_ERROR")) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowa lista przepisów.",
        );
    }
    if (message.includes("CONFLICT")) {
        throw new ApplicationError("CONFLICT", fallback);
    }
    logger.error("[admin] Cookbook RPC failed", {
        errorCode: error.code,
        message,
    });
    throw new ApplicationError("INTERNAL_ERROR", fallback);
}

function cookbookClient(): AdminCookbookClient & {
    rpc: NonNullable<AdminCookbookClient["rpc"]>;
} {
    return createServiceRoleClient() as unknown as AdminCookbookClient & {
        rpc: NonNullable<AdminCookbookClient["rpc"]>;
    };
}

function mapCookbookDetails(raw: unknown): AdminCookbookDetailsDto {
    if (!raw || typeof raw !== "object") {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nieprawidłowa odpowiedź książki.",
        );
    }
    const value = raw as {
        cookbook?: AdminCookbookRow;
        recipes?: AdminCookbookRecipeRpcRow[];
    };
    if (!value.cookbook || !Array.isArray(value.recipes)) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nieprawidłowa odpowiedź książki.",
        );
    }
    return {
        cookbook: mapCookbookDetailsRow(value.cookbook),
        recipes: value.recipes.map(mapCookbookRecipe),
    };
}

function getImageExtension(path: string): string {
    const match = path.match(/(\.[a-z0-9]+)$/i);
    return match ? match[1] : ".jpg";
}

const COOKBOOK_COVER_SAVE_FAILED = "Nie udało się zapisać okładki.";
const MAX_COOKBOOK_COVER_BYTES = 10 * 1024 * 1024;
const REMOTE_COVER_ACCEPT = "image/jpeg, image/png, image/webp";
const COVER_MIME_EXTENSIONS: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/jpg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
};

function isRemoteImagePath(path: string): boolean {
    return path.startsWith("http://") || path.startsWith("https://");
}

function rejectCookbookCoverSave(
    reason: string,
    context: Record<string, unknown>,
): never {
    logger.error("[admin] Failed to save cookbook cover", {
        reason,
        ...context,
    });
    throw new ApplicationError("INTERNAL_ERROR", COOKBOOK_COVER_SAVE_FAILED);
}

function coverTypeFromContentType(contentType: string | null): {
    mime: string;
    extension: string;
} | null {
    if (!contentType) {
        return null;
    }
    const mime = contentType.split(";")[0]?.trim().toLowerCase() ?? "";
    const extension = COVER_MIME_EXTENSIONS[mime];
    if (!extension) {
        return null;
    }
    return { mime, extension };
}

function cookbookCoverDestination(
    cookbookId: number,
    extension: string,
): string {
    return `cookbooks/${cookbookId}/cover_${Date.now()}${extension}`;
}

async function discardCoverResponse(response: Response): Promise<void> {
    await response.body?.cancel()?.catch(() => undefined);
}

async function uploadRemoteCookbookCover(params: {
    bucket: AdminCookbookStorageBucket;
    cookbookId: number;
    sourceUrl: string;
}): Promise<string> {
    let response: Response;
    try {
        response = await fetch(params.sourceUrl, {
            headers: { Accept: REMOTE_COVER_ACCEPT },
        });
    } catch (error) {
        rejectCookbookCoverSave("fetch failed", {
            cookbookId: params.cookbookId,
            errorMessage: error instanceof Error ? error.message : String(error),
        });
    }

    if (!response.ok) {
        await discardCoverResponse(response);
        rejectCookbookCoverSave("fetch failed", {
            cookbookId: params.cookbookId,
            status: response.status,
        });
    }

    const coverType = coverTypeFromContentType(
        response.headers.get("content-type"),
    );
    if (!coverType) {
        await discardCoverResponse(response);
        rejectCookbookCoverSave("unsupported content type", {
            cookbookId: params.cookbookId,
            contentType: response.headers.get("content-type"),
        });
    }

    const declaredLength = response.headers.get("content-length");
    if (declaredLength !== null) {
        const declaredSize = Number(declaredLength);
        if (Number.isFinite(declaredSize) && declaredSize <= 0) {
            await discardCoverResponse(response);
            rejectCookbookCoverSave("empty body", {
                cookbookId: params.cookbookId,
            });
        }
        if (
            Number.isFinite(declaredSize) &&
            declaredSize > MAX_COOKBOOK_COVER_BYTES
        ) {
            await discardCoverResponse(response);
            rejectCookbookCoverSave("file too large", {
                cookbookId: params.cookbookId,
                size: declaredSize,
            });
        }
    }

    let bytes: Uint8Array;
    try {
        bytes = new Uint8Array(await response.arrayBuffer());
    } catch (error) {
        rejectCookbookCoverSave("fetch failed", {
            cookbookId: params.cookbookId,
            errorMessage: error instanceof Error ? error.message : String(error),
        });
    }

    if (bytes.byteLength === 0) {
        rejectCookbookCoverSave("empty body", {
            cookbookId: params.cookbookId,
        });
    }
    if (bytes.byteLength > MAX_COOKBOOK_COVER_BYTES) {
        rejectCookbookCoverSave("file too large", {
            cookbookId: params.cookbookId,
            size: bytes.byteLength,
        });
    }

    const destination = cookbookCoverDestination(
        params.cookbookId,
        coverType.extension,
    );
    if (!params.bucket.upload) {
        rejectCookbookCoverSave("upload failed", {
            cookbookId: params.cookbookId,
            destination,
            errorMessage: "Storage upload is unavailable",
        });
    }

    let uploadError: RpcErrorShape | null;
    try {
        const uploaded = await params.bucket.upload(destination, bytes, {
            contentType: coverType.mime,
            upsert: false,
        });
        uploadError = uploaded.error;
    } catch (error) {
        rejectCookbookCoverSave("upload failed", {
            cookbookId: params.cookbookId,
            destination,
            errorMessage: error instanceof Error ? error.message : String(error),
        });
    }

    if (uploadError) {
        rejectCookbookCoverSave("upload failed", {
            cookbookId: params.cookbookId,
            destination,
            errorCode: uploadError.code,
            errorMessage: uploadError.message,
        });
    }

    return destination;
}

async function copyStoredCookbookCover(params: {
    bucket: AdminCookbookStorageBucket;
    cookbookId: number;
    sourcePath: string;
}): Promise<string> {
    const destination = cookbookCoverDestination(
        params.cookbookId,
        getImageExtension(params.sourcePath),
    );
    let copyError: RpcErrorShape | null;
    try {
        const copied = await params.bucket.copy(params.sourcePath, destination);
        copyError = copied.error;
    } catch (error) {
        rejectCookbookCoverSave("copy failed", {
            cookbookId: params.cookbookId,
            destination,
            errorMessage: error instanceof Error ? error.message : String(error),
        });
    }
    if (copyError) {
        rejectCookbookCoverSave("copy failed", {
            cookbookId: params.cookbookId,
            destination,
            errorCode: copyError.code,
            errorMessage: copyError.message,
        });
    }
    return destination;
}

export async function setAdminCookbookCover(params: {
    cookbookId: number;
    command: SetAdminCookbookCoverCommand;
    client?: AdminCookbookClient;
}): Promise<SetAdminCookbookCoverResponseDto> {
    const client =
        (params.client ?? cookbookClient()) as AdminCookbookRpcClient;
    const storage = client.storage;
    if (!storage) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się zapisać okładki.",
        );
    }

    const { data: relation, error: relationError } = await client
        .from("cookbook_recipes")
        .select("recipe_id")
        .eq("cookbook_id", params.cookbookId)
        .eq("recipe_id", params.command.recipe_id)
        .single();
    if (relationError?.code === "PGRST116" || !relation) {
        throw new ApplicationError(
            "CONFLICT",
            "Nie udało się zapisać okładki.",
        );
    }
    if (relationError) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się zapisać okładki.",
        );
    }

    const { data: recipe, error: recipeError } = await client
        .from("recipes")
        .select("image_path, visibility, deleted_at")
        .eq("id", params.command.recipe_id)
        .single();
    const recipeValue = recipe as {
        image_path?: string | null;
        visibility?: string | null;
        deleted_at?: string | null;
    } | null;
    const sourcePath = recipeValue?.image_path;
    if (
        recipeError?.code === "PGRST116" ||
        !recipe ||
        recipeValue?.visibility !== "PUBLIC" ||
        recipeValue?.deleted_at !== null ||
        !sourcePath?.trim()
    ) {
        throw new ApplicationError(
            "CONFLICT",
            "Nie udało się zapisać okładki.",
        );
    }
    if (recipeError) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się zapisać okładki.",
        );
    }

    const bucket = storage.from("recipe-images");
    const trimmedSource = sourcePath.trim();
    const destination = isRemoteImagePath(trimmedSource)
        ? await uploadRemoteCookbookCover({
            bucket,
            cookbookId: params.cookbookId,
            sourceUrl: trimmedSource,
        })
        : await copyStoredCookbookCover({
            bucket,
            cookbookId: params.cookbookId,
            sourcePath,
        });

    const { data: rpcData, error: rpcError } = await client.rpc(
        "admin_set_cookbook_cover",
        {
            p_cookbook_id: params.cookbookId,
            p_recipe_id: params.command.recipe_id,
            p_cover_image_path: destination,
        },
    );
    if (rpcError) {
        await bucket.remove([destination]);
        mapRpcDomainError(rpcError, "Nie udało się zapisać okładki.");
    }

    const previousPath = (rpcData as {
        previous_cover_image_path?: string | null;
    } | null)?.previous_cover_image_path;
    if (previousPath && !isRemoteImagePath(previousPath.trim())) {
        const { error: cleanupError } = await bucket.remove([previousPath]);
        if (cleanupError) {
            logger.warn("[admin] Failed to remove previous cookbook cover", {
                cookbookId: params.cookbookId,
                previousPath,
                errorMessage: cleanupError.message,
            });
        }
    }

    return {
        data: await getAdminCookbookDetails({
            cookbookId: params.cookbookId,
            client,
        }),
    };
}

export async function getAdminCookbookDetails(params: {
    cookbookId: number;
    client?: AdminCookbookClient;
}): Promise<AdminCookbookDetailsDto> {
    const client =
        (params.client ?? cookbookClient()) as AdminCookbookRpcClient;
    const { data, error } = await client.rpc(
        "admin_get_cookbook_with_recipes",
        { p_cookbook_id: params.cookbookId },
    );
    if (error) {
        mapRpcDomainError(error, "Nie udało się wczytać książki.");
    }
    return mapCookbookDetails(data);
}

export async function searchAdminCookbookRecipes(params: {
    cookbookId: number;
    title: string;
    client?: AdminCookbookClient;
}): Promise<SearchAdminCookbookRecipesResponseDto> {
    const client =
        (params.client ?? cookbookClient()) as AdminCookbookRpcClient;
    const { data: cookbook, error: cookbookLookupError } = await client
        .from("cookbooks")
        .select("id")
        .eq("id", params.cookbookId)
        .single();
    if (cookbookLookupError) {
        if (cookbookLookupError.code === "PGRST116") {
            throw new ApplicationError("NOT_FOUND", "Nie znaleziono książki.");
        }
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się wyszukać przepisów.",
        );
    }
    if (!cookbook) {
        throw new ApplicationError("NOT_FOUND", "Nie znaleziono książki.");
    }
    const { data: searchData, error } = await client.rpc(
        "admin_search_public_recipe_variants",
        { p_title: params.title },
    );
    if (error) {
        mapRpcDomainError(error, "Nie udało się wyszukać przepisów.");
    }
    const { data: cookbookData, error: cookbookError } = await client
        .from("cookbook_recipes")
        .select("recipe_id")
        .eq("cookbook_id", params.cookbookId);
    if (cookbookError) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się wyszukać przepisów.",
        );
    }
    const ids = new Set(
        ((cookbookData ?? []) as unknown as Array<
            { recipe_id: number | string }
        >)
            .map((row) => Number(row.recipe_id)),
    );
    const rows = (searchData ?? []) as Array<{
        id: number | string;
        title: string;
        variant_name: string;
        author_username: string | null;
        has_more: boolean;
    }>;
    return {
        data: rows.map((row): AdminCookbookRecipeSearchDto => ({
            id: Number(row.id),
            title: row.title,
            variant_name: row.variant_name,
            author_username: row.author_username,
            in_cookbook: ids.has(Number(row.id)),
        })),
        has_more: rows.some((row) => row.has_more),
    };
}

export async function addAdminCookbookRecipes(params: {
    cookbookId: number;
    command: AddAdminCookbookRecipesCommand;
    client?: AdminCookbookClient;
}): Promise<AddAdminCookbookRecipesResponseDto> {
    const client =
        (params.client ?? cookbookClient()) as AdminCookbookRpcClient;
    const { data, error } = await client.rpc("admin_add_cookbook_recipes", {
        p_cookbook_id: params.cookbookId,
        p_recipe_ids: params.command.recipe_ids,
    });
    if (error) {
        mapRpcDomainError(
            error,
            "Nie udało się dodać przepisów. Część zaznaczonych nie jest już dostępna albo jest już w książce.",
        );
    }
    const details = await getAdminCookbookDetails({
        cookbookId: params.cookbookId,
        client,
    });
    const added =
        (data as { added_recipe_ids?: number[] } | null)?.added_recipe_ids ??
            params.command.recipe_ids;
    return { data: details, added_recipe_ids: added.map(Number) };
}

export async function removeAdminCookbookRecipe(params: {
    cookbookId: number;
    recipeId: number;
    client?: AdminCookbookClient;
}): Promise<void> {
    const client =
        (params.client ?? cookbookClient()) as AdminCookbookRpcClient;
    const { error } = await client.rpc("admin_remove_cookbook_recipe", {
        p_cookbook_id: params.cookbookId,
        p_recipe_id: params.recipeId,
    });
    if (error) {
        mapRpcDomainError(error, "Nie udało się usunąć przepisu z książki.");
    }
}

export async function reorderAdminCookbookRecipes(params: {
    cookbookId: number;
    command: ReorderAdminCookbookRecipesCommand;
    client?: AdminCookbookClient;
}): Promise<void> {
    const client =
        (params.client ?? cookbookClient()) as AdminCookbookRpcClient;
    const { error } = await client.rpc("admin_reorder_cookbook_recipes", {
        p_cookbook_id: params.cookbookId,
        p_recipe_ids: params.command.recipe_ids,
    });
    if (error) {
        mapRpcDomainError(error, "Nie udało się zapisać kolejności.");
    }
}
