import { VORGAENGE, type Vorgang } from './data';

/**
 * Dummy-"Backend". Simuliert einen Endpunkt, der Sortierung und Pagination
 * serverseitig erledigt – so wie ein echter REST-Call:
 *
 *   GET /vorgaenge?page=2&pageSize=25&sortKey=name&sortDirection=ASC
 *
 * Wichtig für den Vergleich: Jede Antwort liefert FRISCHE Objekte. Genau das
 * macht ein echter Refetch (TanStack Query o. Ä.) auch – und genau daran
 * scheitert KolTableStateful, wenn zusätzlich der _headers-Prop neu entsteht.
 */

export type SortDirection = 'ASC' | 'DESC';

export type VorgangQuery = {
	page: number;
	pageSize: number;
	sortKey?: keyof Vorgang;
	sortDirection?: SortDirection;
};

export type VorgangPage = {
	rows: Vorgang[];
	total: number;
	/** Nur fürs Log: zeigt, welcher Call rausgegangen ist. */
	requestUrl: string;
};

const LATENZ_MS = 350;

function compare(a: Vorgang, b: Vorgang, key: keyof Vorgang): number {
	const left = a[key];
	const right = b[key];
	if (typeof left === 'number' && typeof right === 'number') {
		return left - right;
	}
	return String(left ?? '').localeCompare(String(right ?? ''), 'de');
}

export function fetchVorgaenge(query: VorgangQuery): Promise<VorgangPage> {
	const params = new URLSearchParams({
		page: String(query.page),
		pageSize: String(query.pageSize),
	});
	if (query.sortKey && query.sortDirection) {
		params.set('sortKey', String(query.sortKey));
		params.set('sortDirection', query.sortDirection);
	}
	const requestUrl = `/api/vorgaenge?${params.toString()}`;

	return new Promise((resolve) => {
		setTimeout(() => {
			let rows = [...VORGAENGE];

			if (query.sortKey && query.sortDirection) {
				const key = query.sortKey;
				const factor = query.sortDirection === 'ASC' ? 1 : -1;
				rows.sort((a, b) => compare(a, b, key) * factor);
			}

			const start = (query.page - 1) * query.pageSize;
			rows = rows.slice(start, start + query.pageSize).map((row) => ({ ...row }));

			resolve({ rows, total: VORGAENGE.length, requestUrl });
		}, LATENZ_MS);
	});
}
