import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { Database } from "@/types/database";

const protectedPaths = [
  "/dashboard",
  "/upload",
  "/attendance",
  "/employees",
  "/settings",
  "/schedule",
  "/payroll",
  "/reports"
];

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

function isProtectedPath(pathname: string) {
  return protectedPaths.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );
}

function isPublicStaffPath(pathname: string) {
  if (pathname === "/staff" || pathname === "/staff/") return true;
  const segments = pathname.split("/").filter(Boolean);
  return segments.length === 2 || (segments.length === 3 && segments[2] === "activate");
}

function isProtectedStaffPath(pathname: string) {
  return pathname.startsWith("/staff/") && !isPublicStaffPath(pathname);
}

function staffHomePath(user: { app_metadata: Record<string, unknown> }) {
  const storeCode = user.app_metadata.store_code;
  return typeof storeCode === "string" && storeCode
    ? `/staff/${encodeURIComponent(storeCode)}/schedule`
    : "/staff";
}

export async function middleware(request: NextRequest) {
  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        response = NextResponse.next({ request });

        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      }
    }
  });

  const {
    data: { user }
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isStaffUser = user?.app_metadata.account_type === "staff";
  const staffPathSegments = pathname.split("/").filter(Boolean);
  const authenticatedStoreCode = user?.app_metadata.store_code;

  if (!user && isProtectedPath(pathname)) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  if (!user && isProtectedStaffPath(pathname)) {
    const redirectUrl = request.nextUrl.clone();
    const segments = pathname.split("/").filter(Boolean);
    redirectUrl.pathname = segments[1]
      ? `/staff/${encodeURIComponent(segments[1])}`
      : "/staff";
    redirectUrl.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(redirectUrl);
  }

  if (user && isStaffUser && isProtectedPath(pathname)) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = staffHomePath(user);
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  if (
    user &&
    isStaffUser &&
    staffPathSegments[0] === "staff" &&
    staffPathSegments[1] &&
    typeof authenticatedStoreCode === "string" &&
    staffPathSegments[1].toLowerCase() !== authenticatedStoreCode.toLowerCase()
  ) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = staffHomePath(user);
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  if (
    user &&
    isStaffUser &&
    staffPathSegments.length === 2 &&
    pathname.startsWith("/staff/")
  ) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = staffHomePath(user);
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  if (user && pathname === "/login") {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = isStaffUser ? staffHomePath(user) : "/dashboard";
    redirectUrl.search = "";
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"
  ]
};
