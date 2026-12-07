import { desc, eq } from 'drizzle-orm';
import { db, vouchers, voucherLines, accounts } from '@/db';
import { requireUser } from '@/lib/auth';
import { can } from '@/lib/rbac';
import { tk, dt, nm } from '@/lib/fmt';
import { Head } from '@/components/ui';
import { DataTable, Submit } from '@/components/client';
import { journal } from '@/app/actions/biz';
export default async function V({ searchParams }: { searchParams: Promise<{ v?: string }> }) { const u = await requireUser(); const sp = await searchParams;
  const rows = await db.select().from(vouchers).orderBy(desc(vouchers.date)); const acs = await db.select().from(accounts).orderBy(accounts.code);
  const sel = rows.find(r => r.no === sp.v); const lines = sel ? await db.select({ l: voucherLines, a: accounts }).from(voucherLines).innerJoin(accounts, eq(voucherLines.accountCode, accounts.code)).where(eq(voucherLines.voucherId, sel.id)) : [];
  return <><Head crumb="Accounting › Vouchers" title="Vouchers" sub="Every receipt, payment and journal. Most are posted automatically by procurement, sales, billing and payroll." />
    {sel && <div className="card"><h3>{sel.no} · {dt(sel.date)}</h3><p className="mu" style={{ marginTop: 0 }}>{sel.narration} · by {sel.createdBy}</p><table><thead><tr><th>Account</th><th className="n">Debit</th><th className="n">Credit</th></tr></thead><tbody>{lines.map(({ l, a }) => <tr key={l.id}><td>{a.code} · {a.name}</td><td className="n">{l.debit ? nm(l.debit) : ''}</td><td className="n">{l.credit ? nm(l.credit) : ''}</td></tr>)}<tr className="st"><td>Total</td><td className="n">{nm(lines.reduce((a, x) => a + x.l.debit, 0))}</td><td className="n">{nm(lines.reduce((a, x) => a + x.l.credit, 0))}</td></tr></tbody></table></div>}
    {can(u.role, 'acc.manage') && <details className="more card"><summary>+ Manual journal</summary><form action={journal} className="inl" style={{ marginTop: 10 }}><label className="f">Debit<select name="dr">{acs.map(a => <option key={a.code} value={a.code}>{a.code} {a.name}</option>)}</select></label><label className="f">Credit<select name="cr">{acs.map(a => <option key={a.code} value={a.code}>{a.code} {a.name}</option>)}</select></label><label className="f">Amount<input name="amount" type="number" step="any" required /></label><label className="f" style={{ flex: 1 }}>Narration<input name="narration" required /></label><Submit>Post</Submit></form></details>}
    <DataTable name="vouchers" cols={['Voucher', 'Date', 'Type', 'Narration', { l: 'Amount', n: true }, 'By']} rows={rows.map(r => [{ t: r.no, href: `/accounts/vouchers?v=${r.no}` }, dt(r.date), r.type.toLowerCase(), r.narration, tk(r.amount), r.createdBy])} /></>; }
