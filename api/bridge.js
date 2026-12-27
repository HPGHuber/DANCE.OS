import fs from 'node:fs';

const BRIDGE_API = 'https://neco.web.app/api/spiritheaven-bridge';
const NECO_FLOW_API = 'https://neco.web.app/api/neco-flow';

const FALLBACK_FIREBASE_CONFIG = {
  projectId: 'neco-510719',
  apiKey: 'AIzaSyASHcQWRAwVCwLxXWJepIznecWsiSba-ng',
  firestoreDatabaseId: 'dance-os',
};

function loadFirebaseConfig() {
  try {
    const raw = fs.readFileSync(new URL('../firebase-applet-config.json', import.meta.url), 'utf8');
    return JSON.parse(raw);
  } catch {
    return FALLBACK_FIREBASE_CONFIG;
  }
}

function unwrapFirestoreDoc(doc) {
  const fields = doc.fields || {};
  const out = {};
  for (const [k, v] of Object.entries(fields)) {
    if ('stringValue' in v) out[k] = v.stringValue;
    else if ('booleanValue' in v) out[k] = v.booleanValue;
    else if ('integerValue' in v) out[k] = Number(v.integerValue);
    else if ('doubleValue' in v) out[k] = Number(v.doubleValue);
  }
  return out;
}

async function verifyIdToken(idToken, apiKey) {
  const res = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    },
  );
  if (!res.ok) return null;
  const data = await res.json();
  const user = Array.isArray(data.users) ? data.users[0] : null;
  if (!user || !user.localId) return null;
  return {
    uid: user.localId,
    email: user.email || '',
    emailVerified: Boolean(user.emailVerified),
  };
}

async function fetchOrgAndMembership(idToken, cfg, orgId, uid) {
  const base = `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${cfg.firestoreDatabaseId}/documents`;
  const authHeaders = { Authorization: `Bearer ${idToken}`, Accept: 'application/json' };

  const [orgRes, memRes] = await Promise.all([
    fetch(`${base}/organizations/${encodeURIComponent(orgId)}`, { headers: authHeaders }),
    fetch(`${base}/organizations/${encodeURIComponent(orgId)}/members/${encodeURIComponent(uid)}`, {
      headers: authHeaders,
    }),
  ]);

  if (!orgRes.ok || !memRes.ok) {
    return null;
  }

  const orgDoc = unwrapFirestoreDoc(await orgRes.json());
  const memDoc = unwrapFirestoreDoc(await memRes.json());
  if (!orgDoc.handle || !memDoc.role) return null;

  return { org: orgDoc, member: memDoc };
}

function sanitizeOrganizerForRole(orgData, role) {
  if (!orgData) return null;
  const isAdmin = role === 'owner' || role === 'admin';
  const maskedIban =
    orgData.iban && !orgData.ibanIsSample
      ? `${String(orgData.iban).slice(0, 6)}••••${String(orgData.iban).slice(-4)}`
      : '';
  return {
    handle: orgData.handle,
    displayName: orgData.displayName || '',
    accountHolder: isAdmin ? orgData.accountHolder || '' : '',
    contactEmail: isAdmin ? orgData.contactEmail || '' : '',
    ibanIsSample: Boolean(orgData.ibanIsSample),
    ibanMasked: isAdmin ? maskedIban : '',
    weroAlias: isAdmin ? orgData.weroAlias || '' : '',
    payoutMethod: orgData.payoutMethod || 'sepa_wero_direct',
    necoMode: orgData.necoMode || 'hybrid',
    capacityMax: Number(orgData.capacityMax || 100),
    necoQuotaMax: Number(orgData.necoQuotaMax || 0),
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const authHeader = req.headers.authorization || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({
      ok: false,
      error: 'AUTH_REQUIRED',
      message: 'Bitte melde dich mit deinem Organisations-Konto an, um Bridge-Daten abzurufen.',
    });
  }

  const idToken = match[1].trim();
  const cfg = loadFirebaseConfig();

  const user = await verifyIdToken(idToken, cfg.apiKey);
  if (!user) {
    return res.status(401).json({
      ok: false,
      error: 'INVALID_TOKEN',
      message: 'Sitzung abgelaufen oder ungültig. Bitte erneut anmelden.',
    });
  }

  const orgId =
    req.method === 'GET'
      ? String(req.query?.orgId || '').trim()
      : String(req.body?.orgId || '').trim();

  if (!orgId || !/^[a-z0-9-]+$/i.test(orgId)) {
    return res.status(400).json({ ok: false, error: 'INVALID_ORG_ID', message: 'Ungültige orgId.' });
  }

  const access = await fetchOrgAndMembership(idToken, cfg, orgId, user.uid);
  if (!access || access.org.handle !== orgId) {
    return res.status(403).json({
      ok: false,
      error: 'ORG_ACCESS_DENIED',
      message: 'Kein Zugriff auf diese Organisation. Nur verifizierte Organisations-Mitglieder dürfen Bridge-Daten einsehen.',
    });
  }

  const handle = access.org.handle;
  const role = access.member.role;

  if (req.method === 'GET') {
    try {
      const [bRes, nRes] = await Promise.all([
        fetch(BRIDGE_API, { cache: 'no-store' }),
        fetch(`${NECO_FLOW_API}?action=sync&handle=${encodeURIComponent(handle)}`, { cache: 'no-store' }),
      ]);
      const bData = await bRes.json();
      const nData = await nRes.json().catch(() => null);
      if (!bRes.ok || !bData.ok) {
        return res.status(502).json({ ok: false, error: 'BRIDGE_UPSTREAM_ERROR', message: bData.message || 'Bridge nicht erreichbar' });
      }

      // Server-side tenant isolation: strip ALL other organizations before sending to browser
      const organizer = (Array.isArray(bData.organizers) ? bData.organizers : []).find((o) => o.handle === handle) || null;
      const bookings = (Array.isArray(bData.bookings) ? bData.bookings : [])
        .filter((b) => b.organizerHandle === handle)
        .map((b) => ({
          bookingId: b.bookingId,
          ticketCode: b.ticketCode,
          organizerHandle: b.organizerHandle,
          eventTitle: b.eventTitle,
          eventDate: b.eventDate,
          guestName: b.guestName,
          guestEmail: role === 'volunteer' ? '' : b.guestEmail || '',
          guestHandle: b.guestHandle || '',
          totalEur: b.totalEur,
          eurToOrganizer: b.eurToOrganizer,
          necoAmount: b.necoAmount,
          paymentMode: b.paymentMode,
          status: b.status,
          checkedIn: Boolean(b.checkedIn),
          createdAt: b.createdAt,
        }));
      const waitlist = (Array.isArray(bData.waitlist) ? bData.waitlist : [])
        .filter((w) => w.organizerHandle === handle && w.status === 'waiting');

      return res.status(200).json({
        ok: true,
        scopedServerSide: true,
        orgId,
        handle,
        role,
        organizer: sanitizeOrganizerForRole(organizer, role),
        bookings,
        waitlist,
        necoFlow: nData && nData.ok ? nData : null,
      });
    } catch (err) {
      return res.status(502).json({
        ok: false,
        error: 'BRIDGE_FETCH_FAILED',
        message: err instanceof Error ? err.message : 'Verbindungsfehler zur NECO Bridge',
      });
    }
  }

  if (req.method === 'POST') {
    const body = req.body || {};
    const action = String(body.action || '');

    const roleMatrix = {
      checkin_ticket: ['owner', 'admin', 'event_manager', 'crew_lead'],
      confirm_payment: ['owner', 'admin', 'event_manager'],
      create_checkout: ['owner', 'admin', 'event_manager'],
      register_organizer: ['owner', 'admin'],
    };

    const allowedRoles = roleMatrix[action];
    if (!allowedRoles) {
      return res.status(400).json({ ok: false, error: 'UNSUPPORTED_ACTION', message: 'Unbekannte Bridge-Aktion.' });
    }
    if (!allowedRoles.includes(role)) {
      return res.status(403).json({
        ok: false,
        error: 'ROLE_FORBIDDEN',
        message: `Deine Rolle (${role}) darf die Aktion "${action}" nicht ausführen.`,
      });
    }

    // Security guard: never allow registering or mutating another organizer's handle
    const forwardPayload = {
      ...body,
      handle,
      organizerHandle: handle,
    };
    delete forwardPayload.orgId;

    // P0 safeguard: block raw IBAN/BIC/Stripe secrets from being sent to unauthenticated upstream Bridge
    if (action === 'register_organizer') {
      const hasRawBankSecrets = Boolean(
        String(body.iban || '').trim() ||
          String(body.bic || '').trim() ||
          String(body.stripeAccountId || '').trim(),
      );
      if (hasRawBankSecrets) {
        return res.status(400).json({
          ok: false,
          error: 'PAYOUT_SECRETS_PROTECTED',
          message:
            'P0-Schutz aktiv: Echte IBAN-, BIC- und Stripe-Daten werden aus Sicherheitsgründen derzeit nicht an die öffentliche Bridge übertragen. Speichere stattdessen die organisatorischen Auszahlungs-Einstellungen sicher im isolierten DANCE OS Tresor.',
        });
      }
      delete forwardPayload.iban;
      delete forwardPayload.bic;
      delete forwardPayload.stripeAccountId;
    }

    try {
      const upstream = await fetch(BRIDGE_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(forwardPayload),
      });
      const data = await upstream.json();
      if (!upstream.ok || !data.ok) {
        return res.status(upstream.status || 502).json({
          ok: false,
          error: 'UPSTREAM_REJECTED',
          message: data.message || data.error || 'Bridge-Aktion fehlgeschlagen',
        });
      }
      return res.status(200).json(data);
    } catch (err) {
      return res.status(502).json({
        ok: false,
        error: 'BRIDGE_POST_FAILED',
        message: err instanceof Error ? err.message : 'Bridge-Fehler',
      });
    }
  }

  return res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
}
