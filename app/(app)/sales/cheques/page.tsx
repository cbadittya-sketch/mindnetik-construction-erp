import { asc, eq } from 'drizzle-orm';
import { db, cheques, customers } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { tk, dt } from '@/lib/fmt';
import { Head, Badge } from '@/components/ui';
import { Submit } from '@/components/client';
import { chequeStatus } from '@/app/actions/biz';
export default async function Ch() { const u = await requireUser(); const rows = await db.select({ q: cheques, c: customers }).from(cheques).innerJoin(customers, eq(cheques.customerId, customers.id)).orderBy(asc(cheques.date));
  return <><Head crumb="Sales and CRM › Cheques" title="Cheques" sub="Post-dated cheques from customers. Clearing a cheque marks the matching instalment as received and posts a receipt voucher." />
    <div className="tw"><table><thead><tr><th>Cheque</th><th>Bank</th><th>Customer</th><th>Date</th><th className="n">Amount</th><th>Status</th><th /></tr></thead><tbody>{rows.map(({ q, c }) => <tr key={q.id}><td>{q.no}</td><td>{q.bank}</td><td>{c.name}</td><td>{dt(q.date)}</td><td className="n">{tk(q.amount)}</td><td><Badge s={q.status} /></td>
      <td>{q.status === 'PENDING' && can(u.role, 'sales.manage') && <div className="row"><form action={chequeStatus.bind(null, q.id, 'CLEARED')}><Submit className="sm p">Cleared</Submit></form><form action={chequeStatus.bind(null, q.id, 'BOUNCED')}><Submit className="sm x">Bounced</Submit></form></div>}</td></tr>)}</tbody></table></div></>; }
