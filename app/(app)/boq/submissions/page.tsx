import Link from 'next/link';
import { asc, desc, eq } from 'drizzle-orm';
import { db, submissions, approvalSteps, boqs, projects } from '@/db';
import { requireUser } from '@/lib/auth';
import { ROLE_LABEL } from '@/lib/rbac';
import { rule } from '@/lib/boq';
import { cr, dt, days } from '@/lib/fmt';
import { Head, Kpis, Badge } from '@/components/ui';
import { Submit, DataTable } from '@/components/client';
import Timeline from '@/components/Timeline';
import { approveSubmission, returnSubmission } from '@/app/actions/boq';

export default async function Subs({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const u = await requireUser(); const sp = await searchParams;
  const rows = await db.select({ s: submissions, p: projects }).from(submissions).innerJoin(boqs, eq(submissions.boqId, boqs.id)).innerJoin(projects, eq(boqs.projectId, projects.id)).orderBy(desc(submissions.submittedAt));
  const steps = await db.select().from(approvalSteps).orderBy(asc(approvalSteps.seq));
  const st = (id: string) => steps.filter(x => x.submissionId === id); const pend = (id: string) => st(id).find(x => x.status === 'PENDING');
  const sel = rows.find(r => r.s.no === sp.s) || rows.find(r => pend(r.s.id)) || rows[0];
  const open = rows.filter(r => pend(r.s.id)), ap = rows.filter(r => r.s.status === 'APPROVED'), ret = rows.filter(r => r.s.status === 'RETURNED');
  const avg = ap.length ? (ap.reduce((a, r) => { const last = st(r.s.id).slice(-1)[0]; return a + (+new Date(last?.actedAt || r.s.submittedAt) - +new Date(r.s.submittedAt)) / 864e5; }, 0) / ap.length).toFixed(1) + ' days' : '—';
  const ps = sel && pend(sel.s.id); const canAct = ps && (ps.role === u.role || u.role === 'ADMIN');
  return <>
    <Head crumb="Construction › BOQ submissions" title="BOQ submissions" sub="Every BOQ sent for approval: who submitted it, who has it now and how long it has waited." />
    <Kpis items={[['Waiting for approval', String(open.length), open.some(r => days(pend(r.s.id)!.pendingSince) > 2) ? 'Some are overdue' : 'All within 2 days'], ['Approved', String(ap.length), 'Locked as baselines'], ['Returned for changes', String(ret.length), 'Sent back to the estimator'], ['Average time to approve', avg, 'Submission to final approval']]} />
    {sel && <div className="card"><div className="row" style={{ marginBottom: 4 }}><h3 style={{ margin: 0 }}>{sel.s.no} · {sel.p.name}</h3><span className="sp" /><Badge s={sel.s.status} /></div>
      <div className="mu" style={{ marginBottom: 14 }}>{sel.s.revision} · {cr(sel.s.value)} · approval rule {rule(sel.s.value).text}</div>
      <Timeline s={sel.s} steps={st(sel.s.id)} />
      <div className="row" style={{ marginTop: 16 }}><Link className="btn" href={`/boq/${sel.p.id}`}>Open BOQ</Link><span className="sp" />
        {ps && !canAct && <span className="mu">Only the {ROLE_LABEL[ps.role]} can act on this. Sign in with that role to demo it.</span>}</div>
      {ps && canAct && <ActForms no={sel.s.no} />}</div>}
    <DataTable name="boq-submissions" cols={['Submission', 'Project', 'BOQ', { l: 'Value', n: true }, 'Submitted by', 'Submitted on', 'With now', 'Waiting', 'Status']} rows={rows.map(r => { const p = pend(r.s.id); const w = p ? days(p.pendingSince) : null; return [{ t: r.s.no, href: `/boq/submissions?s=${r.s.no}` }, r.p.name, r.s.revision, cr(r.s.value), r.s.submittedBy, dt(r.s.submittedAt), p ? { t: ROLE_LABEL[p.role], sub: p.approver || '' } : '—', w == null ? '—' : w > 2 ? { t: `${w} days, overdue`, b: 'OVERDUE' } : `${w} day${w === 1 ? '' : 's'}`, { t: r.s.status.replace('_', ' ').toLowerCase(), b: r.s.status }]; })} />
  </>;
}
function ActForms({ no }: { no: string }) {
  return <div className="half" style={{ marginTop: 14 }}>
    <form action={approveSubmission.bind(null, no)} className="card" style={{ margin: 0 }}><h3>Approve</h3><label className="f">Comment (optional)<input name="comment" placeholder="e.g. Checked against budget" /></label><div className="row" style={{ marginTop: 10 }}><span className="sp" /><Submit>Approve</Submit></div></form>
    <form action={returnSubmission.bind(null, no)} className="card" style={{ margin: 0 }}><h3>Return to estimator</h3><label className="f">Reason (required)<input name="comment" required placeholder="What needs to change" /></label><div className="row" style={{ marginTop: 10 }}><span className="sp" /><Submit className="x">Return</Submit></div></form></div>;
}
