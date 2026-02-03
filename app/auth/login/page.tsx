"use client"

import type React from "react"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, useEffect, Component, type ReactNode } from "react"
import { authLog, authError } from "@/lib/auth-debug"

class LoginErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
  constructor(props: { children: ReactNode }) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    authError("LoginPage", "Component crash", { error: error.message, stack: errorInfo.componentStack })
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-svh w-full items-center justify-center p-6 bg-zinc-950 text-white">
          <div className="max-w-md text-center">
            <h1 className="text-2xl font-bold text-red-500 mb-4">LOGIN PAGE ERROR</h1>
            <pre className="text-left bg-zinc-900 p-4 rounded text-sm overflow-auto mb-4">
              {this.state.error?.message || "Unknown error"}
            </pre>
            <Button onClick={() => window.location.reload()}>Reload</Button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

function LoginForm() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [supabaseReady, setSupabaseReady] = useState(false)
  const router = useRouter()

  useEffect(() => {
    authLog("LoginForm", "Component mounted, checking Supabase client")
    try {
      const client = createClient()
      if (client && typeof client.auth?.signInWithPassword === "function") {
        setSupabaseReady(true)
        authLog("LoginForm", "Supabase client ready")
      } else {
        authError("LoginForm", "Supabase client is null or invalid")
        setError("System auth nie jest skonfigurowany. Skontaktuj się z administratorem.")
      }
    } catch (err) {
      authError("LoginForm", "Failed to create Supabase client", err)
      setError("Konfiguracja systemu nie jest gotowa. Spróbuj ponownie później.")
    }
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!supabaseReady) return

    setIsLoading(true)
    setError(null)
    authLog("LoginForm", "Login attempt started", { email })

    try {
      const supabase = createClient()
      if (!supabase || !supabase.auth) {
        throw new Error("Supabase client not available")
      }

      authLog("LoginForm", "Calling signInWithPassword")

      const { data, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      authLog("LoginForm", "signInWithPassword result", {
        hasSession: !!data?.session,
        hasUser: !!data?.user,
        userId: data?.user?.id?.slice(0, 8),
        error: authError?.message,
      })

      if (authError) throw authError

      const { data: sessionCheck } = await supabase.auth.getSession()
      authLog("LoginForm", "Session verification", {
        hasSession: !!sessionCheck?.session,
        expiresAt: sessionCheck?.session?.expires_at,
      })

      console.log("[v0] Post-login localStorage keys:", Object.keys(localStorage))
      const tokenKeys = Object.keys(localStorage).filter((k) => k.includes("sb-"))
      console.log("[v0] Auth token keys:", tokenKeys)

      authLog("LoginForm", "Login success, redirecting to /therapy")
      router.replace("/therapy")
    } catch (err: unknown) {
      authError("LoginForm", "Login failed", err)
      if (err instanceof Error) {
        if (err.message.includes("Load failed") || err.message.includes("fetch")) {
          setError("Nie można połączyć się z serwerem. Sprawdź połączenie internetowe.")
        } else if (err.message.includes("Invalid login")) {
          setError("Nieprawidłowy email lub hasło.")
        } else {
          setError(err.message)
        }
      } else {
        setError("Wystąpił nieoczekiwany błąd.")
      }
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10 bg-background">
      <div className="w-full max-w-sm">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Logowanie</CardTitle>
              <CardDescription>Wprowadź swój email i hasło, aby się zalogować</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLogin}>
                <div className="flex flex-col gap-6">
                  <div className="grid gap-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      placeholder="jan@example.com"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={!supabaseReady}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="password">Hasło</Label>
                    <Input
                      id="password"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={!supabaseReady}
                    />
                  </div>
                  {error && <p className="text-sm text-red-500">{error}</p>}
                  <Button type="submit" className="w-full" disabled={isLoading || !supabaseReady}>
                    {isLoading ? "Logowanie..." : "Zaloguj się"}
                  </Button>
                </div>
                <div className="mt-4 text-center text-sm">
                  Nie masz konta?{" "}
                  <Link href="/auth/sign-up" className="underline underline-offset-4">
                    Zarejestruj się
                  </Link>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <LoginErrorBoundary>
      <LoginForm />
    </LoginErrorBoundary>
  )
}
