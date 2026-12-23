export interface StepTime {
    offset: number;
    fragment: string;
    seconds: number;
}

const amount = String.raw`[-−]?\d+(?:[.,]\d+)?`;
const range = String.raw`(?:od\s+)?(?<first>${amount})(?:\s*(?:[-–]|do)\s*(?<last>${amount}))?`;
const unit = String.raw`(?:minut|godzin|sekund)(?:a|y|ę|ach)?`;
const modifier = String.raw`(?:ok\.\s*|(?:około|minimum|co\s+najmniej)\s+)?`;

// Granice Unicode chronią m.in. „minutę” i „godzinę”, dla których \b nie działa.
const timePattern = new RegExp(
    String.raw`(?<![\p{L}\p{N}_.,−-])(?<after>po\s+)?${modifier}` +
    String.raw`(?:${range}\s*(?<unit>${unit})|(?<one>minutę|godzinę|sekundę)|(?<locative>minucie|godzinie|sekundzie))` +
    String.raw`(?![\p{L}\p{N}_])`,
    'giu',
);

function secondsPerUnit(word: string): number {
    const normalized = word.toLowerCase();
    if (normalized.startsWith('godzin')) return 3600;
    if (normalized.startsWith('minu')) return 60;
    return 1;
}

export function parseStepTimes(text: string): StepTime[] {
    const times: StepTime[] = [];
    for (const match of text.matchAll(timePattern)) {
        const { after, first, last, unit, one, locative } = match.groups!;
        if (locative && !after) continue;

        const start = first ? Number(first.replace(',', '.')) : 1;
        const end = last ? Number(last.replace(',', '.')) : start;
        if (!(start > 0 && end > 0)) continue;

        const seconds = Math.round(Math.max(start, end) * secondsPerUnit(unit ?? one ?? locative));
        if (seconds === 0 || !Number.isSafeInteger(seconds * 1000)) continue;
        times.push({ offset: match.index, fragment: match[0], seconds });
    }
    return times;
}
