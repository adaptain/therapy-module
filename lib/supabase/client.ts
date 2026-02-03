import { createBrowserClient } from "@supabase/ssr"

const GLOBAL_KEY = "__supabase_browser_client__"

interface GlobalSupabaseState {
  client: ReturnType<typeof createBrowserClient> | null
  attempted: boolean
}

function getGlobalState(): GlobalSupabaseState {
  if (typeof window === "undefined") {
    return { client: null, attempted: false }
  }
  const win = window as unknown as { [key: string]: GlobalSupabaseState | undefined }
  if (!win[GLOBAL_KEY]) {
    win[GLOBAL_KEY] = { client: null, attempted: false }
  }
  return win[GLOBAL_KEY]!
}

export function createClient(): ReturnType<typeof createBrowserClient> | null {
  const global = getGlobalState()
  if (global.attempted && global.client) return global.client

  global.attempted = true

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseAnonKey) {
    console.warn("[v0] Missing Supabase env vars - auth features disabled:", {
      url: !!supabaseUrl,
      key: !!supabaseAnonKey,
    })
    return null
  }

  try {
    global.client = createBrowserClient(supabaseUrl, supabaseAnonKey)
    console.log("[v0] createClient(): Supabase client initialized (window-level singleton)")
    return global.client
  } catch (err) {
    console.error("[v0] Failed to create Supabase client:", err)
    return null
  }
}

export function isSupabaseAvailable(): boolean {
  const c = createClient()
  return c !== null && typeof c.auth?.signInWithPassword === "function"
}
