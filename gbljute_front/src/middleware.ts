import { NextResponse, type NextRequest } from 'next/server';
import { isLocale } from '@/i18n/locales';

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const first = pathname.split('/').filter(Boolean)[0];
  if (!first || !isLocale(first)) {
    return NextResponse.next();
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-locale', first);
  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.cookies.set('lang', first, {
    path: '/',
    maxAge: 31536000,
    sameSite: 'lax',
  });
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api|.*\\..*).*)'],
};
