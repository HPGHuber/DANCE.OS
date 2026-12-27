import { useState } from 'react';
import type {
  EventDoc,
  OrganizationDoc,
  OrgRole,
  RoomBookingDoc,
  RoomDoc,
  ShiftDoc,
  TenantDoc,
} from '../types';
import { formatDateDE, todayBerlinISO } from '../utils/dates';

export type ModalKind =
  | null
  | { type: 'event'; edit?: EventDoc }
  | { type: 'org' }
  | { type: 'ticket' }
  | { type: 'shift' }
  | { type: 'assign'; shift: ShiftDoc }
  | { type: 'inventory' }
  | { type: 'artist' }
  | { type: 'finance' }
  | { type: 'compliance' }
  | { type: 'invite' }
  | { type: 'room'; edit?: RoomDoc }
  | { type: 'tenant'; edit?: TenantDoc }
  | { type: 'roomBooking'; edit?: RoomBookingDoc };

interface EntityModalProps {
  modal: ModalKind;
  org: OrganizationDoc;
  events: EventDoc[];
  rooms: RoomDoc[];
  tenants: TenantDoc[];
  userRole: OrgRole | null;
  onClose: () => void;
  onSubmit: (modal: NonNullable<ModalKind>, formData: Record<string, string>) => Promise<void>;
}

export function EntityModal({
  modal,
  org,
  events,
  rooms,
  tenants,
  userRole,
  onClose,
  onSubmit,
}: EntityModalProps) {
  const [submitting, setSubmitting] = useState(false);

  if (!modal) return null;

  const titles: Record<NonNullable<ModalKind>['type'], string> = {
    event: modal.type === 'event' && modal.edit ? 'Event bearbeiten' : 'Neues Event anlegen',
    org: 'Neue Organisation gründen',
    ticket: 'Live-Ticket über abgesicherte Bridge erstellen',
    shift: 'Crew-Schicht anlegen',
    assign: 'Schicht besetzen / ändern',
    inventory: 'Material / Cacao-Bestand hinzufügen',
    artist: 'Artist / DJ hinzufügen',
    finance: 'Finanzbuchung erfassen (EUR / NECO)',
    compliance: 'Nachweis / Dokumentation anlegen',
    invite: 'Team-Mitglied per E-Mail einladen',
    room: modal.type === 'room' && modal.edit ? 'Raum bearbeiten' : 'Neuen Raum anlegen',
    tenant: modal.type === 'tenant' && modal.edit ? 'Mieter bearbeiten' : 'Neuen Mieter / Veranstalter anlegen',
    roomBooking:
      modal.type === 'roomBooking' && modal.edit ? 'Raumbuchung bearbeiten' : 'Neue Raumbuchung / Vermietung anlegen',
  };

  async function handleFormSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!modal) return;
    setSubmitting(true);
    try {
      const fd = new FormData(e.currentTarget);
      const data: Record<string, string> = {};
      fd.forEach((v, k) => {
        data[k] = String(v);
      });
      // Handle checkbox explicitly
      if (modal.type === 'event') {
        data.published = fd.get('published') ? 'true' : 'false';
      }
      await onSubmit(modal, data);
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="modalbg"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal">
        <div className="modalhead">
          <div>
            <div className="eyebrow">DANCE OS 2.0 · @{org.handle}</div>
            <h2>{titles[modal.type]}</h2>
          </div>
          <button className="x" type="button" onClick={onClose} aria-label="Schließen">
            ×
          </button>
        </div>

        <form onSubmit={(e) => void handleFormSubmit(e)}>
          {modal.type === 'event' && (
            <>
              <div className="field">
                <label>Event-Name</label>
                <input
                  name="name"
                  defaultValue={modal.edit?.name || ''}
                  placeholder="z. B. Ecstatic Dance Munich · Guest DJ"
                  required
                />
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Datum</label>
                  <input
                    name="date"
                    type="date"
                    defaultValue={modal.edit?.date || todayBerlinISO()}
                    required
                  />
                </div>
                <div className="field">
                  <label>Uhrzeit</label>
                  <input
                    name="time"
                    defaultValue={modal.edit?.time || '18:30–21:15 (Einlass 18:00)'}
                    required
                  />
                </div>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Ort / Halle</label>
                  <input name="venue" defaultValue={modal.edit?.venue || org.venue} required />
                </div>
                <div className="field">
                  <label>Region / Stadt</label>
                  <input name="region" defaultValue={modal.edit?.region || 'München'} required />
                </div>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Beitrag EUR (€)</label>
                  <input
                    name="priceEur"
                    type="number"
                    min={0}
                    step="0.5"
                    defaultValue={modal.edit?.priceEur ?? org.ticketPriceEur}
                    required
                  />
                </div>
                <div className="field">
                  <label>Beitrag NECO (1:1)</label>
                  <input
                    name="priceNeco"
                    type="number"
                    min={0}
                    step="0.5"
                    defaultValue={modal.edit?.priceNeco ?? org.ticketPriceEur}
                    required
                  />
                </div>
                <div className="field">
                  <label>Kapazität</label>
                  <input
                    name="capacity"
                    type="number"
                    min={1}
                    defaultValue={modal.edit?.capacity ?? org.capacity}
                    required
                  />
                </div>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Kategorie</label>
                  <input
                    name="category"
                    defaultValue={modal.edit?.category || 'Ecstatic Dance'}
                  />
                </div>
                <div className="field">
                  <label>Hinweis (z. B. Roh-Kakao vor Ort)</label>
                  <input
                    name="priceNote"
                    defaultValue={modal.edit?.priceNote || ''}
                    placeholder="Optional"
                  />
                </div>
              </div>
              <div className="field">
                <label>Offizielle Event-URL (optional)</label>
                <input
                  name="url"
                  type="url"
                  defaultValue={modal.edit?.url || org.website || ''}
                  placeholder="https://..."
                />
              </div>
              <label className="checkboxrow">
                <input
                  type="checkbox"
                  name="published"
                  defaultChecked={modal.edit ? modal.edit.published : true}
                />
                <span>Sofort live in <code>/events.json</code> &amp; SpiritHeaven veröffentlichen</span>
              </label>
            </>
          )}

          {modal.type === 'org' && (
            <>
              <div className="notice">
                Deine neue Organisation erhält einen eigenen, serverseitig isolierten Firestore-Mandanten und veröffentlicht ihre Events automatisch in <code>/events.json</code>.
              </div>
              <div className="field">
                <label>Organisations-Name</label>
                <input name="name" placeholder="z. B. Ecstatic Dance Augsburg" required />
              </div>
              <div className="field">
                <label>Eindeutiges Handle (URL &amp; NECO-Handle, nur a-z, 0-9, -)</label>
                <input
                  name="handle"
                  pattern="^[a-z0-9][a-z0-9-]{1,59}$"
                  placeholder="z. B. ecstatic-dance-augsburg"
                  required
                />
              </div>
              <div className="field">
                <label>Standard-Veranstaltungsort</label>
                <input name="venue" placeholder="Straße, PLZ, Stadt" required />
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Standard-Ticketpreis (€)</label>
                  <input name="ticketPriceEur" type="number" min={0} defaultValue={20} required />
                </div>
                <div className="field">
                  <label>Kapazität</label>
                  <input name="capacity" type="number" min={1} defaultValue={100} required />
                </div>
              </div>
              <div className="field">
                <label>Website (optional)</label>
                <input name="website" type="url" placeholder="https://..." />
              </div>
            </>
          )}

          {modal.type === 'ticket' && (
            <>
              <div className="field">
                <label>Event</label>
                <select name="eventId" defaultValue={events[0]?.id || ''}>
                  {events.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({formatDateDE(e.date)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Gast-Name</label>
                  <input name="guestName" placeholder="Vor- und Nachname" required />
                </div>
                <div className="field">
                  <label>Gast-E-Mail (optional)</label>
                  <input name="guestEmail" type="email" placeholder="gast@example.org" />
                </div>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Beitrag (EUR)</label>
                  <input name="baseEur" type="number" min={0} defaultValue={org.ticketPriceEur} required />
                </div>
                <div className="field">
                  <label>Zahlungsweg</label>
                  <select name="paymentMode" defaultValue="sepa_wero_direct">
                    <option value="sepa_wero_direct">SEPA/Wero Direkt (0 %)</option>
                    <option value="neco_community">NECO 1:1 Community</option>
                    <option value="sumup_door">Abendkasse vor Ort</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {modal.type === 'shift' && (
            <>
              <div className="field">
                <label>Aufgabe / Schicht-Rolle</label>
                <input name="role" placeholder="z. B. Einlass & QR-Check-in" required />
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Zeitraum</label>
                  <input name="time" placeholder="18:00–19:00" required />
                </div>
                <div className="field">
                  <label>Person (leer lassen für offen)</label>
                  <input name="person" placeholder="Optional" />
                </div>
              </div>
              <div className="field">
                <label>Event</label>
                <select name="eventId" defaultValue={events[0]?.id || ''}>
                  {events.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({formatDateDE(e.date)})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {modal.type === 'assign' && (
            <div className="field">
              <label>Person für „{modal.shift.role}“ ({modal.shift.time})</label>
              <input
                name="person"
                defaultValue={modal.shift.person}
                placeholder="Name eingeben (leer = wieder offen)"
              />
            </div>
          )}

          {modal.type === 'inventory' && (
            <>
              <div className="field">
                <label>Artikel</label>
                <input name="name" placeholder="z. B. Zeremonieller Roh-Kakao" required />
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Kategorie</label>
                  <select name="category" defaultValue="Cacao">
                    <option value="Cacao">Cacao</option>
                    <option value="Ritual">Ritual</option>
                    <option value="Bar">Bar</option>
                    <option value="Technik">Technik</option>
                  </select>
                </div>
                <div className="field">
                  <label>Einheit</label>
                  <input name="unit" defaultValue="kg" required />
                </div>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Aktueller Bestand</label>
                  <input name="qty" type="number" min={0} defaultValue={2} required />
                </div>
                <div className="field">
                  <label>Mindestmenge</label>
                  <input name="min" type="number" min={0} defaultValue={1} required />
                </div>
              </div>
            </>
          )}

          {modal.type === 'artist' && (
            <>
              <div className="formrow">
                <div className="field">
                  <label>Artist / DJ Name</label>
                  <input name="name" placeholder="z. B. DJ Name (Stadt)" required />
                </div>
                <div className="field">
                  <label>Rolle</label>
                  <input name="role" defaultValue="Guest DJ" required />
                </div>
              </div>
              <div className="field">
                <label>Event</label>
                <select name="eventId" defaultValue={events[0]?.id || ''}>
                  {events.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({formatDateDE(e.date)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Honorar EUR (€)</label>
                  <input name="feeEur" type="number" min={0} defaultValue={0} required />
                </div>
                <div className="field">
                  <label>Honorar NECO</label>
                  <input name="feeNeco" type="number" min={0} defaultValue={0} required />
                </div>
              </div>
            </>
          )}

          {modal.type === 'finance' && (
            <>
              <div className="formrow">
                <div className="field">
                  <label>Buchungsart</label>
                  <select name="kind" defaultValue="expense">
                    <option value="expense">Ausgabe</option>
                    <option value="income">Einnahme (Abendkasse / Kakao / Spende)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Währung (strikt getrennt)</label>
                  <select name="currency" defaultValue="EUR">
                    <option value="EUR">EUR (€)</option>
                    <option value="NECO">NECO (1:1 Community)</option>
                  </select>
                </div>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Betrag</label>
                  <input name="amount" type="number" min={0} step="0.01" required />
                </div>
                <div className="field">
                  <label>Datum</label>
                  <input name="date" type="date" defaultValue={todayBerlinISO()} required />
                </div>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Kategorie</label>
                  <select name="category" defaultValue="Raummiete">
                    <option value="Raummiete">Raummiete</option>
                    <option value="DJ & Artists">DJ &amp; Artists</option>
                    <option value="Roh-Kakao & Bar">Roh-Kakao &amp; Bar</option>
                    <option value="Abendkasse">Abendkasse</option>
                    <option value="Versicherung & Nachweise">Versicherung &amp; Nachweise</option>
                    <option value="Technik & Material">Technik &amp; Material</option>
                    <option value="Sonstiges">Sonstiges</option>
                  </select>
                </div>
                <div className="field">
                  <label>Belegnummer (optional)</label>
                  <input name="receiptRef" placeholder="z. B. RE-2027-001" />
                </div>
              </div>
              <div className="field">
                <label>Beschreibung</label>
                <input name="label" placeholder="z. B. Hallenmiete Clemensstraße Januar" required />
              </div>
              <div className="field">
                <label>Event-Zuordnung (optional)</label>
                <select name="eventId" defaultValue="">
                  <option value="">Allgemein / Organisation</option>
                  {events.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({formatDateDE(e.date)})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          {modal.type === 'compliance' && (
            <>
              <div className="formrow">
                <div className="field">
                  <label>Bereich</label>
                  <select name="category" defaultValue="music_docs">
                    <option value="music_docs">Musik- &amp; Setlist-Dokumentation</option>
                    <option value="insurance">Veranstalter-Versicherung</option>
                    <option value="tax_receipts">Steuer- &amp; Belegarchiv</option>
                    <option value="venue_safety">Hallen-Sicherheit &amp; Barrierefreiheit</option>
                    <option value="transparency">Öffentlicher Jahresbericht</option>
                  </select>
                </div>
                <div className="field">
                  <label>Fälligkeitsdatum (optional)</label>
                  <input name="dueDate" type="date" />
                </div>
              </div>
              <div className="field">
                <label>Titel</label>
                <input name="title" placeholder="z. B. Setlist-Dokumentation Februar 2027" required />
              </div>
              <div className="field">
                <label>Aktenzeichen / Referenz (optional)</label>
                <input name="reference" placeholder="z. B. Police / Monatsmeldung" />
              </div>
              <div className="field">
                <label>Notizen</label>
                <textarea name="notes" rows={3} placeholder="Details, Ansprechpartner oder Archiv-Link..." />
              </div>
            </>
          )}

          {modal.type === 'invite' && (
            <>
              <div className="field">
                <label>Google-E-Mail des Team-Mitglieds</label>
                <input name="email" type="email" placeholder="person@example.org" required />
              </div>
              <div className="field">
                <label>Rolle zuweisen</label>
                <select name="role" defaultValue="event_manager">
                  {userRole === 'owner' && <option value="admin">Admin</option>}
                  <option value="event_manager">Event-Manager:in</option>
                  <option value="crew_lead">Crew-Leitung</option>
                  <option value="volunteer">Volunteer / Crew</option>
                </select>
              </div>
            </>
          )}

          {modal.type === 'room' && (
            <>
              <div className="field">
                <label>Raum-Name</label>
                <input
                  name="name"
                  defaultValue={modal.edit?.name || ''}
                  placeholder="z. B. Haupt-Tanzraum (200 m² Schwingboden)"
                  required
                />
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Fläche (m²)</label>
                  <input name="areaSqm" type="number" min={0} defaultValue={modal.edit?.areaSqm ?? 200} required />
                </div>
                <div className="field">
                  <label>Kapazität (Personen)</label>
                  <input name="capacity" type="number" min={1} defaultValue={modal.edit?.capacity ?? 120} required />
                </div>
                <div className="field">
                  <label>Status</label>
                  <select name="status" defaultValue={modal.edit?.status || 'Verfügbar'}>
                    <option value="Verfügbar">Verfügbar</option>
                    <option value="Wartung">Wartung</option>
                    <option value="Gesperrt">Gesperrt</option>
                  </select>
                </div>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Stundensatz (€)</label>
                  <input name="hourlyRateEur" type="number" min={0} step="1" defaultValue={modal.edit?.hourlyRateEur ?? 0} />
                </div>
                <div className="field">
                  <label>Abendpauschale (€)</label>
                  <input name="eveningRateEur" type="number" min={0} step="1" defaultValue={modal.edit?.eveningRateEur ?? 0} />
                </div>
                <div className="field">
                  <label>Wochenende (€)</label>
                  <input name="weekendRateEur" type="number" min={0} step="1" defaultValue={modal.edit?.weekendRateEur ?? 0} />
                </div>
              </div>
              <div className="field">
                <label>Ausstattung &amp; Besonderheiten</label>
                <textarea
                  name="amenities"
                  rows={3}
                  defaultValue={modal.edit?.amenities || ''}
                  placeholder="z. B. Eichenparkett-Schwingboden, Fußbodenheizung, Musikanlage, Lichtkuppeln..."
                />
              </div>
            </>
          )}

          {modal.type === 'tenant' && (
            <>
              <div className="field">
                <label>Mieter / Veranstaltungsformat</label>
                <input
                  name="name"
                  defaultValue={modal.edit?.name || ''}
                  placeholder="z. B. SpiritWave München (VISH & Team)"
                  required
                />
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Ansprechperson</label>
                  <input name="contactName" defaultValue={modal.edit?.contactName || ''} placeholder="Name" required />
                </div>
                <div className="field">
                  <label>Kontakt-E-Mail (optional)</label>
                  <input name="contactEmail" type="email" defaultValue={modal.edit?.contactEmail || ''} placeholder="name@..." />
                </div>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Telefon (optional)</label>
                  <input name="phone" defaultValue={modal.edit?.phone || ''} placeholder="+49..." />
                </div>
                <div className="field">
                  <label>Verknüpftes DANCE OS Handle (optional)</label>
                  <input
                    name="linkedOrgHandle"
                    defaultValue={modal.edit?.linkedOrgHandle || ''}
                    placeholder="z. B. spiritwave-munich"
                  />
                </div>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Abrechnungsmodell</label>
                  <select name="billingModel" defaultValue={modal.edit?.billingModel || 'Pauschale'}>
                    <option value="Pauschale">Pauschale</option>
                    <option value="Umsatzbeteiligung">Umsatzbeteiligung</option>
                    <option value="Stundensatz">Stundensatz</option>
                    <option value="Kooperation">Kooperation</option>
                  </select>
                </div>
                <div className="field">
                  <label>Standard-Miete (€)</label>
                  <input name="defaultRateEur" type="number" min={0} step="1" defaultValue={modal.edit?.defaultRateEur ?? 0} />
                </div>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Schlüsselzugang</label>
                  <select name="keyAccess" defaultValue={modal.edit?.keyAccess || 'Übergabe'}>
                    <option value="Eigen-Schlüssel">Eigen-Schlüssel</option>
                    <option value="Übergabe">Übergabe</option>
                    <option value="Code">Code</option>
                  </select>
                </div>
                <div className="field">
                  <label>Status</label>
                  <select name="status" defaultValue={modal.edit?.status || 'Gastmieter'}>
                    <option value="Stammmieter">Stammmieter</option>
                    <option value="Gastmieter">Gastmieter</option>
                    <option value="Anfrage">Anfrage</option>
                    <option value="Pausiert">Pausiert</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Notizen / Vereinbarungen</label>
                <textarea name="notes" rows={2} defaultValue={modal.edit?.notes || ''} placeholder="Turnus, Übergabezeiten, Besonderheiten..." />
              </div>
            </>
          )}

          {modal.type === 'roomBooking' && (
            <>
              <div className="formrow">
                <div className="field">
                  <label>Raum</label>
                  <select name="roomId" defaultValue={modal.edit?.roomId || rooms[0]?.id || 'default-room'} required>
                    {rooms.length ? (
                      rooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))
                    ) : (
                      <option value="default-room">Hauptraum</option>
                    )}
                  </select>
                </div>
                <div className="field">
                  <label>Mieter auswählen (optional)</label>
                  <select name="tenantId" defaultValue={modal.edit?.tenantId || ''}>
                    <option value="">Freie Eingabe / Einmal-Mieter</option>
                    {tenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Mieter-Name (falls freie Eingabe)</label>
                  <input
                    name="tenantName"
                    defaultValue={modal.edit?.tenantName || tenants[0]?.name || ''}
                    placeholder="z. B. SpiritWave München"
                    required
                  />
                </div>
                <div className="field">
                  <label>Veranstaltungstitel</label>
                  <input
                    name="eventTitle"
                    defaultValue={modal.edit?.eventTitle || ''}
                    placeholder="z. B. SpiritWave Sonntag"
                    required
                  />
                </div>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Datum</label>
                  <input name="date" type="date" defaultValue={modal.edit?.date || todayBerlinISO()} required />
                </div>
                <div className="field">
                  <label>Von (HH:MM)</label>
                  <input name="startTime" type="time" defaultValue={modal.edit?.startTime || '18:00'} required />
                </div>
                <div className="field">
                  <label>Bis (HH:MM)</label>
                  <input name="endTime" type="time" defaultValue={modal.edit?.endTime || '22:30'} required />
                </div>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Raummiete EUR (€)</label>
                  <input name="rentEur" type="number" min={0} step="1" defaultValue={modal.edit?.rentEur ?? 0} />
                </div>
                <div className="field">
                  <label>Raummiete NECO</label>
                  <input name="rentNeco" type="number" min={0} step="1" defaultValue={modal.edit?.rentNeco ?? 0} />
                </div>
                <div className="field">
                  <label>Kaution (€)</label>
                  <input name="depositEur" type="number" min={0} step="1" defaultValue={modal.edit?.depositEur ?? 0} />
                </div>
              </div>
              <div className="formrow">
                <div className="field">
                  <label>Buchungsstatus</label>
                  <select name="status" defaultValue={modal.edit?.status || 'Bestätigt'}>
                    <option value="Anfrage">Anfrage</option>
                    <option value="Reserviert">Reserviert</option>
                    <option value="Bestätigt">Bestätigt</option>
                    <option value="Abgerechnet">Abgerechnet</option>
                    <option value="Storniert">Storniert</option>
                  </select>
                </div>
                <div className="field">
                  <label>Zahlungsstatus</label>
                  <select name="paymentStatus" defaultValue={modal.edit?.paymentStatus || 'Offen'}>
                    <option value="Offen">Offen</option>
                    <option value="Angezahlt">Angezahlt</option>
                    <option value="Bezahlt">Bezahlt</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Aufbau-, Technik- &amp; Übergabehinweise</label>
                <textarea
                  name="setupNotes"
                  rows={2}
                  defaultValue={modal.edit?.setupNotes || ''}
                  placeholder="z. B. Lichtkuppeln abdunkeln, Teeküche nutzen, Übergabe um 18:00..."
                />
              </div>
            </>
          )}

          <div className="rowactions" style={{ marginTop: 14 }}>
            <button className="btn" type="submit" disabled={submitting}>
              {submitting ? 'Speichere…' : 'Speichern'}
            </button>
            <button className="btn secondary" type="button" onClick={onClose}>
              Abbrechen
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
