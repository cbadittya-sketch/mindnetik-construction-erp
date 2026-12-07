import Link from 'next/link';
import { requireUser, currentProject } from '@/lib/auth';
import { queue } from '@/lib/queue';
import { ROLE_LABEL } from '@/lib/rbac';
import { SideNav, MenuButton, NavCloser, ProjectSelect } from '@/components/client';
import Icon from '@/components/Icon';
import { logout } from '@/app/actions/common';
export const dynamic = 'force-dynamic';
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const u = await requireUser(); const { all, project } = await currentProject(); const q = await queue(u);
  const ini = u.name.split(' ').map(w => w[0]).join('').slice(0, 2);
  return <>
    <aside className="side"><div className="brand"><span className="logo">M</span><div>Mindnetik<small>Construction ERP</small></div></div><SideNav qn={q.length} /><div className="mu sm" style={{ padding: '20px 8px 8px' }}>Demo data. Signed in as {ROLE_LABEL[u.role]}.</div><form action={logout} style={{ padding: '0 8px' }}><button className="sm">Sign out</button></form></aside>
    <div className="main"><header className="hdr"><MenuButton /><span className="co">Demo Developers Ltd.</span>{project && <ProjectSelect projects={all.map(p => ({ id: p.id, name: p.name }))} current={project.id} />}<span className="sp" />
      <Link href="/inbox" className="bell" aria-label="My queue"><Icon n="bell" s={18} />{q.length > 0 && <b>{q.length}</b>}</Link>
      <div className="me"><span className="av">{ini}</span><div className="who"><b>{u.name}</b><span>{ROLE_LABEL[u.role]}</span></div></div>
      <form action={logout} className="hide-m"><button className="sm" title="Sign out" aria-label="Sign out" style={{ border: 0 }}><Icon n="out" s={17} /></button></form></header>
      <main className="view">{children}</main></div><NavCloser /></>;
}
