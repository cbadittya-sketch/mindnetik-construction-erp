import Link from 'next/link';
import { and, desc, eq, gte, isNull, lte, sql } from 'drizzle-orm';
import { db, projects, instalments, cheques, vendorBills, units, audit, vouchers, voucherLines, attendance, employees } from '@/db';
import { requireUser } from '@/lib/auth';
import { queue } from '@/lib/queue';
import { loadBoq, totals, allItems, unitRate, factor, billItems, sumItems } from '@/lib/boq';
import { tk, cr, pc, dtm } from '@/lib/fmt';
import { Badge, Bar } from '@/components/ui';
import Icon from '@/components/Icon';
import { checkIn } from '@/app/actions/biz';
import { Submit } from '@/components/client';
const D = 864e5;
export default async function Dashboard() {
  const u = await requireUser(); const now = new Date(); const q = await queue(u);
  const inst = await db.select().from(instalments);
  const c30 = inst.filter(i => i.paidAt && +now - +i.paidAt <= 30 * D); const due = inst.filter(i => !i.paidAt && +i.dueDate > +now && +i.dueDate - +now <= 7 * D);
  const od = inst.filter(i => !i.paidAt && +i.dueDate <= +now); const ag = [0, 0, 0, 0]; od.forEach(i => { const a = (+now - +i.dueDate) / D; ag[a <= 30 ? 0 : a <= 60 ? 1 : a <= 90 ? 2 : 3] += i.amount; });
  const chq = (await db.select().from(cheques).where(eq(cheques.status, 'PENDING'))).filter(c => +c.date - +now <= 7 * D);
  const vb = (await db.select().from(vendorBills).where(eq(vendorBills.status, 'UNPAID')));
  const us = await db.select().from(units); const U = [['AVAILABLE', 'Available', '#2b44d6'], ['BOOKED', 'Booked', '#8a9bff'], ['SOLD', 'Sold', '#1d6e38'], ['ON_HOLD', 'On hold', '#e0a100'], ['LANDOWNER', 'Landowner', '#a3a8b0']].map(([k, l, c]) => [l, us.filter(x => x.status === k).length, c] as [string, number, string]);
  const ps = await db.select().from(projects).orderBy(projects.code);
  const pd = await Promise.all(ps.map(async p => { const b = (await loadBoq(p.id))!; const t = totals(b); const ev = allItems(b).reduce((a, i) => a + i.executedQty * unitRate(i), 0) * factor(b); return { p, b, t, ev }; }));
  const cf = await db.select({ m: sql<string>`to_char(${vouchers.date} at time zone 'Asia/Dhaka','YYYY-MM')`, i: sql<number>`sum(case when ${voucherLines.accountCode} in ('1102','1103') then ${voucherLines.debit} else 0 end)`, o: sql<number>`sum(case when ${voucherLines.accountCode} in ('1102','1103') then ${voucherLines.credit} else 0 end)` }).from(voucherLines).innerJoin(vouchers, eq(voucherLines.voucherId, vouchers.id)).where(and(gte(vouchers.date, new Date(now.getFullYear(), now.getMonth() - 6, 1)), lte(vouchers.date, new Date(now.getFullYear(), now.getMonth(), 1)), sql`${vouchers.narration} <> 'Opening balances'`)).groupBy(sql`1`).orderBy(sql`1`);
  const mx = Math.max(1, ...cf.flatMap(r => [Number(r.i), Number(r.o)])); const acts = await db.select().from(audit).orderBy(desc(audit.at)).limit(7);
  const today = now.toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }); const me = (await db.select().from(employees).where(eq(employees.name, u.name)))[0];
  const h = Number(now.toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Dhaka' })); const gr = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const mc = (i: string, k: string, v: string, s: string, hr: string) => <Link className="card" href={hr}><div className="row"><span className="k">{k}</span><span className="sp" /><span className="ico"><Icon n={i} /></span></div><div className="v">{v}</div><div className="mu sm">{s}</div></Link>;
  return <>
    <div className="ph"><div><h1>{gr}, {u.name.split(' ')[0]}</h1><div className="sub">Here is how Demo Developers Ltd. looks today.</div></div></div>
    <h3 style={{ margin: '0 0 10px' }}>Money</h3>
    <div className="grid">{mc('cash', 'Collections, last 30 days', tk(c30.reduce((a, i) => a + i.amount, 0)), `${c30.length} instalments received`, '/sales/collections')}{mc('cal', 'Due in the next 7 days', tk(due.reduce((a, i) => a + i.amount, 0)), `${due.length} instalments`, '/sales/collections')}{mc('cheq', 'Cheques to clear this week', tk(chq.reduce((a, c) => a + c.amount, 0)), `${chq.length} cheques`, '/sales/cheques')}{mc('pay', 'Payable to vendors', tk(vb.reduce((a, b) => a + b.amount - b.deduction, 0)), `${vb.length} unpaid bills`, '/procurement/bills')}</div>
    <div className="grid">{[['0–30 days', '#e0a100'], ['31–60 days', '#e07a00'], ['61–90 days', '#d64535'], ['90+ days', '#9b1c1c']].map(([l, c], i) => <Link key={l} className="card" href="/sales/collections?f=overdue"><div className="k row"><span className="dot" style={{ background: c }} />{l} overdue</div><div className="v" style={{ fontSize: 19 }}>{tk(ag[i])}</div></Link>)}</div>
    <h3 style={{ margin: '4px 0 10px' }}>Construction</h3>
    <div className="grid">{pd.map(({ p, b, t, ev }) => <Link key={p.id} href={`/boq/${p.id}`} className="card"><div className="row" style={{ marginBottom: 4 }}><b>{p.name}</b><span className="sp" /><Badge s={b.status} /></div><div className="mu sm">{p.location} · BOQ {b.revision}</div><div className="row" style={{ margin: '12px 0 6px' }}><span className="k">Progress</span><span className="sp" /><b>{pc(ev / t.contract)}</b></div><Bar f={ev / t.contract} /><div className="row mu sm" style={{ marginTop: 10 }}><span>{cr(t.contract)}</span><span className="sp" /><span>{pc(t.contract / p.budget)} of budget</span></div></Link>)}</div>
    <div className="two"><div>
      <div className="card"><div className="row" style={{ marginBottom: 6 }}><h3 style={{ margin: 0 }}>Cash flow, last 6 months</h3><span className="sp" /><span className="lg"><span><span className="dot" style={{ background: '#2b44d6' }} /> In</span><span><span className="dot" style={{ background: '#c9cfdb' }} /> Out</span><span>Tk lakh</span></span></div>
        <svg viewBox="0 0 600 220" style={{ width: '100%', height: 'auto' }} role="img" aria-label="Monthly cash in and out">{[0, 0.5, 1].map(f => <g key={f}><line x1={40} x2={600} y1={196 - f * 180} y2={196 - f * 180} stroke="#e7e7ea" /><text x={0} y={200 - f * 180} fontSize={11} fill="#737982">{Math.round(f * mx / 1e5)}</text></g>)}
          {cf.map((r, k) => { const bw = 560 / Math.max(cf.length, 1), x = 44 + k * bw, hi = Number(r.i) / mx * 180, ho = Number(r.o) / mx * 180; return <g key={r.m}><rect x={x + bw * 0.15} y={196 - hi} width={bw * 0.32} height={hi} rx={3} fill="#2b44d6"><title>{`In ${tk(Number(r.i))}`}</title></rect><rect x={x + bw * 0.5} y={196 - ho} width={bw * 0.32} height={ho} rx={3} fill="#c9cfdb"><title>{`Out ${tk(Number(r.o))}`}</title></rect><text x={x + bw * 0.48} y={214} fontSize={11} fill="#737982" textAnchor="middle">{new Date(r.m + '-01').toLocaleDateString('en-GB', { month: 'short' })}</text></g>; })}</svg></div>
      {pd.filter(x => x.b.status === 'APPROVED').map(({ p, b }) => <div key={p.id} className="card"><h3>Budget use by bill · {p.name}</h3>{b.bills.map(bl => { const xs = billItems(bl); const a = sumItems(xs), d = xs.reduce((s, i) => s + i.executedQty * unitRate(i), 0); return <div key={bl.id} className="row" style={{ marginBottom: 8 }}><span style={{ width: 200 }} className="sm">{bl.no}. {bl.name}</span><span className="sp"><Bar f={a ? d / a : 0} /></span><span className="n mu sm" style={{ width: 52 }}>{pc(a ? d / a : 0)}</span></div>; })}</div>)}
    </div><div>
      <div className="card"><h3>Waiting for you ({q.length})</h3>{q.length ? q.slice(0, 8).map((x, i) => <div key={i} className="row" style={{ marginBottom: 8 }}><Link className="ln" href={x.href}>{x.title}</Link><span className="sp" /><span className="mu sm">{x.kind}</span></div>) : <div className="mu">Nothing waiting for you.</div>}{q.length > 8 && <Link className="ln sm" href="/inbox">See all</Link>}</div>
      <div className="card"><div className="row"><h3 style={{ margin: 0 }}>Units</h3><span className="sp" /><b>{us.length}</b></div><div className="ub">{U.map(([l, n, c]) => <i key={l} style={{ width: `${n / us.length * 100}%`, background: c }} />)}</div><div className="lg">{U.map(([l, n, c]) => <span key={l}><span className="dot" style={{ background: c }} /> {l} {n}</span>)}</div></div>
      <div className="card"><h3>Recent activity</h3><div className="act">{acts.map(a => <div key={a.id}><span className="av">{a.userName.split(' ').map(w => w[0]).join('').slice(0, 2)}</span><span>{a.action}<br /><span className="mu">{a.userName} · {dtm(a.at)}</span></span></div>)}</div><Link className="ln sm" href="/admin/audit">Full audit log</Link></div>
    </div></div>
    <div className="card row"><form action={checkIn}><Submit>Check in</Submit></form><span className="mu sm">{me ? 'Attendance is recorded against your employee record.' : 'Check-in records attendance for your user.'}</span><span className="sp" /><Link className="ln" href="/hr/leave">Apply for leave</Link><Link className="ln" href="/hr/payroll">Payroll</Link></div>
  </>;
}
