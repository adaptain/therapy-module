"use client"

import { useState, useEffect, useMemo, Suspense } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import {
  History,
  Search,
  Folder,
  Calendar,
  ChevronRight,
  Trash2,
  Download,
  Plus,
  ArrowLeft,
  X,
  Edit2,
  Check,
  FileText,
  Activity,
  MessageSquare,
  Loader2,
  RefreshCw,
  BookOpen,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  listSessions,
  getSession,
  deleteSession,
  updateSessionMeta,
  getCustomFolders,
  getUserProfile,
  updateSession,
  isValidUUID,
  getStorageNamespace,
} from "@/lib/adaptain/storage"
import {
  listSessionRunsForUser,
  getSessionRunFull,
  deleteSessionRun,
  updateSessionRunMeta,
  type SessionRunRow,
} from "@/lib/adaptain/supabase-storage"
import { useProfile } from "@/lib/hooks/use-profile"
import type { SessionSummary, FullSession } from "@/lib/adaptain/types"
import { KeyInsightMotif } from "@/components/therapy/key-insight-motif"
import { handleExportSession } from "@/lib/adaptain/export" // Import handleExportSession

const DEFAULT_FOLDERS = ["All", "Therapy", "Relacje", "Sen", "Praca"]

function formatDate(ts: number | string): string {
  const date = typeof ts === "string" ? new Date(ts) : new Date(ts)
  return date.toLocaleDateString("pl-PL", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

function formatTime(ts: number | string): string {
  const date = typeof ts === "string" ? new Date(ts) : new Date(ts)
  return date.toLocaleTimeString("pl-PL", {
    hour: "2-digit",
    minute: "2-digit",
  })
}

function formatDuration(seconds?: number | null): string {
  if (!seconds) return "--"
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${secs.toString().padStart(2, "0")}`
}

function getEmotionColor(label?: string): string {
  const colors: Record<string, string> = {
    calm: "text-emerald-400",
    anxious: "text-amber-400",
    sad: "text-blue-400",
    angry: "text-red-400",
    numb: "text-gray-400",
    overwhelmed: "text-orange-400",
    hopeful: "text-cyan-400",
    mixed: "text-purple-400",
  }
  return colors[label || ""] || "text-muted-foreground"
}

function supabaseRowToSummary(row: SessionRunRow): SessionSummary {
  return {
    id: row.id,
    startedAt: new Date(row.started_at).getTime(),
    completedAt: row.ended_at ? new Date(row.ended_at).getTime() : undefined,
    durationSec: row.duration_seconds || undefined,
    startSignals: row.start_signals || undefined,
    endSignals: row.end_signals || undefined,
    keyInsight: row.key_insight || undefined,
    module: "therapy" as const,
    folder: row.folder || undefined,
    tags: row.tags || [],
  }
}

function groupSessionsByDate(sessions: SessionSummary[]): Record<string, SessionSummary[]> {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const weekAgo = today - 7 * 24 * 60 * 60 * 1000

  const groups: Record<string, SessionSummary[]> = {
    Dzisiaj: [],
    "Ten tydzień": [],
    Starsze: [],
  }

  for (const session of sessions) {
    const sessionDate = new Date(session.startedAt)
    const sessionDay = new Date(sessionDate.getFullYear(), sessionDate.getMonth(), sessionDate.getDate()).getTime()

    if (sessionDay >= today) {
      groups["Dzisiaj"].push(session)
    } else if (sessionDay >= weekAgo) {
      groups["Ten tydzień"].push(session)
    } else {
      groups["Starsze"].push(session)
    }
  }

  return groups
}

function DevIsolationBanner({
  authUserId,
  email,
  dataSource,
  sessionsCount,
  lastLoadedAt,
  storageNamespace,
}: {
  authUserId: string | null
  email: string | null
  dataSource: "supabase" | "local"
  sessionsCount: number
  lastLoadedAt: Date | null
  storageNamespace: string
}) {
  if (process.env.NODE_ENV === "production") return null

  return (
    <div className="mb-4 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs font-mono">
      <div className="font-semibold text-amber-400 mb-1">DEV: Session Isolation Debug</div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground">
        <span>auth_user_id:</span>
        <span className="text-foreground">{authUserId?.slice(0, 8) || "null"}...</span>
        <span>email:</span>
        <span className="text-foreground">{email || "null"}</span>
        <span>dataSource:</span>
        <span className={dataSource === "supabase" ? "text-green-400" : "text-amber-400"}>{dataSource}</span>
        <span>sessions_count:</span>
        <span className="text-foreground">{sessionsCount}</span>
        <span>last_loaded_at:</span>
        <span className="text-foreground">{lastLoadedAt?.toLocaleTimeString() || "never"}</span>
        <span>storage_namespace:</span>
        <span className="text-foreground">{storageNamespace}</span>
      </div>
    </div>
  )
}

function HistoryContent() {
  const router = useRouter()
  const { profile, loading: profileLoading, user } = useProfile()
  const [sessions, setSessions] = useState<SessionSummary[]>([])
  const [selectedSession, setSelectedSession] = useState<FullSession | null>(null)
  const [showDetail, setShowDetail] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [selectedFolder, setSelectedFolder] = useState("All")
  const [customFolders, setCustomFolders] = useState<string[]>([])
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null)
  const [editingTitle, setEditingTitle] = useState(false)
  const [titleInput, setTitleInput] = useState("")
  const [tagInput, setTagInput] = useState("")
  const [lang, setLang] = useState<"pl" | "en">("pl")
  const [isGeneratingReport, setIsGeneratingReport] = useState(false)
  const [dataSource, setDataSource] = useState<"supabase" | "local">("local")
  const [isLoadingSessions, setIsLoadingSessions] = useState(true)
  const [lastLoadedAt, setLastLoadedAt] = useState<Date | null>(null)

  const isDev = process.env.NODE_ENV === "development"

  useEffect(() => {
    async function loadSessions() {
      setIsLoadingSessions(true)

      const hasValidUserId = isValidUUID(profile?.id)

      if (isDev) {
        console.log("[history] Loading sessions:", {
          profileId: profile?.id,
          hasValidUserId,
          userEmail: user?.email,
          profileLoading,
          storageNamespace: getStorageNamespace(),
        })
      }

      if (hasValidUserId && profile?.id) {
        try {
          const supabaseSessions = await listSessionRunsForUser(profile.id, 50)

          if (isDev) {
            console.log("[history] Supabase returned:", {
              count: supabaseSessions.length,
              userId: profile.id,
              firstSessionUserId: supabaseSessions[0]?.user_id,
            })
          }

          const converted = supabaseSessions.map(supabaseRowToSummary)
          setSessions(converted.sort((a, b) => b.startedAt - a.startedAt))
          setDataSource("supabase")
          setLastLoadedAt(new Date())
          setIsLoadingSessions(false)
          return
        } catch (err) {
          console.error("[history] Supabase load error:", err)
          setSessions([])
          setDataSource("supabase")
          setLastLoadedAt(new Date())
          setIsLoadingSessions(false)
          return
        }
      }

      if (isDev) {
        console.log("[history] Using local storage for anonymous user")
      }

      const localSessions = listSessions().sort((a, b) => b.startedAt - a.startedAt)
      setSessions(localSessions)
      setDataSource("local")
      setLastLoadedAt(new Date())
      setIsLoadingSessions(false)
    }

    if (!profileLoading) {
      loadSessions()
    }
  }, [profile, profileLoading, isDev, user?.email])

  useEffect(() => {
    const localProfile = getUserProfile()
    setLang(localProfile.preferredLang)
    setCustomFolders(getCustomFolders())
  }, [])

  const filteredSessions = useMemo(() => {
    let filtered = sessions

    if (selectedFolder !== "All") {
      filtered = filtered.filter((s) => s.folder === selectedFolder || (!s.folder && selectedFolder === "Therapy"))
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      filtered = filtered.filter(
        (s) =>
          s.keyInsight?.toLowerCase().includes(query) ||
          s.tags?.some((t) => t.toLowerCase().includes(query)) ||
          formatDate(s.startedAt).toLowerCase().includes(query),
      )
    }

    return filtered
  }, [sessions, selectedFolder, searchQuery])

  const groupedSessions = useMemo(() => groupSessionsByDate(filteredSessions), [filteredSessions])

  const handleSelectSession = async (id: string) => {
    if (dataSource === "supabase" && profile?.id) {
      try {
        const { session, messages } = await getSessionRunFull(id, profile.id)
        if (session) {
          const fullSession: FullSession = {
            id: session.id,
            startedAt: new Date(session.started_at).getTime(),
            completedAt: session.ended_at ? new Date(session.ended_at).getTime() : undefined,
            durationSec: session.duration_seconds || undefined,
            startSignals: session.start_signals || undefined,
            endSignals: session.end_signals || undefined,
            keyInsight: session.key_insight || undefined,
            module: "therapy",
            folder: session.folder || undefined,
            tags: session.tags || [],
            turns: messages.map((m) => ({
              id: m.id,
              role: m.role as "user" | "assistant",
              text: m.content,
              ts: new Date(m.created_at).getTime(),
              lang: m.lang as "pl" | "en",
              source: m.source as "text" | "stt",
            })),
            interventions: [],
            report: session.report || undefined,
          }
          setSelectedSession(fullSession)
          setTitleInput(fullSession.keyInsight || "")
          setShowDetail(true)
          return
        }
      } catch (err) {
        console.error("[history] Failed to load session from Supabase:", err)
      }
    }

    const session = getSession(id)
    if (session) {
      setSelectedSession(session)
      setTitleInput(session.keyInsight || "")
      setShowDetail(true)
    }
  }

  const handleDeleteSession = async (id: string) => {
    if (dataSource === "supabase" && profile?.id) {
      const success = await deleteSessionRun(id, profile.id)
      if (success) {
        setSessions((prev) => prev.filter((s) => s.id !== id))
        setDeleteConfirm(null)
        if (selectedSession?.id === id) {
          setShowDetail(false)
          setSelectedSession(null)
        }
        return
      }
    }

    deleteSession(id)
    setSessions((prev) => prev.filter((s) => s.id !== id))
    setDeleteConfirm(null)
    if (selectedSession?.id === id) {
      setShowDetail(false)
      setSelectedSession(null)
    }
  }

  const handleSaveFolder = async (folder: string) => {
    if (!selectedSession) return

    if (dataSource === "supabase" && profile?.id) {
      const success = await updateSessionRunMeta(selectedSession.id, profile.id, { folder })
      if (success) {
        setSelectedSession((prev) => (prev ? { ...prev, folder } : prev))
        setSessions((prev) => prev.map((s) => (s.id === selectedSession.id ? { ...s, folder } : s)))
        return
      }
    }

    updateSessionMeta(selectedSession.id, { folder })
    setSelectedSession((prev) => (prev ? { ...prev, folder } : prev))
    setSessions((prev) => prev.map((s) => (s.id === selectedSession.id ? { ...s, folder } : s)))
  }

  const handleSaveTitle = () => {
    if (selectedSession) {
      updateSessionMeta(selectedSession.id, { title: titleInput })
      setEditingTitle(false)
      setSessions(listSessions().sort((a, b) => b.startedAt - a.startedAt))
    }
  }

  const handleAddTag = () => {
    if (selectedSession && tagInput.trim()) {
      const newTags = [...(selectedSession.tags || []), tagInput.trim()]
      updateSessionMeta(selectedSession.id, { tags: newTags })
      setSelectedSession({ ...selectedSession, tags: newTags })
      setTagInput("")
      setSessions(listSessions().sort((a, b) => b.startedAt - a.startedAt))
    }
  }

  const handleRemoveTag = (tag: string) => {
    if (selectedSession) {
      const newTags = selectedSession.tags.filter((t) => t !== tag)
      updateSessionMeta(selectedSession.id, { tags: newTags })
      setSelectedSession({ ...selectedSession, tags: newTags })
      setSessions(listSessions().sort((a, b) => b.startedAt - a.startedAt))
    }
  }

  const handleSetFolder = (folder: string) => {
    if (selectedSession) {
      handleSaveFolder(folder)
    }
  }

  const handleGenerateReport = async () => {
    if (!selectedSession || selectedSession.report || isGeneratingReport) return

    setIsGeneratingReport(true)

    try {
      const response = await fetch("/api/analyze-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          turns: selectedSession.turns,
          startSignals: selectedSession.startSignals,
          endSignals: selectedSession.endSignals,
          interventions: selectedSession.interventions,
          lang,
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to analyze session")
      }

      const reportData = await response.json()

      updateSession(selectedSession.id, {
        report: reportData,
        reportVersion: 1,
        reportGeneratedAt: Date.now(),
      })

      setSelectedSession({
        ...selectedSession,
        report: reportData,
        reportVersion: 1,
        reportGeneratedAt: Date.now(),
      })
    } catch (error) {
      console.error("[v0] Failed to generate report:", error)
    } finally {
      setIsGeneratingReport(false)
    }
  }

  const allFolders = [...DEFAULT_FOLDERS, ...customFolders]

  return (
    <div className="flex h-screen flex-col bg-background">
      {isDev && profile && (
        <div className="bg-amber-500/10 border-b border-amber-500/30 px-4 py-2 text-xs font-mono text-amber-400">
          <span className="font-bold">[DEV]</span>
          {" auth_user_id: "}
          {profile.id?.slice(0, 8)}...
          {" | email: "}
          {user?.email}
          {" | sessions: "}
          {sessions.length}
          {" | source: "}
          {dataSource}
        </div>
      )}

      <header className="flex items-center justify-between border-b border-border/30 px-6 py-4">
        <div className="flex items-center gap-4">
          <Link href="/therapy">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Powrót do sesji
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-emerald-400" />
            <h1 className="text-lg font-semibold">Historia Sesji</h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/journal">
            <Button variant="ghost" size="sm">
              <BookOpen className="mr-2 h-4 w-4" />
              Dziennik
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={() => router.push("/therapy")}>
            <Plus className="mr-2 h-4 w-4" />
            Nowa sesja
          </Button>
          <Button variant="outline" size="sm" onClick={() => selectedSession && handleExportSession(selectedSession)}>
            <Download className="mr-2 h-4 w-4" />
            Eksportuj JSON
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6 max-w-6xl">
        <DevIsolationBanner
          authUserId={profile?.id || null}
          email={user?.email || null}
          dataSource={dataSource}
          sessionsCount={sessions.length}
          lastLoadedAt={lastLoadedAt}
          storageNamespace={getStorageNamespace()}
        />

        <div className="flex flex-col lg:flex-row">
          <aside className="w-full border-b border-border/30 bg-card/20 p-4 lg:w-56 lg:border-b-0 lg:border-r lg:min-h-[calc(100vh-57px)]">
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/40" />
              <Input
                placeholder={lang === "pl" ? "Szukaj..." : "Search..."}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 pl-9 bg-background/30 border-border/30 text-sm placeholder:text-muted-foreground/40"
              />
            </div>

            <div className="space-y-0.5">
              <p className="mb-2 text-[10px] font-medium uppercase text-muted-foreground/40 tracking-wider">
                {lang === "pl" ? "Foldery" : "Folders"}
              </p>
              {allFolders.map((folder) => (
                <button
                  key={folder}
                  onClick={() => setSelectedFolder(folder)}
                  className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs transition-colors ${
                    selectedFolder === folder
                      ? "bg-primary/15 text-primary"
                      : "text-muted-foreground/60 hover:bg-white/[0.03] hover:text-muted-foreground"
                  }`}
                >
                  <Folder className="h-3.5 w-3.5" />
                  {folder}
                  {folder !== "All" && (
                    <span className="ml-auto text-[10px] opacity-50">
                      {sessions.filter((s) => s.folder === folder || (!s.folder && folder === "Therapy")).length}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <div className="mt-6 rounded-xl bg-secondary/20 p-3">
              <p className="mb-2 text-[10px] font-medium uppercase text-muted-foreground/40 tracking-wider">
                {lang === "pl" ? "Statystyki" : "Stats"}
              </p>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground/60">{lang === "pl" ? "Wszystkie" : "Total"}</span>
                  <span className="font-medium text-foreground/70">{sessions.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground/60">{lang === "pl" ? "Ten tydzień" : "This week"}</span>
                  <span className="font-medium text-foreground/70">
                    {groupedSessions["Dzisiaj"].length + groupedSessions["Ten tydzień"].length}
                  </span>
                </div>
              </div>
            </div>
          </aside>

          <main className="flex-1 p-4 md:p-6">
            {isLoadingSessions ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                <span className="ml-2 text-muted-foreground">
                  {lang === "pl" ? "Ładowanie historii..." : "Loading history..."}
                </span>
              </div>
            ) : filteredSessions.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <History className="h-10 w-10 text-muted-foreground/30 mb-4" />
                <p className="text-sm font-medium text-muted-foreground/60">
                  {lang === "pl" ? "Brak sesji" : "No sessions"}
                </p>
                <p className="text-xs text-muted-foreground/40 mt-1">
                  {lang === "pl" ? "Rozpocznij nową sesję" : "Start a new session"}
                </p>
                <Button onClick={() => router.push("/therapy")} className="mt-4 h-8 gap-1.5 rounded-full px-3 text-xs">
                  <Plus className="h-3.5 w-3.5" />
                  {lang === "pl" ? "Nowa sesja" : "New session"}
                </Button>
              </div>
            ) : (
              <div className="space-y-8">
                {Object.entries(groupedSessions).map(
                  ([group, groupSessions]) =>
                    groupSessions.length > 0 && (
                      <div key={group}>
                        <h2 className="mb-3 text-xs font-medium text-muted-foreground/50 uppercase tracking-wider">
                          {group}
                        </h2>
                        <div className="space-y-2">
                          {groupSessions.map((session) => (
                            <div
                              key={session.id}
                              className="group rounded-xl bg-card/30 p-4 transition-all hover:bg-card/50 cursor-pointer"
                              onClick={() => handleSelectSession(session.id)}
                            >
                              <div className="flex items-start justify-between gap-4">
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 text-[10px] text-muted-foreground/50 mb-2">
                                    <span className="flex items-center gap-1">
                                      <Calendar className="h-3 w-3" />
                                      {formatDate(session.startedAt)}
                                    </span>
                                    <span>·</span>
                                    <span>{formatTime(session.startedAt)}</span>
                                    <span>·</span>
                                    <span>{formatDuration(session.durationSec)}</span>
                                  </div>

                                  <div className="flex items-center gap-2 mb-2">
                                    <span
                                      className={`text-xs font-medium ${getEmotionColor(session.startSignals?.emotional_label)}`}
                                    >
                                      {session.startSignals?.emotional_label || "—"}
                                    </span>
                                    <ChevronRight className="h-3 w-3 text-muted-foreground/30" />
                                    <span
                                      className={`text-xs font-medium ${getEmotionColor(session.endSignals?.emotional_label)}`}
                                    >
                                      {session.endSignals?.emotional_label || "—"}
                                    </span>
                                  </div>

                                  {session.keyInsight && (
                                    <p className="text-xs text-foreground/60 line-clamp-1">
                                      &ldquo;{session.keyInsight}&rdquo;
                                    </p>
                                  )}
                                </div>

                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setDeleteConfirm(session.id)
                                    }}
                                    className="h-7 w-7 rounded-full text-muted-foreground/40 hover:text-destructive hover:bg-destructive/10"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ),
                )}
              </div>
            )}
          </main>
        </div>
      </main>

      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
          {selectedSession && (
            <>
              <DialogHeader className="flex-shrink-0">
                <div className="flex items-center gap-2">
                  {editingTitle ? (
                    <div className="flex items-center gap-2 flex-1">
                      <Input
                        value={titleInput}
                        onChange={(e) => setTitleInput(e.target.value)}
                        className="h-8"
                        placeholder={lang === "pl" ? "Tytuł sesji..." : "Session title..."}
                      />
                      <Button size="icon" variant="ghost" onClick={handleSaveTitle}>
                        <Check className="h-4 w-4" />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => setEditingTitle(false)}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <DialogTitle className="flex-1">
                        {(selectedSession as any).title ||
                          `${lang === "pl" ? "Sesja" : "Session"} ${formatDate(selectedSession.startedAt)}`}
                      </DialogTitle>
                      <Button size="icon" variant="ghost" onClick={() => setEditingTitle(true)}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                </div>
                <DialogDescription className="flex items-center gap-4 text-sm">
                  <span>
                    {formatDate(selectedSession.startedAt)} {formatTime(selectedSession.startedAt)}
                  </span>
                  <span>{formatDuration(selectedSession.durationSec)}</span>
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-wrap items-center gap-2 py-2 border-b border-border/50">
                <select
                  value={selectedSession.folder || "Therapy"}
                  onChange={(e) => handleSetFolder(e.target.value)}
                  className="text-sm bg-secondary/50 border-none rounded px-2 py-1"
                >
                  {allFolders
                    .filter((f) => f !== "All")
                    .map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                </select>
                <div className="flex flex-wrap items-center gap-1">
                  {selectedSession.tags?.map((tag) => (
                    <Badge key={tag} variant="secondary" className="gap-1">
                      {tag}
                      <button onClick={() => handleRemoveTag(tag)} className="hover:text-destructive">
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                  <div className="flex items-center gap-1">
                    <Input
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleAddTag()}
                      placeholder="+ tag"
                      className="h-6 w-20 text-xs"
                    />
                  </div>
                </div>
              </div>

              <Tabs defaultValue="transcript" className="flex-1 overflow-hidden flex flex-col">
                <TabsList className="flex-shrink-0">
                  <TabsTrigger value="transcript" className="gap-1">
                    <MessageSquare className="h-4 w-4" />
                    {lang === "pl" ? "Transkrypt" : "Transcript"}
                  </TabsTrigger>
                  <TabsTrigger value="report" className="gap-1">
                    <FileText className="h-4 w-4" />
                    {lang === "pl" ? "Raport" : "Report"}
                  </TabsTrigger>
                  <TabsTrigger value="signals" className="gap-1">
                    <Activity className="h-4 w-4" />
                    {lang === "pl" ? "Sygnały" : "Signals"}
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="transcript" className="flex-1 overflow-hidden mt-0">
                  <ScrollArea className="h-[400px] pr-4">
                    <div className="space-y-3 py-4">
                      {selectedSession.turns.map((turn, i) => (
                        <div
                          key={turn.id || i}
                          className={`flex ${turn.role === "user" ? "justify-end" : "justify-start"}`}
                        >
                          <div
                            className={`max-w-[80%] rounded-xl px-4 py-2 ${
                              turn.role === "user" ? "bg-primary/20 text-foreground" : "bg-secondary/50 text-foreground"
                            }`}
                          >
                            <p className="text-sm whitespace-pre-wrap break-words">{turn.text}</p>
                            <p className="text-xs text-muted-foreground mt-1">
                              {formatTime(turn.ts)} · {turn.source}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </TabsContent>

                <TabsContent value="report" className="flex-1 overflow-hidden mt-0">
                  <ScrollArea className="h-[400px] pr-4">
                    <div className="space-y-4 py-4">
                      {selectedSession.keyInsight && (
                        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
                          <p className="text-xs font-medium text-amber-400 mb-1">
                            {lang === "pl" ? "Kluczowy wgląd" : "Key Insight"}
                          </p>
                          <div className="flex items-start gap-2">
                            <KeyInsightMotif text={selectedSession.keyInsight} size={22} className="mt-0.5 shrink-0" />
                            <p className="text-sm">{selectedSession.keyInsight}</p>
                          </div>
                        </div>
                      )}

                      {selectedSession.report ? (
                        <div className="space-y-3">
                          <p className="text-sm">{selectedSession.report.summary_3_sentences}</p>

                          <div className="grid grid-cols-2 gap-2 text-sm">
                            <div className="rounded-md bg-rose-500/10 border border-rose-500/20 p-2">
                              <p className="text-xs text-muted-foreground mb-1">{lang === "pl" ? "Start" : "Start"}</p>
                              <p className="font-medium">{selectedSession.report.start_state.emotion}</p>
                              <p className="text-xs text-muted-foreground">
                                {selectedSession.report.start_state.intensity}/10
                              </p>
                            </div>
                            <div className="rounded-md bg-emerald-500/10 border border-emerald-500/20 p-2">
                              <p className="text-xs text-muted-foreground mb-1">{lang === "pl" ? "Koniec" : "End"}</p>
                              <p className="font-medium">{selectedSession.report.end_state.emotion}</p>
                              <p className="text-xs text-muted-foreground">
                                {selectedSession.report.end_state.intensity}/10
                              </p>
                            </div>
                          </div>

                          {selectedSession.report.what_helped?.length > 0 && (
                            <div>
                              <p className="text-xs font-medium text-emerald-400 mb-1">
                                {lang === "pl" ? "Co pomogło" : "What helped"}
                              </p>
                              <ul className="text-sm space-y-1">
                                {selectedSession.report.what_helped.map((item, i) => (
                                  <li key={i}>• {item}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {selectedSession.report.next_24h_plan?.length > 0 && (
                            <div>
                              <p className="text-xs font-medium text-muted-foreground mb-1">
                                {lang === "pl" ? "Plan na 24h" : "24h Plan"}
                              </p>
                              <ul className="text-sm space-y-1">
                                {selectedSession.report.next_24h_plan.map((step, i) => (
                                  <li key={i}>
                                    {i + 1}. {step}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="text-center py-8">
                          <p className="text-muted-foreground text-sm mb-4">
                            {lang === "pl" ? "Brak raportu dla tej sesji." : "No report available for this session."}
                          </p>
                          <Button
                            onClick={handleGenerateReport}
                            disabled={isGeneratingReport}
                            variant="outline"
                            className="gap-2 bg-transparent"
                          >
                            {isGeneratingReport ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                {lang === "pl" ? "Generowanie..." : "Generating..."}
                              </>
                            ) : (
                              <>
                                <RefreshCw className="h-4 w-4" />
                                {lang === "pl" ? "Wygeneruj raport" : "Generate Report"}
                              </>
                            )}
                          </Button>
                        </div>
                      )}
                    </div>
                  </ScrollArea>
                </TabsContent>

                <TabsContent value="signals" className="flex-1 overflow-hidden mt-0">
                  <ScrollArea className="h-[400px] pr-4">
                    <div className="grid grid-cols-2 gap-4 py-4">
                      <div className="rounded-lg border border-border/50 bg-card/30 p-4">
                        <p className="text-xs font-medium text-muted-foreground mb-3">
                          {lang === "pl" ? "Stan początkowy" : "Start State"}
                        </p>
                        {selectedSession.startSignals ? (
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">{lang === "pl" ? "Emocja" : "Emotion"}</span>
                              <span className={getEmotionColor(selectedSession.startSignals.emotional_label)}>
                                {selectedSession.startSignals.emotional_label}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">
                                {lang === "pl" ? "Intensywność" : "Intensity"}
                              </span>
                              <span>{selectedSession.startSignals.intensity_1_10}/10</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">
                                {lang === "pl" ? "Układ nerwowy" : "Nervous System"}
                              </span>
                              <span>{selectedSession.startSignals.nervous_system}</span>
                            </div>
                          </div>
                        ) : (
                          <p className="text-muted-foreground text-xs">---</p>
                        )}
                      </div>

                      <div className="rounded-lg border border-border/50 bg-card/30 p-4">
                        <p className="text-xs font-medium text-muted-foreground mb-3">
                          {lang === "pl" ? "Stan końcowy" : "End State"}
                        </p>
                        {selectedSession.endSignals ? (
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">{lang === "pl" ? "Emocja" : "Emotion"}</span>
                              <span className={getEmotionColor(selectedSession.endSignals.emotional_label)}>
                                {selectedSession.endSignals.emotional_label}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">
                                {lang === "pl" ? "Intensywność" : "Intensity"}
                              </span>
                              <span>{selectedSession.endSignals.intensity_1_10}/10</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-muted-foreground">
                                {lang === "pl" ? "Układ nerwowy" : "Nervous System"}
                              </span>
                              <span>{selectedSession.endSignals.nervous_system}</span>
                            </div>
                          </div>
                        ) : (
                          <p className="text-muted-foreground text-xs">---</p>
                        )}
                      </div>
                    </div>

                    {selectedSession.interventions?.length > 0 && (
                      <div className="mt-4">
                        <p className="text-xs font-medium text-muted-foreground mb-2">
                          {lang === "pl" ? "Interwencje" : "Interventions"}
                        </p>
                        <div className="space-y-2">
                          {selectedSession.interventions.map((int, i) => (
                            <div
                              key={i}
                              className="flex items-center justify-between text-sm rounded-lg bg-secondary/30 px-3 py-2"
                            >
                              <span>{int.name}</span>
                              <Badge
                                variant={
                                  int.accepted === "yes"
                                    ? "default"
                                    : int.accepted === "no"
                                      ? "destructive"
                                      : "secondary"
                                }
                              >
                                {int.accepted}
                              </Badge>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </ScrollArea>
                </TabsContent>
              </Tabs>

              <DialogFooter className="flex-shrink-0 gap-2">
                <Button
                  variant="outline"
                  onClick={() => selectedSession && handleExportSession(selectedSession)}
                  className="gap-2"
                >
                  <Download className="h-4 w-4" />
                  {lang === "pl" ? "Eksportuj JSON" : "Export JSON"}
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => setDeleteConfirm(selectedSession?.id || "")}
                  className="gap-2"
                >
                  <Trash2 className="h-4 w-4" />
                  {lang === "pl" ? "Usuń" : "Delete"}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{lang === "pl" ? "Usuń sesję?" : "Delete session?"}</DialogTitle>
            <DialogDescription>
              {lang === "pl"
                ? "Ta akcja jest nieodwracalna. Sesja zostanie trwale usunięta."
                : "This action cannot be undone. The session will be permanently deleted."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>
              {lang === "pl" ? "Anuluj" : "Cancel"}
            </Button>
            <Button variant="destructive" onClick={() => deleteConfirm && handleDeleteSession(deleteConfirm)}>
              {lang === "pl" ? "Usuń" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default function HistoryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      }
    >
      <HistoryContent />
    </Suspense>
  )
}
