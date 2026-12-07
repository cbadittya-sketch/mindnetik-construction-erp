import Link from 'next/link';
import { notFound } from 'next/navigation';
import { asc, eq } from 'drizzle-orm';
import { db, customers, sales, units, instalments, cheques } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { tk, dt, pc } from '@/lib/fmt';
import { Head, Kpis, Badge } from '@/components/ui';
import { Submit } from '@/components/client';
import { receiveInstalment } from '@/app/actions/biz';
export default async function Cust({ params }: { params: Promise<{ code: string }> }) { const u = await requireUser(); const { code } = await params;
  const [c] = await db.select().from(customers).where(eq(customers.code, code)); if (!c) notFound();
  const [s] = await db.select({ s: sales, u: units }).from(sales).innerJoin(units, eq(sales.unitId, units.id)).where(eq(sales.customerId, c.id));
  const xs = await db.select().from(instalments).where(eq(instalments.saleId, s.s.id)).orderBy(asc(instalments.seq)); const ch = await db.select().from(cheques).where(eq(cheques.customerId, c.id));
  const now = Date.now(), paid = xs.filter(i => i.paidAt).reduce((a, i) => a + i.amount, 0), od = xs.filter(i => !i.paidAt && +i.dueDate < now);
  return <><Head crumb={<><Link className="ln" href="/sales/customers">Customers</Link> › {c.code}</>} title={c.name} sub={`${c.phone} · ${s.u.code}, ${s.u.project}, floor ${s.u.floor}, ${s.u.size} sft · sale ${s.s.no} on ${dt(s.s.date)}`} />
    <Kpis items={[['Agreed price', tk(s.s.value)], ['Paid', tk(paid), pc(paid / s.s.value)], ['Overdue', tk(od.reduce((a, i) => a + i.amount, 0)), `${od.length} instalments`], ['Cheques on hand', String(ch.filter(x => x.status === 'PENDING').length)]]} />
    <div className="tw"><table><thead><tr><th>Instalment</th><th>Due</th><th className="n">Amount</th><th>Status</th><th /></tr></thead><tbody>{xs.map(i => { const st = i.paidAt ? 'PAID' : +i.dueDate < now ? 'OVERDUE' : 'DUE'; return <tr key={i.id}><td>{i.label}</td><td>{dt(i.dueDate)}</td><td className="n">{tk(i.amount)}</td><td><Badge s={st}>{i.paidAt ? `Paid ${dt(i.paidAt)}` : undefined}</Badge></td>
      <td>{!i.paidAt && can(u.role, 'sales.manage') && <form action={receiveInstalment.bind(null, i.id)} className="row"><select name="mode" style={{ width: 130 }}><option>bank transfer</option><option>cash</option><option>pay order</option></select><Submit className="sm">Receive</Submit></form>}</td></tr>; })}</tbody></table></div></>; }
