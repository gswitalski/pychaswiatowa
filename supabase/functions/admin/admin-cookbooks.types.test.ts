import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { ApplicationError } from "../_shared/errors.ts";
import {
    AdminCookbookBodySchema,
    AdminCookbookOrderBodySchema,
    AdminCookbookRecipesBodySchema,
    validateAdminCookbookId,
    validateAdminCookbookSearch,
    validateAdminRecipeId,
    parseAdminCookbookRecipesBody,
    parseAdminCookbookOrderBody,
    parseAndValidateAdminCookbookBody,
    AdminCookbookUpdateBodySchema,
    AdminCookbookColorBodySchema,
    parseAndValidateAdminCookbookColorBody,
    parseAndValidateAdminCookbookUpdateBody,
} from "./admin.types.ts";
import type { AdminCookbookRecipeDto } from "./admin.types.ts";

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
            subtitle: "",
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

Deno.test("PS-134 update schema requires all fields and trims text", async () => {
    const result = AdminCookbookUpdateBodySchema.safeParse({
        title: "  Zupa  pomidorowa  ",
        description: "  Opis  ",
        subtitle: "  Na jesień  ",
        is_published: true,
        is_promoted: false,
    });
    assertEquals(result.success, true);
    if (result.success) {
        assertEquals(result.data, {
            title: "Zupa  pomidorowa",
            description: "Opis",
            subtitle: "Na jesień",
            is_published: true,
            is_promoted: false,
        });
    }

    await assertRejects(
        () =>
            parseAndValidateAdminCookbookUpdateBody(new Request(
                "http://localhost",
                {
                    method: "PATCH",
                    body: JSON.stringify({
                        title: "Zupa",
                        description: "",
                        is_published: true,
                    }),
                },
            )),
        ApplicationError,
    );
});

Deno.test("PS-131 validates cookbook and recipe path identifiers", () => {
    assertEquals(validateAdminCookbookId("12"), 12);
    assertEquals(validateAdminRecipeId("7"), 7);
    for (const value of ["", "0", "-1", "1.5", "abc", "9007199254740992"]) {
        let thrown = false;
        try {
            validateAdminCookbookId(value);
        } catch (error) {
            thrown = error instanceof ApplicationError &&
                error.code === "VALIDATION_ERROR" &&
                error.message === "Nieprawidłowy identyfikator książki.";
        }
        assertEquals(thrown, true);
    }
});

Deno.test("PS-137 normalizes subtitle and title color", async () => {
    const body = await parseAndValidateAdminCookbookColorBody(
        new Request("http://localhost", {
            method: "PATCH",
            body: JSON.stringify({ title_color: "#aAbBcC" }),
        }),
    );
    assertEquals(body.title_color, "#AABBCC");
    assertEquals(
        AdminCookbookColorBodySchema.safeParse({ title_color: "#12345" })
            .success,
        false,
    );
    const subtitle = AdminCookbookBodySchema.safeParse({
        title: "Zupa",
        subtitle: "   ",
    });
    assertEquals(subtitle.success, true);
    if (subtitle.success) {
        assertEquals(subtitle.data.subtitle, "");
    }
    assertEquals(
        AdminCookbookUpdateBodySchema.safeParse({
            title: "Zupa",
            description: "",
            subtitle: "a".repeat(151),
            is_published: false,
            is_promoted: false,
        }).success,
        false,
    );
});

Deno.test("PS-131 validates search query and cookbook recipe bodies", async () => {
    assertEquals(
        validateAdminCookbookSearch(new URLSearchParams("title=  Żur  ")),
        "Żur",
    );
    for (const params of [new URLSearchParams(), new URLSearchParams("title=x")]) {
        let thrown = false;
        try {
            validateAdminCookbookSearch(params);
        } catch (error) {
            thrown = error instanceof ApplicationError &&
                error.code === "VALIDATION_ERROR" &&
                error.message === "Wpisz co najmniej 2 znaki.";
        }
        assertEquals(thrown, true);
    }

    assertEquals(
        AdminCookbookRecipesBodySchema.safeParse({ recipe_ids: [1, 2] }).success,
        true,
    );
    assertEquals(
        AdminCookbookRecipesBodySchema.safeParse({ recipe_ids: [1, 1] }).success,
        false,
    );
    assertEquals(
        AdminCookbookOrderBodySchema.safeParse({ recipe_ids: [1, 1] }).success,
        false,
    );
    assertEquals(
        (await parseAdminCookbookRecipesBody(new Request("http://localhost", {
            method: "POST",
            body: JSON.stringify({ recipe_ids: [3, 4] }),
        }))).recipe_ids,
        [3, 4],
    );
    await assertRejects(
        () => parseAdminCookbookOrderBody(new Request("http://localhost", {
            method: "PUT",
            body: JSON.stringify({ recipe_ids: [3, 3] }),
        })),
        ApplicationError,
        "Identyfikatory przepisów muszą być unikalne.",
    );
});

Deno.test("PS-133 cookbook recipe DTO requires nullable image_path", () => {
    const recipe: AdminCookbookRecipeDto = {
        recipe_id: 7,
        title: "Żurek",
        variant_name: "Wegański",
        author_username: null,
        image_path: null,
        is_public: true,
        is_deleted: false,
        position: 0,
    };

    assertEquals(recipe.image_path, null);
});
