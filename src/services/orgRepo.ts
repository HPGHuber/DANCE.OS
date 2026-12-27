import type { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { PilotSeedBundle } from '../data/seed';
import type {
  ArtistDoc,
  ComplianceDoc,
  EventDoc,
  FinanceEntryDoc,
  InventoryItemDoc,
  KeyHandoverStatus,
  OrgInviteDoc,
  OrgRole,
  PaymentStatus,
  PayoutSettingsDoc,
  RoomBookingDoc,
  RoomBookingStatus,
  RoomDoc,
  ShiftDoc,
  TaskDoc,
  TenantDoc,
} from '../types';

function verifiedActorEmail(user: User): string {
  return user.emailVerified && user.email ? user.email.toLowerCase() : '';
}

export async function upsertUserProfile(user: User, activeOrgId?: string): Promise<void> {
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  const basePayload: Record<string, unknown> = {
    uid: user.uid,
    email: user.email || '',
    displayName: (user.displayName || user.email || 'Veranstalter:in').slice(0, 120),
    photoURL: user.photoURL || '',
    updatedAt: serverTimestamp(),
  };
  if (activeOrgId) {
    basePayload.activeOrgId = activeOrgId.slice(0, 80);
  }
  if (!snap.exists()) {
    await setDoc(ref, {
      ...basePayload,
      createdAt: serverTimestamp(),
    });
  } else {
    await updateDoc(ref, basePayload);
  }
}

export async function logOrgAudit(
  orgId: string,
  user: User,
  action: string,
  entityType: string,
  entityId: string,
  summary: string,
): Promise<void> {
  try {
    await addDoc(collection(db, 'organizations', orgId, 'auditLogs'), {
      orgId,
      actorUid: user.uid,
      actorEmail: verifiedActorEmail(user),
      action: action.slice(0, 80),
      entityType: entityType.slice(0, 60),
      entityId: entityId.slice(0, 100),
      summary: summary.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('[DANCE OS AuditLog]', err);
  }
}

/**
 * Atomically creates an organization and its founding owner membership doc (required by firestore.rules),
 * then seeds verified initial events, shifts, tasks, inventory, artists, and compliance records.
 */
export async function bootstrapPilotOrganization(user: User, bundle: PilotSeedBundle): Promise<void> {
  const org = bundle.organization;
  const orgId = org.id;

  const initBatch = writeBatch(db);
  initBatch.set(doc(db, 'organizations', orgId), {
    id: orgId,
    slug: orgId,
    name: org.name,
    handle: orgId,
    spaceId: org.spaceId,
    venue: org.venue,
    venueNote: org.venueNote || '',
    website: org.website || '',
    telegram: org.telegram || '',
    kakaoNote: org.kakaoNote || '',
    ticketPriceEur: org.ticketPriceEur,
    capacity: org.capacity,
    ownerId: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  initBatch.set(doc(db, 'organizations', orgId, 'members', user.uid), {
    uid: user.uid,
    email: user.email || '',
    displayName: (user.displayName || user.email || 'Owner').slice(0, 120),
    role: 'owner',
    invitedBy: user.uid,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await initBatch.commit();

  // Seed initial verified subcollections in a second batch now that owner membership exists
  const seedBatch = writeBatch(db);

  seedBatch.set(doc(db, 'organizations', orgId, 'payoutSettings', 'primary'), {
    orgId,
    accountHolder: org.name,
    contactEmail: user.email || '',
    payoutMethod: 'sepa_wero_direct',
    necoMode: 'hybrid',
    necoQuotaMax: 30,
    capacityMax: org.capacity,
    ibanHint: '',
    weroAlias: '',
    bridgeVerified: false,
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  });

  for (const ev of bundle.events) {
    seedBatch.set(doc(db, 'organizations', orgId, 'events', ev.id), {
      orgId,
      orgHandle: orgId,
      spaceId: org.spaceId,
      name: ev.name,
      date: ev.date,
      time: ev.time,
      venue: ev.venue,
      region: ev.region,
      category: ev.category,
      priceEur: ev.priceEur,
      priceNeco: ev.priceNeco,
      priceNote: ev.priceNote || '',
      capacity: ev.capacity,
      status: ev.status,
      published: ev.published,
      url: ev.url || '',
      createdBy: user.uid,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const s of bundle.shifts) {
    seedBatch.set(doc(db, 'organizations', orgId, 'shifts', s.id), {
      orgId,
      eventId: s.eventId,
      role: s.role,
      person: s.person,
      assignedUid: s.assignedUid || '',
      time: s.time,
      status: s.status,
      updatedAt: serverTimestamp(),
    });
  }

  for (const t of bundle.tasks) {
    seedBatch.set(doc(db, 'organizations', orgId, 'tasks', t.id), {
      orgId,
      eventId: t.eventId,
      name: t.name,
      group: t.group,
      done: t.done,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  }

  for (const item of bundle.inventory) {
    seedBatch.set(doc(db, 'organizations', orgId, 'inventory', item.id), {
      orgId,
      name: item.name,
      category: item.category,
      qty: item.qty,
      unit: item.unit,
      min: item.min,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  }

  for (const artist of bundle.artists) {
    seedBatch.set(doc(db, 'organizations', orgId, 'artists', artist.id), {
      orgId,
      name: artist.name,
      role: artist.role,
      eventId: artist.eventId,
      feeEur: artist.feeEur,
      feeNeco: artist.feeNeco,
      status: artist.status,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  }

  for (const comp of bundle.compliance) {
    seedBatch.set(doc(db, 'organizations', orgId, 'compliance', comp.id), {
      orgId,
      category: comp.category,
      title: comp.title,
      status: comp.status,
      dueDate: comp.dueDate || '',
      reference: comp.reference || '',
      notes: comp.notes || '',
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  }

  for (const room of bundle.rooms || []) {
    seedBatch.set(doc(db, 'organizations', orgId, 'rooms', room.id), {
      orgId,
      name: room.name,
      areaSqm: room.areaSqm,
      capacity: room.capacity,
      amenities: room.amenities || '',
      hourlyRateEur: room.hourlyRateEur,
      eveningRateEur: room.eveningRateEur,
      weekendRateEur: room.weekendRateEur,
      status: room.status,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  }

  for (const tenant of bundle.tenants || []) {
    seedBatch.set(doc(db, 'organizations', orgId, 'tenants', tenant.id), {
      orgId,
      name: tenant.name,
      contactName: tenant.contactName,
      contactEmail: tenant.contactEmail || '',
      phone: tenant.phone || '',
      linkedOrgHandle: tenant.linkedOrgHandle || '',
      billingModel: tenant.billingModel,
      defaultRateEur: tenant.defaultRateEur,
      keyAccess: tenant.keyAccess,
      status: tenant.status,
      notes: tenant.notes || '',
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  }

  for (const rb of bundle.roomBookings || []) {
    seedBatch.set(doc(db, 'organizations', orgId, 'roomBookings', rb.id), {
      orgId,
      roomId: rb.roomId,
      roomName: rb.roomName,
      tenantId: rb.tenantId || '',
      tenantName: rb.tenantName,
      eventTitle: rb.eventTitle,
      date: rb.date,
      startTime: rb.startTime,
      endTime: rb.endTime,
      setupNotes: rb.setupNotes || '',
      rentEur: rb.rentEur,
      rentNeco: rb.rentNeco,
      depositEur: rb.depositEur,
      status: rb.status,
      paymentStatus: rb.paymentStatus,
      keyHandover: rb.keyHandover,
      cleaningDone: rb.cleaningDone,
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
  }

  await seedBatch.commit();
  await logOrgAudit(orgId, user, 'org.bootstrap', 'organization', orgId, `Organisation "${org.name}" in Firestore initialisiert`);
}

export async function createNewOrganization(
  user: User,
  input: {
    handle: string;
    name: string;
    venue: string;
    website?: string;
    ticketPriceEur: number;
    capacity: number;
  },
): Promise<string> {
  const orgId = input.handle
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 58);

  if (!/^[a-z0-9][a-z0-9-]{1,59}$/.test(orgId)) {
    throw new Error('Handle muss 2–60 Zeichen lang sein (nur Kleinbuchstaben, Zahlen und Bindestrich).');
  }

  const existing = await getDoc(doc(db, 'organizations', orgId));
  if (existing.exists()) {
    throw new Error(`Organisation "@${orgId}" existiert bereits.`);
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'organizations', orgId), {
    id: orgId,
    slug: orgId,
    name: input.name.trim().slice(0, 120),
    handle: orgId,
    spaceId: orgId,
    venue: input.venue.trim().slice(0, 200),
    venueNote: '',
    website: (input.website || '').trim().slice(0, 300),
    telegram: '',
    kakaoNote: '',
    ticketPriceEur: Math.max(0, Math.min(10000, Number(input.ticketPriceEur || 20))),
    capacity: Math.max(1, Math.min(50000, Number(input.capacity || 100))),
    ownerId: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'organizations', orgId, 'members', user.uid), {
    uid: user.uid,
    email: user.email || '',
    displayName: (user.displayName || user.email || 'Owner').slice(0, 120),
    role: 'owner',
    invitedBy: user.uid,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await batch.commit();
  await logOrgAudit(orgId, user, 'org.create', 'organization', orgId, `Neue Organisation "${input.name}" angelegt`);
  return orgId;
}

export async function claimPendingInvite(user: User, orgId: string, invite: OrgInviteDoc): Promise<void> {
  if (!user.emailVerified || !user.email) {
    throw new Error('Für die Annahme einer Einladung ist eine verifizierte Google-E-Mail-Adresse erforderlich.');
  }
  const emailLower = user.email.toLowerCase();
  const batch = writeBatch(db);
  batch.set(doc(db, 'organizations', orgId, 'members', user.uid), {
    uid: user.uid,
    email: emailLower,
    displayName: (user.displayName || emailLower).slice(0, 120),
    role: invite.role,
    invitedBy: invite.invitedBy,
    joinedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.delete(doc(db, 'organizations', orgId, 'invites', emailLower));
  await batch.commit();
  await logOrgAudit(orgId, user, 'member.join', 'member', user.uid, `Einladung als ${invite.role} angenommen`);
}

export async function saveEvent(
  orgId: string,
  orgHandle: string,
  spaceId: string,
  user: User,
  payload: Omit<EventDoc, 'id' | 'orgId' | 'orgHandle' | 'spaceId' | 'createdBy' | 'updatedBy' | 'createdAt' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || `ev-${Date.now().toString(36)}`;
  const ref = doc(db, 'organizations', orgId, 'events', id);
  if (existingId) {
    await updateDoc(ref, {
      name: payload.name.trim().slice(0, 180),
      date: payload.date,
      time: payload.time.trim().slice(0, 80),
      venue: payload.venue.trim().slice(0, 200),
      region: (payload.region || 'München').trim().slice(0, 80),
      category: (payload.category || 'Ecstatic Dance').trim().slice(0, 60),
      priceEur: Math.max(0, Number(payload.priceEur || 0)),
      priceNeco: Math.max(0, Number(payload.priceNeco || 0)),
      priceNote: (payload.priceNote || '').trim().slice(0, 160),
      capacity: Math.max(1, Number(payload.capacity || 100)),
      status: payload.status,
      published: Boolean(payload.published),
      url: (payload.url || '').trim().slice(0, 300),
      updatedBy: user.uid,
      updatedAt: serverTimestamp(),
    });
    await logOrgAudit(orgId, user, 'event.update', 'event', id, `Event "${payload.name}" aktualisiert (published=${payload.published})`);
  } else {
    await setDoc(ref, {
      orgId,
      orgHandle,
      spaceId,
      name: payload.name.trim().slice(0, 180),
      date: payload.date,
      time: payload.time.trim().slice(0, 80),
      venue: payload.venue.trim().slice(0, 200),
      region: (payload.region || 'München').trim().slice(0, 80),
      category: (payload.category || 'Ecstatic Dance').trim().slice(0, 60),
      priceEur: Math.max(0, Number(payload.priceEur || 0)),
      priceNeco: Math.max(0, Number(payload.priceNeco || 0)),
      priceNote: (payload.priceNote || '').trim().slice(0, 160),
      capacity: Math.max(1, Number(payload.capacity || 100)),
      status: payload.published ? 'Live auf SpiritHeaven' : 'Entwurf',
      published: Boolean(payload.published),
      url: (payload.url || '').trim().slice(0, 300),
      createdBy: user.uid,
      updatedBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logOrgAudit(orgId, user, 'event.create', 'event', id, `Neues Event "${payload.name}" (${payload.date}) angelegt`);
  }
  return id;
}

export async function toggleEventPublish(orgId: string, user: User, event: EventDoc): Promise<void> {
  const nextPublished = !event.published;
  await updateDoc(doc(db, 'organizations', orgId, 'events', event.id), {
    published: nextPublished,
    status: nextPublished ? 'Live auf SpiritHeaven' : 'Entwurf',
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  });
  await logOrgAudit(
    orgId,
    user,
    nextPublished ? 'event.publish' : 'event.unpublish',
    'event',
    event.id,
    `Event "${event.name}" ${nextPublished ? 'auf SpiritHeaven veröffentlicht' : 'auf Entwurf gesetzt'}`,
  );
}

export async function createShift(
  orgId: string,
  user: User,
  payload: Omit<ShiftDoc, 'id' | 'orgId' | 'updatedAt'>,
): Promise<void> {
  const id = `sh-${Date.now().toString(36)}`;
  await setDoc(doc(db, 'organizations', orgId, 'shifts', id), {
    orgId,
    eventId: payload.eventId || '',
    role: payload.role.trim().slice(0, 120),
    person: (payload.person || '').trim().slice(0, 120),
    assignedUid: payload.assignedUid || '',
    time: payload.time.trim().slice(0, 60),
    status: payload.person ? 'Bestätigt' : 'Offen',
    updatedAt: serverTimestamp(),
  });
  await logOrgAudit(orgId, user, 'shift.create', 'shift', id, `Schicht "${payload.role}" angelegt`);
}

export async function assignShift(
  orgId: string,
  user: User,
  shiftId: string,
  person: string,
  assignedUid = '',
): Promise<void> {
  const trimmed = person.trim().slice(0, 120);
  await updateDoc(doc(db, 'organizations', orgId, 'shifts', shiftId), {
    person: trimmed,
    assignedUid,
    status: trimmed ? 'Bestätigt' : 'Offen',
    updatedAt: serverTimestamp(),
  });
  await logOrgAudit(orgId, user, 'shift.assign', 'shift', shiftId, `Schicht zugewiesen an ${trimmed || 'Offen'}`);
}

export async function toggleTaskDone(orgId: string, user: User, task: TaskDoc): Promise<void> {
  await updateDoc(doc(db, 'organizations', orgId, 'tasks', task.id), {
    done: !task.done,
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  });
}

export async function createTask(
  orgId: string,
  user: User,
  payload: { eventId: string; name: string; group: string },
): Promise<void> {
  const id = `tsk-${Date.now().toString(36)}`;
  await setDoc(doc(db, 'organizations', orgId, 'tasks', id), {
    orgId,
    eventId: payload.eventId || '',
    name: payload.name.trim().slice(0, 240),
    group: (payload.group || 'Operations').trim().slice(0, 60),
    done: false,
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  });
  await logOrgAudit(orgId, user, 'task.create', 'task', id, `Aufgabe "${payload.name}" erstellt`);
}

export async function createInventoryItem(
  orgId: string,
  user: User,
  payload: Omit<InventoryItemDoc, 'id' | 'orgId' | 'updatedBy' | 'updatedAt'>,
): Promise<void> {
  const id = `inv-${Date.now().toString(36)}`;
  await setDoc(doc(db, 'organizations', orgId, 'inventory', id), {
    orgId,
    name: payload.name.trim().slice(0, 140),
    category: payload.category.trim().slice(0, 60),
    qty: Math.max(0, Number(payload.qty || 0)),
    unit: payload.unit.trim().slice(0, 30),
    min: Math.max(0, Number(payload.min || 0)),
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  });
  await logOrgAudit(orgId, user, 'inventory.create', 'inventory', id, `Material "${payload.name}" angelegt`);
}

export async function adjustInventoryQty(
  orgId: string,
  user: User,
  item: InventoryItemDoc,
  delta: number,
): Promise<void> {
  const nextQty = Math.max(0, Math.min(100000, Number(item.qty || 0) + delta));
  await updateDoc(doc(db, 'organizations', orgId, 'inventory', item.id), {
    qty: nextQty,
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  });
}

export async function createArtist(
  orgId: string,
  user: User,
  payload: Omit<ArtistDoc, 'id' | 'orgId' | 'updatedBy' | 'updatedAt'>,
): Promise<void> {
  const id = `art-${Date.now().toString(36)}`;
  await setDoc(doc(db, 'organizations', orgId, 'artists', id), {
    orgId,
    name: payload.name.trim().slice(0, 140),
    role: payload.role.trim().slice(0, 100),
    eventId: payload.eventId || '',
    feeEur: Math.max(0, Number(payload.feeEur || 0)),
    feeNeco: Math.max(0, Number(payload.feeNeco || 0)),
    status: payload.status || 'Angefragt',
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  });
  await logOrgAudit(orgId, user, 'artist.create', 'artist', id, `Artist "${payload.name}" hinzugefügt`);
}

export async function createFinanceEntry(
  orgId: string,
  user: User,
  payload: Omit<FinanceEntryDoc, 'id' | 'orgId' | 'createdBy' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const id = `fin-${Date.now().toString(36)}`;
  await setDoc(doc(db, 'organizations', orgId, 'finances', id), {
    orgId,
    eventId: payload.eventId || '',
    date: payload.date,
    kind: payload.kind,
    currency: payload.currency,
    amount: Math.max(0, Number(payload.amount || 0)),
    category: payload.category.trim().slice(0, 80),
    label: payload.label.trim().slice(0, 200),
    receiptRef: (payload.receiptRef || '').trim().slice(0, 120),
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await logOrgAudit(
    orgId,
    user,
    'finance.create',
    'finance',
    id,
    `${payload.kind === 'income' ? 'Einnahme' : 'Ausgabe'}: ${payload.amount} ${payload.currency} (${payload.label})`,
  );
}

export async function deleteFinanceEntry(orgId: string, user: User, entry: FinanceEntryDoc): Promise<void> {
  await deleteDoc(doc(db, 'organizations', orgId, 'finances', entry.id));
  await logOrgAudit(orgId, user, 'finance.delete', 'finance', entry.id, `Buchung "${entry.label}" gelöscht`);
}

export async function savePayoutSettings(
  orgId: string,
  user: User,
  payload: Omit<PayoutSettingsDoc, 'orgId' | 'updatedBy' | 'updatedAt'>,
): Promise<void> {
  await setDoc(doc(db, 'organizations', orgId, 'payoutSettings', 'primary'), {
    orgId,
    accountHolder: payload.accountHolder.trim().slice(0, 120),
    contactEmail: (payload.contactEmail || '').trim().slice(0, 200),
    payoutMethod: payload.payoutMethod,
    necoMode: payload.necoMode,
    necoQuotaMax: Math.max(0, Math.min(50000, Number(payload.necoQuotaMax || 0))),
    capacityMax: Math.max(1, Math.min(50000, Number(payload.capacityMax || 100))),
    ibanHint: (payload.ibanHint || '').trim().slice(0, 40),
    weroAlias: (payload.weroAlias || '').trim().slice(0, 120),
    bridgeVerified: Boolean(payload.bridgeVerified),
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  });
  await logOrgAudit(orgId, user, 'payout.update', 'payoutSettings', 'primary', 'Auszahlungs-Einstellungen im Tresor gespeichert');
}

export async function createComplianceRecord(
  orgId: string,
  user: User,
  payload: Omit<ComplianceDoc, 'id' | 'orgId' | 'updatedBy' | 'updatedAt'>,
): Promise<void> {
  const id = `cmp-${Date.now().toString(36)}`;
  await setDoc(doc(db, 'organizations', orgId, 'compliance', id), {
    orgId,
    category: payload.category,
    title: payload.title.trim().slice(0, 180),
    status: payload.status,
    dueDate: payload.dueDate || '',
    reference: (payload.reference || '').trim().slice(0, 160),
    notes: (payload.notes || '').trim().slice(0, 600),
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  });
  await logOrgAudit(orgId, user, 'compliance.create', 'compliance', id, `Nachweis "${payload.title}" erstellt`);
}

export async function updateComplianceStatus(
  orgId: string,
  user: User,
  item: ComplianceDoc,
  status: ComplianceDoc['status'],
): Promise<void> {
  await updateDoc(doc(db, 'organizations', orgId, 'compliance', item.id), {
    status,
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  });
  await logOrgAudit(orgId, user, 'compliance.status', 'compliance', item.id, `"${item.title}" → ${status}`);
}

export async function inviteOrgMember(
  orgId: string,
  user: User,
  email: string,
  role: Exclude<OrgRole, 'owner'>,
): Promise<void> {
  const emailLower = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLower)) {
    throw new Error('Bitte gib eine gültige E-Mail-Adresse ein.');
  }
  await setDoc(doc(db, 'organizations', orgId, 'invites', emailLower), {
    email: emailLower,
    role,
    invitedBy: user.uid,
    createdAt: serverTimestamp(),
  });
  await logOrgAudit(orgId, user, 'member.invite', 'invite', emailLower, `Einladung an ${emailLower} (${role})`);
}

export async function updateMemberRole(
  orgId: string,
  user: User,
  memberUid: string,
  nextRole: Exclude<OrgRole, 'owner'>,
): Promise<void> {
  await updateDoc(doc(db, 'organizations', orgId, 'members', memberUid), {
    role: nextRole,
    updatedAt: serverTimestamp(),
  });
  await logOrgAudit(orgId, user, 'member.role', 'member', memberUid, `Rolle geändert auf ${nextRole}`);
}

export async function removeMember(orgId: string, user: User, memberUid: string): Promise<void> {
  await deleteDoc(doc(db, 'organizations', orgId, 'members', memberUid));
  await logOrgAudit(orgId, user, 'member.remove', 'member', memberUid, `Mitglied ${memberUid} entfernt`);
}

export async function revokeInvite(orgId: string, user: User, emailLower: string): Promise<void> {
  await deleteDoc(doc(db, 'organizations', orgId, 'invites', emailLower));
  await logOrgAudit(orgId, user, 'invite.revoke', 'invite', emailLower, `Einladung ${emailLower} widerrufen`);
}

export async function saveRoom(
  orgId: string,
  user: User,
  payload: Omit<RoomDoc, 'id' | 'orgId' | 'updatedBy' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || `rm-${Date.now().toString(36)}`;
  const ref = doc(db, 'organizations', orgId, 'rooms', id);
  const body = {
    orgId,
    name: payload.name.trim().slice(0, 120),
    areaSqm: Math.max(0, Math.min(50000, Number(payload.areaSqm || 0))),
    capacity: Math.max(1, Math.min(50000, Number(payload.capacity || 50))),
    amenities: (payload.amenities || '').trim().slice(0, 400),
    hourlyRateEur: Math.max(0, Math.min(10000, Number(payload.hourlyRateEur || 0))),
    eveningRateEur: Math.max(0, Math.min(50000, Number(payload.eveningRateEur || 0))),
    weekendRateEur: Math.max(0, Math.min(50000, Number(payload.weekendRateEur || 0))),
    status: payload.status,
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  };
  if (existingId) {
    await updateDoc(ref, body);
  } else {
    await setDoc(ref, body);
  }
  await logOrgAudit(orgId, user, existingId ? 'room.update' : 'room.create', 'room', id, `Raum "${payload.name}" gespeichert`);
  return id;
}

export async function saveTenant(
  orgId: string,
  user: User,
  payload: Omit<TenantDoc, 'id' | 'orgId' | 'updatedBy' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || `ten-${Date.now().toString(36)}`;
  const ref = doc(db, 'organizations', orgId, 'tenants', id);
  const body = {
    orgId,
    name: payload.name.trim().slice(0, 140),
    contactName: (payload.contactName || '').trim().slice(0, 120),
    contactEmail: (payload.contactEmail || '').trim().slice(0, 200),
    phone: (payload.phone || '').trim().slice(0, 60),
    linkedOrgHandle: (payload.linkedOrgHandle || '').trim().toLowerCase().slice(0, 80),
    billingModel: payload.billingModel,
    defaultRateEur: Math.max(0, Math.min(50000, Number(payload.defaultRateEur || 0))),
    keyAccess: payload.keyAccess,
    status: payload.status,
    notes: (payload.notes || '').trim().slice(0, 600),
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  };
  if (existingId) {
    await updateDoc(ref, body);
  } else {
    await setDoc(ref, body);
  }
  await logOrgAudit(orgId, user, existingId ? 'tenant.update' : 'tenant.create', 'tenant', id, `Mieter "${payload.name}" gespeichert`);
  return id;
}

export async function saveRoomBooking(
  orgId: string,
  user: User,
  payload: Omit<RoomBookingDoc, 'id' | 'orgId' | 'updatedBy' | 'updatedAt'>,
  existingId?: string,
): Promise<string> {
  const id = existingId || `rb-${Date.now().toString(36)}`;
  const ref = doc(db, 'organizations', orgId, 'roomBookings', id);
  const body = {
    orgId,
    roomId: payload.roomId.trim().slice(0, 100),
    roomName: payload.roomName.trim().slice(0, 120),
    tenantId: (payload.tenantId || '').trim().slice(0, 100),
    tenantName: payload.tenantName.trim().slice(0, 140),
    eventTitle: payload.eventTitle.trim().slice(0, 180),
    date: payload.date,
    startTime: payload.startTime,
    endTime: payload.endTime,
    setupNotes: (payload.setupNotes || '').trim().slice(0, 400),
    rentEur: Math.max(0, Math.min(100000, Number(payload.rentEur || 0))),
    rentNeco: Math.max(0, Math.min(100000, Number(payload.rentNeco || 0))),
    depositEur: Math.max(0, Math.min(50000, Number(payload.depositEur || 0))),
    status: payload.status,
    paymentStatus: payload.paymentStatus,
    keyHandover: payload.keyHandover,
    cleaningDone: Boolean(payload.cleaningDone),
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  };
  if (existingId) {
    await updateDoc(ref, body);
  } else {
    await setDoc(ref, body);
  }
  await logOrgAudit(
    orgId,
    user,
    existingId ? 'roomBooking.update' : 'roomBooking.create',
    'roomBooking',
    id,
    `Belegung "${payload.eventTitle}" (${payload.date} ${payload.startTime}–${payload.endTime})`,
  );
  return id;
}

export async function updateBookingStatus(
  orgId: string,
  user: User,
  booking: RoomBookingDoc,
  status: RoomBookingStatus,
  paymentStatus: PaymentStatus,
): Promise<void> {
  await updateDoc(doc(db, 'organizations', orgId, 'roomBookings', booking.id), {
    status,
    paymentStatus,
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  });
  await logOrgAudit(
    orgId,
    user,
    'roomBooking.status',
    'roomBooking',
    booking.id,
    `"${booking.eventTitle}" → ${status} / Zahlung: ${paymentStatus}`,
  );
}

export async function updateBookingHandover(
  orgId: string,
  user: User,
  booking: RoomBookingDoc,
  keyHandover: KeyHandoverStatus,
  cleaningDone: boolean,
): Promise<void> {
  await updateDoc(doc(db, 'organizations', orgId, 'roomBookings', booking.id), {
    keyHandover,
    cleaningDone,
    updatedBy: user.uid,
    updatedAt: serverTimestamp(),
  });
  await logOrgAudit(
    orgId,
    user,
    'roomBooking.handover',
    'roomBooking',
    booking.id,
    `Übergabe "${booking.eventTitle}": Schlüssel=${keyHandover}, Besenrein=${cleaningDone ? 'Ja' : 'Nein'}`,
  );
}

export async function deleteRoomBooking(orgId: string, user: User, booking: RoomBookingDoc): Promise<void> {
  await deleteDoc(doc(db, 'organizations', orgId, 'roomBookings', booking.id));
  await logOrgAudit(orgId, user, 'roomBooking.delete', 'roomBooking', booking.id, `Belegung "${booking.eventTitle}" gelöscht`);
}

