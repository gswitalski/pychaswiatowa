import { assertEquals } from 'jsr:@std/assert@1';
import { publicRouter } from './public.handlers.ts';

Deno.test('public cookbook route validates a positive numeric ID', async () => {
    const response = await publicRouter(
        new Request('http://localhost/public/cookbooks/not-a-number'),
    );

    assertEquals(response.status, 400);
    assertEquals((await response.json()).code, 'VALIDATION_ERROR');
});

Deno.test('published cookbook list rejects methods other than GET', async () => {
    const response = await publicRouter(
        new Request('http://localhost/public/cookbooks', { method: 'POST' }),
    );

    assertEquals(response.status, 405);
    assertEquals(response.headers.get('Allow'), 'GET, OPTIONS');
});

Deno.test('public cookbook route rejects methods other than GET', async () => {
    const response = await publicRouter(
        new Request('http://localhost/public/cookbooks/12', { method: 'POST' }),
    );

    assertEquals(response.status, 405);
    assertEquals(response.headers.get('Allow'), 'GET, OPTIONS');
});
