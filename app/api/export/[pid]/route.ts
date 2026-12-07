import ExcelJS from 'exceljs';
import { eq } from 'drizzle-orm';
import { db, projects } from '@/db';
import { getUser } from '@/lib/auth';
import { loadBoq, totals, unitRate, tenderRate, billItems, abstractQty, factor } from '@/lib/boq';
import { takaWords } from '@/lib/words';
export const dynamic = 'force-dynamic';
export async function GET(req: Request, { params }: { params: Promise<{ pid: string }> }) {
  if (!(await getUser())) return new Response('Sign in first', { status: 401 });
  const { pid } = await params; const type = new URL(req.url).searchParams.get('type') || 'standard';
  const [p] = await db.select().from(projects).where(eq(projects.id, pid)); const b = await loadBoq(pid); if (!p || !b) return new Response('Not found', { status: 404 });
  const t = totals(b); const tender = type === 'tender'; const rate = (i: any) => (tender ? tenderRate(b, i) : unitRate(i));
  const wb = new ExcelJS.Workbook(); wb.creator = 'Mindnetik Construction ERP'; const money = '#,##0'; const dec = '#,##0.00';
  const head = (ws: ExcelJS.Worksheet, title: string) => { ws.addRow([`Demo Developers Ltd. · ${p.name}`]).font = { bold: true, size: 13 }; ws.addRow([`${title} · ${b.revision} · ${b.status.toLowerCase()}`]); ws.addRow([]); };
  const sum = wb.addWorksheet('General summary'); head(sum, tender ? 'Bill of Quantities for Tender' : 'Bill of Quantities');
  sum.columns = [{ width: 8 }, { width: 60 }, { width: 20 }]; const hr = sum.addRow(['Bill', 'Description', 'Amount (Tk)']); hr.font = { bold: true };
  let sub = 0;
  for (const bl of b.bills) {
    const ws = wb.addWorksheet(`Bill ${bl.no}`); head(ws, `BILL No. ${bl.no} · ${bl.name.toUpperCase()}`);
    ws.columns = [{ width: 11 }, { width: 70 }, { width: 8 }, { width: 14 }, { width: 14 }, { width: 18 }];
    const h = ws.addRow(['Item', 'Description', 'Unit', 'Quantity', 'Rate (Tk)', 'Amount (Tk)']); h.font = { bold: true }; h.eachCell(c => (c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF1FF' } }));
    const first = ws.rowCount + 1;
    for (const d of bl.divisions) {
      ws.addRow(['', `${bl.no}.${String(d.no).padStart(2, '0')} ${d.name.toUpperCase()}`]).font = { bold: true };
      for (const sb of [...new Set(d.items.map(i => i.subDivision))]) {
        ws.addRow(['', sb]).font = { italic: true };
        for (const i of d.items.filter(x => x.subDivision === sb)) { const r = ws.addRow([i.code, i.description + (i.type !== 'MEASURED' ? ` (${i.type.toLowerCase().replace('_', ' ')})` : ''), i.unit, i.qty, Math.round(rate(i) * 100) / 100]); const n = r.number; r.getCell(6).value = { formula: `D${n}*E${n}` }; r.getCell(4).numFmt = dec; r.getCell(5).numFmt = dec; r.getCell(6).numFmt = money; r.getCell(2).alignment = { wrapText: true }; }
      }
    }
    const last = ws.rowCount; const tr = ws.addRow(['', `Total of Bill No. ${bl.no} carried to General Summary`, '', '', '', { formula: `SUM(F${first}:F${last})` }]); tr.font = { bold: true }; tr.getCell(6).numFmt = money;
    const amt = billItems(bl).reduce((a, i) => a + i.qty * rate(i), 0); sub += amt;
    const sr = sum.addRow([bl.no, bl.name, { formula: `'Bill ${bl.no}'!F${tr.number}`, result: amt }]); sr.getCell(3).numFmt = money;
  }
  const add = (k: string, v: number, bold = false) => { const r = sum.addRow(['', k, Math.round(v)]); r.getCell(3).numFmt = money; if (bold) r.font = { bold: true }; };
  add('Sub-total', sub, true);
  if (tender) add(`Contingency, provisional sum (${b.ctPct}%)`, t.base * (1 + b.ohPct / 100) * (1 + b.pfPct / 100) * b.ctPct / 100);
  else { add(`Overhead ${b.ohPct}%`, t.oh); add(`Contingency ${b.ctPct}%`, t.ct); add(`Profit ${b.pfPct}%`, t.pf); }
  add('Contract sum excluding VAT', t.contract, true); add(`VAT ${b.vatPct}%`, t.vat); add('Total sum', t.grand, true); sum.addRow([]); sum.addRow(['', takaWords(t.grand)]);
  const ra = wb.addWorksheet('Rate analysis'); ra.columns = [{ width: 11 }, { width: 60 }, { width: 8 }, ...Array(7).fill({ width: 13 })];
  ra.addRow(['Item', 'Description', 'Unit', 'Material', 'Wastage %', 'Leads and lifts %', 'Labour', 'Equipment', 'Subcontract', 'Unit rate']).font = { bold: true };
  for (const i of b.bills.flatMap(x => billItems(x)).filter(i => i.type === 'MEASURED')) { const r = ra.addRow([i.code, i.description, i.unit, i.material, i.wastagePct, i.leadsPct, i.labour, i.equipment, i.subcontract]); const n = r.number; r.getCell(10).value = { formula: `D${n}*(1+(E${n}+F${n})/100)+G${n}+H${n}+I${n}` }; for (const c of [4, 7, 8, 9, 10]) r.getCell(c).numFmt = dec; }
  const ab = wb.addWorksheet('Abstract of quantities'); ab.columns = [{ width: 32 }, { width: 16 }, { width: 10 }, { width: 16 }]; ab.addRow(['Work or material', 'Quantity', 'Unit', 'Per m² of floor']).font = { bold: true };
  abstractQty(b).forEach(([k, q, u]) => ab.addRow([k, Math.round(q * 100) / 100, u, Math.round((q / p.gfa) * 1000) / 1000]));
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as any, { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="${p.code}-BOQ-${type}-${b.revision.replace(/\s/g, '')}.xlsx"` } });
}
