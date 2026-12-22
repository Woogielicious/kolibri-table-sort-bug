/**
 * Dieselbe Tabelle zweimal: einmal als KolTableStateful, einmal als
 * KolTableStateless. Gleiche Daten, gleiche Spalten, gleiches Aussehen.
 *
 * Die Datei ist als Nachschlagewerk gedacht – sie kompiliert gegen
 * @public-ui/components 4.2.1 und zeigt, welche Typen wo gebraucht werden.
 */
import { useMemo, useState } from 'react';
import { KolPagination, KolTableStateful, KolTableStateless } from '@public-ui/react';
import type { KoliBriTableCell, KoliBriTableHeaderCell, KoliBriTableHeaderCellWithLogic } from '@public-ui/components';

import { VORGAENGE, type Vorgang } from './data';

/* ------------------------------------------------------------------ *
 * Typen, die KoliBri 4.2.1 NICHT über den Paket-Index exportiert.
 * Beide müssen im Projekt lokal deklariert werden.
 * ------------------------------------------------------------------ */
type KoliBriSortDirection = 'ASC' | 'DESC' | 'NOS';

/** Entspricht KoliBriTableRender. Vier Parameter – weniger zu verwenden ist erlaubt, mehr nicht. */
type ZellRender = (el: HTMLElement, cell: KoliBriTableCell, row: unknown, data: unknown[]) => string | void;

const PAGE_SIZE = 10;

const renderLinksbuendig: ZellRender = (el, cell) => {
	el.style.textAlign = 'left';
	el.textContent = String(cell.label ?? '');
};

/* ================================================================== *
 * VARIANTE A – KolTableStateful
 *
 * KoliBri hält Sortierung und Seite selbst. Die Vergleichsfunktion steht
 * in der Spaltendefinition, die Pagination ist ein Prop.
 * ================================================================== */
export function TabelleStateful() {
	// Muss memoisiert sein, sonst verliert die Tabelle bei jedem Rerender die
	// Sortierung (public-ui/kolibri#11091).
	const headers = useMemo(
		(): { horizontal: KoliBriTableHeaderCellWithLogic[][] } => ({
			horizontal: [
				[
					{
						key: 'name',
						label: 'Name',
						width: 240,
						render: renderLinksbuendig,
						// compareFn gibt es NUR am Stateful.
						compareFn: (a, b) => String(a.name).localeCompare(String(b.name), 'de'),
					},
					{
						key: 'ort',
						label: 'Ort',
						width: 160,
						render: renderLinksbuendig,
						compareFn: (a, b) => String(a.ort).localeCompare(String(b.ort), 'de'),
					},
					{
						key: 'betrag',
						label: 'Betrag (€)',
						width: 160,
						textAlign: 'right',
						compareFn: (a, b) => Number(a.betrag) - Number(b.betrag),
					},
				],
			],
		}),
		[],
	);

	// Ebenfalls memoisiert – ein instabiles _pagination-Objekt wirft die
	// Tabelle bei jedem Rerender zurück auf Seite 1.
	const pagination = useMemo(() => ({ _page: 1, _pageSize: PAGE_SIZE, _pageSizeOptions: [10, 25, 50] }), []);

	const data = useMemo(() => VORGAENGE as unknown as Array<Record<string, unknown>>, []);

	return (
		<KolTableStateful
			_label="Vorgänge (stateful)"
			_headers={headers}
			_data={data}
			_pagination={pagination}
			_paginationPosition="bottom"
		/>
	);
}

/* ================================================================== *
 * VARIANTE B – KolTableStateless
 *
 * Sortierung und Seite liegen im React-State. KoliBri rendert nur und
 * meldet Klicks über onSort. Pagination ist eine eigene Komponente.
 * ================================================================== */

/** Eigene Spaltenbeschreibung: trägt das, was KoliBri am Stateless nicht mehr kennt. */
type Spalte = {
	key: Extract<keyof Vorgang, string>;
	label: string;
	width?: number;
	textAlign?: 'left' | 'center' | 'right';
	render?: ZellRender;
	/** Weglassen = Spalte ist nicht sortierbar. */
	compare?: (a: Vorgang, b: Vorgang) => number;
};

const SPALTEN: Spalte[] = [
	{
		key: 'name',
		label: 'Name',
		width: 240,
		render: renderLinksbuendig,
		compare: (a, b) => a.name.localeCompare(b.name, 'de'),
	},
	{
		key: 'ort',
		label: 'Ort',
		width: 160,
		render: renderLinksbuendig,
		compare: (a, b) => a.ort.localeCompare(b.ort, 'de'),
	},
	{
		key: 'betrag',
		label: 'Betrag (€)',
		width: 160,
		textAlign: 'right',
		compare: (a, b) => a.betrag - b.betrag,
	},
];

type Sortierung = { key: string; direction: 'ASC' | 'DESC' };

/** NOS → ASC → DESC → NOS */
function naechsteRichtung(aktuell: 'ASC' | 'DESC' | undefined): 'ASC' | 'DESC' | null {
	if (aktuell === 'ASC') return 'DESC';
	if (aktuell === 'DESC') return null;
	return 'ASC';
}

export function TabelleStateless() {
	const [sort, setSort] = useState<Sortierung | null>(null);
	const [page, setPage] = useState(1);
	const [pageSize, setPageSize] = useState(PAGE_SIZE);

	// 1. Sortieren macht jetzt die Anwendung.
	const sortiert = useMemo(() => {
		if (!sort) return VORGAENGE;
		const compare = SPALTEN.find((s) => s.key === sort.key)?.compare;
		if (!compare) return VORGAENGE;
		const faktor = sort.direction === 'ASC' ? 1 : -1;
		return [...VORGAENGE].sort((a, b) => compare(a, b) * faktor);
	}, [sort]);

	// 2. Seite schneiden macht jetzt auch die Anwendung.
	const seite = useMemo(
		() => sortiert.slice((page - 1) * pageSize, page * pageSize) as unknown as Array<Record<string, unknown>>,
		[sortiert, page, pageSize],
	);

	// 3. _headerCells statt _headers. Kein compareFn, dafür sortDirection
	//    als AKTUELLER Zustand. Darf ruhig bei jedem Render neu entstehen.
	const headerCells: { horizontal: KoliBriTableHeaderCell[][] } = {
		horizontal: [
			SPALTEN.map((spalte) => ({
				key: spalte.key,
				label: spalte.label,
				width: spalte.width,
				textAlign: spalte.textAlign,
				render: spalte.render,
				// Ein String schaltet den Sortier-Button frei. Feld weglassen = nicht sortierbar.
				...(spalte.compare
					? { sortDirection: (sort?.key === spalte.key ? sort.direction : 'NOS') as KoliBriSortDirection }
					: {}),
			})),
		],
	};

	return (
		<>
			<KolTableStateless
				_label="Vorgänge (stateless)"
				_headerCells={headerCells}
				_data={seite}
				_on={{
					onSort: (_event, { key, currentSortDirection }) => {
						// currentSortDirection ist der ANGEZEIGTE Zustand, die nächste Stufe bestimmt ihr.
						void currentSortDirection;
						const aktuell = sort?.key === key ? sort.direction : undefined;
						const richtung = naechsteRichtung(aktuell);
						setSort(richtung ? { key, direction: richtung } : null);
						setPage(1);
					},
				}}
			/>

			{/* 4. Pagination ist eine eigene Komponente. */}
			<KolPagination
				// Die Zeile „Einträge x bis y von z" baut das Stateful intern.
				// Am Stateless muss man sie selbst zusammensetzen.
				_label={`Einträge ${(page - 1) * pageSize + 1} bis ${Math.min(page * pageSize, sortiert.length)} von ${sortiert.length}`}
				// _max ist die Gesamtzahl der DATENSÄTZE, nicht der Seiten.
				_max={sortiert.length}
				_page={page}
				_pageSize={pageSize}
				_pageSizeOptions={[10, 25, 50]}
				_on={{
					onClick: (_e, wert) => setPage(wert),
					onChangePage: (_e, wert) => setPage(wert),
					onChangePageSize: (_e, wert) => {
						setPageSize(wert);
						setPage(1);
					},
				}}
			/>
		</>
	);
}

/** Beide nebeneinander, auf demselben Datenbestand. */
export function VergleichTabelle() {
	return (
		<div className="vergleich">
			<div>
				<h3>KolTableStateful</h3>
				<TabelleStateful />
			</div>
			<div>
				<h3>KolTableStateless</h3>
				<TabelleStateless />
			</div>
		</div>
	);
}
