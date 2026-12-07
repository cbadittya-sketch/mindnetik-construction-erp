import Link from 'next/link';
import { notFound } from 'next/navigation';
import { asc, desc, eq } from 'drizzle-orm';
import { db, items, divisions, bills, boqs, projects, takeoffs, rateLibrary, requisitions, measurements, changeOrders } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { unitRate, mw, factor } from '@/lib/boq';
import { nm, tk, dt, pc } from '@/lib/fmt';
import { Head, Badge, Note, Bar } from '@/components/ui';
import { Submit, TakeoffEditor } from '@/components/client';
import { saveBuildup, saveTakeoff } from '@/app/actions/boq';

export default async function ItemPage({ params }: { params: Promise<{ pid: string; id: string }> }) {
  const { pid, id } = await params; const u = await requireUser();
  const [r] = await db.select({ i: items, d: divisions, b: bills, boq: boqs, p: projects }).from(items).innerJoin(divisions, eq(items.divisionId, divisions.id)).innerJoin(bills, eq(divisions.billId, bills.id)).innerJoin(boqs, eq(bills.boqId, boqs.id)).innerJoin(projects, eq(boqs.projectId, projects.id)).where(eq(items.id, id));
  if (!r) notFound(); const { i, d, b, boq, p } = r;
  const tos = await db.select().from(takeoffs).where(eq(takeoffs.itemId, id)).orderBy(asc(takeoffs.sort));
  const lib = await db.select().from(rateLibrary).where(eq(rateLibrary.unit, i.unit)).orderBy(asc(rateLibrary.code));
  const reqs = await db.select().from(requisitions).where(eq(requisitions.itemId, id)).orderBy(desc(requisitions.createdAt));
  const mbs = await db.select().from(measurements).where(eq(measurements.itemId, id)).orderBy(desc(measurements.recordedAt));
  const cos = await db.select().from(changeOrders).where(eq(changeOrders.itemId, id));
  const ed = can(u.role, 'boq.edit') && boq.status === 'DRAFT'; const rate = unitRate(i as any); const committed = reqs.filter(x => !['REJECTED', 'BLOCKED'].includes(x.status)).reduce((a, x) => a + x.qty, 0);
  const meas = i.type === 'MEASURED';
  return <>
    <Head crumb={<><Link className="ln" href={`/boq/${pid}`}>BOQ · {p.name}</Link> › Bill {b.no} › {d.name}</>} title={`Item ${i.code}`} sub={<>{i.description} · {i.subDivision}</>}>
      <Link className="btn" href={`/boq/${pid}?tab=bill&bill=${b.no}`}>Back to bill</Link></Head>
    {!ed && <Note tone={boq.status === 'APPROVED' ? 'ok' : 'in'}>{boq.status === 'APPROVED' ? 'This BOQ is approved and locked. Changes go through a change order.' : can(u.role, 'boq.edit') ? 'This BOQ is with the approvers, so it cannot be edited now.' : 'Read only for your role.'}</Note>}
    <div className="grid">{[['Quantity', `${nm(i.qty)} ${i.unit}`, tos.length ? `From ${tos.length} take-off rows` : 'Entered directly'], ['Unit rate', tk(rate), `Contract rate ${tk(meas || i.type === 'DAYWORK' ? rate * factor(boq) : rate)}`], ['Amount', tk(i.qty * rate), i.refRate ? `Library ${tk(i.refRate)} · ${pc(rate / i.refRate - 1)} difference` : ''], ['Progress', pc(i.qty ? i.executedQty / i.qty : 0), `${nm(i.executedQty)} ${i.unit} done · ${nm(committed)} requisitioned`]].map(([k, v, s]) => <div key={k} className="card"><div className="k">{k}</div><div className="v">{v}</div><div className="mu sm">{s}</div></div>)}</div>
    <div className="two"><div>
      {meas && <div className="card"><h3>Quantity take-off</h3><p className="mu sm" style={{ marginTop: 0 }}>Measure from drawings by location. Leave a dimension blank if it does not apply. Saving replaces the BOQ quantity with the total.</p>
        <TakeoffEditor itemId={id} unit={i.unit} editable={ed} save={saveTakeoff} initial={tos.map(t => ({ description: t.description, nos: t.nos == null ? '' : String(t.nos), length: t.length == null ? '' : String(t.length), width: t.width == null ? '' : String(t.width), height: t.height == null ? '' : String(t.height) }))} /></div>}
      <div className="card"><h3>History on site</h3><table><thead><tr><th>Record</th><th>Date</th><th className="n">Quantity</th><th>Status</th></tr></thead><tbody>
        {[...reqs.map(x => [x.no, x.createdAt, x.qty, x.status, 'Requisition: ' + x.purpose]), ...mbs.map(x => [x.no, x.recordedAt, x.qty, x.status, 'Measurement: ' + x.location]), ...cos.map(x => [x.no, x.createdAt, x.newQty, x.status, 'Change order: ' + x.reason])].map((x: any) => <tr key={x[0]}><td>{x[0]}<div className="mu sm">{x[4]}</div></td><td>{dt(x[1])}</td><td className="n">{nm(x[2])}</td><td><Badge s={x[3]} /></td></tr>)}
        {!reqs.length && !mbs.length && !cos.length && <tr><td colSpan={4} className="empty">No requisitions, measurements or change orders yet.</td></tr>}</tbody></table></div></div>
      <div><div className="card"><h3>{meas ? 'Rate build-up' : 'Rate'}</h3>
        <form action={saveBuildup.bind(null, id)}><div className="fgrid" style={{ gridTemplateColumns: '1fr 1fr' }}>
          {meas ? [['material', 'Material, per unit'], ['wastagePct', 'Wastage %'], ['leadsPct', 'Leads and lifts %'], ['labour', 'Labour, per unit'], ['equipment', 'Equipment, per unit'], ['subcontract', 'Subcontract, per unit']].map(([k, l]) => <label key={k} className="f">{l}<input name={k} type="number" step="any" defaultValue={Math.round((i as any)[k] * 100) / 100} disabled={!ed} /></label>)
            : <label className="f">Rate<input name="fixedRate" type="number" step="any" defaultValue={i.fixedRate} disabled={!ed} /></label>}
        </div>
          {meas && <table style={{ marginTop: 10 }}><tbody><tr><td>Material with wastage and carriage</td><td className="n">{nm(mw(i as any))}</td></tr><tr><td>Labour + equipment + subcontract</td><td className="n">{nm(i.labour + i.equipment + i.subcontract)}</td></tr><tr className="st"><td>Unit rate</td><td className="n">{nm(rate)}</td></tr></tbody></table>}
          <div className="fgrid" style={{ marginTop: 10 }}><label className="f" style={{ gridColumn: '1/-1' }}>Description<textarea name="description" rows={3} defaultValue={i.description} disabled={!ed} /></label><label className="f">Unit<input name="unit" defaultValue={i.unit} disabled={!ed} /></label><label className="f">Specification / SoR reference<input name="specRef" defaultValue={i.specRef || ''} disabled={!ed} placeholder="e.g. PWD SoR item no." /></label></div>
          {ed && <div className="row" style={{ marginTop: 10 }}><span className="sp" /><Submit>Save</Submit></div>}</form></div>
        {meas && <div className="card"><h3>Rate library</h3><p className="mu sm" style={{ marginTop: 0 }}>Linked: {i.libraryCode || 'none'} · {lib.length} library rates in {i.unit}.</p>
          {ed ? <form action={saveBuildup.bind(null, id)}><input type="hidden" name="apply" value="library" /><select name="libraryCode" defaultValue={i.libraryCode || ''} style={{ width: '100%' }}>{lib.map(l => <option key={l.code} value={l.code}>{l.code} · {l.description.slice(0, 70)} · {nm(l.rate)}</option>)}</select><div className="row" style={{ marginTop: 8 }}><span className="sp" /><Submit className="">Use this library rate</Submit></div></form> : <Link className="ln" href="/rates">Open rate library</Link>}</div>}
      </div></div>
  </>;
}
