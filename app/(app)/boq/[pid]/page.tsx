import Link from 'next/link';
import { notFound } from 'next/navigation';
import { asc, desc, eq } from 'drizzle-orm';
import { db, projects, submissions, approvalSteps, boqVersions, boqComments, changeOrders } from '@/db';
import { requireUser } from '@/lib/auth';
import { can, ROLE_LABEL } from '@/lib/rbac';
import { loadBoq, totals, validate, score, unitRate, amount, rule, billItems, sumItems, resources, mw, factor } from '@/lib/boq';
import { nm, tk, cr, pc, dt, dtm } from '@/lib/fmt';
import { Head, Badge, Kpis, Bar, Note, nice } from '@/components/ui';
import { Submit } from '@/components/client';
import { CellInput } from '@/components/forms';
import Timeline from '@/components/Timeline';
import { submitBoq, setMarkups, addItem, deleteItem, importQuantities, releaseBill, addComment } from '@/app/actions/boq';

const TABS = [['bill', 'Bill of quantities'], ['validation', 'Validation'], ['analysis', 'Estimate analysis'], ['phases', 'Bills and phases'], ['versions', 'Versions'], ['comments', 'Comments'], ['reports', 'Reports and export']];

export default async function BoqPage({ params, searchParams }: { params: Promise<{ pid: string }>; searchParams: Promise<Record<string, string>> }) {
  const { pid } = await params; const sp = await searchParams; const u = await requireUser();
  const [p] = await db.select().from(projects).where(eq(projects.id, pid)); if (!p) notFound();
  const b = await loadBoq(pid); if (!b) notFound();
  const t = totals(b), v = validate(b, p.budget), sc = score(v), ed = can(u.role, 'boq.edit') && b.status === 'DRAFT', approved = b.status === 'APPROVED';
  const errs = v.filter(x => x.sev === 'Error').length; const tab = sp.tab || 'bill';
  const [sub] = await db.select().from(submissions).where(eq(submissions.boqId, b.id)).orderBy(desc(submissions.submittedAt)).limit(1);
  const steps = sub ? await db.select().from(approvalSteps).where(eq(approvalSteps.submissionId, sub.id)).orderBy(asc(approvalSteps.seq)) : [];
  const flagged = new Map<string, string>(); v.forEach(f => { if (!flagged.has(f.code) || f.sev === 'Error') flagged.set(f.code, f.sev); });
  const its = b.bills.flatMap(x => billItems(x)); const fbill = sp.bill ? Number(sp.bill) : 0;
  const statusTone = approved ? 'ok' : b.status === 'DRAFT' ? '' : 'in';
  const href = (k: string, extra = '') => `/boq/${pid}?tab=${k}${extra}`;

  let body: any = null;
  if (tab === 'bill') body = <>
    <div className="row" style={{ marginBottom: 12 }}><span className="mu sm">Show bill:</span>
      {[0, ...b.bills.map(x => x.no)].map(n => <Link key={n} href={href('bill', n ? `&bill=${n}` : '')} className={`btn sm ${fbill === n ? 'p' : ''}`}>{n ? `${n}` : 'All'}</Link>)}
      <span className="sp" />{ed && <details className="more"><summary className="btn sm">Import quantities</summary><div className="card" style={{ position: 'absolute', right: 22, zIndex: 5, width: 380 }}>
        <form action={importQuantities.bind(null, pid)}><p className="mu sm" style={{ marginTop: 0 }}>Paste from Excel: item code and quantity on each line.</p><textarea name="text" rows={6} style={{ width: '100%' }} placeholder={'3.04.003, 61.5\n3.05.001, 210'} /><div className="row" style={{ marginTop: 8 }}><span className="sp" /><Submit>Import</Submit></div></form></div></details>}</div>
    {sp.imported && <Note tone="ok">{sp.imported} quantities imported.{sp.bad ? ` Not found: ${sp.bad}` : ''}</Note>}
    <div className="tw"><table><thead><tr><th>Item</th><th>Description</th><th>Unit</th><th className="n">Quantity</th><th className="n">Rate (Tk)</th><th className="n">Amount (Tk)</th>{approved && <th>Done</th>}<th /></tr></thead><tbody>
      {b.bills.filter(x => !fbill || x.no === fbill).map(bl => <BillRows key={bl.id} bl={bl} ed={ed} approved={approved} pid={pid} flagged={flagged} />)}
    </tbody></table></div></>;

  if (tab === 'validation') body = <div className="half"><div className="card"><h3>Findings · quality score {sc}/100</h3>{v.length ? v.map((f, i) => <div key={i} style={{ marginBottom: 8 }}><Badge s={f.sev}>{f.sev}</Badge> <b>{f.code}</b> {f.msg}</div>) : <div className="mu">All checks passed.</div>}</div>
    <div className="card"><h3>Rules checked</h3><table><tbody>{[['Error', 'Quantity or unit rate is zero'], ['Warning', 'Rate more than 20% away from the rate library'], ['Warning', 'Duplicate description in the same division'], ['Warning', 'Concrete not in m³, reinforcement not in kg'], ['Warning', 'Preliminaries above 15% of measured work'], ['Warning', 'Provisional and PC sums above 15% of contract value'], ['Info', 'Items over Tk 50 lakh without a take-off sheet'], ['Info', 'Estimate more than 10% above budget']].map(([s, r], i) => <tr key={i}><td><Badge s={s}>{s}</Badge></td><td>{r}</td></tr>)}</tbody></table><p className="mu sm">Errors block submission. Score: 100 minus 15 per error, 4 per warning, 2 per info.</p></div></div>;

  if (tab === 'analysis') { const r = resources(b); const top = its.map(i => [i, amount(i)] as const).sort((x, y) => y[1] - x[1]).slice(0, 10); let cum = 0;
    const sens: [string, number][] = [['Steel price up 10%', its.filter(i => /^Deformed bar/.test(i.description)).reduce((a, i) => a + i.qty * mw(i) * 0.1, 0)], ['Cement, sand and brick up 10%', its.filter(i => /^(RCC|PCC|Plain|Brick|Cement plaster)/.test(i.description)).reduce((a, i) => a + i.qty * mw(i) * 0.1, 0)], ['Labour wages up 15%', its.reduce((a, i) => a + i.qty * i.labour * 0.15, 0)], ['Three-month delay: extra site overheads', its.filter(i => i.unit === 'month').reduce((a, i) => a + amount(i) / i.qty * 3, 0)]].map(([k, x]) => [k as string, (x as number) * factor(b)]);
    body = <><Kpis items={[['Cost per m²', tk(t.contract / p.gfa), `${nm(p.gfa)} m² gross floor area`], ['Cost per sft', tk(t.contract / p.gfa / 10.764), 'Contract value excl. VAT'], ['Estimate vs budget', pc(t.contract / p.budget), t.contract > p.budget ? `Over by ${cr(t.contract - p.budget)}` : 'Within budget'], ['Items', String(its.length), `${its.filter(i => i.takeoffs?.length).length} measured by take-off`]]} />
      <div className="two"><div><div className="card"><h3>Estimate vs budget by bill</h3><div style={{ overflow: 'auto' }}><table><thead><tr><th>Bill</th><th className="n">Estimate</th><th className="n">Budget</th><th className="n">Variance</th><th className="n">Per m²</th></tr></thead><tbody>
        {b.bills.map(bl => { const a = sumItems(billItems(bl)); const bud = bl.budget || 0; return <tr key={bl.id}><td>{bl.no}. {bl.name}</td><td className="n">{tk(a)}</td><td className="n">{bud ? tk(bud) : '—'}</td><td className="n" style={{ color: bud && a > bud ? '#c0392b' : undefined }}>{bud ? pc(a / bud - 1) : '—'}</td><td className="n">{tk(a / p.gfa)}</td></tr>; })}</tbody></table></div></div>
        <div className="card"><h3>Biggest cost items</h3><div style={{ overflow: 'auto' }}><table><tbody>{top.map(([i, a]) => { cum += a; return <tr key={i.id}><td><Link className="ln" href={`/boq/${pid}/item/${i.id}`}>{i.code}</Link> {i.description}</td><td className="n">{tk(a)}</td><td className="n mu">{pc(cum / t.direct)} cum.</td></tr>; })}</tbody></table></div></div></div>
        <div><div className="card"><h3>Cost by resource</h3>{Object.entries(r).map(([k, x]) => <div key={k} style={{ marginBottom: 10 }}><div className="row" style={{ marginBottom: 4 }}><span>{k}</span><span className="sp" /><span className="mu sm">{tk(x)} · {pc(x / t.direct)}</span></div><Bar f={x / t.direct} /></div>)}</div>
          <div className="card"><h3>Risk and sensitivity</h3><table><tbody>{sens.map(([k, x]) => <tr key={k}><td>{k}</td><td className="n">+{tk(x)}</td><td className="n mu">{pc(x / t.contract)}</td></tr>)}</tbody></table><p className="sm mu">Contingency in this estimate: {tk(t.ct)} ({b.ctPct}%). {sens[0][1] + sens[1][1] > t.ct ? <b style={{ color: '#c0392b' }}>Not enough to cover a 10% rise in steel and cement together.</b> : 'Enough to cover a 10% rise in steel and cement together.'}</p></div></div></div></>; }

  if (tab === 'phases') body = <><Note tone="in">Spending is only allowed against bills that have been released. Requisitions against a closed bill are blocked. {approved ? '' : 'The BOQ must be approved before any bill can be released.'}</Note>
    <div className="tw"><table><thead><tr><th>Bill</th><th>Phase</th><th className="n">Amount</th><th className="n">Done</th><th>Status</th><th /></tr></thead><tbody>{b.bills.map(bl => { const xs = billItems(bl); const a = sumItems(xs), d = xs.reduce((s, i) => s + i.executedQty * unitRate(i), 0); return <tr key={bl.id}><td>{bl.no}. {bl.name}</td><td>{bl.phase}</td><td className="n">{tk(a)}</td><td className="n">{pc(a ? d / a : 0)}</td><td><Badge s={bl.released ? 'RELEASED' : 'LOCKED'}>{bl.released ? 'Released' : 'Closed'}</Badge></td>
      <td>{approved && can(u.role, 'phase.release') && <form action={releaseBill.bind(null, bl.id, !bl.released)}><Submit className="sm">{bl.released ? 'Close' : 'Release for spending'}</Submit></form>}</td></tr>; })}</tbody></table></div></>;

  if (tab === 'versions') { const vs = await db.select().from(boqVersions).where(eq(boqVersions.boqId, b.id)).orderBy(asc(boqVersions.approvedAt)); const cos = await db.select().from(changeOrders).where(eq(changeOrders.boqId, b.id)); const sel = vs.find(x => x.revision === sp.v);
    body = <><div className="tw"><table><thead><tr><th>Revision</th><th>Approved</th><th>By</th><th>Reason</th><th className="n">Contract value</th><th /></tr></thead><tbody>{vs.length ? vs.map(x => <tr key={x.id}><td><b>{x.revision}</b></td><td>{dt(x.approvedAt)}</td><td>{x.approvedBy}</td><td>{x.reason}</td><td className="n">{cr(x.total)}</td><td><Link className="ln" href={href('versions', `&v=${encodeURIComponent(x.revision)}`)}>Compare with current</Link></td></tr>) : <tr><td colSpan={6} className="empty">No approved version yet.</td></tr>}</tbody></table></div>
      {sel && <div className="card"><h3>{sel.revision} compared with current ({b.revision})</h3><table><thead><tr><th>Bill</th><th className="n">{sel.revision}</th><th className="n">Current</th><th className="n">Change</th></tr></thead><tbody>{(sel.snapshot as any).bills.map((x: any) => { const cur = sumItems(billItems(b.bills.find(y => y.no === x.no)!)); return <tr key={x.no}><td>{x.no}. {x.name}</td><td className="n">{tk(x.amount)}</td><td className="n">{tk(cur)}</td><td className="n" style={{ color: Math.abs(cur - x.amount) > 1 ? '#c0392b' : undefined }}>{Math.abs(cur - x.amount) > 1 ? (cur > x.amount ? '+' : '') + tk(cur - x.amount) : '—'}</td></tr>; })}</tbody></table></div>}
      <p className="mu sm">{cos.filter(c => c.status === 'APPROVED').length} approved change orders. <Link className="ln" href="/boq/changes">Open change orders</Link></p></>; }

  if (tab === 'comments') { const cs = await db.select().from(boqComments).where(eq(boqComments.boqId, b.id)).orderBy(desc(boqComments.at));
    body = <div className="card" style={{ maxWidth: 760 }}><form action={addComment.bind(null, b.id)} className="inl" style={{ marginBottom: 14 }}><label className="f" style={{ flex: 1 }}>Add a comment<input name="text" placeholder="Note for the team" /></label><Submit>Post</Submit></form>
      <div className="act">{cs.length ? cs.map(c => <div key={c.id}><span className="av">{c.author.split(' ').map(w => w[0]).join('').slice(0, 2)}</span><span><b>{c.author}</b> <span className="mu sm">{dtm(c.at)}</span><br />{c.text}</span></div>) : <div className="mu">No comments yet.</div>}</div></div>; }

  if (tab === 'reports') body = <div className="grid">{[['standard', 'Standard BOQ', 'Bills with collection pages and a general summary, at estimate rates'], ['tender', 'Tender BOQ for the client', 'Overhead and profit built into each rate, contingency as a provisional sum'], ['abstract', 'Abstract of cost and quantities', 'Bill totals, markups and key quantities per m²'], ['rates', 'Rate analysis', 'Material, wastage, leads and lifts, labour, equipment and subcontract for every item'], ['estimate', 'Internal cost estimate', 'Direct cost by bill with overhead, contingency, profit and VAT']].map(([k, n, d]) =>
    <div key={k} className="card"><h3>{n}</h3><p className="mu sm" style={{ minHeight: 40 }}>{d}</p><div className="row"><Link className="btn sm" href={`/print/boq/${pid}?type=${k}`} target="_blank">Open printable</Link><a className="btn sm" href={`/api/export/${pid}?type=${k}`}>Excel</a></div></div>)}</div>;

  return <>
    <Head crumb="Construction › BOQ and estimation" title={`BOQ · ${p.name}`} sub={<>{b.revision} · <span className={`b ${statusTone}`}>{nice(b.status)}</span> · {its.length} items · {p.location}</>}>
      {ed && <form action={submitBoq.bind(null, pid)}><Submit disabled={errs > 0} confirm={`Submit this BOQ (${cr(t.contract)}) for approval? It will go to ${rule(t.contract).chain.map(r => ROLE_LABEL[r]).join(' → ')}.`}>Submit for approval</Submit></form>}
      {approved && <Link className="btn" href="/boq/changes">Raise change order</Link>}
    </Head>
    {errs > 0 && b.status === 'DRAFT' && <Note tone="er">{errs} validation error{errs > 1 ? 's' : ''} must be fixed before this BOQ can be submitted. <Link className="ln" href={href('validation')}>See validation</Link></Note>}
    {approved && <Note tone="ok">Baseline locked as {b.revision}. Quantities and rates change only through approved change orders. Procurement and site measurement are checked against this BOQ.</Note>}
    <Kpis items={[['Contract value (excl. VAT)', cr(t.contract), `Grand total with VAT ${cr(t.grand)}`], ['Cost per m²', tk(t.contract / p.gfa), `Budget ${cr(p.budget)} · ${pc(t.contract / p.budget)}`], ['Quality score', `${sc}/100`, `${v.length} findings`, href('validation')], ['Approval rule', rule(t.contract).chain.length + ' approvers', rule(t.contract).text]]} />
    <div className="card"><div className="row" style={{ marginBottom: sub && b.status !== 'DRAFT' ? 12 : 0 }}><b>{sub && b.status !== 'DRAFT' ? `${sub.no}` : 'Not submitted'}</b>
      <span className="mu sm">{sub && b.status !== 'DRAFT' ? `submitted by ${sub.submittedBy} on ${dt(sub.submittedAt)} · ${cr(sub.value)}` : `On submit it goes to ${rule(t.contract).chain.map(r => ROLE_LABEL[r]).join(' → ')}`}</span><span className="sp" /><Link className="ln sm" href="/boq/submissions">All submissions</Link></div>
      {sub && b.status !== 'DRAFT' && <Timeline s={sub} steps={steps} />}
      {sub && b.status === 'DRAFT' && sub.status === 'RETURNED' && (() => { const r = steps.find(x => x.status === 'RETURNED'); return r && <div className="note wa" style={{ margin: '12px 0 0' }}><b>{sub.no}</b> was returned by {r.approver} ({ROLE_LABEL[r.role]}) on {dt(r.actedAt)}: “{r.comment}”</div>; })()}</div>
    <div className="two" style={{ gridTemplateColumns: 'minmax(0,1fr)' }}>
      <div className="tabs">{TABS.map(([k, l]) => <Link key={k} href={href(k)} className={tab === k ? 'on' : ''}>{l}{k === 'validation' && v.length ? ` (${v.length})` : ''}</Link>)}</div></div>
    {body}
    {tab === 'bill' && <div className="half"><div className="card"><h3>Estimate summary</h3><table><tbody>{[['Measured work and dayworks', t.base], [`Overhead ${b.ohPct}%`, t.oh], [`Contingency ${b.ctPct}%`, t.ct], [`Profit ${b.pfPct}%`, t.pf], ['Provisional sums', t.ps], ['Prime cost sums', t.pc], ['Contract value', t.contract], [`VAT ${b.vatPct}%`, t.vat], ['Grand total', t.grand]].map(([k, x], i) => <tr key={i} className={i === 6 || i === 8 ? 'st' : ''}><td>{k}</td><td className="n">{tk(x as number)}</td></tr>)}</tbody></table></div>
      <div className="card"><h3>Markups</h3>{ed ? <form action={setMarkups.bind(null, b.id)}><div className="fgrid">{[['ohPct', 'Overhead %'], ['ctPct', 'Contingency %'], ['pfPct', 'Profit %'], ['vatPct', 'VAT %']].map(([k, l]) => <label key={k} className="f">{l}<input name={k} type="number" step="any" defaultValue={(b as any)[k]} /></label>)}</div><div className="row" style={{ marginTop: 10 }}><span className="sp" /><Submit>Save markups</Submit></div></form> : <p className="mu">Overhead {b.ohPct}%, contingency {b.ctPct}%, profit {b.pfPct}%, VAT {b.vatPct}%. Markups apply to measured work and dayworks; provisional and PC sums are carried at face value.</p>}</div></div>}
  </>;
}

function BillRows({ bl, ed, approved, pid, flagged }: any) {
  return <>
    <tr className="dv"><td colSpan={8}>BILL No. {bl.no} · {bl.name.toUpperCase()} <span className="mu" style={{ fontWeight: 500 }}>· {bl.phase}{approved ? (bl.released ? ' · released' : ' · closed for spending') : ''}</span></td></tr>
    {bl.divisions.map((d: any) => { const subs = [...new Set(d.items.map((i: any) => i.subDivision))] as string[]; return <DivRows key={d.id} d={d} bl={bl} subs={subs} ed={ed} approved={approved} pid={pid} flagged={flagged} />; })}
    <tr className="st"><td /><td colSpan={4}>Total of Bill No. {bl.no} carried to summary</td><td className="n">{nm(sumItems(billItems(bl)), 0)}</td><td colSpan={2} /></tr>
  </>;
}
function DivRows({ d, bl, subs, ed, approved, pid, flagged }: any) {
  return <>
    <tr className="sec"><td colSpan={8}>{bl.no}.{String(d.no).padStart(2, '0')} {d.name}</td></tr>
    {subs.map(sb => <SubRows key={sb} sb={sb} rows={d.items.filter((i: any) => i.subDivision === sb)} ed={ed} approved={approved} pid={pid} flagged={flagged} />)}
    {ed && <tr><td /><td colSpan={7}><details className="more"><summary className="sm">+ Add item to {d.name}</summary><form action={addItem.bind(null, d.id)} className="inl" style={{ marginTop: 8 }}>
      <label className="f">Sub-division<input name="subDivision" defaultValue={subs[0]} /></label><label className="f" style={{ flex: 2, minWidth: 220 }}>Description<input name="description" /></label>
      <label className="f">Type<select name="type"><option value="MEASURED">Measured</option><option value="PROVISIONAL">Provisional sum</option><option value="PC_SUM">PC sum</option><option value="DAYWORK">Daywork</option></select></label>
      <label className="f">Unit<input name="unit" defaultValue="m²" style={{ width: 70 }} /></label><label className="f">Quantity<input name="qty" type="number" step="any" style={{ width: 100 }} /></label><label className="f">Rate<input name="rate" type="number" step="any" style={{ width: 100 }} /></label><Submit>Add</Submit></form></details></td></tr>}
  </>;
}
function SubRows({ sb, rows, ed, approved, pid, flagged }: any) {
  return <>
    <tr className="sd"><td /><td colSpan={7}>{sb}</td></tr>
    {rows.map((i: any) => { const f = flagged.get(i.code); const r = unitRate(i); return <tr key={i.id}>
      <td style={{ whiteSpace: 'nowrap' }}><Link className="ln" href={`/boq/${pid}/item/${i.id}`}>{i.code}</Link>{f && <> <Badge s={f}>{f === 'Error' ? '!' : '?'}</Badge></>}</td>
      <td style={{ minWidth: 260 }}>{i.description}{i.type !== 'MEASURED' && <> <Badge s="INFO">{nice(i.type).replace('Pc sum', 'PC sum')}</Badge></>}{i.specRef && <div className="mu sm">Spec: {i.specRef}</div>}</td>
      <td>{i.unit}</td>
      <td className="n">{i.takeoffs?.length ? <Link className="ln" href={`/boq/${pid}/item/${i.id}`} title="Measured by take-off">{nm(i.qty)}</Link> : ed ? <CellInput id={i.id} field="qty" value={i.qty} /> : nm(i.qty)}</td>
      <td className="n">{ed ? <CellInput id={i.id} field="rate" value={r} /> : nm(r)}</td>
      <td className="n">{nm(i.qty * r, 0)}</td>
      {approved && <td style={{ width: 90 }}><Bar f={i.qty ? i.executedQty / i.qty : 0} /></td>}
      <td>{ed && <form action={deleteItem.bind(null, i.id)}><Submit className="x sm" confirm={`Delete ${i.code}?`}>×</Submit></form>}</td></tr>; })}
  </>;
}
