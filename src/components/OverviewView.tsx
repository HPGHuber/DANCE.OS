import type { BridgeState, EventDoc, NavPage, OrganizationDoc, OrgRole, TaskDoc } from '../types';
import { computeDynamicBadge, formatDateDE, formatDayMonthDE, isPastEvent } from '../utils/dates';
import { formatEur, formatNeco } from '../utils/finance';
import { BRIDGE_ORIGIN, SPIRITHEAVEN_ORIGIN } from '../services/bridge';

interface OverviewViewProps {
  org: OrganizationDoc;
  events: EventDoc[];
  tasks: TaskDoc[];
  bridge: BridgeState;
  userRole: OrgRole | null;
  onToggleTask: (task: TaskDoc) => void;
  onNavigate: (page: NavPage) => void;
}

export function OverviewView({
  org,
  events,
  tasks,
  bridge,
  userRole,
  onToggleTask,
  onNavigate,
}: OverviewViewProps) {
  const upcoming = events
    .filter((e) => !isPastEvent(e.date))
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));
  const publishedCount = events.filter((e) => e.published).length;
  const paidBookings = bridge.bookings.filter((b) => b.status === 'paid');
  const checkedInCount = bridge.bookings.filter((b) => b.checkedIn).length;
  const directEur = paidBookings.reduce((s, b) => s + Number(b.eurToOrganizer ?? b.totalEur ?? 0), 0);
  const necoBalance = bridge.necoFlow ? Number(bridge.necoFlow.balanceCents || 0) / 100 : 0;
  const doneTasks = tasks.filter((t) => t.done).length;

  return (
    <>
      <div className="banner">
        <div>
          <strong>🌱 {org.name} × SpiritHeaven × NECO.WORLD · DANCE OS 2.0</strong>
          <span>
            {org.venue}
            {org.kakaoNote ? ` · ${org.kakaoNote}` : ''}
          </span>
        </div>
        <div className="rowactions">
          <a
            className="btn small"
            href={`${SPIRITHEAVEN_ORIGIN}/?event=${encodeURIComponent(org.spaceId)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            SpiritHeaven Seite ↗
          </a>
          <a
            className="btn teal small"
            href={`${BRIDGE_ORIGIN}/spiritheaven?org=${encodeURIComponent(org.handle)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            NECO Bridge-Link ↗
          </a>
          <button className="btn secondary small" type="button" onClick={() => onNavigate('events')}>
            Live-Feed verwalten
          </button>
        </div>
      </div>

      <div className="stats">
        <div className="stat">
          <label>Veröffentlichte Events</label>
          <strong>{publishedCount}</strong>
          <small>
            {upcoming.length} kommend · live in <code>/events.json</code>
          </small>
        </div>
        <div className="stat">
          <label>Mandanten-Bridge Buchungen</label>
          <strong>{userRole ? bridge.bookings.length : '🔒'}</strong>
          <small>
            {userRole
              ? `${paidBookings.length} bezahlt · ${checkedInCount} eingecheckt`
              : 'Anmelden für isolierte Gästeliste'}
          </small>
        </div>
        <div className="stat">
          <label>Direkt-Umsatz (EUR · Bridge)</label>
          <strong>{userRole ? formatEur(directEur) : '🔒'}</strong>
          <small>0 % Plattform-Gebühr · getrennt von NECO</small>
        </div>
        <div className="stat">
          <label>Live NECO-Guthaben</label>
          <strong>{userRole ? formatNeco(necoBalance) : '🔒'}</strong>
          <small>@{org.handle} · 1 NECO = 1,00 €</small>
        </div>
      </div>

      <div className="columns">
        <section className="panel">
          <h2>Nächste Termine ({org.name})</h2>
          <p className="muted">
            Dynamisch berechnet in Europe/Berlin — veröffentlichte Termine fließen automatisch in SpiritHeaven &amp;{' '}
            <a href="/events.json" target="_blank" rel="noopener noreferrer">
              /events.json
            </a>
            .
          </p>
          {upcoming.length ? (
            upcoming.map((e) => {
              const dm = formatDayMonthDE(e.date);
              const badge = computeDynamicBadge(e.date, e.name);
              return (
                <div className="event" key={e.id}>
                  <div className="date">
                    {dm.day}
                    <small>{dm.month}</small>
                  </div>
                  <div className="eventinfo">
                    <b>
                      {e.name}{' '}
                      {badge && (
                        <span className={`pill ${badge === 'HEUTE' ? '' : badge === 'SILVESTER' ? 'teal' : 'warn'}`}>
                          {badge}
                        </span>
                      )}
                    </b>
                    <small>
                      {formatDateDE(e.date)} · {e.time} · {e.venue} · {formatEur(e.priceEur)} / {e.priceNeco} NECO
                    </small>
                  </div>
                  <span className={`pill ${e.published ? 'done' : 'muted'}`}>
                    {e.published ? 'Live' : 'Entwurf'}
                  </span>
                </div>
              );
            })
          ) : (
            <div className="empty">Aktuell keine kommenden Termine — lege oben rechts ein neues Event an.</div>
          )}
        </section>

        <section className="panel">
          <h2>Event- &amp; Operations-Checkliste</h2>
          <p className="muted">
            {userRole
              ? 'Live synchronisiert in Firestore (mandantenisoliert pro Organisation).'
              : 'Nur für angemeldete Team-Mitglieder dieser Organisation sichtbar.'}
          </p>
          {userRole ? (
            <>
              <div className="metric">
                {doneTasks} / {tasks.length}
              </div>
              <div className="bar">
                <i style={{ width: `${tasks.length ? (doneTasks / tasks.length) * 100 : 0}%` }} />
              </div>
              {tasks.length ? (
                tasks.map((t) => (
                  <button
                    key={t.id}
                    className={`task ${t.done ? 'done' : ''}`}
                    type="button"
                    onClick={() => onToggleTask(t)}
                  >
                    <span>{t.done ? '✓' : '○'}</span>
                    <span>{t.name}</span>
                    <small>{t.group}</small>
                  </button>
                ))
              ) : (
                <div className="empty">Noch keine Aufgaben angelegt.</div>
              )}
            </>
          ) : (
            <div className="notice">
              Interne Checklisten, Schichten, Bestände, Finanzen und Gästelisten sind serverseitig durch Firestore Security Rules geschützt. Melde dich an oder beanspruche diese Organisation, um das komplette Cockpit freizuschalten.
            </div>
          )}
        </section>
      </div>

      <div className="modules">
        <div className="module">
          <em>01 · MANDANTEN-ISOLATION</em>
          <br />
          <b>Firestore RBAC (5/5 Audit)</b>
          <p>Eigene Datenbank <code>dance-os</code> (eur3), 5 Rollen, Einladungen &amp; unveränderliches Audit-Log.</p>
        </div>
        <div className="module">
          <em>02 · LIVE-EVENT-FEED</em>
          <br />
          <b>Automatische Veröffentlichung</b>
          <p>Veröffentlichte Events erscheinen sofort dynamisch in <code>/events.json</code> mit Europe/Berlin-Badges.</p>
        </div>
        <div className="module">
          <em>03 · FINANZEN &amp; BRIDGE</em>
          <br />
          <b>EUR &amp; NECO strikt getrennt</b>
          <p>Abgesicherter <code>/api/bridge</code>-Proxy ohne fremde Gästelisten + vereinter DATEV/Excel CSV-Export.</p>
        </div>
      </div>
    </>
  );
}
