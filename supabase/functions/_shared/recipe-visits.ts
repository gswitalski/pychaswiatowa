import { logger } from './logger.ts';
import type { TypedSupabaseClient } from './supabase-client.ts';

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
