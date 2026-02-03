/**
 * v928: Manual Session Summary Save Endpoint
 * Allows saving session summary on demand (e.g., when user closes browser)
 */

import { NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { saveSessionSummary } from "@/lib/adaptain/cross-session-storage"
import type { SessionSnapshot, SnapshotInsight } from "@/lib/adaptain/session-snapshot"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { sessionId, snapshot, insights, turnCount } = body

    if (!sessionId || !snapshot) {
      return NextResponse.json(
        { error: "Missing required fields: sessionId, snapshot" },
        { status: 400 }
      )
    }

    // Get user from Supabase auth
    const cookieStore = await cookies()
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options)
            })
          },
        },
      }
    )

    const { data: { user } } = await supabase.auth.getUser()
    
    if (!user) {
      return NextResponse.json(
        { error: "User not authenticated" },
        { status: 401 }
      )
    }

    // Save session summary
    await saveSessionSummary(
      user.id,
      sessionId,
      snapshot as SessionSnapshot,
      (insights || []) as SnapshotInsight[],
      turnCount || snapshot.turnIndex || 1
    )

    console.log(`[v928] Manual session summary saved for user ${user.id}, session ${sessionId}`)

    return NextResponse.json({
      success: true,
      message: "Session summary saved successfully",
      sessionId,
      userId: user.id,
    })
  } catch (error) {
    console.error("[v928] Error saving session summary:", error)
    return NextResponse.json(
      { error: "Failed to save session summary", message: (error as Error).message },
      { status: 500 }
    )
  }
}
