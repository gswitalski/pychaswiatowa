import { encodeBase64 } from "https://deno.land/std@0.224.0/encoding/base64.ts";
import { ApplicationError } from "../_shared/errors.ts";
import {
    extractTextFromHtml,
    fetchUrlContent,
    generateRecipeDraft,
    resolveAndCheckHost,
} from "./ai.service.ts";
import type {
    AiAdminWebRecipeSearchImageDto,
    AiAdminWebRecipeSearchMetaDto,
    AiRecipeDraftDto,
} from "./ai.types.ts";

const RESPONSES_API_URL = "https://api.openai.com/v1/responses";
const SEARCH_TIMEOUT_MS = 60_000;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export interface WebRecipeSearchResult {
    draft: AiRecipeDraftDto;
    meta: AiAdminWebRecipeSearchMetaDto;
    source_image: AiAdminWebRecipeSearchImageDto | null;
}

interface SearchHit {
    source_url: string;
    popularity_basis: string;
}

function extractResponseText(payload: unknown): string {
    if (typeof payload !== "object" || payload === null) return "";
    const record = payload as Record<string, unknown>;
    if (typeof record.output_text === "string") return record.output_text;
    const output = Array.isArray(record.output) ? record.output : [];
    return output.flatMap((item) => {
        if (typeof item !== "object" || item === null) return [];
        const content = (item as Record<string, unknown>).content;
        if (!Array.isArray(content)) return [];
        return content.flatMap((part) =>
            typeof part === "object" && part !== null &&
                typeof (part as Record<string, unknown>).text === "string"
                ? [(part as Record<string, unknown>).text as string]
                : []
        );
    }).join("");
}

function parseSearchHit(text: string): SearchHit {
    try {
        const parsed = JSON.parse(
            text.replace(/^```json\s*|\s*```$/gi, "").trim(),
        ) as Record<string, unknown>;
        const sourceUrl = typeof parsed.source_url === "string"
            ? parsed.source_url
            : "";
        const basis = typeof parsed.popularity_basis === "string"
            ? parsed.popularity_basis
            : "";
        if (!/^https?:\/\//i.test(sourceUrl) || !basis.trim()) {
            throw new Error("Missing source URL or popularity basis");
        }
        return {
            source_url: sourceUrl,
            popularity_basis: basis.trim().slice(0, 500),
        };
    } catch {
        throw new ApplicationError(
            "UNPROCESSABLE_ENTITY",
            "Nie znaleziono wiarygodnego przepisu.",
        );
    }
}

async function searchRecipeUrl(instruction: string): Promise<SearchHit> {
    const apiKey = Deno.env.get("OPENAI_API_KEY");
    if (!apiKey) {
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "AI service is not configured",
        );
    }
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS);
    try {
        const response = await fetch(RESPONSES_API_URL, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${apiKey}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                model: Deno.env.get("OPENAI_WEB_SEARCH_MODEL") ??
                    "gpt-4.1-mini",
                tools: [{ type: "web_search_preview" }],
                input:
                    `Znajdź dokładnie jeden publicznie dostępny przepis kulinarny, przedstawiany jako popularny lub wysoko oceniany, zgodny z instrukcją: "${instruction}". Nie zwracaj listy kandydatów. Odpowiedz wyłącznie JSON: {"source_url":"canonicalny adres strony przepisu","popularity_basis":"krótkie uzasadnienie popularności lub oceny"}.`,
            }),
            signal: controller.signal,
        });
        if (response.status === 429) {
            throw new ApplicationError(
                "TOO_MANY_REQUESTS",
                "Limit wyszukiwarki został przekroczony.",
            );
        }
        if (!response.ok) {
            throw new ApplicationError(
                "INTERNAL_ERROR",
                "Wyszukiwarka AI jest tymczasowo niedostępna.",
            );
        }
        return parseSearchHit(extractResponseText(await response.json()));
    } catch (error) {
        if (error instanceof ApplicationError) throw error;
        if (error instanceof Error && error.name === "AbortError") {
            throw new ApplicationError(
                "UNPROCESSABLE_ENTITY",
                "Wyszukiwanie przepisu przekroczyło limit czasu.",
            );
        }
        throw new ApplicationError(
            "INTERNAL_ERROR",
            "Nie udało się połączyć z wyszukiwarką AI.",
        );
    } finally {
        clearTimeout(timeoutId);
    }
}

function absoluteUrl(value: string, sourceUrl: string): string | null {
    try {
        const url = new URL(value, sourceUrl);
        return /^https?:$/.test(url.protocol) ? url.toString() : null;
    } catch {
        return null;
    }
}

function looksLikeDecorativeImage(url: string, alt = ""): boolean {
    return /(logo|icon|avatar|author|profile|portrait|favicon|sprite)/i.test(
        `${url} ${alt}`,
    );
}

export function selectRecipeImageUrl(
    html: string,
    sourceUrl: string,
): string | null {
    const candidates: Array<{ url: string; alt?: string; score: number }> = [];
    for (
        const match of html.matchAll(
            /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
        )
    ) {
        try {
            const value = JSON.parse(match[1].trim()) as
                | Record<string, unknown>
                | Array<Record<string, unknown>>;
            const entries = Array.isArray(value) ? value : [value];
            for (const entry of entries) {
                const image = entry.image;
                const images = Array.isArray(image) ? image : [image];
                for (const item of images) {
                    const url = typeof item === "string"
                        ? item
                        : typeof item === "object" && item !== null
                        ? (item as Record<string, unknown>).url
                        : null;
                    const absolute = typeof url === "string"
                        ? absoluteUrl(url, sourceUrl)
                        : null;
                    if (absolute) candidates.push({ url: absolute, score: 3 });
                }
            }
        } catch { /* malformed JSON-LD is ignored */ }
    }
    for (
        const match of html.matchAll(
            /<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]+content=["']([^"']+)["'][^>]*>/gi,
        )
    ) {
        const absolute = absoluteUrl(match[1], sourceUrl);
        if (absolute) candidates.push({ url: absolute, score: 2 });
    }
    for (const match of html.matchAll(/<img\b([^>]*?)>/gi)) {
        const src = match[1].match(/\bsrc=["']([^"']+)["']/i)?.[1];
        const alt = match[1].match(/\balt=["']([^"']*)["']/i)?.[1] ?? "";
        const absolute = src ? absoluteUrl(src, sourceUrl) : null;
        if (absolute) candidates.push({ url: absolute, alt, score: 1 });
    }
    return candidates
        .filter((candidate) =>
            !looksLikeDecorativeImage(candidate.url, candidate.alt)
        )
        .sort((a, b) => b.score - a.score)[0]?.url ?? null;
}

async function downloadRecipeImage(
    url: string,
): Promise<AiAdminWebRecipeSearchImageDto | null> {
    try {
        await resolveAndCheckHost(new URL(url).hostname);
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10_000);
        const response = await fetch(url, {
            redirect: "manual",
            headers: {
                "User-Agent":
                    "PychaSwiatowa-Bot/1.0 (+https://pychaswiatowa.web.app)",
            },
            signal: controller.signal,
        });
        clearTimeout(timeoutId);
        if (!response.ok || !response.body) return null;
        const mimeType = (response.headers.get("Content-Type") ?? "").split(
            ";",
        )[0].toLowerCase();
        if (!IMAGE_MIME_TYPES.has(mimeType)) return null;
        const declaredLength = Number(response.headers.get("Content-Length"));
        if (
            Number.isFinite(declaredLength) && declaredLength > MAX_IMAGE_BYTES
        ) return null;
        const buffer = new Uint8Array(await response.arrayBuffer());
        if (buffer.length > MAX_IMAGE_BYTES) return null;
        return {
            mime_type: mimeType as AiAdminWebRecipeSearchImageDto["mime_type"],
            data_base64: encodeBase64(buffer),
        };
    } catch {
        return null;
    }
}

export async function searchWebRecipeDraft(
    userId: string,
    instruction: string,
): Promise<WebRecipeSearchResult> {
    const hit = await searchRecipeUrl(instruction);
    const html = await fetchUrlContent(hit.source_url);
    if (!html.trim()) {
        throw new ApplicationError(
            "UNPROCESSABLE_ENTITY",
            "Strona nie zawiera przepisu.",
        );
    }
    const draftResult = await generateRecipeDraft({
        userId,
        source: "text",
        text: `Źródło przepisu: ${hit.source_url}\n\n${
            extractTextFromHtml(html).slice(0, 50_000)
        }`,
        language: "pl",
    });
    if (!draftResult.success) {
        throw new ApplicationError(
            "UNPROCESSABLE_ENTITY",
            "Nie znaleziono wiarygodnego przepisu.",
        );
    }
    const imageUrl = selectRecipeImageUrl(html, hit.source_url);
    const sourceImage = imageUrl ? await downloadRecipeImage(imageUrl) : null;
    const warnings = sourceImage || !imageUrl
        ? []
        : ["Nie udało się dołączyć zdjęcia źródłowego."];
    return {
        draft: draftResult.data.draft,
        meta: {
            ...draftResult.data.meta,
            source_url: hit.source_url,
            warnings: [...draftResult.data.meta.warnings, ...warnings],
        },
        source_image: sourceImage,
    };
}
