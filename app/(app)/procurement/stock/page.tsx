import { eq } from 'drizzle-orm';
import { db, goodsReceipts, purchaseOrders, stockIssues } from '@/db';
import { requireUser, currentProject } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { nm } from '@/lib/fmt';
import { Head } from '@/components/ui';
import { DataTable, Submit } from '@/components/client';
import { issueStock } from '@/app/actions/ops';
export default async function Stock() { const u = await requireUser(); const { project: p } = await currentProject();
  const rec = await db.select({ g: goodsReceipts, o: purchaseOrders }).from(goodsReceipts).innerJoin(purchaseOrders, eq(goodsReceipts.poId, purchaseOrders.id)).where(eq(purchaseOrders.projectId, p.id));
  const iss = await db.select().from(stockIssues).where(eq(stockIssues.projectId, p.id)); const m = new Map<string, { unit: string; r: number; i: number }>();
  rec.forEach(({ g, o }) => { const x = m.get(o.material) || { unit: o.unit, r: 0, i: 0 }; x.r += g.qty; m.set(o.material, x); }); iss.forEach(s => { const x = m.get(s.material); if (x) x.i += s.qty; });
  const rows = [...m.entries()].sort();
  return <><Head crumb="Procurement › Stock" title="Stock" sub={`${p.name}. Received through goods receipts, less what has been issued to work.`} />
    {can(u.role, 'grn.create') && <div className="card"><h3>Issue material to work</h3><form action={issueStock} className="inl"><label className="f">Material<select name="material">{rows.map(([k]) => <option key={k}>{k}</option>)}</select></label><label className="f">Quantity<input name="qty" type="number" step="any" required style={{ width: 120 }} /></label><Submit>Issue</Submit></form></div>}
    <DataTable name="stock" cols={['Material', 'Unit', { l: 'Received', n: true }, { l: 'Issued', n: true }, { l: 'In store', n: true }, 'Status']} rows={rows.map(([k, x]) => [k, x.unit, nm(x.r), nm(x.i), nm(x.r - x.i), (x.r - x.i) < x.r * 0.1 ? { t: 'Low', b: 'LOW' } : { t: 'OK', b: 'OK' }])} /></>; }
