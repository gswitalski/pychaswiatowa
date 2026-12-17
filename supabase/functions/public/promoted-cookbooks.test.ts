import {
    assert,
    assertEquals,
    assertRejects,
} from 'jsr:@std/assert@1';
import {
    getPromotedCookbooks,
    selectPromotedCookbooks,
    type PromotedCookbookRow,
} from './public.service.ts';
import { publicRouter } from './public.handlers.ts';

function row(overrides: Partial<PromotedCookbookRow> = {}): PromotedCookbookRow {
    return {
        id: 1,
        title: 'Książka',
        subtitle: 'Podtytuł',
        title_color: '#fff',
        cover_image_path: '  covers/book.webp  ',
        cover_image_origin: null,
        created_at: '2026-01-01T00:00:00Z',
        is_published: true,
        is_promoted: true,
        ...overrides,
    };
}

Deno.test('promoted cookbook selection filters flags and trims cover paths', () => {
    const result = selectPromotedCookbooks([
        row(),
        row({ id: 2, is_published: false }),
        row({ id: 3, is_promoted: false }),
        row({ id: 4, cover_image_path: null, cover_recipe_id: 99 } as Partial<PromotedCookbookRow>),
        row({ id: 5, cover_image_path: '   ' }),
    ]);

    assertEquals(result.data, [{
        id: 1,
        title: 'Książka',
        subtitle: 'Podtytuł',
        title_color: '#fff',
        cover_image_path: 'covers/book.webp',
        cover_image_origin: null,
    }]);
    assertEquals(result.isRandomized, false);
});

Deno.test('promoted cookbook selection sorts by creation date and id', () => {
    const result = selectPromotedCookbooks([
        row({ id: 2, created_at: '2026-02-01T00:00:00Z' }),
        row({ id: 3, created_at: '2026-02-01T00:00:00Z' }),
        row({ id: 4, created_at: '2025-01-01T00:00:00Z' }),
    ]);

    assertEquals(result.data.map((cookbook) => cookbook.id), [3, 2, 4]);
});

Deno.test('promoted cookbook selection randomizes only above eight records', () => {
    const eight = selectPromotedCookbooks(
        Array.from({ length: 8 }, (_, index) => row({ id: index + 1 })),
        () => 0,
    );
    const nine = selectPromotedCookbooks(
        Array.from({ length: 9 }, (_, index) => row({ id: index + 1 })),
        () => 0,
    );

    assertEquals(eight.data.length, 8);
    assertEquals(eight.isRandomized, false);
    assertEquals(nine.data.length, 8);
    assertEquals(nine.isRandomized, true);
});

Deno.test('getPromotedCookbooks uses the service-role query and propagates database errors', async () => {
    const calls: string[] = [];
    const client = {
        from(table: string) {
            calls.push(`from:${table}`);
            return this;
        },
        select(columns: string) {
            calls.push(`select:${columns}`);
            return this;
        },
        eq(column: string, value: boolean) {
            calls.push(`eq:${column}=${value}`);
            return this;
        },
        then(
            resolve: (value: { data: PromotedCookbookRow[] | null; error: null }) => unknown,
        ) {
            return Promise.resolve(resolve({ data: [row()], error: null }));
        },
    } as never;

    const result = await getPromotedCookbooks(client);
    assertEquals(result.data[0].cover_image_path, 'covers/book.webp');
    assert(calls.includes('from:cookbooks'));
    assert(calls.includes('eq:is_published=true'));
    assert(calls.includes('eq:is_promoted=true'));

    const failingClient = {
        from() {
            return this;
        },
        select() {
            return this;
        },
        eq() {
            return this;
        },
        then(
            resolve: (value: { data: null; error: { code: string; message: string } }) => unknown,
        ) {
            return Promise.resolve(resolve({
                data: null,
                error: { code: 'DB_ERROR', message: 'database unavailable' },
            }));
        },
    } as never;

    await assertRejects(
        () => getPromotedCookbooks(failingClient),
        Error,
        'Failed to fetch promoted cookbooks',
    );
});

Deno.test('promoted cookbook route rejects non-GET methods without colliding with recipes', async () => {
    const response = await publicRouter(new Request(
        'http://localhost/public/cookbooks/promoted',
        { method: 'POST' },
    ));

    assertEquals(response.status, 405);
    assertEquals(response.headers.get('Allow'), 'GET, OPTIONS');
});
