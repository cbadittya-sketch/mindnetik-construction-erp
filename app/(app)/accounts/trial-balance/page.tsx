import { requireUser } from '@/lib/auth';
import { balances } from '@/lib/ledger';
import { nm } from '@/lib/fmt';
import { Head, Note } from '@/components/ui';
import { PrintButton } from '@/components/client';
export default async function TB() { await requireUser(); const b = (await balances()).filter(r => Math.abs(r.bal) > 0.5);
  const dr = b.filter(r => r.bal > 0).reduce((a, r) => a + r.bal, 0), cr = b.filter(r => r.bal < 0).reduce((a, r) => a - r.bal, 0);
  return <><Head crumb="Accounting › Trial balance" title="Trial balance" sub={`As at ${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}, from all posted vouchers.`}><PrintButton /></Head>
    <Note tone={Math.abs(dr - cr) < 1 ? 'ok' : 'er'}>{Math.abs(dr - cr) < 1 ? 'Debits equal credits.' : `Out of balance by ${nm(dr - cr)}.`}</Note>
    <div className="tw"><table><thead><tr><th>Code</th><th>Account</th><th className="n">Debit (Tk)</th><th className="n">Credit (Tk)</th></tr></thead><tbody>{b.map(r => <tr key={r.code}><td>{r.code}</td><td>{r.name}</td><td className="n">{r.bal > 0 ? nm(r.bal, 0) : ''}</td><td className="n">{r.bal < 0 ? nm(-r.bal, 0) : ''}</td></tr>)}<tr className="st"><td /><td>Total</td><td className="n">{nm(dr, 0)}</td><td className="n">{nm(cr, 0)}</td></tr></tbody></table></div></>; }
