import { eq } from 'drizzle-orm';
import { db, attendance, employees } from '@/db';
import { requireUser } from '@/lib/auth';
import { Head, Kpis } from '@/components/ui';
import { DataTable } from '@/components/client';
export default async function A() { await requireUser(); const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
  const E = await db.select().from(employees).orderBy(employees.code); const at = await db.select().from(attendance).where(eq(attendance.date, today)); const m = new Map(at.map(a => [a.employeeId, a]));
  const rows = E.map(e => ({ e, a: m.get(e.id) })); const c = (s: string) => rows.filter(r => (r.a?.status || 'ABSENT') === s).length;
  return <><Head crumb="HR and payroll › Attendance" title="Attendance" sub={`Today, ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}.`} />
    <Kpis items={[['Present', String(c('PRESENT'))], ['On leave', String(c('LEAVE'))], ['Absent or not checked in', String(c('ABSENT'))]]} />
    <DataTable name="attendance" cols={['Employee', 'Site', 'In', 'Status']} rows={rows.map(({ e, a }) => [e.name, e.site, a?.inAt || '—', { t: (a?.status || 'ABSENT').toLowerCase(), b: a?.status || 'ABSENT' }])} /></>; }
