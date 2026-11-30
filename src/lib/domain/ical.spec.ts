import { expect, it } from 'vitest';
import { toICalendar, type CalendarEntry } from './ical.ts';

const entry: CalendarEntry = {
	uid: 'reminder-7@orchideen',
	due: { date: '2026-12-31', time: null },
	summary: 'Zurückstellen: A, B',
	description: 'kühl; trocken\nund dunkel \\o/',
	url: 'https://diary.example/orchideen'
};
const now = new Date('2026-11-30T08:15:00.123Z');
const options = { now, alarmTime: '09:00' };

it('writes all-day events with a morning alarm, in CRLF lines', () => {
	expect(toICalendar('Orchideen', [entry], options).split('\r\n')).toEqual([
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//event-diary//reminders//DE',
		'CALSCALE:GREGORIAN',
		'METHOD:PUBLISH',
		'X-WR-CALNAME:Orchideen',
		'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
		'X-PUBLISHED-TTL:PT1H',
		'BEGIN:VEVENT',
		'UID:reminder-7@orchideen',
		'DTSTAMP:20261130T081500Z',
		'DTSTART;VALUE=DATE:20261231',
		'DTEND;VALUE=DATE:20270101',
		'SUMMARY:Zurückstellen: A\\, B',
		'DESCRIPTION:kühl\\; trocken\\nund dunkel \\\\o/',
		'URL:https://diary.example/orchideen',
		'TRANSP:TRANSPARENT',
		'BEGIN:VALARM',
		'ACTION:DISPLAY',
		'DESCRIPTION:Zurückstellen: A\\, B',
		'TRIGGER;RELATED=START:PT9H',
		'END:VALARM',
		'END:VEVENT',
		'END:VCALENDAR',
		''
	]);
});

it('folds long lines at 75 octets without splitting a character', () => {
	const summary = 'ü'.repeat(60);
	const lines = toICalendar('X', [{ ...entry, summary, description: '' }], options).split('\r\n');
	const start = lines.findIndex((l) => l.startsWith('SUMMARY:'));
	const folded = [lines[start], lines[start + 1]];
	expect(folded.map((l) => new TextEncoder().encode(l).length)).toEqual([74, 55]);
	expect(folded[1].startsWith(' ')).toBe(true);
	expect(folded[0] + folded[1].slice(1)).toBe(`SUMMARY:${summary}`);
});

const lines = (calendar: string) => calendar.split('\r\n');

it('alarms a day at the chosen time after its midnight', () => {
	const alarm = (alarmTime: string) =>
		lines(toICalendar('X', [entry], { now, alarmTime })).find((l) => l.startsWith('TRIGGER'));
	expect(alarm('07:30')).toBe('TRIGGER;RELATED=START:PT7H30M');
	expect(alarm('18:00')).toBe('TRIGGER;RELATED=START:PT18H');
	expect(alarm('00:05')).toBe('TRIGGER;RELATED=START:PT5M');
	expect(alarm('00:00')).toBe('TRIGGER;RELATED=START:PT0S');
});

it('writes a time as a moment in local time, alarmed then', () => {
	const timed = { ...entry, due: { date: '2026-12-31', time: '18:30' } };
	const written = lines(toICalendar('X', [timed], options));
	expect(written).toContain('DTSTART:20261231T183000');
	expect(written.some((l) => l.startsWith('DTEND'))).toBe(false);
	expect(written).toContain('TRIGGER;RELATED=START:PT0S');
});
