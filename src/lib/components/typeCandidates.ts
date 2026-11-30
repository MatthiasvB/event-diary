import type { Candidate } from '#lib/suggest.ts';
import type { EventTypeStats } from '#lib/types.ts';

/** One candidate per name, counting the types of that name in every category. */
export function typeCandidates(types: EventTypeStats[]): Candidate[] {
	return Object.entries(Object.groupBy(types, (ty) => ty.name)).map(([value, named = []]) => ({
		value,
		count: named.reduce((n, ty) => n + ty.count, 0),
		last: named.reduce<string | null>(
			(l, ty) => (ty.last && (!l || ty.last > l) ? ty.last : l),
			null
		)
	}));
}
