# DANCE OS

**Less Admin. More Dance.**

Open-source operating system for ecstatic dance and conscious event communities.

## Founding decisions
- Brand: DANCE OS
- Access: Community + Organizer
- License: Open Source (AGPL-3.0-or-later proposed)
- Pilot: Ecstatic Dance Munich + H•OM•E
- Product identity: dance.os

## Development
```bash
npm install
npm run dev
npm run build
```

## Architecture
- React/Vite-compatible static frontend foundation
- Vercel hosting and Git-based deployments
- Planned Supabase Postgres/Auth/Storage/Realtime backend
- Organization-scoped multi-tenancy and PostgreSQL Row Level Security

## Current status
The first deployed dashboard is a frontend proof of concept. Dashboard metrics are illustrative. Authentication, persistent storage, payments and cryptographically verified QR check-in are not connected yet.

See [the binding product specification](docs/PRODUCT-SPEC.md).
