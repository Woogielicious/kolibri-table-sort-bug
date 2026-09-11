import { useEffect, useRef } from 'react';

import { SortableTable, type SortableColumn } from './SortableTable';
import { VORGAENGE, type Vorgang } from './data';
import { emitLog } from './logBus';

type Props = {
	/** ändert sich bei jedem Scroll-Event / Button-Klick und erzwingt ein Rerender */
	rerenderToken: number;
};

/**
 * Gegenprobe zum Bug: Hier werden Spalten UND Daten bei jedem Render bewusst neu
 * erzeugt – also genau die Konstellation, die KolTableStateful die Sortierung kostet.
 * Die Workaround-Komponente hält den Sortierzustand selbst und übersteht das.
 */
export function WorkaroundSection({ rerenderToken }: Props) {
	const renderCountRef = useRef(0);
	renderCountRef.current += 1;

	useEffect(() => {
		emitLog('render', `Workaround-Tabelle: Rerender #${renderCountRef.current} [Token ${rerenderToken}]`);
	});

	const text = (key: keyof Vorgang) => (a: Vorgang, b: Vorgang) =>
		String(a[key] ?? '').localeCompare(String(b[key] ?? ''), 'de');

	// Absichtlich ungememoized – neue Referenzen bei jedem Render.
	const columns: SortableColumn<Vorgang>[] = [
		{ key: 'aktenzeichen', label: 'Aktenzeichen', compare: text('aktenzeichen') },
		{ key: 'name', label: 'Name', compare: text('name') },
		{ key: 'referat', label: 'Referat', compare: text('referat') },
		{ key: 'ort', label: 'Ort', compare: text('ort') },
		{ key: 'betrag', label: 'Betrag (€)', textAlign: 'right', compare: (a, b) => a.betrag - b.betrag },
		{ key: 'eingang', label: 'Eingang', compare: text('eingang') },
	];
	const data = VORGAENGE.map((row) => ({ ...row }));

	return <SortableTable label="Vorgänge (Workaround)" columns={columns} data={data} pageSize={25} />;
}
