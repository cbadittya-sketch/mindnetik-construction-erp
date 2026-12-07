import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { db, vendorBills, purchaseOrders, vendors } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { tk, dt } from '@/lib/fmt';
import { Head, Badge, Kpis } from '@/components/ui';
import { Submit } from '@/components/client';
import { payBill } from '@/app/actions/ops';
export default async function Bills() { const u = await requireUser();
  const rows = await db.select({ b: vendorBills, o: purchaseOrders, v: vendors }).from(vendorBills).innerJoin(purchaseOrders, eq(vendorBills.poId, purchaseOrders.id)).innerJoin(vendors, eq(vendorBills.vendorId, vendors.id)).orderBy(desc(vendorBills.billDate));
  const un = rows.filter(r => r.b.status === 'UNPAID');
  return <><Head crumb="Procurement › Vendor bills" title="Vendor bills" sub="Bills matched to purchase orders and goods received. VAT and AIT are deducted at source." />
    <Kpis items={[['Unpaid bills', String(un.length)], ['Payable (net of deductions)', tk(un.reduce((a, r) => a + r.b.amount - r.b.deduction, 0))], ['VAT and AIT deducted', tk(rows.reduce((a, r) => a + r.b.deduction, 0))]]} />
    <div className="tw"><table><thead><tr><th>Bill</th><th>Date</th><th>Vendor</th><th>PO</th><th className="n">Amount</th><th className="n">Deducted</th><th>Status</th><th /></tr></thead><tbody>{rows.map(({ b, o, v }) => <tr key={b.id}><td>{b.no}</td><td>{dt(b.billDate)}</td><td>{v.name}</td><td><Link className="ln" href={`/procurement/orders/${o.id}`}>{o.no}</Link></td><td className="n">{tk(b.amount)}</td><td className="n">{tk(b.deduction)}</td><td><Badge s={b.status} /></td>
      <td>{b.status === 'UNPAID' && can(u.role, 'pay.manage') && <form action={payBill.bind(null, b.id)}><Submit className="sm p">Pay {tk(b.amount - b.deduction)}</Submit></form>}</td></tr>)}</tbody></table></div></>; }
