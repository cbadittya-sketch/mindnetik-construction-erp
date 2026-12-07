'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { db, boqs, bills, divisions, items, takeoffs, submissions, approvalSteps, boqVersions, changeOrders, boqComments, rateLibrary, projects } from '@/db';
import { requirePerm, requireUser } from '@/lib/auth';
import { can, ROLE_LABEL } from '@/lib/rbac';
import { log } from '@/lib/audit';
import { loadBoq, totals, rule, unitRate, snapshot, validate, toQty, factor } from '@/lib/boq';
import { templateItems } from '@/lib/template';
import { nm, cr } from '@/lib/fmt';

const num = (v: any) => (v === '' || v == null ? null : Number(v));
async function ctx(itemId: string) {
  const [r] = await db.select({ item: items, boq: boqs }).from(items).innerJoin(divisions, eq(items.divisionId, divisions.id)).innerJoin(bills, eq(divisions.billId, bills.id)).innerJoin(boqs, eq(bills.boqId, boqs.id)).where(eq(items.id, itemId));
  return r;
}
async function editable(itemId: string) {
  const u = await requirePerm('boq.edit'); const c = await ctx(itemId);
  if (c.boq.status !== 'DRAFT') throw new Error('This BOQ is locked. Use a change order.');
  return { u, ...c };
}
const nextRev = (n: number) => 'Rev ' + String.fromCharCode(65 + n);
const done = () => revalidatePath('/', 'layout');

export async function updateQtyRate(itemId: string, field: 'qty' | 'rate', value: string) {
  const { u, item, boq } = await editable(itemId); const v = Number(value) || 0;
  if (field === 'qty') { await db.update(items).set({ qty: v }).where(eq(items.id, itemId)); await log(u, `${item.code} quantity ${nm(item.qty)} → ${nm(v)}`, boq.projectId); }
  else {
    const old = unitRate(item as any);
    if (item.type !== 'MEASURED') await db.update(items).set({ fixedRate: v }).where(eq(items.id, itemId));
    else if (old > 0) { const f = v / old; await db.update(items).set({ material: item.material * f, labour: item.labour * f, equipment: item.equipment * f, subcontract: item.subcontract * f }).where(eq(items.id, itemId)); }
    else await db.update(items).set({ material: v * 0.6 / (1 + (item.wastagePct + item.leadsPct) / 100), labour: v * 0.3, equipment: v * 0.1 }).where(eq(items.id, itemId));
    await log(u, `${item.code} rate ${nm(old)} → ${nm(v)}`, boq.projectId);
  }
  done();
}

export async function saveBuildup(itemId: string, fd: FormData) {
  const { u, item, boq } = await editable(itemId);
  const lib = String(fd.get('libraryCode') || '');
  if (fd.get('apply') === 'library' && lib) {
    const [l] = await db.select().from(rateLibrary).where(eq(rateLibrary.code, lib)); if (!l) throw new Error('Library item not found');
    await db.update(items).set({ material: l.material, wastagePct: l.wastagePct, leadsPct: l.leadsPct, labour: l.labour, equipment: l.equipment, subcontract: l.subcontract, refRate: l.rate, libraryCode: l.code }).where(eq(items.id, itemId));
    await log(u, `${item.code} rate taken from library ${l.code} (${nm(l.rate)})`, boq.projectId);
  } else {
    const f = (k: string) => Number(fd.get(k)) || 0;
    await db.update(items).set({ material: f('material'), wastagePct: f('wastagePct'), leadsPct: f('leadsPct'), labour: f('labour'), equipment: f('equipment'), subcontract: f('subcontract'), fixedRate: f('fixedRate'), description: String(fd.get('description') || item.description), unit: String(fd.get('unit') || item.unit), specRef: String(fd.get('specRef') || '') || null }).where(eq(items.id, itemId));
    await log(u, `${item.code} rate build-up and details updated`, boq.projectId);
  }
  done();
}

export async function saveTakeoff(itemId: string, rowsJson: string) {
  const { u, item, boq } = await editable(itemId);
  const rows = (JSON.parse(rowsJson) as any[]).filter(r => r.description || r.length || r.width || r.height);
  await db.delete(takeoffs).where(eq(takeoffs.itemId, itemId));
  if (rows.length) {
    await db.insert(takeoffs).values(rows.map((r, k) => ({ itemId, sort: k + 1, description: r.description || `Row ${k + 1}`, nos: num(r.nos), length: num(r.length), width: num(r.width), height: num(r.height) })));
    const q = Math.round(rows.reduce((a, r) => a + toQty({ nos: num(r.nos), length: num(r.length), width: num(r.width), height: num(r.height) }), 0) * 1000) / 1000;
    await db.update(items).set({ qty: q }).where(eq(items.id, itemId));
    await log(u, `${item.code} quantity from take-off: ${nm(item.qty)} → ${nm(q)} (${rows.length} rows)`, boq.projectId);
  }
  done();
}

export async function addItem(divisionId: string, fd: FormData) {
  const u = await requirePerm('boq.edit');
  const [d] = await db.select({ div: divisions, bill: bills, boq: boqs }).from(divisions).innerJoin(bills, eq(divisions.billId, bills.id)).innerJoin(boqs, eq(bills.boqId, boqs.id)).where(eq(divisions.id, divisionId));
  if (d.boq.status !== 'DRAFT') throw new Error('BOQ is locked');
  const ex = await db.select().from(items).where(eq(items.divisionId, divisionId)); const seq = Math.max(0, ...ex.map(i => i.sort)) + 1;
  const type = String(fd.get('type') || 'MEASURED'), rate = Number(fd.get('rate')) || 0, lib = String(fd.get('libraryCode') || '');
  let rec: any = { material: rate * 0.6, labour: rate * 0.3, equipment: rate * 0.1, refRate: rate };
  if (lib) { const [l] = await db.select().from(rateLibrary).where(eq(rateLibrary.code, lib)); if (l) rec = { material: l.material, wastagePct: l.wastagePct, leadsPct: l.leadsPct, labour: l.labour, equipment: l.equipment, subcontract: l.subcontract, refRate: l.rate, libraryCode: l.code, description: l.description, unit: l.unit }; }
  if (type !== 'MEASURED') rec = { fixedRate: rate, refRate: rate };
  const code = `${d.bill.no}.${String(d.div.no).padStart(2, '0')}.${String(seq).padStart(3, '0')}`;
  await db.insert(items).values({ divisionId, code, sort: seq, subDivision: String(fd.get('subDivision') || 'General'), type, qty: Number(fd.get('qty')) || 0, ...rec, description: String(fd.get('description') || rec.description || 'New item'), unit: String(fd.get('unit') || rec.unit || 'm²') } as any);
  await log(u, `Added item ${code}`, d.boq.projectId); done();
}

export async function deleteItem(itemId: string) { const { u, item, boq } = await editable(itemId); await db.delete(items).where(eq(items.id, itemId)); await log(u, `Deleted item ${item.code}: ${item.description}`, boq.projectId); done(); }

export async function setMarkups(boqId: string, fd: FormData) {
  const u = await requirePerm('boq.edit'); const [b] = await db.select().from(boqs).where(eq(boqs.id, boqId)); if (b.status !== 'DRAFT') throw new Error('BOQ is locked');
  const v = { ohPct: Number(fd.get('ohPct')), ctPct: Number(fd.get('ctPct')), pfPct: Number(fd.get('pfPct')), vatPct: Number(fd.get('vatPct')) };
  await db.update(boqs).set(v).where(eq(boqs.id, boqId)); await log(u, `Markups set: overhead ${v.ohPct}%, contingency ${v.ctPct}%, profit ${v.pfPct}%, VAT ${v.vatPct}%`, b.projectId); done();
}

export async function importQuantities(projectId: string, fd: FormData) {
  const u = await requirePerm('boq.edit'); const t = await loadBoq(projectId); if (!t || t.status !== 'DRAFT') throw new Error('BOQ is locked');
  const map = new Map(t.bills.flatMap(b => b.divisions.flatMap(d => d.items)).map(i => [i.code, i])); let n = 0; const bad: string[] = [];
  for (const line of String(fd.get('text') || '').split(/\r?\n/)) { const [c, q] = line.split(/[\t,;]+/).map(x => x.trim()); if (!c) continue; const i = map.get(c); if (i && q !== '' && !isNaN(Number(q))) { await db.update(items).set({ qty: Number(q) }).where(eq(items.id, i.id)); await db.delete(takeoffs).where(eq(takeoffs.itemId, i.id)); n++; } else bad.push(c); }
  await log(u, `Imported quantities for ${n} items${bad.length ? `, ${bad.length} codes not found` : ''}`, projectId); done();
  redirect(`/boq/${projectId}?imported=${n}&bad=${encodeURIComponent(bad.slice(0, 10).join(', '))}`);
}

export async function submitBoq(projectId: string) {
  const u = await requirePerm('boq.submit'); const t = await loadBoq(projectId); const [p] = await db.select().from(projects).where(eq(projects.id, projectId));
  if (!t || t.status !== 'DRAFT') throw new Error('Only a draft can be submitted');
  const errs = validate(t, p.budget).filter(f => f.sev === 'Error'); if (errs.length) throw new Error(`${errs.length} validation errors must be fixed first`);
  const v = totals(t).contract; const yr = new Date().getFullYear(); const [{ n }] = await db.select({ n: sql<number>`coalesce(max(substring(${submissions.no} from '[0-9]+$')::int),0)` }).from(submissions).where(sql`${submissions.no} like ${'BQS-' + yr + '-%'}`);
  const no = `BQS-${yr}-${String(Number(n) + 1).padStart(3, '0')}`;
  const [s] = await db.insert(submissions).values({ no, boqId: t.id, revision: t.revision, value: v, submittedBy: u.name, status: 'SUBMITTED' }).returning();
  await db.insert(approvalSteps).values(rule(v).chain.map((role, k) => ({ submissionId: s.id, seq: k + 1, role, status: k ? 'WAITING' : 'PENDING', pendingSince: k ? null : new Date() })));
  await db.update(boqs).set({ status: 'SUBMITTED' }).where(eq(boqs.id, t.id));
  await log(u, `${no} submitted for approval (${cr(v)}, rule ${rule(v).text})`, projectId); done();
}

async function pendingStep(no: string) {
  const [s] = await db.select().from(submissions).where(eq(submissions.no, no));
  const steps = await db.select().from(approvalSteps).where(eq(approvalSteps.submissionId, s.id)).orderBy(asc(approvalSteps.seq));
  const st = steps.find(x => x.status === 'PENDING'); const [b] = await db.select().from(boqs).where(eq(boqs.id, s.boqId));
  return { s, steps, st, b };
}

export async function approveSubmission(no: string, fd: FormData) {
  const u = await requireUser(); const { s, steps, st, b } = await pendingStep(no);
  if (!st) throw new Error('Nothing is waiting for approval'); if (u.role !== st.role && u.role !== 'ADMIN') throw new Error(`Only the ${ROLE_LABEL[st.role]} can approve this step`);
  const comment = String(fd.get('comment') || '') || null;
  await db.update(approvalSteps).set({ status: 'APPROVED', approver: u.role === 'ADMIN' ? `${u.name}, for ${ROLE_LABEL[st.role]}` : u.name, actedAt: new Date(), comment }).where(eq(approvalSteps.id, st.id));
  const next = steps.find(x => x.seq === st.seq + 1);
  if (next) {
    await db.update(approvalSteps).set({ status: 'PENDING', pendingSince: new Date() }).where(eq(approvalSteps.id, next.id));
    await db.update(submissions).set({ status: 'UNDER_REVIEW' }).where(eq(submissions.id, s.id)); await db.update(boqs).set({ status: 'UNDER_REVIEW' }).where(eq(boqs.id, b.id));
    await log(u, `${no} approved by ${ROLE_LABEL[st.role]}, now with ${ROLE_LABEL[next.role]}`, b.projectId);
  } else {
    const vs = await db.select().from(boqVersions).where(eq(boqVersions.boqId, b.id)); const rev = nextRev(vs.length);
    const t = (await loadBoq(b.projectId))!;
    await db.insert(boqVersions).values({ boqId: b.id, revision: rev, approvedBy: u.name, total: totals(t).contract, reason: vs.length ? `Re-approval of ${s.no}` : 'Initial baseline', snapshot: snapshot(t) });
    await db.update(submissions).set({ status: 'APPROVED', revision: rev }).where(eq(submissions.id, s.id)); await db.update(boqs).set({ status: 'APPROVED', revision: rev }).where(eq(boqs.id, b.id));
    await log(u, `${no} fully approved. BOQ locked as ${rev}`, b.projectId);
  }
  done();
}

export async function returnSubmission(no: string, fd: FormData) {
  const u = await requireUser(); const { s, steps, st, b } = await pendingStep(no);
  if (!st) throw new Error('Nothing is waiting'); if (u.role !== st.role && u.role !== 'ADMIN') throw new Error(`Only the ${ROLE_LABEL[st.role]} can act on this step`);
  const comment = String(fd.get('comment') || '').trim(); if (!comment) throw new Error('Please say why it is being returned');
  await db.update(approvalSteps).set({ status: 'RETURNED', approver: u.name, actedAt: new Date(), comment }).where(eq(approvalSteps.id, st.id));
  for (const x of steps.filter(x => x.seq > st.seq)) await db.update(approvalSteps).set({ status: 'NOT_REACHED' }).where(eq(approvalSteps.id, x.id));
  const m = /Draft (\d+)/.exec(b.revision); const rev = m ? `Draft ${Number(m[1]) + 1}` : 'Draft 2';
  await db.update(submissions).set({ status: 'RETURNED' }).where(eq(submissions.id, s.id)); await db.update(boqs).set({ status: 'DRAFT', revision: rev }).where(eq(boqs.id, b.id));
  await db.insert(boqComments).values({ boqId: b.id, author: `${u.name} (${ROLE_LABEL[u.role]})`, text: comment });
  await log(u, `${no} returned to estimator: ${comment}`, b.projectId); done();
}

export async function releaseBill(billId: string, on: boolean) {
  const u = await requirePerm('phase.release'); const [x] = await db.select({ bill: bills, boq: boqs }).from(bills).innerJoin(boqs, eq(bills.boqId, boqs.id)).where(eq(bills.id, billId));
  if (x.boq.status !== 'APPROVED') throw new Error('Only an approved BOQ can be released for spending');
  await db.update(bills).set({ released: on }).where(eq(bills.id, billId)); await log(u, `Bill ${x.bill.no} ${x.bill.name} ${on ? 'released' : 'closed'} for spending`, x.boq.projectId); done();
}

export async function raiseChange(projectId: string, fd: FormData) {
  const u = await requirePerm('co.raise'); const t = await loadBoq(projectId); if (!t || t.status !== 'APPROVED') throw new Error('Change orders apply to an approved BOQ');
  const id = String(fd.get('itemId')); const c = await ctx(id); const r = unitRate(c.item as any);
  const newQty = fd.get('newQty') === '' ? c.item.qty : Number(fd.get('newQty')); const newRate = fd.get('newRate') === '' ? r : Number(fd.get('newRate'));
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(changeOrders).where(eq(changeOrders.boqId, t.id));
  const [p] = await db.select().from(projects).where(eq(projects.id, projectId));
  const no = `CO-${p.code}-${String(n + 1).padStart(3, '0')}`;
  await db.insert(changeOrders).values({ no, boqId: t.id, itemId: id, itemCode: c.item.code, itemDesc: c.item.description, oldQty: c.item.qty, newQty, oldRate: r, newRate, reason: `${fd.get('kind')}: ${fd.get('reason') || ''}`.trim(), status: 'PENDING', raisedBy: u.name });
  await log(u, `${no} raised for ${c.item.code}`, projectId); done();
}

export async function decideChange(id: string, approve: boolean) {
  const u = await requireUser(); const [c] = await db.select().from(changeOrders).where(eq(changeOrders.id, id)); const [b] = await db.select().from(boqs).where(eq(boqs.id, c.boqId));
  const delta = (c.newQty * c.newRate - c.oldQty * c.oldRate) * factor(b);
  const needFin = Math.abs(delta) > 5e6;
  if (c.status === 'PENDING' && !can(u.role, 'co.approve')) throw new Error('Only the Project Manager can decide this');
  if (c.status === 'PENDING_FINANCE' && !['FINANCE_CONTROLLER', 'ADMIN'].includes(u.role)) throw new Error('Only the Finance Controller can decide this');
  if (!approve) { await db.update(changeOrders).set({ status: 'REJECTED', decidedBy: u.name, decidedAt: new Date() }).where(eq(changeOrders.id, id)); await log(u, `${c.no} rejected`, b.projectId); return done(); }
  if (c.status === 'PENDING' && needFin) { await db.update(changeOrders).set({ status: 'PENDING_FINANCE' }).where(eq(changeOrders.id, id)); await log(u, `${c.no} approved by Project Manager, over Tk 50 lakh so sent to Finance`, b.projectId); return done(); }
  const [it] = await db.select().from(items).where(eq(items.id, c.itemId)); const r = unitRate(it as any);
  const upd: any = { qty: c.newQty };
  if (Math.abs(c.newRate - r) > 0.001) { if (it.type !== 'MEASURED') upd.fixedRate = c.newRate; else { const f = r > 0 ? c.newRate / r : 1; Object.assign(upd, { material: it.material * f, labour: it.labour * f, equipment: it.equipment * f, subcontract: it.subcontract * f }); } }
  await db.update(items).set(upd).where(eq(items.id, c.itemId));
  const vs = await db.select().from(boqVersions).where(eq(boqVersions.boqId, b.id)); const rev = nextRev(vs.length); const t = (await loadBoq(b.projectId))!;
  await db.insert(boqVersions).values({ boqId: b.id, revision: rev, approvedBy: u.name, total: totals(t).contract, reason: `${c.no}: ${c.reason}`, snapshot: snapshot(t) });
  await db.update(boqs).set({ revision: rev }).where(eq(boqs.id, b.id));
  await db.update(changeOrders).set({ status: 'APPROVED', decidedBy: u.name, decidedAt: new Date() }).where(eq(changeOrders.id, id));
  await log(u, `${c.no} approved. BOQ is now ${rev}`, b.projectId); done();
}

export async function addComment(boqId: string, fd: FormData) { const u = await requireUser(); const text = String(fd.get('text') || '').trim(); if (!text) return; await db.insert(boqComments).values({ boqId, author: `${u.name} (${ROLE_LABEL[u.role]})`, text }); done(); }

export async function importLibrary(fd: FormData) {
  const u = await requirePerm('rates.manage'); const source = String(fd.get('source') || 'Imported schedule'); let n = 0;
  for (const line of String(fd.get('text') || '').split(/\r?\n/)) {
    const c = line.split(/\t|,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(x => x.trim().replace(/^"|"$/g, '')); if (c.length < 4 || isNaN(Number(c[3]))) continue;
    const [code, description, unit, rate, trade = 'General'] = c; const r = Number(rate);
    await db.insert(rateLibrary).values({ code, source, trade, description, unit, rate: r, material: r * 0.6, labour: r * 0.3, equipment: r * 0.1 }).onConflictDoUpdate({ target: rateLibrary.code, set: { description, unit, rate: r, source } }); n++;
  }
  await log(u, `Rate library: ${n} rows imported from ${source}`); done(); redirect(`/rates?imported=${n}`);
}

export async function createProject(fd: FormData) {
  const u = await requirePerm('boq.edit');
  const code = String(fd.get('code')).toUpperCase().slice(0, 5), gfa = Number(fd.get('gfa')), floors = Number(fd.get('floors'));
  const [p] = await db.insert(projects).values({ code, name: String(fd.get('name')), location: String(fd.get('location')), floors, gfa, budget: Number(fd.get('budget')) * 1e7, startDate: new Date(String(fd.get('start'))), endDate: new Date(String(fd.get('end'))) }).returning();
  const [b] = await db.insert(boqs).values({ projectId: p.id }).returning();
  const rows = templateItems(gfa, floors); const bm = new Map<number, string>(), dm = new Map<string, string>();
  const lib = new Map((await db.select().from(rateLibrary)).map(l => [l.description, l.code]));
  for (const r of rows) { if (!bm.has(r.bill.no)) { const [x] = await db.insert(bills).values({ boqId: b.id, no: r.bill.no, name: r.bill.name, phase: r.bill.phase }).returning(); bm.set(r.bill.no, x.id); } const k = r.bill.no + '.' + r.division.no; if (!dm.has(k)) { const [x] = await db.insert(divisions).values({ billId: bm.get(r.bill.no)!, no: r.division.no, name: r.division.name }).returning(); dm.set(k, x.id); } }
  const vals = rows.map(r => ({ ...r.item, divisionId: dm.get(r.bill.no + '.' + r.division.no)!, libraryCode: lib.get(r.item.description.replace(/, (ground|\d+(st|nd|rd|th)) floor$/i, '')) || null }));
  for (let i = 0; i < vals.length; i += 200) await db.insert(items).values(vals.slice(i, i + 200));
  await log(u, `Project ${p.name} created with a ${rows.length}-item BOQ from the residential template`, p.id); done(); redirect(`/boq/${p.id}`);
}
