import type { BridgeState, EventDoc, FinanceEntryDoc, OrganizationDoc, OrgRole } from '../types';
import { canManageEvents, canManageOrg } from '../types';
import {
  buildUnifiedFinanceSummary,
  downloadCsvFile,
  formatEur,
  formatNeco,
  generateUnifiedDatevCsv,
} from '../utils/finance';
import { todayBerlinISO } from '../utils/dates';

interface FinanceViewProps {
  org: OrganizationDoc;
  bridge: BridgeState;
  entries: FinanceEntryDoc[];
  events: EventDoc[];
  userRole: OrgRole | null;
  onDeleteEntry: (entry: FinanceEntryDoc) => void;
}

export function FinanceView({
  org,
  bridge,
  entries,
  events,
  userRole,
  onDeleteEntry,
}: FinanceViewProps) {
  if (!canManageEvents(userRole)) {
    return (
      <section className="panel">
        <h2>🔒 Finanzen &amp; Einheitlicher Export</h2>
        <div className="notice">
          Finanzbuchungen, EUR/NECO-Salden und DATEV-Exporte sind streng mandantenisoliert und erst ab der Rolle{' '}
          <strong>Event-Manager:in</strong> lesbar (Bearbeitung nur für <strong>Owner / Admin</strong>).
        </div>
      </section>
    );
  }

  const summary = buildUnifiedFinanceSummary(bridge.bookings, entries, events);
  const canEdit = canManageOrg(userRole);

  function handleExportCsv() {
    const csv = generateUnifiedDatevCsv(org.name, org.handle, summary);
    const filename = `dance-os-finanzen-${org.handle}-${todayBerlinISO()}.csv`;
    downloadCsvFile(filename, csv);
  }

  return (
    <>
      <div className="notice teal">
        <strong>€ / 💧 Strikte Währungstrennung aktiv:</strong> EUR-Buchungen und NECO-Community-Flows werden niemals vermischt. Der einheitliche DATEV/Excel-CSV-Export kombiniert sowohl bestätigte <strong>NECO-Bridge-Tickets</strong> als auch alle <strong>manuellen Einnahmen &amp; Ausgaben</strong> in getrennten Spalten (<code>Betrag_EUR</code> &amp; <code>Betrag_NECO</code>).
      </div>

      <div className="stats">
        <div className="stat">
          <label>EUR Einnahmen (Bridge + Manuell)</label>
          <strong>{formatEur(summary.eurIncomeTotal)}</strong>
          <small>
            Bridge: {formatEur(summary.eurIncomeBridge)} · Manuell: {formatEur(summary.eurIncomeManual)}
          </small>
        </div>
        <div className="stat">
          <label>EUR Ausgaben</label>
          <strong>{formatEur(summary.eurExpenseTotal)}</strong>
          <small>Raum, DJs, Roh-Kakao, Versicherungen</small>
        </div>
        <div className="stat">
          <label>Netto-Saldo EUR</label>
          <strong style={{ color: summary.eurNet >= 0 ? 'var(--lime)' : 'var(--rose)' }}>
            {formatEur(summary.eurNet)}
          </strong>
          <small>Reine Euro-Bilanz (ohne NECO)</small>
        </div>
        <div className="stat">
          <label>Netto-Saldo NECO (1:1 getrennt)</label>
          <strong style={{ color: '#7dd3fc' }}>{formatNeco(summary.necoNet)}</strong>
          <small>
            Einnahmen: {formatNeco(summary.necoIncomeTotal)} · Ausgaben: {formatNeco(summary.necoExpenseTotal)}
          </small>
        </div>
      </div>

      <section className="panel">
        <div className="intro" style={{ marginBottom: 10 }}>
          <div>
            <h2>Einheitliches Finanz-Journal ({summary.rows.length} Buchungen)</h2>
            <p className="muted">
              Vereint Bridge-Ticketverkäufe und manuelle DANCE OS Buchungen für {org.name}.
            </p>
          </div>
          <div className="rowactions">
            <button className="btn" type="button" onClick={handleExportCsv}>
              📄 Einheitlicher DATEV / Excel CSV-Export
            </button>
          </div>
        </div>

        {summary.rows.length ? (
          <div className="tablewrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Datum</th>
                  <th>Quelle</th>
                  <th>Art &amp; Kategorie</th>
                  <th>Beschreibung</th>
                  <th>Beleg</th>
                  <th>EUR</th>
                  <th>NECO</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {summary.rows.map((row) => {
                  const manualId = row.id.startsWith('manual-') ? row.id.slice(7) : null;
                  const manualEntry = manualId ? entries.find((e) => e.id === manualId) : null;
                  const sign = row.kind === 'income' ? '+' : '−';
                  return (
                    <tr key={row.id}>
                      <td>{row.date}</td>
                      <td>
                        <span className={`pill ${row.source === 'NECO Bridge' ? 'teal' : 'muted'}`}>
                          {row.source}
                        </span>
                      </td>
                      <td>
                        <span className={`pill ${row.kind === 'income' ? 'done' : 'rose'}`}>
                          {row.kind === 'income' ? 'Einnahme' : 'Ausgabe'}
                        </span>
                        <br />
                        <small style={{ color: '#8a988b' }}>{row.category}</small>
                      </td>
                      <td>
                        <b>{row.label}</b>
                        <br />
                        <small style={{ color: '#8a988b' }}>{row.eventName}</small>
                      </td>
                      <td>
                        <code>{row.receiptRef}</code>
                      </td>
                      <td>
                        {row.currency === 'EUR' ? (
                          <b style={{ color: row.kind === 'income' ? '#c8e879' : 'var(--rose)' }}>
                            {sign}
                            {formatEur(row.amount)}
                          </b>
                        ) : (
                          '–'
                        )}
                      </td>
                      <td>
                        {row.currency === 'NECO' ? (
                          <b style={{ color: '#7dd3fc' }}>
                            {sign}
                            {formatNeco(row.amount)}
                          </b>
                        ) : (
                          '–'
                        )}
                      </td>
                      <td>
                        {manualEntry && canEdit && (
                          <button
                            className="btn danger small"
                            type="button"
                            onClick={() => onDeleteEntry(manualEntry)}
                          >
                            Löschen
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            Noch keine Finanzbuchungen erfasst — klicke oben rechts auf „＋ Buchung erfassen“ oder synchronisiere bezahlte Bridge-Tickets.
          </div>
        )}
      </section>
    </>
  );
}
