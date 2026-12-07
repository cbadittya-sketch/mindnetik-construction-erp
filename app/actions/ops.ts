'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { and, eq, inArray, notInArray, sql } from 'drizzle-orm';
import { db, items, divisions, bills, boqs, projects, requisitions, purchaseOrders, goodsReceipts, vendorBills, vendorPayments, vendors, stockIssues, measurements, raBills, rfqs, rfqLines, bids, workOrders } from '@/db';
import { requirePerm, requireUser, currentProject } from '@/lib/auth';
import { log } from '@/lib/audit';
import { post } from '@/lib/posting';
import { loadBoq, allItems, unitRate, factor } from '@/lib/boq';
import { nm, tk } from '@/lib/fmt';

const done = () => revalidatePath('/', 'layout');
const cnt = async (t: any) => (await db.select({ n: sql<number>`count(*)::int` }).from(t))[0].n;
const pad = (n: number, w = 4) => String(n).padStart(w, '0');
async function itemCtx(itemId: string) {
  const [r] = await db.select({ i: items, b: bills, boq: boqs }).from(items).innerJoin(divisions, eq(items.divisionId, divisions.id)).innerJoin(bills, eq(divisions.billId, bills.id)).innerJoin(boqs, eq(bills.boqId, boqs.id)).where(eq(items.id, itemId)); return r;
}
const committed = async (itemId: string) => (await db.select().from(requisitions).where(and(eq(requisitions.itemId, itemId), notInArray(requisitions.status, ['REJECTED', 'BLOCKED'])))).reduce((a, r) => a + r.qty, 0);

export async function raiseRequisition(fd: FormData) {
  const u = await requirePerm('req.raise'); const { project } = await currentProject(); const itemId = String(fd.get('itemId')), qty = Number(fd.get('qty'));
  if (!(qty > 0)) throw new Error('Enter a quantity');
  const { i, b, boq } = await itemCtx(itemId); const c = await committed(itemId); let status = 'PENDING', note: string | null = null;
  if (boq.status !== 'APPROVED') { status = 'BLOCKED'; note = 'Hard stop: this project has no approved BOQ baseline.'; }
  else if (!b.released) { status = 'BLOCKED'; note = `Hard stop: Bill ${b.no} (${b.name}) is not released for spending. Ask the Project Manager to release it.`; }
  else if (c + qty > i.qty) { status = 'BLOCKED'; note = `Hard stop: exceeds the BOQ balance by ${nm(c + qty - i.qty)} ${i.unit} (BOQ ${nm(i.qty)}, already committed ${nm(c)}). Raise a change order first.`; }
  else if ((c + qty) / i.qty >= 0.8) note = `Alert: ${Math.round((c + qty) / i.qty * 100)}% of the BOQ quantity is now committed.`;
  const no = 'RQN-' + pad((await cnt(requisitions)) + 1);
  await db.insert(requisitions).values({ no, projectId: project.id, itemId, qty, purpose: String(fd.get('purpose') || 'Site requirement'), status, note, raisedBy: u.name });
  await log(u, `${no} raised for ${i.code}: ${status.toLowerCase()}${note ? ' · ' + note : ''}`, project.id); done();
}
export async function decideRequisition(id: string, approve: boolean) {
  const u = await requirePerm('req.approve'); const [r] = await db.select().from(requisitions).where(eq(requisitions.id, id)); if (r.status !== 'PENDING') throw new Error('Already decided');
  await db.update(requisitions).set({ status: approve ? 'APPROVED' : 'REJECTED' }).where(eq(requisitions.id, id)); await log(u, `${r.no} ${approve ? 'approved' : 'rejected'}`, r.projectId); done();
}
export async function createPO(fd: FormData) {
  const u = await requirePerm('po.manage'); const reqId = String(fd.get('requisitionId') || '') || null; const no = 'PO-' + pad((await cnt(purchaseOrders)) + 1);
  let projectId = String(fd.get('projectId') || ''), material = String(fd.get('material') || ''), unit = String(fd.get('unit') || ''), qty = Number(fd.get('qty'));
  if (reqId) { const [r] = await db.select().from(requisitions).where(eq(requisitions.id, reqId)); if (r.status !== 'APPROVED') throw new Error('Requisition must be approved first'); const [i] = await db.select().from(items).where(eq(items.id, r.itemId)); projectId = r.projectId; qty = r.qty; unit = i.unit; material = material || i.description.slice(0, 60); await db.update(requisitions).set({ status: 'ORDERED' }).where(eq(requisitions.id, reqId)); }
  if (!projectId) projectId = (await currentProject()).project.id;
  await db.insert(purchaseOrders).values({ no, projectId, vendorId: String(fd.get('vendorId')), requisitionId: reqId, material, unit, qty, rate: Number(fd.get('rate')), status: 'ORDERED' });
  await log(u, `${no} issued${reqId ? ' from requisition' : ''}: ${material}, ${nm(qty)} ${unit}`, projectId); done();
}
export async function receiveGoods(poId: string, fd: FormData) {
  const u = await requirePerm('grn.create'); const [po] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, poId)); const qty = Number(fd.get('qty'));
  const got = (await db.select().from(goodsReceipts).where(eq(goodsReceipts.poId, poId))).reduce((a, g) => a + g.qty, 0);
  if (!(qty > 0) || got + qty > po.qty * 1.02) throw new Error(`You can receive up to ${nm(po.qty - got)} ${po.unit}`);
  const no = 'GRN-' + pad((await cnt(goodsReceipts)) + 1); await db.insert(goodsReceipts).values({ no, poId, qty, receivedBy: u.name });
  await db.update(purchaseOrders).set({ status: got + qty >= po.qty ? 'RECEIVED' : 'PART_RECEIVED' }).where(eq(purchaseOrders.id, poId)); await log(u, `${no}: ${nm(qty)} ${po.unit} received against ${po.no}`, po.projectId); done();
}
export async function billPO(poId: string) {
  const u = await requirePerm('bill.manage'); const [po] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, poId));
  const got = (await db.select().from(goodsReceipts).where(eq(goodsReceipts.poId, poId))).reduce((a, g) => a + g.qty, 0); const billed = (await db.select().from(vendorBills).where(eq(vendorBills.poId, poId))).reduce((a, x) => a + x.amount, 0);
  const amount = Math.round(got * po.rate - billed); if (amount <= 0) throw new Error('Nothing received that is not already billed'); const ded = Math.round(amount * 0.1);
  const no = 'VB-' + pad((await cnt(vendorBills)) + 1); await db.insert(vendorBills).values({ no, poId, vendorId: po.vendorId, amount, deduction: ded, status: 'UNPAID' });
  await post({ type: 'JOURNAL', narration: `Vendor bill ${no} against ${po.no}`, projectId: po.projectId, createdBy: u.name, lines: [['1301', amount, 0], ['2101', 0, amount - ded], ['2105', 0, ded]] });
  await log(u, `${no} entered for ${tk(amount)} (VAT and AIT deducted ${tk(ded)}) and posted to accounts`, po.projectId); done();
}
export async function payBill(billId: string, fd: FormData) {
  const u = await requirePerm('pay.manage'); const [b] = await db.select().from(vendorBills).where(eq(vendorBills.id, billId)); if (b.status === 'PAID') throw new Error('Already paid');
  const [po] = await db.select().from(purchaseOrders).where(eq(purchaseOrders.id, b.poId)); const amt = b.amount - b.deduction; const no = 'VP-' + pad((await cnt(vendorPayments)) + 1);
  await db.insert(vendorPayments).values({ no, billId, amount: amt, mode: String(fd.get('mode') || 'Bank transfer') }); await db.update(vendorBills).set({ status: 'PAID' }).where(eq(vendorBills.id, billId));
  await post({ type: 'PAYMENT', narration: `Payment for ${b.no}`, projectId: po.projectId, createdBy: u.name, lines: [['2101', amt, 0], ['1102', 0, amt]] });
  await log(u, `${no}: paid ${tk(amt)} for ${b.no}`, po.projectId); done();
}
export async function issueStock(fd: FormData) {
  const u = await requirePerm('grn.create'); const { project } = await currentProject(); const qty = Number(fd.get('qty')), material = String(fd.get('material'));
  await db.insert(stockIssues).values({ projectId: project.id, material, qty, issuedBy: u.name }); await log(u, `Issued ${nm(qty)} of ${material} from store`, project.id); done();
}
export async function addVendor(fd: FormData) { const u = await requirePerm('po.manage'); await db.insert(vendors).values({ name: String(fd.get('name')), category: String(fd.get('category')), phone: String(fd.get('phone')) }); await log(u, `Vendor added: ${fd.get('name')}`); done(); }

export async function recordMeasurement(fd: FormData) {
  const u = await requirePerm('mb.create'); const { project } = await currentProject(); const itemId = String(fd.get('itemId'));
  const n = (k: string) => (fd.get(k) === '' || fd.get(k) == null ? null : Number(fd.get(k)));
  const dims = { nos: n('nos'), length: n('length'), width: n('width'), height: n('height') }; const qty = Math.round((dims.nos ?? 1) * (dims.length ?? 1) * (dims.width ?? 1) * (dims.height ?? 1) * 1000) / 1000;
  const work = new Date(String(fd.get('workDate')) + ':00+06:00'); const age = (Date.now() - work.getTime()) / 36e5;
  if (isNaN(age) || age < -0.5) throw new Error('Work date cannot be in the future');
  if (age > 48) throw new Error('Measurement refused: work was done more than 48 hours ago. Late entries need Project Manager approval outside the system.');
  const photo = fd.get('photo') as File | null; if (!photo || !photo.size) throw new Error('A site photo is required for every measurement');
  if (photo.size > 2.5e6 || !photo.type.startsWith('image/')) throw new Error('Photo must be an image under 2.5 MB');
  const { i, boq } = await itemCtx(itemId); if (boq.status !== 'APPROVED') throw new Error('Site measurement needs an approved BOQ');
  const pend = (await db.select().from(measurements).where(and(eq(measurements.itemId, itemId), eq(measurements.status, 'SUBMITTED')))).reduce((a, m) => a + m.qty, 0);
  if (i.executedQty + pend + qty > i.qty) throw new Error(`Refused: ${nm(qty)} ${i.unit} would take ${i.code} above its BOQ quantity of ${nm(i.qty)} (already ${nm(i.executedQty + pend)}). Raise a change order first.`);
  const no = 'MB-' + pad((await cnt(measurements)) + 1);
  await db.insert(measurements).values({ no, projectId: project.id, itemId, location: String(fd.get('location') || ''), ...dims, qty, workDate: work, recordedBy: u.name, status: 'SUBMITTED', photo: Buffer.from(await photo.arrayBuffer()), photoType: photo.type });
  await log(u, `${no} submitted for ${i.code}: ${nm(qty)} ${i.unit}`, project.id); done();
}
export async function decideMeasurement(id: string, ok: boolean) {
  const u = await requirePerm('mb.verify'); const [m] = await db.select().from(measurements).where(eq(measurements.id, id)); if (m.status !== 'SUBMITTED') throw new Error('Already decided');
  await db.update(measurements).set({ status: ok ? 'VERIFIED' : 'REJECTED', verifiedBy: u.name }).where(eq(measurements.id, id));
  if (ok) await db.update(items).set({ executedQty: sql`${items.executedQty} + ${m.qty}` }).where(eq(items.id, m.itemId));
  await log(u, `${m.no} ${ok ? 'verified jointly; progress updated' : 'rejected'}`, m.projectId); done();
}

export async function certifyRa() {
  const u = await requirePerm('ra.certify'); const { project } = await currentProject(); const b = (await loadBoq(project.id))!;
  const cum = allItems(b).reduce((a, i) => a + i.executedQty * unitRate(i), 0) * factor(b); const prev = (await db.select().from(raBills).where(eq(raBills.projectId, project.id))).reduce((a, r) => a + r.gross, 0);
  const g = cum - prev; if (g < 1000) throw new Error('No new verified work to bill'); const ret = g * 0.05, adv = g * 0.1, ait = g * 0.05, net = g - ret - adv - ait;
  const n = (await db.select().from(raBills).where(eq(raBills.projectId, project.id))).length + 1; const no = 'RA-' + String(n).padStart(2, '0');
  await db.insert(raBills).values({ no, projectId: project.id, gross: g, retention: ret, advance: adv, ait, net, certifiedBy: u.name });
  await post({ type: 'JOURNAL', narration: `${no} certified, ${project.name}`, projectId: project.id, createdBy: u.name, lines: [['1210', net, 0], ['1220', ret, 0], ['2210', adv, 0], ['1230', ait, 0], ['4101', 0, g]] });
  await log(u, `${no} certified: gross ${tk(g)}, net ${tk(net)}; posted to accounts`, project.id); done();
}
export async function receiveRa(id: string) {
  const u = await requirePerm('acc.manage'); const [r] = await db.select().from(raBills).where(eq(raBills.id, id)); if (r.paidAt) throw new Error('Already received');
  await db.update(raBills).set({ paidAt: new Date() }).where(eq(raBills.id, id)); await post({ type: 'RECEIPT', narration: `Payment received against ${r.no}`, projectId: r.projectId, createdBy: u.name, lines: [['1102', r.net, 0], ['1210', 0, r.net]] });
  await log(u, `Client payment for ${r.no} received: ${tk(r.net)}`, r.projectId); done();
}

export async function createRfq(fd: FormData) {
  const u = await requirePerm('po.manage'); const { project } = await currentProject(); const ids = fd.getAll('itemIds').map(String); if (!ids.length) throw new Error('Pick at least one BOQ item');
  const no = 'RFQ-' + pad((await cnt(rfqs)) + 1); const [r] = await db.insert(rfqs).values({ no, projectId: project.id, title: String(fd.get('title') || 'Subcontract package'), status: 'OPEN' }).returning();
  const its = await db.select().from(items).where(inArray(items.id, ids)); await db.insert(rfqLines).values(its.map(i => ({ rfqId: r.id, itemId: i.id, qty: Math.max(0, i.qty - i.executedQty) })));
  await log(u, `${no} created from ${its.length} BOQ lines`, project.id); done(); redirect(`/subcontracts?r=${no}`);
}
export async function addBid(rfqId: string, fd: FormData) {
  const u = await requirePerm('po.manage'); const lines = await db.select().from(rfqLines).where(eq(rfqLines.rfqId, rfqId)); const vendorId = String(fd.get('vendorId'));
  await db.delete(bids).where(and(eq(bids.rfqId, rfqId), eq(bids.vendorId, vendorId)));
  await db.insert(bids).values(lines.map(l => ({ rfqId, lineId: l.id, vendorId, rate: Number(fd.get('rate_' + l.id)) || 0 }))); const [r] = await db.select().from(rfqs).where(eq(rfqs.id, rfqId));
  await log(u, `Bid recorded on ${r.no}`, r.projectId); done();
}
export async function awardRfq(rfqId: string, vendorId: string) {
  const u = await requirePerm('po.manage'); const [r] = await db.select().from(rfqs).where(eq(rfqs.id, rfqId)); if (r.status !== 'OPEN') throw new Error('Already awarded');
  const lines = await db.select().from(rfqLines).where(eq(rfqLines.rfqId, rfqId)); const bs = await db.select().from(bids).where(and(eq(bids.rfqId, rfqId), eq(bids.vendorId, vendorId)));
  const value = lines.reduce((a, l) => a + l.qty * (bs.find(b => b.lineId === l.id)?.rate || 0), 0); const no = 'WO-' + pad((await cnt(workOrders)) + 1);
  await db.insert(workOrders).values({ no, rfqId, vendorId, value }); await db.update(rfqs).set({ status: 'AWARDED' }).where(eq(rfqs.id, rfqId));
  const [v] = await db.select().from(vendors).where(eq(vendors.id, vendorId)); await log(u, `${r.no} awarded to ${v.name}: ${no}, ${tk(value)}`, r.projectId); done();
}
