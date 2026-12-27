export type OrgRole = 'owner' | 'admin' | 'event_manager' | 'crew_lead' | 'volunteer';

export type NavPage =
  | 'overview'
  | 'events'
  | 'tickets'
  | 'neco'
  | 'crew'
  | 'ritual'
  | 'artists'
  | 'finance'
  | 'compliance'
  | 'team';

export interface OrganizationDoc {
  id: string;
  slug: string;
  name: string;
  handle: string;
  spaceId: string;
  venue: string;
  venueNote?: string;
  website?: string;
  telegram?: string;
  kakaoNote?: string;
  ticketPriceEur: number;
  capacity: number;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrgMemberDoc {
  uid: string;
  email: string;
  displayName: string;
  role: OrgRole;
  invitedBy: string;
  joinedAt?: unknown;
  updatedAt?: unknown;
}

export interface OrgInviteDoc {
  email: string;
  role: Exclude<OrgRole, 'owner'>;
  invitedBy: string;
  createdAt?: unknown;
}

export interface PayoutSettingsDoc {
  orgId: string;
  accountHolder: string;
  contactEmail?: string;
  payoutMethod: 'sepa_wero_direct' | 'stripe_connect' | 'sumup_door';
  necoMode: 'hybrid' | 'neco_community' | 'eur_only';
  necoQuotaMax: number;
  capacityMax: number;
  ibanHint?: string;
  weroAlias?: string;
  bridgeVerified: boolean;
  updatedBy: string;
  updatedAt?: unknown;
}

export type EventStatus = 'Entwurf' | 'Live auf SpiritHeaven' | 'Ausverkauft' | 'Abgesagt';

export interface EventDoc {
  id: string;
  orgId: string;
  orgHandle: string;
  spaceId: string;
  name: string;
  date: string; // YYYY-MM-DD
  time: string;
  venue: string;
  region: string;
  category: string;
  priceEur: number;
  priceNeco: number;
  priceNote?: string;
  capacity: number;
  status: EventStatus;
  published: boolean;
  url?: string;
  createdBy?: string;
  updatedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ShiftStatus = 'Offen' | 'Bestätigt' | 'Erledigt';

export interface ShiftDoc {
  id: string;
  orgId: string;
  eventId: string;
  role: string;
  person: string;
  assignedUid?: string;
  time: string;
  status: ShiftStatus;
  updatedAt?: unknown;
}

export interface TaskDoc {
  id: string;
  orgId: string;
  eventId: string;
  name: string;
  group: string;
  done: boolean;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface InventoryItemDoc {
  id: string;
  orgId: string;
  name: string;
  category: string;
  qty: number;
  unit: string;
  min: number;
  updatedBy?: string;
  updatedAt?: unknown;
}

export type ArtistStatus = 'Angefragt' | 'Bestätigt' | 'Abgerechnet';

export interface ArtistDoc {
  id: string;
  orgId: string;
  name: string;
  role: string;
  eventId: string;
  feeEur: number;
  feeNeco: number;
  status: ArtistStatus;
  updatedBy?: string;
  updatedAt?: unknown;
}

export type FinanceKind = 'income' | 'expense';
export type FinanceCurrency = 'EUR' | 'NECO';

export interface FinanceEntryDoc {
  id: string;
  orgId: string;
  eventId?: string;
  date: string; // YYYY-MM-DD
  kind: FinanceKind;
  currency: FinanceCurrency;
  amount: number;
  category: string;
  label: string;
  receiptRef?: string;
  createdBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type ComplianceCategory =
  | 'music_docs'
  | 'insurance'
  | 'tax_receipts'
  | 'venue_safety'
  | 'transparency';

export type ComplianceStatus = 'Offen' | 'In Prüfung' | 'Dokumentiert' | 'Erledigt';

export interface ComplianceDoc {
  id: string;
  orgId: string;
  category: ComplianceCategory;
  title: string;
  status: ComplianceStatus;
  dueDate?: string;
  reference?: string;
  notes?: string;
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface AuditLogDoc {
  id: string;
  orgId: string;
  actorUid: string;
  actorEmail?: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt?: unknown;
}

export interface BridgeOrganizer {
  handle: string;
  displayName?: string;
  accountHolder?: string;
  contactEmail?: string;
  ibanIsSample?: boolean;
  ibanMasked?: string;
  bic?: string;
  weroAlias?: string;
  stripeAccountId?: string;
  payoutMethod?: string;
  necoMode?: string;
  capacityMax?: number;
  necoQuotaMax?: number;
}

export interface BridgeBooking {
  bookingId: string;
  ticketCode: string;
  organizerHandle: string;
  eventTitle: string;
  eventDate?: string;
  guestName: string;
  guestEmail?: string;
  guestHandle?: string;
  totalEur?: number;
  eurToOrganizer?: number;
  necoAmount?: number;
  paymentMode?: string;
  status: 'paid' | 'pending' | 'cancelled' | string;
  checkedIn?: boolean;
  createdAt?: string;
}

export interface BridgeWaitlistEntry {
  id?: string;
  organizerHandle: string;
  status?: string;
  guestName?: string;
  eventTitle?: string;
}

export interface NecoFlowState {
  ok: boolean;
  balanceCents?: number;
  community?: { humansCount?: number };
  transactions?: Array<{
    fromName?: string;
    from?: string;
    note?: string;
    amountCents?: number;
    createdAt?: string;
  }>;
}

export interface BridgeState {
  loaded: boolean;
  scopedServerSide: boolean;
  error: string;
  lastSync: Date | null;
  organizer: BridgeOrganizer | null;
  bookings: BridgeBooking[];
  waitlist: BridgeWaitlistEntry[];
  necoFlow: NecoFlowState | null;
}

export const ROLE_LABELS: Record<OrgRole, string> = {
  owner: 'Owner (Inhaber:in)',
  admin: 'Admin',
  event_manager: 'Event-Manager:in',
  crew_lead: 'Crew-Leitung',
  volunteer: 'Volunteer / Crew',
};

export function canManageOrg(role: OrgRole | null): boolean {
  return role === 'owner' || role === 'admin';
}

export function canManageEvents(role: OrgRole | null): boolean {
  return role === 'owner' || role === 'admin' || role === 'event_manager';
}

export function canManageCrew(role: OrgRole | null): boolean {
  return role === 'owner' || role === 'admin' || role === 'event_manager' || role === 'crew_lead';
}
