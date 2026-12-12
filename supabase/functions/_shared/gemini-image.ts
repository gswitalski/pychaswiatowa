import { ApplicationError } from "./errors.ts";
import { logger } from "./logger.ts";

export const GEMINI_API_TIMEOUT_MS = 90_000;
export const GEMINI_IMAGE_MODEL = "gemini-3-pro-image-preview";
const GEMINI_API_URL =
    "https://generativelanguage.googleapis.com/v1beta/models";

export interface GeminiReferenceImage {
    bytes: Uint8Array;
    mimeType: string;
}

export interface GeminiImageResult {
    imageBase64: string;
    mimeType: string;
}

export async function callGeminiImage(
    prompt: string,
    referenceImage?: GeminiReferenceImage,
): Promise<GeminiImageResult> {
    const apiKey = Deno.env.get("GEMINI_API_KEY");
    if (!apiKey) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Gemini AI service is not configured",
        );
    }

    const parts: Array<
        { text: string } | { inlineData: { mimeType: string; data: string } }
    > = [{ text: prompt }];
    if (referenceImage) {
        let binary = "";
        for (
            let offset = 0;
            offset < referenceImage.bytes.length;
            offset += 8192
        ) {
            binary += String.fromCharCode(
                ...referenceImage.bytes.slice(offset, offset + 8192),
            );
        }
        parts.push({
            inlineData: {
                mimeType: referenceImage.mimeType,
                data: btoa(binary),
            },
        });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(
        () => controller.abort(),
        GEMINI_API_TIMEOUT_MS,
    );
    try {
        const response = await fetch(
            `${GEMINI_API_URL}/${GEMINI_IMAGE_MODEL}:generateContent`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": apiKey,
                },
                body: JSON.stringify({
                    contents: [{ parts }],
                    generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
                }),
                signal: controller.signal,
            },
        );
        if (!response.ok) {
            const errorBody = await response.text().catch(() => "");
            logger.error("Gemini image API error", {
                status: response.status,
                body: errorBody.substring(0, 500),
            });
            throw new ApplicationError(
                "INTERNAL_ERROR",
                "Gemini AI service temporarily unavailable",
            );
        }
        const payload = await response.json();
        const responseParts = payload.candidates?.[0]?.content?.parts ?? [];
        const imagePart = responseParts.find(
            (part: { inlineData?: { data?: string } }) =>
                Boolean(part.inlineData?.data),
        );
        if (!imagePart?.inlineData?.data) {
            throw new ApplicationError(
                "INTERNAL_ERROR",
                "Gemini AI service did not return an image",
            );
        }
        return {
            imageBase64: imagePart.inlineData.data,
            mimeType: imagePart.inlineData.mimeType ?? "image/png",
        };
    } catch (error) {
        if (error instanceof ApplicationError) throw error;
        if (error instanceof Error && error.name === "AbortError") {
            throw new ApplicationError(
                "INTERNAL_ERROR",
                "Gemini AI service request timed out",
            );
        }
        logger.error("Gemini image API request failed", {
            error: error instanceof Error ? error.message : String(error),
        });
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Failed to connect to Gemini AI service",
        );
    } finally {
        clearTimeout(timeoutId);
    }
}
