/**
 * Recipes Edge Function
 * Main entry point for the /recipes endpoint.
 *
 * Endpoints:
 *
 * GET /functions/v1/recipes
 * Returns a paginated list of recipes for the authenticated user (page-based).
 * Query Parameters:
 * - page (integer, default: 1) - Page number
 * - limit (integer, default: 20, max: 100) - Items per page
 * - sort (string, e.g., 'name.asc', 'created_at.desc') - Sort field and direction
 * - view (string, default: 'owned') - 'owned' or 'my_recipes'
 * - filter[category_id] (integer) - Filter by category ID
 * - filter[tags] (string) - Comma-separated list of tag names
 * - filter[termorobot] (boolean) - Filter by termorobot flag
 * - search (string) - Full-text search query
 *
 * GET /functions/v1/recipes/feed
 * Returns a cursor-paginated list of recipes for the authenticated user (for infinite scroll).
 * Query Parameters:
 * - cursor (string, optional) - Opaque cursor token from previous response
 * - limit (integer, default: 12, max: 100) - Items per page
 * - sort (string, default: 'created_at.desc') - Sort field and direction
 * - view (string, default: 'owned') - 'owned' or 'my_recipes'
 * - filter[category_id] (integer) - Filter by category ID
 * - filter[tags] (string) - Comma-separated list of tag names
 * - filter[termorobot] (boolean) - Filter by termorobot flag
 * - search (string) - Full-text search query
 *
 * GET /functions/v1/recipes/recently-visited
 * Returns up to 4 recently visited and up to 4 most often visited recipes of the
 * authenticated user ({ recent, frequent }). No query parameters; Cache-Control: no-store.
 *
 * GET /functions/v1/recipes/{id}
 * Returns detailed information about a single recipe.
 * Response includes collection_ids array (user's collections that contain this recipe).
 * Optional query: record_visit=false skips recording the detail visit (PS-152).
 *
 * POST /functions/v1/recipes
 * Creates a new recipe for the authenticated user.
 * Request Body (JSON):
 * - name (string, required, 1-150 chars) - Recipe name
 * - description (string, optional) - Recipe description
 * - category_id (number, optional) - Category ID
 * - ingredients_raw (string, required) - Raw ingredients text
 * - steps_raw (string, required) - Raw steps text
 * - tags (string[], optional) - Array of tag names
 * - visibility (string, required) - Recipe visibility: PRIVATE, SHARED, or PUBLIC
 *
 * POST /functions/v1/recipes/import
 * Creates a new recipe from a raw text block for the authenticated user.
 * The server parses the text to extract the recipe name, ingredients, and steps.
 * Imported recipes are always set to PRIVATE visibility.
 * Expected format:
 * - Title: Line starting with `#` (required)
 * - Main sections: Lines starting with `##` (e.g., "## Składniki", "## Kroki")
 * - Subsections: Lines starting with `###` (headers within sections)
 * - Items: Lines starting with `-` (ingredients or steps)
 * Request Body (JSON):
 * - raw_text (string, required) - Raw text block containing the recipe
 *
 * POST /functions/v1/recipes/{id}/image
 * Uploads or replaces an image for an existing recipe.
 * Supports paste from clipboard and drag & drop scenarios.
 * Request Body (multipart/form-data):
 * - file (File, required) - Image file (PNG, JPEG, or WebP, max 10 MB)
 * Response (200 OK):
 * - id (number) - Recipe ID
 * - image_path (string) - Storage path of the uploaded image
 * - image_url (string, optional) - Public URL for immediate display
 *
 * DELETE /functions/v1/recipes/{id}/image
 * Removes the image from an existing recipe by setting image_path to NULL.
 * Also performs best-effort deletion of the image file from Storage.
 * Response (204 No Content):
 * - No response body
 *
 * PUT /functions/v1/recipes/{id}
 * Updates an existing recipe for the authenticated user.
 * Request Body (JSON) - all fields optional, at least one required:
 * - name (string, 1-150 chars) - Recipe name
 * - description (string, nullable) - Recipe description
 * - category_id (number, nullable) - Category ID
 * - ingredients_raw (string) - Raw ingredients text
 * - steps_raw (string) - Raw steps text
 * - tags (string[]) - Array of tag names (replaces all existing tags)
 * - visibility (string) - Recipe visibility: PRIVATE, SHARED, or PUBLIC
 * - image_path (string, nullable) - URL or storage path to recipe image
 *
 * PUT /functions/v1/recipes/{id}/collections
 * Atomically sets the target list of collections for a recipe (idempotent).
 * Request Body (JSON):
 * - collection_ids (number[]) - Array of collection IDs (can be empty to remove from all)
 * Response (200 OK):
 * - recipe_id (number) - Recipe ID
 * - collection_ids (number[]) - Final list of collection IDs (sorted)
 * - added_ids (number[]) - Collection IDs added in this operation
 * - removed_ids (number[]) - Collection IDs removed in this operation
 *
 * PUT /functions/v1/recipes/{id}/rating
 * Sets an authenticated user's rating (1-5) for a public recipe by another author.
 * Use `{ "rating": null }` to remove the caller's rating.
 *
 * PUT /functions/v1/recipes/{id}/note
 * Sets or removes the authenticated user's private note for an accessible recipe.
 * Use `{ "note": null }` (or an empty/whitespace-only note) to remove it.
 *
 * DELETE /functions/v1/recipes/{id}
 * Soft-deletes an existing recipe for the authenticated user.
 * Sets the deleted_at timestamp; the recipe remains in the database but is no longer accessible.
 */

import { recipesRouter } from './recipes.handlers.ts';
import { logger } from '../_shared/logger.ts';

/**
 * CORS headers for all responses.
 */
const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, X-Client-Info, Content-Type, apikey, x-client-info',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
};

/**
 * Adds CORS headers to the response.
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
 * Main request handler for the recipes function.
 */
Deno.serve(async (req: Request): Promise<Response> => {
    logger.info('Incoming request to /recipes', {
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
        // Route the request to the recipes router
        const response = await recipesRouter(req);

        // Add CORS headers to the response
        return addCorsHeaders(response);
    } catch (error) {
        logger.error('Unhandled error in recipes function', {
            error: error instanceof Error ? error.message : 'Unknown error',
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

