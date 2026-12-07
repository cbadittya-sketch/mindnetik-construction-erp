import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SignJWT, jwtVerify } from 'jose';
import { eq } from 'drizzle-orm';
import { db, users, projects } from '@/db';
import { can } from './rbac';
// Sessions are signed with AUTH_SECRET, or, if that is not set, with a key derived from the database URL (itself a secret).
const key = () => new TextEncoder().encode(process.env.AUTH_SECRET || ('session:' + (process.env.DATABASE_URL || 'local-dev')));
export async function createSession(uid: string) {
  const token = await new SignJWT({ uid }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('7d').sign(key());
  (await cookies()).set('session', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 604800 });
}
export async function destroySession() { (await cookies()).delete('session'); }
export async function getUser() {
  const t = (await cookies()).get('session')?.value; if (!t) return null;
  try { const { payload } = await jwtVerify(t, key()); const [u] = await db.select().from(users).where(eq(users.id, payload.uid as string)); return u?.active ? u : null; } catch { return null; }
}
export async function requireUser() { const u = await getUser(); if (!u) redirect('/login'); return u; }
export async function requirePerm(perm: string) { const u = await requireUser(); if (!can(u.role, perm)) throw new Error('You do not have permission for this action.'); return u; }
export async function currentProject() {
  const pid = (await cookies()).get('pid')?.value;
  const all = await db.select().from(projects).orderBy(projects.code);
  return { all, project: all.find(p => p.id === pid) || all[0] };
}
