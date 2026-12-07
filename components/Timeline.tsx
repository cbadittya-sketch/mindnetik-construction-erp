import { ROLE_LABEL } from '@/lib/rbac';
import { dt, days } from '@/lib/fmt';
import { Badge } from './ui';
export default function Timeline({ s, steps }: { s: any; steps: any[] }) {
  return <div className="tl"><div className="tli done"><b>Submitted</b><span>{s.submittedBy}</span><span className="mu">{dt(s.submittedAt)}</span></div>
    {steps.map(x => { const w = x.status === 'PENDING' ? days(x.pendingSince) : 0; const c = ({ APPROVED: 'done', PENDING: 'cur', RETURNED: 'ret' } as any)[x.status] || '';
      return <div key={x.id} className={`tli ${c}`}><b>{ROLE_LABEL[x.role]}</b><span>{x.approver || 'Not yet'}</span><span><Badge s={x.status} /> <span className="mu">{x.actedAt ? dt(x.actedAt) : x.status === 'PENDING' ? `waiting ${w} day${w === 1 ? '' : 's'}` : ''}</span></span>
        {x.status === 'PENDING' && w > 2 && <span><span className="b er">Overdue · 2-day limit</span></span>}{x.comment && <em className="mu">“{x.comment}”</em>}</div>; })}
    <div className={`tli ${s.status === 'APPROVED' ? 'done' : ''}`}><b>Locked baseline</b><span>{s.status === 'APPROVED' ? s.revision : '—'}</span></div></div>;
}
