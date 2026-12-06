import { assertEquals } from "jsr:@std/assert@1";
import { adminRouter } from "./admin.handlers.ts";

Deno.test("cookbook router exposes GET and POST methods", async () => {
    const getResult = await adminRouter(
        new Request("http://localhost/admin/cookbooks", { method: "GET" }),
    );
    assertEquals(getResult.status, 401);

    const postResult = await adminRouter(
        new Request("http://localhost/admin/cookbooks", { method: "POST" }),
    );
    assertEquals(postResult.status, 401);
});

Deno.test("cookbook router rejects unsupported methods", async () => {
    const result = await adminRouter(
        new Request("http://localhost/admin/cookbooks", { method: "DELETE" }),
    );
    assertEquals(result.status, 405);
    assertEquals(result.headers.get("Allow"), "GET, POST, OPTIONS");
});
