import type {
  BridgeState,
  ComplianceCategory,
  ComplianceDoc,
  EventDoc,
  FinanceEntryDoc,
  OrganizationDoc,
  OrgRole,
} from '../types';
import { canManageEvents, canManageOrg } from '../types';
import { buildUnifiedFinanceSummary, formatEur, formatNeco } from '../utils/finance';
import { formatDateDE } from '../utils/dates';

const CATEGORY_LABELS: Record<ComplianceCategory, string> = {
  music_docs: 'Musik- & Setlist-Dokumentation',
  insurance: 'Veranstalter-Versicherung',
  tax_receipts: 'Steuer- & Belegarchiv',
  venue_safety: 'Hallen-Sicherheit & Barrierefreiheit',
  transparency: 'Öffentlicher Jahresbericht',
};

interface ComplianceViewProps {
  org: OrganizationDoc;
  records: ComplianceDoc[];
  events: EventDoc[];
  bridge: BridgeState;
  finances: FinanceEntryDoc[];
  userRole: OrgRole | null;
  onChangeStatus: (record: ComplianceDoc, status: ComplianceDoc['status']) => void;
}

export function ComplianceView({
  org,
  records,
  events,
  bridge,
  finances,
  userRole,
  onChangeStatus,
}: ComplianceViewProps) {
  if (!canManageEvents(userRole)) {
    return (
      <section className="panel">
        <h2>🔒 Nachweise, Dokumentation &amp; Transparenzbericht</h2>
        <div className="notice">
          Musik-Dokumentation, Versicherungsnachweise und Jahresbericht-Entwürfe sind ab der Rolle{' '}
          <strong>Event-Manager:in</strong> einsehbar (Bearbeitung für <strong>Owner / Admin</strong>).
        </div>
      </section>
    );
  }

  const canEdit = canManageOrg(userRole);
  const financeSummary = buildUnifiedFinanceSummary(bridge.bookings, finances, events);
  const doneCount = records.filter((r) => r.status === 'Erledigt' || r.status === 'Dokumentiert').length;

  return (
    <>
      <div className="pagegrid">
        <section className="panel">
          <h2>Dokumentations- &amp; Nachweis-Status</h2>
          <p className="muted">
            Musik-Setlists, Haftpflicht, Hallen-Checklisten und Steuerbelege an einem ruhigen Ort.
          </p>
          <div className="metric">
            {doneCount} / {records.length} dokumentiert
          </div>
          <div className="bar">
            <i style={{ width: `${records.length ? (doneCount / records.length) * 100 : 0}%` }} />
          </div>
          <p className="muted" style={{ marginTop: 10 }}>
            Alle Änderungen werden automatisch im unveränderlichen Organisations-Audit-Log protokolliert.
          </p>
        </section>

        <section className="panel">
          <h2>Transparenz- &amp; Jahresbericht (Vorschau)</h2>
          <p className="muted">
            Offene Gemeinwohl-Übersicht für Verein, Community &amp; Fördermitglieder ({org.name}).
          </p>
          <div className="listrow">
            <div className="eventinfo">
              <b>Veröffentlichte Community-Events</b>
              <small>Synchron im HEAVEN Organismus</small>
            </div>
            <span className="pill done">{events.filter((e) => e.published).length} Events</span>
          </div>
          <div className="listrow">
            <div className="eventinfo">
              <b>Euro-Gesamtbilanz (EUR)</b>
              <small>
                Einnahmen {formatEur(financeSummary.eurIncomeTotal)} · Ausgaben {formatEur(financeSummary.eurExpenseTotal)}
              </small>
            </div>
            <span className="pill">{formatEur(financeSummary.eurNet)}</span>
          </div>
          <div className="listrow">
            <div className="eventinfo">
              <b>NECO Community-Wertfluss (1:1 getrennt)</b>
              <small>
                Einnahmen {formatNeco(financeSummary.necoIncomeTotal)} · Ausgaben {formatNeco(financeSummary.necoExpenseTotal)}
              </small>
            </div>
            <span className="pill teal">{formatNeco(financeSummary.necoNet)}</span>
          </div>
        </section>
      </div>

      <section className="panel">
        <h2>Nachweise &amp; Rechtliche Checklisten ({org.name})</h2>
        <p className="muted">
          Strukturierte Ablage für Musik-Dokumentation, Versicherungen, Belegpflichten und Sicherheits-Checks.
        </p>

        {records.length ? (
          <div className="tablewrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Bereich</th>
                  <th>Nachweis / Aufgabe</th>
                  <th>Fällig</th>
                  <th>Referenz</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <span className="pill muted">{CATEGORY_LABELS[r.category]}</span>
                    </td>
                    <td>
                      <b>{r.title}</b>
                      {r.notes && (
                        <>
                          <br />
                          <small style={{ color: '#8a988b' }}>{r.notes}</small>
                        </>
                      )}
                    </td>
                    <td>{r.dueDate ? formatDateDE(r.dueDate) : '–'}</td>
                    <td>
                      <code>{r.reference || '–'}</code>
                    </td>
                    <td>
                      {canEdit ? (
                        <select
                          aria-label={`Status für ${r.title}`}
                          value={r.status}
                          onChange={(e) =>
                            onChangeStatus(r, e.target.value as ComplianceDoc['status'])
                          }
                          style={{
                            background: '#101711',
                            color: '#edf2eb',
                            border: '1px solid #3b493d',
                            borderRadius: 6,
                            padding: '5px 8px',
                            fontSize: 11,
                          }}
                        >
                          <option value="Offen">Offen</option>
                          <option value="In Prüfung">In Prüfung</option>
                          <option value="Dokumentiert">Dokumentiert</option>
                          <option value="Erledigt">Erledigt</option>
                        </select>
                      ) : (
                        <span className={`pill ${r.status === 'Erledigt' || r.status === 'Dokumentiert' ? 'done' : 'warn'}`}>
                          {r.status}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">Noch keine Nachweise angelegt — klicke oben rechts auf „＋ Nachweis anlegen“.</div>
        )}
      </section>
    </>
  );
}
