import { ApplicationError } from "../_shared/errors.ts";
import { callGeminiImage } from "../_shared/gemini-image.ts";
import { logger } from "../_shared/logger.ts";
import { createServiceRoleClient } from "../_shared/supabase-client.ts";
import {
    type AdminCookbookClient,
    getAdminCookbookDetails,
} from "./admin.service.ts";
import type {
    AdminCookbookAiCoverImage,
    AdminCookbookDetailsDto,
    GenerateAdminCookbookAiCoverResponseDto,
    SetAdminCookbookAiCoverCommand,
    SetAdminCookbookAiCoverResponseDto,
} from "./admin.types.ts";

export const MAX_ADMIN_COOKBOOK_COVER_BYTES = 10 * 1024 * 1024;
const COVER_EXTENSIONS: Record<string, string> = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
};

interface AiCoverStorage {
    copy(source: string, destination: string): Promise<{
        error: { message: string; code?: string } | null;
    }>;
    upload(
        path: string,
        body: Uint8Array,
        options: { contentType: string; upsert: boolean },
    ): Promise<{ error: { message: string; code?: string } | null }>;
    remove(paths: string[]): Promise<{ error: { message: string } | null }>;
}

interface AiCoverClient extends AdminCookbookClient {
    storage: { from(bucket: string): AiCoverStorage };
    rpc(
        functionName: string,
        args: Record<string, unknown>,
    ): Promise<
        { data: unknown; error: { message: string; code?: string } | null }
    >;
}

function decodeBase64(value: string): Uint8Array {
    if (
        !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/
            .test(value)
    ) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowe dane obrazu.",
        );
    }
    try {
        const binary = atob(value);
        return Uint8Array.from(binary, (character) => character.charCodeAt(0));
    } catch {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowe dane obrazu.",
        );
    }
}

function hasImageSignature(bytes: Uint8Array, mimeType: string): boolean {
    if (mimeType === "image/png") {
        return bytes.length >= 8 &&
            bytes.slice(0, 8).every((value, index) =>
                value === [137, 80, 78, 71, 13, 10, 26, 10][index]
            );
    }
    if (mimeType === "image/jpeg") {
        return bytes.length >= 4 &&
            bytes[0] === 0xff &&
            bytes[1] === 0xd8 &&
            bytes[bytes.length - 2] === 0xff &&
            bytes[bytes.length - 1] === 0xd9;
    }
    return bytes.length >= 12 &&
        new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
        new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP";
}

export function validateAdminCookbookAiCoverImage(
    image: AdminCookbookAiCoverImage,
): Uint8Array {
    const bytes = decodeBase64(image.data_base64);
    if (
        bytes.length === 0 ||
        bytes.length > MAX_ADMIN_COOKBOOK_COVER_BYTES ||
        !hasImageSignature(bytes, image.mime_type)
    ) {
        throw new ApplicationError(
            "VALIDATION_ERROR",
            "Nieprawidłowy lub zbyt duży obraz okładki.",
        );
    }
    return bytes;
}

function cookbookPrompt(details: AdminCookbookDetailsDto): string {
    const names = details.recipes
        .filter((recipe) => !recipe.is_deleted && recipe.title)
        .map((recipe) => recipe.title as string)
        .filter((title, index, values) => values.indexOf(title) === index)
        .slice(0, 20);
    return `Wygeneruj pionowe, naturalne zdjęcie w stylu profesjonalnej fotografii kulinarnej, które posłuży jako okładka książki kucharskiej.
Tytuł książki: ${details.cookbook.title}
Podtytuł: ${details.cookbook.subtitle}
Opis: ${details.cookbook.description}
Nazwy przepisów: ${names.join(", ")}

Całość ma być jednym, spójnym zdjęciem zrobionym jednym aparatem, w jednym
oświetleniu i z jedną ostrością na całej powierzchni. Bez podziału na część
górną i dolną, bez pasów, ramek, nakładek, gradientów, sztucznego rozmycia
(bokeh) i efektów graficznych. Kompozycja: główny motyw (potrawy, naczynia,
składniki) umieść w dolnych dwóch trzecich kadru, a w górnej jednej trzeciej
niech znajduje się naturalna, pusta przestrzeń tej samej sceny, np. gładka
ściana, blat, obrus lub tło w podobnych, spokojnych kolorach i jasności, bez
wyraźnych przedmiotów, wzorów i kontrastowych krawędzi, tak aby dało się na niej
czytelnie umieścić tytuł. Ta przestrzeń ma wyglądać jak naturalna część zdjęcia,
tak samo ostra i oświetlona jak reszta kadru, płynnie wynikająca ze sceny.
Zdjęcie ma być bez liter, cyfr, słów, logo i znaków wodnych. Motyw ma wynikać z
danych książki.`;
}

function generationError(error: unknown): never {
    logger.error("[admin] Cookbook AI cover generation failed", {
        error: error instanceof Error ? error.message : String(error),
    });
    throw new ApplicationError(
        "INTERNAL_ERROR",
        "Nie udało się wygenerować okładki.",
    );
}

export async function generateAdminCookbookAiCover(params: {
    cookbookId: number;
    client?: AdminCookbookClient;
    generate?: (
        prompt: string,
    ) => Promise<{ imageBase64: string; mimeType: string }>;
}): Promise<GenerateAdminCookbookAiCoverResponseDto> {
    const client = params.client ??
        (createServiceRoleClient() as unknown as AdminCookbookClient);
    let details: AdminCookbookDetailsDto;
    try {
        details = await getAdminCookbookDetails({
            cookbookId: params.cookbookId,
            client,
        });
    } catch (error) {
        if (error instanceof ApplicationError && error.code === "NOT_FOUND") {
            throw error;
        }
        generationError(error);
    }
    try {
        const result = await (params.generate ?? callGeminiImage)(
            cookbookPrompt(details),
        );
        const image: AdminCookbookAiCoverImage = {
            mime_type: result
                .mimeType as AdminCookbookAiCoverImage["mime_type"],
            data_base64: result.imageBase64,
        };
        validateAdminCookbookAiCoverImage(image);
        return {
            data: {
                image,
            },
        };
    } catch (error) {
        if (error instanceof ApplicationError && error.code === "NOT_FOUND") {
            throw error;
        }
        generationError(error);
    }
}

export async function setAdminCookbookAiCover(params: {
    cookbookId: number;
    command: SetAdminCookbookAiCoverCommand;
    client?: AdminCookbookClient;
}): Promise<SetAdminCookbookAiCoverResponseDto> {
    const client = (params.client ??
        createServiceRoleClient()) as unknown as AiCoverClient;
    const bytes = validateAdminCookbookAiCoverImage(params.command.image);
    const bucket = client.storage.from("recipe-images");
    const extension = COVER_EXTENSIONS[params.command.image.mime_type];
    const destination =
        `cookbooks/${params.cookbookId}/cover_${Date.now()}${extension}`;
    const upload = await bucket.upload(destination, bytes, {
        contentType: params.command.image.mime_type,
        upsert: false,
    });
    if (upload.error) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się zapisać okładki.",
        );
    }
    const rpcResult = await client.rpc("admin_set_cookbook_ai_cover", {
        p_cookbook_id: params.cookbookId,
        p_cover_image_path: destination,
        p_title_color: params.command.title_color,
    });
    if (rpcResult.error) {
        await bucket.remove([destination]);
        if (rpcResult.error.message.includes("NOT_FOUND")) {
            throw new ApplicationError("NOT_FOUND", "Nie znaleziono książki.");
        }
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się zapisać okładki.",
        );
    }
    const previousPath = (rpcResult.data as {
        previous_cover_image_path?: string | null;
    } | null)?.previous_cover_image_path;
    if (previousPath && !/^https?:\/\//i.test(previousPath)) {
        const cleanup = await bucket.remove([previousPath]);
        if (cleanup.error) {
            logger.warn("[admin] Failed to remove previous AI cookbook cover", {
                cookbookId: params.cookbookId,
                previousPath,
            });
        }
    }
    return {
        data: await getAdminCookbookDetails({
            cookbookId: params.cookbookId,
            client,
        }),
    };
}
