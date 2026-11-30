import { isoDate, isValidDate, isValidTime, relativeDays, shiftDays } from '../format.ts';
import type { Due, Reminder } from '../types.ts';
import type { CalendarEntry } from './ical.ts';

export const SOON_DAYS = 7;

type Unit = 'y' | 'mo' | 'w' | 'd' | 'h' | 'm';
const UNITS = new Map<string, Unit>([
	['y', 'y'],
	['mo', 'mo'],
	['w', 'w'],
	['d', 'd'],
	['h', 'h'],
	['min', 'm'],
	['m', 'm']
]);
const UNIT = [...UNITS.keys()].toSorted((a, b) => b.length - a.length).join('|');
const SPAN = new RegExp(`^(\\s*\\d+\\s*(${UNIT}))+\\s*$`, 'i');
const SPAN_PART = new RegExp(`(\\d+)\\s*(${UNIT})`, 'gi');
const ABSOLUTE = /^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?$/;

const pad = (n: number) => String(n).padStart(2, '0');

/** Months are added first and keep the day, or end on the month's last day. */
function addSpan(now: Date, span: Partial<Record<Unit, number>>): Date {
	const months = (span.y ?? 0) * 12 + (span.mo ?? 0);
	const first = new Date(now.getFullYear(), now.getMonth() + months, 1);
	const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
	const at = new Date(
		first.getFullYear(),
		first.getMonth(),
		Math.min(now.getDate(), lastDay),
		now.getHours(),
		now.getMinutes()
	);
	at.setDate(at.getDate() + (span.w ?? 0) * 7 + (span.d ?? 0));
	at.setHours(at.getHours() + (span.h ?? 0), at.getMinutes() + (span.m ?? 0));
	return at;
}

/**
 * A date (`2026-09-14`), a date and time (`2026-09-14 18:00`), or a span from `now` like
 * `1mo 3d 6h`: `y` years, `mo` months, `w` weeks, `d` days, `h` hours, `m` or `min` minutes.
 * Only a span with hours or minutes has a time.
 */
export function parseDue(input: string, now: Date): Due | null {
	const text = input.trim();
	const absolute = ABSOLUTE.exec(text);
	if (absolute) {
		const [, date, time = null] = absolute;
		return isValidDate(date) && (time === null || isValidTime(time)) ? { date, time } : null;
	}
	if (!SPAN.test(text)) return null;
	const span: Partial<Record<Unit, number>> = {};
	for (const [, count, written] of text.matchAll(SPAN_PART)) {
		const unit = UNITS.get(written.toLowerCase());
		if (unit) span[unit] = (span[unit] ?? 0) + Number(count);
	}
	const at = addSpan(now, span);
	const timed = span.h !== undefined || span.m !== undefined;
	return {
		date: isoDate(at),
		time: timed ? `${pad(at.getHours())}:${pad(at.getMinutes())}` : null
	};
}

export const formatDue = (due: Due) => (due.time ? `${due.date} ${due.time}` : due.date);

export const dueLabel = (due: Due, today: string) =>
	due.time ? `${relativeDays(due.date, today)}, ${due.time}` : relativeDays(due.date, today);

export type DueState = 'overdue' | 'today' | 'soon' | 'later';

/** By day: a reminder due later today is due today. */
export function dueState(due: Due, today: string): DueState {
	if (due.date < today) return 'overdue';
	if (due.date === today) return 'today';
	return due.date <= shiftDays(today, SOON_DAYS) ? 'soon' : 'later';
}

/** A day's reminders without a time come before those with one. */
const byDue = (a: { due: Due }, b: { due: Due }) =>
	a.due.date.localeCompare(b.due.date) || (a.due.time ?? '').localeCompare(b.due.time ?? '');

/** The earliest reminder of each object that has one. */
export function nextReminders(reminders: Reminder[]): Map<number, Reminder> {
	const next = new Map<number, Reminder>();
	for (const r of reminders.toSorted(byDue)) {
		for (const o of r.objects) if (!next.has(o.id)) next.set(o.id, r);
	}
	return next;
}

/** What the start page lists: what is due by today, and what comes within `SOON_DAYS`. */
export function agenda<R extends { due: Due }>(reminders: R[], today: string) {
	const sorted = reminders.toSorted(byDue);
	const state = (r: R) => dueState(r.due, today);
	return {
		due: sorted.filter((r) => state(r) === 'overdue' || state(r) === 'today'),
		soon: sorted.filter((r) => state(r) === 'soon')
	};
}

/** A reminder of a single object links to that object, one of several to the start page. */
export function calendarEntry(r: Reminder, diary: { id: string; url: string }): CalendarEntry {
	const [only] = r.objects.length === 1 ? r.objects : [];
	return {
		uid: `reminder-${r.id}@${diary.id}`,
		due: r.due,
		summary: `${r.typeName}: ${r.objects.map((o) => o.name).join(', ')}`,
		description: r.note,
		url: only ? `${diary.url}/objects/${only.id}` : diary.url
	};
}
