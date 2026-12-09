import {
    assertEquals,
    assertStringIncludes,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
    searchWebRecipeDraft,
    selectRecipeImageUrl,
} from "./ai-web-recipe-search.ts";
import {
    AiAdminWebRecipeSearchRequestSchema,
    MAX_URL_CONTENT_BYTES,
} from "./ai.types.ts";

Deno.test("web search instruction trims and requires a letter", () => {
    const parsed = AiAdminWebRecipeSearchRequestSchema.safeParse({
        instruction: "  szakszuka  ",
        output_format: "pycha_recipe_draft_v1",
    });
    assertEquals(parsed.success, true);
    if (parsed.success) assertEquals(parsed.data.instruction, "szakszuka");
});

Deno.test("web search instruction rejects blank, short and too long values", () => {
    for (const instruction of ["", "  ", "12", "a".repeat(501)]) {
        const parsed = AiAdminWebRecipeSearchRequestSchema.safeParse({
            instruction,
            output_format: "pycha_recipe_draft_v1",
        });
        assertEquals(parsed.success, false);
    }
});

Deno.test("image selection prefers recipe JSON-LD and ignores decorative images", () => {
    const html = `
        <script type="application/ld+json">
            {"@type":"Recipe","image":["/dish.webp"],"name":"Szakszuka"}
        </script>
        <meta property="og:image" content="/logo.png">
        <img src="/author-portrait.jpg" alt="autor">
    `;
    assertEquals(
        selectRecipeImageUrl(html, "https://example.test/recipe"),
        "https://example.test/dish.webp",
    );
});

Deno.test("image selection returns null when only logo is available", () => {
    assertEquals(
        selectRecipeImageUrl(
            '<meta property="og:image" content="/site-logo.png">',
            "https://example.test/recipe",
        ),
        null,
    );
});

Deno.test("web search skips PDFs, oversized HTML and recipes that do not match the criteria", async () => {
    const searchApi = "https://api.openai.com/v1/responses";
    const draftApi = "https://api.openai.com/v1/chat/completions";
    const instruction = "oryginalny przepis węgierski na leczo";
    const oversizedSource = "https://203.0.113.1/large-recipe";
    const mismatchSource = "https://203.0.113.1/pear-recipe";
    const matchSource = "https://203.0.113.1/lecso?edition=archive.pdf";
    const mismatchSourceText = "Warzywne leczo z gruszką do słoików.";
    const matchSourceText = "Duś paprykę z pomidorami.";
    const draft = {
        name: "Węgierskie leczo",
        ingredients_raw: "Papryka\nPomidory",
        steps_raw: matchSourceText,
        servings: 2,
        prep_time_minutes: 10,
        total_time_minutes: 30,
        diet_type: "VEGETARIAN",
        cuisine: null,
        difficulty: "EASY",
        is_termorobot: false,
        is_grill: false,
    };
    const meta = { confidence: 0.9, warnings: ["Czas duszenia przybliżony."] };
    const requests: string[] = [];
    const originalFetch = globalThis.fetch;
    const originalApiKey = Deno.env.get("OPENAI_API_KEY");

    Deno.env.set("OPENAI_API_KEY", "test");
    globalThis.fetch = (input, init) => {
        const url = String(input);
        requests.push(url);
        switch (url) {
            case searchApi: {
                const request = JSON.parse(String(init?.body));
                assertEquals(request.tools, [{ type: "web_search" }]);
                assertEquals(request.tool_choice, undefined);
                assertEquals(request.instructions, undefined);
                assertEquals(JSON.parse(request.input.split("\n").at(-1)), {
                    search_criteria: instruction,
                });
                assertStringIncludes(
                    request.input,
                    "najpierw przetłumacz nazwę dania i słowo „przepis” na język kraju pochodzenia i wyszukaj tę frazę",
                );
                assertEquals(request.text.format.type, "json_schema");
                assertEquals(request.text.format.strict, true);
                assertEquals(request.text.format.schema, {
                    type: "object",
                    properties: {
                        urls: { type: "array", items: { type: "string" } },
                    },
                    required: ["urls"],
                    additionalProperties: false,
                });
                return Promise.resolve(Response.json({
                    output: [
                        { type: "web_search_call", status: "completed" },
                        {
                            type: "message",
                            role: "assistant",
                            status: "completed",
                            content: [{
                                type: "output_text",
                                annotations: [],
                                text: JSON.stringify({
                                    urls: [
                                        "https://203.0.113.1/archiwum.pdf",
                                        "https://203.0.113.1/archiwum.PdF?download=1#recipe",
                                        oversizedSource,
                                        mismatchSource,
                                        matchSource,
                                    ],
                                }),
                            }],
                        },
                    ],
                }));
            }
            case oversizedSource:
                return Promise.resolve(
                    new Response("x".repeat(MAX_URL_CONTENT_BYTES + 1)),
                );
            case mismatchSource:
                return Promise.resolve(
                    new Response(`<article>${mismatchSourceText}</article>`),
                );
            case matchSource:
                return Promise.resolve(
                    new Response(`<article>${matchSourceText}</article>`),
                );
            case draftApi: {
                const request = JSON.parse(String(init?.body));
                const isMismatch = requests.at(-2) === mismatchSource;
                const [sourceUrl, sourceText] = isMismatch
                    ? [mismatchSource, mismatchSourceText]
                    : [matchSource, matchSourceText];
                assertStringIncludes(
                    request.messages[0].content,
                    `"is_valid_recipe":false`,
                );
                assertEquals(JSON.parse(request.messages[1].content), {
                    search_criteria: instruction,
                    source_text: `Źródło przepisu: ${sourceUrl}\n\n${sourceText}`,
                });
                const extraction = isMismatch
                    ? {
                        is_valid_recipe: false,
                        reasons: ["Główny przepis to wariant z gruszką do słoików."],
                    }
                    : { is_valid_recipe: true, draft, meta };
                return Promise.resolve(Response.json({
                    choices: [{
                        message: { content: JSON.stringify(extraction) },
                    }],
                }));
            }
            default:
                throw new Error(`Unexpected fetch: ${url}`);
        }
    };

    try {
        const result = await searchWebRecipeDraft(
            "5fb3646f-8980-4afb-aeb1-8a4e5fa58212",
            instruction,
        );
        assertEquals(result.draft.name, draft.name);
        assertEquals(result.draft.ingredients_raw, draft.ingredients_raw);
        assertEquals(result.draft.steps_raw, draft.steps_raw);
        assertEquals(result.meta, { ...meta, source_url: matchSource });
        assertEquals(result.source_image, null);
        assertEquals(requests, [
            searchApi,
            oversizedSource,
            mismatchSource,
            draftApi,
            matchSource,
            draftApi,
        ]);
    } finally {
        globalThis.fetch = originalFetch;
        if (originalApiKey === undefined) {
            Deno.env.delete("OPENAI_API_KEY");
        } else {
            Deno.env.set("OPENAI_API_KEY", originalApiKey);
        }
    }
});
