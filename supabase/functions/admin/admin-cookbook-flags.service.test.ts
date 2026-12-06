import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { ApplicationError } from "../_shared/errors.ts";
import {
    type AdminCookbookFlagClient,
    updateAdminCookbookFlag,
} from "./admin-cookbook-flags.service.ts";

function createClient(result: {
    data: unknown;
    error: null | { code?: string; message: string };
}) {
    let updateValues: Record<string, boolean> | null = null;
    const query = {
        update: (values: Record<string, boolean>) => {
            updateValues = values;
            return query;
        },
        eq: () => query,
        select: () => query,
        single: () => Promise.resolve(result),
    };
    return {
        client: {
            from: () => query,
        } as unknown as AdminCookbookFlagClient,
        getUpdate: () => updateValues,
    };
}

Deno.test("updates only is_published and returns a compact DTO", async () => {
    const mock = createClient({
        data: { id: 4, is_published: true, is_promoted: false },
        error: null,
    });
    const result = await updateAdminCookbookFlag({
        cookbookId: 4,
        command: { flag: "is_published", value: true },
        client: mock.client,
    });

    assertEquals(mock.getUpdate(), { is_published: true });
    assertEquals(result, {
        data: { id: 4, flag: "is_published", value: true },
    });
});

Deno.test("updates only is_promoted and omits the other flag from the DTO", async () => {
    const mock = createClient({
        data: { id: "4", is_published: true, is_promoted: true },
        error: null,
    });
    const result = await updateAdminCookbookFlag({
        cookbookId: 4,
        command: { flag: "is_promoted", value: true },
        client: mock.client,
    });

    assertEquals(mock.getUpdate(), { is_promoted: true });
    assertEquals(result, {
        data: { id: 4, flag: "is_promoted", value: true },
    });
    assertEquals("is_published" in result.data, false);
});

Deno.test("maps a missing cookbook to 404", async () => {
    const mock = createClient({
        data: null,
        error: { code: "PGRST116", message: "no rows" },
    });
    await assertRejects(
        () =>
            updateAdminCookbookFlag({
                cookbookId: 99,
                command: { flag: "is_published", value: false },
                client: mock.client,
            }),
        ApplicationError,
        "Nie znaleziono książki.",
    );
});

Deno.test("maps database failures to an internal error", async () => {
    const mock = createClient({
        data: null,
        error: { code: "XX000", message: "database unavailable" },
    });
    await assertRejects(
        () =>
            updateAdminCookbookFlag({
                cookbookId: 4,
                command: { flag: "is_promoted", value: false },
                client: mock.client,
            }),
        ApplicationError,
        "Nie udało się zmienić flagi.",
    );
});
