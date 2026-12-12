import { assertEquals } from "jsr:@std/assert@1";
import { adminRouter } from "./admin.handlers.ts";

Deno.test("cookbook router exposes GET, POST, field PATCH and DELETE methods", async () => {
    const getResult = await adminRouter(
        new Request("http://localhost/admin/cookbooks", { method: "GET" }),
    );
    assertEquals(getResult.status, 401);

    const postResult = await adminRouter(
        new Request("http://localhost/admin/cookbooks", { method: "POST" }),
    );
    assertEquals(postResult.status, 401);

    const patchResult = await adminRouter(
        new Request("http://localhost/admin/cookbooks/4/field", {
            method: "PATCH",
            body: JSON.stringify({
                field: "title",
                value: "Zupa",
            }),
        }),
    );
    assertEquals(patchResult.status, 401);

    const deleteResult = await adminRouter(
        new Request("http://localhost/admin/cookbooks/4", { method: "DELETE" }),
    );
    assertEquals(deleteResult.status, 401);

    const coverResult = await adminRouter(
        new Request("http://localhost/admin/cookbooks/4/cover", {
            method: "POST",
            body: JSON.stringify({ recipe_id: 8 }),
        }),
    );
    assertEquals(coverResult.status, 401);

    const colorResult = await adminRouter(
        new Request("http://localhost/admin/cookbooks/4/title-color", {
            method: "PATCH",
            body: JSON.stringify({ title_color: "#AABBCC" }),
        }),
    );
    assertEquals(colorResult.status, 401);
});

Deno.test("cookbook router rejects unsupported methods", async () => {
    const result = await adminRouter(
        new Request("http://localhost/admin/cookbooks", { method: "DELETE" }),
    );
    assertEquals(result.status, 405);
    assertEquals(result.headers.get("Allow"), "GET, POST, OPTIONS");
});

Deno.test("PS-131 cookbook routes require admin context before executing handlers", async () => {
    const requests = [
        new Request("http://localhost/admin/cookbooks/4"),
        new Request("http://localhost/admin/cookbooks/4/recipes?title=zu"),
        new Request("http://localhost/admin/cookbooks/4/recipes", {
            method: "POST",
            body: JSON.stringify({ recipe_ids: [8] }),
        }),
        new Request("http://localhost/admin/cookbooks/4/recipes/8", {
            method: "DELETE",
        }),
        new Request("http://localhost/admin/cookbooks/4/recipes/order", {
            method: "PUT",
            body: JSON.stringify({ recipe_ids: [8] }),
        }),
    ];
    for (const request of requests) {
        const result = await adminRouter(request);
        assertEquals(result.status, 401);
        assertEquals((await result.json()).code, "UNAUTHORIZED");
    }
});

Deno.test("PS-131 cookbook routes expose method-specific status and allow headers", async () => {
    const cases = [
        [
            "http://localhost/admin/cookbooks/4",
            "POST",
            "GET, DELETE, OPTIONS",
        ],
        [
            "http://localhost/admin/cookbooks/4/field",
            "GET",
            "PATCH, OPTIONS",
        ],
        [
            "http://localhost/admin/cookbooks/4/recipes",
            "PATCH",
            "GET, POST, OPTIONS",
        ],
        [
            "http://localhost/admin/cookbooks/4/recipes/8",
            "GET",
            "DELETE, OPTIONS",
        ],
        [
            "http://localhost/admin/cookbooks/4/recipes/order",
            "GET",
            "PUT, OPTIONS",
        ],
        ["http://localhost/admin/cookbooks/4/cover", "GET", "POST, OPTIONS"],
        [
            "http://localhost/admin/cookbooks/4/title-color",
            "GET",
            "PATCH, OPTIONS",
        ],
    ] as const;
    for (const [url, method, allow] of cases) {
        const result = await adminRouter(new Request(url, { method }));
        assertEquals(result.status, 405);
        assertEquals(result.headers.get("Allow"), allow);
        assertEquals((await result.json()).code, "METHOD_NOT_ALLOWED");
    }
});

Deno.test("PS-141 recipe cookbook routes require admin context", async () => {
    const getResult = await adminRouter(
        new Request("http://localhost/admin/recipes/8/cookbooks", {
            method: "GET",
        }),
    );
    const postResult = await adminRouter(
        new Request("http://localhost/admin/recipes/8/cookbooks", {
            method: "POST",
            body: JSON.stringify({ recipe_id: 8, cookbook_ids: [1] }),
        }),
    );

    assertEquals(getResult.status, 401);
    assertEquals((await getResult.json()).code, "UNAUTHORIZED");
    assertEquals(postResult.status, 401);
    assertEquals((await postResult.json()).code, "UNAUTHORIZED");
});

Deno.test("PS-141 recipe cookbook route exposes method-specific allow header", async () => {
    const result = await adminRouter(
        new Request("http://localhost/admin/recipes/8/cookbooks", {
            method: "DELETE",
        }),
    );

    assertEquals(result.status, 405);
    assertEquals(result.headers.get("Allow"), "GET, POST, OPTIONS");
    assertEquals((await result.json()).code, "METHOD_NOT_ALLOWED");
});

Deno.test("PS-146 AI cover routes require admin context and expose POST only", async () => {
    const generate = await adminRouter(
        new Request(
            "http://localhost/admin/cookbooks/4/ai-cover/generate",
            { method: "POST", body: "{}" },
        ),
    );
    assertEquals(generate.status, 401);

    const save = await adminRouter(
        new Request("http://localhost/admin/cookbooks/4/ai-cover", {
            method: "POST",
            body: JSON.stringify({}),
        }),
    );
    assertEquals(save.status, 401);

    const unsupported = await adminRouter(
        new Request("http://localhost/admin/cookbooks/4/ai-cover", {
            method: "GET",
        }),
    );
    assertEquals(unsupported.status, 405);
    assertEquals(unsupported.headers.get("Allow"), "POST, OPTIONS");
});

Deno.test("PS-147 AI text routes require admin context", async () => {
    const generate = await adminRouter(
        new Request(
            "http://localhost/admin/cookbooks/4/ai-text/generate",
            { method: "POST", body: "{}" },
        ),
    );
    const save = await adminRouter(
        new Request("http://localhost/admin/cookbooks/4/ai-text", {
            method: "POST",
            body: JSON.stringify({}),
        }),
    );

    assertEquals(generate.status, 401);
    assertEquals(save.status, 401);
    assertEquals((await generate.json()).code, "UNAUTHORIZED");
    assertEquals((await save.json()).code, "UNAUTHORIZED");
});
