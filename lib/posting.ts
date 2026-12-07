import { sql, eq } from 'drizzle-orm';
import { db, vouchers, voucherLines } from '@/db';

export const ACCOUNTS: [string, string, string][] = [
  ['1101', 'Cash in hand', 'ASSET'], ['1102', 'Bank, Dutch-Bangla Bank current account', 'ASSET'], ['1103', 'Bank, BRAC Bank project account', 'ASSET'],
  ['1201', 'Customer instalments receivable', 'ASSET'], ['1210', 'Contract receivable (RA bills)', 'ASSET'], ['1220', 'Retention receivable', 'ASSET'], ['1230', 'AIT deducted by client', 'ASSET'],
  ['1301', 'Work in progress, construction', 'ASSET'], ['1501', 'Fixed assets, net', 'ASSET'],
  ['2101', 'Vendor payable', 'LIABILITY'], ['2105', 'VAT and AIT payable', 'LIABILITY'], ['2110', 'Salary tax and PF payable', 'LIABILITY'],
  ['2201', 'Customer advances', 'LIABILITY'], ['2210', 'Mobilisation advance received', 'LIABILITY'],
  ['3101', 'Share capital', 'EQUITY'], ['3201', 'Retained earnings', 'EQUITY'],
  ['4101', 'Contract revenue', 'INCOME'], ['5101', 'Administrative salaries', 'EXPENSE'], ['5201', 'Depreciation', 'EXPENSE'],
];
const PREFIX: Record<string, string> = { RECEIPT: 'RV', PAYMENT: 'PV', JOURNAL: 'JV' };

export async function post(v: { type: 'RECEIPT' | 'PAYMENT' | 'JOURNAL'; date?: Date; narration: string; projectId?: string | null; createdBy: string; lines: [string, number, number][] }, tx: any = db) {
  const dr = v.lines.reduce((a, l) => a + l[1], 0), crd = v.lines.reduce((a, l) => a + l[2], 0);
  if (Math.abs(dr - crd) > 0.5) throw new Error(`Voucher not balanced: ${dr} vs ${crd}`);
  const [{ n }] = await tx.select({ n: sql<number>`count(*)::int` }).from(vouchers).where(eq(vouchers.type, v.type));
  const no = `${PREFIX[v.type]}-${String(n + 1).padStart(5, '0')}`;
  const [row] = await tx.insert(vouchers).values({ no, type: v.type, date: v.date || new Date(), narration: v.narration, amount: Math.round(dr * 100) / 100, projectId: v.projectId || null, createdBy: v.createdBy }).returning();
  await tx.insert(voucherLines).values(v.lines.filter(l => l[1] || l[2]).map(([accountCode, debit, credit]) => ({ voucherId: row.id, accountCode, debit: Math.round(debit * 100) / 100, credit: Math.round(credit * 100) / 100 })));
  return row;
}
