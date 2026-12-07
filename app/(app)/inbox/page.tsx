import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { queue } from '@/lib/queue';
import { ROLE_LABEL } from '@/lib/rbac';
import { Head, Empty } from '@/components/ui';
export default async function Inbox() { const u = await requireUser(); const q = await queue(u);
  return <><Head title="My queue" sub={`Everything waiting for ${u.name} (${ROLE_LABEL[u.role]}) across all projects.`} />
    <div className="tw"><table><thead><tr><th>Item</th><th>Type</th><th>Detail</th><th /></tr></thead><tbody>{q.length ? q.map((x, i) => <tr key={i}><td><b>{x.title}</b></td><td>{x.kind}</td><td className="mu">{x.sub}</td><td><Link className="btn sm p" href={x.href}>Open</Link></td></tr>) : <tr><td colSpan={4}><Empty>Nothing is waiting for you. Sign in as another role to see their queue.</Empty></td></tr>}</tbody></table></div></>; }
