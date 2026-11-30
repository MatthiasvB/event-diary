import { describe, expect, it } from 'vitest';
import type { Due, Reminder } from '../types.ts';
import { agenda, calendarEntry, dueState, nextReminders, parseDue } from './reminders.ts';

const today = '2026-12-30';
const on = (date: string, time: string | null = null): Due => ({ date, time });

describe('a due date as typed', () => {
	const now = new Date('2026-01-31T10:15');

	it('is a date, or a date and time', () => {
		expect(parseDue('2026-09-14', now)).toEqual(on('2026-09-14'));
		expect(parseDue(' 2026-09-14 18:00 ', now)).toEqual(on('2026-09-14', '18:00'));
		expect(parseDue('2026-09-14T08:05', now)).toEqual(on('2026-09-14', '08:05'));
	});

	it('is a span from now, with a time only when it has hours or minutes', () => {
		expect(parseDue('3d', now)).toEqual(on('2026-02-03'));
		expect(parseDue('2w', now)).toEqual(on('2026-02-14'));
		expect(parseDue('1y', now)).toEqual(on('2027-01-31'));
		expect(parseDue('1mo 3d 6h', now)).toEqual(on('2026-03-03', '16:15'));
		expect(parseDue('90m', now)).toEqual(on('2026-01-31', '11:45'));
		expect(parseDue('1h 30min', now)).toEqual(on('2026-01-31', '11:45'));
		expect(parseDue('20h', now)).toEqual(on('2026-02-01', '06:15'));
		expect(parseDue('2D 1MO', now)).toEqual(on('2026-03-02'));
	});

	it('keeps the day of the month, or ends on the last day of a shorter month', () => {
		expect(parseDue('1mo', now)).toEqual(on('2026-02-28'));
		expect(parseDue('2mo', now)).toEqual(on('2026-03-31'));
	});

	it('is nothing else', () => {
		for (const text of ['', 'morgen', '3', '3x', '2026-02-30', '2026-09-14 24:00', '1mo -2d'])
			expect(parseDue(text, now)).toBeNull();
	});
});

describe('a reminder', () => {
	it('is overdue before today, due today, soon within a week, and later after that', () => {
		expect(dueState(on('2026-12-29'), today)).toBe('overdue');
		expect(dueState(on(today, '23:00'), today)).toBe('today');
		expect(dueState(on('2026-12-31'), today)).toBe('soon');
		expect(dueState(on('2027-01-06'), today)).toBe('soon');
		expect(dueState(on('2027-01-07'), today)).toBe('later');
	});

	it('is listed as due or soon, earliest first, a day before its times', () => {
		const at = (date: string, time: string | null = null) => ({ due: on(date, time) });
		expect(
			agenda(
				[at('2027-01-02'), at(today, '08:00'), at(today), at('2027-02-01'), at('2026-11-01')],
				today
			)
		).toEqual({
			due: [at('2026-11-01'), at(today), at(today, '08:00')],
			soon: [at('2027-01-02')]
		});
	});
});

const reminder: Reminder = {
	id: 7,
	typeName: 'Zurückstellen',
	category: 'Pflege',
	due: on('2027-01-15'),
	note: 'ans Ostfenster',
	objects: [{ id: 3, name: 'Phalaenopsis' }]
};

it('of each object is the earliest one', () => {
	const later = {
		...reminder,
		id: 1,
		due: on('2027-02-01'),
		objects: [
			{ id: 1, name: 'A' },
			{ id: 2, name: 'B' }
		]
	};
	const earlier = { ...reminder, id: 2, due: on('2027-01-01'), objects: [{ id: 2, name: 'B' }] };
	expect(nextReminders([later, earlier])).toEqual(
		new Map([
			[1, later],
			[2, earlier]
		])
	);
});

describe('the calendar entry of a reminder', () => {
	const diary = { id: 'orchideen', url: 'https://diary.example/orchideen' };

	it('names the type and the objects, and links to its only object', () => {
		expect(calendarEntry(reminder, diary)).toEqual({
			uid: 'reminder-7@orchideen',
			due: on('2027-01-15'),
			summary: 'Zurückstellen: Phalaenopsis',
			description: 'ans Ostfenster',
			url: 'https://diary.example/orchideen/objects/3'
		});
	});

	it('links to the start page when it is for several objects', () => {
		const shared = { ...reminder, objects: [...reminder.objects, { id: 4, name: 'Cattleya' }] };
		expect(calendarEntry(shared, diary)).toMatchObject({
			summary: 'Zurückstellen: Phalaenopsis, Cattleya',
			url: diary.url
		});
	});
});
