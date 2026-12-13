import { assertEquals } from "jsr:@std/assert@1";
import { recordRecipeDetailVisit } from "./recipe-visits.ts";

Deno.test("records authenticated and guest visits without changing the contract", async () => {
    const inserts: unknown[] = [];
    const client = {
        from(table: string) {
            assertEquals(table, "recipe_detail_visits");
            return {
                insert(value: unknown) {
                    inserts.push(value);
                    return Promise.resolve({ error: null });
                },
            };
        },
    };

    await recordRecipeDetailVisit(client as never, 42, "user-id");
    await recordRecipeDetailVisit(client as never, 42);

    assertEquals(inserts, [
        {
            recipe_id: 42,
            visitor_user_id: "user-id",
            visitor_kind: "user",
        },
        {
            recipe_id: 42,
            visitor_user_id: null,
            visitor_kind: "guest",
        },
    ]);
});

Deno.test("swallows insert failures so detail responses remain best-effort", async () => {
    let attempts = 0;
    const client = {
        from() {
            return {
                insert() {
                    attempts++;
                    return Promise.reject(new Error("database unavailable"));
                },
            };
        },
    };

    await recordRecipeDetailVisit(client as never, 42, null);
    assertEquals(attempts, 1);
});
