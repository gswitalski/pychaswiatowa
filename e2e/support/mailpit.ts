import { getMailpitUrl, getSupabaseUrl } from './env';

/**
 * Odczyt lokalnej skrzynki Mailpit (tylko localhost).
 *
 * Auth przy włączonych potwierdzeniach wysyła link na Mailpit; test E2E
 * wyciąga z wiadomości adres `/auth/v1/verify` i otwiera go w Playwright.
 */

const LOCAL_HOST = /^(127\.0\.0\.1|localhost)$/i;
const POLL_MS = 250;
const DEFAULT_TIMEOUT_MS = 15_000;

interface MailpitAddress {
    Address?: string;
}

interface MailpitListItem {
    ID: string;
    To?: MailpitAddress[];
    Created?: string;
}

interface MailpitListResponse {
    messages?: MailpitListItem[];
}

interface MailpitMessage {
    ID: string;
    HTML?: string;
    Text?: string;
}

function assertLocalUrl(raw: string, label: string): URL {
    const url = new URL(raw);
    if (!LOCAL_HOST.test(url.hostname)) {
        throw new Error(`${label} działa tylko na localhost, a adres to ${raw}.`);
    }
    return url;
}

function mailpitBase(): string {
    return assertLocalUrl(getMailpitUrl(), 'Mailpit').origin;
}

function supabaseApiOrigin(): string {
    return assertLocalUrl(getSupabaseUrl(), 'Lokalny Auth').origin;
}

async function readJson<T>(url: string): Promise<T> {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Mailpit ${url} zwrócił HTTP ${response.status}.`);
    }
    return (await response.json()) as T;
}

function recipientMatches(item: MailpitListItem, email: string): boolean {
    const expected = email.trim().toLowerCase();
    return (item.To ?? []).some((to) => (to.Address ?? '').trim().toLowerCase() === expected);
}

function decodeHtml(value: string): string {
    return value
        .replace(/&amp;/g, '&')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>');
}

/** Wyciąga lokalny link weryfikacyjny Auth z treści wiadomości. */
export function extractConfirmationUrl(body: string): string | null {
    const decoded = decodeHtml(body);
    const matches = decoded.match(/https?:\/\/[^\s"'<>]+/g) ?? [];
    for (const candidate of matches) {
        try {
            const url = new URL(candidate.replace(/[),.;]+$/, ''));
            if (!LOCAL_HOST.test(url.hostname)) continue;
            if (url.origin !== supabaseApiOrigin()) continue;
            if (!url.pathname.includes('/auth/v1/verify')) continue;
            return url.toString();
        } catch {
            continue;
        }
    }
    return null;
}

async function findLatestMessageId(email: string): Promise<string | null> {
    const list = await readJson<MailpitListResponse>(`${mailpitBase()}/api/v1/messages`);
    const match = (list.messages ?? []).find((item) => recipientMatches(item, email));
    return match?.ID ?? null;
}

async function readMessage(id: string): Promise<MailpitMessage> {
    return readJson<MailpitMessage>(`${mailpitBase()}/api/v1/message/${id}`);
}

/**
 * Czeka na wiadomość do podanego adresu i zwraca link potwierdzający konto.
 * Działa wyłącznie na lokalnym Mailpit i lokalnym Auth.
 */
export async function waitForConfirmationUrl(
    email: string,
    timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<string> {
    const deadline = Date.now() + timeoutMs;
    let lastError: string | null = null;

    while (Date.now() < deadline) {
        try {
            const id = await findLatestMessageId(email);
            if (id) {
                const message = await readMessage(id);
                const url = extractConfirmationUrl(`${message.HTML ?? ''}\n${message.Text ?? ''}`);
                if (url) return url;
                lastError = `Wiadomość ${id} nie zawiera lokalnego linku /auth/v1/verify.`;
            }
        } catch (error) {
            lastError = error instanceof Error ? error.message : String(error);
        }
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
    }

    throw new Error(
        `Brak maila aktywacyjnego dla ${email} w Mailpit (${mailpitBase()}). ${lastError ?? ''}`.trim(),
    );
}

/**
 * Potwierdza konto przez link z Mailpit (bez przeglądarki).
 * Używane przez fabrykę danych, gdy rejestracja publiczna nie tworzy od razu aktywnego konta.
 */
export async function confirmSignupFromMailbox(email: string): Promise<void> {
    const confirmationUrl = await waitForConfirmationUrl(email);
    const response = await fetch(confirmationUrl, { redirect: 'manual' });
    if (response.status >= 400) {
        throw new Error(`Potwierdzenie konta ${email} nie powiodło się (HTTP ${response.status}).`);
    }
}
