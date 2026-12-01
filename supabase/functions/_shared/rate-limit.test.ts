import { assertEquals } from 'https://deno.land/std@0.224.0/assert/assert_equals.ts';
import type { TypedSupabaseClient } from './supabase-client.ts';
import { checkAiImageRateLimit, checkAiImageRateLimitWithStorage } from './rate-limit.ts';

Deno.test('checkAiImageRateLimit: blokuje drugi request w krótkim oknie', () => {
    const userId = 'test-short-window-user';
    const nowMs = Date.now();

    const first = checkAiImageRateLimit({ userId, nowMs });
    const second = checkAiImageRateLimit({ userId, nowMs: nowMs + 5000 });

    assertEquals(first.allowed, true);
    assertEquals(second.allowed, false);
    assertEquals(second.violatedWindow, 'short');
});

Deno.test('checkAiImageRateLimit: pozwala po wygaśnięciu krótkiego okna', () => {
    const userId = 'test-short-window-reset-user';
    const nowMs = Date.now();

    const first = checkAiImageRateLimit({ userId, nowMs });
    const second = checkAiImageRateLimit({ userId, nowMs: nowMs + 31_000 });

    assertEquals(first.allowed, true);
    assertEquals(second.allowed, true);
});

Deno.test('checkAiImageRateLimitWithStorage: fallback działa bez klienta DB', async () => {
    const userId = 'test-storage-fallback-user';
    const nowMs = Date.now();

    const viaStorageFirst = await checkAiImageRateLimitWithStorage({ userId, nowMs });
    const viaStorageSecond = await checkAiImageRateLimitWithStorage({ userId, nowMs: nowMs + 1_000 });
    const directForAnotherUser = checkAiImageRateLimit({ userId: `${userId}-direct`, nowMs });

    assertEquals(viaStorageFirst.allowed, true);
    assertEquals(viaStorageSecond.allowed, false);
    assertEquals(viaStorageSecond.violatedWindow, 'short');
    assertEquals(directForAnotherUser.allowed, true);
});

Deno.test('checkAiImageRateLimit: admin omija licznik, brak roli blokuje drugie wywołanie', async () => {
    const nowMs = Date.now();
    const adminId = 'test-admin-image-rate-limit';
    const limitedId = 'test-no-role-image-rate-limit';
    let rpcCalls = 0;
    const supabaseClient = {
        rpc: () => {
            rpcCalls += 1;
            return Promise.resolve({
                data: [{
                    allowed: false,
                    retry_after_seconds: 30,
                    current_count: 1,
                    window_start: new Date(nowMs).toISOString(),
                }],
                error: null,
            });
        },
    } as unknown as TypedSupabaseClient;

    const adminStorageFirst = await checkAiImageRateLimitWithStorage({
        userId: adminId,
        nowMs,
        appRole: 'admin',
        supabaseClient,
    });
    const adminStorageSecond = await checkAiImageRateLimitWithStorage({
        userId: adminId,
        nowMs: nowMs + 1_000,
        appRole: 'admin',
        supabaseClient,
    });
    const adminMemoryFirst = checkAiImageRateLimit({
        userId: adminId,
        nowMs,
        appRole: 'admin',
    });
    const adminMemorySecond = checkAiImageRateLimit({
        userId: adminId,
        nowMs: nowMs + 1_000,
        appRole: 'admin',
    });
    const limitedFirst = checkAiImageRateLimit({ userId: limitedId, nowMs });
    const limitedSecond = checkAiImageRateLimit({ userId: limitedId, nowMs: nowMs + 1_000 });

    assertEquals(adminStorageFirst.allowed, true);
    assertEquals(adminStorageSecond.allowed, true);
    assertEquals(adminMemoryFirst.allowed, true);
    assertEquals(adminMemorySecond.allowed, true);
    assertEquals(rpcCalls, 0);
    assertEquals(limitedFirst.allowed, true);
    assertEquals(limitedSecond.allowed, false);
    assertEquals(limitedSecond.violatedWindow, 'short');
});
