import { eq, sql } from 'drizzle-orm';
import { db, accounts, voucherLines } from '@/db';
export async function balances() {
  const rows = await db.select({ code: accounts.code, name: accounts.name, group: accounts.group, dr: sql<number>`coalesce(sum(${voucherLines.debit}),0)`, cr: sql<number>`coalesce(sum(${voucherLines.credit}),0)` }).from(accounts).leftJoin(voucherLines, eq(voucherLines.accountCode, accounts.code)).groupBy(accounts.code, accounts.name, accounts.group).orderBy(accounts.code);
  return rows.map(r => ({ ...r, dr: Number(r.dr), cr: Number(r.cr), bal: Number(r.dr) - Number(r.cr) }));
}
