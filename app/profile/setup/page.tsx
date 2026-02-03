"use client"

import type React from "react"

import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useRouter } from "next/navigation"
import { useState, useEffect } from "react"
import { Loader2 } from "lucide-react"
import { DEBUG_DISABLE_AUTH_GUARDS } from "@/lib/debug-flags"

export default function ProfileSetupPage() {
  const [displayName, setDisplayName] = useState("")
  const [gender, setGender] = useState<"male" | "female" | "neutral" | "">("")
  const [lang, setLang] = useState<string>("pl")
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isFetching, setIsFetching] = useState(true)
  const router = useRouter()

  // Fetch existing profile data on mount
  useEffect(() => {
    const fetchProfile = async () => {
      const supabase = createClient()
      if (!supabase) {
        setIsFetching(false)
        return
      }

      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user && !DEBUG_DISABLE_AUTH_GUARDS) {
        router.push("/auth/login")
        return
      }

      if (user) {
        const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single()

        if (profile) {
          setDisplayName(profile.display_name || "")
          setGender(profile.grammatical_gender || "")
          setLang(profile.preferred_lang || "pl")
        }
      }

      setIsFetching(false)
    }

    fetchProfile()
  }, [router])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    const supabase = createClient()
    if (!supabase) return

    setIsLoading(true)
    setError(null)

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user && !DEBUG_DISABLE_AUTH_GUARDS) {
        router.push("/auth/login")
        return
      }

      if (!user) {
        setError("Nie zalogowano - zapisywanie wyłączone w trybie debug")
        setIsLoading(false)
        return
      }

      const { error: upsertError } = await supabase.from("profiles").upsert({
        id: user.id,
        display_name: displayName || null,
        grammatical_gender: gender || null,
        preferred_lang: lang,
        updated_at: new Date().toISOString(),
      })

      if (upsertError) throw upsertError

      router.push("/therapy")
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : "Wystąpił błąd")
    } finally {
      setIsLoading(false)
    }
  }

  if (isFetching) {
    return (
      <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10 bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10 bg-background">
      <div className="w-full max-w-sm">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">Twój profil</CardTitle>
              <CardDescription>Dostosuj ustawienia terapii do swoich preferencji</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSave}>
                <div className="flex flex-col gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="displayName">Imię (opcjonalne)</Label>
                    <Input
                      id="displayName"
                      type="text"
                      placeholder="Jan"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">Będziemy używać go w rozmowach</p>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="gender">Rodzaj gramatyczny</Label>
                    <Select value={gender} onValueChange={(v) => setGender(v as "male" | "female" | "neutral")}>
                      <SelectTrigger>
                        <SelectValue placeholder="Wybierz..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Męski (zrobiłeś, powiedziałeś)</SelectItem>
                        <SelectItem value="female">Żeński (zrobiłaś, powiedziałaś)</SelectItem>
                        <SelectItem value="neutral">Neutralny (zrobiło się, powiedziano)</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">Wpływa na formy gramatyczne w odpowiedziach</p>
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="lang">Język</Label>
                    <Select value={lang} onValueChange={setLang}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pl">Polski</SelectItem>
                        <SelectItem value="en">English</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  {error && <p className="text-sm text-red-500">{error}</p>}
                  <Button type="submit" className="w-full" disabled={isLoading}>
                    {isLoading ? "Zapisywanie..." : "Zapisz i kontynuuj"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
