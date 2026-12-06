import { assertEquals } from "jsr:@std/assert@1";
import { ApplicationError } from "../_shared/errors.ts";
import {
    AdminCookbookBodySchema,
    parseAndValidateAdminCookbookBody,
} from "./admin.types.ts";

Deno.test("cookbook schema trims text and applies flag defaults", () => {
    const result = AdminCookbookBodySchema.safeParse({
        title: "  Żurek  ",
        description: "  Opis  ",
    });

    assertEquals(result.success, true);
    if (result.success) {
        assertEquals(result.data, {
            title: "Żurek",
            description: "Opis",
            is_published: false,
            is_promoted: false,
        });
    }
});

Deno.test("cookbook schema validates exact boundaries and internal spaces", () => {
    assertEquals(
        AdminCookbookBodySchema.safeParse({
            title: "a".repeat(100),
            description: " ".repeat(500),
            is_published: true,
            is_promoted: true,
        }).success,
        true,
    );
    assertEquals(
        AdminCookbookBodySchema.safeParse({ title: "  " }).success,
        false,
    );
    assertEquals(
        AdminCookbookBodySchema.safeParse({ title: "a".repeat(101) }).success,
        false,
    );
    assertEquals(
        AdminCookbookBodySchema.safeParse({
            title: "Zupa  pomidorowa",
        }).success,
        true,
    );
});

Deno.test("cookbook body parser returns 400 validation errors", async () => {
    let thrown: unknown = null;
    try {
        await parseAndValidateAdminCookbookBody(
            new Request("http://localhost/admin/cookbooks", {
                method: "POST",
                body: JSON.stringify({ title: " " }),
            }),
        );
    } catch (error) {
        thrown = error;
    }

    assertEquals(thrown instanceof ApplicationError, true);
    if (thrown instanceof ApplicationError) {
        assertEquals(thrown.code, "VALIDATION_ERROR");
        assertEquals(thrown.message, "Podaj tytuł.");
    }
});
