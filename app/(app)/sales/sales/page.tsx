import { desc, eq } from 'drizzle-orm';
import { db, sales, customers, units } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { tk, dt } from '@/lib/fmt';
import { Head } from '@/components/ui';
import { DataTable, Submit } from '@/components/client';
import { newSale } from '@/app/actions/biz';
export default async function S() { const u = await requireUser();
  const rows = await db.select({ s: sales, c: customers, u: units }).from(sales).innerJoin(customers, eq(sales.customerId, customers.id)).innerJoin(units, eq(sales.unitId, units.id)).orderBy(desc(sales.date));
  const av = await db.select().from(units).where(eq(units.status, 'AVAILABLE')).orderBy(units.project, units.code);
  return <><Head crumb="Sales and CRM › Sales" title="Sales" sub={`Unit sales and bookings. Total value ${tk(rows.reduce((a, r) => a + r.s.value, 0))}.`} />
    {can(u.role, 'sales.manage') && <details className="more card"><summary>+ Book or sell a unit</summary><form action={newSale} className="inl" style={{ marginTop: 10 }}>
      <label className="f">Unit<select name="unitId">{av.map(x => <option key={x.id} value={x.id}>{x.code} · {x.project} · {tk(x.price)}</option>)}</select></label><label className="f">Customer name<input name="name" required /></label><label className="f">Phone<input name="phone" required /></label>
      <label className="f">Price (blank = list)<input name="price" type="number" style={{ width: 140 }} /></label><label className="f">Date<input name="date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} /></label><label className="f">Type<select name="status"><option value="BOOKED">Booking</option><option value="SOLD">Sale</option></select></label><Submit>Save</Submit></form>
      <p className="mu sm">Creates the customer and a payment schedule: 20% down payment and 24 monthly instalments.</p></details>}
    <DataTable name="sales" cols={['Sale', 'Date', 'Customer', 'Unit', { l: 'Value', n: true }, 'Status']} rows={rows.map(({ s, c, u }) => [s.no, dt(s.date), { t: c.name, href: `/sales/customers/${c.code}` }, `${u.code} · ${u.project}`, tk(s.value), { t: s.status.toLowerCase(), b: s.status }])} /></>; }
