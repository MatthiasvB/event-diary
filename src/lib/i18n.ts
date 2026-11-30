export const locale = 'de-DE';

const n = (count: number, one: string, many: string) =>
	count === 1 ? `1 ${one}` : `${count} ${many}`;

const quoted = (names: string[]) => names.map((name) => `„${name}“`).join(', ');

type Impact = { events: number; files: number; reminders: number };

const listed = (parts: string[]) =>
	parts.length > 1 ? `${parts.slice(0, -1).join(', ')} und ${parts.at(-1)}` : (parts[0] ?? '');

const confirmWithEvents = (what: string, impact: Impact) => {
	const counts = [
		[impact.events, 'Ereignis', 'Ereignisse'],
		[impact.files, 'Datei', 'Dateien'],
		[impact.reminders, 'Erinnerung', 'Erinnerungen']
	] as const;
	const doomed = counts.filter(([count]) => count > 0);
	const single = doomed.length === 1 && doomed[0][0] === 1;
	return (
		`${what} endgültig löschen?` +
		(doomed.length
			? ` Dabei ${single ? 'wird' : 'werden'} ${listed(doomed.map(([count, one, many]) => n(count, one, many)))} gelöscht.`
			: '') +
		' Das kann nicht rückgängig gemacht werden.'
	);
};

export const t = {
	nav: {
		objects: 'Objekte',
		events: 'Ereignisse',
		add: 'Erfassen',
		photo: 'Foto',
		more: 'Mehr'
	},
	common: {
		save: 'Speichern',
		cancel: 'Abbrechen',
		delete: 'Löschen',
		edit: 'Bearbeiten',
		repeat: 'Wiederholen',
		back: 'Zurück',
		all: 'Alle',
		none: 'Keine',
		yes: 'Ja',
		no: 'Nein',
		search: 'Suchen',
		filter: 'Filter',
		reset: 'Zurücksetzen',
		add: 'Hinzufügen',
		remove: 'Entfernen',
		apply: 'Übernehmen',
		confirmDelete: 'Wirklich löschen? Das kann nicht rückgängig gemacht werden.',
		clear: 'Leeren'
	},
	combobox: {
		create: (v: string) => `+ Neu: „${v}“`,
		similar: 'Gibt es schon ähnlich:',
		use: (v: string) => `„${v}“ verwenden`
	},
	date: {
		today: 'Heute',
		yesterday: 'Gestern',
		daysAgo: (n: number) => `vor ${n} Tagen`,
		inDays: (n: number) => `in ${n} Tagen`,
		placeholder: 'JJJJ-MM-TT',
		openCalendar: 'Kalender öffnen',
		clear: 'Datum leeren',
		invalid: 'Bitte ein gültiges Datum als JJJJ-MM-TT eingeben.',
		invalidTime: 'Bitte eine Uhrzeit als HH:MM eingeben.'
	},
	login: {
		title: 'Anmelden',
		username: 'Benutzername',
		password: 'Passwort',
		submit: 'Anmelden',
		failed: 'Benutzername oder Passwort falsch.',
		throttled: 'Zu viele Fehlversuche. Bitte später erneut versuchen.',
		logout: 'Abmelden',
		loggedInAs: (u: string) => `Angemeldet als ${u}`
	},
	objects: {
		title: 'Objekte',
		new: 'Neues Objekt',
		edit: 'Objekt bearbeiten',
		name: 'Name',
		active: 'Aktiv',
		inactive: 'Inaktiv',
		activeFilter: { active: 'Aktive', inactive: 'Inaktive', all: 'Alle' },
		notes: 'Notizen',
		attributes: 'Eigenschaften',
		fromEvents: (key: string, count: number) =>
			`„${key}“ wurde bisher bei ${n(count, 'Ereignis', 'Ereignissen')} angegeben. Diese Werte werden zu Änderungen der Eigenschaft ihres Objekts.`,
		attributesHint:
			'Änderungen hier korrigieren den aktuellen Wert. Für Änderungen mit Datum (z. B. Umzug) ein Ereignis erfassen.',
		addAttribute: 'Eigenschaft hinzufügen',
		history: 'Verlauf',
		since: 'seit',
		initial: 'von Anfang an',
		beforeNotRecorded: 'davor: nicht erfasst',
		notRecorded: 'nicht erfasst',
		editInitial: 'ändern',
		addInitial: 'eintragen',
		initialValue: 'Wert vor der ersten Änderung',
		confirmNotRecorded: (key: string, value: string) =>
			`„${value}“ als Anfangswert von „${key}“ entfernen? Der Wert vor der ersten Änderung gilt dann als nicht erfasst.`,
		events: (n: number) => (n === 1 ? '1 Ereignis' : `${n} Ereignisse`),
		lastEvent: 'Letztes Ereignis',
		noEvents: 'Noch keine Ereignisse.',
		empty: 'Keine Objekte gefunden.',
		searchPlaceholder: 'Name oder Eigenschaft',
		addFilter: 'Nach Eigenschaft filtern',
		order: 'Sortierung',
		orders: { name: 'Name', recent: 'Zuletzt aktiv' },
		nameRequired: 'Bitte einen Namen angeben.',
		cover: 'Als Titelbild',
		saveAndNext: 'Speichern & weitere',
		created: (name: string) => `„${name}“ angelegt.`,
		view: 'Ansehen',
		photoHint: 'Das Foto wird als Ereignis gespeichert und als Titelbild verwendet.',
		isCover: 'Titelbild',
		deleteHint:
			'Löschen entfernt das Objekt mit seiner ganzen Chronik und seinen Fotos und Dateien. Ist es nur nicht mehr da (z. B. abgegeben), setze es besser auf inaktiv: Dann bleibt seine Geschichte erhalten.',
		confirmDelete: (name: string, impact: Impact) =>
			confirmWithEvents(`„${name}“`, impact) +
			'\n\nWenn das Objekt nur nicht mehr da ist: lieber abbrechen und auf inaktiv setzen.',
		timeline: 'Chronik',
		addEvent: 'Ereignis erfassen',
		takePhoto: 'Foto aufnehmen',
		fromGallery: 'Aus Galerie',
		photos: 'Fotos & Videos',
		key: 'Eigenschaft',
		value: 'Wert',
		listed: 'Auf der Startseite zeigen',
		listedHint:
			'Sonst nur über Verknüpfungen, die Auswahl und „Mehr“ erreichbar, z. B. für einen Schrank oder das Auto.',
		unlisted: 'Nicht auf der Startseite',
		stillReferenced: (names: string[]) =>
			`Kann nicht gelöscht werden: ${quoted(names)} ${names.length === 1 ? 'ist' : 'sind'} damit verknüpft, jetzt oder früher. Setze es lieber auf inaktiv.`
	},
	associations: {
		cycle: 'Das ergäbe einen Kreis: Ein Objekt kann nicht in etwas sein, das selbst darin ist.',
		here: 'Hier verknüpft',
		add: 'Hinzufügen',
		association: 'Verknüpfung',
		choose: 'Objekte wählen',
		newObject: (name: string) => `„${name}“ neu anlegen`,
		pick: 'Objekt wählen'
	},
	units: {
		stock: 'Gezählter Bestand',
		stockHint:
			'Für Dinge, die nur gezählt werden, z. B. Akkus. Ihre Stücke können später Objekten zugeordnet werden.',
		badCount: 'Bitte als Anzahl eine ganze Zahl ab 0 angeben.',
		noAssociations: 'Ein Bestand hat selbst keine Verknüpfungen. Seine Stücke werden zugeordnet.',
		locked:
			'Das lässt sich nicht mehr umstellen: Es wurden schon Stücke erfasst, oder Objekte sind damit verknüpft.',
		stocksHaveValues: (key: string, names: string[]) =>
			`„${key}“ kann keine Verknüpfung werden: ${quoted(names)} ${names.length === 1 ? 'ist ein Bestand' : 'sind Bestände'} mit einem Wert dafür.`,
		shortfall: (stock: string, place: string | null, date: string | null) =>
			`Das geht nicht: ${place === null ? `Von „${stock}“ wären` : `„${place}“ hätte`} ${date ? `am ${date}` : 'dann'} weniger als null Stück${place === null ? ' nicht zugeordnet' : ` „${stock}“`}.`,
		incomplete: 'Bitte angeben, wie viele Stücke woher und wohin gehen.',
		sameHolder: 'Woher und wohin sind dasselbe.',
		total: 'Bestand',
		count: (n: number) => `${n} Stück`,
		here: 'Stück',
		none: 'Noch keine Stücke erfasst.',
		add: '+ Dazu',
		use: '− Weg',
		assign: 'Zuordnen',
		moveHere: '+ Stück hierher',
		addRow: '+ Stück',
		stockName: 'Bestand',
		quantity: 'Anzahl',
		less: 'Eins weniger',
		more: 'Eins mehr',
		from: 'Woher',
		to: 'Wohin',
		new: 'Neu',
		unassigned: 'Nicht zugeordnet',
		usedUp: 'Verbraucht',
		date: 'Datum',
		fromStart: 'Ohne Datum gilt es von Anfang an.',
		moves: 'Verlauf',
		withEvent: (type: string) => `mit „${type}“`,
		of: (n: number, name: string) => `${n} × ${name}`,
		own: (n: number) => (n ? `davon ${n} direkt` : 'weiter innen'),
		removeMove: 'Entfernen',
		confirmRemove: 'Diesen Eintrag entfernen?'
	},

	events: {
		title: 'Ereignisse',
		new: 'Ereignis erfassen',
		edit: 'Ereignis bearbeiten',
		confirmDelete: (type: string, date: string) => `„${type}“ vom ${date} löschen?`,
		objects: 'Objekt(e)',
		chooseObjects: 'Objekte wählen',
		selectedObjects: (n: number) => (n === 1 ? '1 Objekt' : `${n} Objekte`),
		selectAllMatching: (n: number) => `Alle ${n} auswählen`,
		clearSelection: 'Auswahl leeren',
		onlyActive: 'nur aktive',
		date: 'Datum',
		type: 'Ereignis',
		category: 'Kategorie',
		milestone: 'Meilenstein',
		note: 'Notiz',
		fields: 'Angaben',
		addField: 'Angabe hinzufügen',
		fieldKey: 'Angabe',
		fieldValue: 'Wert',
		targetObject: 'als Eigenschaft des Objekts',
		targetObjectHint:
			'Wird zur Eigenschaft des Objekts, die dieses Ereignis ab seinem Datum ändert.',
		changesProperty: 'ändert Eigenschaft',
		tagProperty: 'Eigenschaft',
		tagDetail: 'Angabe',
		becomesProperty: (key: string, count: number) =>
			`Auch ${count === 1 ? 'die bisherige Angabe' : `die bisherigen ${count} Angaben`} „${key}“ ${count === 1 ? 'wird' : 'werden'} dann zur Änderung der Eigenschaft ihres Objekts.`,
		before: (v: string) => `vorher: ${v}`,
		previous: 'Wert davor:',
		previousValue: 'eintragen …',
		previousOther: 'anderer Wert …',
		previousPlaceholder: 'Wert vor dieser Änderung',
		previousHint:
			'Die erste erfasste Änderung kann den Wert davor festhalten (oder als nicht erfasst markieren).',
		photos: 'Fotos & Dateien',
		camera: 'Kamera',
		gallery: 'Galerie',
		exifDate: (d: string) => `Aufnahmedatum übernehmen: ${d}`,
		newTypeIn: (name: string, category: string) => `Neuer Ereignistyp „${name}“ in „${category}“`,
		chooseCategory: (name: string) =>
			`„${name}“ gibt es in mehreren Kategorien. Welche ist gemeint?`,
		categoryRequired: 'Bitte eine Kategorie wählen.',
		applyToBatch: (n: number) => `Für alle ${n} Objekte dieser Sammelbuchung übernehmen`,
		batch: (n: number) => `Sammelbuchung (${n})`,
		removePhoto: 'Entfernen',
		noObjects: 'Bitte mindestens ein Objekt wählen.',
		noType: 'Bitte ein Ereignis angeben.',
		badDate: 'Bitte ein gültiges Datum angeben.',
		saved: (n: number) => (n === 1 ? 'Ereignis gespeichert.' : `${n} Ereignisse gespeichert.`),
		empty: 'Keine Ereignisse gefunden.',
		from: 'von',
		to: 'bis',
		allObjects: 'Alle Objekte',
		allTypes: 'Alle Ereignisse',
		allCategories: 'Alle Kategorien',
		more: 'Mehr anzeigen',
		searchPlaceholder: 'Ereignis oder Notiz durchsuchen',
		showMore: 'Ganzen Text anzeigen',
		showLess: 'Weniger anzeigen',
		photoType: 'Foto dokumentiert',
		photoTypeCategory: 'Sonstiges'
	},
	reminders: {
		title: 'Erinnerungen',
		due: 'Fällig',
		soon: 'Demnächst',
		planned: 'Geplant',
		add: 'Erinnerung',
		set: 'Erinnerung setzen',
		again: 'Erneut erinnern',
		what: 'Was ist zu tun?',
		whatHint: 'Ein Ereignistyp, z. B. „Zurückstellen“. Beim Erledigen wird er erfasst.',
		category: 'Kategorie',
		chooseCategory: 'Welche Kategorie?',
		on: 'Fällig',
		duePlaceholder: 'z. B. 2026-09-14 oder 1mo 3d',
		dueHelp:
			'Ein Datum (2026-09-14), mit Uhrzeit (2026-09-14 18:00) oder eine Spanne ab jetzt: 1mo 3d 6h ist in einem Monat, drei Tagen und sechs Stunden. y Jahre, mo Monate, w Wochen, d Tage, h Stunden, m Minuten. Mit h oder m gibt es eine Uhrzeit.',
		dueIs: (due: string) => `→ ${due}`,
		inWeeks: (n: number) => (n === 1 ? 'in 1 Woche' : `in ${n} Wochen`),
		note: 'Notiz',
		complete: 'Erledigt …',
		reschedule: 'Verschieben',
		discard: 'Verwerfen',
		confirmDiscard: (type: string) => `Erinnerung „${type}“ verwerfen?`,
		alsoFor: (names: string[]) => `auch für ${names.join(', ')}`,
		completing: (type: string, due: string) =>
			`Erledigt die Erinnerung „${type}“ vom ${due} für die gewählten Objekte.`,
		noType: 'Bitte angeben, was zu tun ist.',
		badDue:
			'Bitte ein Datum wie 2026-09-14, 2026-09-14 18:00 oder eine Spanne wie 1mo 3d 6h angeben.',
		none: 'Nichts geplant.'
	},
	calendar: {
		title: 'Kalender abonnieren',
		hint: 'Mit einer privaten Adresse zeigt die Kalender-App auf dem Handy die Erinnerungen dieses Tagebuchs an und meldet sich, wenn sie fällig sind. Die App fragt die Adresse selbst regelmäßig ab, je nach App alle 15 Minuten bis einmal am Tag.',
		alarm: 'Meldung um',
		alarmHint:
			'Für Erinnerungen ohne Uhrzeit, am Fälligkeitstag. Erinnerungen mit Uhrzeit melden sich zu ihrer Zeit.',
		alarmSaved: 'Gespeichert. Die Kalender-App übernimmt es beim nächsten Abruf.',
		apps: 'iPhone: Einstellungen → Kalender → Accounts → Kalenderabo hinzufügen. Android: z. B. mit der App ICSx⁵. Google Kalender lädt Abos nur selten neu.',
		secret: 'Wer die Adresse kennt, kann die Erinnerungen lesen. Sie wird nur jetzt angezeigt.',
		create: 'Adresse erzeugen',
		renew: 'Neue Adresse erzeugen',
		confirmRenew: 'Die bisherige Adresse funktioniert danach nicht mehr. Fortfahren?',
		active: 'Ein Kalender-Abo ist eingerichtet.',
		stop: 'Abo beenden',
		confirmStop: 'Kalender-Abo beenden? Die Adresse funktioniert danach nicht mehr.',
		open: 'Im Kalender öffnen',
		copy: 'Kopieren',
		copied: 'Kopiert.'
	},
	types: {
		title: 'Ereignistypen',
		edit: 'Ereignistyp bearbeiten',
		name: 'Name',
		hint: 'Hinweis bei der Erfassung',
		fields: 'Übliche Angaben',
		fieldsHint:
			'Werden bei der Erfassung vorgeschlagen. Ohne Vorgabewert wird der Wert der letzten Verwendung vorgeschlagen.',
		default: 'Vorgabe',
		count: (n: number) => `${n}×`,
		unused: 'unbenutzt',
		renameHint: 'Umbenennen und Zusammenführen unter „Daten pflegen“.',
		deleteHint:
			'Löschen entfernt den Ereignistyp mit allen seinen Ereignissen und deren Fotos und Dateien. Eigenschaften, die diese Ereignisse gesetzt haben, fallen auf den vorherigen Wert zurück. Um ihn mit einem anderen Typ zusammenzulegen, stattdessen „Daten pflegen“ nutzen.',
		confirmDelete: (name: string, impact: Impact) =>
			confirmWithEvents(`Ereignistyp „${name}“`, impact),
		categoryTaken: (name: string, category: string) =>
			`In „${category || 'Ohne Kategorie'}“ gibt es „${name}“ schon. Zum Zusammenführen „Daten pflegen“ nutzen.`,
		deleteCategory: 'Kategorie löschen',
		confirmDeleteCategory: (category: string, types: number, impact: Impact) =>
			confirmWithEvents(
				`Kategorie „${category}“ mit ${n(types, 'Ereignistyp', 'Ereignistypen')}`,
				impact
			) +
			'\n\nEigenschaften, die diese Ereignisse gesetzt haben, fallen auf den vorherigen Wert zurück.',
		noCategory: 'Ohne Kategorie'
	},
	maintenance: {
		title: 'Daten pflegen',
		intro:
			'Werte umbenennen oder zusammenführen. Wird ein bestehender Wert als neuer Name gewählt, werden beide zusammengeführt und alle Einträge angepasst.',
		kinds: {
			category: 'Kategorien',
			type: 'Ereignistypen',
			key: 'Namen von Angaben/Eigenschaften',
			value: 'Werte'
		},
		chooseKey: 'Angabe/Eigenschaft',
		duplicates: 'Mögliche Doppelungen',
		noDuplicates: 'Keine ähnlichen Werte gefunden.',
		merge: 'Zusammenführen',
		mergeInto: (from: string, to: string) => `„${from}“ in „${to}“ zusammenführen`,
		renameTo: 'Neuer Name',
		uses: (n: number) => `${n}×`,
		done: (n: number) => `${n} Einträge angepasst.`,
		willMerge: (to: string) => `„${to}“ existiert bereits – die Werte werden zusammengeführt.`,
		unusedName: 'Dieser Name hat keine Werte und kann gelöscht werden.',
		confirmDeleteName: (name: string) =>
			`„${name}“ löschen? Ereignistypen, die es vorschlagen, schlagen es dann nicht mehr vor.`,
		nameDeleted: (name: string) => `„${name}“ gelöscht.`,
		nameInUse: (name: string) => `„${name}“ hat Werte und kann nicht gelöscht werden.`
	},
	photos: {
		dropHint: 'oder Fotos hierher ziehen',
		cropTitle: 'Foto zuschneiden',
		crop: 'Zuschneiden',
		keepWhole: 'Ganzes Foto'
	},
	fieldKinds: {
		kind: 'Art der Werte',
		names: { text: 'Text', date: 'Datum', number: 'Zahl', object: 'Objekt' },
		unit: 'Einheit',
		unitPlaceholder: 'z. B. cm',
		suggest: 'Werte vorschlagen',
		saved: (key: string) => `„${key}“ gespeichert.`
	},
	files: {
		add: 'Datei',
		dropHint: 'oder Dateien hierher ziehen',
		view: 'Ansehen',
		uploading: (done: number, total: number) => `Lade hoch … ${done}/${total}`,
		tooLarge: (name: string, max?: number) =>
			`„${name}“ ist zu groß für den Server` +
			(max ? ` (höchstens ${Math.floor(max / 1024 ** 2)} MB pro Datei).` : '.'),
		uploadFailed: (name: string) => `„${name}“ konnte nicht hochgeladen werden.`,
		missing: 'Eine hochgeladene Datei fehlt. Bitte die Dateien erneut hinzufügen.'
	},
	gallery: {
		showAll: (n: number) => `Alle ${n} anzeigen`,
		longPressHint: 'Lange drücken, um ein Foto als Titelbild zu wählen.',
		coverHelp: 'Wie wähle ich das Titelbild?',
		previous: 'Vorheriges Foto',
		next: 'Nächstes Foto',
		original: 'Original',
		close: 'Schließen'
	},
	settings: {
		title: 'Einstellungen',
		overview: 'Spalten der Übersicht',
		overviewHint: 'Für jede Spalte wird das letzte Datum der gewählten Ereignistypen angezeigt.',
		label: 'Bezeichnung',
		types: 'Ereignistypen',
		addColumn: 'Spalte hinzufügen',
		up: 'Nach oben',
		down: 'Nach unten',
		saved: 'Gespeichert.',
		propertyOrder: 'Reihenfolge der Eigenschaften',
		propertyOrderHint:
			'In dieser Reihenfolge stehen die Eigenschaften auf jedem Objekt und im Formular. Neue Eigenschaften kommen ans Ende, alphabetisch.',
		alphabetical: 'Alphabetisch sortieren',
		noProperties: 'Noch keine Eigenschaften.'
	},
	more: {
		title: 'Mehr',
		switchDiary: 'Alle Tagebücher'
	},
	diary: {
		title: 'Tagebuch',
		menu: (sharing: boolean, owner: boolean) =>
			!sharing ? 'Tagebuch' : owner ? 'Tagebuch & Teilen' : 'Tagebuch & Mitglieder',
		name: 'Name',
		roles: { owner: 'Besitzer', editor: 'Kann bearbeiten', viewer: 'Nur ansehen' },
		yourRole: (role: string) => `Deine Berechtigung: ${role}`,
		share: 'Teilen',
		shareHint:
			'Erstelle einen Einladungslink und schicke ihn der Person, mit der du das Tagebuch teilen willst. Er gilt 7 Tage und nur für eine Person; sie meldet sich mit ihrem eigenen Konto an.',
		role: 'Berechtigung',
		createInvite: 'Einladungslink erstellen',
		inviteCreated: 'Einladungslink (wird nur jetzt angezeigt):',
		copy: 'Kopieren',
		copied: 'Kopiert',
		shareLink: 'Teilen…',
		shareText: (name: string) => `Einladung zum Tagebuch „${name}“`,
		openInvites: 'Offene Einladungen',
		inviteLine: (role: string, until: string) => `${role}, gültig bis ${until}`,
		revoke: 'Widerrufen',
		members: 'Mitglieder',
		you: 'du',
		remove: 'Entfernen',
		confirmRemove: (user: string) =>
			`${user} aus dem Tagebuch entfernen? Der Zugriff endet sofort.`,
		leave: 'Tagebuch verlassen',
		confirmLeave: (name: string) =>
			`„${name}“ verlassen? Um wieder Zugriff zu bekommen, brauchst du eine neue Einladung.`,
		delete: 'Tagebuch löschen',
		deleteHint:
			'Löscht das Tagebuch mit allen Objekten, Ereignissen, Fotos und Dateien, auch für alle, mit denen es geteilt ist.',
		confirmDelete: (name: string, c: { objects: number; events: number; files: number }) =>
			`Tagebuch „${name}“ mit ${n(c.objects, 'Objekt', 'Objekten')}, ${n(c.events, 'Ereignis', 'Ereignissen')} und ${n(c.files, 'Datei', 'Dateien')} endgültig löschen? Das kann nicht rückgängig gemacht werden.`
	},
	invite: {
		title: 'Einladung',
		text: (by: string, name: string, role: string) =>
			`${by} lädt dich zum Tagebuch „${name}“ ein. Berechtigung: ${role}.`,
		accept: 'Annehmen',
		invalid:
			'Dieser Einladungslink ist ungültig, schon benutzt oder abgelaufen. Bitte um einen neuen.',
		already: 'Du hast bereits Zugriff auf dieses Tagebuch.',
		open: 'Tagebuch öffnen'
	},
	diaries: {
		title: 'Tagebücher',
		empty: 'Noch kein Tagebuch vorhanden.',
		new: 'Neues Tagebuch',
		name: 'Name',
		nameRequired: 'Bitte einen Namen angeben.',
		type: 'Art',
		types: { objects: 'Ereignistagebuch' },
		create: 'Anlegen',
		shareHint: 'Für welches Tagebuch sind die geteilten Fotos?'
	},
	shortcuts: {
		title: 'Tastenkürzel',
		hint: 'Am Computer; auf dem Mac mit ⌘ statt Strg.',
		modifier: 'Strg',
		home: 'Übersicht',
		newObject: 'Neues Objekt',
		newEvent: 'Ereignis erfassen (auf einer Objektseite für dieses Objekt)',
		search: 'Objekte durchsuchen',
		save: 'Formular speichern'
	},
	errors: {
		notFound: 'Nicht gefunden.',
		forbidden: 'Dafür fehlt die Berechtigung.',
		generic: 'Etwas ist schiefgelaufen.'
	}
};
