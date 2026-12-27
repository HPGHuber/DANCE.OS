import type { EventDoc, OrganizationDoc, OrgRole } from '../types';
import { canManageEvents } from '../types';
import { computeDynamicBadge, formatDateDE } from '../utils/dates';
import { formatEur } from '../utils/finance';
import { SPIRITHEAVEN_ORIGIN } from '../services/bridge';

interface EventsViewProps {
  org: OrganizationDoc;
  events: EventDoc[];
  userRole: OrgRole | null;
  onEditEvent: (event: EventDoc) => void;
  onTogglePublish: (event: EventDoc) => void;
}

export function EventsView({
  org,
  events,
  userRole,
  onEditEvent,
  onTogglePublish,
}: EventsViewProps) {
  const sorted = events.slice().sort((a, b) => a.date.localeCompare(b.date));
  const editable = canManageEvents(userRole);

  return (
    <section className="panel">
      <h2>Eventkalender &amp; Automatischer SpiritHeaven-Feed</h2>
      <p className="muted">
        Jedes Event mit Status <strong>„Live auf SpiritHeaven“</strong> wird serverseitig direkt über{' '}
        <code>/events.json</code> (`/api/events`) veröffentlicht — inkl. dynamischer <code>HEUTE</code>/<code>MORGEN</code>-Badges.
      </p>

      <div className="toolbar">
        <span className="pill">{sorted.length} Termine gesamt</span>
        <span className="pill done">{sorted.filter((e) => e.published).length} veröffentlicht</span>
        <a className="btn secondary small" href="/events.json" target="_blank" rel="noopener noreferrer">
          Live /events.json prüfen ↗
        </a>
        <a
          className="btn secondary small"
          href={`${SPIRITHEAVEN_ORIGIN}/?event=${encodeURIComponent(org.spaceId)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Auf SpiritHeaven öffnen ↗
        </a>
        {org.website && (
          <a className="btn secondary small" href={org.website} target="_blank" rel="noopener noreferrer">
            Offizielle Website ↗
          </a>
        )}
      </div>

      {sorted.length ? (
        <div className="tablewrap">
          <table className="table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Datum (Europe/Berlin)</th>
                <th>Ort</th>
                <th>Beitrag (EUR / NECO)</th>
                <th>Kapazität</th>
                <th>Feed-Status</th>
                <th>Aktion</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((e) => {
                const badge = computeDynamicBadge(e.date, e.name);
                return (
                  <tr key={e.id}>
                    <td>
                      <b>{e.name}</b>
                      <br />
                      <small style={{ color: '#8a998b' }}>
                        {e.time} · {e.category}
                      </small>
                    </td>
                    <td>
                      {formatDateDE(e.date)}
                      {badge && (
                        <>
                          <br />
                          <span className={`pill ${badge === 'VERGANGEN' ? 'muted' : badge === 'HEUTE' ? '' : 'teal'}`}>
                            {badge}
                          </span>
                        </>
                      )}
                    </td>
                    <td>{e.venue}</td>
                    <td>
                      <b>{formatEur(e.priceEur)}</b>
                      <br />
                      <small style={{ color: '#7dd3fc' }}>{e.priceNeco} NECO</small>
                    </td>
                    <td>{e.capacity}</td>
                    <td>
                      <span className={`pill ${e.published ? 'done' : 'warn'}`}>
                        {e.published ? '✓ Live auf SpiritHeaven' : 'Entwurf (privat)'}
                      </span>
                    </td>
                    <td className="rowactions">
                      {editable ? (
                        <>
                          <button
                            className="btn secondary small"
                            type="button"
                            onClick={() => onTogglePublish(e)}
                          >
                            {e.published ? 'Auf Entwurf' : 'Veröffentlichen'}
                          </button>
                          <button
                            className="btn secondary small"
                            type="button"
                            onClick={() => onEditEvent(e)}
                          >
                            Bearbeiten
                          </button>
                        </>
                      ) : (
                        <span className="pill muted">Nur lesend</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">Noch keine Events angelegt.</div>
      )}
    </section>
  );
}
