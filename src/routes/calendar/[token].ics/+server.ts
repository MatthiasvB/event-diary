import { error } from '@sveltejs/kit';
import { feedDiary } from '#lib/server/diary.ts';
import { listReminders } from '#lib/server/reminders.ts';
import { calendarEntry } from '#lib/domain/reminders.ts';
import { toICalendar } from '#lib/domain/ical.ts';
import { t } from '#lib/i18n.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ params, url }) => {
	const found = feedDiary(params.token);
	if (!found) error(404, t.errors.notFound);
	const { diary, feed, db } = found;
	const link = { id: diary.id, url: `${url.origin}/${diary.id}` };
	const entries = listReminders(db).map((r) => calendarEntry(r, link));
	const calendar = toICalendar(diary.name, entries, {
		now: new Date(),
		alarmTime: feed.alarmTime
	});
	return new Response(calendar, {
		headers: { 'content-type': 'text/calendar; charset=utf-8', 'cache-control': 'no-store' }
	});
};
