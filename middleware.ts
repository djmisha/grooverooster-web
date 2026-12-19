import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Middleware for route protection and authentication
 * Protects authenticated routes and redirects unauthenticated users to login
 */
export async function middleware(request: NextRequest) {
  // Location and event slugs are lowercase; 308 any mixed-case /events/* URL.
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/events/") && pathname !== pathname.toLowerCase()) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.toLowerCase();
    return NextResponse.redirect(url, 308);
  }

  // Preserve old query-string bookmarks by redirecting them to the
  // crawlable path-based pagination URLs.
  const cityListMatch = pathname.match(/^\/events\/([^/]+)\/?$/);
  if (cityListMatch && request.nextUrl.searchParams.has("page")) {
    const slug = cityListMatch[1];
    const pageParam = request.nextUrl.searchParams.get("page");
    const parsedPage =
      pageParam && /^[1-9]\d*$/.test(pageParam) ? Number(pageParam) : null;
    const genre = request.nextUrl.searchParams.get("genre");
    const page = parsedPage ?? 1;
    const path = page <= 1 ? `/events/${slug}` : `/events/${slug}/page-${page}`;
    const href = genre ? `${path}?genre=${encodeURIComponent(genre)}` : path;
    return NextResponse.redirect(new URL(href, request.url), 308);
  }

  const isProtectedRoute =
    pathname.startsWith("/dashboard") || pathname.startsWith("/profile");
  const isAuthRoute =
    pathname.startsWith("/login") || pathname.startsWith("/signup");
  if (!isProtectedRoute && !isAuthRoute) return NextResponse.next();

  // Create a response object that we can modify
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  // Create Supabase client for server-side authentication check
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Check if user is authenticated
  const {
    data: { session },
  } = await supabase.auth.getSession();

  // Redirect to login if accessing protected route without session
  if (isProtectedRoute && !session) {
    const redirectUrl = new URL("/login", request.url);
    redirectUrl.searchParams.set("redirect", request.nextUrl.pathname);
    return NextResponse.redirect(redirectUrl);
  }

  // Redirect to home if accessing auth routes with active session
  if (isAuthRoute && session) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return response;
}

// Configure which routes the middleware should run on
export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (public folder)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
