import { describe, expect, it } from 'vitest';
import { containsRecipeDietWarningText, shouldShowRecipeDietWarning } from './recipe-diet-warning';

describe('recipe diet warning matcher', () => {
    it.each([
        'CELIAKIA',
        'alergia',
        'bez   glutenu',
        'bez laktozy',
        'laktoza,',
        'cukrzycowy',
        'diabetyk',
    ])('matches %s', (value) => {
        expect(containsRecipeDietWarningText(value)).toBe(true);
    });

    it.each([
        'cukier',
        'gluten',
        'celiakii',
        'bezglutenowa',
        'alergiczny',
        'mąka',
        'wegetariański',
        'termorobot',
    ])('does not match %s', (value) => {
        expect(containsRecipeDietWarningText(value)).toBe(false);
    });

    it('combines variant name and remembered instruction', () => {
        expect(shouldShowRecipeDietWarning('Wegańska', 'proszę bez laktozy')).toBe(true);
        expect(shouldShowRecipeDietWarning('Wegańska', 'lżejsza wersja')).toBe(false);
    });
});
