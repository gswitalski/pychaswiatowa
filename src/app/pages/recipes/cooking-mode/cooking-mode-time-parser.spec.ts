import { describe, expect, it } from 'vitest';
import { parseStepTimes } from './cooking-mode-time-parser';

describe('parseStepTimes', () => {
    it.each([
        ['10 minut', 600], ['1 minuta', 60], ['2 minuty', 120], ['1 minutę', 60],
        ['1 godzina', 3600], ['1 godzinę', 3600], ['5 godzin', 18000],
        ['1 sekunda', 1], ['2 sekundy', 2], ['10 sekund', 10], ['1 sekundę', 1],
        ['1,5 godziny', 5400], ['1.5 godziny', 5400], ['0,025 minuty', 2],
        ['minutę', 60], ['GODZINĘ', 3600], ['sekundę', 1],
        ['ok. 10 minut', 600], ['około 10 minut', 600], ['minimum 2 godziny', 7200],
        ['co najmniej 3 godziny', 10800], ['ok. 4-5 minut', 300], ['około 3-4 minuty', 240],
        ['25–30 minut', 1800], ['od 25 do 30 minut', 1800], ['30 do 25 minut', 1800],
        ['1–2 godziny', 7200], ['1,5-2 godziny', 7200], ['od 1,5 do 1 godziny', 5400],
        ['Po 15 minutach', 900], ['po 2 godzinach', 7200], ['po 30 sekundach', 30],
        ['po godzinie', 3600], ['po minucie', 60], ['po sekundzie', 1],
        ['po około godzinie', 3600],
    ])('rozpoznaje cały fragment „%s”', (fragment, seconds) => {
        expect(parseStepTimes(`Czas: ${fragment}.`)).toEqual([{ offset: 6, fragment, seconds }]);
    });

    it('zachowuje kolejność i osobne powtórzenia bez mnożenia ani sumowania', () => {
        const text = '1 godzina 30 minut, smaż 2 minuty z każdej strony i jeszcze 2 minuty.';
        const times = parseStepTimes(text);
        expect(times.map((time) => time.seconds)).toEqual([3600, 1800, 120, 120]);
        expect(times[2].offset).toBe(text.indexOf('2 minuty'));
        expect(times[3].offset).toBe(text.lastIndexOf('2 minuty'));
    });

    it.each([
        '180°C, 200 stopni, 2 kg, 20 sztuk i 10',
        'kilka sekund, po kilku sekundach, pół godziny, półtorej godziny, kwadrans',
        '1 godz. 30 min, 2 minutniki, 3 godzinne, sekundępotem',
        '0 sekund, -12 minut, −1,5 godziny, 0 minutę, 0,49 sekundy',
        '1.2.3 godziny, 1e9 minut, 9999999999999 sekund',
        `${'9'.repeat(400)} minut`,
    ])('pomija zapisy poza zakresem: %s', (text) => {
        expect(parseStepTimes(text)).toEqual([]);
    });
});
