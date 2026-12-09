import { assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { AiAdminWebRecipeSearchRequestSchema } from "./ai.types.ts";
import { selectRecipeImageUrl } from "./ai-web-recipe-search.ts";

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
