import { useEffect, useRef, useState } from 'react';
import { KolTabs } from '@public-ui/react';

import { DebugLog } from './DebugLog';
import { SortStatus } from './SortStatus';
import { ServerTableSection } from './ServerTableSection';
import { TableSection } from './TableSection';
import { WorkaroundSection } from './WorkaroundSection';
import { VergleichTabelle } from './VergleichTabelle';
import { ROW_COUNT } from './data';
import { emitLog } from './logBus';

const TABS = [
	{ _label: 'Bug: KolTableStateful' },
	{ _label: 'Lösung: KolTableStateless' },
	{ _label: 'Lösung mit Dummy-API' },
	{ _label: 'Direkter Vergleich' },
];

export function App() {
	/* Aktiver Tab ----------------------------------------------------- */
	const [tab, setTab] = useState(0);

	/* Repro-Schalter -------------------------------------------------- */
	const [unstableHeaders, setUnstableHeaders] = useState(true);
	const [unstableData, setUnstableData] = useState(true);

	/* Rerender-Auslöser ----------------------------------------------- */
	const [rerenderToken, setRerenderToken] = useState(0);
	const [scrollCount, setScrollCount] = useState(0);
	const scrollCountRef = useRef(0);

	useEffect(() => {
		let ticking = false;
		const onScroll = () => {
			if (ticking) {
				return;
			}
			ticking = true;
			requestAnimationFrame(() => {
				ticking = false;
				// Nicht im State-Updater loggen: Der läuft in der Render-Phase, und
				// emitLog setzt State im DebugLog – React warnt dann zu Recht
				// ("Cannot update a component while rendering a different component").
				scrollCountRef.current += 1;
				emitLog('scroll', `Scroll-Event #${scrollCountRef.current} → setState → React-Rerender`);
				setScrollCount(scrollCountRef.current);
				setRerenderToken((value) => value + 1);
			});
		};
		// Bewusst nur der Seiten-Scroll. Mit { capture: true } auf document würden
		// auch Scrolls innerer Container mitgezählt – u. a. das Scroll-into-view
		// beim Fokussieren des Sortier-Buttons. Der Sortier-Klick würde sich dann
		// selbst zurücksetzen, was den Befund unnötig verwirrend macht.
		window.addEventListener('scroll', onScroll, { passive: true });
		return () => window.removeEventListener('scroll', onScroll);
	}, []);

	const bugActive = unstableHeaders || unstableData;

	return (
		<div className="page">
			<header className="page__header">
				<h1>KoliBri 4.2.1 – Sortierung geht beim Scrollen verloren</h1>
				<p className="lead">
					Alle drei Tabs arbeiten auf demselben Datenbestand aus <code>src/data.ts</code> – {ROW_COUNT}{' '}
					Dummy-Datensätze, 25 pro Seite. Unterschiedlich ist nur, welche Komponente ihn rendert und wo der
					Sortierzustand liegt.
				</p>
				<p className="note">
					Der Scroll-Listener zählt lediglich hoch und erzwingt damit ein React-Rerender – es werden keine Daten
					nachgeladen. Scroll-Events bisher: <strong>{scrollCount}</strong>, Rerenders:{' '}
					<strong>{rerenderToken}</strong>
					<button
						type="button"
						className="inline-action"
						onClick={() => {
							emitLog('info', 'Button „Rerender ohne Scroll" gedrückt');
							setRerenderToken((value) => value + 1);
						}}
					>
						Rerender ohne Scroll auslösen
					</button>
				</p>
			</header>

			<KolTabs
				_label="Varianten"
				_tabs={TABS}
				_selected={tab}
				_on={{ onSelect: (_event, index) => setTab(index as number) }}
			>
				{/* ---------------- Tab 1: der Fehler ---------------- */}
				<div className="tabpanel">
					<section className="panel">
						<h2>Reproduktion</h2>
						<ol>
							<li>
								Auf die Spaltenüberschrift <strong>Name</strong> klicken → Tabelle ist sortiert (Pfeil sichtbar).
							</li>
							<li>Die ganze Seite scrollen, mit dem Mauszeiger außerhalb der Tabelle.</li>
							<li>
								Sortier-Pfeil und Datenreihenfolge springen in den Ausgangszustand zurück – ohne Klick, ohne
								Datenänderung.
							</li>
						</ol>
						<p className="note">
							Innerhalb der Tabelle zu scrollen genügt nicht: Deren interner Scroll-Container löst kein
							<code> scroll</code>-Event auf <code>window</code> aus und damit kein Rerender.
						</p>
					</section>

					<section className="panel">
						<h2>Schalter</h2>
						<label className="switch">
							<input
								type="checkbox"
								checked={unstableHeaders}
								onChange={(event) => {
									setUnstableHeaders(event.target.checked);
									emitLog('info', `_headers-Referenz: ${event.target.checked ? 'INSTABIL (Bug)' : 'memoized (Fix)'}`);
								}}
							/>
							<span>
								<code>_headers</code> bei jedem Render neu erzeugen <em>(Hauptursache)</em>
							</span>
						</label>
						<label className="switch">
							<input
								type="checkbox"
								checked={unstableData}
								onChange={(event) => {
									setUnstableData(event.target.checked);
									emitLog('info', `_data-Referenz: ${event.target.checked ? 'INSTABIL' : 'memoized'}`);
								}}
							/>
							<span>
								<code>_data</code> bei jedem Render neu erzeugen <em>(macht den Reset in den Daten sichtbar)</em>
							</span>
						</label>

						<p className={bugActive ? 'status status--bug' : 'status status--ok'}>
							{bugActive
								? 'Bug-Modus: mindestens eine Prop-Referenz ist instabil – die Sortierung überlebt kein Rerender.'
								: 'Fix-Modus: alle Props sind memoized – die Sortierung bleibt beim Scrollen erhalten.'}
						</p>
						<p className="note">
							Beim Umschalten wird die Tabelle über <code>key</code> neu gemountet, damit beide Modi sauber
							vergleichbar sind.
						</p>
					</section>

					<section className="panel panel--wide">
						<h2>KolTableStateful</h2>
						<SortStatus />
						<TableSection
							unstableHeaders={unstableHeaders}
							unstableData={unstableData}
							rerenderToken={rerenderToken}
						/>
					</section>
				</div>

				{/* ---------------- Tab 2: Lösung clientseitig ---------------- */}
				<div className="tabpanel">
					<section className="panel">
						<h2>Sortierzustand im React-State</h2>
						<p>
							Dieselben Daten, gerendert mit <code>KolTableStateless</code> + <code>KolPagination</code>. Sortierung,
							Seite und Seitengröße liegen in der Komponente <code>SortableTable</code> (siehe{' '}
							<code>src/SortableTable.tsx</code>), nicht in KoliBri.
						</p>
						<p className="note">
							Spalten und Daten werden hier bei jedem Render bewusst neu erzeugt – also genau die Konstellation,
							die <code>KolTableStateful</code> die Sortierung kostet. Sortieren, dann scrollen oder den Button im
							Kopfbereich drücken: Die Sortierung bleibt.
						</p>
						<p className="status status--ok">
							<code>kol-table-stateless</code> hat keinen internen Sortierzustand, der verloren gehen könnte.
							Instabile Prop-Referenzen sind damit unkritisch.
						</p>
					</section>

					<section className="panel panel--wide">
						<h2>KolTableStateless, clientseitig sortiert</h2>
						<WorkaroundSection rerenderToken={rerenderToken} />
					</section>
				</div>

				{/* ---------------- Tab 3: Lösung mit API ---------------- */}
				<div className="tabpanel">
					<section className="panel">
						<h2>Sortierung und Pagination über eine API</h2>
						<p>
							Hier gehen Sortierung und Seite als Query-Parameter an eine simulierte API (
							<code>src/fakeApi.ts</code>, 350 ms Latenz) – auf denselben Datenbestand. Die Tabelle rendert nur
							das Ergebnis.
						</p>
						<p className="note">
							Jede Antwort ist ein frisches Array, wie bei einem echten Refetch, und die <code>_headerCells</code>{' '}
							entstehen bewusst ohne <code>useMemo</code> bei jedem Render neu. Die Sortierung bleibt trotzdem
							erhalten. Der jeweils abgesetzte Request steht im Debug-Log.
						</p>
					</section>

					<section className="panel panel--wide">
						<h2>KolTableStateless, serverseitig sortiert</h2>
						<ServerTableSection rerenderToken={rerenderToken} />
					</section>
				</div>
				{/* ---------------- Tab 4: beide nebeneinander ---------------- */}
				<div className="tabpanel">
					<section className="panel">
						<h2>Dieselbe Tabelle, zweimal gebaut</h2>
						<p>
							Links <code>KolTableStateful</code>, rechts <code>KolTableStateless</code> – gleiche Daten, gleiche
							Spalten. Der Quellcode beider Varianten steht in einer Datei:{' '}
							<code>src/VergleichTabelle.tsx</code>.
						</p>
						<p className="note">
							Die vier Unterschiede sind dort nummeriert: Sortieren, Seite schneiden,{' '}
							<code>_headerCells</code> statt <code>_headers</code>, und <code>KolPagination</code> als eigene
							Komponente.
						</p>
					</section>

					<section className="panel panel--wide">
						<VergleichTabelle />
					</section>
				</div>
			</KolTabs>

			<section className="panel panel--wide">
				<h2>Debug-Log</h2>
				<DebugLog />
			</section>

			<section className="panel">
				<h2>Analyse</h2>
				<p>
					Der React-Wrapper (<code>@public-ui/react</code>, Funktion <code>attachProps</code>) schreibt bei jedem
					Render sämtliche Props per <code>node[prop] = value</code> auf das Custom Element – ohne Vergleich.
					Stencil selbst vergleicht per Referenz: gleiche Referenz löst keinen <code>@Watch</code> aus, eine neue
					Referenz schon.
				</p>
				<p>
					In <code>kol-table-stateful</code> hängt am <code>_headers</code>-Watcher{' '}
					<code>initializeSortFromHeaders()</code>. Die Methode setzt zuerst bedingungslos{' '}
					<code>this.sortData = []</code> und befüllt sie danach ausschließlich aus dem statischen{' '}
					<code>cell.sortDirection</code> der Header-Definition. Die per Klick aufgebaute Sortierung ist damit weg.
				</p>
				<p>
					Kommt zusätzlich ein neues <code>_data</code>-Array, feuert dessen Watcher{' '}
					<code>updateSortedData()</code> – jetzt mit leerem <code>sortData</code> – und die Zeilen stehen wieder in
					der Ausgangsreihenfolge. Deshalb wirkt es wie ein vollständiger Reset.
				</p>
				<p className="hint">
					Die Maintainer stufen das Verhalten als gewollt ein (public-ui/kolibri#11091). Kurzfristig hilft, alle
					Objekt-Props zu memoizen – <code>_headers</code>, <code>_data</code>, <code>_pagination</code>,{' '}
					<code>_selection</code>, <code>_on</code>. Dauerhaft ist der Weg über{' '}
					<code>KolTableStateless</code> der verlässlichere, siehe Tab 2 und 3.
				</p>
			</section>
		</div>
	);
}
