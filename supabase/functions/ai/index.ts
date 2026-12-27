/**
 * AI Edge Function
 * Main entry point for the /ai endpoint.
 *
 * Supported endpoints:
 * - GET /functions/v1/ai/credits - Get the current user's AI credit balance
 * - POST /functions/v1/ai/recipes/draft - Generate recipe draft from text or image using AI
 * - POST /functions/v1/ai/recipes/{id}/correct - Editorial correction of a saved recipe variant
 * - POST /functions/v1/ai/recipes/image - Generate preview image of a recipe dish (premium feature)
 * - POST /functions/v1/ai/recipes/normalized-ingredients - Normalize ingredients for shopping lists
 */

import { aiRouter } from './ai.handlers.ts';
import { logger } from '../_shared/logger.ts';

/**
 * CORS headers for all responses.
 */
const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, X-Client-Info, Content-Type, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

/**
 * Adds CORS headers to the response.
 *
 * @param response - The original response
 * @returns New response with CORS headers added
 */
function addCorsHeaders(response: Response): Response {
    const newHeaders = new Headers(response.headers);
    Object.entries(corsHeaders).forEach(([key, value]) => {
        newHeaders.set(key, value);
    });
    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers: newHeaders,
    });
}

/**
 * Main request handler for the AI function.
 */
Deno.serve(async (req: Request): Promise<Response> => {
    logger.info('Incoming request to /ai', {
        method: req.method,
        url: req.url,
    });

    // Handle CORS preflight requests
    if (req.method === 'OPTIONS') {
        return new Response(null, {
            status: 204,
            headers: corsHeaders,
        });
    }

    try {
        // Route the request to the AI router
        const response = await aiRouter(req);

        // Add CORS headers to the response
        return addCorsHeaders(response);
    } catch (error) {
        logger.error('Unhandled error in AI function', {
            error: error instanceof Error ? error.message : 'Unknown error',
            stack: error instanceof Error ? error.stack : undefined,
        });

        return addCorsHeaders(
            new Response(
                JSON.stringify({
                    code: 'INTERNAL_ERROR',
                    message: 'An unexpected error occurred',
                }),
                {
                    status: 500,
                    headers: { 'Content-Type': 'application/json' },
                }
            )
        );
    }
});

