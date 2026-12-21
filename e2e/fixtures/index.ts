import { test as base, expect, type Browser, type Page, type TestInfo } from '@playwright/test';
import {
    authStatePath,
    credentialKeys,
    hasAuthState,
    type Role,
} from '../support/env';
import {
    describeViolations,
    installExternalGuard,
    type ExternalCallViolation,
} from '../support/stubs';
import { TestData } from '../support/test-data';

/**
 * Wspólne fixtures testów E2E PychaŚwiatowa.
 *
 * - `page` — gość (bez sesji),
 * - `userPage` / `premiumPage` / `adminPage` — zalogowana rola (sesja z projektu `setup`),
 *   każda w osobnym kontekście, więc jeden test może porównać dwie role,
 * - `testData` — dane tworzone przez API i sprzątane po teście,
 * - strażnik usług zewnętrznych (auto) — oblewa test, gdy wyszło niezastubowane
 *   wywołanie AI, Stripe lub Google (zob. `support/stubs.ts`).
 */

interface Fixtures {
    userPage: Page;
    premiumPage: Page;
    adminPage: Page;
    testData: TestData;
    externalViolations: ExternalCallViolation[];
}

async function openRolePage(
    role: Role,
    browser: Browser,
    baseURL: string | undefined,
    testInfo: TestInfo,
    violations: ExternalCallViolation[],
    use: (page: Page) => Promise<void>,
): Promise<void> {
    testInfo.skip(
        !hasAuthState(role),
        `Brak sesji roli ${role}. Uzupełnij ${credentialKeys(role)} w .env.local i uruchom projekt setup.`,
    );

    // Opcje urządzenia (viewport, mobile) dziedziczymy z projektu Playwright.
    const { viewport, isMobile, hasTouch, deviceScaleFactor, userAgent } = testInfo.project.use;
    const context = await browser.newContext({
        baseURL,
        storageState: authStatePath(role),
        viewport,
        isMobile,
        hasTouch,
        deviceScaleFactor,
        userAgent,
    });
    await installExternalGuard(context, violations);
    const page = await context.newPage();
    try {
        await use(page);
    } finally {
        await context.close();
    }
}

export const test = base.extend<Fixtures>({
    externalViolations: [
        async ({}, use) => {
            const violations: ExternalCallViolation[] = [];
            await use(violations);
            if (violations.length > 0) {
                throw new Error(describeViolations(violations));
            }
        },
        { auto: true },
    ],

    context: async ({ context, externalViolations }, use) => {
        await installExternalGuard(context, externalViolations);
        await use(context);
    },

    testData: async ({}, use) => {
        const data = new TestData();
        await use(data);
        await data.cleanup();
    },

    userPage: async ({ browser, baseURL, externalViolations }, use, testInfo) =>
        openRolePage('user', browser, baseURL, testInfo, externalViolations, use),

    premiumPage: async ({ browser, baseURL, externalViolations }, use, testInfo) =>
        openRolePage('premium', browser, baseURL, testInfo, externalViolations, use),

    adminPage: async ({ browser, baseURL, externalViolations }, use, testInfo) =>
        openRolePage('admin', browser, baseURL, testInfo, externalViolations, use),
});

export { expect };
