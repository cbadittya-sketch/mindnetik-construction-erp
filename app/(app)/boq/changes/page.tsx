import { desc, eq } from 'drizzle-orm';
import { db, changeOrders } from '@/db';
import { requireUser, currentProject } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { loadBoq, unitRate, factor, allItems } from '@/lib/boq';
import { nm, tk, dt } from '@/lib/fmt';
import { Head, Note, Badge } from '@/components/ui';
import { Submit } from '@/components/client';
import { raiseChange, decideChange } from '@/app/actions/boq';

export default async function Changes() {
  const u = await requireUser(); const { project: p } = await currentProject(); const b = (await loadBoq(p.id))!;
  const cos = await db.select().from(changeOrders).where(eq(changeOrders.boqId, b.id)).orderBy(desc(changeOrders.createdAt));
  const ok = b.status === 'APPROVED' && can(u.role, 'co.raise');
  return <>
    <Head crumb="Construction › Change orders" title="Change orders" sub={`${p.name} · BOQ ${b.revision}. An approved BOQ is never edited directly: every change keeps the original and revised values, the cost difference and who approved it.`} />
    {b.status !== 'APPROVED' ? <Note tone="wa">Change orders open once this project's BOQ is approved. It is now {b.status.toLowerCase().replace('_', ' ')}.</Note> :
      <div className="card"><h3>Raise a change order</h3>{ok ? <form action={raiseChange.bind(null, p.id)} className="inl">
        <label className="f" style={{ flex: 3, minWidth: 260 }}>BOQ item<select name="itemId">{allItems(b).map(i => <option key={i.id} value={i.id}>{i.code} · {i.description.slice(0, 130)} · {nm(i.qty)} {i.unit} @ {nm(unitRate(i))}</option>)}</select></label>
        <label className="f">Revised quantity<input name="newQty" type="number" step="any" placeholder="unchanged" style={{ width: 130 }} /></label><label className="f">Revised rate<input name="newRate" type="number" step="any" placeholder="unchanged" style={{ width: 130 }} /></label>
        <label className="f">Type<select name="kind"><option>Client request</option><option>Design change</option><option>Site condition</option><option>Omission in BOQ</option><option>Rate revision</option></select></label>
        <label className="f" style={{ flex: 2, minWidth: 200 }}>Reason<input name="reason" required /></label><Submit>Submit</Submit></form> : <p className="mu">Your role cannot raise change orders.</p>}
        <p className="mu sm">The Project Manager approves. Changes worth more than Tk 50 lakh also need the Finance Controller. Each approval creates a new BOQ revision.</p></div>}
    <div className="tw"><table><thead><tr><th>CO</th><th>Date</th><th>Item</th><th className="n">Original</th><th className="n">Revised</th><th className="n">Cost difference</th><th>Reason</th><th>Status</th><th /></tr></thead><tbody>
      {cos.length ? cos.map(c => { const d = (c.newQty * c.newRate - c.oldQty * c.oldRate) * factor(b); const pm = c.status === 'PENDING' && can(u.role, 'co.approve'), fc = c.status === 'PENDING_FINANCE' && ['FINANCE_CONTROLLER', 'ADMIN'].includes(u.role);
        return <tr key={c.id}><td><b>{c.no}</b><div className="mu sm">by {c.raisedBy}</div></td><td>{dt(c.createdAt)}</td><td>{c.itemCode}<div className="mu sm">{c.itemDesc.slice(0, 60)}</div></td><td className="n">{nm(c.oldQty)} @ {nm(c.oldRate)}</td><td className="n">{nm(c.newQty)} @ {nm(c.newRate)}</td>
          <td className="n" style={{ color: d > 0 ? '#c0392b' : '#1d6e38' }}>{d > 0 ? '+' : ''}{tk(d)}</td><td>{c.reason}</td><td><Badge s={c.status === 'PENDING_FINANCE' ? 'PENDING' : c.status}>{c.status === 'PENDING_FINANCE' ? 'With Finance' : c.status === 'PENDING' ? 'With PM' : undefined}</Badge>{c.decidedBy && <div className="mu sm">{c.decidedBy}</div>}</td>
          <td>{(pm || fc) && <div className="row"><form action={decideChange.bind(null, c.id, true)}><Submit className="sm p">Approve</Submit></form><form action={decideChange.bind(null, c.id, false)}><Submit className="sm x">Reject</Submit></form></div>}</td></tr>; }) : <tr><td colSpan={9} className="empty">No change orders yet.</td></tr>}</tbody></table></div>
  </>;
}
