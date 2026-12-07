import { cache } from 'react';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

// On Cloudflare Workers a TCP connection cannot be shared between requests, so a client is
// created per request there. On Node (Vercel, local dev, seed script) one pooled client is reused.
const make = (max: number) => drizzle(postgres(process.env.DATABASE_URL!, { prepare: false, max, idle_timeout: 5, fetch_types: false }), { schema });
type DB = ReturnType<typeof make>;
const onWorkers = typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';
const g = globalThis as any;
const perRequest = cache(() => make(3));
const current = (): DB => (onWorkers ? perRequest() : (g.__db ||= make(5)));
export const db = new Proxy({} as DB, { get(_, k) { const inst: any = current(); const v = inst[k]; return typeof v === 'function' ? v.bind(inst) : v; } });
export type { DB };
export * from './schema';
