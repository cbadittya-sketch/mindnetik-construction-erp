import Link from 'next/link';
import { db, projects } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { loadBoq, totals, allItems, unitRate, factor } from '@/lib/boq';
import { cr, nm, pc, dt } from '@/lib/fmt';
import { Head, Badge, Bar } from '@/components/ui';
import { Submit } from '@/components/client';
import { createProject } from '@/app/actions/boq';
export default async function Projects() {
  const u = await requireUser(); const ps = await db.select().from(projects).orderBy(projects.code);
  const data = await Promise.all(ps.map(async p => { const b = (await loadBoq(p.id))!; const t = totals(b); const ev = allItems(b).reduce((a, i) => a + i.executedQty * unitRate(i), 0) * factor(b); return { p, b, t, ev }; }));
  return <>
    <Head crumb="Construction › Projects" title="Projects" sub="Construction projects, their BOQ status and progress." />
    <div className="grid">{data.map(({ p, b, t, ev }) => <Link key={p.id} href={`/boq/${p.id}`} className="card"><div className="row" style={{ marginBottom: 4 }}><b>{p.name}</b><span className="sp" /><Badge s={b.status} /></div>
      <div className="mu sm">{p.location} · {nm(p.gfa)} m² · {p.floors} floors · BOQ {b.revision}</div><div className="row" style={{ margin: '12px 0 6px' }}><span className="k">Progress</span><span className="sp" /><b>{pc(ev / t.contract)}</b></div><Bar f={ev / t.contract} />
      <div className="row mu sm" style={{ marginTop: 10 }}><span>{cr(t.contract)}</span><span className="sp" /><span>{dt(p.startDate)} → {dt(p.endDate)}</span></div></Link>)}</div>
    {can(u.role, 'boq.edit') && <div className="card"><h3>New project</h3><p className="mu sm" style={{ marginTop: 0 }}>Creates the project and a full BOQ from the standard residential template, sized to the floor area and number of floors.</p>
      <form action={createProject}><div className="fgrid"><label className="f">Code<input name="code" required maxLength={5} placeholder="SKY" /></label><label className="f">Name<input name="name" required placeholder="Skyline Residence (G+8)" /></label><label className="f">Location<input name="location" required placeholder="Dhanmondi, Dhaka" /></label>
        <label className="f">Floors including ground<input name="floors" type="number" required defaultValue={9} min={2} max={40} /></label><label className="f">Gross floor area, m²<input name="gfa" type="number" required defaultValue={6000} /></label><label className="f">Budget, Tk crore<input name="budget" type="number" step="any" required defaultValue={28} /></label>
        <label className="f">Start<input name="start" type="date" required defaultValue="2027-01-01" /></label><label className="f">End<input name="end" type="date" required defaultValue="2028-12-31" /></label></div>
        <div className="row" style={{ marginTop: 12 }}><span className="sp" /><Submit>Create project and BOQ</Submit></div></form></div>}
  </>;
}
