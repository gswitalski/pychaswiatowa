import { z } from "npm:zod@3.22.4";
import type { AppRole } from "../_shared/auth.ts";
import { ApplicationError } from "../_shared/errors.ts";
import { logger } from "../_shared/logger.ts";

export const ADMIN_USERS_SORT_FIELDS = [
    "created_at",
    "login",
    "last_sign_in_at",
    "recipes_count",
] as const;
export const DEFAULT_BAD_ADMIN_USERS_QUERY_MESSAGE =
    "Nieprawidlowe parametry paginacji lub sortowania.";

export type AdminUsersSortBy = (typeof ADMIN_USERS_SORT_FIELDS)[number];
export type SortDirection = "asc" | "desc";

export interface GetAdminUsersQueryDto {
    page?: number;
    page_size?: number;
    sort_by?: AdminUsersSortBy;
    sort_dir?: SortDirection;
}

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

export interface UpdateAdminUserRoleCommand {
    app_role: AppRole;
}

export interface UpdateAdminUserRoleResponseDto {
    user: AdminUserListItemDto;
}

export interface UpdateAdminUserAiCreditsCommand {
    draft_credits_total?: number;
    draft_credits_used?: number;
    image_credits_total?: number;
    image_credits_used?: number;
    limit_type?: "lifetime" | "monthly";
    next_reset_at?: string | null;
}

export interface AiCreditBalanceDto {
    total: number | null;
    used: number | null;
    remaining: number | null;
}

export interface UpdateAdminUserAiCreditsResponseDto {
    user_id: string;
    draft: AiCreditBalanceDto;
    image: AiCreditBalanceDto;
    limit_type: "lifetime" | "monthly" | "unlimited";
    next_reset_at: string | null;
    updated_at: string | null;
}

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

export interface AdminCookbookListItemDto extends AdminCookbookDto {
    cover_image_path: string | null;
    cover_image_origin:
        | "photography"
        | "significant_modification"
        | "full_visualization"
        | null;
    cover_image_origin_locked: boolean;
    recipes_count: number;
}

export interface AdminCookbookCoverDto {
    cover_image_path: string | null;
    cover_recipe_id: number | null;
    cover_image_origin:
        | "photography"
        | "significant_modification"
        | "full_visualization"
        | null;
    cover_image_origin_locked: boolean;
}

export interface GetAdminCookbooksResponseDto {
    data: AdminCookbookListItemDto[];
}

export interface CreateAdminCookbookCommand {
    title: string;
}

export interface CreateAdminCookbookResponseDto {
    data: AdminCookbookDto;
}

export type AdminCookbookField = "title" | "subtitle" | "description";

export type UpdateAdminCookbookFieldCommand = z.infer<
    typeof AdminCookbookFieldBodySchema
>;

export interface UpdateAdminCookbookFieldResponseDto {
    data: AdminCookbookDto;
}

export interface UpdateAdminCookbookColorCommand {
    title_color: string;
}

export interface UpdateAdminCookbookColorResponseDto {
    data: AdminCookbookDetailsDto;
}

export interface AdminCookbookRecipeDto {
    recipe_id: number;
    title: string | null;
    variant_name: string | null;
    author_username: string | null;
    image_path: string | null;
    image_origin?: 'photography' | 'significant_modification' | 'full_visualization' | null;
    text_origin?: 'human' | 'ai' | null;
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
    | "image/jpeg"
    | "image/png"
    | "image/webp";

export interface AdminCookbookAiCoverImage {
    mime_type: AdminCookbookAiCoverMimeType;
    data_base64: string;
}

export interface SetAdminCookbookAiCoverCommand {
    image: AdminCookbookAiCoverImage;
    title_color: string;
}

export interface GenerateAdminCookbookAiCoverResponseDto {
    data: {
        image: AdminCookbookAiCoverImage;
    };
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

const APP_ROLES = ["user", "premium", "admin"] as const;
const MAX_SMALLINT = 32767;

export const AdminUserRoleParamsSchema = z.string().uuid({
    message: "Invalid user ID",
});

export const AdminUserRoleBodySchema = z.object({
    app_role: z.enum(APP_ROLES),
});

export const AdminUserAiCreditsBodySchema = z.object({
    draft_credits_total: z.number().int().nonnegative().max(MAX_SMALLINT)
        .optional(),
    draft_credits_used: z.number().int().nonnegative().max(MAX_SMALLINT)
        .optional(),
    image_credits_total: z.number().int().nonnegative().max(MAX_SMALLINT)
        .optional(),
    image_credits_used: z.number().int().nonnegative().max(MAX_SMALLINT)
        .optional(),
    limit_type: z.enum(["lifetime", "monthly"]).optional(),
    next_reset_at: z.string().datetime({ offset: true }).nullable().optional(),
}).strict().superRefine((data, context) => {
    if (
        data.draft_credits_used !== undefined &&
        data.draft_credits_total !== undefined &&
        data.draft_credits_used > data.draft_credits_total
    ) {
        context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["draft_credits_used"],
            message:
                "draft_credits_used nie może być większe niż draft_credits_total",
        });
    }

    if (
        data.image_credits_used !== undefined &&
        data.image_credits_total !== undefined &&
        data.image_credits_used > data.image_credits_total
    ) {
        context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["image_credits_used"],
            message:
                "image_credits_used nie może być większe niż image_credits_total",
        });
    }

    if (data.limit_type === "monthly" && !data.next_reset_at) {
        context.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["next_reset_at"],
            message: "next_reset_at jest wymagane dla limitu miesięcznego",
        });
    }
});

export const AdminCookbookBodySchema = z.object({
    title: z.string()
        .trim()
        .min(1, "Podaj tytuł.")
        .max(100, "Tytuł może mieć najwyżej 100 znaków."),
}).strict();

export const AdminCookbookFieldBodySchema = z.discriminatedUnion("field", [
    z.object({
        field: z.literal("title"),
        value: z.string()
            .trim()
            .min(1, "Podaj tytuł.")
            .max(100, "Tytuł może mieć najwyżej 100 znaków."),
    }).strict(),
    z.object({
        field: z.literal("subtitle"),
        value: z.string()
            .trim()
            .max(150, "Podtytuł może mieć najwyżej 150 znaków."),
    }).strict(),
    z.object({
        field: z.literal("description"),
        value: z.string()
            .trim()
            .max(500, "Opis może mieć najwyżej 500 znaków."),
    }).strict(),
]);

export const AdminCookbookColorBodySchema = z.object({
    title_color: z.string()
        .regex(/^#[0-9A-Fa-f]{6}$/, "Kolor musi mieć format #RRGGBB.")
        .transform((value) => value.toUpperCase()),
}).strict();

export const AdminCookbookTextsBodySchema = z.object({
    subtitle: z.string().trim().max(
        150,
        "Podtytuł może mieć najwyżej 150 znaków.",
    ),
    description: z.string().trim().max(
        500,
        "Opis może mieć najwyżej 500 znaków.",
    ),
    expected_subtitle: z.string(),
    expected_description: z.string(),
}).strict();

export const AdminCookbookIdSchema = z.string()
    .regex(/^\d+$/, "Nieprawidłowy identyfikator książki.")
    .transform(Number)
    .refine((value) => Number.isSafeInteger(value) && value > 0, {
        message: "Nieprawidłowy identyfikator książki.",
    });

const RecipeIdsSchema = z.array(
    z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
).min(1).max(25).refine(
    (ids) => new Set(ids).size === ids.length,
    "Identyfikatory przepisów muszą być unikalne.",
);

export const AdminCookbookRecipesBodySchema = z.object({
    recipe_ids: RecipeIdsSchema,
}).strict();

export const AdminCookbookOrderBodySchema = z.object({
    recipe_ids: z.array(
        z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    ).refine(
        (ids) => new Set(ids).size === ids.length,
        "Identyfikatory przepisów muszą być unikalne.",
    ),
}).strict();

export const AdminCookbookCoverBodySchema = z.object({
    recipe_id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
}).strict();

const AdminCookbookAiCoverImageSchema = z.object({
    mime_type: z.enum(["image/jpeg", "image/png", "image/webp"]),
    data_base64: z.string().min(1),
}).strict();

export const AdminCookbookAiCoverBodySchema = z.object({
    image: AdminCookbookAiCoverImageSchema,
    title_color: z.string()
        .regex(/^#[0-9A-Fa-f]{6}$/, "Kolor musi mieć format #RRGGBB.")
        .transform((value) => value.toUpperCase()),
}).strict();

export async function parseAdminCookbookAiCoverBody(
    req: Request,
): Promise<SetAdminCookbookAiCoverCommand> {
    let body: unknown;
    try {
        body = await req.json();
    } catch {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowe dane żądania.",
        );
    }
    const result = AdminCookbookAiCoverBodySchema.safeParse(body);
    if (!result.success) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            result.error.issues[0]?.message ?? "Nieprawidłowa okładka.",
        );
    }
    return result.data;
}

export const AdminRecipeToCookbooksBodySchema = z.object({
    recipe_id: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    cookbook_ids: z.array(
        z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
    ).min(1).max(100).refine(
        (ids) => new Set(ids).size === ids.length,
        "Identyfikatory książek muszą być unikalne.",
    ),
}).strict();

export function validateAdminCookbookId(value: string): number {
    const result = AdminCookbookIdSchema.safeParse(value);
    if (!result.success) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowy identyfikator książki.",
        );
    }
    return result.data;
}

export function validateAdminRecipeId(value: string): number {
    const result = AdminCookbookIdSchema.safeParse(value);
    if (!result.success) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowy identyfikator przepisu.",
        );
    }
    return result.data;
}

export function parseAdminRecipeToCookbooksBody(
    req: Request,
): Promise<AddAdminRecipeToCookbooksCommand> {
    return req.json().catch(() => {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowe dane żądania.",
        );
    }).then((body: unknown) => {
        const result = AdminRecipeToCookbooksBodySchema.safeParse(body);
        if (!result.success) {
            throw new ApplicationError(
                "VALIDATION_ERROR",
                result.error.issues[0]?.message ??
                    "Nieprawidłowa lista książek.",
            );
        }
        return result.data;
    });
}

async function parseRecipeIdsBody(
    req: Request,
    schema:
        | typeof AdminCookbookRecipesBodySchema
        | typeof AdminCookbookOrderBodySchema,
): Promise<{ recipe_ids: number[] }> {
    let body: unknown;
    try {
        body = await req.json();
    } catch {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowe dane żądania.",
        );
    }
    const result = schema.safeParse(body);
    if (!result.success) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            result.error.issues[0]?.message ?? "Nieprawidłowa lista przepisów.",
        );
    }
    return result.data;
}

export function parseAdminCookbookRecipesBody(
    req: Request,
): Promise<AddAdminCookbookRecipesCommand> {
    return parseRecipeIdsBody(req, AdminCookbookRecipesBodySchema);
}

export function parseAdminCookbookOrderBody(
    req: Request,
): Promise<ReorderAdminCookbookRecipesCommand> {
    return parseRecipeIdsBody(req, AdminCookbookOrderBodySchema);
}

export async function parseAdminCookbookCoverBody(
    req: Request,
): Promise<SetAdminCookbookCoverCommand> {
    let body: unknown;
    try {
        body = await req.json();
    } catch {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowe dane żądania.",
        );
    }
    const result = AdminCookbookCoverBodySchema.safeParse(body);
    if (!result.success) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            result.error.issues[0]?.message ??
                "Nieprawidłowy identyfikator przepisu.",
        );
    }
    return result.data;
}

export async function parseAdminCookbookTextsBody(
    req: Request,
): Promise<UpdateAdminCookbookTextsCommand> {
    let body: unknown;
    try {
        body = await req.json();
    } catch {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowe dane żądania.",
        );
    }
    const result = AdminCookbookTextsBodySchema.safeParse(body);
    if (!result.success) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            result.error.issues[0]?.message ?? "Nieprawidłowe teksty książki.",
        );
    }
    return result.data;
}

export function validateAdminCookbookSearch(
    params: URLSearchParams,
): string {
    const title = (params.get("title") ?? "").trim();
    if (title.length < 2) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Wpisz co najmniej 2 znaki.",
        );
    }
    return title;
}

export async function parseAndValidateAdminCookbookBody(
    req: Request,
): Promise<CreateAdminCookbookCommand> {
    let body: unknown;
    try {
        body = await req.json();
    } catch {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowe dane żądania.",
        );
    }

    const validationResult = AdminCookbookBodySchema.safeParse(body);
    if (!validationResult.success) {
        logger.warn("[admin] Invalid cookbook body", {
            issues: validationResult.error.issues,
        });
        throw new ApplicationError(
            "VALIDATION_ERROR",
            validationResult.error.issues[0]?.message ??
                "Nieprawidłowe dane książki kucharskiej.",
        );
    }

    return validationResult.data;
}

export async function parseAndValidateAdminCookbookFieldBody(
    req: Request,
): Promise<UpdateAdminCookbookFieldCommand> {
    let body: unknown;
    try {
        body = await req.json();
    } catch {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowe dane żądania.",
        );
    }

    const validationResult = AdminCookbookFieldBodySchema.safeParse(body);
    if (!validationResult.success) {
        logger.warn("[admin] Invalid cookbook update body", {
            issues: validationResult.error.issues,
        });
        throw new ApplicationError(
            "VALIDATION_ERROR",
            validationResult.error.issues[0]?.message ??
                "Nieprawidłowe dane książki kucharskiej.",
        );
    }

    return validationResult.data;
}

export async function parseAndValidateAdminCookbookColorBody(
    req: Request,
): Promise<UpdateAdminCookbookColorCommand> {
    let body: unknown;
    try {
        body = await req.json();
    } catch {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowe dane żądania.",
        );
    }

    const validationResult = AdminCookbookColorBodySchema.safeParse(body);
    if (!validationResult.success) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            validationResult.error.issues[0]?.message ??
                "Nieprawidłowy kolor.",
        );
    }

    return validationResult.data;
}

export function validateAdminUserRoleParams(userId: string): string {
    const validationResult = AdminUserRoleParamsSchema.safeParse(userId);
    if (!validationResult.success) {
        logger.warn("[admin] Invalid userId path param for role update", {
            userId,
            issues: validationResult.error.issues,
        });
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidlowy identyfikator uzytkownika.",
        );
    }

    return validationResult.data;
}

export function validateAdminUserAiCreditsParams(userId: string): string {
    const validationResult = AdminUserRoleParamsSchema.safeParse(userId);
    if (!validationResult.success) {
        logger.warn("[admin] Invalid userId path param for AI credits update", {
            userId,
            issues: validationResult.error.issues,
        });
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowy identyfikator użytkownika.",
        );
    }

    return validationResult.data;
}

export async function parseAndValidateAdminUserRoleBody(
    req: Request,
): Promise<UpdateAdminUserRoleCommand> {
    let body: unknown;
    try {
        body = await req.json();
    } catch {
        logger.warn("[admin] Invalid JSON body for role update");
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidlowe dane zadania.",
        );
    }

    const validationResult = AdminUserRoleBodySchema.safeParse(body);
    if (!validationResult.success) {
        logger.warn("[admin] Invalid role update body", {
            issues: validationResult.error.issues,
        });
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidlowa rola uzytkownika.",
        );
    }

    return validationResult.data;
}

export async function parseAndValidateAdminUserAiCreditsBody(
    req: Request,
): Promise<UpdateAdminUserAiCreditsCommand> {
    let body: unknown;
    try {
        body = await req.json();
    } catch {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowe dane żądania.",
        );
    }

    const validationResult = AdminUserAiCreditsBodySchema.safeParse(body);
    if (!validationResult.success) {
        logger.warn("[admin] Invalid AI credits update body", {
            issues: validationResult.error.issues,
        });
        throw new ApplicationError(
            "VALIDATION_ERROR",
            validationResult.error.issues[0]?.message ??
                "Nieprawidłowe dane kredytów AI.",
        );
    }

    return validationResult.data;
}

export const PositiveIntegerQueryStringSchema = z.string()
    .trim()
    .regex(/^\d+$/, "Expected a positive integer")
    .transform((value) => Number(value))
    .refine((value) => Number.isInteger(value) && value >= 1, {
        message: "Expected a positive integer",
    });

export const AdminUsersQuerySchema = z.object({
    page: PositiveIntegerQueryStringSchema.optional(),
    page_size: PositiveIntegerQueryStringSchema.optional().refine((value) => (
        value === undefined || value <= 100
    ), {
        message: "page_size cannot exceed 100",
    }),
    sort_by: z.enum(ADMIN_USERS_SORT_FIELDS).optional(),
    sort_dir: z.enum(["asc", "desc"]).optional(),
});

export function validateAdminUsersQuery(
    params: URLSearchParams,
): GetAdminUsersQueryDto {
    const rawQuery = {
        page: params.get("page") ?? undefined,
        page_size: params.get("page_size") ?? undefined,
        sort_by: params.get("sort_by") ?? undefined,
        sort_dir: params.get("sort_dir") ?? undefined,
    };

    const validationResult = AdminUsersQuerySchema.safeParse(rawQuery);
    if (!validationResult.success) {
        logger.warn("[admin] Invalid admin users query params", {
            issues: validationResult.error.issues,
            rawQuery,
        });
        throw new ApplicationError(
            "VALIDATION_ERROR",
            DEFAULT_BAD_ADMIN_USERS_QUERY_MESSAGE,
        );
    }

    return Object.fromEntries(
        Object.entries(validationResult.data).filter(([, value]) =>
            value !== undefined
        ),
    ) as GetAdminUsersQueryDto;
}
