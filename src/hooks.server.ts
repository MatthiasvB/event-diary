import { error, redirect } from '@sveltejs/kit';
import type { Handle, ServerInit } from '@sveltejs/kit/hooks';
import { config } from '#lib/server/config.ts';
import { migrateAll } from '#lib/server/migrate.ts';
import { auth } from '#lib/server/auth/index.ts';
import { SESSION_COOKIE, sessionUser } from '#lib/server/auth/sessions.ts';
import { LOCAL_USER, memberDiary, registry } from '#lib/server/registry.ts';
import { t } from '#lib/i18n.ts';

const PUBLIC_PATHS = new Set(['/login', '/manifest.webmanifest']);
// Calendar apps can't log in. The address itself is the secret.
const PUBLIC_ROUTES = new Set(['/calendar/[token].ics']);
// A viewer's own calendar subscription is not part of the diary.
const OWN_ROUTES = new Set(['/[diary]/calendar']);
const READ_METHODS = new Set(['GET', 'HEAD']);

export const init: ServerInit = () => migrateAll(config);

export const handle: Handle = async ({ event, resolve }) => {
	try {
		return await authorize({ event, resolve });
	} finally {
		// A request answered without reading its body (too large, not logged in, not allowed)
		// never ends in Node, so adapter-node would never exit when idle. Once the short
		// response is out, such a request is closed.
		const req = event.platform?.req;
		if (req && !req.complete) setTimeout(() => req.complete || req.destroy(), 1000).unref();
	}
};

const authorize: Handle = async ({ event, resolve }) => {
	if (!auth().requiresLogin) {
		event.locals.user = LOCAL_USER;
		return resolve(event);
	}

	event.locals.user = sessionUser(event.cookies.get(SESSION_COOKIE));
	const path = event.url.pathname;
	const route = event.route.id ?? '';
	if (!event.locals.user && !PUBLIC_PATHS.has(path) && !PUBLIC_ROUTES.has(route)) {
		const next = path + event.url.search;
		redirect(303, next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`);
	}
	// Viewers may read a diary but not change it. Every change is a POST inside the
	// diary, so this one check covers all of them.
	const diary = event.params.diary;
	if (
		diary &&
		event.locals.user &&
		!READ_METHODS.has(event.request.method) &&
		!OWN_ROUTES.has(route)
	) {
		if (memberDiary(registry(), diary, event.locals.user)?.role === 'viewer') {
			error(403, t.errors.forbidden);
		}
	}
	return resolve(event);
};
