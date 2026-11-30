import { error } from '@sveltejs/kit';
import { getRequestEvent } from '$app/server';
import { t } from '../i18n.ts';
import { config } from './config.ts';
import type { Db } from './db.ts';
import { openDiary } from './diarySchema.ts';
import { deleteFiles } from './files.ts';
import {
	calendarFeedDiary,
	deleteDiary,
	diaryFile,
	memberDiary,
	registry,
	type DiaryInfo
} from './registry.ts';

export function currentDiary(): DiaryInfo {
	const { params, locals } = getRequestEvent();
	const diary =
		params.diary && locals.user ? memberDiary(registry(), params.diary, locals.user) : undefined;
	if (!diary) error(404, t.errors.notFound);
	return diary;
}

export function requireOwner(): DiaryInfo {
	const diary = currentDiary();
	if (diary.role !== 'owner') error(403, t.errors.forbidden);
	return diary;
}

const open = new Map<string, Db>();

function opened(id: string): Db {
	let diary = open.get(id);
	if (!diary) {
		diary = openDiary(diaryFile(config.dbDir, id));
		open.set(id, diary);
	}
	return diary;
}

export function db(): Db {
	return opened(currentDiary().id);
}

/** The diary a calendar feed's address opens, while its user may read it. */
export function feedDiary(token: string) {
	const found = calendarFeedDiary(registry(), token);
	return found && { ...found, db: opened(found.diary.id) };
}

export function diaryContents(): { objects: number; events: number; files: number } {
	return db()
		.prepare(
			`SELECT (SELECT count(*) FROM objects) AS objects, (SELECT count(*) FROM events) AS events,
			(SELECT count(*) FROM files) AS files`
		)
		.get() as { objects: number; events: number; files: number };
}

export function deleteCurrentDiary() {
	const { id } = requireOwner();
	const diary = db();
	const files = (diary.prepare('SELECT id FROM files').all() as { id: string }[]).map((r) => r.id);
	deleteFiles(diary, files);
	diary.close();
	open.delete(id);
	deleteDiary(registry(), config.dbDir, id);
}
