import { shiftDays } from '../format.ts';
import type { Due } from '../types.ts';

export type CalendarEntry = {
	uid: string;
	due: Due;
	summary: string;
	description: string;
	url: string;
};

const MAX_LINE_OCTETS = 75;
const encoder = new TextEncoder();

const text = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');
const day = (date: string) => date.replaceAll('-', '');

/** How long after midnight a time of day is, e.g. `PT9H30M` for 09:30. */
function sinceMidnight(time: string): string {
	const [hours, minutes] = time.split(':').map(Number);
	const parts = `${hours ? `${hours}H` : ''}${minutes ? `${minutes}M` : ''}`;
	return `PT${parts || '0S'}`;
}

/**
 * A day is an all-day event with its alarm at `alarmTime`. A time is a moment in the
 * calendar's own time zone, with its alarm at that moment.
 */
function timing({ date, time }: Due, alarmTime: string) {
	if (time) {
		return { start: [`DTSTART:${day(date)}T${time.replace(':', '')}00`], alarm: 'PT0S' };
	}
	return {
		start: [`DTSTART;VALUE=DATE:${day(date)}`, `DTEND;VALUE=DATE:${day(shiftDays(date, 1))}`],
		alarm: sinceMidnight(alarmTime)
	};
}

/** A longer line continues on the next one after a space, never inside a character. */
function fold(line: string): string {
	const lines: string[] = [];
	let current = '';
	let octets = 0;
	for (const char of line) {
		const size = encoder.encode(char).length;
		const room = lines.length ? MAX_LINE_OCTETS - 1 : MAX_LINE_OCTETS;
		if (octets + size > room) {
			lines.push(current);
			current = '';
			octets = 0;
		}
		current += char;
		octets += size;
	}
	lines.push(current);
	return lines.join('\r\n ');
}

/** As RFC 5545 describes. */
export function toICalendar(
	name: string,
	entries: CalendarEntry[],
	{ now, alarmTime }: { now: Date; alarmTime: string }
): string {
	const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
	const lines = [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//event-diary//reminders//DE',
		'CALSCALE:GREGORIAN',
		'METHOD:PUBLISH',
		`X-WR-CALNAME:${text(name)}`,
		'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
		'X-PUBLISHED-TTL:PT1H',
		...entries.flatMap((e) => {
			const { start, alarm } = timing(e.due, alarmTime);
			return [
				'BEGIN:VEVENT',
				`UID:${e.uid}`,
				`DTSTAMP:${stamp}`,
				...start,
				`SUMMARY:${text(e.summary)}`,
				...(e.description ? [`DESCRIPTION:${text(e.description)}`] : []),
				`URL:${e.url}`,
				'TRANSP:TRANSPARENT',
				'BEGIN:VALARM',
				'ACTION:DISPLAY',
				`DESCRIPTION:${text(e.summary)}`,
				`TRIGGER;RELATED=START:${alarm}`,
				'END:VALARM',
				'END:VEVENT'
			];
		}),
		'END:VCALENDAR'
	];
	return lines.map(fold).join('\r\n') + '\r\n';
}
