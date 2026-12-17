// deno-lint-ignore no-import-prefix
import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { ApplicationError } from "../_shared/errors.ts";
import {
    buildAdminCookbookTextPrompt,
    generateAdminCookbookText,
    updateAdminCookbookTexts,
} from "./admin-cookbook-text.service.ts";
import { parseAdminCookbookTextsBody } from "./admin.types.ts";

const details = {
    cookbook: {
        id: 1,
        title: "Smaki lata",
        subtitle: "Stary podtytuł",
        description: "Stary opis",
        title_color: "#FFFFFF",
        is_published: false,
        is_promoted: false,
        created_at: "2026-01-01",
        cover_image_path: null,
        cover_recipe_id: null,
        cover_image_origin: null,
        cover_image_origin_locked: false,
    },
    recipes: [
        {
            recipe_id: 1,
            title: "Pierogi",
            variant_name: null,
            author_username: null,
            image_path: null,
            is_public: true,
            is_deleted: false,
            position: 0,
        },
        {
            recipe_id: 2,
            title: "Ukryty przepis",
            variant_name: null,
            author_username: null,
            image_path: null,
            is_public: false,
            is_deleted: false,
            position: 1,
        },
    ],
};

Deno.test("prompt przekazuje tylko kwalifikowane nazwy i tytuł", () => {
    const result = buildAdminCookbookTextPrompt(details);
    assertEquals(result.qualifiedNames, ["Pierogi"]);
    assertEquals(result.prompt.includes("Stary opis"), false);
    assertEquals(result.prompt.includes("Ukryty przepis"), false);
    assertEquals(result.prompt.includes("Smaki lata"), true);
});

Deno.test("prompt zakazuje wymieniania nazw konkretnych przepisów", () => {
    const result = buildAdminCookbookTextPrompt(details);
    assertEquals(
        result.prompt.includes("NIE wymieniaj, NIE cytuj i NIE parafrazuj"),
        true,
    );
    assertEquals(result.prompt.includes("nazw konkretnych przepisów"), true);
    assertEquals(result.prompt.includes("<dane>"), true);
});

Deno.test("prompt zachowuje kolejność i deduplikuje kwalifikowane nazwy", () => {
    const result = buildAdminCookbookTextPrompt({
        ...details,
        recipes: [
            ...details.recipes,
            { ...details.recipes[0], recipe_id: 3, position: 2 },
        ],
    });
    assertEquals(result.qualifiedNames, ["Pierogi"]);
});

Deno.test("zbyt długa nazwa nie jest mylona z pustym spisem", () => {
    const longName = "😀".repeat(10_001);
    try {
        buildAdminCookbookTextPrompt({
            ...details,
            recipes: [{ ...details.recipes[0], title: longName }],
        });
        throw new Error("Expected limit error");
    } catch (error) {
        assertEquals(
            error instanceof ApplicationError &&
                error.code === "UNPROCESSABLE_ENTITY",
            true,
        );
        assertEquals(
            (error as ApplicationError).message.includes("przekraczają"),
            true,
        );
    }
});

Deno.test("brak kwalifikowanych przepisów nie wywołuje AI", async () => {
    let called = false;
    await assertRejects(
        () =>
            generateAdminCookbookText({
                cookbookId: 1,
                client: {
                    from: () => {
                        throw new Error("nie powinien czytać tabel");
                    },
                    rpc: () => Promise.resolve({
                        data: { ...details, recipes: [] },
                        error: null,
                    }),
                },
                generate: async () => {
                    called = true;
                    return await Promise.resolve({});
                },
            }),
        ApplicationError,
    );
    assertEquals(called, false);
});

Deno.test("generuje poprawną parę i odrzuca niepoprawne payloady AI", async () => {
    const valid = await generateAdminCookbookText({
        cookbookId: 1,
        client: {
            from: () => {
                throw new Error("nie powinien czytać osobno");
            },
            rpc: () => Promise.resolve({ data: details, error: null }),
        },
        generate: () => Promise.resolve({
            subtitle: "  Letnie smaki  ",
            description: "  Opis pełen świeżych składników.  ",
        }),
    });
    assertEquals(valid.data.subtitle, "Letnie smaki");

    for (const payload of [
        {},
        { subtitle: "", description: "Opis" },
        { subtitle: "Tytuł" },
        { subtitle: "x".repeat(151), description: "Opis" },
        { subtitle: "Tytuł", description: "x".repeat(501) },
    ]) {
        await assertRejects(
            () =>
                generateAdminCookbookText({
                    cookbookId: 1,
                    client: {
                        from: () => {
                            throw new Error("nie powinien czytać osobno");
                        },
                        rpc: () => Promise.resolve({ data: details, error: null }),
                    },
                    generate: () => Promise.resolve(payload),
                }),
            ApplicationError,
        );
    }
});

Deno.test("błąd dostawcy nie zwraca szczegółów wewnętrznych", async () => {
    await assertRejects(
        () =>
            generateAdminCookbookText({
                cookbookId: 1,
                client: {
                    from: () => {
                        throw new Error("nie powinien czytać osobno");
                    },
                    rpc: () => Promise.resolve({ data: details, error: null }),
                },
                generate: () => {
                    throw new Error("sekretny body dostawcy");
                },
            }),
        ApplicationError,
        "Nie udało się wygenerować podtytułu i opisu.",
    );
});

Deno.test("walidacja zapisu odrzuca brakujące i zbyt długie wartości", async () => {
    for (const body of [
        {},
        { subtitle: "x", description: "Opis", expected_subtitle: "a" },
        {
            subtitle: "x".repeat(151),
            description: "Opis",
            expected_subtitle: "a",
            expected_description: "b",
        },
        {
            subtitle: "x",
            description: "x".repeat(501),
            expected_subtitle: "a",
            expected_description: "b",
        },
    ]) {
        await assertRejects(
            () =>
                parseAdminCookbookTextsBody(
                    new Request("http://localhost", {
                        method: "POST",
                        body: JSON.stringify(body),
                    }),
                ),
            ApplicationError,
        );
    }
});

Deno.test("zapis zwraca szczegóły z RPC i mapuje konflikt", async () => {
    const rpcArgs: Record<string, unknown>[] = [];
    const response = await updateAdminCookbookTexts({
        cookbookId: 1,
        command: {
            subtitle: "Nowy",
            description: "Opis",
            expected_subtitle: "Stary podtytuł",
            expected_description: "Stary opis",
        },
        client: {
            from: () => {
                throw new Error("nie powinien czytać osobno");
            },
            rpc: (_name, args) => {
                rpcArgs.push(args);
                return Promise.resolve({ data: details, error: null });
            },
        },
    });
    assertEquals(response.data.cookbook.title, "Smaki lata");
    assertEquals(rpcArgs[0], {
        p_cookbook_id: 1,
        p_subtitle: "Nowy",
        p_description: "Opis",
        p_expected_subtitle: "Stary podtytuł",
        p_expected_description: "Stary opis",
    });

    let thrown: unknown;
    try {
        await updateAdminCookbookTexts({
                cookbookId: 1,
                command: {
                    subtitle: "Nowy",
                    description: "Opis",
                    expected_subtitle: "Stary podtytuł",
                    expected_description: "Stary opis",
                },
                client: {
                    from: () => {
                        throw new Error("nie powinien czytać osobno");
                    },
                    rpc: () => Promise.resolve({
                        data: null,
                        error: { message: "CONFLICT: changed" },
                    }),
                },
            });
    } catch (error) {
        thrown = error;
    }
    if (!(thrown instanceof ApplicationError)) {
        throw new Error("Expected ApplicationError");
    }
    assertEquals(thrown.code, "CONFLICT");
});
