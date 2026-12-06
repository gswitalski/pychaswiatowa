import { assertEquals } from 'jsr:@std/assert@1';
import { selectTryRandomRecipes, type TryRandomCandidate } from './try-random.ts';
import { parseTryRandomRecipesQuery } from './public.handlers.ts';

function candidate(
    id: number,
    family: string | null,
    overrides: Partial<TryRandomCandidate> = {},
): TryRandomCandidate {
    return {
        id,
        user_id: overrides.user_id ?? 'owner',
        name: overrides.name ?? `Recipe ${id}`,
        recipe_family_id: family,
        variant_name: overrides.variant_name ?? null,
        is_default: overrides.is_default ?? true,
        sort_order: overrides.sort_order ?? 0,
        created_at: overrides.created_at ?? '2026-01-01',
        matches: true,
    };
}

Deno.test('try-random limits to eight unique families and prefers default representative', () => {
    const candidates = Array.from({ length: 8 }, (_, index) => candidate(index + 1, `family-${index + 1}`));
    candidates.push(candidate(99, 'family-1', { is_default: false, sort_order: 2 }));

    const result = selectTryRandomRecipes(candidates, { limit: 8, random: () => 0 });

    assertEquals(result.rows.length, 8);
    assertEquals(new Set(result.rows.map((row) => row.recipe_family_id)).size, 8);
    assertEquals(result.rows.some((row) => row.id === 1), true);
    assertEquals(result.rows.some((row) => row.id === 99), false);
});

Deno.test('try-random excludes a whole family by any variant ID', () => {
    const result = selectTryRandomRecipes([
        candidate(1, 'family-a'),
        candidate(2, 'family-a', { is_default: false }),
        candidate(3, 'family-b'),
    ], { limit: 8, excludeIds: [2], random: () => 0 });

    assertEquals(result.rows.map((row) => row.id), [3]);
});

Deno.test('try-random keeps want-to-try candidates and separates same names by owner family', () => {
    const result = selectTryRandomRecipes([
        candidate(1, null, { name: 'Soup', user_id: 'owner-a' }),
        candidate(2, null, { name: 'Soup', user_id: 'owner-b' }),
    ], { limit: 8, random: () => 0 });

    assertEquals(result.rows.length, 2);
    assertEquals(new Set(result.rows.map((row) => row.id)), new Set([1, 2]));
});

Deno.test('try-random keeps rows that have no search-match flag', () => {
    const result = selectTryRandomRecipes([
        candidate(1, 'family-a', { matches: false }),
    ], { limit: 8, random: () => 0 });

    assertEquals(result.rows.map((row) => row.id), [1]);
});

Deno.test('try-random returns an empty selection for an empty pool', () => {
    assertEquals(selectTryRandomRecipes([], { limit: 8 }), { rows: [], groups: [] });
});

Deno.test('try-random query defaults and rejects invalid or duplicate IDs', () => {
    assertEquals(parseTryRandomRecipesQuery({ exclude_ids: [] }), {
        limit: 8,
        excludeIds: [],
    });
    assertEquals(parseTryRandomRecipesQuery({
        limit: '2',
        exclude_ids: ['7', '16'],
    }), {
        limit: 2,
        excludeIds: [7, 16],
    });

    let duplicateRejected = false;
    try {
        parseTryRandomRecipesQuery({ exclude_ids: ['7', '7'] });
    } catch {
        duplicateRejected = true;
    }
    assertEquals(duplicateRejected, true);
});
