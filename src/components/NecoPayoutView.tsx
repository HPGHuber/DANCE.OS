import { useEffect, useState } from 'react';
import type { BridgeState, OrganizationDoc, OrgRole, PayoutSettingsDoc } from '../types';
import { canManageOrg } from '../types';
import { formatNeco } from '../utils/finance';
import { BRIDGE_ORIGIN, SPIRITHEAVEN_ORIGIN } from '../services/bridge';

interface NecoPayoutViewProps {
  org: OrganizationDoc;
  bridge: BridgeState;
  payoutSettings: PayoutSettingsDoc | null;
  userRole: OrgRole | null;
  onSavePayoutSettings: (
    settings: Omit<PayoutSettingsDoc, 'orgId' | 'updatedBy' | 'updatedAt'>,
  ) => Promise<void>;
}

export function NecoPayoutView({
  org,
  bridge,
  payoutSettings,
  userRole,
  onSavePayoutSettings,
}: NecoPayoutViewProps) {
  const isAdmin = canManageOrg(userRole);
  const [accountHolder, setAccountHolder] = useState(payoutSettings?.accountHolder || org.name);
  const [contactEmail, setContactEmail] = useState(payoutSettings?.contactEmail || '');
  const [payoutMethod, setPayoutMethod] = useState<PayoutSettingsDoc['payoutMethod']>(
    payoutSettings?.payoutMethod || 'sepa_wero_direct',
  );
  const [necoMode, setNecoMode] = useState<PayoutSettingsDoc['necoMode']>(
    payoutSettings?.necoMode || 'hybrid',
  );
  const [capacityMax, setCapacityMax] = useState(payoutSettings?.capacityMax || org.capacity);
  const [necoQuotaMax, setNecoQuotaMax] = useState(payoutSettings?.necoQuotaMax ?? 30);
  const [ibanHint, setIbanHint] = useState(payoutSettings?.ibanHint || '');
  const [weroAlias, setWeroAlias] = useState(payoutSettings?.weroAlias || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAccountHolder(payoutSettings?.accountHolder || org.name);
    setContactEmail(payoutSettings?.contactEmail || '');
    setPayoutMethod(payoutSettings?.payoutMethod || 'sepa_wero_direct');
    setNecoMode(payoutSettings?.necoMode || 'hybrid');
    setCapacityMax(payoutSettings?.capacityMax || org.capacity);
    setNecoQuotaMax(payoutSettings?.necoQuotaMax ?? 30);
    setIbanHint(payoutSettings?.ibanHint || '');
    setWeroAlias(payoutSettings?.weroAlias || '');
  }, [payoutSettings, org]);

  const balNeco = bridge.necoFlow ? Number(bridge.necoFlow.balanceCents || 0) / 100 : 0;
  const txs = Array.isArray(bridge.necoFlow?.transactions) ? bridge.necoFlow.transactions : [];
  const payLink = `${BRIDGE_ORIGIN}/?pay=${encodeURIComponent(org.handle)}&amount=${org.ticketPriceEur}&shop=${encodeURIComponent(org.name)}`;
  const shLink = `${SPIRITHEAVEN_ORIGIN}/?event=${encodeURIComponent(org.spaceId)}`;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    try {
      await onSavePayoutSettings({
        accountHolder,
        contactEmail,
        payoutMethod,
        necoMode,
        capacityMax: Number(capacityMax || org.capacity),
        necoQuotaMax: Number(necoQuotaMax || 0),
        ibanHint,
        weroAlias,
        bridgeVerified: Boolean(bridge.organizer && !bridge.organizer.ibanIsSample),
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pagegrid">
      <section className="panel">
        <h2>Auszahlungs-Tresor (@{org.handle})</h2>
        <p className="muted">
          Isoliert in <code>/organizations/{org.id}/payoutSettings</code> — ausschließlich für Owner &amp; Admin les- und bearbeitbar.
        </p>

        <div className="notice warn">
          <strong>🛡 P0-Sicherheitshinweis (Bank- &amp; Stripe-Schutz):</strong> Bitte trage hier <strong>keine vollständige IBAN, BIC oder Stripe-Keys</strong> ein, solange die externe NECO-Bridge noch keine eigene Veranstalter-Authentifizierung erzwingt. Der DANCE OS Proxy blockiert das Weiterleiten roher Bankdaten aktiv. Hinterlege hier nur einen maskierten Hinweis (z. B. <code>DE89 •••• 1234</code>) sowie Auszahlungsmodus &amp; NECO-Kontingent.
        </div>

        {!isAdmin ? (
          <div className="notice">
            Nur Organisations-<strong>Owner</strong> und <strong>Admins</strong> dürfen Auszahlungs-Einstellungen einsehen oder ändern.
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)}>
            <div className="formrow">
              <div className="field">
                <label>Kontoinhaber / Verein</label>
                <input value={accountHolder} onChange={(e) => setAccountHolder(e.target.value)} required />
              </div>
              <div className="field">
                <label>Buchhaltungs-E-Mail</label>
                <input
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="finanzen@..."
                />
              </div>
            </div>

            <div className="formrow">
              <div className="field">
                <label>IBAN-Hinweis (nur maskiert, z. B. DE•• •••• 1234)</label>
                <input
                  value={ibanHint}
                  onChange={(e) => setIbanHint(e.target.value)}
                  maxLength={40}
                  placeholder="Nur Hinweis, keine Voll-IBAN"
                />
              </div>
              <div className="field">
                <label>Wero-Alias (optional)</label>
                <input
                  value={weroAlias}
                  onChange={(e) => setWeroAlias(e.target.value)}
                  maxLength={120}
                  placeholder="z. B. verein@..."
                />
              </div>
            </div>

            <div className="formrow">
              <div className="field">
                <label>Standard-Auszahlungsweg</label>
                <select
                  value={payoutMethod}
                  onChange={(e) => setPayoutMethod(e.target.value as PayoutSettingsDoc['payoutMethod'])}
                >
                  <option value="sepa_wero_direct">SEPA/Wero Direkt (0 % Gebühr)</option>
                  <option value="stripe_connect">Stripe Connect Express</option>
                  <option value="sumup_door">Abendkasse / SumUp vor Ort</option>
                </select>
              </div>
              <div className="field">
                <label>NECO Community-Modus</label>
                <select
                  value={necoMode}
                  onChange={(e) => setNecoMode(e.target.value as PayoutSettingsDoc['necoMode'])}
                >
                  <option value="hybrid">Hybrid (EUR direkt + NECO Kontingent)</option>
                  <option value="neco_community">NECO 1:1 Community-Flow</option>
                  <option value="eur_only">Nur Euro (SEPA / Stripe / Abendkasse)</option>
                </select>
              </div>
            </div>

            <div className="formrow">
              <div className="field">
                <label>Kapazität (Plätze)</label>
                <input
                  type="number"
                  min={1}
                  max={50000}
                  value={capacityMax}
                  onChange={(e) => setCapacityMax(Number(e.target.value))}
                />
              </div>
              <div className="field">
                <label>NECO-Kontingent (Plätze)</label>
                <input
                  type="number"
                  min={0}
                  max={50000}
                  value={necoQuotaMax}
                  onChange={(e) => setNecoQuotaMax(Number(e.target.value))}
                />
              </div>
            </div>

            <button className="btn" type="submit" disabled={saving}>
              {saving ? 'Speichere…' : '✓ Sicher im Org-Tresor speichern'}
            </button>
          </form>
        )}
      </section>

      <section className="panel">
        <h2>NECO.WORLD 1:1 Wertfluss &amp; Direkt-Links</h2>
        <p className="muted">Live-Synchronisation über den authentifizierten Proxy — 1 NECO = 1,00 € · 0 % Gebühr.</p>

        <div className="stats" style={{ gridTemplateColumns: '1fr 1fr', marginBottom: 12 }}>
          <div className="stat">
            <label>Live NECO Saldo</label>
            <strong>{userRole ? formatNeco(balNeco) : '🔒'}</strong>
            <small>Getrennt vom EUR-Konto</small>
          </div>
          <div className="stat">
            <label>NECO Community</label>
            <strong>{bridge.necoFlow?.community?.humansCount ?? '–'}</strong>
            <small>Aktive Menschen in NECO.WORLD</small>
          </div>
        </div>

        <div className="field">
          <label>SpiritHeaven Event-Seite</label>
          <div className="codebox">{shLink}</div>
        </div>
        <div className="field">
          <label>NECO 1:1 Direkt-Zahlungslink ({org.ticketPriceEur} NECO)</label>
          <div className="codebox">{payLink}</div>
        </div>

        <div className="rowactions" style={{ marginBottom: 14 }}>
          <a className="btn teal small" href={payLink} target="_blank" rel="noopener noreferrer">
            💧 NECO Pay öffnen ↗
          </a>
          <a className="btn secondary small" href={shLink} target="_blank" rel="noopener noreferrer">
            ✦ SpiritHeaven öffnen ↗
          </a>
          {org.telegram && (
            <a className="btn secondary small" href={org.telegram} target="_blank" rel="noopener noreferrer">
              Telegram ↗
            </a>
          )}
        </div>

        <h3>Letzte NECO-Eingänge (@{org.handle})</h3>
        {txs.length ? (
          txs.slice(0, 8).map((tx, idx) => (
            <div className="listrow" key={idx}>
              <div className="eventinfo">
                <b>{tx.fromName || tx.from || 'Community'}</b>
                <small>{tx.note || 'NECO Flow'}</small>
              </div>
              <span className="pill teal">+{(Number(tx.amountCents || 0) / 100).toFixed(2)} NECO</span>
            </div>
          ))
        ) : (
          <div className="empty">Noch keine NECO-Transaktionen auf @{org.handle}.</div>
        )}
      </section>
    </div>
  );
}
