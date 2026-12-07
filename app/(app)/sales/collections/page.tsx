import Link from 'next/link';
import { asc, eq } from 'drizzle-orm';
import { db, instalments, sales, customers } from '@/db';
import { requireUser } from '@/lib/auth';
import { tk, dt } from '@/lib/fmt';
import { Head, Kpis } from '@/components/ui';
import { DataTable } from '@/components/client';
export default async function Col({ searchParams }: { searchParams: Promise<{ f?: string }> }) { await requireUser(); const f = (await searchParams).f || 'recent';
  const rows = await db.select({ i: instalments, c: customers }).from(instalments).innerJoin(sales, eq(instalments.saleId, sales.id)).innerJoin(customers, eq(sales.customerId, customers.id)).orderBy(asc(instalments.dueDate));
  const now = Date.now(), D = 864e5; const od = rows.filter(r => !r.i.paidAt && +r.i.dueDate < now);
  const shown = f === 'overdue' ? od : f === 'upcoming' ? rows.filter(r => !r.i.paidAt && +r.i.dueDate >= now && +r.i.dueDate - now < 45 * D) : rows.filter(r => Math.abs(+r.i.dueDate - now) < 40 * D || (!r.i.paidAt && +r.i.dueDate < now));
  return <><Head crumb="Sales and CRM › Collections" title="Collections" sub="Instalments due and received. Open a customer to record a receipt." />
    <Kpis items={[['Received, last 30 days', tk(rows.filter(r => r.i.paidAt && now - +r.i.paidAt < 30 * D).reduce((a, r) => a + r.i.amount, 0))], ['Overdue', tk(od.reduce((a, r) => a + r.i.amount, 0)), `${od.length} instalments`, '/sales/collections?f=overdue'], ['Due next 30 days', tk(rows.filter(r => !r.i.paidAt && +r.i.dueDate >= now && +r.i.dueDate - now < 30 * D).reduce((a, r) => a + r.i.amount, 0)), '', '/sales/collections?f=upcoming']]} />
    <div className="row" style={{ marginBottom: 12 }}>{[['recent', 'Recent and overdue'], ['overdue', 'Overdue only'], ['upcoming', 'Upcoming']].map(([k, l]) => <Link key={k} className={`btn sm ${f === k ? 'p' : ''}`} href={`/sales/collections?f=${k}`}>{l}</Link>)}</div>
    <DataTable name="collections" cols={['Due date', 'Customer', 'Instalment', { l: 'Amount', n: true }, 'Status']} rows={shown.map(({ i, c }) => [dt(i.dueDate), { t: c.name, href: `/sales/customers/${c.code}` }, i.label, tk(i.amount), i.paidAt ? { t: `Paid ${dt(i.paidAt)}`, b: 'PAID' } : +i.dueDate < now ? { t: `Overdue ${Math.floor((now - +i.dueDate) / D)} days`, b: 'OVERDUE' } : { t: 'Due', b: 'DUE' }])} /></>; }
