import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db, formatFirestoreError, signInWithGoogle, signOutUser } from './firebase';
import { PILOT_ORGANIZATIONS, PILOT_ORG_LIST } from './data/seed';
import {
  BRIDGE_ORIGIN,
  fetchScopedBridge,
  postScopedBridgeAction,
  SPIRITHEAVEN_ORIGIN,
} from './services/bridge';
import {
  adjustInventoryQty,
  assignShift,
  bootstrapPilotOrganization,
  claimPendingInvite,
  createArtist,
  createComplianceRecord,
  createFinanceEntry,
  createInventoryItem,
  createNewOrganization,
  createShift,
  deleteFinanceEntry,
  inviteOrgMember,
  removeMember,
  revokeInvite,
  saveEvent,
  savePayoutSettings,
  toggleEventPublish,
  toggleTaskDone,
  updateComplianceStatus,
  updateMemberRole,
  upsertUserProfile,
} from './services/orgRepo';
import type {
  ArtistDoc,
  AuditLogDoc,
  BridgeState,
  ComplianceCategory,
  ComplianceDoc,
  EventDoc,
  FinanceCurrency,
  FinanceEntryDoc,
  FinanceKind,
  InventoryItemDoc,
  NavPage,
  OrganizationDoc,
  OrgInviteDoc,
  OrgMemberDoc,
  OrgRole,
  PayoutSettingsDoc,
  ShiftDoc,
  TaskDoc,
} from './types';
import { canManageCrew, canManageEvents, canManageOrg, ROLE_LABELS } from './types';
import { formatDateDE } from './utils/dates';
import { Sidebar } from './components/Sidebar';
import { OverviewView } from './components/OverviewView';
import { EventsView } from './components/EventsView';
import { TicketsView } from './components/TicketsView';
import { NecoPayoutView } from './components/NecoPayoutView';
import { ArtistsView, CrewView, RitualView } from './components/OperationsViews';
import { FinanceView } from './components/FinanceView';
import { ComplianceView } from './components/ComplianceView';
import { TeamRolesView } from './components/TeamRolesView';
import { EntityModal, type ModalKind } from './components/EntityModal';

const VALID_PAGES: NavPage[] = [
  'overview',
  'events',
  'tickets',
  'neco',
  'crew',
  'ritual',
  'artists',
  'finance',
  'compliance',
  'team',
];

function getInitialRoute(): { orgId: string; page: NavPage } {
  const q = new URLSearchParams(window.location.search);
  const qOrg = (q.get('org') || '').toLowerCase();
  let orgId = 'ecstatic-dance-munich';
  if (qOrg === 'home-muenchen' || qOrg === 'home') orgId = 'home-muenchen';
  else if (/^[a-z0-9][a-z0-9-]{1,59}$/.test(qOrg)) orgId = qOrg;

  const qPage = (q.get('page') || '').toLowerCase() as NavPage;
  const page: NavPage = VALID_PAGES.includes(qPage) ? qPage : 'overview';
  return { orgId, page };
}

const EMPTY_BRIDGE: BridgeState = {
  loaded: false,
  scopedServerSide: true,
  error: '',
  lastSync: null,
  organizer: null,
  bookings: [],
  waitlist: [],
  necoFlow: null,
};

export function App() {
  const initial = useMemo(() => getInitialRoute(), []);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [dbOrgs, setDbOrgs] = useState<OrganizationDoc[]>([]);
  const [activeOrgId, setActiveOrgId] = useState<string>(initial.orgId);
  const [activePage, setActivePage] = useState<NavPage>(initial.page);

  const [userRole, setUserRole] = useState<OrgRole | null>(null);
  const [pendingSelfInvite, setPendingSelfInvite] = useState<OrgInviteDoc | null>(null);

  const [events, setEvents] = useState<EventDoc[]>([]);
  const [shifts, setShifts] = useState<ShiftDoc[]>([]);
  const [tasks, setTasks] = useState<TaskDoc[]>([]);
  const [inventory, setInventory] = useState<InventoryItemDoc[]>([]);
  const [artists, setArtists] = useState<ArtistDoc[]>([]);
  const [finances, setFinances] = useState<FinanceEntryDoc[]>([]);
  const [compliance, setCompliance] = useState<ComplianceDoc[]>([]);
  const [payoutSettings, setPayoutSettings] = useState<PayoutSettingsDoc | null>(null);
  const [members, setMembers] = useState<OrgMemberDoc[]>([]);
  const [invites, setInvites] = useState<OrgInviteDoc[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDoc[]>([]);

  const [bridge, setBridge] = useState<BridgeState>(EMPTY_BRIDGE);
  const [bridgeSyncing, setBridgeSyncing] = useState(false);

  const [modal, setModal] = useState<ModalKind>(null);
  const [toastMsg, setToastMsg] = useState<string>('');
  const [bootstrapping, setBootstrapping] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const t = window.setTimeout(() => setToastMsg(''), 4400);
    return () => window.clearTimeout(t);
  }, [toastMsg]);

  // 1. Auth listener
  useEffect(() => {
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void upsertUserProfile(nextUser).catch(() => undefined);
      }
    });
  }, []);

  // 2. Public directory of organizations in Firestore
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'organizations'),
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as OrganizationDoc), id: d.id }));
        setDbOrgs(list);
      },
      (err) => {
        console.warn('[DANCE OS] public orgs read:', err.message);
      },
    );
    return unsub;
  }, []);

  // Merge live Firestore orgs with verified pilot templates so pilots always appear cleanly
  const organizations: OrganizationDoc[] = useMemo(() => {
    const map = new Map<string, OrganizationDoc>();
    for (const p of PILOT_ORG_LIST) {
      map.set(p.id, { ...p, ownerId: '' });
    }
    for (const live of dbOrgs) {
      map.set(live.id, live);
    }
    return Array.from(map.values());
  }, [dbOrgs]);

  const activeOrg: OrganizationDoc = useMemo(() => {
    return (
      organizations.find((o) => o.id === activeOrgId) ||
      organizations[0] || { ...PILOT_ORG_LIST[0], ownerId: '' }
    );
  }, [organizations, activeOrgId]);

  const orgExistsInDb = useMemo(
    () => dbOrgs.some((o) => o.id === activeOrg.id),
    [dbOrgs, activeOrg.id],
  );

  // 3. Subscribe to current user's membership + pending invite for activeOrg
  useEffect(() => {
    setUserRole(null);
    setPendingSelfInvite(null);
    if (!user || !orgExistsInDb) return;

    const unsubs: Unsubscribe[] = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'organizations', activeOrg.id, 'members', user.uid),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as OrgMemberDoc;
            setUserRole(data.role);
          } else {
            setUserRole(null);
          }
        },
        () => setUserRole(null),
      ),
    );

    if (user.emailVerified && user.email) {
      const emailLower = user.email.toLowerCase();
      unsubs.push(
        onSnapshot(
          doc(db, 'organizations', activeOrg.id, 'invites', emailLower),
          (snap) => {
            setPendingSelfInvite(snap.exists() ? (snap.data() as OrgInviteDoc) : null);
          },
          () => setPendingSelfInvite(null),
        ),
      );
    }

    return () => unsubs.forEach((u) => u());
  }, [user, activeOrg.id, orgExistsInDb]);

  // 4. Subscribe to events (public published events when signed out/non-member; ALL org events when member)
  useEffect(() => {
    const pilotFallback = PILOT_ORGANIZATIONS[activeOrg.id]?.events || [];
    if (!orgExistsInDb) {
      setEvents(pilotFallback);
      return;
    }

    const q = userRole
      ? collection(db, 'organizations', activeOrg.id, 'events')
      : query(
          collection(db, 'organizations', activeOrg.id, 'events'),
          where('published', '==', true),
        );

    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ ...(d.data() as EventDoc), id: d.id }));
        setEvents(list);
      },
      (err) => {
        console.warn('[DANCE OS] events read:', err.message);
        setEvents(pilotFallback);
      },
    );
  }, [activeOrg.id, orgExistsInDb, userRole]);

  // 5. Role-scoped private subcollection subscriptions (strictly multi-tenant!)
  useEffect(() => {
    setShifts([]);
    setTasks([]);
    setInventory([]);
    setArtists([]);
    setFinances([]);
    setCompliance([]);
    setPayoutSettings(null);
    setMembers([]);
    setInvites([]);
    setAuditLogs([]);

    if (!user || !orgExistsInDb || !userRole) return;

    const unsubs: Unsubscribe[] = [];
    const orgId = activeOrg.id;

    // Member-level collections (all org members)
    unsubs.push(
      onSnapshot(collection(db, 'organizations', orgId, 'shifts'), (snap) => {
        setShifts(snap.docs.map((d) => ({ ...(d.data() as ShiftDoc), id: d.id })));
      }),
    );
    unsubs.push(
      onSnapshot(collection(db, 'organizations', orgId, 'tasks'), (snap) => {
        setTasks(snap.docs.map((d) => ({ ...(d.data() as TaskDoc), id: d.id })));
      }),
    );
    unsubs.push(
      onSnapshot(collection(db, 'organizations', orgId, 'inventory'), (snap) => {
        setInventory(snap.docs.map((d) => ({ ...(d.data() as InventoryItemDoc), id: d.id })));
      }),
    );
    unsubs.push(
      onSnapshot(collection(db, 'organizations', orgId, 'members'), (snap) => {
        setMembers(snap.docs.map((d) => d.data() as OrgMemberDoc));
      }),
    );

    // Crew-lead+ collections
    if (canManageCrew(userRole)) {
      unsubs.push(
        onSnapshot(collection(db, 'organizations', orgId, 'artists'), (snap) => {
          setArtists(snap.docs.map((d) => ({ ...(d.data() as ArtistDoc), id: d.id })));
        }),
      );
    }

    // Event-manager+ collections
    if (canManageEvents(userRole)) {
      unsubs.push(
        onSnapshot(collection(db, 'organizations', orgId, 'finances'), (snap) => {
          setFinances(snap.docs.map((d) => ({ ...(d.data() as FinanceEntryDoc), id: d.id })));
        }),
      );
      unsubs.push(
        onSnapshot(collection(db, 'organizations', orgId, 'compliance'), (snap) => {
          setCompliance(snap.docs.map((d) => ({ ...(d.data() as ComplianceDoc), id: d.id })));
        }),
      );
    }

    // Owner/Admin-only collections
    if (canManageOrg(userRole)) {
      unsubs.push(
        onSnapshot(doc(db, 'organizations', orgId, 'payoutSettings', 'primary'), (snap) => {
          setPayoutSettings(snap.exists() ? (snap.data() as PayoutSettingsDoc) : null);
        }),
      );
      unsubs.push(
        onSnapshot(collection(db, 'organizations', orgId, 'invites'), (snap) => {
          setInvites(snap.docs.map((d) => d.data() as OrgInviteDoc));
        }),
      );
      unsubs.push(
        onSnapshot(
          query(collection(db, 'organizations', orgId, 'auditLogs'), orderBy('createdAt', 'desc')),
          (snap) => {
            setAuditLogs(snap.docs.map((d) => ({ ...(d.data() as AuditLogDoc), id: d.id })));
          },
        ),
      );
    }

    return () => unsubs.forEach((u) => u());
  }, [user, orgExistsInDb, userRole, activeOrg.id]);

  // 6. Server-side scoped NECO Bridge sync (ONLY when authenticated org member!)
  const syncBridge = useCallback(
    async (withFeedback = false) => {
      if (!user || !orgExistsInDb || !userRole) {
        setBridge(EMPTY_BRIDGE);
        return;
      }
      setBridgeSyncing(true);
      try {
        const next = await fetchScopedBridge(user, activeOrg.id);
        setBridge(next);
        if (withFeedback) showToast(`✓ Mandanten-Sync für @${activeOrg.handle} erfolgreich!`);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Bridge-Sync fehlgeschlagen';
        setBridge((prev) => ({ ...prev, loaded: false, error: message }));
        if (withFeedback) showToast(`Bridge-Hinweis: ${message}`);
      } finally {
        setBridgeSyncing(false);
      }
    },
    [user, orgExistsInDb, userRole, activeOrg.id, activeOrg.handle, showToast],
  );

  useEffect(() => {
    void syncBridge(false);
  }, [syncBridge]);

  async function handleSignIn() {
    try {
      const signedIn = await signInWithGoogle();
      showToast(`✓ Angemeldet als ${signedIn.displayName || signedIn.email}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Anmeldung abgebrochen');
    }
  }

  async function handleSignOut() {
    await signOutUser();
    setBridge(EMPTY_BRIDGE);
    showToast('Abgemeldet.');
  }

  async function handleBootstrapPilot() {
    if (!user) {
      await handleSignIn();
      return;
    }
    const bundle = PILOT_ORGANIZATIONS[activeOrg.id];
    if (!bundle) return;
    setBootstrapping(true);
    try {
      await bootstrapPilotOrganization(user, bundle);
      showToast(`🎉 ${bundle.organization.name} erfolgreich in Firestore (dance-os) aktiviert!`);
    } catch (err) {
      showToast(formatFirestoreError(err, 'create', `organizations/${activeOrg.id}`));
    } finally {
      setBootstrapping(false);
    }
  }

  async function handleClaimInvite(invite: OrgInviteDoc) {
    if (!user) return;
    try {
      await claimPendingInvite(user, activeOrg.id, invite);
      showToast(`✓ Willkommen im Team von ${activeOrg.name} (${ROLE_LABELS[invite.role]})!`);
    } catch (err) {
      showToast(formatFirestoreError(err, 'create', `organizations/${activeOrg.id}/members/${user.uid}`));
    }
  }

  async function handleModalSubmit(kind: NonNullable<ModalKind>, data: Record<string, string>) {
    if (!user) {
      showToast('Bitte melde dich zuerst mit Google an.');
      return;
    }

    try {
      if (kind.type === 'org') {
        const newId = await createNewOrganization(user, {
          handle: data.handle,
          name: data.name,
          venue: data.venue,
          website: data.website,
          ticketPriceEur: Number(data.ticketPriceEur || 20),
          capacity: Number(data.capacity || 100),
        });
        setActiveOrgId(newId);
        showToast(`🌱 Organisation "@${newId}" sicher in Firestore erstellt!`);
        return;
      }

      if (!orgExistsInDb || !userRole) {
        showToast('Bitte aktiviere oder tritt der Organisation zuerst bei.');
        return;
      }

      if (kind.type === 'event') {
        const published = data.published === 'true';
        await saveEvent(
          activeOrg.id,
          activeOrg.handle,
          activeOrg.spaceId,
          user,
          {
            name: data.name,
            date: data.date,
            time: data.time,
            venue: data.venue,
            region: data.region || 'München',
            category: data.category || 'Ecstatic Dance',
            priceEur: Number(data.priceEur || 0),
            priceNeco: Number(data.priceNeco || 0),
            priceNote: data.priceNote || '',
            capacity: Number(data.capacity || activeOrg.capacity),
            status: published ? 'Live auf SpiritHeaven' : 'Entwurf',
            published,
            url: data.url || '',
          },
          kind.edit?.id,
        );
        showToast(
          published
            ? '✓ Event gespeichert & sofort live in /events.json veröffentlicht!'
            : '✓ Event als privater Entwurf gespeichert.',
        );
        return;
      }

      if (kind.type === 'ticket') {
        const ev = events.find((e) => e.id === data.eventId) || events[0];
        const created = await postScopedBridgeAction(user, activeOrg.id, {
          action: 'create_checkout',
          eventTitle: ev ? ev.name : activeOrg.name,
          eventDate: ev ? `${formatDateDE(ev.date)} · ${ev.time}` : '',
          guestName: data.guestName,
          guestEmail: data.guestEmail || '',
          baseEur: Number(data.baseEur || activeOrg.ticketPriceEur),
          addonTitle: '',
          addonEur: 0,
          paymentMode: data.paymentMode || 'sepa_wero_direct',
          returnUrl: window.location.href,
        });
        const booking = created.booking as { ticketCode?: string } | undefined;
        showToast(`✓ Live-Ticket ${booking?.ticketCode || ''} über abgesicherten Proxy erstellt!`);
        await syncBridge(false);
        return;
      }

      if (kind.type === 'shift') {
        await createShift(activeOrg.id, user, {
          eventId: data.eventId || '',
          role: data.role,
          person: data.person || '',
          assignedUid: '',
          time: data.time,
          status: data.person ? 'Bestätigt' : 'Offen',
        });
        showToast('✓ Schicht angelegt.');
        return;
      }

      if (kind.type === 'assign') {
        await assignShift(activeOrg.id, user, kind.shift.id, data.person || '');
        showToast('✓ Schicht aktualisiert.');
        return;
      }

      if (kind.type === 'inventory') {
        await createInventoryItem(activeOrg.id, user, {
          name: data.name,
          category: data.category,
          qty: Number(data.qty || 0),
          unit: data.unit,
          min: Number(data.min || 0),
        });
        showToast('✓ Bestand hinzugefügt.');
        return;
      }

      if (kind.type === 'artist') {
        await createArtist(activeOrg.id, user, {
          name: data.name,
          role: data.role,
          eventId: data.eventId || '',
          feeEur: Number(data.feeEur || 0),
          feeNeco: Number(data.feeNeco || 0),
          status: 'Angefragt',
        });
        showToast('✓ Artist gespeichert.');
        return;
      }

      if (kind.type === 'finance') {
        await createFinanceEntry(activeOrg.id, user, {
          eventId: data.eventId || '',
          date: data.date,
          kind: data.kind as FinanceKind,
          currency: data.currency as FinanceCurrency,
          amount: Number(data.amount || 0),
          category: data.category,
          label: data.label,
          receiptRef: data.receiptRef || '',
        });
        showToast(`✓ Buchung (${data.currency}) erfasst.`);
        return;
      }

      if (kind.type === 'compliance') {
        await createComplianceRecord(activeOrg.id, user, {
          category: data.category as ComplianceCategory,
          title: data.title,
          status: 'Offen',
          dueDate: data.dueDate || '',
          reference: data.reference || '',
          notes: data.notes || '',
        });
        showToast('✓ Nachweis erstellt.');
        return;
      }

      if (kind.type === 'invite') {
        await inviteOrgMember(
          activeOrg.id,
          user,
          data.email,
          data.role as Exclude<OrgRole, 'owner'>,
        );
        showToast(`✓ Einladung für ${data.email} gespeichert.`);
      }
    } catch (err) {
      showToast(formatFirestoreError(err, 'write', `organizations/${activeOrg.id}`));
      throw err;
    }
  }

  const pageMeta: Record<NavPage, { title: string; sub: string; primaryLabel?: string; primaryAction?: () => void }> = {
    overview: {
      title: `Servus, ${activeOrg.name}.`,
      sub: 'DANCE OS 2.0 — Mandantenfähiges Veranstalter-OS im HEAVEN Organismus.',
      primaryLabel: canManageEvents(userRole) ? '＋ Neues Event' : undefined,
      primaryAction: () => setModal({ type: 'event' }),
    },
    events: {
      title: 'Events & Live-Feed',
      sub: 'Veröffentlichte Termine speisen automatisch /events.json & SpiritHeaven.',
      primaryLabel: canManageEvents(userRole) ? '＋ Neues Event' : undefined,
      primaryAction: () => setModal({ type: 'event' }),
    },
    tickets: {
      title: 'Tickets & Live Check-in',
      sub: 'Serverseitig mandantenisolierte Gästeliste über /api/bridge.',
      primaryLabel: canManageEvents(userRole) ? '＋ Live-Ticket erstellen' : undefined,
      primaryAction: () => setModal({ type: 'ticket' }),
    },
    neco: {
      title: 'NECO & Auszahlungs-Tresor',
      sub: 'Geschützte Auszahlungskonfiguration & 1:1 NECO Community-Wertfluss.',
      primaryLabel: userRole ? '↻ Live-Sync' : undefined,
      primaryAction: () => void syncBridge(true),
    },
    crew: {
      title: 'Crew & Schichten',
      sub: 'Schichtplanung für Einlass, Roh-Kakao-Bar & Space-Holding.',
      primaryLabel: canManageCrew(userRole) ? '＋ Schicht anlegen' : undefined,
      primaryAction: () => setModal({ type: 'shift' }),
    },
    ritual: {
      title: 'Cacao & Ritual',
      sub: activeOrg.kakaoNote || 'Material- & Cacao-Bestandsführung.',
      primaryLabel: canManageCrew(userRole) ? '＋ Bestand hinzufügen' : undefined,
      primaryAction: () => setModal({ type: 'inventory' }),
    },
    artists: {
      title: 'Artists & DJs',
      sub: 'Line-up & geschützte Honorarübersicht (EUR / NECO getrennt).',
      primaryLabel: canManageEvents(userRole) ? '＋ Artist hinzufügen' : undefined,
      primaryAction: () => setModal({ type: 'artist' }),
    },
    finance: {
      title: 'Finanzen & DATEV-Export',
      sub: 'Vereinte Bridge- & manuelle Buchungen mit strikter EUR / NECO Trennung.',
      primaryLabel: canManageOrg(userRole) ? '＋ Buchung erfassen' : undefined,
      primaryAction: () => setModal({ type: 'finance' }),
    },
    compliance: {
      title: 'Nachweise & Transparenzbericht',
      sub: 'Musik-Dokumentation, Versicherungen, Sicherheit & öffentlicher Jahresbericht.',
      primaryLabel: canManageOrg(userRole) ? '＋ Nachweis anlegen' : undefined,
      primaryAction: () => setModal({ type: 'compliance' }),
    },
    team: {
      title: 'Team, Rollen & Audit-Log',
      sub: '5-stufige Rollenverwaltung, E-Mail-Einladungen & unveränderliches Protokoll.',
      primaryLabel: canManageOrg(userRole) ? '＋ Mitglied einladen' : undefined,
      primaryAction: () => setModal({ type: 'invite' }),
    },
  };

  const currentMeta = pageMeta[activePage];

  return (
    <div className="app">
      <Sidebar
        organizations={organizations}
        activeOrg={activeOrg}
        activePage={activePage}
        userRole={userRole}
        orgExistsInDb={orgExistsInDb}
        onSelectOrg={(orgId) => setActiveOrgId(orgId)}
        onSelectPage={(p) => setActivePage(p)}
        onCreateOrgClick={() => {
          if (!user) {
            void handleSignIn();
          } else {
            setModal({ type: 'org' });
          }
        }}
      />

      <main className="main">
        <header>
          <span>
            DANCE OS 2.0 &nbsp; / &nbsp; <b>{currentMeta.title}</b> &nbsp; · &nbsp;{' '}
            <span>@{activeOrg.handle}</span>
          </span>
          <div className="statusrow">
            <span className={`online ${bridge.loaded ? '' : 'warn'}`}>
              {bridgeSyncing
                ? '● SYNCHRONISIERE…'
                : bridge.loaded
                  ? `● BRIDGE ISOLIERT (${bridge.lastSync?.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })})`
                  : userRole
                    ? '● FIRESTORE LIVE'
                    : '● ÖFFENTLICHE VORSCHAU'}
            </span>
            {userRole && (
              <button
                className="btn secondary small"
                type="button"
                disabled={bridgeSyncing}
                onClick={() => void syncBridge(true)}
              >
                ↻ Sync
              </button>
            )}
            <a
              className="btn secondary small"
              href={`${SPIRITHEAVEN_ORIGIN}/?event=${encodeURIComponent(activeOrg.spaceId)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              SpiritHeaven ↗
            </a>
            {authReady &&
              (user ? (
                <span className="userchip">
                  {user.photoURL && <img src={user.photoURL} alt="" />}
                  <span>{user.displayName || user.email}</span>
                  <button
                    className="btn secondary small"
                    type="button"
                    style={{ padding: '2px 7px', fontSize: 10 }}
                    onClick={() => void handleSignOut()}
                  >
                    Abmelden
                  </button>
                </span>
              ) : (
                <button className="btn small" type="button" onClick={() => void handleSignIn()}>
                  Google Sign-In
                </button>
              ))}
          </div>
        </header>

        <section className="content">
          {!user && authReady && (
            <div className="authbar">
              <div>
                <strong>🔐 Mandantenfähiger Zugang (DANCE OS 2.0)</strong>
                <p>
                  Du siehst gerade die öffentlichen, veröffentlichten Events von <strong>{activeOrg.name}</strong>. Melde dich mit Google an, um deinen isolierten Organisations-Workspace (Gästelisten, Crew, Finanzen, Event-Veröffentlichung) freizuschalten oder eine neue Community-Organisation anzulegen.
                </p>
              </div>
              <button className="btn" type="button" onClick={() => void handleSignIn()}>
                Mit Google anmelden
              </button>
            </div>
          )}

          {user && !orgExistsInDb && PILOT_ORGANIZATIONS[activeOrg.id] && (
            <div className="authbar">
              <div>
                <strong>🌱 Pilot-Organisation „{activeOrg.name}“ erstmals in Firestore aktivieren</strong>
                <p>
                  Diese Pilot-Organisation ist noch nicht in der neuen <code>dance-os</code> Datenbank initialisiert. Mit einem Klick übernimmst du sie sicher als <strong>Owner</strong> inklusive aller verifizierten Events, Checklisten und Nachweise.
                </p>
              </div>
              <button
                className="btn"
                type="button"
                disabled={bootstrapping}
                onClick={() => void handleBootstrapPilot()}
              >
                {bootstrapping ? 'Aktiviere…' : '✓ Jetzt als Owner aktivieren'}
              </button>
            </div>
          )}

          {user && pendingSelfInvite && !userRole && (
            <div className="authbar">
              <div>
                <strong>🎉 Einladung für {activeOrg.name} erhalten</strong>
                <p>
                  Deine verifizierte E-Mail <code>{pendingSelfInvite.email}</code> wurde als{' '}
                  <strong>{ROLE_LABELS[pendingSelfInvite.role]}</strong> eingeladen.
                </p>
              </div>
              <button
                className="btn"
                type="button"
                onClick={() => void handleClaimInvite(pendingSelfInvite)}
              >
                ✓ Einladung annehmen
              </button>
            </div>
          )}

          <div className="intro">
            <div>
              <div className="eyebrow">✦ &nbsp; LESS ADMIN. MORE DANCE. · HEAVEN ORGANISMUS</div>
              <h1>{currentMeta.title}</h1>
              <p>{currentMeta.sub}</p>
            </div>
            <div className="actions">
              {currentMeta.primaryLabel && currentMeta.primaryAction && (
                <button className="btn" type="button" onClick={currentMeta.primaryAction}>
                  {currentMeta.primaryLabel}
                </button>
              )}
              {user && (
                <button
                  className="btn secondary"
                  type="button"
                  onClick={() => setModal({ type: 'org' })}
                >
                  ＋ Neue Organisation
                </button>
              )}
            </div>
          </div>

          {activePage === 'overview' && (
            <OverviewView
              org={activeOrg}
              events={events}
              tasks={tasks}
              bridge={bridge}
              userRole={userRole}
              onToggleTask={(task) => {
                if (!user) return;
                void toggleTaskDone(activeOrg.id, user, task).catch((err) =>
                  showToast(formatFirestoreError(err, 'update', `organizations/${activeOrg.id}/tasks/${task.id}`)),
                );
              }}
              onNavigate={setActivePage}
            />
          )}

          {activePage === 'events' && (
            <EventsView
              org={activeOrg}
              events={events}
              userRole={userRole}
              onEditEvent={(ev) => setModal({ type: 'event', edit: ev })}
              onTogglePublish={(ev) => {
                if (!user) return;
                void toggleEventPublish(activeOrg.id, user, ev)
                  .then(() =>
                    showToast(
                      ev.published
                        ? 'Event auf Entwurf gesetzt (nicht mehr im öffentlichen Feed).'
                        : '✓ Event sofort live in /events.json veröffentlicht!',
                    ),
                  )
                  .catch((err) =>
                    showToast(formatFirestoreError(err, 'update', `organizations/${activeOrg.id}/events/${ev.id}`)),
                  );
              }}
            />
          )}

          {activePage === 'tickets' && (
            <TicketsView
              org={activeOrg}
              bridge={bridge}
              userRole={userRole}
              onRefreshBridge={() => void syncBridge(true)}
              onCheckIn={async (ticketCode) => {
                if (!user) throw new Error('Bitte zuerst anmelden.');
                const res = await postScopedBridgeAction(user, activeOrg.id, {
                  action: 'checkin_ticket',
                  ticketCode,
                });
                await syncBridge(false);
                const msg = String(res.message || `✓ Ticket ${ticketCode} erfolgreich eingecheckt!`);
                showToast(msg);
                return msg;
              }}
              onConfirmPayment={async (bookingId) => {
                if (!user) return;
                try {
                  await postScopedBridgeAction(user, activeOrg.id, {
                    action: 'confirm_payment',
                    bookingId,
                  });
                  showToast('✓ Zahlung bestätigt!');
                  await syncBridge(false);
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Bestätigung fehlgeschlagen');
                }
              }}
              onOpenNewBooking={() => setModal({ type: 'ticket' })}
            />
          )}

          {activePage === 'neco' && (
            <NecoPayoutView
              org={activeOrg}
              bridge={bridge}
              payoutSettings={payoutSettings}
              userRole={userRole}
              onSavePayoutSettings={async (settings) => {
                if (!user) return;
                try {
                  await savePayoutSettings(activeOrg.id, user, settings);
                  showToast('✓ Auszahlungs-Einstellungen sicher im Org-Tresor gespeichert.');
                } catch (err) {
                  showToast(
                    formatFirestoreError(
                      err,
                      'write',
                      `organizations/${activeOrg.id}/payoutSettings/primary`,
                    ),
                  );
                }
              }}
            />
          )}

          {activePage === 'crew' && (
            <CrewView
              shifts={shifts}
              events={events}
              user={user}
              userRole={userRole}
              onAssignShift={(shift) => setModal({ type: 'assign', shift })}
              onSelfClaimShift={(shift) => {
                if (!user) return;
                const displayName = user.displayName || user.email || 'Crew';
                void assignShift(activeOrg.id, user, shift.id, displayName, user.uid)
                  .then(() => showToast(`✓ Schicht "${shift.role}" übernommen!`))
                  .catch((err) =>
                    showToast(
                      formatFirestoreError(
                        err,
                        'update',
                        `organizations/${activeOrg.id}/shifts/${shift.id}`,
                      ),
                    ),
                  );
              }}
            />
          )}

          {activePage === 'ritual' && (
            <RitualView
              org={activeOrg}
              items={inventory}
              userRole={userRole}
              onAdjustQty={(item, delta) => {
                if (!user) return;
                void adjustInventoryQty(activeOrg.id, user, item, delta).catch((err) =>
                  showToast(
                    formatFirestoreError(
                      err,
                      'update',
                      `organizations/${activeOrg.id}/inventory/${item.id}`,
                    ),
                  ),
                );
              }}
            />
          )}

          {activePage === 'artists' && (
            <ArtistsView artists={artists} events={events} userRole={userRole} />
          )}

          {activePage === 'finance' && (
            <FinanceView
              org={activeOrg}
              bridge={bridge}
              entries={finances}
              events={events}
              userRole={userRole}
              onDeleteEntry={(entry) => {
                if (!user) return;
                void deleteFinanceEntry(activeOrg.id, user, entry)
                  .then(() => showToast('Buchung gelöscht.'))
                  .catch((err) =>
                    showToast(
                      formatFirestoreError(
                        err,
                        'delete',
                        `organizations/${activeOrg.id}/finances/${entry.id}`,
                      ),
                    ),
                  );
              }}
            />
          )}

          {activePage === 'compliance' && (
            <ComplianceView
              org={activeOrg}
              records={compliance}
              events={events}
              bridge={bridge}
              finances={finances}
              userRole={userRole}
              onChangeStatus={(record, status) => {
                if (!user) return;
                void updateComplianceStatus(activeOrg.id, user, record, status)
                  .then(() => showToast(`✓ Status aktualisiert: ${status}`))
                  .catch((err) =>
                    showToast(
                      formatFirestoreError(
                        err,
                        'update',
                        `organizations/${activeOrg.id}/compliance/${record.id}`,
                      ),
                    ),
                  );
              }}
            />
          )}

          {activePage === 'team' && (
            <TeamRolesView
              org={activeOrg}
              user={user}
              userRole={userRole}
              members={members}
              invites={invites}
              auditLogs={auditLogs}
              pendingSelfInvite={pendingSelfInvite}
              onClaimInvite={(inv) => void handleClaimInvite(inv)}
              onChangeRole={(member, role) => {
                if (!user) return;
                void updateMemberRole(activeOrg.id, user, member.uid, role)
                  .then(() => showToast(`✓ Rolle von ${member.displayName} aktualisiert.`))
                  .catch((err) =>
                    showToast(
                      formatFirestoreError(
                        err,
                        'update',
                        `organizations/${activeOrg.id}/members/${member.uid}`,
                      ),
                    ),
                  );
              }}
              onRemoveMember={(member) => {
                if (!user) return;
                void removeMember(activeOrg.id, user, member.uid)
                  .then(() => showToast(`${member.displayName} entfernt.`))
                  .catch((err) =>
                    showToast(
                      formatFirestoreError(
                        err,
                        'delete',
                        `organizations/${activeOrg.id}/members/${member.uid}`,
                      ),
                    ),
                  );
              }}
              onRevokeInvite={(emailLower) => {
                if (!user) return;
                void revokeInvite(activeOrg.id, user, emailLower)
                  .then(() => showToast(`Einladung ${emailLower} widerrufen.`))
                  .catch((err) =>
                    showToast(
                      formatFirestoreError(
                        err,
                        'delete',
                        `organizations/${activeOrg.id}/invites/${emailLower}`,
                      ),
                    ),
                  );
              }}
            />
          )}

          <footer className="footer">
            <span>DANCE OS 2.0 · HEAVEN ORGANISMUS · Open Source (AGPL-3.0-or-later)</span>
            <span>
              <a href={SPIRITHEAVEN_ORIGIN} target="_blank" rel="noopener noreferrer">
                SpiritHeaven
              </a>{' '}
              ·{' '}
              <a href={BRIDGE_ORIGIN} target="_blank" rel="noopener noreferrer">
                NECO.WORLD
              </a>{' '}
              ·{' '}
              <a href="/events.json" target="_blank" rel="noopener noreferrer">
                events.json
              </a>{' '}
              ·{' '}
              <a href="/llms.txt" target="_blank" rel="noopener noreferrer">
                llms.txt
              </a>{' '}
              ·{' '}
              <a href="/.well-known/heaven-organism.json" target="_blank" rel="noopener noreferrer">
                heaven-organism.json
              </a>
            </span>
          </footer>
        </section>
      </main>

      <EntityModal
        modal={modal}
        org={activeOrg}
        events={events}
        userRole={userRole}
        onClose={() => setModal(null)}
        onSubmit={handleModalSubmit}
      />

      {toastMsg && (
        <div className="toast" role="status" aria-live="polite">
          {toastMsg}
        </div>
      )}
    </div>
  );
}

export default App;
