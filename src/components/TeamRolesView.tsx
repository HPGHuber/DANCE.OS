import type { User } from 'firebase/auth';
import type {
  AuditLogDoc,
  OrganizationDoc,
  OrgInviteDoc,
  OrgMemberDoc,
  OrgRole,
} from '../types';
import { canManageOrg, ROLE_LABELS } from '../types';

interface TeamRolesViewProps {
  org: OrganizationDoc;
  user: User | null;
  userRole: OrgRole | null;
  members: OrgMemberDoc[];
  invites: OrgInviteDoc[];
  auditLogs: AuditLogDoc[];
  pendingSelfInvite: OrgInviteDoc | null;
  onClaimInvite: (invite: OrgInviteDoc) => void;
  onChangeRole: (member: OrgMemberDoc, role: Exclude<OrgRole, 'owner'>) => void;
  onRemoveMember: (member: OrgMemberDoc) => void;
  onRevokeInvite: (emailLower: string) => void;
}

export function TeamRolesView({
  org,
  user,
  userRole,
  members,
  invites,
  auditLogs,
  pendingSelfInvite,
  onClaimInvite,
  onChangeRole,
  onRemoveMember,
  onRevokeInvite,
}: TeamRolesViewProps) {
  const isOwner = userRole === 'owner';
  const isAdmin = canManageOrg(userRole);

  if (!userRole) {
    return (
      <section className="panel">
        <h2>🔒 Team, Rollen &amp; Audit-Log ({org.name})</h2>
        {pendingSelfInvite ? (
          <div className="notice teal">
            <strong>🎉 Du wurdest eingeladen!</strong> Für deine verifizierte E-Mail{' '}
            <code>{pendingSelfInvite.email}</code> liegt eine Einladung als{' '}
            <strong>{ROLE_LABELS[pendingSelfInvite.role]}</strong> vor.
            <div className="rowactions" style={{ marginTop: 10 }}>
              <button
                className="btn small"
                type="button"
                onClick={() => onClaimInvite(pendingSelfInvite)}
              >
                ✓ Einladung jetzt annehmen
              </button>
            </div>
          </div>
        ) : (
          <div className="notice">
            Team-Listen, Rollen und Audit-Protokolle sind serverseitig geschützt und nur für Mitglieder dieser Organisation sichtbar.
          </div>
        )}
      </section>
    );
  }

  return (
    <>
      <div className="pagegrid">
        <section className="panel">
          <h2>Mitglieder &amp; Rollen ({members.length})</h2>
          <p className="muted">
            Serverseitig durchgesetzt via Firestore Security Rules (5-stufige Rollenhierarchie).
          </p>
          <div className="tablewrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Name / E-Mail</th>
                  <th>Rolle</th>
                  <th>Aktion</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => {
                  const isSelf = m.uid === user?.uid;
                  const canEditTarget =
                    !isSelf &&
                    m.role !== 'owner' &&
                    (isOwner || (isAdmin && m.role !== 'admin'));

                  return (
                    <tr key={m.uid}>
                      <td>
                        <b>{m.displayName}</b> {isSelf && <span className="pill">Du</span>}
                        <br />
                        <small style={{ color: '#8a988b' }}>{m.email}</small>
                      </td>
                      <td>
                        {canEditTarget ? (
                          <select
                            aria-label={`Rolle für ${m.displayName}`}
                            value={m.role}
                            onChange={(e) =>
                              onChangeRole(m, e.target.value as Exclude<OrgRole, 'owner'>)
                            }
                            style={{
                              background: '#101711',
                              color: '#edf2eb',
                              border: '1px solid #3b493d',
                              borderRadius: 6,
                              padding: '5px 8px',
                              fontSize: 11,
                            }}
                          >
                            {isOwner && <option value="admin">Admin</option>}
                            <option value="event_manager">Event-Manager:in</option>
                            <option value="crew_lead">Crew-Leitung</option>
                            <option value="volunteer">Volunteer / Crew</option>
                          </select>
                        ) : (
                          <span className={`pill ${m.role === 'owner' ? '' : 'done'}`}>
                            {ROLE_LABELS[m.role]}
                          </span>
                        )}
                      </td>
                      <td>
                        {canEditTarget && (
                          <button
                            className="btn danger small"
                            type="button"
                            onClick={() => onRemoveMember(m)}
                          >
                            Entfernen
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <h2>Offene Einladungen ({invites.length})</h2>
          <p className="muted">
            Eingeladene Team-Mitglieder melden sich mit Google an und nehmen die Einladung atomar mit verifizierter E-Mail an (Einmal-Nutzung).
          </p>
          {invites.length ? (
            <div className="tablewrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>E-Mail</th>
                    <th>Rolle</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {invites.map((inv) => {
                    const canRevoke = isOwner || (isAdmin && inv.role !== 'admin');
                    return (
                      <tr key={inv.email}>
                        <td>
                          <code>{inv.email}</code>
                        </td>
                        <td>
                          <span className="pill warn">{ROLE_LABELS[inv.role]}</span>
                        </td>
                        <td>
                          {canRevoke && (
                            <button
                              className="btn danger small"
                              type="button"
                              onClick={() => onRevokeInvite(inv.email)}
                            >
                              Widerrufen
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">
              Keine offenen Einladungen — klicke oben rechts auf „＋ Mitglied einladen“.
            </div>
          )}
        </section>
      </div>

      <section className="panel">
        <h2>Unveränderliches Audit-Log (Append-Only)</h2>
        <p className="muted">
          Nur für <strong>Owner / Admin</strong> einsehbar; Einträge können weder bearbeitet noch gelöscht werden (Server-Zeitstempel).
        </p>
        {isAdmin ? (
          auditLogs.length ? (
            <div className="tablewrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Aktion</th>
                    <th>Zusammenfassung</th>
                    <th>Akteur</th>
                    <th>Objekt</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.slice(0, 30).map((log) => (
                    <tr key={log.id}>
                      <td>
                        <code>{log.action}</code>
                      </td>
                      <td>{log.summary}</td>
                      <td>{log.actorEmail || log.actorUid.slice(0, 10)}</td>
                      <td>
                        <small style={{ color: '#8a988b' }}>
                          {log.entityType}:{log.entityId}
                        </small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">Noch keine Audit-Einträge vorhanden.</div>
          )
        ) : (
          <div className="notice">Audit-Protokolle sind ausschließlich für Owner und Admins sichtbar.</div>
        )}
      </section>
    </>
  );
}
