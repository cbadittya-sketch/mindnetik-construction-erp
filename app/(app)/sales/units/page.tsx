import { db, units } from '@/db';
import { requireUser } from '@/lib/auth';
import { nm, tk } from '@/lib/fmt';
import { Head, Kpis } from '@/components/ui';
import { DataTable } from '@/components/client';
export default async function U() { await requireUser(); const rows = await db.select().from(units).orderBy(units.project, units.floor, units.code); const c = (s: string) => rows.filter(r => r.status === s).length;
  return <><Head crumb="Properties › Units" title="Units" sub="Apartment inventory across all projects." />
    <Kpis items={[['Units', String(rows.length)], ['Available', String(c('AVAILABLE'))], ['Booked and sold', String(c('BOOKED') + c('SOLD'))], ['Landowner share', String(c('LANDOWNER'))]]} />
    <DataTable name="units" cols={['Unit', 'Project', { l: 'Floor', n: true }, { l: 'Size (sft)', n: true }, { l: 'Price', n: true }, 'Status']} rows={rows.map(r => [r.code, r.project, r.floor, nm(r.size, 0), tk(r.price), { t: r.status.replace('_', ' ').toLowerCase(), b: r.status }])} /></>; }
