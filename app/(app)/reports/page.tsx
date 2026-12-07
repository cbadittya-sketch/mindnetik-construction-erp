import Link from 'next/link';
import { requireUser, currentProject } from '@/lib/auth';
import { Head } from '@/components/ui';
export default async function R() { await requireUser(); const { project: p } = await currentProject(); const b = `/print/boq/${p.id}?type=`;
  const G: [string, [string, string][]][] = [
    ['Construction', [['Standard BOQ', b + 'standard'], ['Tender BOQ', b + 'tender'], ['Abstract of cost and quantities', b + 'abstract'], ['Rate analysis', b + 'rates'], ['Cost estimate', b + 'estimate'], ['BOQ submissions register', '/boq/submissions'], ['Change order register', '/boq/changes'], ['Measurement book', '/site'], ['RA bill register', '/billing'], ['Earned value and S-curve', '/controls']]],
    ['Sales and customers', [['Sales', '/sales/sales'], ['Customer ledger', '/sales/customers'], ['Collections and overdue aging', '/sales/collections?f=overdue'], ['Unit availability', '/sales/units'], ['Lead pipeline', '/sales/leads'], ['Cheques', '/sales/cheques']]],
    ['Financial', [['Trial balance', '/accounts/trial-balance'], ['Chart of accounts with balances', '/accounts/chart'], ['Voucher register', '/accounts/vouchers']]],
    ['Purchase and stock', [['Requisitions', '/procurement/requisitions'], ['Purchase orders', '/procurement/orders'], ['Goods receipts', '/procurement/receipts'], ['Stock', '/procurement/stock'], ['Vendor payable', '/procurement/bills'], ['Vendor payments', '/procurement/payments']]],
    ['HR and payroll', [['Attendance', '/hr/attendance'], ['Leave', '/hr/leave'], ['Salary sheet and payroll runs', '/hr/payroll']]]];
  return <><Head crumb="Reports" title="Report catalog" sub={`Construction reports are for the selected project (${p.name}). Every list can be searched and exported to CSV; BOQ reports export to Excel and print to PDF.`} />
    <div className="grid">{G.map(([g, xs]) => <div key={g} className="card"><h3>{g}</h3>{xs.map(([l, h]) => <div key={l} style={{ marginBottom: 6 }}><Link className="ln" href={h} target={h.startsWith('/print') ? '_blank' : undefined}>{l}</Link></div>)}</div>)}</div></>; }
