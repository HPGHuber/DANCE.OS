const PROJECT_ID = 'neco-510719';
const DATABASE_ID = 'dance-os';
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents`;
const BERLIN_TZ = 'Europe/Berlin';

const FALLBACK_ORGS = [
  {
    id: 'rote-fabrik-muenchen',
    handle: 'rote-fabrik-muenchen',
    spaceId: 'rote-fabrik-muenchen',
    name: 'Rote Fabrik München (KUPA e.V. · Event Location)',
    venue: 'Brunhamstraße 19A · 81249 München-Neuaubing',
    officialUrl: 'https://www.rote-fabrik.de/',
    bridgeUrl: 'https://neco.web.app/spiritheaven?org=rote-fabrik-muenchen',
  },
  {
    id: 'spiritwave-munich',
    handle: 'spiritwave-munich',
    spaceId: 'spiritwave-munich',
    name: 'SpiritWave München (VISH & Team)',
    venue: 'Rote Fabrik · Brunhamstraße 19A, 81249 München-Neuaubing',
    officialUrl: 'https://spiritwave.de/',
    bridgeUrl: 'https://neco.web.app/spiritheaven?org=spiritwave-munich',
  },
  {
    id: 'ecstatic-dance-munich',
    handle: 'ecstatic-dance-munich',
    spaceId: 'ecstatic-munich',
    name: 'Ecstatic Dance Munich',
    venue: 'Clemensstraße 100 · 80796 München-Schwabing',
    officialUrl: 'https://www.ecstatic-dance-munich.de/',
    telegramUrl: 'https://t.me/ecstaticdancemunich',
    bridgeUrl: 'https://neco.web.app/spiritheaven?org=ecstatic-dance-munich',
  },
  {
    id: 'home-muenchen',
    handle: 'home-muenchen',
    spaceId: 'home-muenchen',
    name: 'H•OM•E München – Resonance Hall',
    venue: 'Hofmannstr. 7b · München-Obersendling',
    officialUrl: 'https://h-om-e.eu/programm',
    bridgeUrl: 'https://neco.web.app/spiritheaven?org=home-muenchen',
  },
];

const FALLBACK_EVENTS = [
  {
    id: 'sw-2026-12-27',
    orgId: 'spiritwave-munich',
    orgHandle: 'spiritwave-munich',
    spaceId: 'spiritwave-munich',
    name: 'SpiritWave · OSKABYA mit avaCao Circle',
    date: '2026-12-27',
    time: '19:00 – 22:00 Uhr (Einlass 18:30)',
    venue: 'Rote Fabrik · Brunhamstr. 19A, Neuaubing',
    region: 'München',
    category: 'Ecstatic Dance',
    priceEur: 20,
    priceNeco: 20,
    priceNote: 'Tageskasse 20 € · Ermäßigt 18 € · 10er Karte 180 €',
    capacity: 150,
    url: 'https://spiritwave.de/',
    published: true,
  },
  {
    id: 'rf-2026-12-29-souldiving',
    orgId: 'rote-fabrik-muenchen',
    orgHandle: 'rote-fabrik-muenchen',
    spaceId: 'rote-fabrik-muenchen',
    name: 'Soul Diving @ Rote Fabrik (Augenbinden Ecstatic Dance)',
    date: '2026-12-29',
    time: '19:00 – 23:00 Uhr',
    venue: 'Rote Fabrik · Brunhamstr. 19A, Neuaubing',
    region: 'München',
    category: 'Ecstatic Dance',
    priceEur: 20,
    priceNeco: 20,
    priceNote: 'Rote Fabrik München · 150 m von S-Bahn Neuaubing',
    capacity: 120,
    url: 'https://www.rote-fabrik.de/aktuelles',
    published: true,
  },
  {
    id: 'sw-2026-12-31',
    orgId: 'spiritwave-munich',
    orgHandle: 'spiritwave-munich',
    spaceId: 'spiritwave-munich',
    name: 'Together We Grow · NEW YEAR CELEBRATION 2026/2027 (Rauhsna, VISH & Friends)',
    date: '2026-12-31',
    time: '18:00 – 03:00 Uhr (Einlass 17:30)',
    venue: 'Rote Fabrik · Brunhamstr. 19A, Neuaubing',
    region: 'München',
    category: 'Silvester',
    priceEur: 88,
    priceNeco: 88,
    priceNote: 'Grow Easy 88 € bis 30.12. · Grow Wild 99 € Abendkasse · Alkoholfrei',
    capacity: 150,
    url: 'https://spiritwave.de/',
    published: true,
  },
  {
    id: 'sw-2027-01-03',
    orgId: 'spiritwave-munich',
    orgHandle: 'spiritwave-munich',
    spaceId: 'spiritwave-munich',
    name: 'SpiritWave München · Sonntags-Wave (VISH & Team)',
    date: '2027-01-03',
    time: '19:00 – 22:00 Uhr (Einlass 18:30)',
    venue: 'Rote Fabrik · Brunhamstr. 19A, Neuaubing',
    region: 'München',
    category: 'Ecstatic Dance',
    priceEur: 20,
    priceNeco: 20,
    priceNote: 'Tageskasse 20 € · Ermäßigt 18 € · 10er Karte 180 €',
    capacity: 150,
    url: 'https://spiritwave.de/',
    published: true,
  },
  {
    id: 'rf-2027-01-08-contactango',
    orgId: 'rote-fabrik-muenchen',
    orgHandle: 'rote-fabrik-muenchen',
    spaceId: 'rote-fabrik-muenchen',
    name: 'Contactango Winter Festival 2027 (08.–10. Jan.)',
    date: '2027-01-08',
    time: 'Fr 14:30 – So 15:00 Uhr',
    venue: 'Rote Fabrik · Brunhamstr. 19A, Neuaubing',
    region: 'München',
    category: 'Festival / Contact Impro',
    priceEur: 0,
    priceNeco: 0,
    priceNote: 'Info & Anmeldung über rote-fabrik.de',
    capacity: 120,
    url: 'https://www.rote-fabrik.de/aktuelles',
    published: true,
  },
  {
    id: 'sw-2027-01-10',
    orgId: 'spiritwave-munich',
    orgHandle: 'spiritwave-munich',
    spaceId: 'spiritwave-munich',
    name: 'SpiritWave München · Sonntags-Wave (VISH & Team)',
    date: '2027-01-10',
    time: '19:00 – 22:00 Uhr (Einlass 18:30)',
    venue: 'Rote Fabrik · Brunhamstr. 19A, Neuaubing',
    region: 'München',
    category: 'Ecstatic Dance',
    priceEur: 20,
    priceNeco: 20,
    priceNote: 'Tageskasse 20 € · Ermäßigt 18 € · 10er Karte 180 €',
    capacity: 150,
    url: 'https://spiritwave.de/',
    published: true,
  },
  {
    id: 'sw-2027-01-17',
    orgId: 'spiritwave-munich',
    orgHandle: 'spiritwave-munich',
    spaceId: 'spiritwave-munich',
    name: 'SpiritWave München · Sonntags-Wave (VISH & Team)',
    date: '2027-01-17',
    time: '19:00 – 22:00 Uhr (Einlass 18:30)',
    venue: 'Rote Fabrik · Brunhamstr. 19A, Neuaubing',
    region: 'München',
    category: 'Ecstatic Dance',
    priceEur: 20,
    priceNeco: 20,
    priceNote: 'Tageskasse 20 € · Ermäßigt 18 € · 10er Karte 180 €',
    capacity: 150,
    url: 'https://spiritwave.de/',
    published: true,
  },
  {
    id: 'rf-2027-01-21-bodyandsoul',
    orgId: 'rote-fabrik-muenchen',
    orgHandle: 'rote-fabrik-muenchen',
    spaceId: 'rote-fabrik-muenchen',
    name: 'Body and Soul Dance @ Rote Fabrik',
    date: '2027-01-21',
    time: '19:30 – 21:30 Uhr',
    venue: 'Rote Fabrik · Brunhamstr. 19A, Neuaubing',
    region: 'München',
    category: 'Conscious Dance',
    priceEur: 20,
    priceNeco: 20,
    priceNote: 'Intuitiver, transformierender Tanz',
    capacity: 120,
    url: 'https://www.rote-fabrik.de/aktuelles',
    published: true,
  },
  {
    id: 'sw-2027-01-24',
    orgId: 'spiritwave-munich',
    orgHandle: 'spiritwave-munich',
    spaceId: 'spiritwave-munich',
    name: 'SpiritWave München · Sonntags-Wave (VISH & Team)',
    date: '2027-01-24',
    time: '19:00 – 22:00 Uhr (Einlass 18:30)',
    venue: 'Rote Fabrik · Brunhamstr. 19A, Neuaubing',
    region: 'München',
    category: 'Ecstatic Dance',
    priceEur: 20,
    priceNeco: 20,
    priceNote: 'Tageskasse 20 € · Ermäßigt 18 € · 10er Karte 180 €',
    capacity: 150,
    url: 'https://spiritwave.de/',
    published: true,
  },
  {
    id: 'sw-2027-01-31',
    orgId: 'spiritwave-munich',
    orgHandle: 'spiritwave-munich',
    spaceId: 'spiritwave-munich',
    name: 'SpiritWave München · Sonntags-Wave (VISH & Team)',
    date: '2027-01-31',
    time: '19:00 – 22:00 Uhr (Einlass 18:30)',
    venue: 'Rote Fabrik · Brunhamstr. 19A, Neuaubing',
    region: 'München',
    category: 'Ecstatic Dance',
    priceEur: 20,
    priceNeco: 20,
    priceNote: 'Tageskasse 20 € · Ermäßigt 18 € · 10er Karte 180 €',
    capacity: 150,
    url: 'https://spiritwave.de/',
    published: true,
  },
  {
    id: 'rf-2027-03-12-goldbach',
    orgId: 'rote-fabrik-muenchen',
    orgHandle: 'rote-fabrik-muenchen',
    spaceId: 'rote-fabrik-muenchen',
    name: 'Connect, Play & Dance mit Daniel Goldbach @ Rote Fabrik',
    date: '2027-03-12',
    time: '19:30 – 22:30 Uhr',
    venue: 'Rote Fabrik · Brunhamstr. 19A, Neuaubing',
    region: 'München',
    category: 'Ecstatic Dance',
    priceEur: 20,
    priceNeco: 20,
    priceNote: 'Rote Fabrik München',
    capacity: 120,
    url: 'https://www.rote-fabrik.de/aktuelles',
    published: true,
  },
  {
    id: 'edm-2026-12-26',
    orgId: 'ecstatic-dance-munich',
    orgHandle: 'ecstatic-dance-munich',
    spaceId: 'ecstatic-munich',
    name: 'Ecstatic Dance Munich · OSHIBOBO – Rauhnacht Special (2. Feiertag)',
    date: '2026-12-26',
    time: '18:30 – 21:15 Uhr (Einlass 18:00)',
    venue: 'Clemensstr. 100 · Schwabing',
    region: 'München',
    category: 'Ecstatic Dance',
    priceEur: 20,
    priceNeco: 20,
    priceNote: 'Roh-Kakao vor Ort +5 €',
    capacity: 180,
    url: 'https://www.ecstatic-dance-munich.de/',
    published: true,
  },
  {
    id: 'edm-2027-01-02',
    orgId: 'ecstatic-dance-munich',
    orgHandle: 'ecstatic-dance-munich',
    spaceId: 'ecstatic-munich',
    name: 'Ecstatic Dance Munich · SHAYAN (Göttingen)',
    date: '2027-01-02',
    time: '18:30 – 21:15 Uhr (Einlass 18:00)',
    venue: 'Clemensstr. 100 · Schwabing',
    region: 'München',
    category: 'Ecstatic Dance',
    priceEur: 20,
    priceNeco: 20,
    priceNote: 'Roh-Kakao vor Ort +5 €',
    capacity: 180,
    url: 'https://www.ecstatic-dance-munich.de/',
    published: true,
  },
  {
    id: 'edm-2027-01-09',
    orgId: 'ecstatic-dance-munich',
    orgHandle: 'ecstatic-dance-munich',
    spaceId: 'ecstatic-munich',
    name: 'Ecstatic Dance Munich · Daniel Goldbach (München)',
    date: '2027-01-09',
    time: '18:30 – 21:15 Uhr (Einlass 18:00)',
    venue: 'Clemensstr. 100 · Schwabing',
    region: 'München',
    category: 'Ecstatic Dance',
    priceEur: 20,
    priceNeco: 20,
    priceNote: 'Roh-Kakao vor Ort +5 €',
    capacity: 180,
    url: 'https://www.ecstatic-dance-munich.de/',
    published: true,
  },
  {
    id: 'edm-2027-01-16',
    orgId: 'ecstatic-dance-munich',
    orgHandle: 'ecstatic-dance-munich',
    spaceId: 'ecstatic-munich',
    name: 'Ecstatic Dance Munich · TAYPHOON (World)',
    date: '2027-01-16',
    time: '18:30 – 21:15 Uhr (Einlass 18:00)',
    venue: 'Clemensstr. 100 · Schwabing',
    region: 'München',
    category: 'Ecstatic Dance',
    priceEur: 20,
    priceNeco: 20,
    priceNote: 'Roh-Kakao vor Ort +5 €',
    capacity: 180,
    url: 'https://www.ecstatic-dance-munich.de/',
    published: true,
  },
  {
    id: 'edm-2027-01-23',
    orgId: 'ecstatic-dance-munich',
    orgHandle: 'ecstatic-dance-munich',
    spaceId: 'ecstatic-munich',
    name: 'Ecstatic Dance Munich · Spacedeer (Korfu)',
    date: '2027-01-23',
    time: '18:30 – 21:15 Uhr (Einlass 18:00)',
    venue: 'Clemensstr. 100 · Schwabing',
    region: 'München',
    category: 'Ecstatic Dance',
    priceEur: 20,
    priceNeco: 20,
    priceNote: 'Roh-Kakao vor Ort +5 €',
    capacity: 180,
    url: 'https://www.ecstatic-dance-munich.de/',
    published: true,
  },
  {
    id: 'edm-2027-01-30',
    orgId: 'ecstatic-dance-munich',
    orgHandle: 'ecstatic-dance-munich',
    spaceId: 'ecstatic-munich',
    name: 'Ecstatic Dance Munich · JULI (Resident)',
    date: '2027-01-30',
    time: '18:30 – 21:15 Uhr (Einlass 18:00)',
    venue: 'Clemensstr. 100 · Schwabing',
    region: 'München',
    category: 'Ecstatic Dance',
    priceEur: 20,
    priceNeco: 20,
    priceNote: 'Roh-Kakao vor Ort +5 €',
    capacity: 180,
    url: 'https://www.ecstatic-dance-munich.de/',
    published: true,
  },
  {
    id: 'home-2026-12-31',
    orgId: 'home-muenchen',
    orgHandle: 'home-muenchen',
    spaceId: 'home-muenchen',
    name: 'Silvester @ H•OM•E 2026 (Alkoholfrei)',
    date: '2026-12-31',
    time: '18:00 – 05:00 Uhr',
    venue: "H'OM'E · Resonance Hall",
    region: 'München',
    category: 'Silvester',
    priceEur: 48,
    priceNeco: 48,
    priceNote: 'Stufe 2 Normal',
    capacity: 120,
    url: 'https://h-om-e.eu/events/silvester-h-om-e-2026-983b835c',
    published: true,
  },
];

function todayBerlinISO(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: BERLIN_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

function diffDays(isoDate, todayIso) {
  const [ty, tm, td] = todayIso.split('-').map(Number);
  const [ey, em, ed] = isoDate.split('-').map(Number);
  return Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(ty, tm - 1, td)) / 86_400_000);
}

function unwrapValue(v) {
  if (!v || typeof v !== 'object') return undefined;
  if ('stringValue' in v) return v.stringValue;
  if ('booleanValue' in v) return v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('nullValue' in v) return null;
  if ('timestampValue' in v) return v.timestampValue;
  return undefined;
}

function unwrapDoc(doc) {
  const fields = doc.fields || {};
  const out = { id: doc.name ? doc.name.split('/').pop() : '' };
  for (const [k, v] of Object.entries(fields)) {
    out[k] = unwrapValue(v);
  }
  return out;
}

function formatCalendarEvent(ev, todayIso) {
  const isoDate = String(ev.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const d = new Date(`${isoDate}T12:00:00Z`);
  const diff = diffDays(isoDate, todayIso);
  const day = isoDate.slice(8, 10);
  const month = d
    .toLocaleDateString('de-DE', { timeZone: BERLIN_TZ, month: 'short' })
    .replace('.', '')
    .toUpperCase();
  const weekday = d
    .toLocaleDateString('de-DE', { timeZone: BERLIN_TZ, weekday: 'short' })
    .replace('.', '')
    .toUpperCase();
  const fullDateDe = d.toLocaleDateString('de-DE', {
    timeZone: BERLIN_TZ,
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  let badge = null;
  if (diff === 0) badge = 'HEUTE';
  else if (diff === 1) badge = 'MORGEN';
  else if (isoDate.endsWith('-12-31') || /silvester/i.test(ev.name || '')) badge = 'SILVESTER';
  else if (diff > 1 && diff <= 6) badge = 'DIESE WOCHE';

  let bucket = 'upcoming';
  if (isoDate.endsWith('-12-31')) bucket = 'silvester';
  else if (diff >= 0 && diff <= 3) bucket = 'weekend';
  else if (isoDate.startsWith('2027-01')) bucket = 'jan';

  const priceEur = Number(ev.priceEur ?? 0);
  const priceNeco = Number(ev.priceNeco ?? priceEur);
  const handle = ev.orgHandle || ev.orgId || 'ecstatic-dance-munich';
  const spaceId = ev.spaceId || handle;

  return {
    id: ev.id,
    date: isoDate,
    day,
    month,
    weekday,
    bucket,
    badge,
    category: ev.category || 'Ecstatic Dance',
    title: ev.name,
    time: ev.time || '',
    venue: ev.venue || '',
    region: ev.region || 'München',
    priceEur,
    priceNeco,
    priceNote: ev.priceNote || '',
    capacity: Number(ev.capacity || 100),
    spaceId,
    organizerHandle: handle,
    dateLabel: `${fullDateDe} · ${ev.time || ''} · ${ev.name}`,
    officialUrl: ev.url || '',
    deepLink: `https://spiritheaven.vercel.app/?event=${encodeURIComponent(spaceId)}`,
    necoPayUrl: `https://neco.web.app/?pay=${encodeURIComponent(handle)}&amount=${encodeURIComponent(priceNeco)}&shop=${encodeURIComponent(ev.name || handle)}`,
    source: ev._live ? 'firestore-live' : 'verified-seed',
  };
}

async function fetchLiveFirestoreEvents() {
  const orgRes = await fetch(`${FIRESTORE_BASE}/organizations?pageSize=50`, {
    headers: { Accept: 'application/json' },
  });
  if (!orgRes.ok) {
    return { orgs: [], events: [], liveConnected: false };
  }
  const orgJson = await orgRes.json();
  const orgDocs = Array.isArray(orgJson.documents) ? orgJson.documents.map(unwrapDoc) : [];

  const liveEvents = [];
  await Promise.all(
    orgDocs.map(async (orgDoc) => {
      try {
        const qRes = await fetch(`${FIRESTORE_BASE}/organizations/${encodeURIComponent(orgDoc.id)}:runQuery`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: 'events' }],
              where: {
                fieldFilter: {
                  field: { fieldPath: 'published' },
                  op: 'EQUAL',
                  value: { booleanValue: true },
                },
              },
            },
          }),
        });
        if (!qRes.ok) return;
        const rows = await qRes.json();
        if (!Array.isArray(rows)) return;
        for (const row of rows) {
          if (row.document) {
            const ev = unwrapDoc(row.document);
            ev._live = true;
            ev.orgHandle = orgDoc.id;
            ev.spaceId = orgDoc.spaceId || orgDoc.id;
            liveEvents.push(ev);
          }
        }
      } catch {
        // Ignore single-org read errors so other orgs still publish cleanly
      }
    }),
  );

  return { orgs: orgDocs, events: liveEvents, liveConnected: true };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const todayIso = todayBerlinISO();
  const includePast = req.query?.includePast === '1' || req.query?.includePast === 'true';

  let live = { orgs: [], events: [], liveConnected: false };
  try {
    live = await fetchLiveFirestoreEvents();
  } catch {
    live = { orgs: [], events: [], liveConnected: false };
  }

  // Merge organizations (live Firestore takes precedence over fallback, bound strictly to canonical doc ID)
  const orgMap = new Map();
  for (const o of FALLBACK_ORGS) orgMap.set(o.handle, o);
  for (const o of live.orgs) {
    if (!o.id || o.handle !== o.id) continue;
    orgMap.set(o.id, {
      id: o.id,
      handle: o.id,
      spaceId: o.spaceId || o.id,
      name: o.name || o.id,
      venue: o.venue || '',
      officialUrl: o.website || '',
      telegramUrl: o.telegram || '',
      bridgeUrl: `https://neco.web.app/spiritheaven?org=${encodeURIComponent(o.id)}`,
    });
  }

  // Merge published events (live Firestore takes precedence by id)
  const evMap = new Map();
  for (const ev of FALLBACK_EVENTS) evMap.set(ev.id, ev);
  for (const ev of live.events) {
    if (ev.id && ev.published === true) {
      evMap.set(ev.id, ev);
    }
  }

  const calendar = Array.from(evMap.values())
    .filter((ev) => ev.published !== false && ev.status !== 'Abgesagt')
    .filter((ev) => includePast || diffDays(String(ev.date || ''), todayIso) >= 0)
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .map((ev) => formatCalendarEvent(ev, todayIso))
    .filter(Boolean);

  return res.status(200).json({
    schema: 'spiritheaven.events/v1',
    organism: 'HEAVEN Organismus',
    source: 'https://dance-os-delta.vercel.app',
    updatedAt: todayIso,
    generatedAt: new Date().toISOString(),
    timezone: BERLIN_TZ,
    dynamic: true,
    firestoreConnected: live.liveConnected,
    liveEventsCount: live.events.length,
    language: 'de',
    license: 'AGPL-3.0-or-later',
    organizations: Array.from(orgMap.values()),
    calendar,
  });
}
