import { desc, eq } from 'drizzle-orm';
import { db, measurements, items } from '@/db';
import { requireUser, currentProject } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { loadBoq } from '@/lib/boq';
import { nm, dtm } from '@/lib/fmt';
import { Head, Badge, Note } from '@/components/ui';
import { Submit } from '@/components/client';
import { recordMeasurement, decideMeasurement } from '@/app/actions/ops';
export default async function Site() {
  const u = await requireUser(); const { project: p } = await currentProject(); const b = (await loadBoq(p.id))!;
  const rows = await db.select({ m: { id: measurements.id, no: measurements.no, location: measurements.location, nos: measurements.nos, length: measurements.length, width: measurements.width, height: measurements.height, qty: measurements.qty, workDate: measurements.workDate, recordedAt: measurements.recordedAt, recordedBy: measurements.recordedBy, status: measurements.status, verifiedBy: measurements.verifiedBy, photoType: measurements.photoType }, i: items }).from(measurements).innerJoin(items, eq(measurements.itemId, items.id)).where(eq(measurements.projectId, p.id)).orderBy(desc(measurements.recordedAt));
  const now = new Date(Date.now() + 6 * 36e5).toISOString().slice(0, 16);
  return <>
    <Head crumb="Construction › Site measurement book" title="Site measurement book" sub={`${p.name}. Work done is measured on site, photographed, and verified jointly before it counts for billing.`} />
    {b.status !== 'APPROVED' && <Note tone="wa">Site measurement opens once this project's BOQ is approved.</Note>}
    {b.status === 'APPROVED' && can(u.role, 'mb.create') && <div className="card"><h3>New measurement</h3><form action={recordMeasurement}>
      <div className="fgrid"><label className="f" style={{ gridColumn: '1/-1' }}>BOQ item<select name="itemId">{b.bills.map(bl => <optgroup key={bl.id} label={`Bill ${bl.no} · ${bl.name}`}>{bl.divisions.flatMap(d => d.items).filter(i => i.type === 'MEASURED').map(i => <option key={i.id} value={i.id}>{i.code} · {i.description.slice(0, 130)} · {nm(i.executedQty)}/{nm(i.qty)} {i.unit}</option>)}</optgroup>)}</select></label>
        <label className="f">Location<input name="location" required placeholder="7th floor, grid A–D" /></label>{['nos', 'length', 'width', 'height'].map(k => <label key={k} className="f">{k === 'nos' ? 'Number' : k.charAt(0).toUpperCase() + k.slice(1)}<input name={k} type="number" step="any" /></label>)}
        <label className="f">Work done on<input name="workDate" type="datetime-local" required defaultValue={now} /></label><label className="f">Site photo (required)<input name="photo" type="file" accept="image/*" capture="environment" required /></label></div>
      <div className="row" style={{ marginTop: 12 }}><span className="mu sm">Rules: photo required; must be recorded within 48 hours of the work; cannot exceed the BOQ quantity. Blank dimensions count as 1.</span><span className="sp" /><Submit>Submit measurement</Submit></div></form></div>}
    <div className="tw"><table><thead><tr><th>MB</th><th>Item</th><th>Location</th><th>Dimensions</th><th className="n">Quantity</th><th>Work done</th><th>Photo</th><th>Status</th><th /></tr></thead><tbody>
      {rows.length ? rows.map(({ m, i }) => <tr key={m.id}><td><b>{m.no}</b><div className="mu sm">{m.recordedBy}</div></td><td>{i.code}<div className="mu sm">{i.description.slice(0, 55)}</div></td><td>{m.location}</td><td className="sm">{[m.nos, m.length, m.width, m.height].map(x => x ?? '–').join(' × ')}</td><td className="n">{nm(m.qty)} {i.unit}</td><td>{dtm(m.workDate)}<div className="mu sm">recorded {dtm(m.recordedAt)}</div></td>
        <td>{m.photoType ? <a href={`/api/photo/${m.id}`} target="_blank"><img src={`/api/photo/${m.id}`} alt={`Site photo ${m.no}`} style={{ width: 56, height: 42, objectFit: 'cover', borderRadius: 6 }} /></a> : <span className="mu sm">Imported record</span>}</td>
        <td><Badge s={m.status} />{m.verifiedBy && <div className="mu sm">{m.verifiedBy}</div>}</td>
        <td>{m.status === 'SUBMITTED' && can(u.role, 'mb.verify') && <div className="row"><form action={decideMeasurement.bind(null, m.id, true)}><Submit className="sm p">Verify</Submit></form><form action={decideMeasurement.bind(null, m.id, false)}><Submit className="sm x">Reject</Submit></form></div>}</td></tr>) : <tr><td colSpan={9} className="empty">No measurements yet.</td></tr>}</tbody></table></div>
  </>;
}
