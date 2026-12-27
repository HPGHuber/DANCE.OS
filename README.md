# DANCE OS 2.0

**Less Admin. More Dance.**

Open-source, multi-tenant operating system for ecstatic dance and conscious event communities — connected to **SpiritHeaven** and **NECO.WORLD** in the **HEAVEN Organismus**.

## Founding Decisions
- **Brand:** DANCE OS
- **Access:** Public Published Event Feed + Authenticated Multi-Tenant Organizer Workspaces
- **License:** `AGPL-3.0-or-later` (see [`LICENSE`](LICENSE))
- **Pilot Organizations:** Ecstatic Dance Munich (`@ecstatic-dance-munich`) & H•OM•E München (`@home-muenchen`)
- **Product Identity:** `dance.os`

## What's New in DANCE OS 2.0
1. **Authentication, Roles & Multi-Tenant Database (P0):** Firebase Auth (Google Sign-In) + dedicated Firestore database (`dance-os`, region `eur3`) with audited server-side organization isolation (`firestore.rules`), roles (`owner`, `admin`, `event_manager`, `crew_lead`, `volunteer`), member invitations, and append-only audit logs.
2. **Secured NECO Bridge Proxy (P0):** Server-side `/api/bridge` proxy verifies Firebase ID Tokens and Firestore organization membership before returning scoped organizer bookings/waitlist, stripping all foreign organizations and protecting raw IBAN/BIC/Stripe fields.
3. **Live Event Publishing & Dynamic Badges (P1):** Publishing an event in DANCE OS persists to Firestore and immediately feeds `https://dance-os-delta.vercel.app/events.json` (`/api/events`) with dynamically calculated `Europe/Berlin` dates (`HEUTE`, `MORGEN`, `SILVESTER`) and automatic SpiritHeaven sync.
4. **Unified Finance & Strict EUR/NECO Separation (P1):** Combines Bridge ticket revenues and manual organization income/expenses into one DATEV/Excel CSV export with strictly separate `EUR` and `NECO` accounting balances.
5. **Documentation, Compliance & Transparency (Phase 4 & 5):** Dedicated checklists for music setlist documentation, liability insurance, venue safety, and transparent EUR/NECO annual reports.
6. **Modular React + TypeScript Architecture (P2):** Refactored from the single-file prototype into typed React 19 + TypeScript + Vite components while preserving the dark organic DANCE OS design.

## Development
```bash
npm install
npm run dev
npm run build
```

## License
Distributed under the **GNU Affero General Public License v3.0 or later (`AGPL-3.0-or-later`)**. See [`LICENSE`](LICENSE).
