import { eq } from 'drizzle-orm';
import { db, measurements } from '@/db';
import { getUser } from '@/lib/auth';
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getUser())) return new Response('Sign in first', { status: 401 });
  const { id } = await params; const [m] = await db.select({ photo: measurements.photo, t: measurements.photoType }).from(measurements).where(eq(measurements.id, id));
  if (!m?.photo) return new Response('No photo', { status: 404 });
  return new Response(new Uint8Array(m.photo as any), { headers: { 'Content-Type': m.t || 'image/jpeg', 'Cache-Control': 'private, max-age=3600' } });
}
