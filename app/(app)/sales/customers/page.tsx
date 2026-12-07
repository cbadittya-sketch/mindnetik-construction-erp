import { eq } from 'drizzle-orm';
import { db, customers, sales, units, instalments } from '@/db';
import { requireUser } from '@/lib/auth';
import { tk } from '@/lib/fmt';
import { Head } from '@/components/ui';
import { DataTable } from '@/components/client';
export default async function C() { await requireUser();
  const rows = await db.select({ c: customers, s: sales, u: units }).from(customers).innerJoin(sales, eq(sales.customerId, customers.id)).innerJoin(units, eq(sales.unitId, units.id)).orderBy(customers.code);
  const inst = await db.select().from(instalments); const now = Date.now();
  const st = (sid: string) => { const xs = inst.filter(i => i.saleId === sid); return { paid: xs.filter(i => i.paidAt).reduce((a, i) => a + i.amount, 0), od: xs.filter(i => !i.paidAt && +i.dueDate < now).reduce((a, i) => a + i.amount, 0) }; };
  return <><Head crumb="Sales and CRM › Customers" title="Customers" sub="Buyers with their unit, amount paid and overdue balance. Open a customer for the payment schedule." />
    <DataTable name="customers" cols={['ID', 'Name', 'Phone', 'Unit', { l: 'Price', n: true }, { l: 'Paid', n: true }, { l: 'Overdue', n: true }]} rows={rows.map(({ c, s, u }) => { const x = st(s.id); return [{ t: c.code, href: `/sales/customers/${c.code}` }, { t: c.name, href: `/sales/customers/${c.code}` }, c.phone, `${u.code} · ${u.project}`, tk(s.value), tk(x.paid), x.od ? { t: tk(x.od), b: 'OVERDUE' } : '—']; })} /></>; }
