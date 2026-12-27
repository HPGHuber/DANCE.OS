import type { User } from 'firebase/auth';
import type {
  ArtistDoc,
  EventDoc,
  InventoryItemDoc,
  OrganizationDoc,
  OrgRole,
  ShiftDoc,
} from '../types';
import { canManageCrew } from '../types';
import { formatEur, formatNeco } from '../utils/finance';

function eventTitleById(events: EventDoc[], id: string): string {
  return events.find((e) => e.id === id)?.name || '–';
}

export function CrewView({
  shifts,
  events,
  user,
  userRole,
  onAssignShift,
  onSelfClaimShift,
}: {
  shifts: ShiftDoc[];
  events: EventDoc[];
  user: User | null;
  userRole: OrgRole | null;
  onAssignShift: (shift: ShiftDoc) => void;
  onSelfClaimShift: (shift: ShiftDoc) => void;
}) {
  if (!userRole) {
    return (
      <section className="panel">
        <h2>🔒 Crew- &amp; Volunteer-Planung</h2>
        <div className="notice">
          Schichtpläne sind mandantenisoliert und nur für angemeldete Team-Mitglieder dieser Organisation sichtbar.
        </div>
      </section>
    );
  }

  const isLead = canManageCrew(userRole);

  return (
    <section className="panel">
      <h2>Crew- &amp; Volunteer-Planung</h2>
      <p className="muted">
        Schichten für Einlass, Roh-Kakao-Bar und Space-Holding. Volunteers können offene Schichten direkt selbst übernehmen.
      </p>
      {shifts.length ? (
        <div className="tablewrap">
          <table className="table">
            <thead>
              <tr>
                <th>Rolle</th>
                <th>Person</th>
                <th>Zeit</th>
                <th>Event</th>
                <th>Status</th>
                <th>Aktion</th>
              </tr>
            </thead>
            <tbody>
              {shifts.map((s) => {
                const isOpen = s.status === 'Offen' && !s.person && !s.assignedUid;
                return (
                  <tr key={s.id}>
                    <td>
                      <b>{s.role}</b>
                    </td>
                    <td>{s.person || 'Noch offen'}</td>
                    <td>{s.time}</td>
                    <td>{eventTitleById(events, s.eventId)}</td>
                    <td>
                      <span className={`pill ${s.person ? 'done' : 'warn'}`}>
                        {s.person ? s.status : 'Offen'}
                      </span>
                    </td>
                    <td className="rowactions">
                      {isLead ? (
                        <button
                          className="btn secondary small"
                          type="button"
                          onClick={() => onAssignShift(s)}
                        >
                          {s.person ? 'Ändern' : 'Besetzen'}
                        </button>
                      ) : isOpen && user ? (
                        <button
                          className="btn small"
                          type="button"
                          onClick={() => onSelfClaimShift(s)}
                        >
                          Ich übernehme ✓
                        </button>
                      ) : (
                        <span className="pill muted">–</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">Noch keine Schichten angelegt.</div>
      )}
    </section>
  );
}

export function RitualView({
  org,
  items,
  userRole,
  onAdjustQty,
}: {
  org: OrganizationDoc;
  items: InventoryItemDoc[];
  userRole: OrgRole | null;
  onAdjustQty: (item: InventoryItemDoc, delta: number) => void;
}) {
  if (!userRole) {
    return (
      <section className="panel">
        <h2>🔒 Cacao, Räuchern &amp; Material</h2>
        <div className="notice">
          Material- und Cacao-Bestände sind nur für angemeldete Team-Mitglieder sichtbar.
        </div>
      </section>
    );
  }

  return (
    <section className="panel">
      <h2>Cacao, Räuchern &amp; Material</h2>
      <p className="muted">{org.kakaoNote || 'Bestandsführung für Bar, Ritual & Space.'}</p>
      {items.length ? (
        <div className="tablewrap">
          <table className="table">
            <thead>
              <tr>
                <th>Artikel</th>
                <th>Kategorie</th>
                <th>Bestand</th>
                <th>Mindestmenge</th>
                <th>Aktion</th>
              </tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td>
                    <b>{i.name}</b>
                  </td>
                  <td>{i.category}</td>
                  <td>
                    <span className="pill">
                      {i.qty} {i.unit}
                    </span>{' '}
                    {i.qty <= i.min && <small style={{ color: 'var(--rose)' }}>Nachbestellen</small>}
                  </td>
                  <td>
                    {i.min} {i.unit}
                  </td>
                  <td>
                    <div className="rowactions">
                      <button
                        className="btn secondary small"
                        type="button"
                        onClick={() => onAdjustQty(i, -1)}
                      >
                        −
                      </button>
                      <button
                        className="btn secondary small"
                        type="button"
                        onClick={() => onAdjustQty(i, 1)}
                      >
                        +
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">Noch keine Bestände erfasst.</div>
      )}
    </section>
  );
}

export function ArtistsView({
  artists,
  events,
  userRole,
}: {
  artists: ArtistDoc[];
  events: EventDoc[];
  userRole: OrgRole | null;
}) {
  if (!canManageCrew(userRole)) {
    return (
      <section className="panel">
        <h2>🔒 Artists &amp; DJs (Honorar-Schutz)</h2>
        <div className="notice">
          Artist-Buchungen und interne Honorare sind geschützt und erst ab der Rolle <strong>Crew-Leitung</strong> sichtbar.
        </div>
      </section>
    );
  }

  return (
    <section className="panel">
      <h2>Artists &amp; DJs (Verifiziertes Line-up)</h2>
      <p className="muted">Offizielle DJ-Termine &amp; interne Honorarvereinbarungen (EUR &amp; NECO getrennt).</p>
      {artists.length ? (
        <div className="tablewrap">
          <table className="table">
            <thead>
              <tr>
                <th>Artist</th>
                <th>Rolle</th>
                <th>Event</th>
                <th>Honorar (EUR)</th>
                <th>Honorar (NECO)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {artists.map((a) => (
                <tr key={a.id}>
                  <td>
                    <b>{a.name}</b>
                  </td>
                  <td>{a.role}</td>
                  <td>{eventTitleById(events, a.eventId)}</td>
                  <td>{Number(a.feeEur) > 0 ? formatEur(a.feeEur) : 'intern'}</td>
                  <td>{Number(a.feeNeco) > 0 ? formatNeco(a.feeNeco) : '–'}</td>
                  <td>
                    <span className="pill done">{a.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">Noch keine Artists angelegt.</div>
      )}
    </section>
  );
}
