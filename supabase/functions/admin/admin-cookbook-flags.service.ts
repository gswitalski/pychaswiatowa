import { ApplicationError } from "../_shared/errors.ts";
import { logger } from "../_shared/logger.ts";
import { createServiceRoleClient } from "../_shared/supabase-client.ts";
import type {
    UpdateAdminCookbookFlagCommand,
    UpdateAdminCookbookFlagResponseDto,
} from "./admin-cookbook-flags.types.ts";

interface RpcErrorShape {
    code?: string | null;
    message: string;
    details?: string | null;
}

interface CookbookFlagRow {
    id: number | string | null;
    is_published: boolean | null;
    is_promoted: boolean | null;
}

interface CookbookFlagQuery {
    update(values: Record<string, boolean>): CookbookFlagQuery;
    eq(column: string, value: unknown): CookbookFlagQuery;
    select(columns: string): CookbookFlagQuery;
    single(): Promise<{
        data: CookbookFlagRow | null;
        error: RpcErrorShape | null;
    }>;
}

export interface AdminCookbookFlagClient {
    from(table: string): CookbookFlagQuery;
}

const FLAG_COLUMNS = {
    is_published: "is_published",
    is_promoted: "is_promoted",
} as const;

export async function updateAdminCookbookFlag(params: {
    cookbookId: number;
    command: UpdateAdminCookbookFlagCommand;
    client?: AdminCookbookFlagClient;
}): Promise<UpdateAdminCookbookFlagResponseDto> {
    const client = params.client ??
        (createServiceRoleClient() as unknown as AdminCookbookFlagClient);
    const column = FLAG_COLUMNS[params.command.flag];
    const { data, error } = await client
        .from("cookbooks")
        .update({ [column]: params.command.value })
        .eq("id", params.cookbookId)
        .select("id, is_published, is_promoted")
        .single();

    if (error) {
        if (error.code === "PGRST116") {
            throw new ApplicationError(
                "NOT_FOUND",
                "Nie znaleziono książki.",
            );
        }
        logger.error("[admin] Failed to update cookbook flag", {
            cookbookId: params.cookbookId,
            flag: params.command.flag,
            errorCode: error.code,
            errorMessage: error.message,
        });
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się zmienić flagi.",
        );
    }

    if (!data || data.id === null) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się zmienić flagi.",
        );
    }
    const value = data[params.command.flag];
    if (typeof value !== "boolean") {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się zmienić flagi.",
        );
    }

    return {
        data: {
            id: Number(data.id),
            flag: params.command.flag,
            value,
        },
    };
}
