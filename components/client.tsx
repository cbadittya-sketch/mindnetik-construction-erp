'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useFormStatus } from 'react-dom';
import Icon from './Icon';
import { NAV } from '@/lib/nav';
import { setProject } from '@/app/actions/common';

export function SideNav({ qn }: { qn: number }) {
  const path = usePathname();
  const active = (h: string) => (h === '/' ? path === '/' : path === h || (path.startsWith(h + '/') && !NAV.some(n => n.items.some(([x]) => x !== h && x.startsWith(h + '/') && path.startsWith(x)))));
  const [open, setOpen] = useState<Record<string, boolean>>({});
  useEffect(() => { document.body.classList.remove('nav'); const g = NAV.find(n => n.items.some(([h]) => active(h)))?.g; if (g) setOpen(o => ({ ...o, [g]: true })); }, [path]);
  return <nav className="nav">{NAV.map(n => n.g ? <div key={n.g}>
    <button className={`grp ${open[n.g] ? 'op' : ''}`} onClick={() => setOpen(o => ({ ...o, [n.g]: !o[n.g] }))}><Icon n={n.icon} /><span>{n.g}</span><span className="cv"><Icon n="chev" s={14} /></span></button>
    {open[n.g] && n.items.map(([h, t]) => <Link key={h} href={h} className={`sub ${active(h) ? 'on' : ''}`}>{t}</Link>)}
  </div> : n.items.map(([h, t]) => <Link key={h} href={h} className={`top ${active(h) ? 'on' : ''}`}><Icon n={h} /><span>{t}</span>{h === '/inbox' && qn > 0 && <span className="cnt">{qn}</span>}</Link>))}</nav>;
}

export function MenuButton() { return <button className="ham" aria-label="Open menu" onClick={() => document.body.classList.toggle('nav')}><Icon n="menu" s={20} /></button>; }
export function NavCloser() { useEffect(() => { const f = (e: MouseEvent) => { if (document.body.classList.contains('nav') && !(e.target as HTMLElement).closest('.side,.ham')) document.body.classList.remove('nav'); }; document.addEventListener('click', f); return () => document.removeEventListener('click', f); }, []); return null; }

export function ProjectSelect({ projects, current }: { projects: { id: string; name: string }[]; current: string }) {
  return <select aria-label="Project" defaultValue={current} onChange={e => setProject(e.target.value)} style={{ maxWidth: 230 }}>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>;
}

export function Submit({ children, className = 'p', confirm: c, name, value, disabled }: { children: any; className?: string; confirm?: string; name?: string; value?: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return <button className={className} type="submit" name={name} value={value} disabled={pending || disabled} onClick={e => { if (c && !window.confirm(c)) e.preventDefault(); }}>{pending ? 'Working…' : children}</button>;
}

type Cell = string | number | null | { t: string; href?: string; b?: string; sub?: string };
export function DataTable({ cols, rows, name = 'export', pageSize = 100, actions }: { cols: (string | { l: string; n?: boolean })[]; rows: Cell[][]; name?: string; pageSize?: number; actions?: any }) {
  const C = cols.map(c => (typeof c === 'string' ? { l: c, n: false } : c));
  const [q, setQ] = useState(''); const [lim, setLim] = useState(pageSize);
  const text = (c: Cell) => (c == null ? '' : typeof c === 'object' ? [c.t, c.sub].filter(Boolean).join(' ') : String(c));
  const shown = useMemo(() => { const s = q.toLowerCase(); return s ? rows.filter(r => r.some(c => text(c).toLowerCase().includes(s))) : rows; }, [q, rows]);
  const csv = () => { const out = [C.map(c => c.l), ...shown.map(r => r.map(text))].map(r => r.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + out], { type: 'text/csv' })); a.download = name + '.csv'; a.click(); };
  const BT: Record<string, string> = { APPROVED: 'ok', VERIFIED: 'ok', RECEIVED: 'ok', PAID: 'ok', CLEARED: 'ok', SOLD: 'ok', WON: 'ok', PRESENT: 'ok', OK: 'ok', AWARDED: 'ok', REJECTED: 'er', BLOCKED: 'er', OVERDUE: 'er', LOST: 'er', ABSENT: 'er', LOW: 'er', RETURNED: 'er', PENDING: 'wa', UNPAID: 'wa', PART_RECEIVED: 'wa', BOOKED: 'wa', ON_HOLD: 'wa', NEGOTIATION: 'wa', SITE_VISIT: 'wa', LEAVE: 'wa', DUE: 'wa', ORDERED: 'in', SUBMITTED: 'in', UNDER_REVIEW: 'in', AVAILABLE: 'in', NEW: 'in', OPEN: 'in' };
  const cell = (c: Cell): any => { if (c == null || typeof c !== "object") return c; const k = (c.b || '').toUpperCase(); const body = c.b ? <span className={`b ${BT[k] || ''}`}>{c.t}</span> : c.t; return <>{c.href ? <Link className="ln" href={c.href}>{body}</Link> : body}{c.sub && <div className="mu sm">{c.sub}</div>}</>; };
  return <div className="tw"><div className="tbar"><input placeholder="Search" aria-label="Search table" value={q} onChange={e => { setQ(e.target.value); setLim(pageSize); }} style={{ width: 220 }} /><span className="sp" />{actions}<button className="sm" onClick={csv}><Icon n="down" s={14} />Export CSV</button></div>
    <table><thead><tr>{C.map(c => <th key={c.l} className={c.n ? 'n' : ''}>{c.l}</th>)}</tr></thead>
      <tbody>{shown.length ? shown.slice(0, lim).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={C[j]?.n ? 'n' : ''}>{cell(c)}</td>)}</tr>) : <tr><td colSpan={C.length} className="empty">Nothing found.</td></tr>}</tbody></table>
    <div className="tfoot row"><span>{shown.length} rows{shown.length > lim ? `, showing ${lim}` : ''}</span><span className="sp" />{shown.length > lim && <button className="sm" onClick={() => setLim(l => l + pageSize)}>Show more</button>}</div></div>;
}

type TRow = { description: string; nos: string; length: string; width: string; height: string };
export function TakeoffEditor({ itemId, unit, initial, editable, save }: { itemId: string; unit: string; initial: TRow[]; editable: boolean; save: (id: string, rows: string) => Promise<void> }) {
  const blank = { description: '', nos: '1', length: '', width: '', height: '' };
  const [rows, setRows] = useState<TRow[]>(initial.length ? initial : [blank]);
  const v = (x: string) => (x === '' || x == null ? 1 : Number(x) || 0);
  const q = (r: TRow) => v(r.nos) * v(r.length) * v(r.width) * v(r.height);
  const total = rows.filter(r => r.description || r.length || r.width || r.height).reduce((a, r) => a + q(r), 0);
  const [busy, setBusy] = useState(false);
  const up = (i: number, k: keyof TRow, val: string) => setRows(rs => rs.map((r, j) => (j === i ? { ...r, [k]: val } : r)));
  return <div><div style={{ overflow: 'auto' }}><table><thead><tr><th>Description or location</th><th className="n">Nos</th><th className="n">Length</th><th className="n">Width</th><th className="n">Height / depth</th><th className="n">Quantity</th><th /></tr></thead><tbody>
    {rows.map((r, i) => <tr key={i}><td><input aria-label="Description" value={r.description} disabled={!editable} onChange={e => up(i, 'description', e.target.value)} style={{ width: '100%', minWidth: 180, textAlign: 'left' }} /></td>
      {(['nos', 'length', 'width', 'height'] as const).map(k => <td key={k} className="n"><input aria-label={k} type="number" step="any" value={r[k]} disabled={!editable} onChange={e => up(i, k, e.target.value)} style={{ width: 84 }} /></td>)}
      <td className="n">{q(r).toLocaleString('en-IN', { maximumFractionDigits: 3 })}</td><td>{editable && <button className="x sm" aria-label="Remove row" onClick={() => setRows(rs => rs.length > 1 ? rs.filter((_, j) => j !== i) : [blank])}>×</button>}</td></tr>)}
  </tbody></table></div>
    <div className="row" style={{ marginTop: 10 }}>{editable && <button className="sm" onClick={() => setRows(rs => [...rs, blank])}>+ Add row</button>}<span className="sp" /><b>Total {total.toLocaleString('en-IN', { maximumFractionDigits: 3 })} {unit}</b>
      {editable && <button className="p" disabled={busy} onClick={async () => { setBusy(true); await save(itemId, JSON.stringify(rows)); setBusy(false); }}>{busy ? 'Saving…' : 'Save and use this quantity'}</button>}</div></div>;
}

export function PrintButton() { return <button onClick={() => window.print()}><Icon n="print" s={15} />Print or save as PDF</button>; }
