import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { ApplicationError } from "../_shared/errors.ts";
import {
    createAdminCookbook,
    getAdminCookbooks,
    type AdminCookbookClient,
} from "./admin.service.ts";

function createClient(
    result: { data: unknown; error: null | { code?: string; message: string } },
): AdminCookbookClient {
    const query = {
        select: () => query,
        order: () => query,
        insert: () => query,
        single: async () => result,
        then: (
            resolve: (value: typeof result) => unknown,
            reject?: (reason: unknown) => unknown,
        ) => Promise.resolve(result).then(resolve, reject),
    };
    return { from: () => query } as unknown as AdminCookbookClient;
}

Deno.test("returns complete cookbook list without audit author", async () => {
    const result = await getAdminCookbooks({
        client: createClient({
            data: [
                {
                    id: 2,
                    title: "Nowsza",
                    description: "",
                    is_published: false,
                    is_promoted: true,
                    created_at: "2026-12-06T12:00:00Z",
                },
            ],
            error: null,
        }),
    });

    assertEquals(result.data[0], {
        id: 2,
        title: "Nowsza",
        description: "",
        is_published: false,
        is_promoted: true,
        created_at: "2026-12-06T12:00:00Z",
    });
    assertEquals("created_by" in result.data[0], false);
});

Deno.test("maps unique title violation to conflict", async () => {
    await assertRejects(
        () =>
            createAdminCookbook({
                adminUserId: "admin-id",
                command: {
                    title: "Zupa",
                    description: "",
                    is_published: false,
                    is_promoted: false,
                },
                client: createClient({
                    data: null,
                    error: { code: "23505", message: "duplicate key" },
                }),
            }),
        ApplicationError,
        "Książka o tym tytule już istnieje.",
    );
});
