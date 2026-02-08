import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

// Routes that require authentication
const PROTECTED_ROUTES = ['/dashboard'];


export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ─── Handle /s/[code] — QR Stand Routing ───
  // This is handled by the page component, just pass through
  if (pathname.startsWith('/s/')) {
    const { response } = await updateSession(request);
    return response;
  }

  // ─── Handle /q/[slug] — Public Customer Queue ───
  if (pathname.startsWith('/q/') || pathname.startsWith('/display/')) {
    const { response } = await updateSession(request);
    return response;
  }

  // ─── Auth Session Refresh ───
  const { response, user } = await updateSession(request);

  // ─── Protected Routes: Redirect to login if not authenticated ───
  const isProtected = PROTECTED_ROUTES.some((route) => pathname.startsWith(route));
  if (isProtected && !user) {
    const redirectUrl = new URL('/login', request.url);
    redirectUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // ─── Auth Routes: Redirect to dashboard if already logged in ───
  const isAuthRoute = pathname === '/login' || pathname === '/signup';
  if (isAuthRoute && user) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
