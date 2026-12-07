import Link from 'next/link';
import { notFound } from 'next/navigation';
import { asc, eq, like } from 'drizzle-orm';
import { db, purchaseOrders, vendors, projects, requisitions, items, goodsReceipts, vendorBills, vendorPayments, vouchers } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { nm, tk, dt } from '@/lib/fmt';
import { Head, Badge } from '@/components/ui';
import { Submit } from '@/components/client';
import { receiveGoods, billPO, payBill } from '@/app/actions/ops';
export default async function PO({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const u = await requireUser(); const [o] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, id)); if (!o) notFound();
  const [v] = await db.select().from(vendors).where(eq(vendors.id, o.vendorId)); const [p] = await db.select().from(projects).where(eq(projects.id, o.projectId));
  const req = o.requisitionId ? (await db.select({ r: requisitions, i: items }).from(requisitions).innerJoin(items, eq(requisitions.itemId, items.id)).where(eq(requisitions.id, o.requisitionId)))[0] : null;
  const grns = await db.select().from(goodsReceipts).where(eq(goodsReceipts.poId, id)).orderBy(asc(goodsReceipts.receivedAt)); const bls = await db.select().from(vendorBills).where(eq(vendorBills.poId, id));
  const pays = bls.length ? (await db.select().from(vendorPayments)).filter(x => bls.some(b => b.id === x.billId)) : [];
  const vch = (await db.select().from(vouchers).where(like(vouchers.narration, `%${o.no}%`))).concat(...await Promise.all(bls.map(b => db.select().from(vouchers).where(like(vouchers.narration, `%${b.no}%`)))));
  const got = grns.reduce((a, g) => a + g.qty, 0), billed = bls.reduce((a, b) => a + b.amount, 0);
  const step = (t: string, done: boolean, body: any) => <div className={`tli ${done ? 'done' : ''}`}><b>{t}</b>{body}</div>;
  return <>
    <Head crumb={<><Link className="ln" href="/procurement/orders">Purchase orders</Link> › {o.no}</>} title={`${o.no} · ${o.material}`} sub={<>{v.name} · {p.name} · <Badge s={o.status} /></>} />
    <div className="card"><h3>Document chain</h3><div className="tl">
      {step('Requisition', !!req, req ? <span>{req.r.no} · item {req.i.code}<br /><span className="mu">{req.r.purpose}</span></span> : <span className="mu">Direct PO, no requisition</span>)}
      {step('Purchase order', true, <span>{nm(o.qty)} {o.unit} @ {nm(o.rate)} = {tk(o.qty * o.rate)}<br /><span className="mu">{dt(o.createdAt)}</span></span>)}
      {step('Goods received', got > 0, <span>{nm(got)} of {nm(o.qty)} {o.unit}<br /><span className="mu">{grns.length} receipts</span></span>)}
      {step('Vendor bill', bls.length > 0, <span>{bls.length ? `${tk(billed)} billed` : 'Not billed'}<br /><span className="mu">{bls.map(b => b.no).join(', ')}</span></span>)}
      {step('Payment', pays.length > 0 && bls.every(b => b.status === 'PAID'), <span>{pays.length ? tk(pays.reduce((a, x) => a + x.amount, 0)) + ' paid' : 'Not paid'}</span>)}
      {step('Accounts', vch.length > 0, <span>{[...new Set(vch.map(x => x.no))].join(', ') || 'No vouchers yet'}</span>)}</div></div>
    <div className="half">
      <div className="card"><h3>Goods receipts</h3><table><tbody>{grns.map(g => <tr key={g.id}><td>{g.no}</td><td>{dt(g.receivedAt)}</td><td className="n">{nm(g.qty)} {o.unit}</td><td>{g.receivedBy}</td></tr>)}{!grns.length && <tr><td className="empty">Nothing received yet.</td></tr>}</tbody></table>
        {got < o.qty && can(u.role, 'grn.create') && <form action={receiveGoods.bind(null, id)} className="inl" style={{ marginTop: 10 }}><label className="f">Quantity received<input name="qty" type="number" step="any" defaultValue={o.qty - got} style={{ width: 140 }} /></label><Submit>Receive</Submit></form>}</div>
      <div className="card"><h3>Bills and payments</h3><table><tbody>{bls.map(b => <tr key={b.id}><td>{b.no}<div className="mu sm">{dt(b.billDate)}</div></td><td className="n">{tk(b.amount)}<div className="mu sm">less {tk(b.deduction)} VAT/AIT</div></td><td><Badge s={b.status} /></td>
        <td>{b.status === 'UNPAID' && can(u.role, 'pay.manage') && <form action={payBill.bind(null, b.id)} className="row"><select name="mode" style={{ width: 130 }}><option>Bank transfer</option><option>Cheque</option></select><Submit className="sm p">Pay {tk(b.amount - b.deduction)}</Submit></form>}</td></tr>)}{!bls.length && <tr><td className="empty">No bills yet.</td></tr>}</tbody></table>
        {got * o.rate - billed > 1 && can(u.role, 'bill.manage') && <form action={billPO.bind(null, id)} style={{ marginTop: 10 }}><Submit>Enter vendor bill for {tk(got * o.rate - billed)}</Submit></form>}</div></div>
  </>;
}
