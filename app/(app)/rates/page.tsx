import { asc } from 'drizzle-orm';
import { db, rateLibrary } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { nm } from '@/lib/fmt';
import { Head, Note } from '@/components/ui';
import { DataTable, Submit } from '@/components/client';
import { importLibrary } from '@/app/actions/boq';
export default async function Rates({ searchParams }: { searchParams: Promise<{ imported?: string }> }) {
  const u = await requireUser(); const sp = await searchParams; const rows = await db.select().from(rateLibrary).orderBy(asc(rateLibrary.code));
  return <>
    <Head crumb="Construction › Rate library" title="Rate library" sub="Approved rates the estimators pick from. The BOQ validator compares every rate against this library." />
    <Note tone="wa">The {rows.filter(r => r.source.startsWith('Mindnetik')).length} built-in rates are Mindnetik indicative 2026 rates, not official PWD Schedule of Rates figures. Import the current PWD SoR (or your own schedule) below to use official item numbers and rates.</Note>
    {sp.imported && <Note tone="ok">{sp.imported} rows imported.</Note>}
    <DataTable name="rate-library" cols={['Code', 'Source', 'Trade', 'Description', 'Unit', { l: 'Material', n: true }, { l: 'Wastage %', n: true }, { l: 'Labour', n: true }, { l: 'Equipment', n: true }, { l: 'Subcontract', n: true }, { l: 'Rate', n: true }]}
      rows={rows.map(r => [r.code, r.source, r.trade, r.description, r.unit, nm(r.material), nm(r.wastagePct + r.leadsPct), nm(r.labour), nm(r.equipment), nm(r.subcontract), { t: nm(r.rate) }])} />
    {can(u.role, 'rates.manage') && <div className="card"><h3>Import a schedule of rates</h3><form action={importLibrary}><div className="fgrid"><label className="f">Source name<input name="source" defaultValue="PWD Schedule of Rates 2022" /></label></div>
      <label className="f" style={{ marginTop: 10 }}>Paste rows: code, description, unit, rate, trade (comma or tab separated, from Excel)<textarea name="text" rows={6} style={{ width: '100%' }} placeholder={'PWD-3.1.1, "Earthwork in excavation in foundation trenches...", m³, 345, Earthwork'} /></label>
      <div className="row" style={{ marginTop: 10 }}><span className="sp" /><Submit>Import</Submit></div></form></div>}
  </>;
}
