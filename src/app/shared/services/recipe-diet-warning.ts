const DIET_WORDS = [
    'celiakia',
    'alergia',
    'laktoza',
    'cukrzyca',
    'bezglutenowy',
    'alergik',
    'cukrzycowy',
    'diabetyk',
];

const DIET_PHRASES = ['bez glutenu', 'bez laktozy'];

export function containsRecipeDietWarningText(value: string | null | undefined): boolean {
    const normalized = (value ?? '').toLocaleLowerCase('pl-PL').replace(/\s+/gu, ' ').trim();
    if (!normalized) {
        return false;
    }

    return DIET_WORDS.some((word) => new RegExp(`(^|[^\\p{L}\\p{N}_])${word}(?=$|[^\\p{L}\\p{N}_])`, 'u').test(normalized))
        || DIET_PHRASES.some((phrase) => {
            const pattern = phrase.replace(' ', '\\s+');
            return new RegExp(`(^|[^\\p{L}\\p{N}_])${pattern}(?=$|[^\\p{L}\\p{N}_])`, 'u').test(normalized);
        });
}

export function shouldShowRecipeDietWarning(
    variantName: string | null | undefined,
    instruction: string | null | undefined,
): boolean {
    return containsRecipeDietWarningText(variantName) || containsRecipeDietWarningText(instruction);
}
