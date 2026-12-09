import {
    assertEquals,
    assertRejects,
    assertStringIncludes,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { ApplicationError } from "../_shared/errors.ts";
import { fetchUrlContent, resolveOpenAiModel } from "./ai.service.ts";
import {
    searchWebRecipeDraft,
    selectRecipeImageUrl,
} from "./ai-web-recipe-search.ts";
import { AiAdminWebRecipeSearchRequestSchema } from "./ai.types.ts";

type FetchStub = (
    input: string | URL | Request,
    init?: RequestInit,
) => Promise<Response>;

function withSourceFilter(
    handler: FetchStub,
    filter: Response | null = null,
): typeof fetch {
    return ((input, init) => {
        const body = typeof init?.body === "string" ? JSON.parse(init.body) : null;
        if (body?.text?.format?.name !== "recipe_source_filter") {
            return handler(input, init);
        }
        return Promise.resolve(filter ?? Response.json({
            output: [{
                content: [{
                    text: JSON.stringify({
                        source_country: null,
                        source_language: null,
                    }),
                }],
            }],
        }));
    }) as typeof fetch;
}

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

Deno.test("web search accepts 2 MB HTML and skips oversized or unsuitable sources", async () => {
    const searchApi = "https://api.openai.com/v1/responses";
    const draftApi = "https://api.openai.com/v1/chat/completions";
    const instruction = "oryginalny przepis węgierski na leczo";
    const oversizedSource = "https://203.0.113.1/large-recipe";
    const mismatchSource = "https://203.0.113.1/pear-recipe";
    const matchSource = "https://203.0.113.1/lecso?edition=archive.pdf";
    const mismatchSourceText = "Warzywne leczo z gruszką do słoików.";
    const matchSourceText = "Duś paprykę z pomidorami.";
    const matchArticle = `<article>${matchSourceText}</article>`;
    const paddingLength = 2_000_000 -
        new TextEncoder().encode(`<!---->${matchArticle}`).length;
    const matchSourceHtml = `<!--${
        "x".repeat(paddingLength)
    }-->${matchArticle}`;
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
    globalThis.fetch = withSourceFilter((input, init) => {
        const url = String(input);
        requests.push(url);
        switch (url) {
            case searchApi: {
                const request = JSON.parse(String(init?.body));
                assertEquals(request.tools, [{ type: "web_search" }]);
                assertEquals(request.tool_choice, "required");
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
                        dish_names: {
                            type: "array",
                            items: { type: "string" },
                            maxItems: 3,
                        },
                    },
                    required: ["urls", "dish_names"],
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
                                    dish_names: ["Lecsó"],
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
                    new Response("x".repeat(2_000_001)),
                );
            case mismatchSource:
                return Promise.resolve(
                    new Response(`<article>${mismatchSourceText}</article>`),
                );
            case matchSource:
                return Promise.resolve(
                    new Response(matchSourceHtml, {
                        headers: { "Content-Length": "2000000" },
                    }),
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
                    source_text:
                        `Źródło przepisu: ${sourceUrl}\n\n${sourceText}`,
                });
                const extraction = isMismatch
                    ? {
                        is_valid_recipe: false,
                        reasons: [
                            "Główny przepis to wariant z gruszką do słoików.",
                        ],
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
    });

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

Deno.test("web search retries with discovered dish queries and skips checked URLs", async () => {
    const searchApi = "https://api.openai.com/v1/responses";
    const draftApi = "https://api.openai.com/v1/chat/completions";
    const instruction = "jakiś nietypowa potrawa na wigilię bożego narodzenia";
    const roundupUrl = "https://203.0.113.1/zestawienie-wigilijne";
    const recipeUrl = "https://203.0.113.2/kulebiak";
    const draft = {
        name: "Kulebiak z kaszą i grzybami",
        ingredients_raw: "Kasza gryczana\nSuszone grzyby\nCiasto drożdżowe",
        steps_raw: "Zawiń farsz z kaszy i grzybów w ciasto i upiecz.",
        servings: 4,
        prep_time_minutes: 30,
        total_time_minutes: 60,
        diet_type: "VEGETARIAN",
        cuisine: null,
        difficulty: "MEDIUM",
        is_termorobot: false,
        is_grill: false,
    };
    const rawDishNames = [
        "  Kulebiak  z kaszą i grzybami ",
        "kulebiak z kaszą i grzybami",
        "123",
        "a".repeat(101),
        "Śledzie z boczniaków",
        "Tatar śledziowy",
        "Makówki",
    ];
    const expectedQueries = [
        "Kulebiak z kaszą i grzybami przepis",
        "Śledzie z boczniaków przepis",
        "Tatar śledziowy przepis",
    ];
    const scenarios = [
        { urls: [roundupUrl], dishNames: rawDishNames },
        { urls: [], dishNames: rawDishNames },
        { urls: [roundupUrl], dishNames: [] },
        { urls: [], dishNames: [] },
    ];
    const originalFetch = globalThis.fetch;
    const originalApiKey = Deno.env.get("OPENAI_API_KEY");

    Deno.env.set("OPENAI_API_KEY", "test");
    try {
        for (const { urls, dishNames } of scenarios) {
            const requests: string[] = [];
            globalThis.fetch = withSourceFilter((input, init) => {
                const url = String(input);
                requests.push(url);
                switch (url) {
                    case searchApi: {
                        const request = JSON.parse(String(init?.body));
                        const isRetry = requests.length > 1;
                        const isTargeted = isRetry && dishNames.length > 0;
                        assertEquals(
                            request.text.format.schema.required,
                            isRetry ? ["urls"] : ["urls", "dish_names"],
                        );
                        assertEquals(
                            JSON.parse(request.input.split("\n").at(-1)),
                            {
                                search_criteria: instruction,
                                ...(isRetry ? { checked_urls: urls } : {}),
                                ...(isTargeted
                                    ? { search_queries: expectedQueries }
                                    : {}),
                            },
                        );
                        assertStringIncludes(
                            request.input,
                            isTargeted
                                ? "Zacznij od wyszukania osobno każdej frazy z search_queries"
                                : "najpierw odkryj konkretne nazwy pasujących potraw",
                        );
                        if (isTargeted) {
                            assertStringIncludes(
                                request.input,
                                "użyj search_criteria tylko do filtrowania trafności wyników",
                            );
                        }
                        if (isRetry) {
                            assertStringIncludes(
                                request.input,
                                "Znajdź samodzielny przepis konkretnej potrawy",
                            );
                        }
                        const output = isRetry
                            ? {
                                urls: [
                                    ...urls.map((url) => `${url}#przepisy`),
                                    recipeUrl,
                                ],
                            }
                            : { urls, dish_names: dishNames };
                        return Promise.resolve(Response.json({
                            output: [
                                {
                                    type: "web_search_call",
                                    status: "completed",
                                },
                                { content: [{ text: JSON.stringify(output) }] },
                            ],
                        }));
                    }
                    case roundupUrl:
                        return Promise.resolve(
                            new Response(
                                "<article>Kapusta: kapusta, grzyby. Duś 30 minut.</article>" +
                                    "<article>Makówki: mak, bułka. Zalej gorącym mlekiem.</article>",
                            ),
                        );
                    case recipeUrl:
                        return Promise.resolve(
                            new Response(
                                `<article>${draft.name}. ${draft.ingredients_raw}. ${draft.steps_raw}</article>`,
                            ),
                        );
                    case draftApi: {
                        const request = JSON.parse(String(init?.body));
                        const criteria = JSON.parse(
                            request.messages[1].content,
                        );
                        assertEquals(criteria.search_criteria, instruction);
                        const extraction = requests.at(-2) === roundupUrl
                            ? {
                                is_valid_recipe: false,
                                reasons: [
                                    "Źródło zawiera więcej niż jeden przepis.",
                                ],
                            }
                            : {
                                is_valid_recipe: true,
                                draft,
                                meta: { confidence: 0.9, warnings: [] },
                            };
                        return Promise.resolve(Response.json({
                            choices: [{
                                message: {
                                    content: JSON.stringify(extraction),
                                },
                            }],
                        }));
                    }
                    default:
                        throw new Error(`Unexpected fetch: ${url}`);
                }
            });

            const call = () =>
                searchWebRecipeDraft(
                    "5fb3646f-8980-4afb-aeb1-8a4e5fa58212",
                    instruction,
                );
            if (urls.length === 0 && dishNames.length === 0) {
                const error = await assertRejects(call, ApplicationError);
                assertEquals(error.code, "UNPROCESSABLE_ENTITY");
                assertEquals(requests, [searchApi]);
                continue;
            }

            const result = await call();
            assertEquals(result.draft.name, draft.name);
            assertEquals(result.meta.source_url, recipeUrl);
            assertEquals(requests, [
                searchApi,
                ...(urls.length > 0 ? [roundupUrl, draftApi] : []),
                searchApi,
                recipeUrl,
                draftApi,
            ]);
        }
    } finally {
        globalThis.fetch = originalFetch;
        if (originalApiKey === undefined) {
            Deno.env.delete("OPENAI_API_KEY");
        } else {
            Deno.env.set("OPENAI_API_KEY", originalApiKey);
        }
    }
});

Deno.test("web search prompts require dish names matching all criteria and work without source filter after its failure", async () => {
    const instruction = "przekąska na sylwestra z duńskiego portalu";
    const prompts: string[] = [];
    const originalFetch = globalThis.fetch;
    const originalApiKey = Deno.env.get("OPENAI_API_KEY");

    Deno.env.set("OPENAI_API_KEY", "test");
    globalThis.fetch = withSourceFilter((input, init) => {
        assertEquals(String(input), "https://api.openai.com/v1/responses");
        const request = JSON.parse(String(init?.body));
        assertEquals(request.tools, [{ type: "web_search" }]);
        prompts.push(request.input);
        const output = prompts.length === 1
            ? { urls: [], dish_names: ["Frikadeller"] }
            : { urls: [] };
        return Promise.resolve(Response.json({
            output: [
                { type: "web_search_call", status: "completed" },
                { content: [{ text: JSON.stringify(output) }] },
            ],
        }));
    }, new Response("error", { status: 500 }));
    try {
        const error = await assertRejects(
            () =>
                searchWebRecipeDraft(
                    "5fb3646f-8980-4afb-aeb1-8a4e5fa58212",
                    instruction,
                ),
            ApplicationError,
        );
        assertEquals(error.code, "UNPROCESSABLE_ENTITY");
        assertEquals(prompts.length, 2);
        const [first, retry] = prompts;
        assertStringIncludes(
            first,
            "Każda nazwa musi spełniać WSZYSTKIE kryteria z search_criteria",
        );
        assertStringIncludes(
            first,
            "frazą łączącą okazję i typ dania",
        );
        assertStringIncludes(
            first,
            "Każda odkryta potrawa musi pasować do typu dania i okazji",
        );
        assertStringIncludes(
            retry,
            "wyszukuj każdą frazę wyłącznie w tym języku",
        );
        for (const prompt of prompts) {
            assertStringIncludes(
                prompt,
                "kraj lub język portalu źródła to twardy filtr urls",
            );
        }
    } finally {
        globalThis.fetch = originalFetch;
        if (originalApiKey === undefined) {
            Deno.env.delete("OPENAI_API_KEY");
        } else {
            Deno.env.set("OPENAI_API_KEY", originalApiKey);
        }
    }
});

Deno.test("web search limits Danish portal requests to DK location and skips sources with other html lang", async () => {
    const searchApi = "https://api.openai.com/v1/responses";
    const draftApi = "https://api.openai.com/v1/chat/completions";
    const polishSource = "https://203.0.113.1/przekaska";
    const danishSource = "https://203.0.113.2/nytaarssnack";
    const draft = {
        name: "Nytårssnack",
        ingredients_raw: "Rugbrød\nRejer",
        steps_raw: "Anret rejer på rugbrød.",
        servings: 4,
        prep_time_minutes: 10,
        total_time_minutes: 10,
        diet_type: null,
        cuisine: null,
        difficulty: "EASY",
        is_termorobot: false,
        is_grill: false,
    };
    const requests: string[] = [];
    const originalFetch = globalThis.fetch;
    const originalApiKey = Deno.env.get("OPENAI_API_KEY");

    Deno.env.set("OPENAI_API_KEY", "test");
    globalThis.fetch = withSourceFilter((input, init) => {
        const url = String(input);
        requests.push(url);
        switch (url) {
            case searchApi: {
                const request = JSON.parse(String(init?.body));
                assertEquals(request.tools, [{
                    type: "web_search",
                    user_location: { type: "approximate", country: "DK" },
                }]);
                return Promise.resolve(Response.json({
                    output: [{
                        content: [{
                            text: JSON.stringify({
                                urls: [polishSource, danishSource],
                                dish_names: [],
                            }),
                        }],
                    }],
                }));
            }
            case polishSource:
                return Promise.resolve(new Response(
                    `<html lang="pl"><article>Przekąska sylwestrowa.</article></html>`,
                ));
            case danishSource:
                return Promise.resolve(new Response(
                    `<html lang="da-DK"><article>${draft.name}. ${draft.steps_raw}</article></html>`,
                ));
            case draftApi:
                return Promise.resolve(Response.json({
                    choices: [{
                        message: {
                            content: JSON.stringify({
                                is_valid_recipe: true,
                                draft,
                                meta: { confidence: 0.9, warnings: [] },
                            }),
                        },
                    }],
                }));
            default:
                throw new Error(`Unexpected fetch: ${url}`);
        }
    }, Response.json({
        output: [{
            content: [{
                text: JSON.stringify({
                    source_country: "dk",
                    source_language: "DA",
                }),
            }],
        }],
    }));
    try {
        const result = await searchWebRecipeDraft(
            "5fb3646f-8980-4afb-aeb1-8a4e5fa58212",
            "przekąska na sylwestra z duńskiego portalu",
        );
        assertEquals(result.meta.source_url, danishSource);
        assertEquals(requests, [
            searchApi,
            polishSource,
            danishSource,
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

Deno.test("web search model defaults to the AI service model unless OPENAI_WEB_SEARCH_MODEL is set", async () => {
    const envNames = ["OPENAI_API_KEY", "OPENAI_MODEL", "OPENAI_WEB_SEARCH_MODEL"];
    const originalEnv = envNames.map((name) => Deno.env.get(name));
    const originalFetch = globalThis.fetch;
    const models: string[] = [];

    Deno.env.set("OPENAI_API_KEY", "test");
    Deno.env.delete("OPENAI_MODEL");
    Deno.env.delete("OPENAI_WEB_SEARCH_MODEL");
    globalThis.fetch = withSourceFilter((_input, init) => {
        models.push(JSON.parse(String(init?.body)).model);
        return Promise.resolve(Response.json({
            output: [{
                content: [{
                    text: JSON.stringify({ urls: [], dish_names: [] }),
                }],
            }],
        }));
    });
    try {
        const search = () =>
            assertRejects(
                () =>
                    searchWebRecipeDraft(
                        "5fb3646f-8980-4afb-aeb1-8a4e5fa58212",
                        "przekąska na sylwestra",
                    ),
                ApplicationError,
            );
        await search();
        Deno.env.set("OPENAI_WEB_SEARCH_MODEL", "search-model");
        await search();
        assertEquals(models, [resolveOpenAiModel(), "search-model"]);
    } finally {
        globalThis.fetch = originalFetch;
        envNames.forEach((name, index) => {
            const value = originalEnv[index];
            if (value === undefined) Deno.env.delete(name);
            else Deno.env.set(name, value);
        });
    }
});

Deno.test("manual URL import still limits both declared and streamed HTML to 500 KB", async () => {
    const sourceUrl = "https://203.0.113.1/recipe";
    const originalFetch = globalThis.fetch;
    try {
        globalThis.fetch = () =>
            Promise.resolve(new Response("x".repeat(500_000)));
        assertEquals((await fetchUrlContent(sourceUrl)).length, 500_000);

        for (
            const oversizedResponse of [
                new Response("small body", {
                    headers: { "Content-Length": "500001" },
                }),
                new Response("x".repeat(500_001)),
            ]
        ) {
            globalThis.fetch = () => Promise.resolve(oversizedResponse);
            const error = await assertRejects(
                () => fetchUrlContent(sourceUrl),
                ApplicationError,
                "500 KB",
            );
            assertEquals(error.code, "URL_CONTENT_TOO_LARGE");
        }
    } finally {
        globalThis.fetch = originalFetch;
    }
});
