import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { isSupabaseConfigured } from '@/lib/env';

const PUBLIC_PATHS = ['/login', '/forgot-password', '/invite', '/api/auth', '/api/cron'];

function isPublicPath(pathname: string): boolean {
  if (
    process.env.NEXT_PUBLIC_DEMO_PREVIEW !== 'false' &&
    (pathname === '/demo' || pathname.startsWith('/demo/'))
  ) {
    return true;
  }
  return PUBLIC_PATHS.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

/**
 * Copies cookie mutations (refreshed sessions or sign-out clears) from the Supabase
 * staging response onto any redirect or error response returned by proxy().
 */
export function copyResponseCookies(source: NextResponse, target: NextResponse): NextResponse {
  for (const cookie of source.cookies.getAll()) {
    target.cookies.set(cookie);
  }
  return target;
}

/**
 * Next.js 16 proxy (replaces legacy middleware.ts).
 * Refreshes Supabase SSR session cookies and enforces invitation-only route gating.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (!isSupabaseConfigured()) {
    // API endpoints must return JSON status codes instead of redirecting to HTML login
    if (pathname.startsWith('/api/')) {
      if (isPublicPath(pathname)) return NextResponse.next();
      return NextResponse.json(
        { error: 'Workspace backend is not configured yet.' },
        { status: 503 }
      );
    }
    // Allow auth screens & public preview inspection when env is not configured yet,
    // while workspace routes clearly redirect to /login explaining setup status.
    if (isPublicPath(pathname)) {
      return NextResponse.next();
    }
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('setup', 'pending');
    return NextResponse.redirect(url);
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          supabaseResponse = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            supabaseResponse.cookies.set(name, value, options);
          }
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && !isPublicPath(pathname)) {
    if (pathname.startsWith('/api/')) {
      return copyResponseCookies(
        supabaseResponse,
        NextResponse.json({ error: 'Authentication required.' }, { status: 401 })
      );
    }
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', pathname);
    return copyResponseCookies(supabaseResponse, NextResponse.redirect(url));
  }

  if (user && !isPublicPath(pathname)) {
    const { data: member } = await supabase
      .from('workspace_members')
      .select('status')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!member || member.status !== 'active') {
      await supabase.auth.signOut();
      if (pathname.startsWith('/api/')) {
        return copyResponseCookies(
          supabaseResponse,
          NextResponse.json({ error: 'Workspace access revoked.' }, { status: 403 })
        );
      }
      const url = request.nextUrl.clone();
      url.pathname = '/login';
      url.searchParams.set('error', 'access_revoked');
      return copyResponseCookies(supabaseResponse, NextResponse.redirect(url));
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icon.svg|glass/|models/|hdri/|textures/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|hdr|glb|gltf)$).*)',
  ],
};
