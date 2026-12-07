import { desc } from 'drizzle-orm';
import { db, payrollRuns, employees } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { tk, dt } from '@/lib/fmt';
import { Head } from '@/components/ui';
import { DataTable, Submit } from '@/components/client';
import { runPayroll } from '@/app/actions/biz';
export default async function Pay() { const u = await requireUser(); const runs = await db.select().from(payrollRuns).orderBy(desc(payrollRuns.month)); const E = await db.select().from(employees).orderBy(employees.code);
  const last = new Date(); last.setMonth(last.getMonth() - 1); const next = runs.some(r => r.month === last.toISOString().slice(0, 7)) ? new Date().toISOString().slice(0, 7) : last.toISOString().slice(0, 7);
  return <><Head crumb="HR and payroll › Payroll" title="Payroll" sub="Monthly salary runs. Running payroll posts the salary voucher: site staff to work in progress, office staff to administrative salaries." />
    {can(u.role, 'hr.manage') && <div className="card"><form action={runPayroll} className="inl"><label className="f">Month<input name="month" type="month" defaultValue={next} required /></label><Submit confirm="Run payroll and post salaries to accounts?">Run payroll</Submit></form></div>}
    <DataTable name="payroll-runs" cols={['Month', { l: 'Gross', n: true }, { l: 'Tax and PF', n: true }, { l: 'Net paid', n: true }, 'Run on', 'By']} rows={runs.map(r => [r.month, tk(r.gross), tk(r.deductions), tk(r.net), dt(r.runAt), r.runBy])} />
    <h3>Salary sheet</h3><DataTable name="salary-sheet" cols={['Employee', 'Designation', 'Site', { l: 'Gross', n: true }, { l: 'Tax', n: true }, { l: 'PF 5%', n: true }, { l: 'Net', n: true }]} rows={E.map(e => { const tx = e.salary > 50000 ? e.salary * 0.05 : 0, pf = e.salary * 0.05; return [e.name, e.designation, e.site, tk(e.salary), tk(tx), tk(pf), tk(e.salary - tx - pf)]; })} /></>; }
