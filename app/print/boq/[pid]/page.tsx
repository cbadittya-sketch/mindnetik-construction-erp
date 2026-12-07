import { Fragment } from 'react';
import { notFound } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { db, projects } from '@/db';
import { requireUser } from '@/lib/auth';
import { loadBoq, totals, unitRate, tenderRate, billItems, abstractQty, mw, amount, factor } from '@/lib/boq';
import { nm, dt, pc } from '@/lib/fmt';
import { takaWords } from '@/lib/words';
import { PrintButton } from '@/components/client';
export const dynamic = 'force-dynamic';
const TITLE: Record<string, string> = { standard: 'Bill of Quantities', tender: 'Bill of Quantities for Tender', abstract: 'Abstract of Cost and Quantities', rates: 'Analysis of Rates', estimate: 'Cost Estimate' };
export default async function Print({ params, searchParams }: { params: Promise<{ pid: string }>; searchParams: Promise<{ type?: string }> }) {
  await requireUser(); const { pid } = await params; const type = (await searchParams).type || 'standard';
  const [p] = await db.select().from(projects).where(eq(projects.id, pid)); const b = await loadBoq(pid); if (!p || !b) notFound();
  const t = totals(b); const tender = type === 'tender'; const rate = (i: any) => (tender ? tenderRate(b, i) : unitRate(i));
  const billAmt = (bl: any) => billItems(bl).reduce((a, i) => a + i.qty * rate(i), 0);
  const sumBills = b.bills.reduce((a, bl) => a + billAmt(bl), 0);
  const contPS = tender ? (t.base * (1 + b.ohPct / 100) * (1 + b.pfPct / 100)) * b.ctPct / 100 : 0;
  const cover = <div className="pg cover"><div className="logo" style={{ width: 44, height: 44, fontSize: 20 }}>M</div><div style={{ marginTop: 60 }}><div className="mu">Demo Developers Ltd.</div><h1>{TITLE[type]}</h1><h2>{p.name}</h2><p>{p.location}</p></div>
    <table className="meta"><tbody><tr><td>BOQ revision</td><td>{b.revision}</td></tr><tr><td>Status</td><td>{b.status.replace('_', ' ').toLowerCase()}</td></tr><tr><td>Gross floor area</td><td>{nm(p.gfa)} m²</td></tr><tr><td>Prepared</td><td>{dt(new Date())}</td></tr><tr><td>Measurement basis</td><td>Bangladesh National Building Code, PWD measurement rules</td></tr></tbody></table>
    {tender && <p className="mu sm" style={{ marginTop: 30 }}>Rates include the contractor's overhead and profit. Contingency is shown as a provisional sum in the General Summary. Provisional sums and prime cost sums are carried at face value. All amounts in Bangladesh Taka.</p>}</div>;
  let body: any;
  if (type === 'standard' || type === 'tender') body = <>{cover}
    <div className="pg"><h3 className="bh">Preambles</h3><ol className="sm"><li>Quantities are measured net from drawings in accordance with PWD measurement rules unless stated otherwise.</li><li>Rates shall include all materials, wastage, carriage, labour, plant, tools, overheads and profit unless stated otherwise.</li><li>Provisional sums are expended only on the written instruction of the Engineer. Prime cost sums are for nominated supply.</li><li>Dayworks are paid only for work ordered in writing as daywork.</li><li>Concrete rates include shuttering, propping and curing. Reinforcement is measured separately by weight.</li></ol></div>
    {b.bills.map(bl => <div key={bl.id} className="pg"><h3 className="bh">BILL No. {bl.no} · {bl.name.toUpperCase()}</h3>
      <table className="boq"><thead><tr><th style={{ width: 70 }}>Item</th><th>Description</th><th style={{ width: 50 }}>Unit</th><th className="n" style={{ width: 90 }}>Quantity</th><th className="n" style={{ width: 90 }}>Rate (Tk)</th><th className="n" style={{ width: 110 }}>Amount (Tk)</th></tr></thead><tbody>
        {bl.divisions.map(d => <Fragment key={d.id}><tr className="dvh"><td colSpan={6}>{bl.no}.{String(d.no).padStart(2, '0')} {d.name.toUpperCase()}</td></tr>
          {[...new Set(d.items.map(i => i.subDivision))].map(sb => <Fragment key={sb}><tr className="sdh"><td /><td colSpan={5}>{sb}</td></tr>
            {d.items.filter(i => i.subDivision === sb).map(i => <tr key={i.id}><td>{i.code}</td><td>{i.description}{i.type !== 'MEASURED' && <i> ({i.type === 'PC_SUM' ? 'prime cost sum' : i.type.toLowerCase()})</i>}{i.specRef && <div className="sm">Ref: {i.specRef}</div>}</td><td>{i.unit}</td><td className="n">{nm(i.qty)}</td><td className="n">{nm(rate(i))}</td><td className="n">{nm(i.qty * rate(i), 0)}</td></tr>)}</Fragment>)}</Fragment>)}
      </tbody></table>
      <h4>Collection · Bill No. {bl.no}</h4><table className="boq"><tbody>{bl.divisions.map(d => <tr key={d.id}><td style={{ width: 70 }}>{bl.no}.{String(d.no).padStart(2, '0')}</td><td>{d.name}</td><td className="n" style={{ width: 140 }}>{nm(d.items.reduce((a, i) => a + i.qty * rate(i), 0), 0)}</td></tr>)}
        <tr className="tot"><td /><td>Total of Bill No. {bl.no} carried to General Summary</td><td className="n">{nm(billAmt(bl), 0)}</td></tr></tbody></table></div>)}
    <div className="pg"><h3 className="bh">GENERAL SUMMARY</h3><table className="boq"><thead><tr><th style={{ width: 70 }}>Bill</th><th>Description</th><th className="n" style={{ width: 150 }}>Amount (Tk)</th></tr></thead><tbody>
      {b.bills.map(bl => <tr key={bl.id}><td>{bl.no}</td><td>{bl.name}</td><td className="n">{nm(billAmt(bl), 0)}</td></tr>)}
      <tr className="tot"><td /><td>Sub-total</td><td className="n">{nm(sumBills, 0)}</td></tr>
      {tender ? <tr><td /><td>Contingency, provisional sum ({b.ctPct}%)</td><td className="n">{nm(contPS, 0)}</td></tr> : <><tr><td /><td>Overhead {b.ohPct}% on measured work and dayworks</td><td className="n">{nm(t.oh, 0)}</td></tr><tr><td /><td>Contingency {b.ctPct}%</td><td className="n">{nm(t.ct, 0)}</td></tr><tr><td /><td>Profit {b.pfPct}%</td><td className="n">{nm(t.pf, 0)}</td></tr></>}
      <tr className="tot"><td /><td>Contract sum excluding VAT</td><td className="n">{nm(t.contract, 0)}</td></tr><tr><td /><td>VAT {b.vatPct}%</td><td className="n">{nm(t.vat, 0)}</td></tr><tr className="tot"><td /><td>TOTAL {tender ? 'TENDER' : 'ESTIMATED'} SUM CARRIED TO FORM OF TENDER</td><td className="n">{nm(t.grand, 0)}</td></tr></tbody></table>
      <p><b>In words:</b> {takaWords(t.grand)}</p>
      <div className="sig">{['Prepared by (Quantity Surveyor)', 'Checked by (Project Manager)', tender ? 'Contractor signature and seal' : 'Approved by (Finance Controller)'].map(x => <div key={x}>{x}</div>)}</div></div></>;
  if (type === 'abstract' || type === 'estimate') body = <>{cover}<div className="pg"><h3 className="bh">{type === 'abstract' ? 'ABSTRACT OF COST' : 'COST ESTIMATE BY BILL'}</h3><table className="boq"><thead><tr><th>Bill</th><th>Description</th><th className="n">Amount (Tk)</th><th className="n">Share</th><th className="n">Per m²</th></tr></thead><tbody>
    {b.bills.map(bl => { const a = billItems(bl).reduce((s, i) => s + amount(i), 0); return <tr key={bl.id}><td>{bl.no}</td><td>{bl.name}</td><td className="n">{nm(a, 0)}</td><td className="n">{pc(a / t.direct)}</td><td className="n">{nm(a / p.gfa, 0)}</td></tr>; })}
    {[['Direct cost', t.direct], [`Overhead ${b.ohPct}%`, t.oh], [`Contingency ${b.ctPct}%`, t.ct], [`Profit ${b.pfPct}%`, t.pf], ['Contract value', t.contract], [`VAT ${b.vatPct}%`, t.vat], ['Grand total', t.grand]].map(([k, x], i) => <tr key={i} className={[0, 4, 6].includes(i) ? 'tot' : ''}><td /><td>{k}</td><td className="n">{nm(x as number, 0)}</td><td /><td className="n">{nm((x as number) / p.gfa, 0)}</td></tr>)}</tbody></table>
    <p><b>In words:</b> {takaWords(t.grand)}</p>
    {type === 'abstract' && <><h3 className="bh" style={{ marginTop: 24 }}>ABSTRACT OF QUANTITIES</h3><table className="boq"><thead><tr><th>Work or material</th><th className="n">Quantity</th><th>Unit</th><th className="n">Per m² of floor</th></tr></thead><tbody>{abstractQty(b).map(([k, q, un]) => <tr key={k}><td>{k}</td><td className="n">{nm(q)}</td><td>{un}</td><td className="n">{(q / p.gfa).toFixed(3)}</td></tr>)}</tbody></table></>}</div></>;
  if (type === 'rates') body = <>{cover}<div className="pg"><h3 className="bh">ANALYSIS OF RATES</h3><table className="boq sm"><thead><tr><th>Item</th><th>Description</th><th>Unit</th><th className="n">Material</th><th className="n">Wastage + L&amp;L %</th><th className="n">Labour</th><th className="n">Equipment</th><th className="n">Subcontract</th><th className="n">Unit rate</th><th className="n">With OH, cont., profit</th></tr></thead><tbody>
    {b.bills.flatMap(bl => billItems(bl)).filter(i => i.type === 'MEASURED').map(i => <tr key={i.id}><td>{i.code}</td><td>{i.description}</td><td>{i.unit}</td><td className="n">{nm(i.material)}</td><td className="n">{nm(i.wastagePct + i.leadsPct)}</td><td className="n">{nm(i.labour)}</td><td className="n">{nm(i.equipment)}</td><td className="n">{nm(i.subcontract)}</td><td className="n"><b>{nm(unitRate(i))}</b></td><td className="n">{nm(unitRate(i) * factor(b))}</td></tr>)}</tbody></table>
    <p className="sm">Unit rate = material × (1 + wastage % + leads and lifts %) + labour + equipment + subcontract.</p></div></>;
  return <div className="print"><style>{`body{background:#e9e9ec}.print{max-width:900px;margin:0 auto;padding:20px}.bar0{display:flex;gap:8px;margin-bottom:14px}.pg{background:#fff;padding:36px 40px;margin-bottom:16px;box-shadow:0 1px 3px rgba(0,0,0,.08)}.cover h1{font-size:30px;margin:6px 0}.cover h2{font-weight:500;margin:0}.meta{margin-top:40px;width:auto}.meta td{border:0;padding:4px 20px 4px 0}
.bh{font-size:15px;border-bottom:2px solid #1a1d21;padding-bottom:6px;margin:0 0 10px;letter-spacing:.02em}h4{margin:18px 0 6px}.boq{font-size:12.5px}.boq th,.boq td{border:1px solid #d5d6da;padding:5px 7px;vertical-align:top}.boq th{background:#f2f3f5;color:#1a1d21}.dvh td{font-weight:700;background:#f7f7f9}.sdh td{font-style:italic;color:#555}.tot td{font-weight:700;background:#f7f7f9}
.sig{display:flex;gap:30px;margin-top:60px}.sig div{flex:1;border-top:1px solid #1a1d21;padding-top:6px;font-size:12px}
@media print{body{background:#fff}.print{padding:0;max-width:none}.bar0{display:none}.pg{box-shadow:none;margin:0;padding:0 0 10px;page-break-after:always}.boq thead{display:table-header-group}tr{page-break-inside:avoid}}`}</style>
    <div className="bar0"><PrintButton /><a className="btn" href={`/api/export/${pid}?type=${type}`}>Download Excel</a><a className="btn" href={`/boq/${pid}?tab=reports`}>Back</a></div>{body}</div>;
}
