<script lang="ts" module>
	import type { Due } from '#lib/types.ts';

	export type ReminderDraft = { typeName: string; category: string; due: Due | null; note: string };
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import Combobox from './Combobox.svelte';
	import DueInput from './DueInput.svelte';
	import TextInput from './TextInput.svelte';
	import { typeCandidates } from './typeCandidates.ts';
	import { t } from '#lib/i18n.ts';
	import type { Candidate } from '#lib/suggest.ts';
	import type { EventTypeStats } from '#lib/types.ts';

	type Props = { draft: ReminderDraft; types: EventTypeStats[]; categories: Candidate[] };
	let { draft = $bindable(), types, categories }: Props = $props();

	const uid = $props.id();
	const named = $derived(types.filter((ty) => ty.name === draft.typeName.trim()));
	const candidates = $derived(typeCandidates(types));

	// A known name brings its category. Of several, the one chosen before stays.
	$effect(() => {
		const known = named.map((ty) => ty.category ?? '');
		const current = untrack(() => draft.category);
		if (known.length && !known.includes(current)) draft.category = known[0];
	});
</script>

<div class="stack tight">
	<label for="{uid}-type">{t.reminders.what}</label>
	<Combobox id="{uid}-type" bind:value={draft.typeName} {candidates} required />
	{#if named.length > 1}
		<span class="muted small">{t.reminders.chooseCategory}</span>
		<div class="row">
			{#each named as ty (ty.id)}
				<button
					type="button"
					class="small"
					aria-pressed={draft.category === (ty.category ?? '')}
					onclick={() => (draft.category = ty.category ?? '')}
					>{ty.category ?? t.types.noCategory}</button
				>
			{/each}
		</div>
	{:else if draft.typeName.trim() && !named.length}
		<label for="{uid}-category" class="small">{t.reminders.category}</label>
		<Combobox id="{uid}-category" bind:value={draft.category} candidates={categories} />
	{:else if !draft.typeName.trim()}
		<span class="muted small">{t.reminders.whatHint}</span>
	{/if}
</div>

<div class="stack tight">
	<label for="{uid}-due">{t.reminders.on}</label>
	<DueInput id="{uid}-due" bind:value={draft.due} required />
</div>

<label>
	{t.reminders.note}
	<TextInput bind:value={draft.note} />
</label>

<style>
	.tight {
		gap: 0.3rem;
	}
	button[aria-pressed='true'] {
		background: var(--accent);
		color: var(--accent-text);
	}
</style>
