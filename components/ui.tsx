import Link from 'next/link';
const TONE: Record<string, string> = { APPROVED: 'ok', VERIFIED: 'ok', ORDERED: 'in', RECEIVED: 'ok', PAID: 'ok', CLEARED: 'ok', SOLD: 'ok', WON: 'ok', PRESENT: 'ok', ACTIVE: 'ok', AWARDED: 'ok', OK: 'ok', REJECTED: 'er', BLOCKED: 'er', OVERDUE: 'er', LOST: 'er', ABSENT: 'er', BOUNCED: 'er', LOW: 'er', ERROR: 'er', RETURNED: 'er',
  UNDER_REVIEW: 'in', SUBMITTED: 'in', PENDING: 'wa', UNPAID: 'wa', PART_RECEIVED: 'wa', BOOKED: 'wa', ON_HOLD: 'wa', NEGOTIATION: 'wa', SITE_VISIT: 'wa', LEAVE: 'wa', WARNING: 'wa', DUE: 'wa', AVAILABLE: 'in', NEW: 'in', OPEN: 'in', INFO: 'in', DRAFT: '', RELEASED: 'ok', LOCKED: '' };
export const nice = (s: string) => (s || '').charAt(0) + (s || '').slice(1).toLowerCase().replace(/_/g, ' ');
export function Badge({ s, children }: { s: string; children?: any }) { const k = (s || '').toUpperCase(); return <span className={`b ${TONE[k] ?? ''}`}>{children ?? nice(k)}</span>; }
export function Head({ crumb, title, sub, children }: { crumb?: any; title: any; sub?: any; children?: any }) {
  return <><div className="crumb">{crumb}</div><div className="ph"><div><h1>{title}</h1>{sub && <div className="sub">{sub}</div>}</div><span className="sp" /><div className="row noprint">{children}</div></div></>;
}
export function Kpis({ items }: { items: [string, any, any?, string?][] }) {
  return <div className="grid">{items.map(([k, v, s, href]) => { const inner = <><div className="k">{k}</div><div className="v">{v}</div>{s && <div className="mu sm">{s}</div>}</>; return href ? <Link key={k} className="card" href={href}>{inner}</Link> : <div key={k} className="card">{inner}</div>; })}</div>;
}
export function Bar({ f, red }: { f: number; red?: boolean }) { return <div className="bar"><i className={red ? 'r' : ''} style={{ width: `${Math.min(100, Math.max(0, (f || 0) * 100))}%` }} /></div>; }
export function Note({ tone = 'in', children }: { tone?: string; children: any }) { return <div className={`note ${tone}`}>{children}</div>; }
export function Empty({ children }: { children: any }) { return <div className="empty">{children}</div>; }
