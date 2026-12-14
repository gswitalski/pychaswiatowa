import { assertEquals } from 'jsr:@std/assert@1';
import {
    groupRecipeListCandidates,
} from '../_shared/recipe-list-grouping.ts';
import {
    mapPublicCookbookRecipes,
    qualifyPublicCookbook,
} from './public.service.ts';

Deno.test('public list groups visible variants before page slicing', () => {
    const groups = groupRecipeListCandidates([
        {
            id: 14, name: 'Lasagne', recipe_family_id: 'family-public', variant_name: 'Keto',
            is_default: false, sort_order: 3, created_at: '2026-01-04', matches: true,
        },
        {
            id: 11, name: 'Lasagne', recipe_family_id: 'family-public', variant_name: 'Klasyczna',
            is_default: true, sort_order: 0, created_at: '2026-01-01', matches: true,
        },
        {
            id: 12, name: 'Lasagne', recipe_family_id: 'family-public', variant_name: 'Wegetariańska',
            is_default: false, sort_order: 1, created_at: '2026-01-02', matches: true,
        },
        {
            id: 13, name: 'Lasagne', recipe_family_id: 'family-public', variant_name: 'Bezglutenowa',
            is_default: false, sort_order: 2, created_at: '2026-01-03', matches: true,
        },
    ]);

    assertEquals(groups.length, 1);
    assertEquals(groups[0].representative.id, 11);
    assertEquals(groups[0].active_variant_count, 4);
    assertEquals(groups[0].matching_variant_names, ['Klasyczna', 'Wegetariańska', 'Bezglutenowa', 'Keto']);
    assertEquals(groups[0].matching_variant_overflow, 0);
});

Deno.test('public cookbook qualification keeps published books without promotion or cover', () => {
    const base = {
        id: 1,
        title: 'Książka',
        subtitle: '',
        description: '',
        title_color: '#000',
        cover_image_path: '  cover.jpg  ',
        is_published: true,
        is_promoted: true,
    };

    assertEquals(qualifyPublicCookbook(base)?.cover_image_path, 'cover.jpg');
    assertEquals(qualifyPublicCookbook({ ...base, is_published: false }), null);
    assertEquals(qualifyPublicCookbook({ ...base, is_promoted: false })?.id, 1);
    assertEquals(qualifyPublicCookbook({ ...base, cover_image_path: null })?.cover_image_path, '');
    assertEquals(qualifyPublicCookbook({ ...base, cover_image_path: '   ' })?.cover_image_path, '');
});

Deno.test('public cookbook maps only visible relations and preserves position order', () => {
    const result = mapPublicCookbookRecipes({
        relations: [
            { position: 2, recipe_id: 20 },
            { position: 1, recipe_id: 10 },
            { position: 1, recipe_id: 11 },
        ],
        recipes: [
            {
                id: 20, user_id: 'owner', name: 'Druga', image_path: null,
                category_id: null, category_name: null, recipe_family_id: 'f',
                variant_name: 'Wegańska', active_variant_count: 2,
                is_termorobot: false, is_grill: true, is_air_fryer: false,
            },
            {
                id: 10, user_id: 'other', name: 'Pierwsza', image_path: 'a.jpg',
                category_id: 3, category_name: 'Zupy', recipe_family_id: 'g',
                variant_name: 'Podstawowa', active_variant_count: 1,
                is_termorobot: true, is_grill: false, is_air_fryer: true,
            },
        ],
        authors: new Map([
            ['owner', { id: 'owner', username: 'autor' }],
            ['other', { id: 'other', username: 'inny' }],
        ]),
        collectionRecipeIds: new Set([10]),
        favoriteRecipeIds: new Set([20]),
        userId: 'owner',
    });

    assertEquals(result.map((recipe) => recipe.id), [10, 20]);
    assertEquals(result[0].variant_name, null);
    assertEquals(result[0].in_my_collections, true);
    assertEquals(result[0].is_owner, false);
    assertEquals(result[1].variant_name, 'Wegańska');
    assertEquals(result[1].in_my_collections, false);
    assertEquals(result[1].is_favorite, true);
});
