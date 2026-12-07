import { NextResponse, type NextRequest } from 'next/server';
export function middleware(req: NextRequest) {
  const p = req.nextUrl.pathname;
  if (p.startsWith('/login') || p.startsWith('/demo') || p.startsWith('/_next') || p === '/favicon.ico') return NextResponse.next();
  if (!req.cookies.get('session')) return NextResponse.redirect(new URL('/login', req.url));
  return NextResponse.next();
}
export const config = { matcher: ['/((?!_next/static|_next/image).*)'] };
