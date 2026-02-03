"use client"

/**
 * v929: User Progress Dashboard
 * Read-only view of therapeutic progress across sessions
 */

import { useEffect, useState } from "react"
import { createBrowserClient } from "@supabase/ssr"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { ArrowLeft, Brain, Heart, TrendingUp, Calendar, MessageSquare, Lightbulb } from "lucide-react"
import Link from "next/link"

interface SessionSummary {
  id: string
  session_id: string
  session_date: string
  dominant_emotions: string[]
  dominant_patterns: string[]
  therapeutic_themes: string[]
  insights_count: number
  depth_avg: number
  message_count: number
  session_goal: string
  structure_stage_reached: string
  key_insight: string
}

interface UserProfile {
  totalSessions: number
  totalInsights: number
  avgDepth: number
  dominantEmotions: { emotion: string; count: number }[]
  dominantPatterns: { pattern: string; count: number }[]
  integrationLevel: "early" | "developing" | "integrating" | "advanced"
  recentProgress: "improving" | "stable" | "needs_attention"
}

const EMOTION_LABELS: Record<string, string> = {
  strach: "Strach",
  lęk: "Lęk",
  smutek: "Smutek",
  złość: "Złość",
  wstyd: "Wstyd",
  poczucie_winy: "Poczucie winy",
  samotność: "Samotność",
  bezradność: "Bezradność",
  frustracja: "Frustracja",
  niepewność: "Niepewność",
}

const PATTERN_LABELS: Record<string, string> = {
  self_criticism: "Samokrytyka",
  perfectionism: "Perfekcjonizm",
  people_pleasing: "Usługiwanie innym",
  avoidance: "Unikanie",
  catastrophizing: "Katastrofizowanie",
  black_white_thinking: "Myślenie zero-jedynkowe",
  emotional_suppression: "Tłumienie emocji",
  relationship_anxiety: "Lęk w relacjach",
  control_issues: "Potrzeba kontroli",
  shame_core: "Rdzeń wstydu",
}

const INTEGRATION_LEVELS: Record<string, { label: string; description: string; color: string }> = {
  early: { label: "Początkowy", description: "Rozpoczynasz podróż samopoznania", color: "bg-blue-500" },
  developing: { label: "Rozwijający się", description: "Budujesz świadomość wzorców", color: "bg-yellow-500" },
  integrating: { label: "Integrujący", description: "Łączysz wglądy w spójny obraz", color: "bg-green-500" },
  advanced: { label: "Zaawansowany", description: "Głęboka integracja i świadomość", color: "bg-purple-500" },
}

export default function ProgressPage() {
  const [sessions, setSessions] = useState<SessionSummary[]>([])
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function loadData() {
      try {
        const supabase = createBrowserClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
        )

        const { data: { user } } = await supabase.auth.getUser()
        
        if (!user) {
          setError("Zaloguj się, aby zobaczyć swoje postępy")
          setLoading(false)
          return
        }

        // Fetch session summaries
        const { data: summaries, error: fetchError } = await supabase
          .from("user_session_summaries")
          .select("*")
          .eq("user_id", user.id)
          .order("session_date", { ascending: false })
          .limit(20)

        if (fetchError) throw fetchError

        setSessions(summaries || [])

        // Build profile from summaries
        if (summaries && summaries.length > 0) {
          const emotionCounts: Record<string, number> = {}
          const patternCounts: Record<string, number> = {}
          let totalInsights = 0
          let totalDepth = 0

          for (const s of summaries) {
            totalInsights += s.insights_count || 0
            totalDepth += s.depth_avg || 0
            
            for (const e of s.dominant_emotions || []) {
              emotionCounts[e] = (emotionCounts[e] || 0) + 1
            }
            for (const p of s.dominant_patterns || []) {
              patternCounts[p] = (patternCounts[p] || 0) + 1
            }
          }

          const avgDepth = totalDepth / summaries.length

          // Determine integration level
          let integrationLevel: UserProfile["integrationLevel"] = "early"
          if (summaries.length >= 10 && avgDepth >= 5) integrationLevel = "advanced"
          else if (summaries.length >= 5 && avgDepth >= 4) integrationLevel = "integrating"
          else if (summaries.length >= 3 && avgDepth >= 3) integrationLevel = "developing"

          // Determine recent progress
          let recentProgress: UserProfile["recentProgress"] = "stable"
          if (summaries.length >= 3) {
            const recentAvg = summaries.slice(0, 3).reduce((a, s) => a + (s.depth_avg || 0), 0) / 3
            const olderAvg = summaries.slice(3, 6).reduce((a, s) => a + (s.depth_avg || 0), 0) / Math.min(3, summaries.length - 3)
            if (recentAvg > olderAvg + 0.5) recentProgress = "improving"
            else if (recentAvg < olderAvg - 0.5) recentProgress = "needs_attention"
          }

          setProfile({
            totalSessions: summaries.length,
            totalInsights,
            avgDepth,
            dominantEmotions: Object.entries(emotionCounts)
              .map(([emotion, count]) => ({ emotion, count }))
              .sort((a, b) => b.count - a.count)
              .slice(0, 5),
            dominantPatterns: Object.entries(patternCounts)
              .map(([pattern, count]) => ({ pattern, count }))
              .sort((a, b) => b.count - a.count)
              .slice(0, 5),
            integrationLevel,
            recentProgress,
          })
        }

        setLoading(false)
      } catch (err) {
        console.error("Error loading progress data:", err)
        setError("Nie udało się załadować danych postępów")
        setLoading(false)
      }
    }

    loadData()
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          <Skeleton className="h-8 w-64" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
            <Skeleton className="h-32" />
          </div>
          <Skeleton className="h-64" />
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background p-6 flex items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="pt-6 text-center">
            <p className="text-muted-foreground">{error}</p>
            <Link href="/" className="mt-4 inline-block text-primary hover:underline">
              Wróć do strony głównej
            </Link>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Link href="/" className="text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-semibold">Twoje Postępy</h1>
            <p className="text-muted-foreground">Przegląd Twojej podróży terapeutycznej</p>
          </div>
        </div>

        {!profile ? (
          <Card>
            <CardContent className="pt-6 text-center py-12">
              <Brain className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">Brak danych</h3>
              <p className="text-muted-foreground">
                Rozpocznij sesję terapeutyczną, aby zobaczyć swoje postępy
              </p>
              <Link href="/" className="mt-4 inline-block text-primary hover:underline">
                Rozpocznij sesję
              </Link>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Overview Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Sesje
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">{profile.totalSessions}</p>
                  <p className="text-xs text-muted-foreground">Ukończonych sesji</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Lightbulb className="h-4 w-4" />
                    Wglądy
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">{profile.totalInsights}</p>
                  <p className="text-xs text-muted-foreground">Zarejestrowanych insightów</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" />
                    Średnia głębokość
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">{profile.avgDepth.toFixed(1)}</p>
                  <Progress value={profile.avgDepth * 10} className="mt-2" />
                </CardContent>
              </Card>
            </div>

            {/* Integration Level */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Brain className="h-5 w-5" />
                  Poziom Integracji
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4">
                  <div className={`w-4 h-4 rounded-full ${INTEGRATION_LEVELS[profile.integrationLevel].color}`} />
                  <div>
                    <p className="font-medium">{INTEGRATION_LEVELS[profile.integrationLevel].label}</p>
                    <p className="text-sm text-muted-foreground">
                      {INTEGRATION_LEVELS[profile.integrationLevel].description}
                    </p>
                  </div>
                  <Badge 
                    variant={profile.recentProgress === "improving" ? "default" : 
                             profile.recentProgress === "stable" ? "secondary" : "destructive"}
                    className="ml-auto"
                  >
                    {profile.recentProgress === "improving" ? "Postęp" :
                     profile.recentProgress === "stable" ? "Stabilnie" : "Do uwagi"}
                  </Badge>
                </div>
              </CardContent>
            </Card>

            {/* Patterns & Emotions */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <Heart className="h-4 w-4" />
                    Dominujące Emocje
                  </CardTitle>
                  <CardDescription>Najczęściej pojawiające się w sesjach</CardDescription>
                </CardHeader>
                <CardContent>
                  {profile.dominantEmotions.length > 0 ? (
                    <div className="space-y-2">
                      {profile.dominantEmotions.map(({ emotion, count }) => (
                        <div key={emotion} className="flex items-center justify-between">
                          <span className="text-sm">{EMOTION_LABELS[emotion] || emotion}</span>
                          <Badge variant="outline">{count}x</Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Brak danych</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    <MessageSquare className="h-4 w-4" />
                    Rozpoznane Wzorce
                  </CardTitle>
                  <CardDescription>Wzorce myślenia i zachowania</CardDescription>
                </CardHeader>
                <CardContent>
                  {profile.dominantPatterns.length > 0 ? (
                    <div className="space-y-2">
                      {profile.dominantPatterns.map(({ pattern, count }) => (
                        <div key={pattern} className="flex items-center justify-between">
                          <span className="text-sm">{PATTERN_LABELS[pattern] || pattern}</span>
                          <Badge variant="outline">{count}x</Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Brak danych</p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Recent Sessions */}
            <Card>
              <CardHeader>
                <CardTitle>Ostatnie Sesje</CardTitle>
                <CardDescription>Historia Twoich sesji terapeutycznych</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {sessions.slice(0, 5).map((session) => (
                    <div key={session.id} className="border-b pb-4 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium">
                          {new Date(session.session_date).toLocaleDateString("pl-PL", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}
                        </span>
                        <div className="flex gap-2">
                          <Badge variant="secondary">{session.message_count || 0} wiadomości</Badge>
                          <Badge variant="outline">{session.insights_count || 0} wglądów</Badge>
                        </div>
                      </div>
                      {session.key_insight && (
                        <p className="text-sm text-muted-foreground italic">
                          &ldquo;{session.key_insight}&rdquo;
                        </p>
                      )}
                      {session.dominant_emotions && session.dominant_emotions.length > 0 && (
                        <div className="flex gap-1 mt-2 flex-wrap">
                          {session.dominant_emotions.slice(0, 3).map((e) => (
                            <Badge key={e} variant="outline" className="text-xs">
                              {EMOTION_LABELS[e] || e}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  )
}
