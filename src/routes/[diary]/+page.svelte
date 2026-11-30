<script lang="ts">
	import { canEdit, diaryId, photoUrl } from '#lib/paths.ts';
	import { resolve } from '$app/paths';
	import { formatDate, relativeDays, today } from '#lib/format.ts';
	import { agenda, dueLabel, dueState, formatDue, nextReminders } from '#lib/domain/reminders.ts';
	import { dropFiles } from '#lib/dropFiles.ts';
	import { isMedia } from '#lib/files.ts';
	import TextInput from '#lib/components/TextInput.svelte';
	import { t } from '#lib/i18n.ts';
	import { showValue } from '#lib/fieldValues.ts';
	import { openPhotoEvent } from '#lib/pending.svelte.ts';
	import { uncropped } from '#lib/upload.ts';
	import { normalize } from '#lib/suggest.ts';
	import { OBJECT_ORDERS, sortObjects, type ObjectOrder } from './objectOrder.ts';
	import type { Snapshot } from './$types';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	type ActiveFilter = 'active' | 'inactive' | 'all';
	let query = $state('');
	let active = $state<ActiveFilter>('active');
	let attrFilters = $state<{ key: string; value: string }[]>([]);
	let order = $state<ObjectOrder>('name');
	let newKey = $state('');

	// Keep filters when navigating back from an object, but not the search: it was for
	// finding that one object.
	export const snapshot: Snapshot<{
		active: ActiveFilter;
		attrFilters: typeof attrFilters;
		order: ObjectOrder;
	}> = {
		capture: () => ({ active, attrFilters: $state.snapshot(attrFilters), order }),
		restore: (s) => ({ active, attrFilters, order } = s)
	};

	const keys = $derived([...new Set(data.objects.flatMap((p) => Object.keys(p.attrs)))].sort());
	const valuesOf = (key: string) =>
		[...new Set(data.objects.map((p) => p.attrs[key]).filter(Boolean))].sort((a, b) =>
			showValue(key, a).localeCompare(showValue(key, b), 'de')
		);
	const shownAttrs = (attrs: Record<string, string>) =>
		Object.entries(attrs).map(([key, value]) => showValue(key, value));

	const shown = $derived.by(() => {
		const q = normalize(query);
		const matching = data.objects.filter(
			(p) =>
				(active === 'all' || p.active === (active === 'active')) &&
				attrFilters.every((f) => !f.value || p.attrs[f.key] === f.value) &&
				(!q || normalize([p.name, p.notes, ...shownAttrs(p.attrs)].join(' ')).includes(q))
		);
		return sortObjects(matching, order);
	});

	const summary = ({ count, last }: (typeof data.objects)[number]['stats']) =>
		[
			t.objects.events(count),
			last && `${t.objects.lastEvent}: ${last.type}, ${relativeDays(last.date)}`
		]
			.filter(Boolean)
			.join(' · ');

	const now = today();
	const upcoming = $derived(agenda(data.reminders, now));
	const nextReminder = $derived(nextReminders(data.reminders));
	const objectHref = (id: number) =>
		resolve('/[diary]/objects/[id]', { diary: diaryId(), id: String(id) });

	function addFilter() {
		if (newKey) attrFilters = [...attrFilters, { key: newKey, value: '' }];
		newKey = '';
	}
</script>

<svelte:head><title>{t.objects.title} · {data.appName}</title></svelte:head>

<div class="spread">
	<h1>{t.objects.title}</h1>
	{#if canEdit()}
		<a class="button small" href={resolve('/[diary]/objects/new', { diary: diaryId() })}
			>+ {t.objects.new}</a
		>
	{/if}
</div>

{#each [{ title: t.reminders.due, list: upcoming.due }, { title: t.reminders.soon, list: upcoming.soon }] as { title, list } (title)}
	{#if list.length}
		<section class="agenda">
			<h2>{title}</h2>
			<ul class="stack">
				{#each list as r (r.id)}
					<li class="card {dueState(r.due, now)}">
						<div class="grow">
							<strong>{r.typeName}</strong>
							<span class="when small" title={formatDue(r.due)}>{dueLabel(r.due, now)}</span>
							<div class="small">
								{#each r.objects as o, i (o.id)}{#if i},
									{/if}<a href={objectHref(o.id)}>{o.name}</a>{/each}
							</div>
							{#if r.note}<div class="muted small">{r.note}</div>{/if}
						</div>
						{#if canEdit()}
							<a
								class="button small"
								href={resolve(`/[diary]/events/new?reminder=${r.id}`, { diary: diaryId() })}
								>{t.reminders.complete}</a
							>
						{/if}
					</li>
				{/each}
			</ul>
		</section>
	{/if}
{/each}

<div class="search">
	<TextInput
		type="search"
		bind:value={query}
		placeholder={t.objects.searchPlaceholder}
		aria-label={t.common.search}
	/>
</div>
<div class="stack filters">
	<div class="row">
		<div class="segmented" role="group" aria-label={t.objects.active}>
			{#each Object.entries(t.objects.activeFilter) as [value, label] (value)}
				<button
					type="button"
					aria-pressed={active === value}
					onclick={() => (active = value as ActiveFilter)}>{label}</button
				>
			{/each}
		</div>
		<div class="segmented" role="group" aria-label={t.objects.order}>
			{#each OBJECT_ORDERS as o (o)}
				<button type="button" aria-pressed={order === o} onclick={() => (order = o)}
					>{t.objects.orders[o]}</button
				>
			{/each}
		</div>
		{#if keys.length}
			<select
				class="grow"
				bind:value={newKey}
				onchange={addFilter}
				aria-label={t.objects.addFilter}
			>
				<option value="">{t.objects.addFilter}</option>
				{#each keys as k (k)}<option value={k}>{k}</option>{/each}
			</select>
		{/if}
	</div>
	{#each attrFilters as f, i (i)}
		<div class="row">
			<span class="muted">{f.key}</span>
			<select class="grow" bind:value={f.value} aria-label={f.key}>
				<option value="">{t.common.all}</option>
				{#each valuesOf(f.key) as v (v)}<option value={v}>{showValue(f.key, v)}</option>{/each}
			</select>
			<button
				type="button"
				class="small"
				aria-label={t.common.remove}
				onclick={() => (attrFilters = attrFilters.filter((_, j) => j !== i))}>×</button
			>
		</div>
	{/each}
</div>

<ul class="grid">
	{#each shown as p (p.id)}
		{@const reminder = nextReminder.get(p.id)}
		<li>
			<a
				class="card object"
				href={objectHref(p.id)}
				{@attach canEdit() &&
					dropFiles((files) => openPhotoEvent(files.map(uncropped), p.id), isMedia)}
			>
				{#if p.coverPhotoId}
					<img src={photoUrl(p.coverPhotoId, 's')} alt="" loading="lazy" />
				{:else}
					<div class="placeholder" aria-hidden="true">{[...p.name][0]?.toUpperCase()}</div>
				{/if}
				<div class="body">
					<strong>{p.name}</strong>
					{#if !p.active}<span class="badge">{t.objects.inactive}</span>{/if}
					{#if p.stockCount !== null}<span class="badge">{t.units.count(p.stockCount)}</span>{/if}
					{#if reminder}
						<span
							class="small reminder {dueState(reminder.due, now)}"
							title={formatDue(reminder.due)}
							>🔔 {reminder.typeName} · {dueLabel(reminder.due, now)}</span
						>
					{/if}
					<dl class="small">
						{#each data.columns as label, i (label)}
							{@const date = p.stats.columns[i]}
							{#if date}
								<dt>{label}</dt>
								<dd title={formatDate(date)}>{relativeDays(date)}</dd>
							{/if}
						{/each}
					</dl>
					<p class="muted small">{summary(p.stats)}</p>
				</div>
			</a>
		</li>
	{:else}
		<li class="muted">{t.objects.empty}</li>
	{/each}
</ul>

<style>
	.agenda {
		margin-bottom: 1rem;
	}
	.agenda h2 {
		margin: 0 0 0.4rem;
	}
	.agenda ul {
		list-style: none;
		margin: 0;
		padding: 0;
		gap: 0.4rem;
	}
	.agenda li {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0.5rem 0.6rem;
	}
	.when {
		margin-left: 0.4rem;
		color: var(--muted);
	}
	.overdue .when,
	.today .when,
	.reminder.overdue,
	.reminder.today {
		color: var(--accent);
		font-weight: 600;
	}
	.search {
		position: sticky;
		top: var(--sticky-top);
		z-index: 4;
		margin: 0 -1rem;
		padding: 0.5rem 1rem;
		background: var(--bg);
	}
	.filters {
		gap: 0.5rem;
		margin-bottom: 1rem;
	}
	.segmented {
		display: inline-flex;
		border: 1px solid var(--border);
		border-radius: 10px;
		overflow: hidden;
	}
	.segmented button {
		border: none;
		border-radius: 0;
	}
	.segmented button[aria-pressed='true'] {
		background: var(--accent);
		color: var(--accent-text);
	}
	.grid {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
		gap: 0.6rem;
	}
	.object {
		display: flex;
		gap: 0.75rem;
		padding: 0.6rem;
		color: inherit;
		text-decoration: none;
		height: 100%;
	}
	.object img,
	.placeholder {
		width: 76px;
		height: 76px;
		flex: none;
		object-fit: cover;
		border-radius: 8px;
		background: var(--surface-2);
	}
	.placeholder {
		display: grid;
		place-items: center;
		font-size: 2rem;
		font-weight: 600;
		color: var(--accent);
	}
	.body {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}
	dl {
		display: grid;
		grid-template-columns: minmax(0, max-content) 1fr;
		gap: 0 0.6rem;
		margin: 0;
	}
	dt {
		color: var(--muted);
	}
	dd {
		margin: 0;
		white-space: nowrap;
	}
	p {
		margin: 0;
	}
</style>
