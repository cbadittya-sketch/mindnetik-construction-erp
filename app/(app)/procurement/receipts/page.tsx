import { desc, eq } from 'drizzle-orm';
import { db, goodsReceipts, purchaseOrders, vendors } from '@/db';
import { requireUser } from '@/lib/auth';
import { nm, dt } from '@/lib/fmt';
import { Head } from '@/components/ui';
import { DataTable } from '@/components/client';
export default async function R() { await requireUser();
  const rows = await db.select({ g: goodsReceipts, o: purchaseOrders, v: vendors }).from(goodsReceipts).innerJoin(purchaseOrders, eq(goodsReceipts.poId, purchaseOrders.id)).innerJoin(vendors, eq(purchaseOrders.vendorId, vendors.id)).orderBy(desc(goodsReceipts.receivedAt));
  return <><Head crumb="Procurement › Goods receipts" title="Goods receipts" sub="Material received at site against purchase orders." />
    <DataTable name="goods-receipts" cols={['GRN', 'Date', 'PO', 'Vendor', 'Material', { l: 'Quantity', n: true }, 'Received by']} rows={rows.map(({ g, o, v }) => [g.no, dt(g.receivedAt), { t: o.no, href: `/procurement/orders/${o.id}` }, v.name, o.material, `${nm(g.qty)} ${o.unit}`, g.receivedBy])} /></>; }
