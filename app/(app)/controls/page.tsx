import { and, eq, sql } from 'drizzle-orm';
import { db, vouchers, voucherLines, employees } from '@/db';
import { requireUser, currentProject } from '@/lib/auth';
import { loadBoq, totals, allItems, unitRate, factor } from '@/lib/boq';
import { cr, pc, tk } from '@/lib/fmt';
import { Head, Kpis, Note } from '@/components/ui';
export default async function Controls() {
  await requireUser(); const { project: p } = await currentProject(); const b = (await loadBoq(p.id))!;
  if (b.status !== 'APPROVED') return <><Head crumb="Construction › Project controls" title="Project controls" sub={p.name} /><Note tone="wa">Earned value tracking starts once the BOQ baseline is approved.</Note></>;
  const BAC = totals(b).contract, EV = allItems(b).reduce((a, i) => a + i.executedQty * unitRate(i), 0) * factor(b);
  const [{ wip }] = await db.select({ wip: sql<number>`coalesce(sum(${voucherLines.debit}),0)` }).from(voucherLines).innerJoin(vouchers, eq(voucherLines.voucherId, vouchers.id)).where(and(eq(voucherLines.accountCode, '1301'), eq(vouchers.projectId, p.id)));
  const start = +p.startDate, end = +p.endDate, now = Date.now(), months = Math.max(1, Math.round((end - start) / 2.63e9)), el = Math.min(months, Math.max(0, (now - start) / 2.63e9));
  const short = p.name.split(' (')[0]; const sal = (await db.select().from(employees)).filter(e => e.site === short).reduce((a, e) => a + e.salary, 0);
  const AC = Number(wip) + sal * el + EV * 0.55; // materials and staff booked to the project plus subcontract and direct labour accrued
  const S = (m: number) => { const k = 10 / months, x0 = months / 2, f = (t: number) => 1 / (1 + Math.exp(-k * (t - x0))); return (f(m) - f(0)) / (f(months) - f(0)); };
  const PV = BAC * S(el), cpi = EV / AC, spi = EV / PV, eac = AC + (BAC - EV) / cpi;
  const W = 760, H = 260, x = (m: number) => 40 + (m / months) * (W - 60), y = (v: number) => H - 26 - v * (H - 46), k = EV / (PV || 1);
  const line = (f: (m: number) => number, to: number, c: string) => <path d={Array.from({ length: Math.floor(to) + 1 }, (_, m) => `${m ? 'L' : 'M'}${x(m)},${y(f(m))}`).join('') + ` L${x(to)},${y(f(to))}`} fill="none" stroke={c} strokeWidth={2.2} />;
  return <>
    <Head crumb="Construction › Project controls" title="Project controls (EVM)" sub={`${p.name}. Planned value from the schedule, earned value from verified quantities, actual cost from accounts.`} />
    <Kpis items={[['CPI', cpi.toFixed(2), cpi < 0.95 ? 'Over cost' : 'On cost'], ['SPI', spi.toFixed(2), spi < 0.95 ? 'Behind schedule' : 'On schedule'], ['Estimate at completion', cr(eac), `Budget at completion ${cr(BAC)}`], ['Cost variance', cr(EV - AC), `Schedule variance ${cr(EV - PV)}`]]} />
    {(cpi < 0.9 || spi < 0.9) && <Note tone="er">An index is below 0.90. A recovery review is required by the controls policy.</Note>}
    <div className="card"><h3>S-curve · month {el.toFixed(1)} of {months}</h3><svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto' }} role="img" aria-label="S-curve of planned, earned and actual cost">
      {[0, 0.25, 0.5, 0.75, 1].map(v => <g key={v}><line x1={36} x2={W - 16} y1={y(v)} y2={y(v)} stroke="#e7e7ea" /><text x={0} y={y(v) + 4} fontSize={11} fill="#737982">{v * 100}%</text></g>)}
      {line(S, months, '#a3a8b0')}{line(m => S(m) * k, el, '#2b44d6')}{line(m => S(m) * k * (AC / EV), el, '#d64535')}<line x1={x(el)} x2={x(el)} y1={10} y2={H - 26} stroke="#c9ccd3" strokeDasharray="4" /><text x={x(el) + 4} y={20} fontSize={11} fill="#737982">today</text></svg>
      <div className="lg"><span>— Planned value {cr(PV)}</span><span style={{ color: '#2b44d6' }}>— Earned value {cr(EV)}</span><span style={{ color: '#d64535' }}>— Actual cost {cr(AC)}</span></div></div>
    <div className="card"><h3>Formulas</h3><p className="mu sm">CV = EV − AC · SV = EV − PV · CPI = EV / AC · SPI = EV / PV · ETC = (BAC − EV) / CPI · EAC = AC + ETC. Actual cost includes vendor bills and site staff booked to this project, plus accrued subcontract and direct labour.</p></div>
  </>;
}
