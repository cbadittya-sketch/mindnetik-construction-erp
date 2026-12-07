import { db, employees } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { tk } from '@/lib/fmt';
import { Head, Kpis } from '@/components/ui';
import { DataTable, Submit } from '@/components/client';
import { addEmployee } from '@/app/actions/biz';
export default async function E() { const u = await requireUser(); const rows = await db.select().from(employees).orderBy(employees.code);
  return <><Head crumb="HR and payroll › Employees" title="Employees" sub="Head office and site staff." />
    <Kpis items={[['Employees', String(rows.length)], ['On sites', String(rows.filter(r => r.site !== 'Head office').length)], ['Monthly payroll', tk(rows.reduce((a, r) => a + r.salary, 0))]]} />
    {can(u.role, 'hr.manage') && <details className="more card"><summary>+ Add employee</summary><form action={addEmployee} className="inl" style={{ marginTop: 10 }}><label className="f">Name<input name="name" required /></label><label className="f">Designation<input name="designation" required /></label><label className="f">Site<select name="site">{['Head office', 'Aurora Heights', 'Lakeshore Tower', 'Greenview Residency'].map(s => <option key={s}>{s}</option>)}</select></label><label className="f">Monthly salary<input name="salary" type="number" required /></label><Submit>Add</Submit></form></details>}
    <DataTable name="employees" cols={['ID', 'Name', 'Designation', 'Site', { l: 'Salary', n: true }]} rows={rows.map(r => [r.code, r.name, r.designation, r.site, tk(r.salary)])} /></>; }
