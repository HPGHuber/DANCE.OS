# DANCE OS — Binding Product Specification

**Founding decisions:** Brand DANCE OS; access Community + Organizer; license Open Source; pilot Ecstatic Dance Munich + H•OM•E; product identity dance.os.

## Mission
Less Admin. More Dance. One calm, reliable operating system for the complete lifecycle of ecstatic dance and conscious events.

## Principles
Open source; mobile-first responsive web/PWA; isolated organization workspaces; privacy by design; consent and data minimization; no advertising or sale of community data; accessible volunteer workflows; exportable data; provider-neutral integrations.

## Roles
Platform administrator; organization owner/admin; event manager; crew lead; volunteer; scoped artist/vendor; community member/guest.

## Modules
1. Organization and access management.
2. Event creation, schedules, venues, capacities and publishing.
3. Ticket tiers, orders, payment adapter, QR credentials, check-in, refunds and guest lists.
4. Volunteers, shifts, assignments, task checklists and hours.
5. Cacao/bar: recipes, stock, suppliers, purchasing and vouchers.
6. Ritual/space: incense, room setup, materials, safety and cleaning checklists.
7. Artists/music: profiles, bookings, agreements, fees, set times and music documentation.
8. Venue/equipment: rooms, floor plans, inventory, setup and teardown.
9. Finance: income, expenses, settlements and exports.
10. Community: opt-in profiles, memberships, communication and feedback.
11. Live operations: check-in status, crew contacts, task board and incident escalation.

## Pilot MVP
Two independent organizations (Ecstatic Dance Munich and H•OM•E); organizer dashboard; event CRUD; ticket tiers and orders; payment integration seam; QR check-in; volunteer signup and shift planning; task checklists; cacao/ritual stock checklist; artist bookings and schedule; event finance summary and CSV export; organization roles and audit trail.

## Technical architecture
- Frontend: React + TypeScript + Vite, responsive PWA.
- Hosting: Vercel; Frankfurt region preference where supported.
- Backend: Supabase Postgres, Auth, Storage and Realtime (planned).
- Typed service/API layer; privileged operations server-side only.
- Payments: provider adapter; never store card data.
- QR: signed, non-guessable ticket credentials; server-side validation; duplicate-entry prevention; offline scan queue with sync conflict handling.

## Initial data model
organizations, organization_memberships, venues, events, ticket_types, orders, tickets, volunteer_shifts, volunteer_assignments, tasks, inventory_items, inventory_movements, artist_bookings, expenses, audit_log.

All tenant-owned records must be scoped by organization_id directly or through a parent relation. Enforce PostgreSQL Row Level Security on every tenant-owned table; client-side filtering alone is insufficient.

## Security and privacy
Server-side role checks; RLS; separate consent for email, photos and community visibility; do not collect sensitive health, belief or intimacy data; restrict/minimize incident reports with documented retention; payment data stays with certified provider; backups, export and account deletion.

## Acceptance criteria
Both pilots operate independently with no cross-tenant leakage; organizer creates/publishes events; guest receives verifiable ticket; door team prevents duplicate entry; volunteers manage shifts; crew lead audits tasks; event finances export; core workflows work on phone.

## License
AGPL-3.0-or-later proposed for the application; dependencies retain their own licenses. Confirm final legal notices and contributor policy before public launch.

## Current implementation status
The live deployment is a frontend proof of concept. Metrics shown in the dashboard are illustrative. Authentication, database persistence, real payments and cryptographic QR validation are not yet connected.
