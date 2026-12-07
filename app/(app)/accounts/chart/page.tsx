import { requireUser } from '@/lib/auth';
import { balances } from '@/lib/ledger';
import { tk } from '@/lib/fmt';
import { Head } from '@/components/ui';
import { DataTable } from '@/components/client';
export default async function C() { await requireUser(); const b = await balances();
  return <><Head crumb="Accounting › Chart of accounts" title="Chart of accounts" sub="Account heads with their current balance from posted vouchers." />
    <DataTable name="chart-of-accounts" cols={['Code', 'Account', 'Group', { l: 'Balance', n: true }, 'Side']} rows={b.map(r => [r.code, r.name, r.group.toLowerCase(), tk(Math.abs(r.bal)), r.bal >= 0 ? 'Debit' : 'Credit'])} /></>; }
