<script lang="ts">
	import { untrack } from 'svelte';
	import { enhance } from '$app/forms';
	import Combobox from './Combobox.svelte';
	import DateInput from './DateInput.svelte';
	import FieldsEditor from './FieldsEditor.svelte';
	import FileInput from './FileInput.svelte';
	import MediaThumb from './MediaThumb.svelte';
	import ObjectPicker from './ObjectPicker.svelte';
	import UnitMoveFields from './UnitMoveFields.svelte';
	import ReminderFields, { type ReminderDraft } from './ReminderFields.svelte';
	import { typeCandidates as candidatesOfTypes } from './typeCandidates.ts';
	import { formatDue } from '#lib/domain/reminders.ts';
	import { formatDate, shiftDays, today } from '#lib/format.ts';
	import { t } from '#lib/i18n.ts';
	import { leaveFormOnRedirect } from '#lib/leaveForm.ts';
	import { isMedia, type EventFile } from '#lib/files.ts';
	import { uploadFiles, type Upload } from '#lib/upload.ts';
	import type { MoveRow } from '#lib/domain/unitLedger.ts';
	import { itemRow, newRow, type StockOption } from '#lib/unitMoves.ts';
	import {
		entry,
		type EventType,
		type FieldEntry,
		type PropertyValue,
		type RecordedField,
		type Reminder,
		type Vocabulary
	} from '#lib/types.ts';

	type ObjectOption = { id: number; name: string; active: boolean; attrs: Record<string, string> };
	export type EventFormInitial = {
		objectIds: number[];
		typeName: string;
		category: string | null;
		date: string;
		note: string;
		fields: RecordedField[];
		moves: MoveRow[];
		files: EventFile[];
	};

	type Props = {
		objects: ObjectOption[];
		stocks: StockOption[];
		vocab: Vocabulary;
		lastFields: Record<number, RecordedField[]>;
		histories: Record<number, Record<string, PropertyValue[]>>;
		initial: EventFormInitial;
		eventId?: number;
		files?: Upload[];
		edit?: boolean;
		/** Opened for one object of a shared event: that object, and all of the event's. */
		part?: { objectId: number; objectIds: number[] } | null;
		photoMode?: boolean;
		/** The reminder a new event completes. */
		completes?: Pick<Reminder, 'id' | 'typeName' | 'category' | 'due'> | null;
		error?: string;
	};

	let {
		objects,
		stocks,
		vocab,
		lastFields,
		histories,
		initial,
		eventId,
		files = $bindable([]),
		edit = false,
		part = null,
		photoMode = false,
		completes = null,
		error
	}: Props = $props();

	const leave = leaveFormOnRedirect();

	// The props are only the starting point. Pages re-create the form with {#key} when they
	// change.
	const start = untrack(() => {
		const s = $state.snapshot(initial);
		const ty = vocab.types.find((x) => x.name === s.typeName && x.category === s.category);
		const own = s.fields.map((f) => entry(f.target, f.key, f.value));
		const fields = !edit && !own.length && ty ? proposeFields(ty, []) : own;
		return { ...s, fields, typeId: ty?.id };
	});
	let objectIds = $state(start.objectIds);
	let typeName = $state(start.typeName);
	let date = $state(start.date);
	let note = $state(start.note);
	let fields = $state(start.fields);
	let keptFiles = $state(start.files);
	let nextRow = 0;
	let moves = $state(start.moves.map((move) => ({ id: nextRow++, move })));
	let category = $state(start.category ?? '');
	let categoryChosen = $state(!!start.typeName);
	let milestone = $state(false);
	let applyToBatch = $state(false);
	let followUp = $state<ReminderDraft | null>(null);
	let exifDate = $state<string | null>(null);
	let dateTouched = false;
	let submitting = $state(false);
	let uploaded = $state<number | null>(null);
	let uploadError = $state('');

	const named = $derived(vocab.types.filter((ty) => ty.name === typeName.trim()));
	const chosenCategory = $derived(category.trim() || null);
	const type = $derived(named.find((ty) => ty.category === chosenCategory));
	const isNewType = $derived(typeName.trim() !== '' && !type);
	const mustChoose = $derived(named.length > 1 && !categoryChosen);
	const typeCandidates = $derived(candidatesOfTypes(vocab.types));

	let lastName = start.typeName.trim();
	$effect(() => {
		const name = typeName.trim();
		if (name === lastName) return;
		lastName = name;
		const matches = vocab.types.filter((ty) => ty.name === name);
		category = (matches.length === 1 && matches[0].category) || '';
		categoryChosen = matches.length < 2;
	});

	function chooseCategory(value: string) {
		category = value;
		categoryChosen = true;
	}

	// An emptied field only counts as a choice when at most one category has the name.
	function typeCategory(value: string) {
		category = value;
		categoryChosen = value.trim() !== '' || named.length < 2;
	}
	const history = $derived(objectIds.length === 1 ? (histories[objectIds[0]] ?? {}) : undefined);

	let appliedTypeId = start.typeId;
	$effect(() => {
		if (type && type.id !== appliedTypeId) {
			appliedTypeId = type.id;
			fields = proposeFields(type, $state.snapshot(fields));
		}
	});

	function proposeFields(ty: EventType, own: FieldEntry[]): FieldEntry[] {
		const last = lastFields[ty.id] ?? [];
		const proposed = ty.fields.map((f) => {
			const mine = own.find((o) => o.key === f.key && o.value);
			const learned =
				f.target === 'event'
					? last.find((l) => l.key === f.key && l.target === f.target)?.value
					: '';
			return entry(f.target, f.key, mine?.value || f.default || learned || '');
		});
		const extra = own.filter((o) => o.key && o.value && !proposed.some((p) => p.key === o.key));
		return [...proposed, ...extra];
	}

	const movesShown = $derived(stocks.length > 0 && !(part && !applyToBatch));

	/** An event of the stock itself adds units, one of a single item puts units into it. */
	function addMove() {
		const isStock = (id: number) => stocks.some((s) => s.id === id);
		const stock = objectIds.find(isStock);
		const [only] = objectIds.length === 1 ? objectIds : [];
		const move =
			only === undefined || only === stock
				? newRow(stocks, { stock, from: 'new', to: null })
				: newRow(stocks, { stock, to: itemRow(only) });
		moves.push({ id: nextRow++, move });
	}

	function onExifDate(d: string) {
		exifDate = d;
		if (photoMode && !dateTouched) date = d;
	}

	function setDate(d: string) {
		date = d;
		dateTouched = true;
	}
</script>

<form
	method="POST"
	action="?/save"
	class="stack"
	use:enhance={async ({ formData, cancel }) => {
		if (mustChoose) {
			cancel();
			document.getElementById('category')?.focus();
			return;
		}
		submitting = true;
		uploadError = '';
		let newFiles: string[];
		try {
			uploaded = 0;
			newFiles = await uploadFiles(files, (n) => (uploaded = n));
		} catch (e) {
			uploadError = (e as Error).message;
			submitting = false;
			cancel();
			return;
		} finally {
			uploaded = null;
		}
		formData.set(
			'payload',
			JSON.stringify({
				objectIds,
				typeName,
				category,
				milestone,
				date,
				note,
				fields,
				moves: movesShown ? moves.map((m) => m.move) : [],
				files: [...keptFiles.map((f) => f.id), ...newFiles],
				only: part && !applyToBatch ? part.objectId : null
			})
		);
		if (completes) formData.set('completes', String(completes.id));
		if (followUp) formData.set('followUp', JSON.stringify(followUp));
		return async (submitted) => {
			await leave(submitted);
			submitting = false;
		};
	}}
>
	{#if photoMode}
		<FileInput bind:files onexifdate={onExifDate} documents />
	{/if}

	{#if completes}
		<p class="hint">🔔 {t.reminders.completing(completes.typeName, formatDue(completes.due))}</p>
	{/if}

	<div>
		<span class="label muted small">{t.events.objects}</span>
		<ObjectPicker {objects} bind:selected={objectIds} multiple={!edit} />
	</div>

	<div class="stack tight">
		<label for="type">{t.events.type}</label>
		<Combobox id="type" bind:value={typeName} candidates={typeCandidates} required />
	</div>

	<div class="stack tight">
		<label for="category">{t.events.category}</label>
		{#if named.length > 1}
			<p class="hint small">{t.events.chooseCategory(typeName.trim())}</p>
			<div class="row">
				{#each named as ty (ty.id)}
					<button
						type="button"
						class="small"
						aria-pressed={categoryChosen && chosenCategory === ty.category}
						onclick={() => chooseCategory(ty.category ?? '')}
						>{ty.category ?? t.types.noCategory}</button
					>
				{/each}
			</div>
		{/if}
		<Combobox
			id="category"
			bind:value={() => category, typeCategory}
			candidates={vocab.categories}
		/>
		{#if type}
			{#if type.milestone}
				<p class="row small"><span class="badge milestone">★ {t.events.milestone}</span></p>
			{/if}
			{#if type.hint}<p class="hint">💡 {type.hint}</p>{/if}
		{:else if isNewType && !mustChoose}
			<div class="new-type stack tight">
				<strong class="small"
					>{t.events.newTypeIn(typeName.trim(), chosenCategory ?? t.types.noCategory)}</strong
				>
				<label class="check"
					><input type="checkbox" bind:checked={milestone} /> {t.events.milestone}</label
				>
			</div>
		{/if}
	</div>

	<div class="stack tight">
		<label for="date">{t.events.date}</label>
		<div class="row">
			<div class="grow">
				<DateInput id="date" bind:value={date} required onchange={() => (dateTouched = true)} />
			</div>
			<button type="button" class="small" onclick={() => setDate(today())}>{t.date.today}</button>
			<button type="button" class="small" onclick={() => setDate(shiftDays(today(), -1))}
				>{t.date.yesterday}</button
			>
		</div>
		{#if exifDate && exifDate !== date}
			<div>
				<button type="button" class="small" onclick={() => setDate(exifDate!)}
					>{t.events.exifDate(formatDate(exifDate))}</button
				>
			</div>
		{/if}
	</div>

	<fieldset>
		<legend>{t.events.fields}</legend>
		<FieldsEditor
			bind:fields
			{vocab}
			typeId={type?.id}
			showTarget
			convertsDetails
			{history}
			{date}
			{eventId}
		/>
	</fieldset>

	{#if movesShown}
		<fieldset class="stack">
			<legend>{t.units.total}</legend>
			{#each moves as row, i (row.id)}
				<div class="move stack">
					<UnitMoveFields bind:move={moves[i].move} {stocks} />
					<div>
						<button
							type="button"
							class="small"
							onclick={() => (moves = moves.filter((m) => m !== row))}>{t.units.removeMove}</button
						>
					</div>
				</div>
			{/each}
			<div><button type="button" class="small" onclick={addMove}>{t.units.addRow}</button></div>
		</fieldset>
	{/if}

	<label>
		{t.events.note}
		<textarea bind:value={note} rows="3"></textarea>
	</label>

	{#if !photoMode}
		<fieldset>
			<legend>{t.events.photos}</legend>
			{#if keptFiles.length}
				<ul class="kept">
					{#each keptFiles as file (file.id)}
						<li title={file.name}>
							{#if isMedia({ type: file.mime, name: file.name })}
								<MediaThumb {file} />
							{:else}
								<span class="doc small">📄 {file.name}</span>
							{/if}
							<button
								type="button"
								class="small"
								aria-label="{t.events.removePhoto}: {file.name}"
								onclick={() => (keptFiles = keptFiles.filter((k) => k !== file))}>×</button
							>
						</li>
					{/each}
				</ul>
			{/if}
			<FileInput bind:files onexifdate={onExifDate} documents />
		</fieldset>
	{/if}

	{#if !edit}
		<fieldset class="stack">
			<legend>{completes ? t.reminders.again : t.reminders.set}</legend>
			{#if followUp}
				<div class="reminder stack">
					<ReminderFields bind:draft={followUp} types={vocab.types} categories={vocab.categories} />
					<div>
						<button type="button" class="small" onclick={() => (followUp = null)}
							>{t.common.remove}</button
						>
					</div>
				</div>
			{:else}
				<div>
					<button
						type="button"
						class="small"
						onclick={() =>
							(followUp = {
								typeName: completes?.typeName ?? '',
								category: completes?.category ?? '',
								due: null,
								note: ''
							})}>+ {t.reminders.add}</button
					>
				</div>
			{/if}
		</fieldset>
	{/if}

	{#if part}
		{@const { objectId, objectIds: all } = part}
		<label class="check"
			><input
				type="checkbox"
				bind:checked={
					() => applyToBatch,
					(on) => {
						applyToBatch = on;
						objectIds = on ? [...all] : [objectId];
					}
				}
			/>
			{t.events.applyToBatch(all.length)}</label
		>
	{/if}

	{#if error}<p class="error" role="alert">{error}</p>{/if}
	{#if uploadError}<p class="error" role="alert">{uploadError}</p>{/if}
	{#if mustChoose}<p class="error" role="alert">{t.events.categoryRequired}</p>{/if}

	<div class="sticky-actions">
		<button class="primary" disabled={submitting || mustChoose}
			>{uploaded !== null && files.length
				? t.files.uploading(uploaded, files.length)
				: t.common.save}</button
		>
	</div>
</form>

<style>
	.tight {
		gap: 0.3rem;
	}
	.label {
		display: block;
		margin-bottom: 0.3rem;
	}
	p.row {
		margin: 0;
	}
	fieldset {
		border: none;
		margin: 0;
		padding: 0;
	}
	legend {
		padding: 0;
		margin-bottom: 0.4rem;
		color: var(--muted);
		font-size: 0.9rem;
	}
	button[aria-pressed='true'] {
		background: var(--accent);
		color: var(--accent-text);
	}
	.move {
		padding: 0.6rem;
		border-radius: 10px;
		background: var(--surface-2);
	}
	.reminder,
	.new-type {
		padding: 0.6rem;
		border-radius: 10px;
		background: var(--surface-2);
	}
	.kept {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		list-style: none;
		margin: 0 0 0.5rem;
		padding: 0;
	}
	.kept li {
		position: relative;
		width: 88px;
		height: 88px;
		border-radius: 8px;
		overflow: hidden;
		background: var(--surface-2);
	}
	.doc {
		display: block;
		padding: 0.4rem;
		overflow: hidden;
		overflow-wrap: anywhere;
		height: 100%;
	}
	.kept button {
		position: absolute;
		top: 2px;
		right: 2px;
		min-height: 0;
		padding: 0 0.45rem;
	}
</style>
