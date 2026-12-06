import { z } from "npm:zod@3.22.4";
import { ApplicationError } from "../_shared/errors.ts";

export const AdminCookbookFlagSchema = z.enum([
    "is_published",
    "is_promoted",
]);

export const AdminCookbookFlagBodySchema = z.object({
    flag: AdminCookbookFlagSchema,
    value: z.boolean(),
}).strict();

export type UpdateAdminCookbookFlagCommand = z.infer<
    typeof AdminCookbookFlagBodySchema
>;

export interface UpdateAdminCookbookFlagResponseDto {
    data: {
        id: number;
        flag: UpdateAdminCookbookFlagCommand["flag"];
        value: boolean;
    };
}

export function validateAdminCookbookFlagBody(
    body: unknown,
): UpdateAdminCookbookFlagCommand {
    const result = AdminCookbookFlagBodySchema.safeParse(body);
    if (!result.success) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowe dane żądania.",
        );
    }
    return result.data;
}

export async function parseAdminCookbookFlagBody(
    req: Request,
): Promise<UpdateAdminCookbookFlagCommand> {
    let body: unknown;
    try {
        body = await req.json();
    } catch {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowe dane żądania.",
        );
    }
    return validateAdminCookbookFlagBody(body);
}
