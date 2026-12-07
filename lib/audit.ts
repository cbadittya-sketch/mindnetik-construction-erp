import { db, audit } from '@/db';
import { ROLE_LABEL } from './rbac';
export async function log(u: { name: string; role: string }, action: string, projectId?: string | null, tx: any = db) {
  await tx.insert(audit).values({ userName: u.name, role: ROLE_LABEL[u.role] || u.role, action, projectId: projectId || null });
}
