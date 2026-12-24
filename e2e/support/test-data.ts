import { randomUUID } from 'node:crypto';
import { AdminClient, ApiClient, MissingConfigError, signUpUser } from './api';
import { getSupabaseServiceRoleKey, type Role } from './env';

/**
 * Fabryka danych testowych z automatycznym sprzątaniem.
 *
 * Zasady:
 * - seedy (`supabase/seeds`) traktujemy jako dane tylko do odczytu,
 * - dane, które test zmienia lub usuwa, tworzy sam przez tę fabrykę,
 * - sprzątanie działa w odwrotnej kolejności tworzenia i nie przerywa się na błędzie.
 */

export interface CreatedRecipe {
    id: number;
    name: string;
}

export interface CreatedCollection {
    id: number;
    name: string;
}

export interface TemporaryUser {
    id: string;
    email: string;
    password: string;
}

type Cleanup = () => Promise<void>;

/** Unikalny sufiks dla nazw, żeby równoległe testy się nie zderzały. */
export function uniqueName(prefix: string): string {
    return `${prefix} ${randomUUID().slice(0, 8)}`;
}

const transientAttempts = 4;

function isTransientStatus(status: number): boolean {
    return status === 429 || status >= 500;
}

function describeBody(body: unknown): string {
    const text = typeof body === 'string' ? body : JSON.stringify(body);
    return (text ?? '').slice(0, 180);
}

async function sleep(ms: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms));
}

/** Lokalny Edge Runtime przy pełnym zestawie potrafi zwrócić 5xx zanim handler wstanie. */
async function requestWithRetry<T>(
    api: ApiClient,
    method: string,
    path: string,
    body?: unknown,
): Promise<{ status: number; body: T }> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= transientAttempts; attempt += 1) {
        try {
            const response = await api.request<T>(method, path, body);
            if (!isTransientStatus(response.status) || attempt === transientAttempts) {
                return response;
            }
        } catch (error) {
            lastError = error;
            if (attempt === transientAttempts) throw error;
        }
        await sleep(250 * attempt);
    }
    throw lastError instanceof Error ? lastError : new Error('Żądanie API nie powiodło się.');
}

export class TestData {
    private readonly cleanups: Cleanup[] = [];
    private readonly apiClients = new Map<Role, Promise<ApiClient>>();
    private admin: AdminClient | null = null;

    /** Klient API zalogowany jako konto roli z `.env.local` (jeden na rolę w teście). */
    api(role: Role): Promise<ApiClient> {
        const existing = this.apiClients.get(role);
        if (existing) return existing;
        const created = ApiClient.forRole(role);
        this.apiClients.set(role, created);
        return created;
    }

    private adminClient(): AdminClient {
        this.admin ??= AdminClient.create();
        return this.admin;
    }

    /** Tworzy prywatny przepis dla roli i usuwa go po teście. */
    async createRecipe(
        role: Role = 'user',
        overrides: Record<string, unknown> = {},
    ): Promise<CreatedRecipe> {
        const api = await this.api(role);
        const name = uniqueName('E2E przepis');

        const categories = await requestWithRetry<{ id: number }[]>(api, 'GET', 'categories');
        const categoryId = Array.isArray(categories.body) ? categories.body[0]?.id : null;
        if (categories.status !== 200 || !categoryId) {
            throw new Error(`Nie pobrano kategorii (status ${categories.status}): ${describeBody(categories.body)}`);
        }

        const created = await requestWithRetry<{ id: number; name: string }>(api, 'POST', 'recipes', {
            name,
            description: 'Przepis utworzony przez test E2E.',
            category_id: categoryId,
            ingredients_raw: '- 1 szklanka mąki\n- 2 jajka',
            steps_raw: '1. Wymieszaj składniki.\n2. Piecz 20 minut.',
            tags: [],
            visibility: 'PRIVATE',
            ...overrides,
        });
        if (created.status !== 201 && created.status !== 200) {
            throw new Error(`Nie utworzono przepisu (status ${created.status}): ${describeBody(created.body)}`);
        }

        return this.trackRecipe(created.body.id, role, created.body.name ?? name);
    }

    /** Kopiuje przepis do nowego wariantu; sprząta go przed przepisem bazowym. */
    async createRecipeVariant(recipe: CreatedRecipe, variantName: string, role: Role = 'user'): Promise<CreatedRecipe> {
        const api = await this.api(role);
        const result = await requestWithRetry<{ recipe_id: number }>(api, 'POST', `recipes/${recipe.id}/variants`, {
            variant_name: variantName,
            source_recipe_id: recipe.id,
        });
        if (result.status !== 201 || !result.body?.recipe_id) {
            throw new Error(`Nie utworzono wariantu (status ${result.status}): ${describeBody(result.body)}`);
        }
        const id = result.body.recipe_id;
        this.cleanups.push(async () => {
            const response = await api.request('DELETE', `recipes/${recipe.id}/variants/${id}`);
            if (response.status >= 300 && response.status !== 404) {
                throw new Error(`Usuwanie wariantu ${id} zwróciło ${response.status}`);
            }
        });
        return { id, name: recipe.name };
    }

    /** Rejestruje przepis do sprzątania, także gdy test sam sprawdza jego usunięcie. */
    async trackRecipe(id: number, role: Role = 'user', name = 'przepis E2E'): Promise<CreatedRecipe> {
        const api = await this.api(role);
        const recipe = { id, name };
        this.cleanups.push(async () => {
            const response = await api.request('DELETE', `recipes/${id}`);
            if (response.status >= 300 && response.status !== 404) {
                throw new Error(`DELETE recipes/${id} zwrócił ${response.status}`);
            }
        });
        return recipe;
    }

    /** Rejestruje kolekcję utworzoną przez interfejs do sprzątania po teście. */
    async trackCollectionByName(
        name: string,
        role: Role = 'user',
    ): Promise<CreatedCollection> {
        const api = await this.api(role);
        const response = await api.request<Array<{ id: number; name: string }>>(
            'GET',
            'collections',
        );
        const collection = response.body.find((item) => item.name === name);
        if (response.status !== 200 || !collection) {
            throw new Error(`Nie znaleziono kolekcji testowej "${name}".`);
        }

        this.cleanups.push(async () => {
            const cleanupResponse = await api.request('DELETE', `collections/${collection.id}`);
            if (cleanupResponse.status >= 300 && cleanupResponse.status !== 404) {
                throw new Error(`DELETE collections/${collection.id} zwrócił ${cleanupResponse.status}`);
            }
        });
        return collection;
    }

    /** Rejestruje przepis w planie, aby sprzątanie zadziałało także po nieudanej asercji. */
    async trackRecipeInPlan(id: number, role: Role = 'user'): Promise<void> {
        const api = await this.api(role);
        this.cleanups.push(async () => {
            const response = await api.request('DELETE', `plan/recipes/${id}`);
            if (response.status >= 300 && response.status !== 404) {
                throw new Error(`DELETE plan/recipes/${id} zwrócił ${response.status}`);
            }
        });
    }

    /** Rejestruje ręczną pozycję zakupową utworzoną przez interfejs. */
    async trackManualShoppingItemByText(
        text: string,
        role: Role = 'user',
    ): Promise<void> {
        const api = await this.api(role);
        const response = await api.request<{
            data: Array<{ id: number; kind: string; text?: string }>;
        }>('GET', 'shopping-list');
        const item = response.body.data.find(
            (entry) => entry.kind === 'MANUAL' && entry.text === text,
        );
        if (response.status !== 200 || !item) {
            throw new Error(`Nie znaleziono ręcznej pozycji zakupowej "${text}".`);
        }

        this.cleanups.push(async () => {
            const cleanupResponse = await api.request(
                'DELETE',
                `shopping-list/items/${item.id}`,
            );
            if (cleanupResponse.status >= 300 && cleanupResponse.status !== 404) {
                throw new Error(
                    `DELETE shopping-list/items/${item.id} zwrócił ${cleanupResponse.status}`,
                );
            }
        });
    }

    /**
     * Tworzy tymczasowe konto (tylko lokalny Supabase).
     * - Z kluczem `E2E_SUPABASE_SERVICE_ROLE_KEY`: dowolna rola, konto usuwane po teście.
     * - Bez klucza: rejestracja publiczna (rola `user`) z potwierdzeniem przez Mailpit;
     *   konta nie da się wtedy usunąć.
     * Użyj tego dla testów, które zmieniają stan konta (wylogowanie globalne, zmiana hasła,
     * usunięcie konta) — nie wolno ich robić na wspólnych kontach ról z `.env.local`.
     */
    async createUser(role: Role = 'user'): Promise<TemporaryUser> {
        const email = `e2e-${randomUUID().slice(0, 8)}@example.test`;
        const password = `E2e-${randomUUID()}`;

        if (getSupabaseServiceRoleKey()) {
            const admin = this.adminClient();
            const id = await admin.createUser(email, password, role);
            this.cleanups.push(() => admin.deleteUser(id));
            return { id, email, password };
        }

        if (role !== 'user') {
            throw new MissingConfigError(
                `Konto roli ${role} wymaga E2E_SUPABASE_SERVICE_ROLE_KEY (lokalnie: supabase status -o env).`,
            );
        }
        const id = await signUpUser(email, password);
        return { id, email, password };
    }

    async cleanup(): Promise<void> {
        for (const cleanup of this.cleanups.reverse()) {
            try {
                await cleanup();
            } catch (error) {
                console.warn('[e2e] Błąd sprzątania danych testowych:', error);
            }
        }
        this.cleanups.length = 0;
    }
}
