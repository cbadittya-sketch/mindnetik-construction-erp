import { desc, eq } from 'drizzle-orm';
import { db, requisitions, items, projects, vendors } from '@/db';
import { requireUser, currentProject } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { loadBoq, allItems } from '@/lib/boq';
import { nm, dt } from '@/lib/fmt';
import { Head, Badge, Note } from '@/components/ui';
import { Submit } from '@/components/client';
import { raiseRequisition, decideRequisition, createPO } from '@/app/actions/ops';
export default async function Reqs() {
  const u = await requireUser(); const { project: p } = await currentProject(); const b = (await loadBoq(p.id))!;
  const rows = await db.select({ r: requisitions, i: items }).from(requisitions).innerJoin(items, eq(requisitions.itemId, items.id)).where(eq(requisitions.projectId, p.id)).orderBy(desc(requisitions.createdAt));
  const vs = await db.select().from(vendors).orderBy(vendors.category);
  const com = new Map<string, number>(); rows.forEach(({ r }) => { if (!['REJECTED', 'BLOCKED'].includes(r.status)) com.set(r.itemId, (com.get(r.itemId) || 0) + r.qty); });
  const released = new Set(b.bills.filter(x => x.released).map(x => x.no));
  return <>
    <Head crumb="Procurement › Requisitions" title="Requisitions" sub={`${p.name}. What sites need, checked against the BOQ balance and released bills before anything is ordered.`} />
    {b.status !== 'APPROVED' && <Note tone="wa">This project's BOQ is not approved, so every requisition will be blocked.</Note>}
    {can(u.role, 'req.raise') && <div className="card"><h3>New requisition</h3><form action={raiseRequisition} className="inl">
      <label className="f" style={{ flex: 3, minWidth: 280 }}>BOQ item<select name="itemId">{b.bills.map(bl => <optgroup key={bl.id} label={`Bill ${bl.no} · ${bl.name}${released.has(bl.no) ? '' : ' (not released)'}`}>{bl.divisions.flatMap(d => d.items).filter(i => i.type === 'MEASURED').map(i => <option key={i.id} value={i.id}>{i.code} · {i.description.slice(0, 130)} · balance {nm(i.qty - (com.get(i.id) || 0))} {i.unit}</option>)}</optgroup>)}</select></label>
      <label className="f">Quantity<input name="qty" type="number" step="any" required style={{ width: 120 }} /></label><label className="f" style={{ flex: 2, minWidth: 200 }}>Purpose<input name="purpose" placeholder="e.g. 7th floor slab pour" /></label><Submit>Raise</Submit></form>
      <p className="mu sm">Hard stop if the quantity takes the item above 100% of BOQ, or if its bill is not released for spending. Alert at 80%.</p></div>}
    <div className="tw"><table><thead><tr><th>PR</th><th>Date</th><th>BOQ item</th><th className="n">Quantity</th><th className="n">BOQ used</th><th>Purpose</th><th>Status</th><th /></tr></thead><tbody>
      {rows.length ? rows.map(({ r, i }) => { const used = (com.get(i.id) || 0) / i.qty; return <tr key={r.id}><td><b>{r.no}</b><div className="mu sm">{r.raisedBy}</div></td><td>{dt(r.createdAt)}</td><td>{i.code}<div className="mu sm">{i.description.slice(0, 60)}</div></td><td className="n">{nm(r.qty)} {i.unit}</td><td className="n">{(used * 100).toFixed(0)}% {used >= 0.8 && <Badge s="WARNING">80%+</Badge>}</td><td>{r.purpose}{r.note && <div className={`sm ${r.status === 'BLOCKED' ? '' : 'mu'}`} style={{ color: r.status === 'BLOCKED' ? '#a8261c' : undefined }}>{r.note}</div>}</td><td><Badge s={r.status} /></td>
        <td>{r.status === 'PENDING' && can(u.role, 'req.approve') && <div className="row"><form action={decideRequisition.bind(null, r.id, true)}><Submit className="sm p">Approve</Submit></form><form action={decideRequisition.bind(null, r.id, false)}><Submit className="sm x">Reject</Submit></form></div>}
          {r.status === 'APPROVED' && can(u.role, 'po.manage') && <details className="more"><summary className="btn sm p">Create PO</summary><form action={createPO} className="card" style={{ position: 'absolute', right: 30, zIndex: 5, width: 320 }}><input type="hidden" name="requisitionId" value={r.id} /><label className="f">Vendor<select name="vendorId">{vs.map(v => <option key={v.id} value={v.id}>{v.name} · {v.category}</option>)}</select></label><label className="f" style={{ marginTop: 8 }}>Material<input name="material" defaultValue={i.description.slice(0, 50)} /></label><label className="f" style={{ marginTop: 8 }}>Rate per {i.unit}<input name="rate" type="number" step="any" required /></label><div className="row" style={{ marginTop: 10 }}><span className="sp" /><Submit>Issue PO</Submit></div></form></details>}</td></tr>; }) : <tr><td colSpan={8} className="empty">No requisitions for this project.</td></tr>}</tbody></table></div>
  </>;
}
