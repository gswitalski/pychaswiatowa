import { assertEquals } from "jsr:@std/assert@1";
import {
    recordRecipeDetailVisit,
    recordRecipeDetailVisitIfRequested,
    shouldRecordRecipeDetailVisit,
} from "./recipe-visits.ts";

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

Deno.test("shouldRecordRecipeDetailVisit: tylko dokładnie record_visit=false wyłącza zapis", () => {
    const req = (query: string) => new Request(`http://localhost/recipes/1${query}`);
    assertEquals(shouldRecordRecipeDetailVisit(req("")), true);
    assertEquals(shouldRecordRecipeDetailVisit(req("?record_visit=false")), false);
    assertEquals(shouldRecordRecipeDetailVisit(req("?record_visit=true")), true);
    assertEquals(shouldRecordRecipeDetailVisit(req("?record_visit=abc")), true);
    assertEquals(shouldRecordRecipeDetailVisit(req("?record_visit=FALSE")), true);
    assertEquals(shouldRecordRecipeDetailVisit(req("?record_visit=")), true);
    assertEquals(shouldRecordRecipeDetailVisit(req("?variant=2")), true);
});

function createInsertSpy() {
    const events: string[] = [];
    const client = {
        from(table: string) {
            assertEquals(table, "recipe_detail_visits");
            return {
                insert(value: unknown) {
                    events.push(`insert:${JSON.stringify(value)}`);
                    return Promise.resolve({ error: null });
                },
            };
        },
    };
    return { client, events };
}

Deno.test("recordRecipeDetailVisitIfRequested: record_visit=false nie tworzy klienta ani wpisu", async () => {
    const { client, events } = createInsertSpy();
    let clientCreated = 0;
    await recordRecipeDetailVisitIfRequested(
        new Request("http://localhost/recipes/42?record_visit=false"),
        () => {
            clientCreated++;
            return client as never;
        },
        42,
        "user-id",
    );
    assertEquals(clientCreated, 0);
    assertEquals(events, []);
});

Deno.test("recordRecipeDetailVisitIfRequested: bez parametru zapisuje wejście (await przed zakończeniem)", async () => {
    const { client, events } = createInsertSpy();
    await recordRecipeDetailVisitIfRequested(
        new Request("http://localhost/recipes/42"),
        () => client as never,
        42,
        "user-id",
    );
    assertEquals(events.length, 1);
    assertEquals(
        events[0],
        `insert:${JSON.stringify({ recipe_id: 42, visitor_user_id: "user-id", visitor_kind: "user" })}`,
    );
});

Deno.test("recordRecipeDetailVisitIfRequested: record_visit=abc zapisuje jak dotychczas (bez 400)", async () => {
    const { client, events } = createInsertSpy();
    await recordRecipeDetailVisitIfRequested(
        new Request("http://localhost/explore/recipes/42?record_visit=abc"),
        () => client as never,
        42,
        null,
    );
    assertEquals(events.length, 1);
});

Deno.test("recordRecipeDetailVisitIfRequested: błąd tworzenia klienta nie przerywa odpowiedzi", async () => {
    await recordRecipeDetailVisitIfRequested(
        new Request("http://localhost/recipes/42"),
        () => {
            throw new Error("Missing Supabase service role configuration");
        },
        42,
        "user-id",
    );
});