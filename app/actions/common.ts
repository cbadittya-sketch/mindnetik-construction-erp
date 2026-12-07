'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db, users } from '@/db';
import { createSession, destroySession } from '@/lib/auth';

export async function setProject(id: string) { (await cookies()).set('pid', id, { path: '/', maxAge: 31536000, sameSite: 'lax' }); revalidatePath('/', 'layout'); }
export async function login(_: any, fd: FormData) {
  const email = String(fd.get('email') || '').trim().toLowerCase(), pw = String(fd.get('password') || '');
  const [u] = await db.select().from(users).where(eq(users.email, email));
  if (!u || !u.active || !(await bcrypt.compare(pw, u.passwordHash))) return { error: 'Email or password is not correct.' };
  await createSession(u.id); redirect('/');
}
export async function logout() { await destroySession(); redirect('/login'); }
