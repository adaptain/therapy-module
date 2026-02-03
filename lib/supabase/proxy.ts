import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { DEBUG_DISABLE_AUTH_GUARDS } from "@/lib/debug-flags"
import { authLog, authWarn } from "@/lib/auth-debug"

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  authLog("middleware", `Processing request`, { pathname })

  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    authWarn("middleware", "Supabase not configured - allowing request through")
    return supabaseResponse
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({
          request,
        })
        cookiesToSet.forEach(({ name, value, options }) => supabaseResponse.cookies.set(name, value, options))
      },
    },
  })

  const {
    data: { user },
  } = await supabase.auth.getUser()

  authLog("middleware", `User check result`, {
    hasUser: !!user,
    userId: user?.id?.slice(0, 8),
    pathname,
  })

  const protectedPaths = ["/therapy", "/history", "/journal", "/profile"]
  const isProtectedPath = protectedPaths.some((path) => pathname.startsWith(path))

  if (isProtectedPath && !user && !DEBUG_DISABLE_AUTH_GUARDS) {
    authLog("middleware", `REDIRECT: Protected path without auth`, { pathname, target: "/auth/login" })
    const url = request.nextUrl.clone()
    url.pathname = "/auth/login"
    return NextResponse.redirect(url)
  }

  if (user && pathname.startsWith("/auth") && !DEBUG_DISABLE_AUTH_GUARDS) {
    authLog("middleware", `REDIRECT: Auth page with active session`, { pathname, target: "/therapy" })
    const url = request.nextUrl.clone()
    url.pathname = "/therapy"
    return NextResponse.redirect(url)
  }

  authLog("middleware", `ALLOW: Request proceeding`, { pathname })
  return supabaseResponse
}
