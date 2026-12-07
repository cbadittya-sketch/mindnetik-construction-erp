import { db, vendors, vendorBills } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { tk } from '@/lib/fmt';
import { Head } from '@/components/ui';
import { DataTable, Submit } from '@/components/client';
import { addVendor } from '@/app/actions/ops';
export default async function V() { const u = await requireUser(); const vs = await db.select().from(vendors).orderBy(vendors.category); const bs = await db.select().from(vendorBills);
  const pay = (id: string) => bs.filter(b => b.vendorId === id && b.status === 'UNPAID').reduce((a, b) => a + b.amount - b.deduction, 0);
  return <><Head crumb="Procurement › Vendors" title="Vendors" sub="Suppliers and subcontractors." />
    {can(u.role, 'po.manage') && <details className="more card"><summary>+ Add vendor</summary><form action={addVendor} className="inl" style={{ marginTop: 10 }}><label className="f">Name<input name="name" required /></label><label className="f">Category<input name="category" required /></label><label className="f">Phone<input name="phone" required /></label><Submit>Add</Submit></form></details>}
    <DataTable name="vendors" cols={['Vendor', 'Category', 'Phone', { l: 'Payable', n: true }]} rows={vs.map(v => [v.name, v.category, v.phone, tk(pay(v.id))])} /></>; }
