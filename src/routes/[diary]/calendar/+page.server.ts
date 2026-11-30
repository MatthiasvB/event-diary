import { fail } from '@sveltejs/kit';
import { currentDiary } from '#lib/server/diary.ts';
import {
	calendarFeed,
	createCalendarFeed,
	deleteCalendarFeed,
	registry,
	setCalendarAlarm
} from '#lib/server/registry.ts';
import { isValidTime } from '#lib/format.ts';
import { t } from '#lib/i18n.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => ({
	feed: calendarFeed(registry(), currentDiary().id, locals.user!) ?? null
});

export const actions: Actions = {
	create: ({ locals }) => {
		const token = createCalendarFeed(registry(), currentDiary().id, locals.user!);
		return { path: `/calendar/${token}.ics` };
	},
	alarm: async ({ request, locals }) => {
		const alarmTime = String((await request.formData()).get('alarmTime') ?? '');
		if (!isValidTime(alarmTime)) return fail(400, { error: t.date.invalidTime });
		setCalendarAlarm(registry(), currentDiary().id, locals.user!, alarmTime);
		return { message: t.calendar.alarmSaved };
	},
	stop: ({ locals }) => {
		deleteCalendarFeed(registry(), currentDiary().id, locals.user!);
	}
};
