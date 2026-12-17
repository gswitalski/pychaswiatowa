import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { ApplicationError } from "../_shared/errors.ts";
import {
    generateAdminCookbookAiCover,
    setAdminCookbookAiCover,
} from "./admin-cookbook-ai-cover.service.ts";
import type { AdminCookbookClient } from "./admin.service.ts";

const cookbook = {
    id: 4,
    title: "Zupy",
    subtitle: "Na każdy dzień",
    description: "Domowe przepisy",
    title_color: "#FFFFFF",
    is_published: false,
    is_promoted: false,
    created_at: "2026-12-12T00:00:00Z",
    cover_image_path: null,
    cover_recipe_id: null,
    cover_image_origin: null,
    cover_image_origin_locked: false,
};

function details(names: string[]) {
    return {
        cookbook,
        recipes: names.map((title, index) => ({
            recipe_id: index + 1,
            title,
            variant_name: null,
            author_username: null,
            image_path: null,
            is_public: false,
            is_deleted: title === "USUNIĘTY",
            position: index,
        })),
    };
}

Deno.test("PS-146 prompt deduplicates deleted recipes and limits to 20", async () => {
    let prompt = "";
    const names = Array.from({ length: 25 }, (_, index) => `Przepis ${index}`);
    names.push("Przepis 0", "USUNIĘTY");
    const client = {
        rpc: () => Promise.resolve({ data: details(names), error: null }),
    } as unknown as AdminCookbookClient;
    const response = await generateAdminCookbookAiCover({
        cookbookId: 4,
        client,
        generate: (value) => {
            prompt = value;
            return Promise.resolve({
                imageBase64: btoa(String.fromCharCode(
                    137,
                    80,
                    78,
                    71,
                    13,
                    10,
                    26,
                    10,
                )),
                mimeType: "image/png",
            });
        },
    });
    assertEquals("title_color" in response.data, false);
    assertEquals(prompt.includes("Przepis 0"), true);
    assertEquals(prompt.includes("Przepis 19"), true);
    assertEquals(prompt.includes("Przepis 20"), false);
    assertEquals(prompt.includes("USUNIĘTY"), false);
    // Regresja: jedno naturalne zdjęcie, górna 1/3 to naturalna spokojna przestrzeń
    // sceny, bez podziału, pasów i sztucznego rozmycia.
    assertEquals(prompt.includes("jednym, spójnym zdjęciem"), true);
    assertEquals(prompt.includes("górnej jednej trzeciej"), true);
    assertEquals(prompt.includes("Bez podziału"), true);
    assertEquals(prompt.includes("płaskim pasem"), false);
    assertEquals(prompt.includes("niebo"), false);
});

Deno.test("PS-146 upload failure maps to save error", async () => {
    const client = {
        storage: {
            from: () => ({
                upload: () =>
                    Promise.resolve({ error: { message: "storage down" } }),
                remove: () => Promise.resolve({ error: null }),
                copy: () => Promise.resolve({ error: null }),
            }),
        },
        rpc: () => Promise.resolve({ data: null, error: null }),
    } as unknown as AdminCookbookClient;
    await assertRejects(
        () =>
            setAdminCookbookAiCover({
                cookbookId: 4,
                command: {
                    image: {
                        mime_type: "image/png",
                        data_base64: btoa(String.fromCharCode(
                            137,
                            80,
                            78,
                            71,
                            13,
                            10,
                            26,
                            10,
                        )),
                    },
                    title_color: "#FFFFFF",
                },
                client,
            }),
        ApplicationError,
        "Nie udało się zapisać okładki.",
    );
});

Deno.test("PS-146 maps provider errors and timeout to the public generation error", async () => {
    const client = {
        rpc: () => Promise.resolve({ data: details(["Zupa"]), error: null }),
    } as unknown as AdminCookbookClient;
    for (
        const providerError of [
            new Error("provider unavailable"),
            Object.assign(new Error("timed out"), { name: "AbortError" }),
        ]
    ) {
        await assertRejects(
            () =>
                generateAdminCookbookAiCover({
                    cookbookId: 4,
                    client,
                    generate: () => Promise.reject(providerError),
                }),
            ApplicationError,
            "Nie udało się wygenerować okładki.",
        );
    }
});
