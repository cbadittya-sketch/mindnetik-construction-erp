export const nm = (n: number, d = 2) => (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: d });
export const tk = (n: number) => 'Tk ' + Math.round(Number(n) || 0).toLocaleString('en-IN');
export const cr = (n: number) => 'Tk ' + ((Number(n) || 0) / 1e7).toFixed(2) + ' Cr';
export const pc = (n: number) => (isFinite(n) ? n * 100 : 0).toFixed(1) + '%';
export const dt = (d: any) => d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' }) : '—';
export const dtm = (d: any) => d ? new Date(d).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dhaka' }) : '—';
export const days = (d: any) => Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 864e5));
export const label = (s: string) => s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ') : '';
