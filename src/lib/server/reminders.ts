import { isValidDate, isValidTime } from '../format.ts';
import { t } from '../i18n.ts';
import type { Due, EventObject, Reminder } from '../types.ts';
import { transaction, type Db } from './db.ts';
import { ensureType } from './eventTypes.ts';
import type { Refusal } from './refusals.ts';

export type ReminderInput = {
	typeName: string;
	category: string | null;
	due: Due;
	note: string;
};

type Row = Omit<Reminder, 'objects' | 'due'> & { due: string; due_time: string | null };

const SELECT = `
	SELECT r.id, t.name AS typeName, c.name AS category, r.due, r.due_time, r.note
	FROM reminders r
	JOIN event_types t ON t.id = r.type_id
	LEFT JOIN categories c ON c.id = t.category_id`;
const ORDER = 'ORDER BY r.due, r.due_time NULLS FIRST, r.id';

export function listReminders(db: Db, objectId?: number): Reminder[] {
	const rows = (
		objectId === undefined
			? db.prepare(`${SELECT} ${ORDER}`).all()
			: db
					.prepare(
						`${SELECT} WHERE r.id IN (SELECT reminder_id FROM reminder_objects WHERE object_id = ?)
						${ORDER}`
					)
					.all(objectId)
	) as Row[];
	return withObjects(db, rows);
}

export function getReminder(db: Db, id: number): Reminder | undefined {
	const row = db.prepare(`${SELECT} WHERE r.id = ?`).get(id) as Row | undefined;
	return row && withObjects(db, [row])[0];
}

function withObjects(db: Db, rows: Row[]): Reminder[] {
	const objects = db
		.prepare(
			`SELECT ro.reminder_id, o.id, o.name FROM reminder_objects ro
			JOIN objects o ON o.id = ro.object_id
			WHERE ro.reminder_id IN (SELECT value FROM json_each(?)) ORDER BY o.name, o.id`
		)
		.all(JSON.stringify(rows.map((r) => r.id))) as ({ reminder_id: number } & EventObject)[];
	return rows.map(({ due, due_time, ...r }) => ({
		...r,
		due: { date: due, time: due_time },
		objects: objects.filter((o) => o.reminder_id === r.id).map(({ id, name }) => ({ id, name }))
	}));
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Forms send a due date already resolved, since a span like `3d` counts from the user's now. */
export function parseDueField(raw: unknown): Due | null {
	const r = raw as { date?: unknown; time?: unknown } | null | undefined;
	const date = str(r?.date);
	const time = str(r?.time) || null;
	return isValidDate(date) && (time === null || isValidTime(time)) ? { date, time } : null;
}

/** What a form sent, or why it can't be a reminder. */
export function parseReminder(raw: {
	typeName?: unknown;
	category?: unknown;
	due?: unknown;
	note?: unknown;
}): ReminderInput | Refusal {
	const typeName = str(raw.typeName);
	const due = parseDueField(raw.due);
	if (!typeName) return { error: t.reminders.noType };
	if (!due) return { error: t.reminders.badDue };
	return { typeName, category: str(raw.category) || null, due, note: str(raw.note) };
}

export function createReminder(db: Db, objectIds: number[], input: ReminderInput): number {
	return transaction(db, () => {
		const type = ensureType(db, input.typeName, { category: input.category });
		const { id } = db
			.prepare(
				'INSERT INTO reminders (type_id, due, due_time, note) VALUES (?, ?, ?, ?) RETURNING id'
			)
			.get(type.id, input.due.date, input.due.time, input.note) as { id: number };
		const member = db.prepare(
			'INSERT INTO reminder_objects (reminder_id, object_id) VALUES (?, ?)'
		);
		for (const objectId of objectIds) member.run(id, objectId);
		return id;
	});
}

export function rescheduleReminder(db: Db, id: number, due: Due) {
	db.prepare('UPDATE reminders SET due = ?, due_time = ? WHERE id = ?').run(due.date, due.time, id);
}

/** The reminder stays for its other objects, and is gone with its last one. */
export function dropFromReminder(db: Db, id: number, objectIds: number[]) {
	db.prepare(
		`DELETE FROM reminder_objects
		WHERE reminder_id = ? AND object_id IN (SELECT value FROM json_each(?))`
	).run(id, JSON.stringify(objectIds));
}
