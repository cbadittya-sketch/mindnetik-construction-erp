import { desc, eq, inArray } from 'drizzle-orm';
import { db, rfqs, rfqLines, bids, items, vendors, workOrders } from '@/db';
import { requireUser, currentProject } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { loadBoq, unitRate } from '@/lib/boq';
import { nm, tk, pc, dt } from '@/lib/fmt';
import { Head, Badge, Note } from '@/components/ui';
import { Submit } from '@/components/client';
import { createRfq, addBid, awardRfq } from '@/app/actions/ops';
export default async function Subs({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const u = await requireUser(); const sp = await searchParams; const { project: p } = await currentProject(); const b = (await loadBoq(p.id))!; const man = can(u.role, 'po.manage');
  const list = await db.select().from(rfqs).where(eq(rfqs.projectId, p.id)).orderBy(desc(rfqs.createdAt)); const sel = list.find(x => x.no === sp.r) || list[0];
  const vs = await db.select().from(vendors).orderBy(vendors.category);
  let detail: any = null;
  if (sel) {
    const lines = await db.select({ l: rfqLines, i: items }).from(rfqLines).innerJoin(items, eq(rfqLines.itemId, items.id)).where(eq(rfqLines.rfqId, sel.id));
    const bs = await db.select().from(bids).where(eq(bids.rfqId, sel.id)); const bidders = vs.filter(v => bs.some(x => x.vendorId === v.id));
    const [wo] = await db.select().from(workOrders).where(eq(workOrders.rfqId, sel.id));
    const total = (vid: string) => lines.reduce((a, { l }) => a + l.qty * (bs.find(x => x.vendorId === vid && x.lineId === l.id)?.rate || 0), 0);
    const base = lines.reduce((a, { l, i }) => a + l.qty * unitRate(i), 0); const low = bidders.length ? bidders.reduce((m, v) => (total(v.id) < total(m.id) ? v : m)) : null;
    detail = <div className="card"><div className="row" style={{ marginBottom: 10 }}><h3 style={{ margin: 0 }}>{sel.no} · {sel.title}</h3><span className="sp" /><Badge s={sel.status} /></div>
      {wo && <Note tone="ok">Awarded: {wo.no} to {vs.find(v => v.id === wo.vendorId)?.name} for {tk(wo.value)} on {dt(wo.createdAt)}.</Note>}
      <div style={{ overflow: 'auto' }}><table><thead><tr><th>BOQ line</th><th className="n">Quantity</th><th className="n">BOQ rate</th>{bidders.map(v => <th key={v.id} className="n">{v.name}</th>)}</tr></thead><tbody>
        {lines.map(({ l, i }) => <tr key={l.id}><td>{i.code}<div className="mu sm">{i.description.slice(0, 60)}</div></td><td className="n">{nm(l.qty)} {i.unit}</td><td className="n">{nm(unitRate(i))}</td>{bidders.map(v => { const r = bs.find(x => x.vendorId === v.id && x.lineId === l.id)?.rate || 0; const d = r / unitRate(i) - 1; return <td key={v.id} className="n">{nm(r)}<div className="sm" style={{ color: d > 0.1 ? '#a8261c' : '#737982' }}>{d > 0 ? '+' : ''}{pc(d)}{d > 0.1 ? ' · over 10%' : ''}</div></td>; })}</tr>)}
        <tr className="st"><td>Total</td><td /><td className="n">{tk(base)}</td>{bidders.map(v => <td key={v.id} className="n" style={{ color: low?.id === v.id ? '#1d6e38' : undefined }}>{tk(total(v.id))}{low?.id === v.id && <div className="sm">Lowest</div>}</td>)}</tr></tbody></table></div>
      {sel.status === 'OPEN' && man && <div className="half" style={{ marginTop: 14 }}><form action={addBid.bind(null, sel.id)} className="card" style={{ margin: 0 }}><h3>Record a bid</h3><label className="f">Bidder<select name="vendorId">{vs.map(v => <option key={v.id} value={v.id}>{v.name} · {v.category}</option>)}</select></label>
        {lines.map(({ l, i }) => <label key={l.id} className="f" style={{ marginTop: 8 }}>Rate for {i.code} ({i.unit})<input name={`rate_${l.id}`} type="number" step="any" required defaultValue={Math.round(unitRate(i))} /></label>)}<div className="row" style={{ marginTop: 10 }}><span className="sp" /><Submit>Save bid</Submit></div></form>
        <div className="card" style={{ margin: 0 }}><h3>Award</h3>{bidders.length ? bidders.map(v => <form key={v.id} action={awardRfq.bind(null, sel.id, v.id)} className="row" style={{ marginBottom: 8 }}><span>{v.name}<div className="mu sm">{tk(total(v.id))} · {pc(total(v.id) / base - 1)} vs BOQ</div></span><span className="sp" /><Submit className="sm" confirm={`Award ${sel.no} to ${v.name} for ${tk(total(v.id))}?${total(v.id) / base > 1.1 ? ' This bid is more than 10% above the BOQ.' : ''}`}>Award</Submit></form>) : <p className="mu">No bids yet.</p>}</div></div>}</div>;
  }
  return <>
    <Head crumb="Construction › Subcontract RFQs" title="Subcontract RFQs" sub={`${p.name}. Requests for quotation are generated from BOQ lines; bids are compared line by line against BOQ rates.`} />
    {b.status === 'APPROVED' && man && <details className="more card"><summary>+ New RFQ from BOQ lines</summary><form action={createRfq} style={{ marginTop: 10 }}><label className="f">Package title<input name="title" required placeholder="e.g. Plumbing works, all floors" /></label>
      <label className="f" style={{ marginTop: 8 }}>BOQ lines (hold Ctrl or Cmd to pick several)<select name="itemIds" multiple size={10} style={{ width: '100%' }}>{b.bills.map(bl => <optgroup key={bl.id} label={`Bill ${bl.no} · ${bl.name}`}>{bl.divisions.flatMap(d => d.items).map(i => <option key={i.id} value={i.id}>{i.code} · {i.description.slice(0, 130)}</option>)}</optgroup>)}</select></label><div className="row" style={{ marginTop: 10 }}><span className="sp" /><Submit>Create RFQ</Submit></div></form></details>}
    {detail}
    <div className="tw"><table><thead><tr><th>RFQ</th><th>Date</th><th>Package</th><th>Status</th></tr></thead><tbody>{list.length ? list.map(r => <tr key={r.id}><td><a className="ln" href={`/subcontracts?r=${r.no}`}>{r.no}</a></td><td>{dt(r.createdAt)}</td><td>{r.title}</td><td><Badge s={r.status} /></td></tr>) : <tr><td colSpan={4} className="empty">No RFQs for this project.</td></tr>}</tbody></table></div>
  </>;
}
