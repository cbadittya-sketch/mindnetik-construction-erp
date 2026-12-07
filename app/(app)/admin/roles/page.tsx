import { requireUser } from '@/lib/auth';
import { ROLES, ROLE_LABEL, PERMS, can } from '@/lib/rbac';
import { MATRIX } from '@/lib/boq';
import { Head } from '@/components/ui';
export default async function Roles() { await requireUser();
  return <><Head crumb="Admin › Roles and permissions" title="Roles and permissions" sub="What each role can do. Every action is checked on the server, not just hidden in the screen." />
    <div className="tw"><table><thead><tr><th>Permission</th>{ROLES.map(r => <th key={r} style={{ whiteSpace: 'normal', fontSize: 11 }}>{ROLE_LABEL[r]}</th>)}</tr></thead><tbody>{Object.entries(PERMS).map(([k, p]) => <tr key={k}><td>{p.label}</td>{ROLES.map(r => <td key={r} style={{ textAlign: 'center' }}>{can(r, k) ? '✓' : ''}</td>)}</tr>)}</tbody></table></div>
    <div className="card" style={{ maxWidth: 720 }}><h3>BOQ approval matrix</h3><table><thead><tr><th>Contract value (excl. VAT)</th><th>Approvers, in order</th></tr></thead><tbody>{MATRIX.map(m => <tr key={m.text}><td>{m.text.split(':')[0]}</td><td>{m.chain.map(r => ROLE_LABEL[r]).join(' → ')}</td></tr>)}</tbody></table><p className="mu sm">Each step has a 2-day target; anything waiting longer is flagged overdue. Change orders over Tk 50 lakh also need the Finance Controller.</p></div></>; }
