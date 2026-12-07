import { desc, eq } from 'drizzle-orm';
import { db, leaves, employees } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { dt } from '@/lib/fmt';
import { Head, Badge } from '@/components/ui';
import { Submit } from '@/components/client';
import { applyLeave, decideLeave } from '@/app/actions/biz';
export default async function Lv() { const u = await requireUser(); const rows = await db.select({ l: leaves, e: employees }).from(leaves).innerJoin(employees, eq(leaves.employeeId, employees.id)).orderBy(desc(leaves.fromDate)); const E = await db.select().from(employees).orderBy(employees.name); const hr = can(u.role, 'hr.manage');
  return <><Head crumb="HR and payroll › Leave" title="Leave" sub="Requests and approvals." />
    <div className="card"><h3>Apply for leave</h3><form action={applyLeave} className="inl">{hr && <label className="f">Employee<select name="employeeId">{E.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>}<label className="f">Type<select name="type"><option>Casual</option><option>Sick</option><option>Earned</option></select></label><label className="f">From<input name="from" type="date" required /></label><label className="f">To<input name="to" type="date" required /></label><Submit>Apply</Submit></form></div>
    <div className="tw"><table><thead><tr><th>Employee</th><th>Type</th><th>From</th><th>To</th><th>Status</th><th /></tr></thead><tbody>{rows.map(({ l, e }) => <tr key={l.id}><td>{e.name}</td><td>{l.type}</td><td>{dt(l.fromDate)}</td><td>{dt(l.toDate)}</td><td><Badge s={l.status} /></td><td>{l.status === 'PENDING' && hr && <div className="row"><form action={decideLeave.bind(null, l.id, true)}><Submit className="sm p">Approve</Submit></form><form action={decideLeave.bind(null, l.id, false)}><Submit className="sm x">Reject</Submit></form></div>}</td></tr>)}</tbody></table></div></>; }
