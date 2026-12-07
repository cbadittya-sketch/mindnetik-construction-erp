import { desc, eq } from 'drizzle-orm';
import { db, purchaseOrders, vendors, projects } from '@/db';
import { requireUser, currentProject } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { nm, tk, dt } from '@/lib/fmt';
import { Head } from '@/components/ui';
import { DataTable, Submit } from '@/components/client';
import { createPO } from '@/app/actions/ops';
export default async function Orders() {
  const u = await requireUser(); const { project } = await currentProject();
  const rows = await db.select({ o: purchaseOrders, v: vendors, p: projects }).from(purchaseOrders).innerJoin(vendors, eq(purchaseOrders.vendorId, vendors.id)).innerJoin(projects, eq(purchaseOrders.projectId, projects.id)).orderBy(desc(purchaseOrders.createdAt));
  const vs = await db.select().from(vendors).orderBy(vendors.category);
  return <>
    <Head crumb="Procurement › Purchase orders" title="Purchase orders" sub="All projects. Open a PO to receive goods, enter the vendor bill and pay it; each step posts to accounts." />
    {can(u.role, 'po.manage') && <details className="more card"><summary>+ New purchase order without a requisition ({project.name})</summary><form action={createPO} className="inl" style={{ marginTop: 10 }}><input type="hidden" name="projectId" value={project.id} />
      <label className="f">Vendor<select name="vendorId">{vs.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></label><label className="f">Material<input name="material" required /></label><label className="f">Unit<input name="unit" required style={{ width: 80 }} /></label><label className="f">Quantity<input name="qty" type="number" step="any" required style={{ width: 110 }} /></label><label className="f">Rate<input name="rate" type="number" step="any" required style={{ width: 110 }} /></label><Submit>Issue PO</Submit></form></details>}
    <DataTable name="purchase-orders" cols={['PO', 'Date', 'Vendor', 'Project', 'Material', { l: 'Quantity', n: true }, { l: 'Value', n: true }, 'Status']} rows={rows.map(({ o, v, p }) => [{ t: o.no, href: `/procurement/orders/${o.id}` }, dt(o.createdAt), v.name, p.name.split(' (')[0], o.material, `${nm(o.qty)} ${o.unit}`, tk(o.qty * o.rate), { t: o.status.replace('_', ' ').toLowerCase(), b: o.status }])} />
  </>;
}
