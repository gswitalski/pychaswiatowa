import { defineConfig, devices } from '@playwright/test';
import { getBaseUrl, loadLocalEnv } from './e2e/support/env';

/**
 * Konfiguracja Playwright dla testów E2E aplikacji PychaŚwiatowa.
 * Dokumentacja i konwencje: e2e/README.md, docs/results/e2e/e2e-strategy.md.
 *
 * Układ:
 * - projekt `setup` loguje role (user/premium/admin) i zapisuje sesje,
 * - `chromium-desktop` uruchamia wszystkie specy (poza `@mobile-only`),
 * - `chromium-mobile` uruchamia tylko testy z tagiem `@mobile` / `@mobile-only`.
 *
 * Tagi w tytułach testów: `@smoke`, `@mobile`, `@mobile-only`, `@PS-{N}`.
 */
loadLocalEnv();

const isCI = Boolean(process.env['CI']);
const baseURL = getBaseUrl();

export default defineConfig({
    testDir: './e2e',
    // Artefakty (trace, wideo) w podkatalogu: raport JSON obok nie jest czyszczony przez Playwright.
    outputDir: './test-results/artifacts',

    timeout: 30 * 1000,
    expect: { timeout: 10 * 1000 },

    // Testy w jednym pliku idą po kolei (dzielą konto roli); pliki biegną równolegle.
    fullyParallel: false,
    forbidOnly: isCI,
    retries: isCI ? 2 : 0,
    workers: isCI ? 2 : undefined,

    reporter: [
        ['list'],
        ['html', { open: 'never' }],
        ['json', { outputFile: 'test-results/results.json' }],
        ...(isCI ? ([['github']] as const) : []),
    ],

    use: {
        baseURL,
        locale: 'pl-PL',
        timezoneId: 'Europe/Warsaw',
        trace: isCI ? 'on-first-retry' : 'retain-on-failure',
        screenshot: 'only-on-failure',
        video: 'retain-on-failure',
    },

    projects: [
        {
            name: 'setup',
            testDir: './e2e/setup',
            testMatch: /.*\.setup\.ts/,
            use: { ...devices['Desktop Chrome'] },
        },
        {
            name: 'chromium-desktop',
            testDir: './e2e/specs',
            grepInvert: /@mobile-only/,
            use: { ...devices['Desktop Chrome'] },
            dependencies: ['setup'],
        },
        {
            // Emulacja urządzenia mobilnego w Chromium (bez dodatkowych przeglądarek).
            name: 'chromium-mobile',
            testDir: './e2e/specs',
            grep: /@mobile/,
            use: { ...devices['Pixel 7'] },
            dependencies: ['setup'],
        },
    ],

    webServer: {
        command: 'npm start',
        url: baseURL,
        reuseExistingServer: !isCI,
        timeout: 180 * 1000,
    },
});
