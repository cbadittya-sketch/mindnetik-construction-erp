import { asc, eq } from 'drizzle-orm';
import { db, raBills } from '@/db';
import { requireUser, currentProject } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { loadBoq, allItems, unitRate, factor } from '@/lib/boq';
import { tk, cr, dt } from '@/lib/fmt';
import { Head, Kpis, Note, Badge } from '@/components/ui';
import { Submit } from '@/components/client';
import { certifyRa, receiveRa } from '@/app/actions/ops';
export default async function Billing() {
  const u = await requireUser(); const { project: p } = await currentProject(); const b = (await loadBoq(p.id))!;
  const ras = await db.select().from(raBills).where(eq(raBills.projectId, p.id)).orderBy(asc(raBills.date));
  const cum = allItems(b).reduce((a, i) => a + i.executedQty * unitRate(i), 0) * factor(b), prev = ras.reduce((a, r) => a + r.gross, 0), g = cum - prev;
  const lines: [string, number][] = [['Gross value of work this bill', g], ['Less retention 5%', -g * 0.05], ['Less mobilisation advance recovery 10%', -g * 0.1], ['Less AIT deducted at source 5%', -g * 0.05], ['Net payable', g * 0.8]];
  const n = 'RA-' + String(ras.length + 1).padStart(2, '0');
  return <>
    <Head crumb="Construction › RA billing" title="Running account bills" sub={`${p.name}. Gross = verified quantities × contract rates. Certifying posts the bill to accounts.`} />
    {b.status !== 'APPROVED' ? <Note tone="wa">RA billing starts once the BOQ is approved and work is measured.</Note> : <>
      <Kpis items={[['Cumulative work done', cr(cum), 'Verified measurement book quantities'], ['Previously certified', cr(prev), `${ras.length} RA bills`], ['Retention held', cr(ras.reduce((a, r) => a + r.retention, 0)), '5% of each bill']]} />
      <div className="card" style={{ maxWidth: 640 }}><h3>Draft {n}</h3><table><tbody>{lines.map(([k, x], i) => <tr key={k} className={i === 4 ? 'st' : ''}><td>{k}</td><td className="n">{tk(x)}</td></tr>)}</tbody></table>
        <div className="row" style={{ marginTop: 12 }}><span className="mu sm">{g < 1000 ? 'No new verified work since the last bill.' : ''}</span><span className="sp" />{can(u.role, 'ra.certify') ? <form action={certifyRa}><Submit disabled={g < 1000} confirm={`Certify ${n} for ${tk(g)}?`}>Certify {n}</Submit></form> : <span className="mu sm">Finance Controller certifies.</span>}</div></div></>}
    <div className="tw"><table><thead><tr><th>Bill</th><th>Date</th><th className="n">Gross</th><th className="n">Retention</th><th className="n">Advance</th><th className="n">AIT</th><th className="n">Net</th><th>Payment</th><th /></tr></thead><tbody>
      {ras.length ? ras.map(r => <tr key={r.id}><td><b>{r.no}</b><div className="mu sm">{r.certifiedBy}</div></td><td>{dt(r.date)}</td><td className="n">{tk(r.gross)}</td><td className="n">{tk(r.retention)}</td><td className="n">{tk(r.advance)}</td><td className="n">{tk(r.ait)}</td><td className="n"><b>{tk(r.net)}</b></td><td>{r.paidAt ? <Badge s="PAID">Received {dt(r.paidAt)}</Badge> : <Badge s="DUE">Due</Badge>}</td>
        <td>{!r.paidAt && can(u.role, 'acc.manage') && <form action={receiveRa.bind(null, r.id)}><Submit className="sm">Record payment</Submit></form>}</td></tr>) : <tr><td colSpan={9} className="empty">No RA bills yet.</td></tr>}</tbody></table></div>
  </>;
}
