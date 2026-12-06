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
    ADMIN_USERS_SORT_FIELDS,
    type AdminUserListItemDto,
    type AdminCookbookDto,
    type CreateAdminCookbookCommand,
    type CreateAdminCookbookResponseDto,
    type GetAdminCookbooksResponseDto,
    type AdminUsersSortBy,
    type GetAdminUsersQueryDto,
    type GetAdminUsersResponseDto,
    type SortDirection,
    type UpdateAdminUserRoleResponseDto,
} from "./admin.types.ts";

const ADMIN_COOKBOOK_SELECT =
    "id, title, description, is_published, is_promoted, created_at";

interface AdminCookbookRow {
    id: number | string | null;
    title: string | null;
    description: string | null;
    is_published: boolean | null;
    is_promoted: boolean | null;
    created_at: string | null;
}

interface AdminCookbookQuery extends PromiseLike<{
    data: AdminCookbookRow[] | AdminCookbookRow | null;
    error: RpcErrorShape | null;
}> {
    select(columns: string): AdminCookbookQuery;
    order(column: string, options: { ascending: boolean }): AdminCookbookQuery;
    insert(values: Record<string, unknown>): AdminCookbookQuery;
    single(): Promise<{ data: AdminCookbookRow | null; error: RpcErrorShape | null }>;
}

export interface AdminCookbookClient {
    from(table: string): AdminCookbookQuery;
}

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
        is_published: row.is_published,
        is_promoted: row.is_promoted,
        created_at: row.created_at,
    };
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
        .select(ADMIN_COOKBOOK_SELECT)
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

    const rows = (data ?? []) as unknown as AdminCookbookRow[];
    return { data: rows.map(mapCookbookRow) };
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
            description: params.command.description,
            is_published: params.command.is_published,
            is_promoted: params.command.is_promoted,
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
