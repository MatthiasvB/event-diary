<script lang="ts">
	import { canEdit, diaryId } from '#lib/paths.ts';
	import { resolve } from '$app/paths';
	import { t } from '#lib/i18n.ts';
	import { shortcutLabel, shortcuts } from '#lib/shortcuts.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>{t.more.title} · {data.appName}</title></svelte:head>

<h1>{t.more.title}</h1>
<nav class="stack menu">
	{#if canEdit()}
		<a class="card" href={resolve('/[diary]/types', { diary: diaryId() })}>{t.types.title}</a>
		<a class="card" href={resolve('/[diary]/maintenance', { diary: diaryId() })}
			>{t.maintenance.title}</a
		>
		<a class="card" href={resolve('/[diary]/settings', { diary: diaryId() })}>{t.settings.title}</a>
	{/if}
	<a class="card" href={resolve('/[diary]/calendar', { diary: diaryId() })}>{t.calendar.title}</a>
	<a class="card" href={resolve('/[diary]/diary', { diary: diaryId() })}
		>{t.diary.menu(data.requiresLogin, data.diary.role === 'owner')}</a
	>
	<a class="card" href={resolve('/?choose=1')}>{t.more.switchDiary}</a>
</nav>

{#if data.unlisted.length}
	<section>
		<h2>{t.objects.unlisted}</h2>
		<ul class="links">
			{#each data.unlisted as o (o.id)}
				<li>
					<a href={resolve('/[diary]/objects/[id]', { diary: diaryId(), id: String(o.id) })}
						>{o.name}</a
					>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<section class="desktop-only">
	<h2>{t.shortcuts.title}</h2>
	<dl class="attrs">
		{#each shortcuts.filter((s) => !s.edits || canEdit()) as s (s.key)}
			<dt><kbd>{shortcutLabel(s.key)}</kbd></dt>
			<dd>{s.label}</dd>
		{/each}
	</dl>
	<p class="muted small">{t.shortcuts.hint}</p>
</section>

{#if data.requiresLogin}
	<form method="POST" action="/logout" class="logout stack">
		<p class="muted small">{t.login.loggedInAs(data.user ?? '')}</p>
		<div><button>{t.login.logout}</button></div>
	</form>
{/if}

<style>
	.menu {
		gap: 0.5rem;
	}
	.links {
		margin: 0;
		padding-left: 1.2rem;
	}
	kbd {
		padding: 0.05rem 0.4rem;
		border: 1px solid var(--border);
		border-radius: 6px;
		background: var(--surface);
		font: inherit;
		font-size: 0.9rem;
	}
	section p {
		margin: 0.5rem 0 0;
	}
	.menu a {
		text-decoration: none;
		color: var(--text);
		font-weight: 500;
	}
	.logout {
		margin-top: 2rem;
		gap: 0.4rem;
	}
	p {
		margin: 0;
	}
</style>
