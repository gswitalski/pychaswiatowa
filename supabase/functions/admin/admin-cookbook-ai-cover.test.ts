import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { ApplicationError } from "../_shared/errors.ts";
import { validateAdminCookbookAiCoverImage } from "./admin-cookbook-ai-cover.service.ts";
import { AdminCookbookAiCoverBodySchema } from "./admin.types.ts";

const png = btoa(String.fromCharCode(
    137,
    80,
    78,
    71,
    13,
    10,
    26,
    10,
));

Deno.test("PS-146 validates supported image signatures and size", () => {
    assertEquals(
        validateAdminCookbookAiCoverImage({
            mime_type: "image/png",
            data_base64: png,
        }).length,
        8,
    );
});

Deno.test("PS-146 rejects invalid base64 and unsupported image bytes", async () => {
    await assertRejects(
        () =>
            Promise.resolve().then(() =>
                validateAdminCookbookAiCoverImage({
                    mime_type: "image/png",
                    data_base64: "not-base64",
                })
            ),
        ApplicationError,
        "Nieprawidłowe dane obrazu.",
    );
    await assertRejects(
        () =>
            Promise.resolve().then(() =>
                validateAdminCookbookAiCoverImage({
                    mime_type: "image/jpeg",
                    data_base64: png,
                })
            ),
        ApplicationError,
        "Nieprawidłowy lub zbyt duży obraz okładki.",
    );
});

Deno.test("PS-146 validates title color as #RRGGBB", () => {
    const valid = AdminCookbookAiCoverBodySchema.safeParse({
        image: { mime_type: "image/png", data_base64: png },
        title_color: "#aBcD12",
    });
    assertEquals(valid.success, true);
    if (valid.success) assertEquals(valid.data.title_color, "#ABCD12");

    const invalid = AdminCookbookAiCoverBodySchema.safeParse({
        image: { mime_type: "image/png", data_base64: png },
        title_color: "#FFF",
    });
    assertEquals(invalid.success, false);
});
