import { useEffect, useMemo, useState } from 'react';
import { KolPagination, KolTableStateless } from '@public-ui/react';
import type { KoliBriTableHeaderCell } from '@public-ui/components';

/** KoliBri exportiert diesen Typ in 4.2.1 nicht über den Paket-Index, daher lokal. */
type KoliBriSortDirection = 'ASC' | 'DESC' | 'NOS';

/**
 * Workaround für den Sortier-Reset in KolTableStateful (KoliBri 4.2.1).
 *
 * Statt der internen Sortierung von `kol-table-stateful` hält diese Komponente
 * Sortierung, Seite und Seitengröße selbst und rendert `kol-table-stateless`
 * plus `kol-pagination`.
 *
 * Der Unterschied zum Bug: `kol-table-stateless` hat keinen internen
 * Sortierzustand, der verloren gehen könnte. Die Props dürfen bei jedem Render
 * neu erzeugt werden – auch von TanStack Query gelieferte Arrays, die sich bei
 * jedem Refetch in der Referenz ändern.
 */

export type SortableColumn<T> = {
	/** Property-Name in den Zeilendaten. Dient gleichzeitig als Sortier-Key. */
	key: Extract<keyof T, string>;
	label: string;
	textAlign?: 'left' | 'center' | 'right';
	/** Weglassen = Spalte ist nicht sortierbar. */
	compare?: (a: T, b: T) => number;
	width?: number;
};

export type SortState = {
	key: string;
	direction: Exclude<KoliBriSortDirection, 'NOS'>;
};

type Props<T> = {
	label: string;
	columns: SortableColumn<T>[];
	data: T[];
	pageSize?: number;
	pageSizeOptions?: number[];
	initialSort?: SortState;
	/** Optional: Sortierung nach außen melden, z. B. für URL-Parameter. */
	onSortChange?: (sort: SortState | null) => void;
};

/** NOS → ASC → DESC → NOS */
function nextDirection(current: KoliBriSortDirection | undefined): SortState['direction'] | null {
	switch (current) {
		case 'ASC':
			return 'DESC';
		case 'DESC':
			return null;
		default:
			return 'ASC';
	}
}

export function SortableTable<T extends Record<string, unknown>>({
	label,
	columns,
	data,
	pageSize: initialPageSize = 25,
	pageSizeOptions = [10, 25, 50, 100],
	initialSort,
	onSortChange,
}: Props<T>) {
	const [sort, setSort] = useState<SortState | null>(initialSort ?? null);
	const [page, setPage] = useState(1);
	const [pageSize, setPageSize] = useState(initialPageSize);

	const sortedData = useMemo(() => {
		if (!sort) {
			return data;
		}
		const column = columns.find((entry) => entry.key === sort.key);
		if (!column?.compare) {
			return data;
		}
		const compare = column.compare;
		const factor = sort.direction === 'ASC' ? 1 : -1;
		return [...data].sort((a, b) => compare(a, b) * factor);
	}, [data, columns, sort]);

	// Seite begrenzen, falls sich die Datenmenge verkleinert hat (z. B. nach einem Filter).
	const pageCount = Math.max(1, Math.ceil(sortedData.length / pageSize));
	useEffect(() => {
		if (page > pageCount) {
			setPage(pageCount);
		}
	}, [page, pageCount]);

	const pageData = useMemo(
		() => sortedData.slice((page - 1) * pageSize, page * pageSize),
		[sortedData, page, pageSize],
	);

	const headerCells = useMemo(() => {
		const cells: KoliBriTableHeaderCell[] = columns.map((column) => ({
			key: column.key,
			label: column.label,
			textAlign: column.textAlign,
			width: column.width,
			// Ein String in sortDirection schaltet den Sortier-Button frei.
			// undefined lassen = Spalte nicht sortierbar.
			...(column.compare
				? { sortDirection: (sort?.key === column.key ? sort.direction : 'NOS') as KoliBriSortDirection }
				: {}),
		}));
		return { horizontal: [cells] };
	}, [columns, sort]);

	const handleSort = (payload: { key: string; currentSortDirection: KoliBriSortDirection }) => {
		const direction = nextDirection(sort?.key === payload.key ? sort.direction : undefined);
		const next = direction ? { key: payload.key, direction } : null;
		setSort(next);
		setPage(1);
		onSortChange?.(next);
	};

	return (
		<>
			<KolTableStateless
				_label={label}
				_headerCells={headerCells}
				_data={pageData}
				_on={{
					onSort: (_event, payload) => handleSort(payload),
				}}
			/>
			<KolPagination
				_label="Seitennavigation"
				_max={sortedData.length}
				_page={page}
				_pageSize={pageSize}
				_pageSizeOptions={pageSizeOptions}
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
