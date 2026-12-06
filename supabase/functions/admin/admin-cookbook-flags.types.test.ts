import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { ApplicationError } from "../_shared/errors.ts";
import {
    AdminCookbookFlagBodySchema,
    parseAdminCookbookFlagBody,
    validateAdminCookbookFlagBody,
} from "./admin-cookbook-flags.types.ts";

Deno.test("validates the supported cookbook flag command", () => {
    assertEquals(
        validateAdminCookbookFlagBody({
            flag: "is_published",
            value: true,
        }),
        { flag: "is_published", value: true },
    );
    assertEquals(
        AdminCookbookFlagBodySchema.safeParse({
            flag: "is_promoted",
            value: false,
        }).success,
        true,
    );
});

Deno.test("rejects invalid ids at the shared path validator and invalid flag bodies", () => {
    for (const body of [
        { flag: "title", value: true },
        { flag: "is_published", value: "true" },
        { flag: "is_published", value: true, extra: false },
        { flag: "is_published" },
        {},
    ]) {
        let thrown: unknown;
        try {
            validateAdminCookbookFlagBody(body);
        } catch (error) {
            thrown = error;
        }
        assertEquals(thrown instanceof ApplicationError, true);
        assertEquals((thrown as ApplicationError).code, "VALIDATION_ERROR");
    }
});

Deno.test("returns validation error for empty or malformed JSON", async () => {
    await assertRejects(
        () =>
            parseAdminCookbookFlagBody(
                new Request("http://localhost", {
                    method: "PATCH",
                    body: "{",
                }),
            ),
        ApplicationError,
        "Nieprawidłowe dane żądania.",
    );
    await assertRejects(
        () =>
            parseAdminCookbookFlagBody(
                new Request("http://localhost", {
                    method: "PATCH",
                    body: "",
                }),
            ),
        ApplicationError,
        "Nieprawidłowe dane żądania.",
    );
});
