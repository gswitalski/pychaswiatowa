import { assertEquals } from 'https://deno.land/std@0.224.0/assert/assert_equals.ts';
import {
    AiRecipeCorrectIdSchema,
    AiRecipeCorrectRequestSchema,
    AiRecipeDraftLlmResponseSchema,
    AiRecipeDraftRequestSchema,
    AiRecipeImageRequestSchema,
    MAX_RECIPE_DESCRIPTION_LENGTH,
} from './ai.types.ts';

function createValidImageRequest(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        recipe: {
            name: 'Sernik klasyczny',
            description: 'Kremowy sernik na spodzie z herbatników.',
            ingredients: [{ type: 'item', content: '500 g twarogu' }],
            steps: [{ type: 'item', content: 'Wymieszać składniki' }],
            tags: ['deser'],
        },
        output: {
            mime_type: 'image/webp',
            width: 1024,
            height: 1024,
        },
        mode: 'auto',
        output_format: 'pycha_recipe_image_v1',
        language: 'pl',
        ...overrides,
    };
}

Deno.test('AiRecipeImageRequestSchema: payload bez recipe.id przechodzi walidację', () => {
    const payload = createValidImageRequest();
    const result = AiRecipeImageRequestSchema.safeParse(payload);

    assertEquals(result.success, true);
});

Deno.test('AiRecipeImageRequestSchema: storage_path bez recipe.id zwraca błąd walidacji', () => {
    const payload = createValidImageRequest({
        reference_image: {
            source: 'storage_path',
            image_path: 'user-1/recipes/123/cover.webp',
        },
    });

    const result = AiRecipeImageRequestSchema.safeParse(payload);

    assertEquals(result.success, false);
    if (!result.success) {
        const hasExpectedMessage = result.error.errors.some(
            (error) => error.message.includes('storage_path') && error.message.includes('recipe.id'),
        );
        assertEquals(hasExpectedMessage, true);
    }
});

Deno.test('AiRecipeImageRequestSchema: mode=with_reference bez reference_image zwraca błąd', () => {
    const payload = createValidImageRequest({
        mode: 'with_reference',
    });

    const result = AiRecipeImageRequestSchema.safeParse(payload);

    assertEquals(result.success, false);
    if (!result.success) {
        const hasExpectedMessage = result.error.errors.some(
            (error) => error.message.includes('reference_image') && error.message.includes('with_reference'),
        );
        assertEquals(hasExpectedMessage, true);
    }
});

Deno.test('AiRecipeImageRequestSchema: długi opis jest obcinany zamiast odrzucany', () => {
    const longDescription = 'a'.repeat(MAX_RECIPE_DESCRIPTION_LENGTH + 100);
    const payload = createValidImageRequest({
        recipe: {
            name: 'Sernik klasyczny',
            description: longDescription,
            ingredients: [{ type: 'item', content: '500 g twarogu' }],
            steps: [{ type: 'item', content: 'Wymieszać składniki' }],
            tags: ['deser'],
        },
    });

    const result = AiRecipeImageRequestSchema.safeParse(payload);

    assertEquals(result.success, true);
    if (result.success) {
        assertEquals(result.data.recipe.description?.length, MAX_RECIPE_DESCRIPTION_LENGTH);
    }
});

Deno.test('AiRecipeImageRequestSchema: prompt_hint powyżej limitu zwraca błąd', () => {
    const payload = createValidImageRequest({
        prompt_hint: 'x'.repeat(401),
    });

    const result = AiRecipeImageRequestSchema.safeParse(payload);

    assertEquals(result.success, false);
    if (!result.success) {
        const hasPromptHintError = result.error.errors.some(
            (error) => error.path.includes('prompt_hint'),
        );
        assertEquals(hasPromptHintError, true);
    }
});

Deno.test('AiRecipeDraftRequestSchema: akceptuje źródło URL', () => {
    const result = AiRecipeDraftRequestSchema.safeParse({
        source: 'url',
        url: 'https://example.com/przepis',
        output_format: 'pycha_recipe_draft_v1',
        language: 'pl',
    });

    assertEquals(result.success, true);
});

Deno.test('AiRecipeDraftRequestSchema: waliduje instrukcję wariantu po trimie', () => {
    const result = AiRecipeDraftRequestSchema.safeParse({
        source: 'variant_instruction',
        recipe_id: 42,
        instruction: '  wersja bez cebuli  ',
        output_format: 'pycha_recipe_draft_v1',
    });
    assertEquals(result.success, true);
    if (result.success && result.data.source === 'variant_instruction') {
        assertEquals(result.data.instruction, 'wersja bez cebuli');
    }
});

Deno.test('AiRecipeDraftRequestSchema: odrzuca niepoprawne instrukcje i recipe_id', () => {
    for (const instruction of ['', '  ab ', '123', '!@#', 'a'.repeat(501)]) {
        assertEquals(AiRecipeDraftRequestSchema.safeParse({
            source: 'variant_instruction',
            recipe_id: 1,
            instruction,
            output_format: 'pycha_recipe_draft_v1',
        }).success, false);
    }
    assertEquals(AiRecipeDraftRequestSchema.safeParse({
        source: 'variant_instruction',
        recipe_id: 0,
        instruction: 'bez cebuli',
        output_format: 'pycha_recipe_draft_v1',
    }).success, false);
});

Deno.test('AiRecipeDraftRequestSchema: odrzuca niedozwolony schemat URL', () => {
    const result = AiRecipeDraftRequestSchema.safeParse({
        source: 'url',
        url: 'ftp://example.com/przepis',
        output_format: 'pycha_recipe_draft_v1',
    });

    assertEquals(result.success, false);
});

function createDraftImage(): Record<string, string> {
    return { mime_type: 'image/png', data_base64: 'YQ==' };
}

Deno.test('AiRecipeDraftRequestSchema: obsługuje nowe i stare pole obrazu', () => {
    const base = { source: 'image', output_format: 'pycha_recipe_draft_v1' };
    assertEquals(AiRecipeDraftRequestSchema.safeParse({ ...base, image: createDraftImage() }).success, true);
    assertEquals(AiRecipeDraftRequestSchema.safeParse({
        ...base,
        images: Array.from({ length: 5 }, createDraftImage),
    }).success, true);
    const both = AiRecipeDraftRequestSchema.safeParse({
        ...base,
        image: createDraftImage(),
        images: [createDraftImage()],
    });
    assertEquals(both.success, false);
    if (!both.success) assertEquals(both.error.errors.some((error) => error.path.join('.') === 'image'), true);
});

Deno.test('AiRecipeDraftRequestSchema: trimuje opcjonalną wskazówkę obrazu i odrzuca zbyt długą', () => {
    const base = { source: 'image', output_format: 'pycha_recipe_draft_v1', image: createDraftImage() };
    const withHint = AiRecipeDraftRequestSchema.safeParse({
        ...base,
        text: '  Przepis widoczny na zdjęciu  ',
    });
    assertEquals(withHint.success, true);
    if (withHint.success && withHint.data.source === 'image') {
        assertEquals(withHint.data.text, 'Przepis widoczny na zdjęciu');
    }

    const blankHint = AiRecipeDraftRequestSchema.safeParse({ ...base, text: '   ' });
    assertEquals(blankHint.success, true);
    if (blankHint.success && blankHint.data.source === 'image') {
        assertEquals(blankHint.data.text, undefined);
    }

    assertEquals(
        AiRecipeDraftRequestSchema.safeParse({
            ...base,
            text: 'x'.repeat(50_001),
        }).success,
        false,
    );
});

Deno.test('AiRecipeDraftRequestSchema: waliduje listę zdjęć i zabrania jej dla innych źródeł', () => {
    const base = { source: 'image', output_format: 'pycha_recipe_draft_v1' };
    const empty = AiRecipeDraftRequestSchema.safeParse({ ...base, images: [] });
    const tooMany = AiRecipeDraftRequestSchema.safeParse({
        ...base,
        images: Array.from({ length: 6 }, createDraftImage),
    });
    const invalidMime = AiRecipeDraftRequestSchema.safeParse({
        ...base,
        images: [createDraftImage(), { mime_type: 'image/gif', data_base64: 'YQ==' }],
    });
    assertEquals(empty.success, false);
    assertEquals(tooMany.success, false);
    assertEquals(invalidMime.success, false);
    if (!invalidMime.success) {
        assertEquals(invalidMime.error.errors.some((error) => error.path.join('.') === 'images.1.mime_type'), true);
    }
    assertEquals(AiRecipeDraftRequestSchema.safeParse({
        source: 'text',
        text: 'Przepis',
        images: [createDraftImage()],
        output_format: 'pycha_recipe_draft_v1',
    }).success, false);
});

function createValidDraft(overrides: Record<string, unknown> = {}): Record<string, unknown> {
    return {
        name: 'Sernik klasyczny',
        description: null,
        ingredients_raw: '500 g twarogu',
        steps_raw: 'Wymieszać składniki',
        category_name: 'Deser',
        tags: ['sernik'],
        ...overrides,
    };
}

Deno.test('AiRecipeDraftLlmResponseSchema: akceptuje dowolne surowe wartości metadanych', () => {
    const result = AiRecipeDraftLlmResponseSchema.safeParse({
        is_valid_recipe: true,
        draft: createValidDraft({
            servings: 150,
            prep_time_minutes: '90',
            total_time_minutes: null,
            diet_type: 'UNKNOWN',
            cuisine: { unexpected: true },
            difficulty: false,
            is_termorobot: 1,
            is_grill: 'tak',
        }),
        meta: {
            confidence: 0.8,
            warnings: [],
        },
    });

    assertEquals(result.success, true);
});

Deno.test('AiRecipeDraftLlmResponseSchema: akceptuje draft bez metadanych', () => {
    const result = AiRecipeDraftLlmResponseSchema.safeParse({
        is_valid_recipe: true,
        draft: createValidDraft(),
        meta: {
            confidence: 0.8,
            warnings: [],
        },
    });

    assertEquals(result.success, true);
});

Deno.test('AiRecipeDraftLlmResponseSchema: nadal odrzuca brak wymaganej treści', () => {
    for (const missingField of ['name', 'ingredients_raw', 'steps_raw']) {
        const draft = createValidDraft();
        delete draft[missingField];

        const result = AiRecipeDraftLlmResponseSchema.safeParse({
            is_valid_recipe: true,
            draft,
            meta: {
                confidence: 0.8,
                warnings: [],
            },
        });

        assertEquals(result.success, false);
    }
});

Deno.test('AiRecipeCorrectIdSchema: akceptuje dodatnią liczbę całkowitą', () => {
    const result = AiRecipeCorrectIdSchema.safeParse('42');
    assertEquals(result.success, true);
    if (result.success) {
        assertEquals(result.data, 42);
    }
});

Deno.test('AiRecipeCorrectIdSchema: odrzuca złe id', () => {
    for (const value of ['0', '-1', '1.5', 'abc', '', '01']) {
        assertEquals(AiRecipeCorrectIdSchema.safeParse(value).success, false);
    }
});

Deno.test('AiRecipeCorrectRequestSchema: akceptuje puste body i opcjonalny language', () => {
    assertEquals(AiRecipeCorrectRequestSchema.safeParse({}).success, true);
    const withLanguage = AiRecipeCorrectRequestSchema.safeParse({ language: 'pl' });
    assertEquals(withLanguage.success, true);
    if (withLanguage.success) {
        assertEquals(withLanguage.data.language, 'pl');
    }
});

Deno.test('AiRecipeCorrectRequestSchema: ignoruje treść przepisu z klienta i odrzuca zły language', () => {
    const stripped = AiRecipeCorrectRequestSchema.safeParse({
        language: 'pl',
        name: 'Nie z klienta',
        ingredients_raw: 'mąka',
    });
    assertEquals(stripped.success, true);
    if (stripped.success) {
        assertEquals('name' in stripped.data, false);
        assertEquals('ingredients_raw' in stripped.data, false);
    }
    assertEquals(AiRecipeCorrectRequestSchema.safeParse({ language: 1 }).success, false);
});

Deno.test('AiRecipeDraftRequestSchema: source variant_instruction zostaje bez zmian kontraktu', () => {
    const result = AiRecipeDraftRequestSchema.safeParse({
        source: 'variant_instruction',
        recipe_id: 7,
        instruction: 'wersja bez cebuli',
        output_format: 'pycha_recipe_draft_v1',
    });
    assertEquals(result.success, true);
});
