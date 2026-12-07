import { and, eq, inArray, isNull } from 'drizzle-orm';
import { db, approvalSteps, submissions, boqs, projects, changeOrders, requisitions, measurements, leaves, employees, vendorBills, purchaseOrders, items } from '@/db';
import { can } from './rbac';
export type QItem = { title: string; sub: string; href: string; kind: string };
export async function queue(u: { role: string }): Promise<QItem[]> {
  const q: QItem[] = []; const admin = u.role === 'ADMIN';
  const steps = await db.select({ no: submissions.no, role: approvalSteps.role, since: approvalSteps.pendingSince, value: submissions.value, pname: projects.name }).from(approvalSteps)
    .innerJoin(submissions, eq(approvalSteps.submissionId, submissions.id)).innerJoin(boqs, eq(submissions.boqId, boqs.id)).innerJoin(projects, eq(boqs.projectId, projects.id))
    .where(eq(approvalSteps.status, 'PENDING'));
  steps.filter(s => admin || s.role === u.role).forEach(s => q.push({ kind: 'BOQ approval', title: `Approve BOQ ${s.no}, ${s.pname}`, sub: `Tk ${(s.value / 1e7).toFixed(2)} Cr`, href: `/boq/submissions?s=${s.no}` }));
  if (can(u.role, 'co.approve')) (await db.select().from(changeOrders).where(eq(changeOrders.status, 'PENDING'))).forEach(c => q.push({ kind: 'Change order', title: `${c.no}: ${c.itemCode}`, sub: c.reason, href: '/boq/changes' }));
  if (u.role === 'FINANCE_CONTROLLER' || admin) (await db.select().from(changeOrders).where(eq(changeOrders.status, 'PENDING_FINANCE'))).forEach(c => q.push({ kind: 'Change order', title: `${c.no}: ${c.itemCode} (over Tk 50 lakh)`, sub: c.reason, href: '/boq/changes' }));
  if (can(u.role, 'req.approve')) (await db.select().from(requisitions).where(eq(requisitions.status, 'PENDING'))).forEach(r => q.push({ kind: 'Requisition', title: `${r.no}: ${r.purpose}`, sub: 'Waiting for approval', href: '/procurement/requisitions' }));
  if (can(u.role, 'po.manage')) { const rs = await db.select().from(requisitions).where(eq(requisitions.status, 'APPROVED')); rs.forEach(r => q.push({ kind: 'Purchase order', title: `Create PO for ${r.no}`, sub: r.purpose, href: '/procurement/requisitions' })); }
  if (can(u.role, 'mb.verify')) (await db.select({ no: measurements.no, loc: measurements.location, code: items.code }).from(measurements).innerJoin(items, eq(measurements.itemId, items.id)).where(eq(measurements.status, 'SUBMITTED'))).forEach(m => q.push({ kind: 'Measurement', title: `Verify ${m.no}: item ${m.code}`, sub: m.loc, href: '/site' }));
  if (can(u.role, 'hr.manage')) (await db.select({ n: employees.name, t: leaves.type }).from(leaves).innerJoin(employees, eq(leaves.employeeId, employees.id)).where(eq(leaves.status, 'PENDING'))).forEach(l => q.push({ kind: 'Leave', title: `${l.t} leave: ${l.n}`, sub: 'Waiting for approval', href: '/hr/leave' }));
  if (can(u.role, 'pay.manage')) { const n = (await db.select().from(vendorBills).where(eq(vendorBills.status, 'UNPAID'))).length; if (n) q.push({ kind: 'Payment', title: `${n} vendor bills to pay`, sub: 'Vendor bills', href: '/procurement/bills' }); }
  return q;
}
