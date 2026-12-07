import { desc } from 'drizzle-orm';
import { db, leads } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { dt } from '@/lib/fmt';
import { Head, Kpis } from '@/components/ui';
import { DataTable, Submit } from '@/components/client';
import { addLead } from '@/app/actions/biz';
export default async function L() { const u = await requireUser(); const rows = await db.select().from(leads).orderBy(desc(leads.createdAt)); const c = (s: string) => rows.filter(r => r.status === s).length;
  return <><Head crumb="Sales and CRM › Leads" title="Leads" sub="Enquiries from every channel, with the agent responsible." />
    <Kpis items={[['Total leads', String(rows.length)], ['New', String(c('NEW'))], ['In negotiation', String(c('NEGOTIATION') + c('SITE_VISIT'))], ['Conversion', `${Math.round(c('WON') / Math.max(1, c('WON') + c('LOST')) * 100)}%`, 'Won of closed leads']]} />
    {can(u.role, 'sales.manage') && <details className="more card"><summary>+ New lead</summary><form action={addLead} className="inl" style={{ marginTop: 10 }}><label className="f">Name<input name="name" required /></label><label className="f">Phone<input name="phone" required /></label><label className="f">Source<select name="source">{['Facebook', 'Website', 'Walk-in', 'Referral', 'Property portal', 'Hotline'].map(s => <option key={s}>{s}</option>)}</select></label><label className="f">Interest<input name="interest" placeholder="3 bed, Aurora" /></label><Submit>Add</Submit></form></details>}
    <DataTable name="leads" cols={['Lead', 'Name', 'Phone', 'Source', 'Interest', 'Agent', 'Date', 'Status']} rows={rows.map(r => [r.no, r.name, r.phone, r.source, r.interest, r.agent, dt(r.createdAt), { t: r.status.replace('_', ' ').toLowerCase(), b: r.status }])} /></>; }
