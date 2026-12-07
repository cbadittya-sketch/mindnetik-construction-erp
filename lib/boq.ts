import { asc, eq } from 'drizzle-orm';
import { db, boqs, bills, divisions, items, takeoffs } from '@/db';
import { nm, pc } from './fmt';

export type ItemT = typeof items.$inferSelect & { takeoffs?: (typeof takeoffs.$inferSelect)[] };
export type BoqTree = typeof boqs.$inferSelect & { bills: (typeof bills.$inferSelect & { divisions: (typeof divisions.$inferSelect & { items: ItemT[] })[] })[] };

export async function loadBoq(projectId: string): Promise<BoqTree | null> {
  const b = await db.query.boqs.findFirst({ where: eq(boqs.projectId, projectId), with: { bills: { orderBy: asc(bills.no), with: { divisions: { orderBy: asc(divisions.no), with: { items: { orderBy: asc(items.sort), with: { takeoffs: { orderBy: asc(takeoffs.sort) } } } } } } } } });
  return (b as any) || null;
}

export const mw = (i: ItemT) => i.material * (1 + (i.wastagePct + i.leadsPct) / 100);
export const unitRate = (i: ItemT) => (i.type === 'MEASURED' ? mw(i) + i.labour + i.equipment + i.subcontract : i.fixedRate);
export const amount = (i: ItemT) => i.qty * unitRate(i);
export const marked = (i: ItemT) => i.type === 'MEASURED' || i.type === 'DAYWORK';
export const factor = (b: { ohPct: number; ctPct: number; pfPct: number }) => (1 + b.ohPct / 100) * (1 + b.ctPct / 100) * (1 + b.pfPct / 100);
export const contractRate = (b: BoqTree, i: ItemT) => (marked(i) ? unitRate(i) * factor(b) : unitRate(i));
export const tenderRate = (b: BoqTree, i: ItemT) => (marked(i) ? unitRate(i) * (1 + b.ohPct / 100) * (1 + b.pfPct / 100) : unitRate(i));
export const allItems = (b: BoqTree) => b.bills.flatMap(x => x.divisions.flatMap(d => d.items));
export const sumItems = (xs: ItemT[]) => xs.reduce((a, i) => a + amount(i), 0);
export const billItems = (bl: BoqTree['bills'][number]) => bl.divisions.flatMap(d => d.items);

export function totals(b: BoqTree) {
  let base = 0, ps = 0, pcs = 0;
  for (const i of allItems(b)) { const a = amount(i); if (i.type === 'PROVISIONAL') ps += a; else if (i.type === 'PC_SUM') pcs += a; else base += a; }
  const oh = base * b.ohPct / 100, ct = (base + oh) * b.ctPct / 100, pf = (base + oh + ct) * b.pfPct / 100;
  const contract = base + oh + ct + pf + ps + pcs, vat = contract * b.vatPct / 100;
  return { base, ps, pc: pcs, direct: base + ps + pcs, oh, ct, pf, contract, vat, grand: contract + vat };
}

// Approval matrix by contract value (excl. VAT)
export const MATRIX = [
  { max: 1e8, chain: ['PROJECT_MANAGER'], text: 'up to Tk 10 Cr: Project Manager' },
  { max: 3e8, chain: ['PROJECT_MANAGER', 'FINANCE_CONTROLLER'], text: 'Tk 10–30 Cr: Project Manager, then Finance Controller' },
  { max: Infinity, chain: ['PROJECT_MANAGER', 'FINANCE_CONTROLLER', 'DIRECTOR'], text: 'above Tk 30 Cr: Project Manager, Finance Controller, then Director' },
];
export const rule = (v: number) => MATRIX.find(m => v <= m.max)!;

export const toQty = (r: { nos?: number | null; length?: number | null; width?: number | null; height?: number | null }) => (r.nos ?? 1) * (r.length ?? 1) * (r.width ?? 1) * (r.height ?? 1);

export type Finding = { sev: 'Error' | 'Warning' | 'Info'; code: string; msg: string };
export function validate(b: BoqTree, budget: number): Finding[] {
  const out: Finding[] = []; const t = totals(b); const big: string[] = [];
  for (const bl of b.bills) for (const d of bl.divisions) {
    const seen = new Map<string, string>();
    for (const i of d.items) {
      const r = unitRate(i);
      if (!(i.qty > 0)) out.push({ sev: 'Error', code: i.code, msg: 'Quantity is zero or missing' });
      if (!(r > 0)) out.push({ sev: 'Error', code: i.code, msg: 'Unit rate is zero' });
      else if (i.type === 'MEASURED' && i.refRate > 0 && Math.abs(r / i.refRate - 1) > 0.2) out.push({ sev: 'Warning', code: i.code, msg: `Rate ${nm(r)} is ${Math.round((r / i.refRate - 1) * 100)}% away from library rate ${nm(i.refRate)}` });
      const k = i.description.trim().toLowerCase();
      if (seen.has(k)) out.push({ sev: 'Warning', code: i.code, msg: `Same description as ${seen.get(k)} in this division` }); else seen.set(k, i.code);
      if (/^(RCC|PCC|Plain cement concrete)/i.test(i.description) && i.unit !== 'm³') out.push({ sev: 'Warning', code: i.code, msg: 'Concrete should be measured in m³' });
      if (/^Deformed bar/i.test(i.description) && i.unit !== 'kg') out.push({ sev: 'Warning', code: i.code, msg: 'Reinforcement should be measured in kg' });
      if (i.type === 'MEASURED' && amount(i) > 5e6 && !i.takeoffs?.length) big.push(i.code);
    }
  }
  if (big.length) out.push({ sev: 'Info', code: `${big.length} items`, msg: `Items over Tk 50 lakh without a take-off sheet: ${big.slice(0, 6).join(', ')}${big.length > 6 ? '…' : ''}` });
  const pre = b.bills.find(x => x.no === 1); if (pre) { const a = sumItems(billItems(pre)); if (a / t.base > 0.15) out.push({ sev: 'Warning', code: 'Bill 1', msg: `Preliminaries are ${pc(a / t.base)} of measured work (limit 15%)` }); }
  if ((t.ps + t.pc) / t.contract > 0.15) out.push({ sev: 'Warning', code: 'Bill 10', msg: `Provisional and PC sums are ${pc((t.ps + t.pc) / t.contract)} of contract value (limit 15%)` });
  if (budget && t.contract > budget * 1.1) out.push({ sev: 'Info', code: 'Total', msg: `Estimate is ${pc(t.contract / budget - 1)} above budget. Finance has been notified.` });
  return out;
}
export const score = (v: Finding[]) => Math.max(0, 100 - 15 * v.filter(x => x.sev === 'Error').length - 4 * v.filter(x => x.sev === 'Warning').length - 2 * v.filter(x => x.sev === 'Info').length);

export function snapshot(b: BoqTree) {
  return { ohPct: b.ohPct, ctPct: b.ctPct, pfPct: b.pfPct, vatPct: b.vatPct, totals: totals(b), bills: b.bills.map(bl => ({ no: bl.no, name: bl.name, amount: sumItems(billItems(bl)), items: billItems(bl).map(i => ({ code: i.code, description: i.description, unit: i.unit, type: i.type, qty: i.qty, rate: unitRate(i) })) })) };
}

export function abstractQty(b: BoqTree) {
  const xs = allItems(b); const s = (re: RegExp, u?: string) => xs.filter(i => re.test(i.description) && (!u || i.unit === u)).reduce((a, i) => a + i.qty, 0);
  return [
    ['Excavation', s(/^Earthwork in excavation|^Excavation/), 'm³'], ['Sand filling', s(/^Sand filling/), 'm³'], ['Piling', s(/^Bored cast-in-situ pile/), 'm'],
    ['Concrete, PCC and RCC', s(/^(RCC|PCC|Plain cement concrete)/, 'm³'), 'm³'], ['Reinforcement steel', s(/^Deformed bar/, 'kg') / 1000, 'tonne'],
    ['Brickwork 250 mm', s(/^Brickwork 250/), 'm³'], ['Brickwork 125 mm', s(/^Brickwork 125/), 'm²'], ['Plaster', s(/^Cement plaster/), 'm²'],
    ['Floor tiles', s(/floor tiles|tiles 800|tiles 300×300/i, 'm²'), 'm²'], ['Wall tiles', s(/wall tiles/i, 'm²'), 'm²'], ['Paint (finish coats)', s(/^(Plastic emulsion|Weather coat)/), 'm²'],
  ] as [string, number, string][];
}

export function resources(b: BoqTree) {
  const r = { Material: 0, 'Wastage and carriage': 0, Labour: 0, Equipment: 0, Subcontract: 0, 'Provisional and PC sums': 0 };
  for (const i of allItems(b)) {
    if (i.type !== 'MEASURED') { r['Provisional and PC sums'] += amount(i); continue; }
    r.Material += i.qty * i.material; r['Wastage and carriage'] += i.qty * (mw(i) - i.material); r.Labour += i.qty * i.labour; r.Equipment += i.qty * i.equipment; r.Subcontract += i.qty * i.subcontract;
  }
  return r;
}
