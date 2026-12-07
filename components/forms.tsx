'use client';
import { useState } from 'react';
import { updateQtyRate } from '@/app/actions/boq';
export function CellInput({ id, field, value }: { id: string; field: 'qty' | 'rate'; value: number }) {
  const [v, setV] = useState(String(Math.round(value * 100) / 100)); const [st, setSt] = useState('');
  return <input type="number" step="any" aria-label={field} value={v} onChange={e => setV(e.target.value)} style={{ borderColor: st === 'err' ? '#d64535' : undefined }}
    onBlur={async () => { if (Number(v) === Math.round(value * 100) / 100) return; setSt('saving'); try { await updateQtyRate(id, field, v); setSt(''); } catch { setSt('err'); } }} />;
}
