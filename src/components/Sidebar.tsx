import type { NavPage, OrganizationDoc, OrgRole } from '../types';
import { ROLE_LABELS } from '../types';
import { BRIDGE_ORIGIN, SPIRITHEAVEN_ORIGIN } from '../services/bridge';

interface SidebarProps {
  organizations: OrganizationDoc[];
  activeOrg: OrganizationDoc;
  activePage: NavPage;
  userRole: OrgRole | null;
  orgExistsInDb: boolean;
  onSelectOrg: (orgId: string) => void;
  onSelectPage: (page: NavPage) => void;
  onCreateOrgClick: () => void;
}

const NAV_ITEMS: Array<{ id: NavPage; icon: string; label: string; group: 'ops' | 'gov' }> = [
  { id: 'overview', icon: '◫', label: 'Overview', group: 'ops' },
  { id: 'venue', icon: '🏛', label: 'Location & Mieter', group: 'ops' },
  { id: 'events', icon: '▦', label: 'Events & Live-Feed', group: 'ops' },
  { id: 'tickets', icon: '▣', label: 'Tickets & Check-in', group: 'ops' },
  { id: 'neco', icon: '💧', label: 'NECO & Auszahlung', group: 'ops' },
  { id: 'crew', icon: '♧', label: 'Crew & Schichten', group: 'ops' },
  { id: 'ritual', icon: '☕', label: 'Cacao & Ritual', group: 'ops' },
  { id: 'artists', icon: '♫', label: 'Artists & DJs', group: 'ops' },
  { id: 'finance', icon: '€', label: 'Finanzen & Export', group: 'gov' },
  { id: 'compliance', icon: '✓', label: 'Nachweise & Bericht', group: 'gov' },
  { id: 'team', icon: '◎', label: 'Team, Rollen & Audit', group: 'gov' },
];

export function Sidebar({
  organizations,
  activeOrg,
  activePage,
  userRole,
  orgExistsInDb,
  onSelectOrg,
  onSelectPage,
  onCreateOrgClick,
}: SidebarProps) {
  return (
    <aside className="side">
      <div className="brand">
        <div className="mark">D</div>
        <div>
          <strong>DANCE OS</strong>
          <small>2.0 · HEAVEN ORGANISMUS</small>
        </div>
      </div>

      <select
        className="orgselect"
        aria-label="Organisation wählen"
        value={activeOrg.id}
        onChange={(e) => {
          if (e.target.value === '__create__') {
            onCreateOrgClick();
          } else {
            onSelectOrg(e.target.value);
          }
        }}
      >
        {organizations.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
        <option value="__create__">＋ Neue Organisation gründen…</option>
      </select>

      <div className="orgrolebar">
        <span>
          {orgExistsInDb ? (userRole ? ROLE_LABELS[userRole] : 'Öffentliche Vorschau') : 'Pilot (noch nicht beansprucht)'}
        </span>
        <span className={`pill ${userRole ? 'done' : 'muted'}`}>{userRole ? '● Aktiv' : 'Lesend'}</span>
      </div>

      <div className="navlabel">OPERATIONS</div>
      <nav className="nav" aria-label="Operations Navigation">
        {NAV_ITEMS.filter((i) => i.group === 'ops').map((item) => (
          <button
            key={item.id}
            type="button"
            className={activePage === item.id ? 'active' : ''}
            onClick={() => onSelectPage(item.id)}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="navlabel">FINANZEN &amp; GOVERNANCE</div>
      <nav className="nav" aria-label="Governance Navigation">
        {NAV_ITEMS.filter((i) => i.group === 'gov').map((item) => (
          <button
            key={item.id}
            type="button"
            className={activePage === item.id ? 'active' : ''}
            onClick={() => onSelectPage(item.id)}
          >
            <span>{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidefoot">
        <strong>DANCE OS · 2.0 Live</strong>
        <br />
        <span style={{ color: '#819083' }}>Multi-Tenant Firestore · AGPL-3.0</span>
        <br />
        <a href={`${SPIRITHEAVEN_ORIGIN}/?event=${encodeURIComponent(activeOrg.spaceId)}`} target="_blank" rel="noopener noreferrer">
          ✦ SpiritHeaven öffnen ↗
        </a>
        <br />
        <a href={`${BRIDGE_ORIGIN}/spiritheaven?org=${encodeURIComponent(activeOrg.handle)}`} target="_blank" rel="noopener noreferrer">
          💧 NECO Bridge öffnen ↗
        </a>
        <br />
        <a href="/events.json" target="_blank" rel="noopener noreferrer">
          ▦ Live /events.json ↗
        </a>
        <br />
        <a href="/.well-known/heaven-organism.json" target="_blank" rel="noopener noreferrer">
          🌱 heaven-organism.json ↗
        </a>
      </div>
    </aside>
  );
}
