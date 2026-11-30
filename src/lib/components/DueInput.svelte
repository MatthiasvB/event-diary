<script lang="ts">
	import { untrack } from 'svelte';
	import { dueLabel, formatDue, parseDue } from '#lib/domain/reminders.ts';
	import { today } from '#lib/format.ts';
	import { t } from '#lib/i18n.ts';
	import type { Due } from '#lib/types.ts';

	type Props = { value: Due | null; id?: string; required?: boolean };
	let { value = $bindable(null), id, required }: Props = $props();

	const uid = $props.id();
	const WEEKS = [1, 2, 4, 6];
	let text = $state(untrack(() => (value ? formatDue(value) : '')));
	let field: HTMLInputElement;
	let picker: HTMLInputElement;

	const resolved = $derived(value && text.trim() !== formatDue(value) ? value : null);

	$effect(() => {
		field.setCustomValidity(text.trim() && !value ? t.reminders.badDue : '');
	});

	function enter(input: string) {
		text = input;
		value = parseDue(input, new Date());
	}

	function openPicker() {
		picker.value = value?.date ?? '';
		try {
			picker.showPicker();
		} catch {
			picker.focus();
			picker.click();
		}
	}

	function picked() {
		if (picker.value) enter(value?.time ? `${picker.value} ${value.time}` : picker.value);
	}
</script>

<div class="stack tight">
	<div class="due-input">
		<input
			bind:this={field}
			{id}
			{required}
			value={text}
			type="text"
			autocomplete="off"
			autocapitalize="off"
			spellcheck="false"
			placeholder={t.reminders.duePlaceholder}
			aria-describedby="{uid}-help"
			aria-invalid={!!text.trim() && !value}
			oninput={(e) => enter(e.currentTarget.value)}
		/>
		<button type="button" class="calendar" aria-label={t.date.openCalendar} onclick={openPicker}>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<rect x="3.5" y="5" width="17" height="15" rx="2" />
				<path d="M3.5 10h17M8 3v4M16 3v4" />
			</svg>
		</button>
		<input
			bind:this={picker}
			type="date"
			class="picker"
			tabindex="-1"
			aria-hidden="true"
			onchange={picked}
		/>
	</div>
	{#if resolved}
		<span class="small resolved"
			>{t.reminders.dueIs(formatDue(resolved))} · {dueLabel(resolved, today())}</span
		>
	{/if}
	<span id="{uid}-help" class="muted small">{t.reminders.dueHelp}</span>
	<div class="row">
		{#each WEEKS as weeks (weeks)}
			<button type="button" class="small" onclick={() => enter(`${weeks}w`)}
				>{t.reminders.inWeeks(weeks)}</button
			>
		{/each}
	</div>
</div>

<style>
	.tight {
		gap: 0.3rem;
	}
	.due-input {
		position: relative;
		display: flex;
		gap: 0.35rem;
	}
	.due-input > input[type='text'] {
		flex: 1;
		min-width: 0;
		font-variant-numeric: tabular-nums;
	}
	.resolved {
		color: var(--accent);
	}
	.calendar {
		flex: none;
		width: 44px;
		padding: 0;
	}
	.calendar svg {
		width: 22px;
		height: 22px;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
	}
	/* Invisible, but present for showPicker(). */
	.due-input > .picker {
		position: absolute;
		right: 0;
		bottom: 0;
		width: 44px;
		min-height: 0;
		height: 1px;
		padding: 0;
		border: 0;
		opacity: 0;
		pointer-events: none;
	}
</style>
