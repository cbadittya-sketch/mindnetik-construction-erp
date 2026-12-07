const A = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const B = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const two = (n: number) => (n < 20 ? A[n] : B[Math.floor(n / 10)] + (n % 10 ? '-' + A[n % 10] : ''));
const three = (n: number) => (n >= 100 ? A[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' ' + two(n % 100) : '') : two(n));
export function takaWords(x: number) {
  let n = Math.round(x); if (!n) return 'Taka zero only'; const parts: string[] = [];
  const crore = Math.floor(n / 1e7); n %= 1e7; const lakh = Math.floor(n / 1e5); n %= 1e5; const th = Math.floor(n / 1e3); n %= 1e3;
  if (crore) parts.push((crore >= 1000 ? takaWords(crore * 1).replace(/^Taka | only$/g, '') : three(crore)) + ' crore');
  if (lakh) parts.push(two(lakh) + ' lakh'); if (th) parts.push(two(th) + ' thousand'); if (n) parts.push(three(n));
  const s = parts.join(' '); return 'Taka ' + s.charAt(0).toUpperCase() + s.slice(1) + ' only';
}
