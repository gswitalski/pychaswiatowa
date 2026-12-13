import { logger } from './logger.ts';
import type { TypedSupabaseClient } from './supabase-client.ts';

/**
 * Zwraca `false` tylko dla dokładnie `?record_visit=false`.
 * Brak parametru lub inna wartość oznacza zapis wejścia jak dotychczas.
 * Parametr może wyłącznie pominąć wpis własnego wejścia — nie daje uprawnień.
 */
export function shouldRecordRecipeDetailVisit(req: Request): boolean {
    return new URL(req.url).searchParams.get('record_visit') !== 'false';
}

export async function recordRecipeDetailVisit(
    client: TypedSupabaseClient,
    recipeId: number,
    userId?: string | null,
): Promise<void> {
    const visitorKind = userId ? 'user' : 'guest';
    try {
        const { error } = await client.from('recipe_detail_visits').insert({
            recipe_id: recipeId,
            visitor_user_id: userId ?? null,
            visitor_kind: visitorKind,
        });

        if (error) {
            logger.error('Failed to record recipe detail visit', {
                recipeId,
                visitorKind,
                errorCode: error.code,
                errorMessage: error.message,
            });
        }
    } catch (error) {
        logger.error('Unexpected error while recording recipe detail visit', {
            recipeId,
            visitorKind,
            error: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}

/**
 * Zapisuje wejście na szczegóły przepisu, chyba że żądanie ma `?record_visit=false`.
 * Wywołanie jest `await`-owane przez handlery, więc wpis powstaje przed odpowiedzią
 * (PS-152 kryterium 11). Błędy (także tworzenia klienta) są logowane i połykane.
 */
export async function recordRecipeDetailVisitIfRequested(
    req: Request,
    getClient: () => TypedSupabaseClient,
    recipeId: number,
    userId?: string | null,
): Promise<void> {
    if (!shouldRecordRecipeDetailVisit(req)) {
        return;
    }

    try {
        await recordRecipeDetailVisit(getClient(), recipeId, userId);
    } catch (error) {
        logger.error('Failed to initialize recipe detail visit recording', {
            recipeId,
            error: error instanceof Error ? error.message : 'Unknown error',
        });
    }
}