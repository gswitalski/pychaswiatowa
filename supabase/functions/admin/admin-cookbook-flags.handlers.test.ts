import { assertEquals } from "jsr:@std/assert@1";
import { adminRouter } from "./admin.handlers.ts";

Deno.test("cookbook flags PATCH requires an admin context", async () => {
    const result = await adminRouter(
        new Request("http://localhost/admin/cookbooks/4/flags", {
            method: "PATCH",
            body: JSON.stringify({ flag: "is_published", value: true }),
        }),
    );
    assertEquals(result.status, 401);
    assertEquals((await result.json()).code, "UNAUTHORIZED");
});

Deno.test("cookbook flags route exposes PATCH and rejects other methods", async () => {
    const result = await adminRouter(
        new Request("http://localhost/admin/cookbooks/4/flags", {
            method: "GET",
        }),
    );
    assertEquals(result.status, 405);
    assertEquals(result.headers.get("Allow"), "PATCH, OPTIONS");
    assertEquals((await result.json()).code, "METHOD_NOT_ALLOWED");
});
