import type { User } from 'firebase/auth';
import type { BridgeState } from '../types';

export const BRIDGE_ORIGIN = 'https://neco.web.app';
export const SPIRITHEAVEN_ORIGIN = 'https://spiritheaven.vercel.app';

export async function fetchScopedBridge(user: User | null, orgId: string): Promise<BridgeState> {
  if (!user) {
    return {
      loaded: false,
      scopedServerSide: true,
      error: 'Anmeldung erforderlich, um mandantenisolierte Bridge-Buchungen abzurufen.',
      lastSync: null,
      organizer: null,
      bookings: [],
      waitlist: [],
      necoFlow: null,
    };
  }

  const idToken = await user.getIdToken();
  const res = await fetch(`/api/bridge?orgId=${encodeURIComponent(orgId)}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${idToken}`,
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  const data = await res.json().catch(() => ({ ok: false, message: 'Ungültige Server-Antwort' }));
  if (!res.ok || !data.ok) {
    throw new Error(data.message || data.error || `Bridge-Proxy Fehler (${res.status})`);
  }

  return {
    loaded: true,
    scopedServerSide: Boolean(data.scopedServerSide),
    error: '',
    lastSync: new Date(),
    organizer: data.organizer ?? null,
    bookings: Array.isArray(data.bookings) ? data.bookings : [],
    waitlist: Array.isArray(data.waitlist) ? data.waitlist : [],
    necoFlow: data.necoFlow ?? null,
  };
}

export async function postScopedBridgeAction(
  user: User,
  orgId: string,
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const idToken = await user.getIdToken();
  const res = await fetch('/api/bridge', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ ...payload, orgId }),
  });

  const data = await res.json().catch(() => ({ ok: false, message: 'Ungültige Server-Antwort' }));
  if (!res.ok || !data.ok) {
    throw new Error(data.message || data.error || `Bridge-Aktion abgelehnt (${res.status})`);
  }
  return data;
}
