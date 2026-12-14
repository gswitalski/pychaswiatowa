import { describe, expect, it } from 'vitest';
import { MAIN_NAVIGATION_ITEMS } from './ui.models';

describe('MAIN_NAVIGATION_ITEMS', () => {
    it('stawia książki kucharskie zaraz po odkrywaniu', () => {
        const labels = MAIN_NAVIGATION_ITEMS.map((item) => item.label);

        expect(labels[0]).toBe('Odkrywaj przepisy');
        expect(labels[1]).toBe('Książki kucharskie');
        expect(MAIN_NAVIGATION_ITEMS[1].route).toBe('/cookbooks');
        expect(MAIN_NAVIGATION_ITEMS[1].matchingRoutes).toEqual(['/cookbooks']);
    });
});
