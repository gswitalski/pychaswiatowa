import { assertEquals } from 'https://deno.land/std@0.224.0/assert/assert_equals.ts';
import {
    expandUnicodeFractionsInIngredientText,
    generateNormalizedIngredients,
    getNormalizedIngredientsSystemPrompt,
    NORMALIZED_INGREDIENT_UNITS,
} from './normalized-ingredients.ts';

Deno.test('getNormalizedIngredientsSystemPrompt: wymienia ułamki Unicode i przykłady dziesiętne (PS-184)', () => {
    const prompt = getNormalizedIngredientsSystemPrompt([...NORMALIZED_INGREDIENT_UNITS], 'pl');

    for (const fragment of ['½', '¼', '¾', '1½', '1¼', '1¾', '1 ½', '0.5', '0.25', '0.75', '1.5']) {
        assertEquals(prompt.includes(fragment), true);
    }

    assertEquals(prompt.includes('"½ łyżeczki soli"'), true);
    assertEquals(prompt.includes('{ "amount": 0.5, "unit": "łyżeczka", "name": "sól" }'), true);
    assertEquals(prompt.includes('"1½ łyżki oleju"'), true);
    assertEquals(prompt.includes('{ "amount": 1.5, "unit": "łyżka", "name": "olej" }'), true);
    assertEquals(prompt.includes('nie zamieniaj ich na ml'), true);
});

Deno.test('expandUnicodeFractionsInIngredientText: zamienia ½, ¼, ¾ i liczby mieszane na zapis dziesiętny', () => {
    assertEquals(
        expandUnicodeFractionsInIngredientText('½ łyżeczki soli').includes('0.5'),
        true,
    );
    assertEquals(expandUnicodeFractionsInIngredientText('½ łyżeczki soli'), '0.5 łyżeczki soli');
    assertEquals(expandUnicodeFractionsInIngredientText('1½ łyżki'), '1.5 łyżki');
    assertEquals(expandUnicodeFractionsInIngredientText('1 ½ łyżki oleju'), '1.5 łyżki oleju');
    assertEquals(expandUnicodeFractionsInIngredientText('¼'), '0.25');
    assertEquals(expandUnicodeFractionsInIngredientText('¾'), '0.75');
    assertEquals(expandUnicodeFractionsInIngredientText('1¼ łyżeczki'), '1.25 łyżeczki');
    assertEquals(expandUnicodeFractionsInIngredientText('1¾ łyżki'), '1.75 łyżki');
    assertEquals(expandUnicodeFractionsInIngredientText('2 łyżki cukru'), '2 łyżki cukru');
});

Deno.test({
    name: 'generateNormalizedIngredients: wysyła do modelu ilość po zamianie ½ na 0.5',
    permissions: { env: true },
    fn: async () => {
        const originalFetch = globalThis.fetch;
        const originalApiKey = Deno.env.get('OPENAI_API_KEY');
        const requests: Array<Record<string, unknown>> = [];

        Deno.env.set('OPENAI_API_KEY', 'test');
        globalThis.fetch = ((_input: RequestInfo | URL, init?: RequestInit) => {
            if (init?.body) {
                requests.push(JSON.parse(String(init.body)) as Record<string, unknown>);
            }
            return Promise.resolve(
                new Response(
                    JSON.stringify({
                        choices: [{
                            message: {
                                content: JSON.stringify({
                                    normalized_ingredients: [
                                        { amount: 0.5, unit: 'łyżeczka', name: 'sól' },
                                    ],
                                    meta: { confidence: 0.9, warnings: [] },
                                }),
                            },
                        }],
                    }),
                    {
                        status: 200,
                        headers: { 'Content-Type': 'application/json' },
                    },
                ),
            );
        }) as typeof fetch;

        try {
            const result = await generateNormalizedIngredients({
                userId: '5fb3646f-8980-4afb-aeb1-8a4e5fa58212',
                recipeId: 184,
                ingredientItems: [{ type: 'item', content: '½ łyżeczki soli' }],
                allowedUnits: [...NORMALIZED_INGREDIENT_UNITS],
                language: 'pl',
            });

            assertEquals(result.success, true);
            if (!result.success) {
                return;
            }
            assertEquals(result.data.normalized_ingredients[0], {
                amount: 0.5,
                unit: 'łyżeczka',
                name: 'sól',
            });

            const messages = requests[0]?.messages as Array<{ role: string; content: string }>;
            const userMessage = messages.find((message) => message.role === 'user')?.content ?? '';
            assertEquals(userMessage.includes('0.5'), true);
            assertEquals(userMessage.includes('½'), false);
        } finally {
            globalThis.fetch = originalFetch;
            if (originalApiKey === undefined) {
                Deno.env.delete('OPENAI_API_KEY');
            } else {
                Deno.env.set('OPENAI_API_KEY', originalApiKey);
            }
        }
    },
});
