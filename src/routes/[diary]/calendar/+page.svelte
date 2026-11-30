<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { t } from '#lib/i18n.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// The address is only in the response that created it.
	const feedUrl = $derived(form?.path ? new URL(form.path, page.url.origin).href : '');
	const webcalUrl = $derived(feedUrl.replace(/^https?:/, 'webcal:'));
	let copied = $state(false);

	async function copy() {
		await navigator.clipboard.writeText(feedUrl);
		copied = true;
	}
</script>

<svelte:head><title>{t.calendar.title} · {data.diary.name}</title></svelte:head>

<h1>{t.calendar.title}</h1>
<p class="muted">{t.calendar.hint}</p>
<p class="muted small">{t.calendar.apps}</p>

{#if feedUrl}
	<div class="card stack">
		<span class="small">{t.calendar.secret}</span>
		<input readonly value={feedUrl} onfocus={(e) => e.currentTarget.select()} />
		<div class="row">
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
			<a class="button small primary" href={webcalUrl}>{t.calendar.open}</a>
			<button type="button" class="small" onclick={copy}
				>{copied ? `✓ ${t.calendar.copied}` : t.calendar.copy}</button
			>
		</div>
	</div>
{:else if data.feed}
	<p>{t.calendar.active}</p>
{/if}

{#if data.feed}
	<form
		method="POST"
		action="?/alarm"
		class="stack alarm"
		use:enhance={() =>
			async ({ update }) =>
				update({ reset: false })}
	>
		<label class="row">
			{t.calendar.alarm}
			<input type="time" name="alarmTime" value={data.feed.alarmTime} required />
			<button class="small">{t.common.save}</button>
		</label>
		<span class="muted small">{t.calendar.alarmHint}</span>
		{#if form?.error}<p class="error" role="alert">{form.error}</p>{/if}
		{#if form?.message}<p class="notice">{form.message}</p>{/if}
	</form>
{/if}

<div class="row actions">
	<form
		method="POST"
		action="?/create"
		use:enhance={({ cancel }) => {
			if (data.feed && !confirm(t.calendar.confirmRenew)) cancel();
			copied = false;
		}}
	>
		<button class={data.feed ? '' : 'primary'}
			>{data.feed ? t.calendar.renew : t.calendar.create}</button
		>
	</form>
	{#if data.feed}
		<form
			method="POST"
			action="?/stop"
			use:enhance={({ cancel }) => {
				if (!confirm(t.calendar.confirmStop)) cancel();
			}}
		>
			<button>{t.calendar.stop}</button>
		</form>
	{/if}
</div>

<style>
	.alarm {
		gap: 0.3rem;
		margin-top: 1rem;
	}
	.alarm input {
		width: auto;
	}
	.actions {
		margin-top: 1rem;
	}
	p {
		margin: 0 0 0.5rem;
	}
</style>
