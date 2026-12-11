import { NextResponse, type NextRequest } from 'next/server';

/**
 * Optimistic gate. With no session cookie, /app/* redirects to /login.
 * This is not the security boundary: every page and action calls
 * requireSession(), and every query runs under row-level security.
 */
export function proxy(request: NextRequest) {
  const hasSession = request.cookies.has('praxis_session');
  if (!hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    const next = request.nextUrl.pathname + request.nextUrl.search;
    if (next !== '/app') url.searchParams.set('next', next);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/app/:path*'],
};
