"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Plus, Search, Edit2, Trash2, X, Check, BookOpen, Calendar, Mic, Square, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  loadJournalEntries,
  appendJournalEntry,
  updateJournalEntry,
  deleteJournalEntry,
  getUserProfile,
  isValidUUID,
  getStorageNamespace,
} from "@/lib/adaptain/storage"
import type { JournalEntry } from "@/lib/adaptain/types"
import { toast } from "@/components/ui/use-toast"
import { useProfile } from "@/lib/hooks/use-profile"

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString("pl-PL", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

function generateTitle(content: string): string {
  const words = content.trim().split(/\s+/).slice(0, 5)
  return words.join(" ") + (content.split(/\s+/).length > 5 ? "..." : "")
}

function useVoiceDictation(onTranscript: (text: string) => void) {
  const [isRecording, setIsRecording] = useState(false)
  const [isTranscribing, setIsTranscribing] = useState(false)
  const [recordingTime, setRecordingTime] = useState(0)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const cleanPolishArtifacts = (text: string): string => {
    return text
      .replace(/\s+/g, " ")
      .replace(/\s,/g, ",")
      .replace(/\s\./g, ".")
      .replace(/\s!/g, "!")
      .replace(/\s\?/g, "?")
      .trim()
  }

  const stopRecording = useCallback(async () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop()
    }
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    setIsRecording(false)
    setRecordingTime(0)
  }, [])

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream

      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/ogg")
          ? "audio/ogg"
          : "audio/mp4"

      const mediaRecorder = new MediaRecorder(stream, { mimeType })
      mediaRecorderRef.current = mediaRecorder
      chunksRef.current = []

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data)
        }
      }

      mediaRecorder.onstop = async () => {
        // Stop all tracks
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop())
          streamRef.current = null
        }

        if (chunksRef.current.length === 0) return

        setIsTranscribing(true)

        try {
          const blob = new Blob(chunksRef.current, { type: mimeType })
          const formData = new FormData()
          formData.append("file", blob, `recording.${mimeType.split("/")[1]}`)
          formData.append("lang", "pl")
          formData.append("language", "pl")

          const response = await fetch("/api/stt", {
            method: "POST",
            body: formData,
          })

          if (!response.ok) {
            throw new Error("STT failed")
          }

          const data = await response.json()
          const transcript = data.text || data.transcript || ""

          if (transcript.trim()) {
            onTranscript(cleanPolishArtifacts(transcript))
          } else {
            toast({ title: "Nie udało się rozpoznać mowy", description: "Spróbuj ponownie", variant: "destructive" })
          }
        } catch (error) {
          console.error("[Journal] STT error:", error)
          toast({ title: "Nie udało się rozpoznać mowy", description: "Spróbuj ponownie", variant: "destructive" })
        } finally {
          setIsTranscribing(false)
        }
      }

      mediaRecorder.start()
      setIsRecording(true)

      // Start timer
      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1)
      }, 1000)
    } catch (error) {
      console.error("[Journal] Mic permission error:", error)
      toast({ title: "Brak dostępu do mikrofonu", variant: "destructive" })
    }
  }, [onTranscript])

  const toggleRecording = useCallback(() => {
    if (isRecording) {
      stopRecording()
    } else {
      startRecording()
    }
  }, [isRecording, startRecording, stopRecording])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current)
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
      }
    }
  }, [])

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`
  }

  return {
    isRecording,
    isTranscribing,
    recordingTime,
    toggleRecording,
    formatTime,
  }
}

function VoiceButton({
  isRecording,
  isTranscribing,
  recordingTime,
  onToggle,
  formatTime,
}: {
  isRecording: boolean
  isTranscribing: boolean
  recordingTime: number
  onToggle: () => void
  formatTime: (seconds: number) => string
}) {
  return (
    <Button
      type="button"
      variant={isRecording ? "destructive" : "outline"}
      size="sm"
      onClick={onToggle}
      disabled={isTranscribing}
      className={`min-w-[120px] transition-all ${isRecording ? "animate-pulse ring-2 ring-red-500/50" : "bg-transparent"}`}
    >
      {isTranscribing ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Transkrybuję...
        </>
      ) : isRecording ? (
        <>
          <Square className="mr-2 h-4 w-4" />
          {formatTime(recordingTime)}
        </>
      ) : (
        <>
          <Mic className="mr-2 h-4 w-4" />
          Nagraj
        </>
      )}
    </Button>
  )
}

function deduplicateEntries(entries: JournalEntry[]): JournalEntry[] {
  const seen = new Set<string>()
  return entries.filter((entry) => {
    // Create stable key from session_id + created_at (or just id + created_at)
    const stableKey = `${entry.id}_${entry.createdAt}`
    if (seen.has(stableKey)) {
      return false
    }
    seen.add(stableKey)
    return true
  })
}

function DevJournalBanner({
  authUserId,
  dataSource,
  entriesCount,
  storageNamespace,
}: {
  authUserId: string | null
  dataSource: "local" | "supabase"
  entriesCount: number
  storageNamespace: string
}) {
  if (process.env.NODE_ENV === "production") return null

  return (
    <div className="mb-4 rounded-md border border-amber-500/30 bg-amber-500/10 p-2 text-xs font-mono">
      <div className="font-semibold text-amber-400 mb-1">DEV: Journal Isolation</div>
      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-muted-foreground">
        <span>auth_user_id:</span>
        <span className="text-foreground">{authUserId?.slice(0, 8) || "null"}...</span>
        <span>dataSource:</span>
        <span className={dataSource === "supabase" ? "text-green-400" : "text-amber-400"}>{dataSource}</span>
        <span>entries_count:</span>
        <span className="text-foreground">{entriesCount}</span>
        <span>storage_namespace:</span>
        <span className="text-foreground">{storageNamespace}</span>
      </div>
    </div>
  )
}

export function BookJournal() {
  const [entries, setEntries] = useState<JournalEntry[]>([])
  const [selectedEntry, setSelectedEntry] = useState<JournalEntry | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [isCreating, setIsCreating] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [editTitle, setEditTitle] = useState("")
  const [editContent, setEditContent] = useState("")
  const [userId, setUserId] = useState<string>("")
  const [isMobile, setIsMobile] = useState(false)
  const [mobileView, setMobileView] = useState<"list" | "detail">("list")
  const [dataSource, setDataSource] = useState<"local" | "supabase">("local")

  const { profile, loading: profileLoading } = useProfile()

  const handleTranscript = useCallback((text: string) => {
    setEditContent((prev) => {
      if (prev.trim()) {
        return prev + "\n" + text
      }
      return text
    })
    toast({ title: "Dodano transkrypcję" })
  }, [])

  const voiceDictation = useVoiceDictation(handleTranscript)

  useEffect(() => {
    if (profileLoading) return

    const hasValidUserId = isValidUUID(profile?.id)

    if (process.env.NODE_ENV === "development") {
      console.log("[journal] Loading entries:", {
        profileId: profile?.id,
        hasValidUserId,
        storageNamespace: getStorageNamespace(),
      })
    }

    const effectiveUserId = hasValidUserId && profile?.id ? profile.id : getUserProfile().userId
    setUserId(effectiveUserId)

    const rawEntries = loadJournalEntries(effectiveUserId)
    const dedupedEntries = deduplicateEntries(rawEntries)

    if (process.env.NODE_ENV === "development" && rawEntries.length !== dedupedEntries.length) {
      console.log("[journal] Deduped entries:", {
        before: rawEntries.length,
        after: dedupedEntries.length,
        removed: rawEntries.length - dedupedEntries.length,
      })
    }

    setEntries(dedupedEntries)
    setDataSource(hasValidUserId ? "supabase" : "local")

    const checkMobile = () => setIsMobile(window.innerWidth < 768)
    checkMobile()
    window.addEventListener("resize", checkMobile)
    return () => window.removeEventListener("resize", checkMobile)
  }, [profile, profileLoading])

  const filteredEntries = entries.filter(
    (e) =>
      e.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      e.content.toLowerCase().includes(searchQuery.toLowerCase()),
  )

  const handleCreate = () => {
    setIsCreating(true)
    setIsEditing(true)
    setEditTitle("")
    setEditContent("")
    setSelectedEntry(null)
    if (isMobile) setMobileView("detail")
  }

  const handleSave = () => {
    if (!editContent.trim()) {
      toast({ title: "Treść wpisu nie może być pusta", variant: "destructive" })
      return
    }

    const title = editTitle.trim() || generateTitle(editContent)

    if (isCreating) {
      const newEntry: JournalEntry = {
        id: crypto.randomUUID(),
        userId,
        createdAt: Date.now(),
        title,
        content: editContent.trim(),
        source: "manual",
      }
      appendJournalEntry(newEntry)
      setEntries((prev) => [newEntry, ...prev])
      setSelectedEntry(newEntry)
      toast({ title: "Zapisano wpis" })
    } else if (selectedEntry) {
      updateJournalEntry(userId, selectedEntry.id, {
        title,
        content: editContent.trim(),
      })
      const updated = { ...selectedEntry, title, content: editContent.trim(), updatedAt: Date.now() }
      setEntries((prev) => prev.map((e) => (e.id === selectedEntry.id ? updated : e)))
      setSelectedEntry(updated)
      toast({ title: "Zaktualizowano wpis" })
    }

    setIsCreating(false)
    setIsEditing(false)
  }

  const handleDelete = (entryId: string) => {
    deleteJournalEntry(userId, entryId)
    setEntries((prev) => prev.filter((e) => e.id !== entryId))
    if (selectedEntry?.id === entryId) {
      setSelectedEntry(null)
      if (isMobile) setMobileView("list")
    }
    toast({ title: "Usunięto wpis" })
  }

  const handleSelectEntry = (entry: JournalEntry) => {
    setSelectedEntry(entry)
    setIsEditing(false)
    setIsCreating(false)
    setEditTitle(entry.title)
    setEditContent(entry.content)
    if (isMobile) setMobileView("detail")
  }

  const handleStartEdit = () => {
    if (selectedEntry) {
      setEditTitle(selectedEntry.title)
      setEditContent(selectedEntry.content)
      setIsEditing(true)
    }
  }

  const handleCancel = () => {
    setIsEditing(false)
    setIsCreating(false)
    if (selectedEntry) {
      setEditTitle(selectedEntry.title)
      setEditContent(selectedEntry.content)
    }
  }

  if (isMobile) {
    return (
      <div className="flex h-full flex-col bg-background">
        <DevJournalBanner
          authUserId={profile?.id || null}
          dataSource={dataSource}
          entriesCount={entries.length}
          storageNamespace={getStorageNamespace()}
        />
        <div className="flex items-center justify-between border-b border-border/30 p-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-emerald-400" />
            <h1 className="text-lg font-semibold">Dziennik</h1>
          </div>
          <div className="flex gap-2">
            {mobileView === "detail" && (
              <Button variant="ghost" size="sm" onClick={() => setMobileView("list")}>
                Lista
              </Button>
            )}
            <Button size="sm" onClick={handleCreate}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="flex-1 overflow-hidden">
          <div className="p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Szukaj..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 bg-muted/30"
              />
            </div>
          </div>
          <ScrollArea className="flex-1 px-4">
            {filteredEntries.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <BookOpen className="mx-auto h-12 w-12 opacity-30" />
                <p className="mt-4">Brak wpisów</p>
                <Button variant="outline" size="sm" className="mt-4 bg-transparent" onClick={handleCreate}>
                  Dodaj pierwszy wpis
                </Button>
              </div>
            ) : (
              <div className="space-y-2 pb-4">
                {filteredEntries.map((entry) => (
                  <button
                    key={entry.id}
                    onClick={() => handleSelectEntry(entry)}
                    className="w-full rounded-lg border border-border/30 bg-card/50 p-3 text-left transition-colors hover:bg-card/80"
                  >
                    <p className="font-medium text-sm line-clamp-1">{entry.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">{formatDate(entry.createdAt)}</p>
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-full gap-6 rounded-lg border border-border/30 bg-card/50 backdrop-blur-sm overflow-hidden">
      <div className="absolute top-0 left-0 right-0 z-10">
        <DevJournalBanner
          authUserId={profile?.id || null}
          dataSource={dataSource}
          entriesCount={entries.length}
          storageNamespace={getStorageNamespace()}
        />
      </div>
      <div className="flex w-1/2 flex-col border-r border-border/20 bg-card/30">
        <div className="flex items-center justify-between border-b border-border/20 p-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-emerald-400" />
            <h2 className="font-semibold">Dziennik</h2>
          </div>
          <Button size="sm" onClick={handleCreate}>
            <Plus className="mr-2 h-4 w-4" />
            Dodaj wpis
          </Button>
        </div>
        <div className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Szukaj wpisów..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 bg-muted/20"
            />
          </div>
        </div>
        <ScrollArea className="flex-1 px-4">
          {filteredEntries.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <BookOpen className="mx-auto h-12 w-12 opacity-30" />
              <p className="mt-4">Brak wpisów w dzienniku</p>
              <p className="text-sm">Kliknij "Dodaj wpis" aby rozpocząć</p>
            </div>
          ) : (
            <div className="space-y-2 pb-4">
              {filteredEntries.map((entry) => (
                <button
                  key={entry.id}
                  onClick={() => handleSelectEntry(entry)}
                  className={`w-full rounded-lg border p-3 text-left transition-all ${
                    selectedEntry?.id === entry.id
                      ? "border-emerald-500/50 bg-emerald-500/10"
                      : "border-border/20 bg-card/30 hover:bg-card/50"
                  }`}
                >
                  <p className="font-medium text-sm line-clamp-1">{entry.title}</p>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{entry.content}</p>
                  <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                    <Calendar className="h-3 w-3" />
                    {formatDate(entry.createdAt)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </ScrollArea>
      </div>
      <div className="w-2 bg-gradient-to-b from-border/10 via-border/30 to-border/10" />
      <div className="flex w-1/2 flex-col bg-card/20">
        {isEditing || isCreating ? (
          <div className="flex h-full flex-col p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-emerald-400">{isCreating ? "Nowy wpis" : "Edytuj wpis"}</h3>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={handleCancel}>
                  <X className="mr-2 h-4 w-4" />
                  Anuluj
                </Button>
                <Button onClick={handleSave} className="flex-1">
                  <Check className="mr-2 h-4 w-4" />
                  Zapisz
                </Button>
              </div>
            </div>
            <Input
              placeholder="Tytuł (opcjonalnie - wygenerowany automatycznie)"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="mb-4 bg-muted/20"
            />
            <div className="mb-2 flex justify-end">
              <VoiceButton
                isRecording={voiceDictation.isRecording}
                isTranscribing={voiceDictation.isTranscribing}
                recordingTime={voiceDictation.recordingTime}
                onToggle={voiceDictation.toggleRecording}
                formatTime={voiceDictation.formatTime}
              />
            </div>
            <Textarea
              placeholder="Zapisz swoje myśli..."
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              className="flex-1 resize-none bg-muted/20"
            />
          </div>
        ) : selectedEntry ? (
          <div className="flex h-full flex-col">
            <div className="flex items-start justify-between border-b border-border/20 p-6">
              <div>
                <h3 className="text-xl font-semibold">{selectedEntry.title}</h3>
                <p className="text-sm text-muted-foreground mt-1">
                  {formatDate(selectedEntry.createdAt)}
                  {selectedEntry.updatedAt && selectedEntry.updatedAt !== selectedEntry.createdAt && (
                    <span className="ml-2">(edytowano {formatDate(selectedEntry.updatedAt)})</span>
                  )}
                </p>
                {selectedEntry.source !== "manual" && (
                  <p className="text-xs text-emerald-400/70 mt-1">
                    {selectedEntry.source === "voice_command" ? "Z komendy głosowej" : "Z raportu sesji"}
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" size="icon" onClick={handleStartEdit}>
                  <Edit2 className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => handleDelete(selectedEntry.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </div>
            <ScrollArea className="flex-1 p-6">
              <p className="whitespace-pre-wrap text-foreground/90 leading-relaxed">{selectedEntry.content}</p>
            </ScrollArea>
          </div>
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <div className="text-center">
              <BookOpen className="mx-auto h-16 w-16 opacity-20" />
              <p className="mt-4">Wybierz wpis z listy</p>
              <p className="text-sm">lub utwórz nowy</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
