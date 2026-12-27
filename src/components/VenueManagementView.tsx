import { useMemo, useState } from 'react';
import type {
  KeyHandoverStatus,
  OrganizationDoc,
  OrgRole,
  PaymentStatus,
  RoomBookingDoc,
  RoomBookingStatus,
  RoomDoc,
  TenantDoc,
} from '../types';
import { canManageCrew, canManageEvents, canManageOrg } from '../types';
import { computeDynamicBadge, formatDateDE, todayBerlinISO } from '../utils/dates';
import { downloadCsvFile, formatEur, formatNeco } from '../utils/finance';

type VenueTab = 'bookings' | 'tenants' | 'rooms';

interface VenueManagementViewProps {
  org: OrganizationDoc;
  rooms: RoomDoc[];
  tenants: TenantDoc[];
  bookings: RoomBookingDoc[];
  userRole: OrgRole | null;
  onAddRoom: () => void;
  onEditRoom: (room: RoomDoc) => void;
  onAddTenant: () => void;
  onEditTenant: (tenant: TenantDoc) => void;
  onAddBooking: () => void;
  onEditBooking: (booking: RoomBookingDoc) => void;
  onUpdateBookingStatus: (booking: RoomBookingDoc, status: RoomBookingStatus, paymentStatus: PaymentStatus) => void;
  onUpdateHandover: (booking: RoomBookingDoc, keyHandover: KeyHandoverStatus, cleaningDone: boolean) => void;
  onBookRentToFinance: (booking: RoomBookingDoc) => void;
  onPublishBookingAsEvent: (booking: RoomBookingDoc) => void;
  onDeleteBooking: (booking: RoomBookingDoc) => void;
  onSwitchToOrg: (orgHandle: string) => void;
}

function timeToMinutes(hm: string): number {
  const [h, m] = hm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Detects time overlaps in the same room on the same date (ignoring Storniert).
 */
export function findBookingConflicts(bookings: RoomBookingDoc[]): Set<string> {
  const active = bookings.filter((b) => b.status !== 'Storniert');
  const conflicts = new Set<string>();
  for (let i = 0; i < active.length; i++) {
    for (let j = i + 1; j < active.length; j++) {
      const a = active[i];
      const b = active[j];
      if (a.roomId !== b.roomId || a.date !== b.date) continue;
      const aStart = timeToMinutes(a.startTime);
      const aEnd = timeToMinutes(a.endTime);
      const bStart = timeToMinutes(b.startTime);
      const bEnd = timeToMinutes(b.endTime);
      if (aStart < bEnd && bStart < aEnd) {
        conflicts.add(a.id);
        conflicts.add(b.id);
      }
    }
  }
  return conflicts;
}

function exportVenueBookingsCsv(org: OrganizationDoc, bookings: RoomBookingDoc[]): void {
  const q = (v: string | number | boolean) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const headers = [
    'Datum',
    'Start',
    'Ende',
    'Raum',
    'Mieter',
    'Veranstaltung',
    'Status',
    'Zahlung',
    'Miete_EUR',
    'Miete_NECO',
    'Kaution_EUR',
    'Schluessel',
    'Besenrein',
    'Hinweise',
  ];
  const lines = [headers.map(q).join(';')];
  for (const b of bookings) {
    lines.push(
      [
        b.date,
        b.startTime,
        b.endTime,
        b.roomName,
        b.tenantName,
        b.eventTitle,
        b.status,
        b.paymentStatus,
        b.rentEur.toFixed(2).replace('.', ','),
        b.rentNeco.toFixed(2).replace('.', ','),
        b.depositEur.toFixed(2).replace('.', ','),
        b.keyHandover,
        b.cleaningDone ? 'Ja' : 'Nein',
        b.setupNotes || '',
      ]
        .map(q)
        .join(';'),
    );
  }
  downloadCsvFile(`dance-os-belegung-${org.handle}-${todayBerlinISO()}.csv`, '\uFEFF' + lines.join('\r\n'));
}

export function VenueManagementView({
  org,
  rooms,
  tenants,
  bookings,
  userRole,
  onAddRoom,
  onEditRoom,
  onAddTenant,
  onEditTenant,
  onAddBooking,
  onEditBooking,
  onUpdateBookingStatus,
  onUpdateHandover,
  onBookRentToFinance,
  onPublishBookingAsEvent,
  onDeleteBooking,
  onSwitchToOrg,
}: VenueManagementViewProps) {
  const [tab, setTab] = useState<VenueTab>('bookings');
  const [tenantFilter, setTenantFilter] = useState<string>('ALL');

  const canEditVenue = canManageEvents(userRole);
  const canHandover = canManageCrew(userRole);
  const canFinance = canManageOrg(userRole);

  const conflictIds = useMemo(() => findBookingConflicts(bookings), [bookings]);

  const sortedBookings = useMemo(() => {
    return bookings
      .filter((b) => tenantFilter === 'ALL' || b.tenantId === tenantFilter || b.tenantName === tenantFilter)
      .slice()
      .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`));
  }, [bookings, tenantFilter]);

  const totalSqm = rooms.reduce((s, r) => s + Number(r.areaSqm || 0), 0);
  const activeBookings = bookings.filter((b) => b.status !== 'Storniert');
  const rentEurTotal = activeBookings.reduce((s, b) => s + Number(b.rentEur || 0), 0);
  const rentNecoTotal = activeBookings.reduce((s, b) => s + Number(b.rentNeco || 0), 0);
  const openRentCount = activeBookings.filter((b) => b.paymentStatus !== 'Bezahlt' && (b.rentEur > 0 || b.rentNeco > 0)).length;

  return (
    <>
      <div className="banner">
        <div>
          <strong>🏛 Event-Location &amp; Mieter-Cockpit · {org.name}</strong>
          <span>
            {org.venue}
            {org.venueNote ? ` · ${org.venueNote}` : ''}
          </span>
        </div>
        <div className="rowactions">
          {canEditVenue && (
            <>
              <button className="btn small" type="button" onClick={onAddBooking}>
                ＋ Raumbuchung
              </button>
              <button className="btn secondary small" type="button" onClick={onAddTenant}>
                ＋ Mieter anlegen
              </button>
              <button className="btn secondary small" type="button" onClick={onAddRoom}>
                ＋ Raum hinzufügen
              </button>
            </>
          )}
        </div>
      </div>

      {conflictIds.size > 0 && (
        <div className="notice danger">
          <strong>⚠ Doppelbuchung / Zeitkonflikt erkannt!</strong> {conflictIds.size} Belegungen überschneiden sich im selben Raum am selben Tag. Bitte Zeiten oder Raumzuordnung unten prüfen!
        </div>
      )}

      <div className="stats">
        <div className="stat">
          <label>Räume &amp; Fläche</label>
          <strong>{rooms.length} Räume</strong>
          <small>{totalSqm} m² Gesamtfläche · öffentlich im Katalog</small>
        </div>
        <div className="stat">
          <label>Mieter &amp; Veranstalter</label>
          <strong>{userRole ? tenants.length : '🔒'}</strong>
          <small>
            {userRole
              ? `${tenants.filter((t) => t.status === 'Stammmieter').length} Stammmieter · ${tenants.filter((t) => t.status === 'Gastmieter').length} Gastmieter`
              : 'Anmelden für Mieter-Verzeichnis'}
          </small>
        </div>
        <div className="stat">
          <label>Aktive Raumbelegungen</label>
          <strong>{userRole ? activeBookings.length : '🔒'}</strong>
          <small>
            {userRole
              ? conflictIds.size > 0
                ? `${conflictIds.size} Zeitkonflikt(e)!`
                : '✓ Keine Doppelbuchungen'
              : 'Mandantenisoliert geschützt'}
          </small>
        </div>
        <div className="stat">
          <label>Geplante Mieten (EUR / NECO)</label>
          <strong>{userRole ? formatEur(rentEurTotal) : '🔒'}</strong>
          <small>
            {userRole
              ? `${rentNecoTotal > 0 ? `${formatNeco(rentNecoTotal)} · ` : ''}${openRentCount} offen`
              : 'EUR & NECO strikt getrennt'}
          </small>
        </div>
      </div>

      <div className="toolbar">
        <button
          className={`btn small ${tab === 'bookings' ? '' : 'secondary'}`}
          type="button"
          onClick={() => setTab('bookings')}
        >
          📅 Raumbelegung ({userRole ? bookings.length : '🔒'})
        </button>
        <button
          className={`btn small ${tab === 'tenants' ? '' : 'secondary'}`}
          type="button"
          onClick={() => setTab('tenants')}
        >
          🤝 Mieter &amp; Veranstalter ({userRole ? tenants.length : '🔒'})
        </button>
        <button
          className={`btn small ${tab === 'rooms' ? '' : 'secondary'}`}
          type="button"
          onClick={() => setTab('rooms')}
        >
          🏛 Räume &amp; Ausstattung ({rooms.length})
        </button>
        {userRole && tab === 'bookings' && bookings.length > 0 && (
          <button
            className="btn secondary small"
            type="button"
            onClick={() => exportVenueBookingsCsv(org, sortedBookings)}
          >
            📄 Belegungs-CSV
          </button>
        )}
      </div>

      {tab === 'bookings' && (
        <section className="panel">
          <div className="intro" style={{ marginBottom: 10 }}>
            <div>
              <h2>Raumbelegung, Schlüsselübergabe &amp; Mietstatus</h2>
              <p className="muted">
                Zentrale Disposition für alle Mieter der Location — inkl. automatischer Konfliktprüfung, Schlüssel- &amp; Reinigungs-Check und 1-Klick-Übergabe in Finanzen &amp; Event-Feed.
              </p>
            </div>
            {userRole && tenants.length > 0 && (
              <select
                aria-label="Nach Mieter filtern"
                value={tenantFilter}
                onChange={(e) => setTenantFilter(e.target.value)}
                style={{
                  background: '#101711',
                  color: '#edf2eb',
                  border: '1px solid #3b493d',
                  borderRadius: 7,
                  padding: '7px 10px',
                  fontSize: 11,
                }}
              >
                <option value="ALL">Alle Mieter ({bookings.length})</option>
                {tenants.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          {!userRole ? (
            <div className="notice teal">
              <strong>🔒 Geschützte Location-Disposition:</strong> Raumbelegungen, Mietkonditionen und Übergabestatus sind mandantenisoliert. Melde dich an (oder aktiviere <strong>{org.name}</strong> als Owner), um alle Belegungen und Mieter zu verwalten. Den öffentlichen Raum-Katalog kannst du bereits im Tab <strong>🏛 Räume &amp; Ausstattung</strong> einsehen.
            </div>
          ) : sortedBookings.length ? (
            <div className="tablewrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Datum &amp; Zeit</th>
                    <th>Raum &amp; Event</th>
                    <th>Mieter</th>
                    <th>Miete (EUR / NECO)</th>
                    <th>Status &amp; Zahlung</th>
                    <th>Übergabe &amp; Reinigung</th>
                    <th>Aktionen</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedBookings.map((b) => {
                    const badge = computeDynamicBadge(b.date, b.eventTitle);
                    const hasConflict = conflictIds.has(b.id);
                    return (
                      <tr key={b.id} style={hasConflict ? { background: 'rgba(130,36,36,0.22)' } : undefined}>
                        <td>
                          <b>{formatDateDE(b.date)}</b>
                          <br />
                          <small style={{ color: '#c8e879' }}>
                            {b.startTime} – {b.endTime} Uhr
                          </small>
                          {badge && (
                            <>
                              <br />
                              <span className={`pill ${badge === 'HEUTE' ? '' : badge === 'VERGANGEN' ? 'muted' : 'teal'}`}>
                                {badge}
                              </span>
                            </>
                          )}
                          {hasConflict && (
                            <>
                              <br />
                              <span className="pill rose">⚠ KONFLIKT</span>
                            </>
                          )}
                        </td>
                        <td>
                          <b>{b.eventTitle}</b>
                          <br />
                          <small style={{ color: '#8a988b' }}>{b.roomName}</small>
                          {b.setupNotes && (
                            <>
                              <br />
                              <small style={{ color: '#a5b5a6' }}>{b.setupNotes}</small>
                            </>
                          )}
                        </td>
                        <td>
                          <b>{b.tenantName}</b>
                        </td>
                        <td>
                          <b>{b.rentEur > 0 ? formatEur(b.rentEur) : 'Vereinbarung'}</b>
                          {b.rentNeco > 0 && (
                            <>
                              <br />
                              <small style={{ color: '#7dd3fc' }}>+ {formatNeco(b.rentNeco)}</small>
                            </>
                          )}
                          {b.depositEur > 0 && (
                            <>
                              <br />
                              <small style={{ color: '#8a988b' }}>Kaution: {formatEur(b.depositEur)}</small>
                            </>
                          )}
                        </td>
                        <td>
                          {canEditVenue ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                              <select
                                aria-label="Buchungsstatus"
                                value={b.status}
                                onChange={(e) =>
                                  onUpdateBookingStatus(b, e.target.value as RoomBookingStatus, b.paymentStatus)
                                }
                                style={{
                                  background: '#101711',
                                  color: '#edf2eb',
                                  border: '1px solid #3b493d',
                                  borderRadius: 6,
                                  padding: '4px 6px',
                                  fontSize: 10,
                                }}
                              >
                                <option value="Anfrage">Anfrage</option>
                                <option value="Reserviert">Reserviert</option>
                                <option value="Bestätigt">Bestätigt</option>
                                <option value="Abgerechnet">Abgerechnet</option>
                                <option value="Storniert">Storniert</option>
                              </select>
                              <select
                                aria-label="Zahlungsstatus"
                                value={b.paymentStatus}
                                onChange={(e) =>
                                  onUpdateBookingStatus(b, b.status, e.target.value as PaymentStatus)
                                }
                                style={{
                                  background: '#101711',
                                  color: b.paymentStatus === 'Bezahlt' ? '#86efac' : '#f5cb8b',
                                  border: '1px solid #3b493d',
                                  borderRadius: 6,
                                  padding: '4px 6px',
                                  fontSize: 10,
                                }}
                              >
                                <option value="Offen">Zahlung: Offen</option>
                                <option value="Angezahlt">Zahlung: Angezahlt</option>
                                <option value="Bezahlt">Zahlung: Bezahlt ✓</option>
                              </select>
                            </div>
                          ) : (
                            <>
                              <span className="pill done">{b.status}</span>
                              <br />
                              <small>{b.paymentStatus}</small>
                            </>
                          )}
                        </td>
                        <td>
                          {canHandover ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                              <select
                                aria-label="Schlüsselübergabe"
                                value={b.keyHandover}
                                onChange={(e) =>
                                  onUpdateHandover(b, e.target.value as KeyHandoverStatus, b.cleaningDone)
                                }
                                style={{
                                  background: '#101711',
                                  color: '#edf2eb',
                                  border: '1px solid #3b493d',
                                  borderRadius: 6,
                                  padding: '4px 6px',
                                  fontSize: 10,
                                }}
                              >
                                <option value="Offen">🔑 Offen</option>
                                <option value="Übergeben">🔑 Übergeben</option>
                                <option value="Zurück">🔑 Zurück ✓</option>
                              </select>
                              <button
                                className={`btn small ${b.cleaningDone ? '' : 'secondary'}`}
                                type="button"
                                style={{ padding: '4px 7px', fontSize: 10 }}
                                onClick={() => onUpdateHandover(b, b.keyHandover, !b.cleaningDone)}
                              >
                                {b.cleaningDone ? '✓ Besenrein' : '○ Reinigung offen'}
                              </button>
                            </div>
                          ) : (
                            <small>
                              🔑 {b.keyHandover} · {b.cleaningDone ? '✓ Sauber' : 'Offen'}
                            </small>
                          )}
                        </td>
                        <td>
                          <div className="rowactions">
                            {canEditVenue && (
                              <>
                                <button
                                  className="btn secondary small"
                                  type="button"
                                  onClick={() => onEditBooking(b)}
                                >
                                  Bearbeiten
                                </button>
                                <button
                                  className="btn teal small"
                                  type="button"
                                  title="Als öffentliches Event im Kalender & SpiritHeaven-Feed anlegen"
                                  onClick={() => onPublishBookingAsEvent(b)}
                                >
                                  ✦ In Feed
                                </button>
                              </>
                            )}
                            {canFinance && (b.rentEur > 0 || b.rentNeco > 0) && (
                              <button
                                className="btn secondary small"
                                type="button"
                                title="Mieteinnahme direkt ins Finanz-Journal (DATEV-Export) buchen"
                                onClick={() => onBookRentToFinance(b)}
                              >
                                € Verbuchen
                              </button>
                            )}
                            {canFinance && (
                              <button
                                className="btn danger small"
                                type="button"
                                onClick={() => onDeleteBooking(b)}
                              >
                                ×
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">Noch keine Raumbelegungen vorhanden — klicke oben auf „＋ Raumbuchung“.</div>
          )}
        </section>
      )}

      {tab === 'tenants' && (
        <section className="panel">
          <h2>Mieter &amp; Resident-Veranstalter ({org.name})</h2>
          <p className="muted">
            Stammmieter, Gast-Veranstalter, Abrechnungsmodelle, Schlüsselzugang und direkte Verknüpfung zu eigenen DANCE-OS-Workspaces.
          </p>
          {!canHandover ? (
            <div className="notice">
              Mieter-Kontaktdaten und Konditionen sind ab der Rolle <strong>Crew-Leitung</strong> sichtbar (Bearbeitung für Event-Manager / Admin / Owner).
            </div>
          ) : tenants.length ? (
            <div className="tablewrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Mieter / Format</th>
                    <th>Kontakt</th>
                    <th>Modell &amp; Richtsatz</th>
                    <th>Schlüssel</th>
                    <th>Status</th>
                    <th>Aktionen</th>
                  </tr>
                </thead>
                <tbody>
                  {tenants.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <b>{t.name}</b>
                        {t.notes && (
                          <>
                            <br />
                            <small style={{ color: '#8a988b' }}>{t.notes}</small>
                          </>
                        )}
                      </td>
                      <td>
                        {t.contactName || '–'}
                        {t.contactEmail && (
                          <>
                            <br />
                            <small style={{ color: '#c8e879' }}>{t.contactEmail}</small>
                          </>
                        )}
                        {t.phone && (
                          <>
                            <br />
                            <small style={{ color: '#8a988b' }}>{t.phone}</small>
                          </>
                        )}
                      </td>
                      <td>
                        <span className="pill muted">{t.billingModel}</span>
                        <br />
                        <small>{t.defaultRateEur > 0 ? formatEur(t.defaultRateEur) : 'individuell'}</small>
                      </td>
                      <td>
                        <span className="pill">{t.keyAccess}</span>
                      </td>
                      <td>
                        <span className={`pill ${t.status === 'Stammmieter' ? 'done' : t.status === 'Gastmieter' ? 'teal' : 'warn'}`}>
                          {t.status}
                        </span>
                      </td>
                      <td className="rowactions">
                        {t.linkedOrgHandle && (
                          <button
                            className="btn teal small"
                            type="button"
                            onClick={() => onSwitchToOrg(t.linkedOrgHandle!)}
                          >
                            Workspace @{t.linkedOrgHandle} →
                          </button>
                        )}
                        {canEditVenue && (
                          <button
                            className="btn secondary small"
                            type="button"
                            onClick={() => onEditTenant(t)}
                          >
                            Bearbeiten
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">Noch keine Mieter angelegt — klicke oben auf „＋ Mieter anlegen“.</div>
          )}
        </section>
      )}

      {tab === 'rooms' && (
        <section className="panel">
          <h2>Räume, Ausstattung &amp; Mietkonditionen ({org.name})</h2>
          <p className="muted">
            Öffentlicher Raum-Katalog (ohne personenbezogene Daten) für Veranstalter &amp; Mieter-Anfragen.
          </p>
          {rooms.length ? (
            <div className="modules" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))' }}>
              {rooms.map((r) => (
                <div className="module" key={r.id}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <em>
                      {r.areaSqm} m² · max. {r.capacity} Pers.
                    </em>
                    <span className={`pill ${r.status === 'Verfügbar' ? 'done' : 'warn'}`}>{r.status}</span>
                  </div>
                  <b style={{ display: 'block', marginTop: 6, fontSize: 13 }}>{r.name}</b>
                  <p style={{ marginTop: 6 }}>{r.amenities || 'Keine Ausstattungsnotizen hinterlegt.'}</p>
                  <div
                    style={{
                      display: 'flex',
                      gap: 8,
                      flexWrap: 'wrap',
                      marginTop: 10,
                      paddingTop: 10,
                      borderTop: '1px solid #2b382d',
                      fontSize: 10,
                      color: '#b8c8b9',
                    }}
                  >
                    <span>Stunde: {r.hourlyRateEur > 0 ? formatEur(r.hourlyRateEur) : 'auf Anfrage'}</span>
                    <span>· Abend: {r.eveningRateEur > 0 ? formatEur(r.eveningRateEur) : 'auf Anfrage'}</span>
                    <span>· WE: {r.weekendRateEur > 0 ? formatEur(r.weekendRateEur) : 'auf Anfrage'}</span>
                  </div>
                  {canEditVenue && (
                    <div className="rowactions" style={{ marginTop: 10 }}>
                      <button
                        className="btn secondary small"
                        type="button"
                        onClick={() => onEditRoom(r)}
                      >
                        Raum &amp; Preise bearbeiten
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="empty">
              Noch keine Räume für {org.name} angelegt — klicke oben auf „＋ Raum hinzufügen“, um Räume &amp; Vermietungen zu verwalten.
            </div>
          )}
        </section>
      )}
    </>
  );
}
