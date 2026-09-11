import { useEffect, useRef, useState } from 'react';
import { KolPagination, KolTableStateless } from '@public-ui/react';
import type { KoliBriTableHeaderCell } from '@public-ui/components';

import type { Vorgang } from './data';
import { fetchVorgaenge, type SortDirection } from './fakeApi';
import { emitLog } from './logBus';

/** KoliBri exportiert diesen Typ in 4.2.1 nicht über den Paket-Index. */
type KoliBriSortDirection = 'ASC' | 'DESC' | 'NOS';

type Sort = { key: keyof Vorgang; direction: SortDirection };

type Spalte = {
	key: keyof Vorgang;
	label: string;
	textAlign?: 'left' | 'center' | 'right';
	sortierbar?: boolean;
};

const SPALTEN: Spalte[] = [
	{ key: 'aktenzeichen', label: 'Aktenzeichen', sortierbar: true },
	{ key: 'name', label: 'Name', sortierbar: true },
	{ key: 'referat', label: 'Referat', sortierbar: true },
	{ key: 'ort', label: 'Ort', sortierbar: true },
	{ key: 'betrag', label: 'Betrag (€)', textAlign: 'right', sortierbar: true },
	{ key: 'eingang', label: 'Eingang', sortierbar: true },
];

/** NOS → ASC → DESC → NOS */
function nextDirection(current: SortDirection | undefined): SortDirection | null {
	if (current === 'ASC') return 'DESC';
	if (current === 'DESC') return null;
	return 'ASC';
}

type Props = {
	/** ändert sich bei jedem Scroll-Event und erzwingt ein Rerender */
	rerenderToken: number;
};

/**
 * Variante mit "Backend": Sortierung und Pagination werden als Query-Parameter
 * an eine Dummy-API geschickt, die Tabelle rendert nur, was zurückkommt.
 *
 * Das entspricht dem realistischen Fall (TanStack Query, RxJS-Service o. Ä.):
 * Jede Antwort ist ein neues Array, die Referenzen ändern sich ständig – und
 * trotzdem bleibt die Sortierung stabil, weil sie im React-State liegt und
 * nicht in der Komponente.
 */
export function ServerTableSection({ rerenderToken }: Props) {
	const [sort, setSort] = useState<Sort | null>(null);
	const [page, setPage] = useState(1);
	const [pageSize, setPageSize] = useState(25);

	const [rows, setRows] = useState<Vorgang[]>([]);
	const [total, setTotal] = useState(0);
	const [laedt, setLaedt] = useState(true);

	const renderCountRef = useRef(0);
	renderCountRef.current += 1;

	useEffect(() => {
		emitLog('render', `Server-Tabelle: Rerender #${renderCountRef.current} [Token ${rerenderToken}]`);
	});

	// Der "API-Call". Läuft bei jeder Änderung von Sortierung, Seite oder Seitengröße.
	useEffect(() => {
		let abgebrochen = false;
		setLaedt(true);

		void fetchVorgaenge({
			page,
			pageSize,
			sortKey: sort?.key,
			sortDirection: sort?.direction,
		}).then((antwort) => {
			if (abgebrochen) {
				return;
			}
			setRows(antwort.rows);
			setTotal(antwort.total);
			setLaedt(false);
			emitLog('info', `API → ${antwort.requestUrl} (${antwort.rows.length} von ${antwort.total} Zeilen)`);
		});

		return () => {
			abgebrochen = true;
		};
	}, [sort, page, pageSize]);

	// Bewusst ohne useMemo: neue Referenz bei jedem Render. Für die stateless
	// Tabelle ist das unkritisch, sie hält keinen eigenen Sortierzustand.
	const headerCells: { horizontal: KoliBriTableHeaderCell[][] } = {
		horizontal: [
			SPALTEN.map((spalte) => ({
				key: String(spalte.key),
				label: spalte.label,
				textAlign: spalte.textAlign,
				...(spalte.sortierbar
					? {
							sortDirection: (sort?.key === spalte.key ? sort.direction : 'NOS') as KoliBriSortDirection,
						}
					: {}),
			})),
		],
	};

	const handleSort = (key: string) => {
		const aktuell = sort?.key === key ? sort.direction : undefined;
		const richtung = nextDirection(aktuell);
		setSort(richtung ? { key: key as keyof Vorgang, direction: richtung } : null);
		setPage(1);
	};

	return (
		<>
			<p className={sort ? 'sortstatus sortstatus--sorted' : 'sortstatus'}>
				<strong>Aktueller Request:</strong> /api/vorgaenge?page={page}&amp;pageSize={pageSize}
				{sort ? `&sortKey=${String(sort.key)}&sortDirection=${sort.direction}` : ''}
				{laedt ? ' — lädt …' : ''}
			</p>

			<KolTableStateless
				_label="Vorgänge (serverseitig sortiert und paginiert)"
				_headerCells={headerCells}
				_data={rows}
				_on={{
					onSort: (_event, payload) => handleSort(payload.key),
				}}
			/>

			<KolPagination
				_label="Seitennavigation"
				_max={total}
				_page={page}
				_pageSize={pageSize}
				_pageSizeOptions={[10, 25, 50, 100]}
				_on={{
					onClick: (_event, value) => setPage(value),
					onChangePage: (_event, value) => setPage(value),
					onChangePageSize: (_event, value) => {
						setPageSize(value);
						setPage(1);
					},
				}}
			/>
		</>
	);
}
