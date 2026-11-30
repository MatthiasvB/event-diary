<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import DueInput from './DueInput.svelte';
	import ReminderFields, { type ReminderDraft } from './ReminderFields.svelte';
	import { canEdit, diaryId } from '#lib/paths.ts';
	import { dueLabel, dueState, formatDue } from '#lib/domain/reminders.ts';
	import { today } from '#lib/format.ts';
	import { t } from '#lib/i18n.ts';
	import type { Candidate } from '#lib/suggest.ts';
	import type { Due, EventTypeStats, Reminder } from '#lib/types.ts';

	type Props = {
		reminders: Reminder[];
		objectId: number;
		types: EventTypeStats[];
		categories: Candidate[];
		error?: string;
	};
	let { reminders, objectId, types, categories, error }: Props = $props();

	let draft = $state<ReminderDraft | null>(null);
	let moving = $state<{ id: number; due: Due | null } | null>(null);
	const now = today();
	const completeHref = (id: number) =>
		resolve(`/[diary]/events/new?reminder=${id}`, { diary: diaryId() });
	const closeOnSuccess =
		() =>
		async ({ result, update }: { result: { type: string }; update: () => Promise<void> }) => {
			await update();
			if (result.type === 'success') {
				draft = null;
				moving = null;
			}
		};
</script>

{#if reminders.length || canEdit()}
	<section class="stack planned">
		<h2>{t.reminders.planned}</h2>
		{#if reminders.length}
			<ul class="stack">
				{#each reminders as r (r.id)}
					{@const others = r.objects.filter((o) => o.id !== objectId)}
					<li class="card stack {dueState(r.due, now)}">
						<div>
							<strong>🔔 {r.typeName}</strong>
							{#if r.category}<span class="muted small">{r.category}</span>{/if}
							<div class="small">
								<span class="when">{dueLabel(r.due, now)}</span>
								<span class="muted">· {formatDue(r.due)}</span>
							</div>
							{#if r.note}<p class="small note">{r.note}</p>{/if}
							{#if others.length}
								<p class="muted small">{t.reminders.alsoFor(others.map((o) => o.name))}</p>
							{/if}
						</div>
						{#if canEdit()}
							{#if moving?.id === r.id}
								<form
									method="POST"
									action="?/reschedule"
									class="stack"
									use:enhance={closeOnSuccess}
								>
									<input type="hidden" name="id" value={r.id} />
									<input type="hidden" name="due" value={JSON.stringify(moving.due)} />
									<DueInput bind:value={moving.due} required />
									<div class="row">
										<button class="small primary">{t.common.save}</button>
										<button type="button" class="small" onclick={() => (moving = null)}
											>{t.common.cancel}</button
										>
									</div>
								</form>
							{:else}
								<div class="row">
									<a class="button small primary" href={completeHref(r.id)}
										>{t.reminders.complete}</a
									>
									<button
										type="button"
										class="small"
										onclick={() => (moving = { id: r.id, due: r.due })}
										>{t.reminders.reschedule}</button
									>
									<form
										method="POST"
										action="?/discardReminder"
										use:enhance={({ cancel }) => {
											if (!confirm(t.reminders.confirmDiscard(r.typeName))) cancel();
										}}
									>
										<input type="hidden" name="id" value={r.id} />
										<button class="small">{t.reminders.discard}</button>
									</form>
								</div>
							{/if}
						{/if}
					</li>
				{/each}
			</ul>
		{:else}
			<p class="muted">{t.reminders.none}</p>
		{/if}
		{#if canEdit()}
			{#if draft}
				<form method="POST" action="?/addReminder" class="card stack" use:enhance={closeOnSuccess}>
					<input type="hidden" name="reminder" value={JSON.stringify(draft)} />
					<ReminderFields bind:draft {types} {categories} />
					{#if error}<p class="error" role="alert">{error}</p>{/if}
					<div class="row">
						<button class="primary">{t.common.save}</button>
						<button type="button" onclick={() => (draft = null)}>{t.common.cancel}</button>
					</div>
				</form>
			{:else}
				<div>
					<button
						type="button"
						onclick={() => (draft = { typeName: '', category: '', due: null, note: '' })}
						>+ {t.reminders.add}</button
					>
				</div>
			{/if}
		{/if}
	</section>
{/if}

<style>
	.planned {
		gap: 0.6rem;
	}
	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		gap: 0.5rem;
	}
	li {
		gap: 0.5rem;
	}
	.overdue .when,
	.today .when {
		color: var(--accent);
		font-weight: 600;
	}
	.note {
		margin: 0.2rem 0 0;
		white-space: pre-line;
	}
	p {
		margin: 0;
	}
</style>
