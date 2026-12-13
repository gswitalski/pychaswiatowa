import { assert, assertEquals } from "jsr:@std/assert@1";
import { createClient } from "npm:@supabase/supabase-js@2";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { evaluateLocalDbGuard } from "../admin/admin-recipes.rpc-guard.ts";

/**
 * PS-152: test RPC `get_recently_visited_recipes` na lokalnej bazie
 * (wzorzec: admin/admin-recipes.rpc.test.ts). Bez lokalnej bazy testy są `ignore`.
 */
const url = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
const guard = evaluateLocalDbGuard(url, serviceRoleKey);
const localOrigin = guard.origin;
let reachable = false;
const runId = crypto.randomUUID().replaceAll("-", "").slice(0, 8);
const prefix = `ps152t-${runId}-`;
const emailDomain = "@ps152-test.invalid";

type CardRow = {
    bucket: string;
    rank: number;
    id: number;
    name: string;
    category_name: string | null;
    visibility: string;
    is_owner: boolean;
    variant_name: string | null;
    active_variant_count: number;
};

function assertLocal(): void {
    const current = evaluateLocalDbGuard(
        Deno.env.get("SUPABASE_URL"),
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),
    );
    assert(current.allowed && current.origin === localOrigin, current.reason);
}

if (guard.allowed && localOrigin && serviceRoleKey) {
    try {
        const response = await fetch(new URL("/rest/v1/", localOrigin), {
            headers: { apikey: serviceRoleKey },
            signal: AbortSignal.timeout(2000),
        });
        reachable = response.status === 200 || response.status === 401;
        await response.body?.cancel();
    } catch (error) {
        console.warn(`[PS-152] pominięto test RPC: lokalna baza niedostępna (${error})`);
    }
} else {
    console.warn(`[PS-152] pominięto test RPC: ${guard.reason}`);
}

// deno-lint-ignore no-explicit-any
type ServiceClient = SupabaseClient<any, "public", any>;

/**
 * Usuwa przepisy (najpierw warianty niedomyślne - trigger wymaga domyślnego wariantu
 * aktywnej rodziny), rodziny i konto testowe. Wpisy `recipe_detail_visits` pozostają
 * (service_role nie ma DELETE), ale bez `visitor_user_id` nie wpływają na inne konta.
 */
async function deleteUserData(service: ServiceClient, userId: string): Promise<void> {
    assertLocal();
    // Trigger blokuje usunięcie domyślnego wariantu aktywnej rodziny: najpierw soft delete rodzin.
    const softDeleted = await service.from("recipe_families").update({ deleted_at: new Date().toISOString() })
        .eq("user_id", userId).is("deleted_at", null);
    if (softDeleted.error) console.warn(`[PS-152] sprzątanie (soft delete rodzin): ${softDeleted.error.message}`);
    const variants = await service.from("recipes").delete().eq("user_id", userId).eq("is_default", false);
    if (variants.error) console.warn(`[PS-152] sprzątanie wariantów: ${variants.error.message}`);
    const recipes = await service.from("recipes").delete().eq("user_id", userId);
    if (recipes.error) console.warn(`[PS-152] sprzątanie przepisów: ${recipes.error.message}`);
    const families = await service.from("recipe_families").delete().eq("user_id", userId);
    if (families.error) console.warn(`[PS-152] sprzątanie rodzin: ${families.error.message}`);
    const deleted = await service.auth.admin.deleteUser(userId);
    if (deleted.error) console.warn(`[PS-152] sprzątanie użytkownika: ${deleted.error.message}`);
}

interface Fixture {
    service: ServiceClient;
    users: { id: string; email: string; password: string }[];
    recipeIds: number[];
    cleanup(): Promise<void>;
}

async function createFixture(userCount: number): Promise<Fixture> {
    if (!localOrigin || !serviceRoleKey) {
        throw new Error("Local Supabase credentials are required");
    }
    // deno-lint-ignore no-explicit-any
    const service: ServiceClient = createClient<any, "public", any>(localOrigin, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
    });
    const users: Fixture["users"] = [];
    const recipeIds: number[] = [];

    const cleanup = async () => {
        for (const user of users) {
            await deleteUserData(service, user.id);
        }
    };

    try {
        assertLocal();
        const leftovers = await service.auth.admin.listUsers({ page: 1, perPage: 1000 });
        assertEquals(leftovers.error, null);
        for (const leftover of leftovers.data.users.filter((u) => u.email?.endsWith(emailDomain))) {
            assertLocal();
            await deleteUserData(service, leftover.id);
        }
        for (let index = 0; index < userCount; index += 1) {
            assertLocal();
            const email = `${prefix}${index}-${crypto.randomUUID().slice(0, 6)}${emailDomain}`;
            const password = `PS152-${crypto.randomUUID()}-aA1!`;
            const created = await service.auth.admin.createUser({
                email,
                password,
                email_confirm: true,
                user_metadata: { username: `${prefix}${crypto.randomUUID().slice(0, 6)}u${index}`, marketing_consent_accepted: false },
            });
            assertEquals(created.error, null);
            assert(created.data.user?.id);
            users.push({ id: created.data.user.id, email, password });
        }
    } catch (error) {
        await cleanup();
        throw error;
    }

    return { service, users, recipeIds, cleanup };
}

async function createRecipe(
    fixture: Fixture,
    ownerId: string,
    name: string,
    visibility: "PRIVATE" | "SHARED" | "PUBLIC" = "PUBLIC",
): Promise<{ id: number; familyId: string }> {
    assertLocal();
    const inserted = await fixture.service.from("recipes").insert({
        user_id: ownerId,
        name: `${prefix}${name}`,
        ingredients: [{ type: "item", content: "x" }],
        steps: [{ type: "item", content: "x" }],
        visibility,
    }).select("id, recipe_family_id").single();
    assertEquals(inserted.error, null);
    assert(inserted.data);
    fixture.recipeIds.push(inserted.data.id);
    return { id: inserted.data.id, familyId: inserted.data.recipe_family_id };
}

async function createVariant(
    fixture: Fixture,
    ownerId: string,
    base: { id: number; familyId: string },
    name: string,
    visibility: "PRIVATE" | "SHARED" | "PUBLIC" = "PUBLIC",
): Promise<number> {
    assertLocal();
    const inserted = await fixture.service.from("recipes").insert({
        user_id: ownerId,
        name: `${prefix}${name}`,
        ingredients: [{ type: "item", content: "x" }],
        steps: [{ type: "item", content: "x" }],
        visibility,
        recipe_family_id: base.familyId,
        variant_name: `Wariant ${base.id}-${fixture.recipeIds.length}`,
        is_default: false,
        sort_order: fixture.recipeIds.length + 1,
    }).select("id").single();
    assertEquals(inserted.error, null);
    assert(inserted.data);
    fixture.recipeIds.push(inserted.data.id);
    return inserted.data.id;
}

const baseTime = Date.now();

async function visit(
    fixture: Fixture,
    recipeId: number,
    userId: string | null,
    minutesAgo: number,
): Promise<void> {
    assertLocal();
    const inserted = await fixture.service.from("recipe_detail_visits").insert({
        recipe_id: recipeId,
        visitor_user_id: userId,
        visitor_kind: userId ? "user" : "guest",
        visited_at: new Date(baseTime - minutesAgo * 60_000).toISOString(),
    });
    assertEquals(inserted.error, null);
}

async function getCards(
    fixture: Fixture,
    userId: string,
    recentLimit = 4,
    frequentLimit = 4,
): Promise<{ recent: CardRow[]; frequent: CardRow[] }> {
    assertLocal();
    const result = await fixture.service.rpc("get_recently_visited_recipes", {
        p_user_id: userId,
        p_recent_limit: recentLimit,
        p_frequent_limit: frequentLimit,
    });
    assertEquals(result.error, null);
    const rows = (result.data ?? []) as CardRow[];
    return {
        recent: rows.filter((row) => row.bucket === "recent"),
        frequent: rows.filter((row) => row.bucket === "frequent"),
    };
}

Deno.test({
    name: "PS-152 RPC: kolejność, deduplikacja, remisy, suma wariantów i wariant docelowy",
    ignore: !guard.allowed || !reachable,
    sanitizeOps: false,
    sanitizeResources: false,
    async fn() {
        const fixture = await createFixture(2);
        const [visitor, owner] = fixture.users;
        let flagRestore: { mode: string } | null = null;
        try {
            const f1 = await createRecipe(fixture, owner.id, "F1");
            const f1b = await createVariant(fixture, owner.id, f1, "F1");
            const [f2, f3, f4, f5, f6, f7, f8, f9] = await Promise.all(
                ["F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9"].map((name) =>
                    createRecipe(fixture, owner.id, name)
                ),
            );
            const f9b = await createVariant(fixture, owner.id, f9, "F9");

            // F1: 3 wejścia na dwa warianty, ostatnie na wariant niedomyślny (F1b).
            await visit(fixture, f1.id, visitor.id, 100);
            await visit(fixture, f1.id, visitor.id, 90);
            await visit(fixture, f1b, visitor.id, 5);
            await visit(fixture, f2.id, visitor.id, 10);
            await visit(fixture, f3.id, visitor.id, 20);
            await visit(fixture, f4.id, visitor.id, 30);
            // F5: 5 wejść (najczęstszy), brak okna czasowego (wejścia sprzed dni).
            for (const minutes of [60 * 24 * 40, 60 * 24 * 39, 60 * 24 * 38, 60 * 24 * 37, 60 * 24 * 36]) {
                await visit(fixture, f5.id, visitor.id, minutes);
            }
            // F6: 2 wejścia, ostatnie 290 min temu.
            await visit(fixture, f6.id, visitor.id, 300);
            await visit(fixture, f6.id, visitor.id, 290);
            // F7 i F8: remis na liczbie i na `visited_at`; F8 ma wyższe id ostatniego wejścia.
            await visit(fixture, f7.id, visitor.id, 250);
            await visit(fixture, f7.id, visitor.id, 240);
            await visit(fixture, f8.id, visitor.id, 260);
            await visit(fixture, f8.id, visitor.id, 240);
            // F9: 4 wejścia rozłożone na dwa warianty (suma wariantów = 4).
            await visit(fixture, f9.id, visitor.id, 400);
            await visit(fixture, f9.id, visitor.id, 399);
            await visit(fixture, f9b, visitor.id, 398);
            await visit(fixture, f9b, visitor.id, 397);

            const cards = await getCards(fixture, visitor.id);
            // Kryterium 1/4: maks. 4 + 4, `recent` bez duplikatów wariantów.
            assertEquals(cards.recent.map((row) => row.id), [f1b, f2.id, f3.id, f4.id]);
            assertEquals(cards.recent.map((row) => row.rank), [1, 2, 3, 4]);
            // Kryterium 3: wariant docelowy = ostatnio oglądany, liczba wariantów aktywnych.
            assertEquals(cards.recent[0].active_variant_count, 2);
            // Kryterium 4/5: deduplikacja (F1 nie wraca we `frequent`), remisy po id wejścia.
            assertEquals(cards.frequent.map((row) => row.id), [f5.id, f9b, f8.id, f7.id]);
            assertEquals(cards.frequent.map((row) => row.rank), [1, 2, 3, 4]);

            // Kryterium 5: brak wejść → puste listy.
            assertEquals(await getCards(fixture, owner.id), { recent: [], frequent: [] });

            // Kryterium 3/8: usunięty wariant nadal liczy się do przepisu,
            // karta wskazuje domyślny dostępny wariant. Operacje na wariantach
            // wymagają włączonej flagi `recipe_variants` (przywracana w `finally`).
            assertLocal();
            const flag = await fixture.service.from("feature_flags").select("mode").eq("name", "recipe_variants")
                .single();
            assertEquals(flag.error, null);
            flagRestore = { mode: String(flag.data?.mode) };
            const enabled = await fixture.service.from("feature_flags").update({ mode: "all" }).eq(
                "name",
                "recipe_variants",
            );
            assertEquals(enabled.error, null);
            for (const variantId of [f1b, f9b]) {
                const deleted = await fixture.service.rpc("delete_recipe_variant", {
                    p_recipe_id: variantId,
                    p_user_id: owner.id,
                    p_is_admin: false,
                });
                assertEquals(deleted.error, null);
            }

            const afterDelete = await getCards(fixture, visitor.id);
            assertEquals(afterDelete.recent[0].id, f1.id);
            assertEquals(afterDelete.recent[0].active_variant_count, 1);
            // F9: 4 wejścia (w tym na usunięty wariant) nadal liczone; karta = domyślny wariant.
            assertEquals(afterDelete.frequent.map((row) => row.id), [f5.id, f9.id, f8.id, f7.id]);
        } finally {
            if (flagRestore) {
                assertLocal();
                const restored = await fixture.service.from("feature_flags").update({ mode: flagRestore.mode }).eq(
                    "name",
                    "recipe_variants",
                );
                if (restored.error) {
                    console.warn(`[PS-152] nie udało się przywrócić flagi recipe_variants: ${restored.error.message}`);
                }
            }
            await fixture.cleanup();
        }
    },
});

Deno.test({
    name: "PS-152 RPC: dostęp (soft delete, prywatne i SHARED cudze, własne) oraz izolacja użytkowników",
    ignore: !guard.allowed || !reachable,
    sanitizeOps: false,
    sanitizeResources: false,
    async fn() {
        const fixture = await createFixture(3);
        const [visitor, owner, other] = fixture.users;
        try {
            const publicRecipe = await createRecipe(fixture, owner.id, "public");
            const privateRecipe = await createRecipe(fixture, owner.id, "private", "PRIVATE");
            const sharedForeign = await createRecipe(fixture, owner.id, "shared-foreign", "SHARED");
            const ownPrivate = await createRecipe(fixture, visitor.id, "own-private", "PRIVATE");
            const ownShared = await createRecipe(fixture, visitor.id, "own-shared", "SHARED");
            const turnedPrivate = await createRecipe(fixture, owner.id, "turned-private");
            const softDeleted = await createRecipe(fixture, owner.id, "soft-deleted");

            await visit(fixture, publicRecipe.id, visitor.id, 50);
            await visit(fixture, privateRecipe.id, visitor.id, 40);
            await visit(fixture, sharedForeign.id, visitor.id, 39);
            await visit(fixture, ownPrivate.id, visitor.id, 30);
            await visit(fixture, ownPrivate.id, visitor.id, 29);
            await visit(fixture, ownPrivate.id, visitor.id, 28);
            await visit(fixture, ownShared.id, visitor.id, 20);
            await visit(fixture, turnedPrivate.id, visitor.id, 10);
            await visit(fixture, softDeleted.id, visitor.id, 9);

            // Wejścia innych użytkowników, gości i wiersze bez użytkownika nie liczą się odwiedzającemu.
            for (let index = 0; index < 10; index += 1) {
                await visit(fixture, publicRecipe.id, other.id, 5 + index);
                await visit(fixture, publicRecipe.id, null, 5 + index);
            }
            assertLocal();
            const orphanVisits = await fixture.service.from("recipe_detail_visits").insert({
                recipe_id: publicRecipe.id,
                visitor_user_id: null,
                visitor_kind: "user",
                visited_at: new Date(baseTime - 60_000).toISOString(),
            });
            assertEquals(orphanVisits.error, null);

            // Zmiana widoczności i soft delete rodziny po wejściach (kryterium 8).
            assertLocal();
            const hidden = await fixture.service.from("recipe_families").update({ visibility: "PRIVATE" }).eq(
                "id",
                turnedPrivate.familyId,
            );
            assertEquals(hidden.error, null);
            const deleted = await fixture.service.from("recipe_families").update({
                deleted_at: new Date().toISOString(),
            }).eq("id", softDeleted.familyId);
            assertEquals(deleted.error, null);

            const cards = await getCards(fixture, visitor.id, 8, 8);
            // Dostępne: własny SHARED (20 min), własny prywatny (28 min), publiczny cudzy (50 min).
            assertEquals(cards.recent.map((row) => row.id), [ownShared.id, ownPrivate.id, publicRecipe.id]);
            assertEquals(cards.recent.map((row) => row.is_owner), [true, true, false]);
            assertEquals(cards.recent[0].visibility, "SHARED");
            assertEquals(cards.recent[1].visibility, "PRIVATE");
            assertEquals(cards.frequent, []);

            // `frequent` liczy tylko wejścia odwiedzającego: własny prywatny (3) przed publicznym (1),
            // mimo 20+ cudzych wejść na publiczny.
            const oneRecent = await getCards(fixture, visitor.id, 1, 8);
            assertEquals(oneRecent.recent.map((row) => row.id), [ownShared.id]);
            assertEquals(oneRecent.frequent.map((row) => row.id), [ownPrivate.id, publicRecipe.id]);

            // Inni użytkownicy widzą własną historię (nie odwiedzającego).
            const otherCards = await getCards(fixture, other.id);
            assertEquals(otherCards.recent.map((row) => row.id), [publicRecipe.id]);
            assertEquals(otherCards.frequent, []);
        } finally {
            await fixture.cleanup();
        }
    },
});

Deno.test({
    name: "PS-152 RPC: walidacja argumentów i uprawnienia anon/authenticated",
    ignore: !guard.allowed || !reachable,
    sanitizeOps: false,
    sanitizeResources: false,
    async fn() {
        const fixture = await createFixture(1);
        const [user] = fixture.users;
        try {
            assertLocal();
            const invalidArgs = [
                { p_user_id: null, p_recent_limit: 4, p_frequent_limit: 4 },
                { p_user_id: user.id, p_recent_limit: 0, p_frequent_limit: 4 },
                { p_user_id: user.id, p_recent_limit: 4, p_frequent_limit: 9 },
                { p_user_id: user.id, p_recent_limit: 9, p_frequent_limit: 4 },
                { p_user_id: user.id, p_recent_limit: 4, p_frequent_limit: 0 },
            ];
            for (const args of invalidArgs) {
                const result = await fixture.service.rpc("get_recently_visited_recipes", args);
                assertEquals(result.data, null);
                assertEquals(result.error?.code, "22023", JSON.stringify(args));
            }

            // Wywołanie z domyślnymi limitami działa.
            const defaults = await fixture.service.rpc("get_recently_visited_recipes", { p_user_id: user.id });
            assertEquals(defaults.error, null);
            assertEquals(defaults.data, []);
        } finally {
            await fixture.cleanup();
        }
    },
});

Deno.test({
    name: "PS-152 RPC: anon i authenticated nie mogą wywołać funkcji",
    ignore: !guard.allowed || !reachable || !anonKey,
    sanitizeOps: false,
    sanitizeResources: false,
    async fn() {
        if (!localOrigin || !anonKey) {
            throw new Error("Local Supabase URL and anon key are required");
        }
        const fixture = await createFixture(1);
        const [user] = fixture.users;
        try {
            const args = { p_user_id: user.id, p_recent_limit: 4, p_frequent_limit: 4 };
            const anonClient = createClient(localOrigin, anonKey, {
                auth: { autoRefreshToken: false, persistSession: false },
            });
            const anonDenied = await anonClient.rpc("get_recently_visited_recipes", args);
            assertEquals(anonDenied.data, null);
            assert(
                ["42501", "PGRST301"].includes(anonDenied.error?.code ?? ""),
                `Unexpected anon RPC error: ${anonDenied.error?.code ?? "none"}`,
            );

            const authClient = createClient(localOrigin, anonKey, {
                auth: { autoRefreshToken: false, persistSession: false },
            });
            const signedIn = await authClient.auth.signInWithPassword({
                email: user.email,
                password: user.password,
            });
            assertEquals(signedIn.error, null);
            const authDenied = await authClient.rpc("get_recently_visited_recipes", args);
            assertEquals(authDenied.data, null);
            assert(
                ["42501", "PGRST301"].includes(authDenied.error?.code ?? ""),
                `Unexpected authenticated RPC error: ${authDenied.error?.code ?? "none"}`,
            );
            await authClient.auth.signOut();

            // Tabela wejść pozostaje niedostępna dla authenticated.
            const tableRead = await createClient(localOrigin, anonKey, {
                auth: { autoRefreshToken: false, persistSession: false },
            }).from("recipe_detail_visits").select("id").limit(1);
            assert(tableRead.error !== null || (tableRead.data ?? []).length === 0);
        } finally {
            await fixture.cleanup();
        }
    },
});
