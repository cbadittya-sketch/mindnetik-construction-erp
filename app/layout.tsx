import './globals.css';
export const metadata = { title: 'Mindnetik Construction ERP', description: 'BOQ to billing for builders and developers' };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en"><head><link rel="preconnect" href="https://fonts.googleapis.com" /><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet" /></head><body>{children}</body></html>;
}
