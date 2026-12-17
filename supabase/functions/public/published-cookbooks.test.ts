import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import {
    getPublishedCookbooks,
    selectPublishedCookbooks,
    type PublishedCookbookRow,
} from "./public.service.ts";

function row(overrides: Partial<PublishedCookbookRow> = {}): PublishedCookbookRow {
    return {
        id: 1,
        title: "Książka",
        subtitle: "Podtytuł",
        title_color: "#111111",
        cover_image_path: "covers/1.webp",
        cover_image_origin: null,
        created_at: "2026-06-01T00:00:00.000Z",
        is_published: true,
        is_promoted: false,
        ...overrides,
    };
}

Deno.test("published cookbooks keep every published book and trim covers", () => {
    const result = selectPublishedCookbooks([
        row({ id: 1, cover_image_path: "  covers/1.webp  " }),
        row({ id: 2, is_published: false, is_promoted: true }),
        row({ id: 3, cover_image_path: "   " }),
        row({ id: 4, cover_image_path: null }),
    ]);

    assertEquals(result.map((item) => item.id), [4, 3, 1]);
    assertEquals(result.find((item) => item.id === 1)?.cover_image_path, "covers/1.webp");
    assertEquals(result.find((item) => item.id === 3)?.cover_image_path, null);
    assertEquals(result.find((item) => item.id === 4)?.cover_image_path, null);
});

Deno.test("published cookbooks put promoted first, then newer books", () => {
    const result = selectPublishedCookbooks([
        row({ id: 1, is_promoted: false, created_at: "2026-08-01T00:00:00.000Z" }),
        row({ id: 2, is_promoted: true, created_at: "2026-01-01T00:00:00.000Z" }),
        row({ id: 3, is_promoted: true, created_at: "2026-03-01T00:00:00.000Z" }),
        row({ id: 4, is_promoted: false, created_at: "2026-08-01T00:00:00.000Z" }),
    ]);

    assertEquals(result.map((item) => item.id), [3, 2, 4, 1]);
});

Deno.test("published cookbooks map a database error", async () => {
    const failingClient = {
        from() {
            return {
                select() {
                    return {
                        eq() {
                            return Promise.resolve({
                                data: null,
                                error: { code: "DB_ERROR", message: "database unavailable" },
                            });
                        },
                    };
                },
            };
        },
    } as never;

    await assertRejects(
        () => getPublishedCookbooks(failingClient),
        Error,
        "Failed to fetch published cookbooks",
    );
});
