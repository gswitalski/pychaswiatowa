import {
    groupRecipeListCandidates,
    type GroupedRecipeListItem,
    type RecipeListCandidate,
} from '../_shared/recipe-list-grouping.ts';

export interface TryRandomCandidate extends RecipeListCandidate {
    user_id: string;
}

export interface TryRandomSelection {
    rows: TryRandomCandidate[];
    groups: GroupedRecipeListItem[];
}

function familyKey(candidate: Pick<TryRandomCandidate, 'id' | 'recipe_family_id'>): string {
    return candidate.recipe_family_id ?? `recipe:${candidate.id}`;
}

function shuffle<T>(items: T[], random: () => number): T[] {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(random() * (index + 1));
        [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
    }
    return result;
}

export function selectTryRandomRecipes(
    candidates: TryRandomCandidate[],
    options: {
        limit: number;
        excludeIds?: number[];
        excludedRecipeIds?: Set<number>;
        random?: () => number;
    },
): TryRandomSelection {
    const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
    const excludedFamilies = new Set<string>();

    for (const recipeId of options.excludeIds ?? []) {
        const candidate = byId.get(recipeId);
        if (candidate) {
            excludedFamilies.add(familyKey(candidate));
        }
    }

    for (const recipeId of options.excludedRecipeIds ?? []) {
        const candidate = byId.get(recipeId);
        if (candidate) {
            excludedFamilies.add(familyKey(candidate));
        }
    }

    const groups = groupRecipeListCandidates(
        candidates
            .filter((candidate) => !excludedFamilies.has(familyKey(candidate)))
            .map(({ user_id: _userId, ...candidate }) => ({
                ...candidate,
                matches: true,
            })),
    );
    const selectedGroups = shuffle(groups, options.random ?? Math.random).slice(0, options.limit);
    const rowById = new Map(candidates.map((candidate) => [candidate.id, candidate]));

    return {
        groups: selectedGroups,
        rows: selectedGroups
            .map((group) => rowById.get(group.representative.id))
            .filter((row): row is TryRandomCandidate => row !== undefined),
    };
}
