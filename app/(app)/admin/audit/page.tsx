import { desc, eq } from 'drizzle-orm';
import { db, audit, projects } from '@/db';
import { requireUser } from '@/lib/auth';
import { dtm } from '@/lib/fmt';
import { Head } from '@/components/ui';
import { DataTable } from '@/components/client';
export default async function A() { await requireUser(); const rows = await db.select({ a: audit, p: projects.name }).from(audit).leftJoin(projects, eq(audit.projectId, projects.id)).orderBy(desc(audit.at)).limit(2000);
  return <><Head crumb="Admin › Audit log" title="Audit log" sub="Every change: who made it, in which role, when, and on which project. Entries cannot be edited." />
    <DataTable name="audit-log" cols={['When', 'Who', 'Role', 'Project', 'What']} rows={rows.map(({ a, p }) => [dtm(a.at), a.userName, a.role, p || '—', a.action])} /></>; }
