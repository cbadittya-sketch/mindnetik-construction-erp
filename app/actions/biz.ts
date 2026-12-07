'use server';
import { revalidatePath } from 'next/cache';
import bcrypt from 'bcryptjs';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { db, leads, units, customers, sales, instalments, cheques, employees, attendance, leaves, payrollRuns, users } from '@/db';
import { requirePerm, requireUser } from '@/lib/auth';
import { log } from '@/lib/audit';
import { post } from '@/lib/posting';
import { tk } from '@/lib/fmt';
const done = () => revalidatePath('/', 'layout');
const cnt = async (t: any) => (await db.select({ n: sql<number>`count(*)::int` }).from(t))[0].n;

export async function checkIn() {
  const u = await requireUser(); const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }); const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dhaka' });
  let [e] = await db.select().from(employees).where(eq(employees.name, u.name));
  if (!e) [e] = await db.insert(employees).values({ code: 'E-' + String((await cnt(employees)) + 1).padStart(3, '0'), name: u.name, designation: u.role.replace(/_/g, ' ').toLowerCase(), site: 'Head office', salary: 60000 }).returning();
  const [a] = await db.select().from(attendance).where(and(eq(attendance.employeeId, e.id), eq(attendance.date, today)));
  if (a) await db.update(attendance).set({ status: 'PRESENT', inAt: a.inAt || time }).where(eq(attendance.id, a.id)); else await db.insert(attendance).values({ employeeId: e.id, date: today, inAt: time, status: 'PRESENT' });
  done();
}
export async function addLead(fd: FormData) { const u = await requirePerm('sales.manage'); const no = 'LD-' + (1521 + (await cnt(leads))); await db.insert(leads).values({ no, name: String(fd.get('name')), phone: String(fd.get('phone')), source: String(fd.get('source')), interest: String(fd.get('interest')), agent: u.name, status: 'NEW' }); await log(u, `Lead ${no} added`); done(); }
export async function setLeadStatus(id: string, fd: FormData) { const u = await requirePerm('sales.manage'); await db.update(leads).set({ status: String(fd.get('status')) }).where(eq(leads.id, id)); done(); }
export async function newSale(fd: FormData) {
  const u = await requirePerm('sales.manage'); const [un] = await db.select().from(units).where(eq(units.id, String(fd.get('unitId')))); if (un.status !== 'AVAILABLE') throw new Error('Unit is not available');
  const price = Number(fd.get('price')) || un.price, date = new Date(String(fd.get('date')) || Date.now()), status = String(fd.get('status') || 'BOOKED');
  const [c] = await db.insert(customers).values({ code: 'C-' + (201 + (await cnt(customers))), name: String(fd.get('name')), phone: String(fd.get('phone')) }).returning();
  const [s] = await db.insert(sales).values({ no: 'S-' + (1001 + (await cnt(sales))), customerId: c.id, unitId: un.id, date, value: price, status }).returning();
  const dp = price * 0.2, m = (price - dp) / 24;
  await db.insert(instalments).values([{ saleId: s.id, seq: 0, label: 'Down payment', dueDate: date, amount: Math.round(dp) }, ...Array.from({ length: 24 }, (_, k) => ({ saleId: s.id, seq: k + 1, label: `Instalment ${k + 1}`, dueDate: new Date(date.getFullYear(), date.getMonth() + k + 1, 5), amount: Math.round(m) }))]);
  await db.update(units).set({ status }).where(eq(units.id, un.id)); await log(u, `${s.no}: unit ${un.code} ${status.toLowerCase()} to ${c.name} for ${tk(price)}; 25-part payment schedule created`); done();
}
async function receive(instId: string, by: string, how: string) {
  const [i] = await db.select({ i: instalments, c: customers }).from(instalments).innerJoin(sales, eq(instalments.saleId, sales.id)).innerJoin(customers, eq(sales.customerId, customers.id)).where(eq(instalments.id, instId));
  if (i.i.paidAt) throw new Error('Already received');
  await db.update(instalments).set({ paidAt: new Date() }).where(eq(instalments.id, instId));
  await post({ type: 'RECEIPT', narration: `${i.i.label}, ${i.c.name} (${how})`, createdBy: by, lines: [['1102', i.i.amount, 0], ['2201', 0, i.i.amount]] });
  return i;
}
export async function receiveInstalment(id: string, fd: FormData) { const u = await requirePerm('sales.manage'); const i = await receive(id, u.name, String(fd.get('mode') || 'bank transfer')); await log(u, `${i.i.label} received from ${i.c.name}: ${tk(i.i.amount)}`); done(); }
export async function chequeStatus(id: string, status: string) {
  const u = await requirePerm('sales.manage'); const [c] = await db.select().from(cheques).where(eq(cheques.id, id)); await db.update(cheques).set({ status }).where(eq(cheques.id, id));
  if (status === 'CLEARED') { const open = await db.select({ i: instalments }).from(instalments).innerJoin(sales, eq(instalments.saleId, sales.id)).where(and(eq(sales.customerId, c.customerId), isNull(instalments.paidAt))).orderBy(asc(instalments.dueDate)); const m = open.find(x => Math.abs(x.i.amount - c.amount) < 1) || open[0]; if (m) await receive(m.i.id, u.name, `cheque ${c.no}`); }
  await log(u, `Cheque ${c.no} ${status.toLowerCase()}`); done();
}
export async function journal(fd: FormData) {
  const u = await requirePerm('acc.manage'); const amt = Number(fd.get('amount')); if (!(amt > 0)) throw new Error('Enter an amount');
  const v = await post({ type: 'JOURNAL', narration: String(fd.get('narration')), createdBy: u.name, lines: [[String(fd.get('dr')), amt, 0], [String(fd.get('cr')), 0, amt]] }); await log(u, `Journal ${v.no} posted: ${tk(amt)}`); done();
}
export async function addEmployee(fd: FormData) { const u = await requirePerm('hr.manage'); await db.insert(employees).values({ code: 'E-' + String((await cnt(employees)) + 1).padStart(3, '0'), name: String(fd.get('name')), designation: String(fd.get('designation')), site: String(fd.get('site')), salary: Number(fd.get('salary')) }); await log(u, `Employee added: ${fd.get('name')}`); done(); }
export async function applyLeave(fd: FormData) {
  const u = await requireUser(); let [e] = await db.select().from(employees).where(eq(employees.id, String(fd.get('employeeId') || '')));
  if (!e) [e] = await db.select().from(employees).where(eq(employees.name, u.name)); if (!e) throw new Error('No employee record found for you. Check in once from the dashboard first.');
  await db.insert(leaves).values({ employeeId: e.id, type: String(fd.get('type')), fromDate: new Date(String(fd.get('from'))), toDate: new Date(String(fd.get('to'))), status: 'PENDING' }); await log(u, `Leave requested for ${e.name}`); done();
}
export async function decideLeave(id: string, ok: boolean) { const u = await requirePerm('hr.manage'); await db.update(leaves).set({ status: ok ? 'APPROVED' : 'REJECTED' }).where(eq(leaves.id, id)); await log(u, `Leave ${ok ? 'approved' : 'rejected'}`); done(); }
export async function runPayroll(fd: FormData) {
  const u = await requirePerm('hr.manage'); const month = String(fd.get('month')); const [ex] = await db.select().from(payrollRuns).where(eq(payrollRuns.month, month)); if (ex) throw new Error(`Payroll for ${month} has already been run`);
  const E = await db.select().from(employees); const site = E.filter(e => e.site !== 'Head office').reduce((a, e) => a + e.salary, 0), office = E.filter(e => e.site === 'Head office').reduce((a, e) => a + e.salary, 0);
  const ded = E.reduce((a, e) => a + (e.salary > 50000 ? e.salary * 0.05 : 0) + e.salary * 0.05, 0), gross = site + office;
  await db.insert(payrollRuns).values({ month, gross, deductions: ded, net: gross - ded, runBy: u.name });
  await post({ type: 'PAYMENT', narration: `Salaries, ${month}`, createdBy: u.name, lines: [['1301', site, 0], ['5101', office, 0], ['1102', 0, gross - ded], ['2110', 0, ded]] });
  await log(u, `Payroll for ${month} run: net ${tk(gross - ded)} for ${E.length} employees; posted to accounts`); done();
}
export async function addUser(fd: FormData) { const u = await requirePerm('admin'); await db.insert(users).values({ name: String(fd.get('name')), email: String(fd.get('email')).toLowerCase(), role: String(fd.get('role')), passwordHash: await bcrypt.hash(String(fd.get('password')), 10) }); await log(u, `User created: ${fd.get('email')} as ${fd.get('role')}`); done(); }
export async function updateUser(id: string, fd: FormData) {
  const u = await requirePerm('admin'); const set: any = { role: String(fd.get('role')), active: fd.get('active') === 'on' }; const pw = String(fd.get('password') || ''); if (pw) set.passwordHash = await bcrypt.hash(pw, 10);
  await db.update(users).set(set).where(eq(users.id, id)); await log(u, `User updated: role ${set.role}${pw ? ', password reset' : ''}${set.active ? '' : ', deactivated'}`); done();
}
