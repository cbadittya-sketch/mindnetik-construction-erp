import { desc, eq } from 'drizzle-orm';
import { db, vendorPayments, vendorBills, vendors } from '@/db';
import { requireUser } from '@/lib/auth';
import { tk, dt } from '@/lib/fmt';
import { Head } from '@/components/ui';
import { DataTable } from '@/components/client';
export default async function Pay() { await requireUser();
  const rows = await db.select({ p: vendorPayments, b: vendorBills, v: vendors }).from(vendorPayments).innerJoin(vendorBills, eq(vendorPayments.billId, vendorBills.id)).innerJoin(vendors, eq(vendorBills.vendorId, vendors.id)).orderBy(desc(vendorPayments.paidAt));
  return <><Head crumb="Procurement › Vendor payments" title="Vendor payments" sub="Payments made to vendors. Each one is posted as a payment voucher." />
    <DataTable name="vendor-payments" cols={['Payment', 'Date', 'Vendor', 'Bill', { l: 'Amount', n: true }, 'Mode']} rows={rows.map(({ p, b, v }) => [p.no, dt(p.paidAt), v.name, b.no, tk(p.amount), p.mode])} /></>; }
