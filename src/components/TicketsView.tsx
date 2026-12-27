import { useState } from 'react';
import type { BridgeState, OrganizationDoc, OrgRole } from '../types';
import { canManageCrew, canManageEvents } from '../types';
import { formatEur, formatNeco } from '../utils/finance';
import { BRIDGE_ORIGIN } from '../services/bridge';

interface TicketsViewProps {
  org: OrganizationDoc;
  bridge: BridgeState;
  userRole: OrgRole | null;
  onRefreshBridge: () => void;
  onCheckIn: (ticketCode: string) => Promise<string>;
  onConfirmPayment: (bookingId: string) => Promise<void>;
  onOpenNewBooking: () => void;
}

export function TicketsView({
  org,
  bridge,
  userRole,
  onRefreshBridge,
  onCheckIn,
  onConfirmPayment,
  onOpenNewBooking,
}: TicketsViewProps) {
  const [code, setCode] = useState('');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);

  const canCheckIn = canManageCrew(userRole);
  const canConfirm = canManageEvents(userRole);

  const paidBks = bridge.bookings.filter((b) => b.status === 'paid');
  const totalEur = paidBks.reduce((s, b) => s + Number(b.eurToOrganizer ?? b.totalEur ?? 0), 0);
  const totalNeco = paidBks.reduce((s, b) => s + Number(b.necoAmount || 0), 0);

  async function handleCheckInSubmit() {
    if (!code.trim()) return;
    setBusy(true);
    try {
      const msg = await onCheckIn(code.trim());
      setResult(msg);
      setCode('');
    } catch (err) {
      setResult(`⚠ ${err instanceof Error ? err.message : 'Check-in fehlgeschlagen'}`);
    } finally {
      setBusy(false);
    }
  }

  if (!userRole) {
    return (
      <section className="panel">
        <h2>🔒 Mandantenisolierte Gästeliste &amp; Tür-Check-in</h2>
        <div className="notice teal">
          <strong>P0-Datenschutz aktiv:</strong> Buchungen, Gast-E-Mails und Check-in-Aktionen werden ausschließlich über den serverseitigen <code>/api/bridge</code>-Proxy nach erfolgreicher Firebase-Anmeldung und Organisations-Mitgliedschaft ausgeliefert. Fremde Organisationen werden bereits auf dem Server vollständig herausgefiltert.
        </div>
      </section>
    );
  }

  return (
    <>
      <div className="notice teal">
        <strong>🛡 Serverseitig isoliert (@{org.handle}):</strong> Die NECO-Bridge-Antwort wird durch <code>/api/bridge</code> mit deinem verifizierten Firebase-Token und deiner Firestore-Rolle geprüft — fremde Veranstalter-Buchungen verlassen den Server nicht.
      </div>

      <div className="pagegrid">
        <section className="panel">
          <h2>Live Tür-Check-in (Signierte Tickets)</h2>
          <p className="muted">Ticket-Codes (SH-TKT-…) live prüfen &amp; mit Duplikat-Schutz einchecken.</p>
          <div className="checkinbox">
            <div className="field">
              <label htmlFor="checkcode">Ticket-Code aus SpiritHeaven / E-Mail</label>
              <input
                id="checkcode"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleCheckInSubmit();
                }}
                placeholder="z. B. SH-TKT-..."
                disabled={!canCheckIn || busy}
              />
            </div>
            <div className="rowactions">
              <button
                className="btn"
                type="button"
                disabled={!canCheckIn || busy || !code.trim()}
                onClick={() => void handleCheckInSubmit()}
              >
                🎟️ Live Einlass prüfen
              </button>
              <button className="btn secondary" type="button" onClick={onRefreshBridge}>
                ↻ Gästeliste aktualisieren
              </button>
            </div>
            <div className="checkinresult">{result}</div>
          </div>
        </section>

        <section className="panel">
          <h2>Live-Übersicht · @{org.handle}</h2>
          <p className="muted">Direkte Buchungen über SpiritHeaven &amp; NECO Bridge (getrennt nach Währung).</p>
          <div className="metric">{bridge.bookings.length} Buchungen</div>
          <p className="muted" style={{ margin: '6px 0 12px' }}>
            Bestätigt: <strong>{formatEur(totalEur)}</strong>
            {totalNeco > 0 ? (
              <>
                {' '}
                + <strong style={{ color: '#7dd3fc' }}>{formatNeco(totalNeco)}</strong>
              </>
            ) : null}{' '}
            · Warteliste: {bridge.waitlist.length}
          </p>
          <div className="rowactions">
            {canConfirm && (
              <button className="btn teal small" type="button" onClick={onOpenNewBooking}>
                ＋ Live-Checkout testen
              </button>
            )}
          </div>
        </section>
      </div>

      <section className="panel">
        <h2>Live-Gästeliste (@{org.handle})</h2>
        <p className="muted">
          {bridge.error ? `Hinweis: ${bridge.error}` : 'Synchronisiert über den serverseitig gefilterten /api/bridge Proxy.'}
        </p>

        {bridge.bookings.length ? (
          <div className="tablewrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Gast</th>
                  <th>Event</th>
                  <th>EUR / NECO &amp; Rail</th>
                  <th>Status</th>
                  <th>Aktion</th>
                </tr>
              </thead>
              <tbody>
                {bridge.bookings.map((b) => {
                  const isPaid = b.status === 'paid';
                  return (
                    <tr key={b.bookingId}>
                      <td>
                        <b>{b.ticketCode}</b>
                        <br />
                        <small style={{ color: '#839184' }}>{b.bookingId}</small>
                      </td>
                      <td>
                        {b.guestName}
                        <br />
                        <small style={{ color: '#839184' }}>{b.guestEmail || b.guestHandle || 'geschützt'}</small>
                      </td>
                      <td>
                        {b.eventTitle}
                        <br />
                        <small style={{ color: '#839184' }}>{b.eventDate || ''}</small>
                      </td>
                      <td>
                        <b>
                          {Number(b.totalEur) > 0 ? formatEur(Number(b.totalEur)) : ''}
                          {Number(b.totalEur) > 0 && Number(b.necoAmount) > 0 ? ' + ' : ''}
                          {Number(b.necoAmount) > 0 ? formatNeco(Number(b.necoAmount)) : ''}
                          {!Number(b.totalEur) && !Number(b.necoAmount) ? '0,00 €' : ''}
                        </b>
                        <br />
                        <small style={{ color: '#839184' }}>{b.paymentMode || ''}</small>
                      </td>
                      <td>
                        {b.checkedIn ? (
                          <span className="pill done">✓ Eingecheckt</span>
                        ) : isPaid ? (
                          <span className="pill">✓ Bezahlt</span>
                        ) : (
                          <span className="pill warn">⏳ Offen</span>
                        )}
                      </td>
                      <td className="rowactions">
                        {!isPaid && canConfirm && (
                          <button
                            className="btn secondary small"
                            type="button"
                            onClick={() => void onConfirmPayment(b.bookingId)}
                          >
                            ✓ Zahlung bestätigen
                          </button>
                        )}
                        {isPaid && !b.checkedIn && canCheckIn && (
                          <button
                            className="btn small"
                            type="button"
                            onClick={() => void onCheckIn(b.ticketCode)}
                          >
                            Einlass ✓
                          </button>
                        )}
                        <a
                          className="btn secondary small"
                          href={`${BRIDGE_ORIGIN}/api/spiritheaven-bridge?action=calendar&bookingId=${encodeURIComponent(b.bookingId)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          .ics
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">
            Noch keine Live-Buchungen für @{org.handle}. Sobald der erste Gast auf spiritheaven.vercel.app bucht, erscheint das Ticket hier in Echtzeit.
          </div>
        )}
      </section>
    </>
  );
}
