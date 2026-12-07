import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { sql, eq } from 'drizzle-orm';
import { db } from './index';
import * as T from './schema';
import { templateItems } from '../lib/template';
import { ACCOUNTS, post } from '../lib/posting';
import { loadBoq, totals, snapshot, rule, unitRate, allItems } from '../lib/boq';

let s = 20261206;
const R = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pk = <X,>(a: X[]) => a[Math.floor(R() * a.length)];
const ri = (a: number, b: number) => a + Math.floor(R() * (b - a + 1));
const NOW = new Date(); const DAY = 864e5; const ago = (d: number) => new Date(NOW.getTime() - d * DAY);
const FN = ['Rafiq', 'Shamima', 'Imran', 'Farhana', 'Mahmudul', 'Nusrat', 'Arif', 'Tanvir', 'Sabbir', 'Nabila', 'Rezaul', 'Sharmin', 'Kamrul', 'Tasnim', 'Habibur', 'Ayesha', 'Mizanur', 'Sadia', 'Jahid', 'Fahmida', 'Anisur', 'Laila', 'Towhid', 'Moushumi', 'Zahid', 'Nasrin', 'Saiful', 'Dilruba', 'Masud', 'Rokeya', 'Asif', 'Tahmina', 'Shahriar', 'Parvin'];
const LN = ['Hasan', 'Akter', 'Chowdhury', 'Rahman', 'Karim', 'Jahan', 'Billah', 'Ahmed', 'Islam', 'Hossain', 'Uddin', 'Sultana', 'Khan', 'Begum', 'Haque', 'Alam', 'Siddiqui', 'Talukder', 'Sarkar', 'Bhuiyan', 'Das', 'Roy'];
const person = () => pk(FN) + ' ' + pk(LN);
const phone = () => `01${ri(3, 9)}${ri(10000000, 99999999)}`;

const USERS: [string, string, string][] = [
  ['Rumana Sultana', 'estimator@demo.mindnetik.com', 'ESTIMATOR'], ['Tahsin Ahmed', 'pm@demo.mindnetik.com', 'PROJECT_MANAGER'],
  ['Nadia Islam', 'finance@demo.mindnetik.com', 'FINANCE_CONTROLLER'], ['Kamrul Hasan', 'director@demo.mindnetik.com', 'DIRECTOR'],
  ['Sajid Karim', 'procurement@demo.mindnetik.com', 'PROCUREMENT_OFFICER'], ['Mehedi Hasan', 'site@demo.mindnetik.com', 'SITE_ENGINEER'],
  ['Nabila Ferdous', 'sales@demo.mindnetik.com', 'SALES_MANAGER'], ['Rakibul Islam', 'accounts@demo.mindnetik.com', 'ACCOUNTANT'],
  ['Sumaiya Khan', 'hr@demo.mindnetik.com', 'HR_OFFICER'], ['Demo Admin', 'admin@demo.mindnetik.com', 'ADMIN'],
];

async function makeBoq(projectId: string, gfa: number, floors: number, status: string, revision: string) {
  const [boq] = await db.insert(T.boqs).values({ projectId, status, revision }).returning();
  const rows = templateItems(gfa, floors); const billIds = new Map<number, string>(); const divIds = new Map<string, string>();
  for (const r of rows) {
    if (!billIds.has(r.bill.no)) { const [b] = await db.insert(T.bills).values({ boqId: boq.id, no: r.bill.no, name: r.bill.name, phase: r.bill.phase }).returning(); billIds.set(r.bill.no, b.id); }
    const dk = r.bill.no + '.' + r.division.no;
    if (!divIds.has(dk)) { const [d] = await db.insert(T.divisions).values({ billId: billIds.get(r.bill.no)!, no: r.division.no, name: r.division.name }).returning(); divIds.set(dk, d.id); }
  }
  const lib = new Map<string, string>();
  (await db.select().from(T.rateLibrary)).forEach(l => lib.set(l.description, l.code));
  const vals = rows.map(r => ({ ...r.item, divisionId: divIds.get(r.bill.no + '.' + r.division.no)!, libraryCode: lib.get(libKey(r.item.description)) || null }));
  for (let i = 0; i < vals.length; i += 200) await db.insert(T.items).values(vals.slice(i, i + 200));
  return boq;
}
const libKey = (d: string) => d.replace(/, (ground|\d+(st|nd|rd|th)) floor$/i, '');

async function main() {
  console.log('Clearing…');
  await db.execute(sql`TRUNCATE users, projects, boqs, bills, divisions, items, takeoffs, rate_library, submissions, approval_steps, boq_versions, boq_comments, change_orders, audit_log, vendors, requisitions, purchase_orders, goods_receipts, stock_issues, vendor_bills, vendor_payments, rfqs, rfq_lines, bids, work_orders, measurements, ra_bills, voucher_lines, vouchers, accounts, leads, units, customers, sales, instalments, cheques, employees, attendance, leaves, payroll_runs CASCADE`);
  await db.insert(T.accounts).values(ACCOUNTS.map(([code, name, group]) => ({ code, name, group })));
  const hash = await bcrypt.hash('demo1234', 10);
  await db.insert(T.users).values(USERS.map(([name, email, role]) => ({ name, email, role, passwordHash: hash })));
  const W = Object.fromEntries(USERS.map(u => [u[2], u[0]]));

  // Rate library from the template (one entry per distinct item, level suffix removed)
  const tpl = templateItems(6850, 10); const seen = new Set<string>(); const libRows: any[] = []; let n = 0;
  for (const r of tpl) { const k = libKey(r.item.description); if (seen.has(k)) continue; seen.add(k); n++;
    libRows.push({ code: 'MNK-' + String(n).padStart(3, '0'), source: 'Mindnetik indicative rates 2026', trade: r.bill.name, description: k, unit: r.item.unit, material: r.item.material, wastagePct: r.item.wastagePct, leadsPct: r.item.leadsPct, labour: r.item.labour, equipment: r.item.equipment, subcontract: r.item.subcontract, rate: r.item.refRate }); }
  await db.insert(T.rateLibrary).values(libRows);

  console.log('Projects and BOQs…');
  const [A] = await db.insert(T.projects).values({ code: 'AUR', name: 'Aurora Heights (G+9)', location: 'Bashundhara R/A, Dhaka', floors: 10, gfa: 6850, budget: 0, startDate: new Date('2026-01-15'), endDate: new Date('2027-12-31') }).returning();
  const [L] = await db.insert(T.projects).values({ code: 'LKT', name: 'Lakeshore Tower (G+12)', location: 'Uttara Sector 15, Dhaka', floors: 13, gfa: 9600, budget: 0, startDate: new Date('2027-03-01'), endDate: new Date('2029-06-30') }).returning();
  const [G] = await db.insert(T.projects).values({ code: 'GRV', name: 'Greenview Residency (G+11)', location: 'Mirpur DOHS, Dhaka', floors: 12, gfa: 8400, budget: 0, startDate: new Date('2027-01-15'), endDate: new Date('2028-12-31') }).returning();
  const bA = await makeBoq(A.id, 6850, 10, 'APPROVED', 'Rev A');
  const bL = await makeBoq(L.id, 9600, 13, 'DRAFT', 'Draft 2');
  const bG = await makeBoq(G.id, 8400, 12, 'UNDER_REVIEW', 'Draft 1');

  // Aurora: progress, releases, take-offs
  const tA = (await loadBoq(A.id))!;
  for (const b of tA.bills) {
    await db.update(T.bills).set({ released: b.no <= 3, budget: Math.round(b.divisions.flatMap(d => d.items).reduce((a, i) => a + i.qty * unitRate(i), 0) * (0.97 + R() * 0.09)) }).where(eq(T.bills.id, b.id));
    for (const d of b.divisions) for (const i of d.items) {
      let f = 0;
      if (b.no === 1) f = i.unit === 'month' ? 0.45 : i.unit === 'LS' || i.unit === 'Nos' ? 0.7 : 0.5;
      if (b.no === 2) f = 1;
      if (b.no === 3) f = d.no <= 6 ? 1 : d.no === 7 ? 0.5 : 0;
      if (b.no === 4) f = d.no === 1 ? 0.08 : 0;
      if (b.no === 6 || b.no === 7) f = 0.06;
      if (f) await db.update(T.items).set({ executedQty: Math.round(i.qty * f * 100) / 100 }).where(eq(T.items.id, i.id));
    }
  }
  const exA = tA.bills[1].divisions[0].items[0];
  await db.insert(T.takeoffs).values([['Pile caps PC1, 18 nos', 18, 3.2, 3.2, 1.6], ['Pile caps PC2, 12 nos', 12, 4.1, 3.2, 1.6], ['Grade beam trenches', 1, 420, 0.9, 1.2], ['Lift pit and reservoir', 1, 14, 9, 1.8]].map((r, k) => ({ itemId: exA.id, sort: k + 1, description: r[0] as string, nos: r[1] as number, length: r[2] as number, width: r[3] as number, height: r[4] as number })));
  await db.update(T.items).set({ qty: 18 * 3.2 * 3.2 * 1.6 + 12 * 4.1 * 3.2 * 1.6 + 420 * 0.9 * 1.2 + 14 * 9 * 1.8 }).where(eq(T.items.id, exA.id));
  let tA2 = (await loadBoq(A.id))!; const vA = totals(tA2).contract;
  await db.update(T.projects).set({ budget: Math.round(vA * 1.02) }).where(eq(T.projects.id, A.id));
  const [sA] = await db.insert(T.submissions).values({ no: 'BQS-2026-001', boqId: bA.id, revision: 'Rev A', value: vA, submittedBy: W.ESTIMATOR, submittedAt: new Date('2026-01-05T05:00:00Z'), status: 'APPROVED' }).returning();
  const chA = rule(vA).chain;
  await db.insert(T.approvalSteps).values(chA.map((role, k) => ({ submissionId: sA.id, seq: k + 1, role, approver: W[role], status: 'APPROVED', pendingSince: new Date(Date.UTC(2026, 0, 5 + k * 3)), actedAt: new Date(Date.UTC(2026, 0, 8 + k * 3)), comment: ['Quantities checked against drawing set DS-02.', 'Within budget. Approved.', 'Approved for construction.'][k] })));
  await db.insert(T.boqVersions).values({ boqId: bA.id, revision: 'Rev A', approvedAt: new Date('2026-01-14T09:00:00Z'), approvedBy: W[chA[chA.length - 1]], total: vA, reason: 'Initial baseline', snapshot: snapshot(tA2) });
  const site = tA2.bills[0].divisions[0].items[1];
  await db.insert(T.changeOrders).values({ no: 'CO-AUR-001', boqId: bA.id, itemId: site.id, itemCode: site.code, itemDesc: site.description, oldQty: 1, newQty: 1, oldRate: 600000, newRate: unitRate(site), reason: 'Client request: larger site office with meeting room', status: 'APPROVED', raisedBy: W.ESTIMATOR, decidedBy: W.PROJECT_MANAGER, createdAt: new Date('2026-04-18'), decidedAt: new Date('2026-04-20') });

  // Lakeshore: draft with problems the validator should catch, plus an earlier returned submission
  const tL = (await loadBoq(L.id))!; const itL = allItems(tL);
  const roof = itL.find(i => i.description.startsWith('Roof waterproofing'))!; await db.update(T.items).set({ material: 0, labour: 0, equipment: 0 }).where(eq(T.items.id, roof.id));
  const slab = itL.find(i => i.description.startsWith('RCC in suspended slab') && i.description.includes('5th floor'))!; await db.update(T.items).set({ material: slab.material * 1.45, labour: slab.labour * 1.2 }).where(eq(T.items.id, slab.id));
  const pcc = itL.find(i => i.description.startsWith('Plain cement concrete'))!; await db.update(T.items).set({ unit: 'm²' }).where(eq(T.items.id, pcc.id));
  const exL = itL.find(i => i.description.startsWith('Earthwork in excavation'))!;
  const tlRows = [['Pile caps PC1, 24 nos', 24, 3.4, 3.4, 1.7], ['Pile caps PC2, 16 nos', 16, 4.2, 3.4, 1.7], ['Grade beam trenches', 1, 560, 0.9, 1.2], ['Lift pit', 1, 7.5, 4.5, 2.6], ['Underground reservoir', 1, 12, 8, 3.2]];
  await db.insert(T.takeoffs).values(tlRows.map((r, k) => ({ itemId: exL.id, sort: k + 1, description: r[0] as string, nos: r[1] as number, length: r[2] as number, width: r[3] as number, height: r[4] as number })));
  await db.update(T.items).set({ qty: Math.round(tlRows.reduce((a, r) => a + (r[1] as number) * (r[2] as number) * (r[3] as number) * (r[4] as number), 0) * 100) / 100 }).where(eq(T.items.id, exL.id));
  const vL = totals((await loadBoq(L.id))!).contract; await db.update(T.projects).set({ budget: Math.round(vL * 0.9) }).where(eq(T.projects.id, L.id));
  const [sL] = await db.insert(T.submissions).values({ no: 'BQS-2026-004', boqId: bL.id, revision: 'Draft 1', value: vL * 0.97, submittedBy: W.ESTIMATOR, submittedAt: ago(11), status: 'RETURNED' }).returning();
  const chL = rule(vL * 0.97).chain;
  await db.insert(T.approvalSteps).values(chL.map((role, k) => k === 0 ? { submissionId: sL.id, seq: 1, role, approver: W[role], status: 'RETURNED', pendingSince: ago(11), actedAt: ago(9), comment: 'Slab rate on the 5th floor is far above library and roof waterproofing has no rate. Fix both and resubmit.' } : { submissionId: sL.id, seq: k + 1, role, approver: W[role], status: 'NOT_REACHED' }));
  await db.insert(T.boqComments).values({ boqId: bL.id, author: W.PROJECT_MANAGER + ' (Project Manager)', text: 'Slab rate on the 5th floor is far above library and roof waterproofing has no rate. Fix both and resubmit.', at: ago(9) });

  // Greenview: under review, PM approved, waiting with Finance for 4 days
  const vG = totals((await loadBoq(G.id))!).contract; await db.update(T.projects).set({ budget: Math.round(vG * 1.03) }).where(eq(T.projects.id, G.id));
  const [sG] = await db.insert(T.submissions).values({ no: 'BQS-2026-006', boqId: bG.id, revision: 'Draft 1', value: vG, submittedBy: W.ESTIMATOR, submittedAt: ago(8), status: 'UNDER_REVIEW' }).returning();
  const chG = rule(vG).chain;
  await db.insert(T.approvalSteps).values(chG.map((role, k) => ({ submissionId: sG.id, seq: k + 1, role, approver: W[role], status: k === 0 ? 'APPROVED' : k === 1 ? 'PENDING' : 'WAITING', pendingSince: k === 0 ? ago(8) : k === 1 ? ago(4) : null, actedAt: k === 0 ? ago(4) : null, comment: k === 0 ? 'Scope complete and rates in line with the library. Forwarded to Finance.' : null })));

  console.log('Opening balances…');
  await post({ type: 'JOURNAL', date: new Date('2026-01-01'), narration: 'Opening balances', createdBy: 'System', lines: [['1102', 12e7, 0], ['1103', 5e7, 0], ['1501', 4.8e7, 0], ['1301', 18e7, 0], ['3101', 0, 30e7], ['2210', 0, 9.8e7]] });

  console.log('Procurement…');
  const IT: [string, string, number, string, [number, number]][] = [['MS rod 500W', 'kg', 96, 'Steel', [3000, 25000]], ['Cement, 50 kg bag', 'bag', 540, 'Cement', [300, 2500]], ['First class bricks', 'nos', 13, 'Bricks', [20000, 120000]], ['Sylhet sand', 'cft', 62, 'Sand and stone', [1500, 9000]], ['Stone chips 20 mm', 'cft', 210, 'Sand and stone', [1000, 6000]], ['Floor tiles 600×600', 'm²', 1150, 'Tiles', [200, 1500]], ['Plastic emulsion paint', 'litre', 420, 'Paint', [200, 1200]], ['Copper cable 2.5 rm', 'm', 62, 'Electrical', [1000, 8000]], ['uPVC pipe 100 mm', 'm', 310, 'Sanitary', [100, 900]]];
  const RV = ['Karnaphuli', 'Meghna', 'Padma', 'Jamuna', 'Teesta', 'Surma', 'Rupsha', 'Dhaleshwari', 'Buriganga', 'Shitalakshya', 'Kushiyara', 'Madhumati', 'Gorai', 'Titas', 'Ichamati', 'Bangshi', 'Atrai', 'Karatoya'];
  const vendorRows = IT.flatMap((t, k) => [0, 1].map(j => ({ name: `${RV[(k * 2 + j) % RV.length]} ${t[3]} ${['Traders', 'Enterprise'][j]}`, category: t[3], phone: phone() })));
  vendorRows.push({ name: 'Rahim Builders', category: 'Subcontractor', phone: phone() }, { name: 'Delta Finishing Works', category: 'Subcontractor', phone: phone() }, { name: 'Unique Floorings', category: 'Subcontractor', phone: phone() });
  const V = await db.insert(T.vendors).values(vendorRows).returning();
  tA2 = (await loadBoq(A.id))!; const rodItems = allItems(tA2).filter(i => i.description.startsWith('Deformed bar') && /(6th|7th) floor/.test(i.description));
  const conc = allItems(tA2).filter(i => i.description.startsWith('RCC in suspended slab') && /(6th|7th) floor/.test(i.description));
  let rq = 0, po = 0, grn = 0, vb = 0, vp = 0;
  const mkReq = async (item: any, qty: number, purpose: string, status: string, d: number) => (await db.insert(T.requisitions).values({ no: 'RQN-' + String(++rq).padStart(4, '0'), projectId: A.id, itemId: item.id, qty, purpose, status, raisedBy: W.SITE_ENGINEER, createdAt: ago(d) }).returning())[0];
  const r1 = await mkReq(rodItems[0], Math.round(rodItems[0].qty * 0.6), '6th floor column reinforcement', 'ORDERED', 30);
  await mkReq(rodItems[1], Math.round(rodItems[1].qty * 0.5), '6th floor beam reinforcement', 'APPROVED', 12);
  await mkReq(conc[0], Math.round(conc[0].qty * 0.4), '6th floor slab pour, first half', 'PENDING', 2);
  await mkReq(rodItems[2], Math.round(rodItems[2].qty * 1.3), '6th floor slab rod including next floor', 'BLOCKED', 5).then(r => db.update(T.requisitions).set({ note: 'Hard stop: exceeds the BOQ balance. Raise a change order first.' }).where(eq(T.requisitions.id, r.id)));
  const allPos: any[] = [];
  const addPO = async (o: any) => { const [p] = await db.insert(T.purchaseOrders).values({ no: 'PO-' + String(++po).padStart(4, '0'), ...o }).returning(); allPos.push(p); return p; };
  await addPO({ projectId: A.id, vendorId: V[0].id, requisitionId: r1.id, material: 'MS rod 500W', unit: 'kg', qty: r1.qty, rate: 96, status: 'RECEIVED', createdAt: ago(28) });
  for (let k = 0; k < 70; k++) {
    const t = pk(IT); const vs = V.filter(v => v.category === t[3]); const d = ri(3, 320); const proj = R() < 0.8 ? A : pk([L, G]);
    await addPO({ projectId: proj.id, vendorId: pk(vs).id, material: t[0], unit: t[1], qty: ri(...t[4]), rate: Math.round(t[2] * (0.95 + R() * 0.1)), status: d > 10 ? 'RECEIVED' : d > 4 ? 'PART_RECEIVED' : 'ORDERED', createdAt: ago(d) });
  }
  allPos.sort((a, b) => +a.createdAt - +b.createdAt);
  for (const p of allPos) {
    const age = (NOW.getTime() - +p.createdAt) / DAY; if (p.status === 'ORDERED') continue;
    const q = p.status === 'RECEIVED' ? p.qty : Math.round(p.qty / 2);
    await db.insert(T.goodsReceipts).values({ no: 'GRN-' + String(++grn).padStart(4, '0'), poId: p.id, qty: q, receivedBy: W.SITE_ENGINEER, receivedAt: new Date(+p.createdAt + ri(2, 4) * DAY) });
    await db.insert(T.stockIssues).values({ projectId: p.projectId, material: p.material, qty: Math.round(q * (0.7 + R() * 0.25)), issuedAt: new Date(+p.createdAt + ri(5, 9) * DAY), issuedBy: W.SITE_ENGINEER });
    if (p.status !== 'RECEIVED') continue;
    const amt = p.qty * p.rate, ded = Math.round(amt * 0.1), bd = new Date(+p.createdAt + ri(5, 9) * DAY), paid = age > 45 || R() < 0.45;
    const [bill] = await db.insert(T.vendorBills).values({ no: 'VB-' + String(++vb).padStart(4, '0'), poId: p.id, vendorId: p.vendorId, amount: amt, deduction: ded, status: paid ? 'PAID' : 'UNPAID', billDate: bd }).returning();
    await post({ type: 'JOURNAL', date: bd, narration: `Vendor bill ${bill.no} against ${p.no}`, projectId: p.projectId, createdBy: W.ACCOUNTANT, lines: [['1301', amt, 0], ['2101', 0, amt - ded], ['2105', 0, ded]] });
    if (paid) { let pd = new Date(+bd + ri(5, 25) * DAY); if (pd > NOW) pd = NOW;
      await db.insert(T.vendorPayments).values({ no: 'VP-' + String(++vp).padStart(4, '0'), billId: bill.id, amount: amt - ded, mode: pk(['Cheque', 'Bank transfer', 'Bank transfer']), paidAt: pd });
      await post({ type: 'PAYMENT', date: pd, narration: `Payment for ${bill.no}`, projectId: p.projectId, createdBy: W.FINANCE_CONTROLLER, lines: [['2101', amt - ded, 0], ['1102', 0, amt - ded]] }); }
  }

  console.log('Site, billing and subcontracts…');
  const verified = allItems(tA2).filter(i => i.executedQty > 0 && i.type === 'MEASURED' && /6th floor/.test(i.description)).slice(0, 4);
  let mb = 0;
  for (const i of verified) await db.insert(T.measurements).values({ no: 'MB-' + String(++mb).padStart(4, '0'), projectId: A.id, itemId: i.id, location: '6th floor, grid A–D', qty: Math.round(i.qty * 0.25 * 100) / 100, workDate: ago(6 + mb), recordedAt: ago(5 + mb), recordedBy: W.SITE_ENGINEER, status: 'VERIFIED', verifiedBy: W.PROJECT_MANAGER });
  const pend = allItems(tA2).find(i => i.description.startsWith('RCC in columns') && i.description.includes('7th floor'))!;
  await db.insert(T.measurements).values({ no: 'MB-' + String(++mb).padStart(4, '0'), projectId: A.id, itemId: pend.id, location: '7th floor columns C1–C12', nos: 12, length: 0.5, width: 0.6, height: 3.05, qty: Math.round(12 * 0.5 * 0.6 * 3.05 * 100) / 100, workDate: ago(1), recordedAt: ago(0.5), recordedBy: W.SITE_ENGINEER, status: 'SUBMITTED' });
  const cum = allItems(tA2).reduce((a, i) => a + i.executedQty * unitRate(i), 0) * (1 + tA2.ohPct / 100) * (1 + tA2.ctPct / 100) * (1 + tA2.pfPct / 100);
  for (const [k, f, d] of [[1, 0.55, 160], [2, 0.4, 70]] as [number, number, number][]) {
    const g = cum * f, ret = g * 0.05, adv = g * 0.1, ait = g * 0.05, net = g - ret - adv - ait;
    await db.insert(T.raBills).values({ no: 'RA-0' + k, projectId: A.id, date: ago(d), gross: g, retention: ret, advance: adv, ait, net, certifiedBy: W.FINANCE_CONTROLLER, paidAt: ago(d - 20) });
    await post({ type: 'JOURNAL', date: ago(d), narration: `RA-0${k} certified, Aurora Heights`, projectId: A.id, createdBy: W.FINANCE_CONTROLLER, lines: [['1210', net, 0], ['1220', ret, 0], ['2210', adv, 0], ['1230', ait, 0], ['4101', 0, g]] });
    await post({ type: 'RECEIPT', date: ago(d - 20), narration: `Payment received against RA-0${k}`, projectId: A.id, createdBy: W.ACCOUNTANT, lines: [['1102', net, 0], ['1210', 0, net]] });
  }
  const tileItem = allItems(tA2).find(i => i.description.startsWith('Homogeneous floor tiles'))!; const plaster = allItems(tA2).find(i => i.description.startsWith('Cement plaster 12'))!;
  const [rfq] = await db.insert(T.rfqs).values({ no: 'RFQ-0007', projectId: A.id, title: 'Floor tiling and internal plaster, apartments', status: 'OPEN', createdAt: ago(6) }).returning();
  const lines = await db.insert(T.rfqLines).values([{ rfqId: rfq.id, itemId: tileItem.id, qty: tileItem.qty }, { rfqId: rfq.id, itemId: plaster.id, qty: plaster.qty }]).returning();
  const subs = V.filter(v => v.category === 'Subcontractor');
  for (const [k, v] of subs.entries()) await db.insert(T.bids).values(lines.map((ln, j) => ({ rfqId: rfq.id, lineId: ln.id, vendorId: v.id, rate: Math.round(unitRate(j ? plaster : tileItem) * [0.98, 1.14, 1.04][k] * (j ? 1.02 : 1)) })));

  console.log('Sales and CRM…');
  const unitRows: any[] = []; const custRows: any[] = []; const saleRows: any[] = []; const instRows: any[] = []; const chqRows: any[] = []; let cn = 0;
  for (const [pi, [p, fl, per, base, rise, sz]] of ([['Aurora Heights', 9, 4, 8500, 100, 1650], ['Lakeshore Tower', 12, 4, 7900, 80, 1420], ['Greenview Residency', 11, 8, 7200, 70, 1250]] as any[]).entries())
    for (let f = 1; f <= fl; f++) for (let u = 0; u < per; u++) {
      const code = `${p[0]}-${f}${String.fromCharCode(65 + u)}`, size = sz + ri(-120, 150), price = Math.round(size * (base + rise * f) / 1e4) * 1e4, x = R();
      const st = (u === per - 1 && f % 2 === 0) || (pi === 2 && u >= 6 && f <= 4) ? 'LANDOWNER' : x < 0.22 ? 'SOLD' : x < 0.31 ? 'BOOKED' : x < 0.33 ? 'ON_HOLD' : 'AVAILABLE';
      const uid = crypto.randomUUID(); unitRows.push({ id: uid, code, project: p, floor: f, size, price, status: st });
      if (st === 'SOLD' || st === 'BOOKED') {
        const cid = crypto.randomUUID(), sid = crypto.randomUUID(), nm = person(), sd = ago(ri(40, 620)); cn++;
        custRows.push({ id: cid, code: 'C-' + (200 + cn), name: nm, phone: phone() });
        saleRows.push({ id: sid, no: 'S-' + (1000 + cn), customerId: cid, unitId: uid, date: sd, value: price, status: st });
        const dp = price * 0.2, m = (price - dp) / 24;
        [[sd, dp, 'Down payment'], ...Array.from({ length: 24 }, (_, k) => [new Date(sd.getFullYear(), sd.getMonth() + k + 1, ri(1, 10)), m, 'Instalment ' + (k + 1)])].forEach(([d, a, lb]: any, k) => {
          const due = +d <= +NOW, paid = due && R() < ((+NOW - +d) / DAY > 120 ? 0.95 : 0.8); let pd = paid ? new Date(+d + ri(0, 9) * DAY) : null; if (pd && pd > NOW) pd = NOW;
          instRows.push({ saleId: sid, seq: k, label: lb, dueDate: d, amount: Math.round(a), paidAt: pd });
          const age = (+NOW - +d) / DAY;
          if (!pd && age >= -30 && age < 0 && R() < 0.55) chqRows.push({ no: String(ri(400000, 899999)), bank: pk(['Dutch-Bangla Bank', 'BRAC Bank', 'City Bank', 'Eastern Bank', 'Islami Bank', 'Prime Bank']), customerId: cid, date: d, amount: Math.round(a), status: 'PENDING' });
        });
      }
    }
  await db.insert(T.units).values(unitRows); await db.insert(T.customers).values(custRows); await db.insert(T.sales).values(saleRows);
  for (let i = 0; i < instRows.length; i += 300) await db.insert(T.instalments).values(instRows.slice(i, i + 300));
  if (chqRows.length) await db.insert(T.cheques).values(chqRows);
  const custName = new Map(custRows.map(c => [c.id, c.name])); const saleCust = new Map(saleRows.map(s => [s.id, s.customerId]));
  const paidRows = instRows.filter(i => i.paidAt).sort((a, b) => +a.paidAt - +b.paidAt);
  // Post receipts monthly per customer to keep the voucher book readable
  const byMonth = new Map<string, number>();
  for (const i of paidRows) { if (+NOW - +i.paidAt <= 45 * DAY) await post({ type: 'RECEIPT', date: i.paidAt, narration: `${i.label}, ${custName.get(saleCust.get(i.saleId))}`, createdBy: W.ACCOUNTANT, lines: [['1102', i.amount, 0], ['2201', 0, i.amount]] }); else { const k = i.paidAt.toISOString().slice(0, 7); byMonth.set(k, (byMonth.get(k) || 0) + i.amount); } }
  for (const [k, a] of byMonth) await post({ type: 'RECEIPT', date: new Date(k + '-28T10:00:00Z'), narration: `Customer instalments received, ${k} (summary)`, createdBy: W.ACCOUNTANT, lines: [['1102', a, 0], ['2201', 0, a]] });
  await db.insert(T.leads).values(Array.from({ length: 220 }, (_, i) => ({ no: 'LD-' + (1520 - i), name: person(), phone: phone(), source: pk(['Facebook', 'Website', 'Walk-in', 'Referral', 'Property portal', 'Hotline', 'Real estate fair']), interest: pk(['2 bed', '3 bed', '3 bed', '4 bed', 'Duplex', 'Shop']) + ', ' + pk(['Aurora', 'Lakeshore', 'Greenview']), agent: pk(['Nabila Ferdous', 'Tanvir Alam', 'Sabbir Hossain', 'Mitu Sarkar', 'Rakib Uddin']), status: pk(['NEW', 'NEW', 'CONTACTED', 'CONTACTED', 'SITE_VISIT', 'NEGOTIATION', 'WON', 'LOST', 'LOST']), createdAt: ago(Math.floor(i * 1.1)) })));

  console.log('HR and payroll…');
  const DS: [string, number, number][] = [['Project Manager', 3, 140000], ['Site Engineer', 8, 75000], ['Quantity Surveyor', 3, 82000], ['Estimator', 2, 80000], ['Accountant', 4, 60000], ['Sales Executive', 10, 45000], ['Store Keeper', 4, 32000], ['Site Supervisor', 12, 38000], ['Security Guard', 10, 18000], ['Office Assistant', 4, 16000], ['HR Officer', 2, 55000], ['Procurement Officer', 2, 65000]];
  const emps: any[] = []; DS.forEach(([dg, c, sl]) => { for (let k = 0; k < c; k++) emps.push({ code: 'E-' + String(emps.length + 1).padStart(3, '0'), name: person(), designation: dg, site: /Sales|Accountant|HR|Estimator|Office|Procurement/.test(dg) ? 'Head office' : pk(['Aurora Heights', 'Lakeshore Tower', 'Greenview Residency']), salary: Math.round(sl * (0.9 + R() * 0.25) / 500) * 500 }); });
  const E = await db.insert(T.employees).values(emps).returning();
  const today = NOW.toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
  await db.insert(T.attendance).values(E.map(e => { const x = R(); return { employeeId: e.id, date: today, inAt: x < 0.86 ? `0${ri(7, 9)}:${String(ri(0, 59)).padStart(2, '0')}` : null, status: x < 0.86 ? 'PRESENT' : x < 0.91 ? 'LEAVE' : 'ABSENT' }; }));
  await db.insert(T.leaves).values(Array.from({ length: 12 }, (_, i) => { const e = pk(E), d = ago(ri(-20, 10)), n = ri(1, 4); return { employeeId: e.id, type: pk(['Casual', 'Sick', 'Earned']), fromDate: d, toDate: new Date(+d + (n - 1) * DAY), status: i % 3 ? 'APPROVED' : 'PENDING' }; }));
  for (let k = 6; k >= 1; k--) {
    const m = new Date(NOW.getFullYear(), NOW.getMonth() - k, 1); const key = m.toISOString().slice(0, 7);
    const site = E.filter(e => e.site !== 'Head office').reduce((a, e) => a + e.salary, 0), office = E.filter(e => e.site === 'Head office').reduce((a, e) => a + e.salary, 0);
    const ded = E.reduce((a, e) => a + (e.salary > 50000 ? e.salary * 0.05 : 0) + e.salary * 0.05, 0), gross = site + office;
    await db.insert(T.payrollRuns).values({ month: key, gross, deductions: ded, net: gross - ded, runAt: new Date(m.getFullYear(), m.getMonth() + 1, 0, 12), runBy: W.HR_OFFICER });
    await post({ type: 'PAYMENT', date: new Date(m.getFullYear(), m.getMonth() + 1, 0, 12), narration: `Salaries, ${key}`, createdBy: W.ACCOUNTANT, lines: [['1301', site, 0], ['5101', office, 0], ['1102', 0, gross - ded], ['2110', 0, ded]] });
    await post({ type: 'JOURNAL', date: new Date(m.getFullYear(), m.getMonth() + 1, 0, 13), narration: `Depreciation, ${key}`, createdBy: W.ACCOUNTANT, lines: [['5201', 410000, 0], ['1501', 0, 410000]] });
  }

  await db.insert(T.audit).values([
    { at: new Date('2026-01-14T09:00:00Z'), userName: W.FINANCE_CONTROLLER, role: 'Finance Controller', projectId: A.id, action: 'BOQ approved and locked as Rev A' },
    { at: new Date('2026-04-20T10:15:00Z'), userName: W.PROJECT_MANAGER, role: 'Project Manager', projectId: A.id, action: 'CO-AUR-001 approved: site office rate revised' },
    { at: ago(11), userName: W.ESTIMATOR, role: 'Estimator', projectId: L.id, action: 'BQS-2026-004 submitted for approval' },
    { at: ago(9), userName: W.PROJECT_MANAGER, role: 'Project Manager', projectId: L.id, action: 'BQS-2026-004 returned to estimator' },
    { at: ago(8), userName: W.ESTIMATOR, role: 'Estimator', projectId: G.id, action: 'BQS-2026-006 submitted for approval' },
    { at: ago(4), userName: W.PROJECT_MANAGER, role: 'Project Manager', projectId: G.id, action: 'BQS-2026-006 approved by Project Manager, forwarded to Finance' },
    { at: ago(0.5), userName: W.SITE_ENGINEER, role: 'Site Engineer', projectId: A.id, action: `MB-000${mb} submitted for ${pend.code}` },
  ]);
  const [{ c }] = await db.select({ c: sql<number>`count(*)::int` }).from(T.items);
  console.log(`Done. Items: ${c}. Aurora ${(vA / 1e7).toFixed(2)} Cr, Lakeshore ${(vL / 1e7).toFixed(2)} Cr, Greenview ${(vG / 1e7).toFixed(2)} Cr`);
  process.exit(0);
}
main().catch(e => { console.error(e); process.exit(1); });
