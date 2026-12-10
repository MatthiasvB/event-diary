import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fieldsFor } from '../../domain/eventFields.ts';
import { formatTarget, targetName } from '../../domain/associations.ts';
import { isFirstChange } from '../../domain/propertyHistory.ts';
import { TEXT, type FieldKind, type NameChoice } from '../../fieldKinds.ts';
import type { DiaryEvent, ValueCandidate } from '../../types.ts';
import { transaction, type Db } from '../db.ts';
import {
	parseEventForm,
	parsePlans,
	saveEditedEvent,
	saveNewEvent,
	validate
} from '../eventForm.ts';
import {
	categoryImpact,
	deleteEvent,
	deleteObject,
	lastFieldsByType,
	listEvents,
	objectImpact,
	typeImpact
} from '../events.ts';
import { findPhotoType, listTypes, updateType } from '../eventTypes.ts';
import {
	deleteUnusedField,
	getFieldKinds,
	propertyKeys,
	setFieldKind,
	setPropertyOrder,
	setSuggestValues,
	sortProperties,
	withoutSuggestions
} from '../fields.ts';
import { associateWith, saveEditedObject, saveInitialValue, saveNewObject } from '../objectForm.ts';
import { attrHistory, forgetInitialValue, listObjects, itemNames, setCover } from '../objects.ts';
import { getOverviewColumns, objectStats, setOverviewColumns } from '../overview.ts';
import { parseTypeForm } from '../typeForm.ts';
import { removeMove, saveMove } from '../unitForm.ts';
import { allHoldings, movesOf } from '../units.ts';
import { unitsHeldBy } from '../objectOptions.ts';
import type { MoveRow } from '../../domain/unitLedger.ts';
import { rename, vocabulary, type ValueKind } from '../vocab.ts';
import {
	createReminder,
	dropFromReminder,
	listReminders,
	parseDueField,
	parseReminder,
	rescheduleReminder
} from '../reminders.ts';
import { formatDue, parseDue } from '../../domain/reminders.ts';
import { t } from '../../i18n.ts';

/** A plain value keeps the value before the change as it is. `before: null` means not recorded. */
export type Change = string | { value: string; before: string | null };

type EventRef = { event: DiaryEvent; objectId: number };

/** A name in both `details` and `changes` is sent twice, as the form can send it. */
export type EventEntry = {
	objects: string[];
	type: string;
	category?: string;
	milestone?: boolean;
	date: string;
	note?: string;
	details?: Record<string, string>;
	changes?: Record<string, Change>;
	kinds?: Record<string, FieldKind>;
	withoutSuggestions?: string[];
	moves?: UnitsEntry[];
	files?: string[];
	/** The type of a reminder of the first object that the event completes. */
	completes?: string;
	followUp?: ReminderEntry;
};

/** `due` as typed into the form, which resolves it before sending. */
export type ReminderEntry = { type: string; category?: string; due: string; note?: string };

/** Units of a stock, by the names of the objects they come from and go to. */
export type UnitsEntry = {
	stock: string;
	quantity: number;
	from: 'new' | typeof UNASSIGNED | string;
	to: 'gone' | typeof UNASSIGNED | string;
};

/** How the view and entries name units not assigned to an object. */
export const UNASSIGNED = '(unassigned)';

export type ObjectEntry = {
	properties?: Record<string, string>;
	kinds?: Record<string, FieldKind>;
	withoutSuggestions?: string[];
	active?: boolean;
	listed?: boolean;
	/** A counted stock, with its count when it is new. */
	stock?: { count?: number };
	notes?: string;
};

export type TypeEntry = {
	category?: string;
	milestone?: boolean;
	hint?: string;
	fields: {
		key: string;
		target?: 'event' | 'object';
		default?: string;
		kind?: FieldKind;
		suggest?: boolean;
	}[];
};

/** What the form sends for a name it shows as new. */
function choiceFor(
	entry: { kinds?: Record<string, FieldKind>; withoutSuggestions?: string[] },
	key: string
): NameChoice | undefined {
	const kind = entry.kinds?.[key];
	const suggest = !entry.withoutSuggestions?.includes(key);
	return kind || !suggest ? { kind: kind ?? TEXT, suggest } : undefined;
}

const json = (value: unknown) => (value === undefined ? '' : JSON.stringify(value));

const typeLabel = (category: string | null, name: string) =>
	category === null ? name : `${category}/${name}`;

/** Writes go through the same parsing and saving as the forms. Everything is addressed by name. */
export class Diary {
	constructor(
		readonly db: Db,
		readonly today = '2026-10-30',
		readonly now = new Date(`${today}T10:00`)
	) {}

	objectId(name: string): number {
		const row = this.db.prepare('SELECT id FROM objects WHERE name = ?').get(name) as
			{ id: number } | undefined;
		if (!row) throw new Error(`No object ${name}`);
		return row.id;
	}

	/** What an association's input holds for the object. */
	ref(name: string): string {
		return formatTarget({ id: this.objectId(name) });
	}

	typeId(label: string): number {
		const type = listTypes(this.db).find((ty) => typeLabel(ty.category, ty.name) === label);
		if (!type) throw new Error(`No type ${label}`);
		return type.id;
	}

	fileId(name: string): string {
		const row = this.db.prepare('SELECT id FROM files WHERE original_name = ?').get(name) as
			{ id: string } | undefined;
		if (!row) throw new Error(`No file ${name}`);
		return row.id;
	}

	/** The event as seen from one of its objects, as the object's timeline links to it. */
	event(object: string, date: string, type: string): EventRef {
		const objectId = this.objectId(object);
		const event = listEvents(this.db, { objectId, from: date, to: date }).find(
			(e) => typeLabel(e.category, e.typeName) === type
		);
		if (!event) throw new Error(`No event ${date} ${type} of ${object}`);
		return { event, objectId };
	}

	file(name: string, mime = 'image/jpeg') {
		const id = randomUUID();
		const size = mime.startsWith('image/') ? 3000 : null;
		this.db
			.prepare(
				'INSERT INTO files (id, file, mime, original_name, width, height) VALUES (?, ?, ?, ?, ?, ?)'
			)
			.run(id, id, mime, name, size, size && size * 0.75);
	}

	object(
		name: string,
		entry: ObjectEntry = {},
		photos?: { files: string[]; date: string }
	): number {
		const form = this.objectForm(name, entry);
		for (const file of photos?.files ?? []) form.append('file', this.fileId(file));
		form.set('photoDate', photos?.date ?? '');
		const saved = saveNewObject(form, this.db, this.today);
		if ('error' in saved) throw new Error(saved.error);
		return saved.id;
	}

	editObject(name: string, entry: ObjectEntry & { name?: string }) {
		const form = this.objectForm(entry.name ?? name, entry);
		const refused = saveEditedObject(form, this.db, this.objectId(name), this.today);
		if (refused) throw new Error(refused.error);
	}

	record(entry: EventEntry): number {
		const form = new FormData();
		if (entry.completes) {
			form.set('completes', String(this.reminderId(entry.objects[0], entry.completes)));
		}
		if (entry.followUp) form.set('followUp', JSON.stringify(this.reminderForm(entry.followUp)));
		const plans = parsePlans(form);
		if ('error' in plans) throw new Error(plans.error);
		const saved = saveNewEvent(this.db, this.eventForm(entry, null), plans);
		if ('error' in saved) throw new Error(saved.error);
		return saved.id;
	}

	/** Like the form: "apply to all" selects all the event's objects. */
	edit({ event, objectId }: EventRef, entry: EventEntry & { applyToBatch?: boolean }) {
		const shared = event.objects.length > 1;
		const objects = entry.applyToBatch ? event.objects.map((o) => o.name) : entry.objects;
		const only = shared && !entry.applyToBatch ? objectId : null;
		const refused = saveEditedEvent(this.db, event.id, this.eventForm({ ...entry, objects }, only));
		if (refused) throw new Error(refused.error);
	}

	deleteEvent(id: number) {
		const refused = deleteEvent(this.db, id);
		if (refused) throw new Error(refused.error);
	}

	/** As a stock's page moves units, without an event. */
	moveUnits(entry: UnitsEntry & { date?: string }) {
		const form = new FormData();
		form.set('move', JSON.stringify(this.moveRow(entry)));
		form.set('date', entry.date ?? '');
		const refused = saveMove(form, this.db);
		if (refused) throw new Error(refused.error);
	}

	/** The latest move of the stock that has no event. */
	removeLastMove(stock: string) {
		const stockId = this.objectId(stock);
		const move = movesOf(this.db, stockId).find((m) => m.event === null);
		if (!move) throw new Error(`No move of ${stock}`);
		const refused = removeMove(this.db, stockId, move.id);
		if (refused) throw new Error(refused.error);
	}

	delete(object: string) {
		const refused = deleteObject(this.db, this.objectId(object));
		if (refused) throw new Error(refused.error);
	}

	/** A reminder of the object, by its type, as the object's page lists it. */
	reminderId(object: string, type: string): number {
		const reminder = listReminders(this.db, this.objectId(object)).find(
			(r) => typeLabel(r.category, r.typeName) === type
		);
		if (!reminder) throw new Error(`No reminder ${type} of ${object}`);
		return reminder.id;
	}

	/** As the object's page adds one. */
	remind(object: string, entry: ReminderEntry) {
		const input = parseReminder(this.reminderForm(entry));
		if ('error' in input) throw new Error(input.error);
		createReminder(this.db, [this.objectId(object)], input);
	}

	reschedule(object: string, type: string, due: string) {
		const parsed = parseDueField(this.resolve(due));
		if (!parsed) throw new Error(t.reminders.badDue);
		rescheduleReminder(this.db, this.reminderId(object, type), parsed);
	}

	/** From the object's page, which drops only that object. */
	discard(object: string, type: string) {
		dropFromReminder(this.db, this.reminderId(object, type), [this.objectId(object)]);
	}

	/** As the holder's page adds objects to it. */
	associate(holder: string, key: string, objects: string[]) {
		const ids = objects.map((name) => this.objectId(name));
		const refused = associateWith(this.db, this.objectId(holder), key, ids, this.today);
		if (refused) throw new Error(refused.error);
	}

	setInitial(object: string, key: string, value: string) {
		const refused = saveInitialValue(this.db, this.objectId(object), key, value);
		if (refused) throw new Error(refused.error);
	}

	forgetInitial(object: string, key: string) {
		forgetInitialValue(this.db, this.objectId(object), key);
	}

	cover(object: string, file: string) {
		setCover(this.db, this.objectId(object), this.fileId(file));
	}

	saveType(label: string, entry: TypeEntry): boolean {
		const form = new FormData();
		form.set('category', entry.category ?? '');
		if (entry.milestone) form.set('milestone', 'on');
		form.set('hint', entry.hint ?? '');
		for (const f of entry.fields) {
			form.append('fieldKey', f.key);
			form.append('fieldValue', f.default ?? '');
			form.append('fieldTarget', f.target ?? 'event');
			form.append(
				'fieldChoice',
				json(
					f.kind || f.suggest === false
						? { kind: f.kind ?? TEXT, suggest: f.suggest ?? true }
						: undefined
				)
			);
		}
		return updateType(this.db, { id: this.typeId(label), ...parseTypeForm(form, this.db) });
	}

	columns(columns: Record<string, string[]>) {
		setOverviewColumns(
			this.db,
			Object.entries(columns).map(([label, types]) => ({
				label,
				typeIds: types.map((ty) => this.typeId(ty))
			}))
		);
	}

	order(keys: string[]) {
		setPropertyOrder(this.db, keys);
	}

	kind(key: string, kind: FieldKind) {
		setFieldKind(this.db, key, kind);
	}

	suggestions(key: string, on: boolean) {
		setSuggestValues(this.db, key, on);
	}

	deleteName(key: string): boolean {
		return deleteUnusedField(this.db, key);
	}

	rename(what: ValueKind, from: string, to: string): number {
		return rename(this.db, what, from, to);
	}

	/** What the item's page lists as the units in it, by stock. */
	unitsAt(name: string) {
		return Object.fromEntries(
			unitsHeldBy(this.db, this.objectId(name)).map((u) => [
				u.stock.name,
				{ own: u.own, total: u.total }
			])
		);
	}

	show(name: string): ObjectView {
		const object = view(this.db).objects.find((o) => o.name === name);
		if (!object) throw new Error(`No object ${name}`);
		return object;
	}

	private objectForm(name: string, entry: ObjectEntry): FormData {
		const form = new FormData();
		form.set('name', name);
		if (entry.active ?? true) form.set('active', 'on');
		if (entry.listed ?? true) form.set('listed', 'on');
		if (entry.stock) {
			form.set('stock', 'on');
			form.set('count', String(entry.stock.count ?? ''));
		}
		form.set('notes', entry.notes ?? '');
		for (const [key, value] of Object.entries(entry.properties ?? {})) {
			form.append('attrKey', key);
			form.append('attrValue', value);
			form.append('attrChoice', json(choiceFor(entry, key)));
		}
		return form;
	}

	/** What the form's due input holds for the text, counting spans from `now`. */
	private resolve(due: string) {
		return parseDue(due, this.now);
	}

	private reminderForm(entry: ReminderEntry) {
		return {
			typeName: entry.type,
			category: entry.category ?? '',
			due: this.resolve(entry.due),
			note: entry.note ?? ''
		};
	}

	private moveRow({ stock, quantity, from, to }: UnitsEntry): MoveRow {
		const place = (name: string) => (name === UNASSIGNED ? null : this.objectId(name));
		return {
			stock: this.objectId(stock),
			quantity,
			from: from === 'new' ? 'new' : place(from),
			to: to === 'gone' ? 'gone' : to === UNASSIGNED ? null : { item: this.ref(to) }
		};
	}

	private eventForm(entry: EventEntry, only: number | null) {
		const chosen = (key: string) => choiceFor(entry, key);
		const fields = [
			...Object.entries(entry.details ?? {}).map(([key, value]) => ({
				key,
				value,
				target: 'event',
				chosen: chosen(key)
			})),
			...Object.entries(entry.changes ?? {}).map(([key, change]) =>
				typeof change === 'string'
					? { key, value: change, target: 'object', chosen: chosen(key) }
					: {
							key,
							value: change.value,
							target: 'object',
							initial:
								change.before === null
									? { kind: 'unknown' }
									: { kind: 'set', value: change.before },
							chosen: chosen(key)
						}
			)
		];
		const form = new FormData();
		form.set(
			'payload',
			JSON.stringify({
				objectIds: entry.objects.map((name) => this.objectId(name)),
				typeName: entry.type,
				category: entry.category ?? '',
				milestone: entry.milestone ?? false,
				date: entry.date,
				note: entry.note ?? '',
				fields,
				moves: (entry.moves ?? []).map((m) => this.moveRow(m)),
				files: (entry.files ?? []).map((name) => this.fileId(name)),
				only
			})
		);
		const payload = parseEventForm(form, this.db);
		const error = validate(this.db, payload);
		if (error) throw new Error(error);
		return payload;
	}
}

export type DiaryView = ReturnType<typeof view>;
export type ObjectView = DiaryView['objects'][number];

/** What the pages show, without internal IDs. */
export function view(db: Db) {
	const types = listTypes(db);
	const typeOf = (id: number) => {
		const type = types.find((ty) => ty.id === id);
		return type ? typeLabel(type.category, type.name) : `? ${id}`;
	};
	const files = new Map(
		(
			db.prepare('SELECT id, original_name FROM files').all() as {
				id: string;
				original_name: string;
			}[]
		).map((f) => [f.id, f.original_name])
	);
	const kinds = getFieldKinds(db);
	const names = itemNames(db);
	const shown = (key: string, value: string) =>
		kinds[key]?.kind === 'object' ? (targetName(value, (id) => names[id]) ?? value) : value;
	const events = listEvents(db, { limit: 1_000_000 });
	const ref = (id: number | null) => {
		const event = events.find((e) => e.id === id);
		return event ? `${event.date} ${typeOf(event.typeId)}` : null;
	};
	const showEvent = (e: DiaryEvent, objectId: number) => ({
		event: ref(e.id),
		objects: e.objects.map((o) => o.name).sort(),
		milestone: e.milestone,
		note: e.note,
		details: Object.fromEntries(
			e.fields.filter((f) => f.target === 'event').map((f) => [f.key, f.value])
		),
		changes: fieldsFor(e, objectId)
			.filter((f) => f.target === 'object')
			.map((f) => ({
				key: f.key,
				value: shown(f.key, f.value),
				before: f.replaced ? shown(f.key, f.replaced.value) : null,
				first: isFirstChange(f.replaced)
			})),
		files: e.files.map((f) => f.name)
	});
	const candidates = (list: ValueCandidate[], key = '') =>
		list
			.map((c) => ({
				value: shown(key, c.value),
				count: c.count,
				last: c.last,
				byType: Object.fromEntries(
					Object.entries(c.byType)
						.map(([id, n]) => [typeOf(Number(id)), n] as const)
						.sort(([a], [b]) => a.localeCompare(b))
				)
			}))
			.sort((a, b) => a.value.localeCompare(b.value));
	const columns = getOverviewColumns(db);
	const stats = objectStats(db, columns);
	const held = allHoldings(db);
	const stockOf = (o: { id: number; stock: boolean }) =>
		o.stock
			? Object.fromEntries(
					[...(held.get(o.id) ?? [])]
						.map(([id, count]) => [id === null ? UNASSIGNED : (names[id] ?? `? ${id}`), count])
						.sort(([a], [b]) => String(a).localeCompare(String(b)))
				)
			: null;
	const photoType = findPhotoType(db);
	const vocab = vocabulary(db);
	const categories = [
		...new Set(types.flatMap((ty) => (ty.category === null ? [] : [ty.category])))
	].sort();

	return {
		objects: listObjects(db).map((o) => {
			const history = attrHistory(db, o.id);
			return {
				name: o.name,
				active: o.active,
				listed: o.listed,
				stock: stockOf(o),
				notes: o.notes,
				cover: o.coverPhotoId && (files.get(o.coverPhotoId) ?? null),
				coverRatio: o.coverRatio,
				stats: stats.get(o.id) ?? null,
				impact: objectImpact(db, o.id),
				properties: Object.fromEntries(
					sortProperties(db, Object.keys(history)).map((key) => [
						key,
						history[key].map((h) => ({
							value: shown(key, h.value),
							since: h.since,
							by: ref(h.eventId)
						}))
					])
				),
				timeline: events
					.filter((e) => e.objects.some((eo) => eo.id === o.id))
					.map((e) => showEvent(e, o.id))
			};
		}),
		types: types.map((ty) => ({
			type: typeLabel(ty.category, ty.name),
			milestone: ty.milestone,
			hint: ty.hint,
			fields: ty.fields,
			count: ty.count,
			last: ty.last,
			impact: typeImpact(db, ty.id)
		})),
		categories: Object.fromEntries(categories.map((c) => [c, categoryImpact(db, c)])),
		photoType: photoType ? typeLabel(photoType.category, photoType.name) : null,
		lastFields: Object.fromEntries(
			Object.entries(lastFieldsByType(db))
				.map(
					([id, fields]) =>
						[
							typeOf(Number(id)),
							fields.map((f) => ({ key: f.key, value: f.value, target: f.target }))
						] as const
				)
				.sort(([a], [b]) => a.localeCompare(b))
		),
		columns: columns.map((c) => ({ label: c.label, types: c.typeIds.map(typeOf) })),
		reminders: listReminders(db).map((r) => ({
			type: typeLabel(r.category, r.typeName),
			due: formatDue(r.due),
			note: r.note,
			objects: r.objects.map((o) => o.name)
		})),
		propertyOrder: sortProperties(db, [...propertyKeys(db)]),
		kinds: Object.fromEntries(Object.entries(kinds).sort(([a], [b]) => a.localeCompare(b))),
		withoutSuggestions: withoutSuggestions(db),
		vocabulary: {
			categories: [...vocab.categories].sort((a, b) => a.value.localeCompare(b.value)),
			keys: { event: candidates(vocab.keys.event), object: candidates(vocab.keys.object) },
			values: Object.fromEntries(
				Object.entries(vocab.values)
					.sort(([a], [b]) => a.localeCompare(b))
					.map(([key, list]) => [key, candidates(list, key)])
			)
		},
		storedFiles: [...files.values()].sort()
	};
}

/** The database as SQL, to keep a diary of this schema version as a fixture. */
export function dump(db: Db): string {
	const quote = (v: unknown) =>
		v === null ? 'NULL' : typeof v === 'string' ? `'${v.replaceAll("'", "''")}'` : String(v);
	const schema = db
		.prepare('SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY rowid')
		.all() as { type: string; name: string; sql: string }[];
	// Generated columns are left out. SQLite fills them in.
	const stored = (table: string) =>
		(db.prepare(`PRAGMA table_xinfo(${table})`).all() as { name: string; hidden: number }[])
			.filter((c) => c.hidden === 0)
			.map((c) => c.name)
			.join(', ');
	const rows = schema
		.filter((s) => s.type === 'table')
		.flatMap(({ name }) =>
			(db.prepare(`SELECT ${stored(name)} FROM ${name}`).all() as Record<string, unknown>[]).map(
				(r) =>
					`INSERT INTO ${name} (${Object.keys(r).join(', ')}) VALUES (${Object.values(r).map(quote).join(', ')});`
			)
		);
	const { user_version } = db.prepare('PRAGMA user_version').get() as { user_version: number };
	return [
		'PRAGMA foreign_keys = OFF;',
		...schema.map((s) => `${s.sql};`),
		...rows,
		`PRAGMA user_version = ${user_version};`,
		''
	].join('\n');
}

/**
 * One transaction, so the time it takes doesn't depend on how fast the disk syncs. Foreign keys
 * are off from the start because SQLite ignores the fixture's own pragma inside a transaction.
 */
export function writeDatabase(file: string, sql: string) {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	const db = new DatabaseSync(file, { enableForeignKeyConstraints: false });
	try {
		transaction(db, () => db.exec(sql));
	} finally {
		db.close();
	}
}
