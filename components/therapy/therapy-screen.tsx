"use client"

import { useState, useRef, useCallback, useEffect } from "react"
import { TopHud } from "./top-hud"
import { DialogueStream } from "./dialogue-stream"
import { ControlBar } from "./control-bar"
import { OrbitaAdaptain, type OrbState } from "./orbita-adaptain"
import { SessionReport } from "./session-widgets" // Fix import path
import { DebugPanel } from "./debug-panel"
import { OrbMenu } from "./orb-menu"
import { RelationshipStylePanel } from "./relationship-style-panel"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import { BookOpen } from "lucide-react"
import ArchitectureReport from "@/components/dev/ArchitectureReport"
import type {
  UserState,
  EngineDecision,
  SessionState,
  PersistentSessionState,
  SessionTurn,
  PersistentSessionStage,
  PersistentInterventionRecord,
  GptSignals,
  FullReportData,
  JournalEntry,
  SessionMemorySummary,
  UserContinuityProfile,
  SessionProgressMeta,
} from "@/lib/adaptain/types"
import {
  loadHistory,
  appendSession,
  updateUserProfile,
  updateSession,
  appendJournalEntry,
  getUserProfile,
  saveSessionMemorySummary,
  getLastSessionMemory,
} from "@/lib/adaptain/storage"
import {
  createOrchestratorState,
  processOrchestratorTurn,
  checkStopRequest,
  toPersistentStage,
  type OrchestratorState,
  type OrchestratorOutput,
} from "@/lib/adaptain/orchestrator"
import { buildStallNudge } from "@/lib/adaptain/orchestrator"
import type { DevReport } from "@/lib/internal/dev-observer"
import { ObserverPanel } from "@/components/internal/observer-panel"
import { CodeInspector } from "@/components/dev-inspector/CodeInspector"
import { detectInsight, createInsight, type Insight as InsightEvent } from "@/lib/adaptain/insight"
import { suggestPhaseAfterBreakthrough } from "@/lib/adaptain/breakthrough" // Keep for phase suggestion
import { stopFennekSpeech } from "@/lib/tts/elevenlabs" // Added import
import SystemDependencyTree from "@/components/dev/SystemDependencyTree" // Fix import path
import SystemDependencyMap from "@/components/dev/SystemDependencyMap"
import { toast } from "@/components/ui/use-toast" // Import toast
import { SessionInsightStatus } from "./session-insight-status" // Import SessionInsightStatus

// Fix: Import BreakthroughNextStep type
import type { BreakthroughNextStep } from "@/lib/adaptain/types"

export interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp?: Date // Added timestamp for clarity
}

export interface Insight {
  id: string
  text: string
  timestamp: Date
}

export type VoiceState = "idle" | "listening" | "thinking" | "speaking"
export type Language = "pl" | "en"

interface TherapyScreenProps {
  profile: any
}

export function TherapyScreen({ profile }: TherapyScreenProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [insights, setInsights] = useState<Insight[]>([])
  const [progress, setProgress] = useState(0)
  const [state, setState] = useState<"calm" | "focused" | "reflective">("calm")
  const [readiness, setReadiness] = useState(85)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [audioEnabled, setAudioEnabled] = useState(false)
  const [pendingAudioUrl, setPendingAudioUrl] = useState<string | null>(null)
  const [voiceState, setVoiceState] = useState<VoiceState>("idle")
  const [isRecording, setIsRecording] = useState(false)
  const [activeLanguage, setActiveLanguage] = useState<Language>("pl")
  const [autoListenAfterSpeaking, setAutoListenAfterSpeaking] = useState(true)
  const [isTransitioning, setIsTransitioning] = useState(false)
  const [showOrbMenu, setShowOrbMenu] = useState(false)
  const [showRelationshipStyle, setShowRelationshipStyle] = useState(false)

  const [engineState, setEngineState] = useState<UserState | null>(null)
  const [engineDecision, setEngineDecision] = useState<Partial<EngineDecision> | null>(null)
  const [showDebug, setShowDebug] = useState(false)
  const [showObserverPanel, setShowObserverPanel] = useState(false) // Added state for ObserverPanel
  const [devReport, setDevReport] = useState<DevReport | null>(null) // Added state for DevReport
  const [showCodeInspector, setShowCodeInspector] = useState(false)
  const [showDependencyTree, setShowDependencyTree] = useState(false) // Added state for DependencyTree
  const [showDependencyMap, setShowDependencyMap] = useState(false) // Added state for SystemDependencyMap
  const [showArchitectureReport, setShowArchitectureReport] = useState(false)

  const [orchestratorState, setOrchestratorState] = useState<OrchestratorState | null>(null)
  const [lastOrchestratorOutput, setLastOrchestratorOutput] = useState<OrchestratorOutput | null>(null)
  const [lastGptSignals, setLastGptSignals] = useState<GptSignals | null>(null)

  const [sessionState, setSessionState] = useState<SessionState | null>(null)
  const [showInsightCard, setShowInsightCard] = useState(false)
  const [pendingInsight, setPendingInsight] = useState<string | null>(null)
  const [showSummaryCard, setShowSummaryCard] = useState(false)
  const [showSessionReport, setShowSessionReport] = useState(false)
  const [sessionInitialized, setSessionInitialized] = useState(false)

  const [persistentSession, setPersistentSession] = useState<PersistentSessionState | null>(null)
  const [lastInputSource, setLastInputSource] = useState<"text" | "stt">("text")
  const [sessionPhase, setSessionPhase] = useState<"opening" | "exploration" | "closing">("opening")
  const [sessionMeta, setSessionMeta] = useState<SessionProgressMeta>({
    goal: "self_reflection",
    stage: "recognition",
  })

  const [detectedInsights, setDetectedInsights] = useState<InsightEvent[]>([])
  const [lastInsightId, setLastInsightId] = useState<string | null>(null)
  const [isPlayingReflection, setIsPlayingReflection] = useState(false)

  // Removed InsightToast state declarations
  const lastToastTimeRef = useRef<number>(0)
  const TOAST_COOLDOWN_MS = 150000 // 2.5 minutes cooldown

  const sessionIdRef = useRef<string>(crypto.randomUUID())

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const isMountedRef = useRef(true)

  const playAudioRef = useRef<((url: string) => Promise<void>) | null>(null)
  const handleEndSessionRef = useRef<(() => void) | null>(null)
  const startRecordingRef = useRef<(() => Promise<void>) | null>(null)

  const router = useRouter()

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    const history = loadHistory()
    if (history.user.preferredLang) {
      setActiveLanguage(history.user.preferredLang)
    }
  }, [])

  // Helper to detect and handle journal save commands
  function isJournalSaveCommand(text: string): { isCommand: boolean; content: string } {
    const lowerText = text.toLowerCase().trim()
    const prefixes = ["zapisz w dzienniku:", "zapisz w dzienniku", "dodaj do dziennika:", "dodaj do dziennika"]

    for (const prefix of prefixes) {
      if (lowerText.startsWith(prefix)) {
        const content = text.slice(prefix.length).trim()
        return { isCommand: true, content }
      }
    }

    return { isCommand: false, content: "" }
  }

  function generateJournalTitle(content: string): string {
    const words = content.trim().split(/\s+/).slice(0, 5)
    return words.join(" ") + (content.split(/\s+/).length > 5 ? "..." : "")
  }

  const playAudio = useCallback(
    async (url: string) => {
      return new Promise<void>((resolve) => {
        if (!audioRef.current) {
          audioRef.current = new Audio()
        }
        const audio = audioRef.current

        audio.onended = () => {
          if (!isMountedRef.current) {
            resolve()
            return
          }
          setIsPlaying(false)
          setVoiceState("idle")
          setIsPlayingReflection(false) // Reset reflection playing state
          resolve()

          if (autoListenAfterSpeaking && startRecordingRef.current) {
            setTimeout(() => {
              if (isMountedRef.current && startRecordingRef.current) {
                startRecordingRef.current()
              }
            }, 500)
          }
        }

        audio.onerror = () => {
          if (!isMountedRef.current) {
            resolve()
            return
          }
          setIsPlaying(false)
          setVoiceState("idle")
          setIsPlayingReflection(false) // Reset reflection playing state
          resolve()
        }

        audio.src = url
        setIsPlaying(true)
        setIsPlayingReflection(true) // Set reflection playing state
        audio.play().catch((err) => {
          if (!isMountedRef.current) {
            resolve()
            return
          }
          console.log("[v0] Audio play error:", err)
          setIsPlaying(false)
          setVoiceState("idle")
          setIsPlayingReflection(false) // Reset reflection playing state
          resolve()
        })
      })
    },
    [autoListenAfterSpeaking],
  )

  // Store playAudio in ref
  useEffect(() => {
    playAudioRef.current = playAudio
  }, [playAudio])

  const handleEndSession = useCallback(() => {
    setSessionPhase("closing")

    setShowSessionReport(true)

    if (persistentSession) {
      const sessionDuration = persistentSession.startedAt ? Date.now() - persistentSession.startedAt : undefined
      const durationSeconds = sessionDuration ? Math.round(sessionDuration / 1000) : undefined

      const completedSession: PersistentSessionState = {
        ...persistentSession,
        completedAt: Date.now(),
        durationSeconds,
        endSignals: lastGptSignals || undefined,
        breakthroughs: detectedInsights as any,
      }
      appendSession(completedSession)

      if (lastGptSignals) {
        const emotionMap: Record<string, SessionMemorySummary["dominant_emotion"]> = {
          sad: "sad",
          calm: "calm",
          angry: "angry",
          anxious: "mixed",
          numb: "sad",
          overwhelmed: "mixed",
          hopeful: "calm",
          mixed: "mixed",
        }

        const themeMap: Record<string, SessionMemorySummary["main_theme"]> = {
          rest: "codzienność",
          safety: "relacje",
          clarity: "sens",
          support: "relacje",
          belonging: "relacje",
          control: "praca",
          meaning: "sens",
        }

        const depthMap: Record<number, 1 | 2 | 3 | 4> = {
          1: 1,
          2: 1,
          3: 2,
          4: 2,
          5: 3,
          6: 3,
          7: 4,
          8: 4,
          9: 4,
          10: 4,
        }

        const startIntensity = persistentSession.startSignals?.intensity_1_10 ?? 5
        const endIntensity = lastGptSignals.intensity_1_10
        let stateAtEnd: SessionMemorySummary["user_state_at_end"] = "same"
        if (endIntensity < startIntensity - 1) stateAtEnd = "lighter"
        else if (endIntensity > startIntensity + 1) stateAtEnd = "heavier"

        const memorySummary: SessionMemorySummary = {
          timestamp: Date.now(),
          dominant_emotion: emotionMap[lastGptSignals.emotional_label] ?? "mixed",
          main_theme: themeMap[lastGptSignals.primary_need] ?? "codzienność",
          depth_reached: depthMap[lastGptSignals.intensity_1_10] ?? 2,
          user_state_at_end: stateAtEnd,
        }
        saveSessionMemorySummary(memorySummary)
      }

      if (activeLanguage) {
        updateUserProfile({ preferredLang: activeLanguage })
      }
    }
  }, [persistentSession, lastGptSignals, activeLanguage, messages, detectedInsights])

  const initializeSession = useCallback(() => {
    if (sessionInitialized) return

    const sessionId = sessionIdRef.current
    const now = Date.now()

    const history = loadHistory()
    if (history.user.preferredLang) {
      setActiveLanguage(history.user.preferredLang)
    }

    const lastMemory = getLastSessionMemory()
    let initMessageContent: string

    if (lastMemory && activeLanguage === "pl") {
      // Adjust opening based on last session
      if (lastMemory.user_state_at_end === "heavier") {
        initMessageContent = "Cześć. Cieszę się, że wracasz. Jak się dziś czujesz?"
      } else if (lastMemory.dominant_emotion === "sad") {
        initMessageContent = "Cześć. Dobrze, że jesteś. Jak się dziś masz?"
      } else if (lastMemory.depth_reached >= 3) {
        initMessageContent = "Cześć. Ostatnio dotknęliśmy ważnych rzeczy. Co dziś Cię tu przynosi?"
      } else {
        initMessageContent = "Cześć. Jak się dziś czujesz? Co najbardziej zajmuje Twoje myśli?"
      }
    } else if (lastMemory && activeLanguage === "en") {
      if (lastMemory.user_state_at_end === "heavier") {
        initMessageContent = "Hi. I'm glad you're back. How are you feeling today?"
      } else if (lastMemory.dominant_emotion === "sad") {
        initMessageContent = "Hello. Good to see you. How are you doing today?"
      } else if (lastMemory.depth_reached >= 3) {
        initMessageContent = "Hi. Last time we touched on important things. What brings you here today?"
      } else {
        initMessageContent = "Hello. How are you feeling today? What's on your mind?"
      }
    } else {
      initMessageContent =
        activeLanguage === "pl"
          ? "Cześć. Jak się dziś czujesz? Co najbardziej zajmuje Twoje myśli?"
          : "Hello. How are you feeling today? What's on your mind?"
    }

    const initMessage: Message = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: initMessageContent,
    }
    setMessages([initMessage])

    const initialSignals: GptSignals = {
      emotional_label: "calm",
      intensity_1_10: 3,
      stability: "stable",
      nervous_system: "regulated",
      primary_need: "support",
      dominant_pattern: "unknown",
      readiness_for_change: "medium",
    }
    const initialOrchestratorState = createOrchestratorState(initialSignals)
    setOrchestratorState(initialOrchestratorState)
    setLastGptSignals(initialSignals)

    const newPersistentSession: PersistentSessionState = {
      sessionId,
      startedAt: now,
      stage: "opening",
      turns: [
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: initMessage.content,
          ts: now,
          lang: activeLanguage,
          source: "text",
        },
      ],
      interventions: [],
      startSignals: initialSignals,
      breakthroughs: [], // Initialize breakthroughs array
    }
    setPersistentSession(newPersistentSession)

    setSessionState({
      stage: "start",
      progress: 0,
      startedAt: new Date(now),
      completedAt: null,
      hasReachedIntegration: false,
      keyInsight: null,
      startingState: {
        emotional_state: "calm",
        nervous_system: "regulated",
        readiness: 50,
      },
      endingState: null,
      suggestedNextStep: null,
      transcript: [{ role: "assistant", content: initMessage.content }],
      extractedReport: null,
    })

    setSessionInitialized(true)
  }, [sessionInitialized, activeLanguage])

  useEffect(() => {
    if (!sessionInitialized) {
      initializeSession()
    }
  }, [sessionInitialized, initializeSession])

  const enableAudio = useCallback(() => {
    setAudioEnabled(true)
    if (pendingAudioUrl && audioRef.current) {
      audioRef.current.src = pendingAudioUrl
      audioRef.current.play().catch((err) => {
        console.log("[v0] Audio play failed after enable:", err)
      })
      setPendingAudioUrl(null)
      setIsPlaying(true)
    }
  }, [pendingAudioUrl])

  const fetchWithRetry = useCallback(async (url: string, options: RequestInit, retries = 2): Promise<Response> => {
    for (let i = 0; i <= retries; i++) {
      try {
        const res = await fetch(url, options)
        return res
      } catch (err) {
        if (i === retries) throw err
        // Wait before retrying (exponential backoff)
        await new Promise((r) => setTimeout(r, 500 * (i + 1)))
      }
    }
    throw new Error("Fetch failed after retries")
  }, [])

  const handleBreakthroughChoice = useCallback(
    (choice: BreakthroughNextStep) => {
      // setBreakthroughPauseMode(() => false) // Removed
      // setPendingBreakthrough(() => null) // Removed
      // setShowBreakthroughPopup(() => false) // Removed

      if (choice === "end") {
        handleEndSession()
      } else if (choice === "stay") {
        // Add a gentle prompt to stay with the feeling
        const stayMessage =
          activeLanguage === "pl"
            ? "Zostańmy z tym przez chwilę. Jak to czujesz w ciele?"
            : "Let's stay with this for a moment. How does it feel in your body?"

        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: stayMessage,
            timestamp: new Date(),
          },
        ])
      }
      // For "continue", just dismiss the overlay and let user continue naturally
    },
    [activeLanguage, handleEndSession],
  )

  const processMessageInternal = useCallback(
    async (text: string, lang: Language, source: "text" | "stt" = "text") => {
      if (!isMountedRef.current) return

      const journalCheck = isJournalSaveCommand(text)
      if (journalCheck.isCommand) {
        if (!journalCheck.content) {
          // FIX: Fixed toast.info to use correct shadcn API
          toast({
            title: lang === "pl" ? "Brak treści" : "No content",
            description:
              lang === "pl"
                ? "Powiedz/napisz treść po komendzie: 'Zapisz w dzienniku: ...'"
                : "Say/write content after the command: 'Save to journal: ...'",
          })
          return
        }

        const profile = getUserProfile()
        const entry: JournalEntry = {
          id: crypto.randomUUID(),
          userId: profile.userId,
          createdAt: Date.now(),
          title: generateJournalTitle(journalCheck.content),
          content: journalCheck.content,
          source: source === "stt" ? "voice_command" : "manual",
          sessionId: sessionIdRef.current,
        }

        appendJournalEntry(entry)
        // FIX: Fixed toast.success to use correct shadcn API
        toast({
          title: lang === "pl" ? "Zapisano" : "Saved",
          description: lang === "pl" ? "Zapisano w dzienniku" : "Saved to journal",
        })
        return
      }

      if (checkStopRequest(text)) {
        if (orchestratorState) {
          const closureResult = processOrchestratorTurn(
            orchestratorState,
            text,
            lastGptSignals || {
              emotional_label: "calm",
              intensity_1_10: 3,
              stability: "stable",
              nervous_system: "regulated",
              primary_need: "support",
              dominant_pattern: "unknown",
              readiness_for_change: "medium",
            },
            false,
          )
          setOrchestratorState(closureResult.newState)
          setLastOrchestratorOutput(closureResult.output)

          if (handleEndSessionRef.current) {
            handleEndSessionRef.current()
          }
          return
        }
      }

      const now = Date.now()
      const userMessage: Message = {
        id: crypto.randomUUID(),
        role: "user",
        content: text,
        timestamp: new Date(now),
      }
      setMessages((prev) => [...prev, userMessage])

      const userTurn: SessionTurn = {
        id: crypto.randomUUID(),
        role: "user",
        text,
        ts: now,
        lang,
        source,
      }
      setPersistentSession((prev) =>
        prev
          ? {
              ...prev,
              turns: [...prev.turns, userTurn],
            }
          : prev,
      )

      // Update sessionState with current phase and meta
      setSessionState((prev) =>
        prev
          ? {
              ...prev,
              transcript: [...prev.transcript, { role: "user", content: text }],
              session_phase: sessionPhase,
              session_meta: sessionMeta,
            }
          : prev,
      )

      setIsLoading(true)
      setState("focused")
      setVoiceState("thinking")

      try {
        console.log("[v0] sending /api/chat with message:", text, "language:", lang)

        const orchestratorInstruction = lastOrchestratorOutput?.nextAssistantInstruction || null

        const chatRes = await fetchWithRetry("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            language: lang,
            sessionId: sessionIdRef.current,
            orchestratorInstruction,
          }),
        })

        if (!isMountedRef.current) return

        if (!chatRes.ok) {
          const errorData = await chatRes.json().catch(() => ({}))
          throw new Error(errorData.error || "Chat API failed")
        }

        const {
          reply: aiText,
          engineState: newEngineState,
          decision,
          sessionState: newSessionState,
          signals: gptSignals,
          intent,
          stop_condition,
          nextQuestion,
          stageSuggestion,
        } = await chatRes.json()

        if (!isMountedRef.current) return

        console.log("[v0] received reply:", aiText)
        console.log("[v0] engine decision:", decision)
        console.log("[v0] GPT signals:", gptSignals)

        if (intent === "END_SESSION" || stop_condition === "close") {
          console.log("[v0] Session termination detected, showing report")

          // Add final assistant message
          const assistantMessage: Message = {
            role: "assistant",
            content: aiText,
            timestamp: new Date(),
          }
          setMessages((prev) => [...prev, assistantMessage])

          // Play final TTS if enabled
          if (audioEnabled && aiText) {
            try {
              await playAudio(aiText)
            } catch {
              console.warn("[v0] Final TTS failed")
            }
          }

          // Trigger session end
          if (handleEndSessionRef.current) {
            handleEndSessionRef.current()
          }
          return
        }

        if (orchestratorState && gptSignals) {
          setLastGptSignals(gptSignals)

          const insightDetected =
            gptSignals.readiness_for_change === "high" ||
            newSessionState?.hasReachedIntegration ||
            aiText.toLowerCase().includes("wgląd") ||
            aiText.toLowerCase().includes("insight")

          const orchestratorResult = processOrchestratorTurn(orchestratorState, text, gptSignals, insightDetected)

          setOrchestratorState(orchestratorResult.newState)
          setLastOrchestratorOutput(orchestratorResult.output)

          console.log("[v0] orchestrator state:", orchestratorResult.newState)
          console.log("[v0] orchestrator output:", orchestratorResult.output)

          if (orchestratorResult.output.shouldEnd && orchestratorResult.newState.currentStage === "closure") {
            console.log("[v0] orchestrator signals session end")
          }
        }

        const insightResult = detectInsight(text, aiText, gptSignals, lang)

        const insightType = insightResult.type ?? (insightResult.isInsight ? "cognitive" : null)

        console.log("[v0] insight guard check:", {
          isInsight: insightResult.isInsight,
          type: insightResult.type,
          category: insightResult.category,
          insightType,
          willPersist: insightResult.isInsight && insightType,
        })

        if (insightResult.isInsight && insightType) {
          const insightEvent = createInsight(text, insightResult.confidence, insightType, insightResult.category, lang)

          console.log("[v0] insight event created:", {
            id: insightEvent.id,
            insightLevel: insightEvent.insightLevel,
            category: insightEvent.category,
            coreInsight: insightEvent.coreInsight?.slice(0, 50),
          })

          setDetectedInsights((prev) => {
            console.log("[v0] setDetectedInsights called, prev length:", prev.length, "adding:", insightEvent.id)
            return [...prev, insightEvent]
          })
          setLastInsightId(insightEvent.id)

          const displayInsight: Insight = {
            id: `insight-${insightEvent.id}`,
            text: insightEvent.coreInsight,
            timestamp: new Date(insightEvent.timestamp),
          }
          setInsights((prev) => [...prev, displayInsight])

          // Update session stage based on insight (using legacy function for now)
          const newStage = suggestPhaseAfterBreakthrough(sessionMeta.stage, insightResult.type as any)
          if (newStage !== sessionMeta.stage) {
            setSessionMeta((prev) => ({ ...prev, stage: newStage }))
          }
        }

        const assistantTurn: SessionTurn = {
          id: crypto.randomUUID(),
          role: "assistant",
          text: aiText,
          ts: Date.now(),
          lang,
          source: "text",
        }
        setPersistentSession((prev) => {
          if (!prev) return prev

          let newStage: PersistentSessionStage = prev.stage
          if (orchestratorState) {
            newStage = toPersistentStage(orchestratorState.currentStage)
          } else if (newSessionState?.stage) {
            const stageMap: Record<string, PersistentSessionStage> = {
              start: "opening",
              regulation: "mapping",
              recognition: "context",
              integration: "integration",
              closure: "closure",
              completed: "completed",
            }
            newStage = stageMap[newSessionState.stage] || prev.stage
          } else if (stageSuggestion) {
            // Use stage suggestion from API response if available
            newStage = stageSuggestion
          }

          const newInterventions = [...prev.interventions]
          if (decision?.intervention_type) {
            const intervention: PersistentInterventionRecord = {
              id: crypto.randomUUID(),
              name: decision.intervention_type,
              category: decision.intervention || "regulation",
              accepted: "partial",
              ts: Date.now(),
            }
            newInterventions.push(intervention)
          }

          return {
            ...prev,
            turns: [...prev.turns, assistantTurn],
            stage: newStage,
            interventions: newInterventions,
            keyInsight: newSessionState?.keyInsight || prev.keyInsight,
            // breakthroughs: detectedInsights, // This should already be handled by setDetectedInsights
          }
        })

        // Update sessionState, ensuring to merge and use suggestion if provided
        if (newSessionState || stageSuggestion) {
          setSessionState((prev) => {
            const updatedTranscript = prev
              ? [...prev.transcript, { role: "assistant" as const, content: aiText }]
              : [{ role: "assistant" as const, content: aiText }]

            const mergedSessionState = {
              ...prev,
              ...newSessionState,
              transcript: updatedTranscript,
              stage: stageSuggestion || newSessionState?.stage || prev?.stage || "start",
              session_meta: sessionMeta, // Keep session meta updated
              session_phase: sessionPhase, // Keep session phase updated
            }
            return mergedSessionState
          })
        } else {
          setSessionState((prev) =>
            prev
              ? {
                  ...prev,
                  transcript: [...prev.transcript, { role: "assistant", content: aiText }],
                }
              : prev,
          )
        }

        if (newEngineState) {
          setEngineState(newEngineState)
          setReadiness(newEngineState.readiness)
          if (newEngineState.nervous_system === "dysregulated") {
            setState("focused")
          } else if (newEngineState.emotional_state === "calm") {
            setState("calm")
          } else {
            setState("reflective")
          }
        }
        if (decision) {
          setEngineDecision(decision)
        }

        const assistantMessage: Message = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: aiText,
          timestamp: new Date(),
        }
        setMessages((prev) => [...prev, assistantMessage])

        if (orchestratorState) {
          const progressPercent = Math.min(
            100,
            Math.round((orchestratorState.questionsAsked / orchestratorState.maxQuestions) * 100),
          )
          setProgress(progressPercent)
        }

        setIsLoading(false)
        setVoiceState("speaking")

        console.log("[v0] sending /api/tts")
        try {
          const ttsRes = await fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text: aiText, language: lang }),
          })

          if (!isMountedRef.current) return

          if (ttsRes.status === 204) {
            console.log("[v0] TTS returned 204 - no audio generated")
            setVoiceState("idle")
            if (autoListenAfterSpeaking && startRecordingRef.current) {
              setTimeout(() => {
                if (isMountedRef.current && startRecordingRef.current) {
                  startRecordingRef.current()
                }
              }, 500)
            }
            return
          }

          if (!ttsRes.ok) {
            throw new Error("TTS API failed")
          }

          const audioBlob = await ttsRes.blob()
          const audioUrl = URL.createObjectURL(audioBlob)

          if (!audioEnabled) {
            setPendingAudioUrl(audioUrl)
            setVoiceState("idle")
            return
          }

          console.log("[v0] playing audio")
          if (playAudioRef.current) {
            await playAudioRef.current(audioUrl)
          }
        } catch (ttsErr: unknown) {
          if (!isMountedRef.current) return
          if (ttsErr instanceof Error && ttsErr.name === "AbortError") {
            console.log("[v0] TTS request aborted")
            return
          }
          console.error("[v0] TTS error:", ttsErr)
          setVoiceState("idle")
          if (autoListenAfterSpeaking && startRecordingRef.current) {
            setTimeout(() => {
              if (isMountedRef.current && startRecordingRef.current) {
                startRecordingRef.current()
              }
            }, 500)
          }
        }
      } catch (err: unknown) {
        if (!isMountedRef.current) return
        if (err instanceof Error && err.name === "AbortError") {
          console.log("[v0] Chat request aborted")
          return
        }
        console.error("[v0] Chat error:", err)
        setIsLoading(false)
        setVoiceState("idle")
        const isNetworkError = err instanceof TypeError && err.message === "Load failed"
        toast({
          title:
            lang === "pl"
              ? isNetworkError
                ? "Błąd sieci"
                : "Błąd połączenia z AI"
              : isNetworkError
                ? "Network error"
                : "Failed to connect to AI",
          description:
            lang === "pl"
              ? isNetworkError
                ? "Sprawdź połączenie internetowe."
                : "Nie udało się nawiązać połączenia z serwerem."
              : isNetworkError
                ? "Please check your internet connection."
                : "Could not connect to the AI server.",
          variant: "destructive",
        })
      }
    },
    [
      activeLanguage,
      audioEnabled,
      autoListenAfterSpeaking,
      orchestratorState,
      lastOrchestratorOutput,
      lastGptSignals,
      fetchWithRetry,
      sessionPhase,
      setSessionState,
      setPersistentSession,
      setOrchestratorState,
      setLastGptSignals,
      setIsLoading,
      setState,
      setVoiceState,
      setEngineState,
      setEngineDecision,
      messages,
      sessionMeta,
      detectedInsights,
      setDetectedInsights,
      setLastInsightId,
      setSessionMeta,
      playAudioRef,
      startRecordingRef,
      handleEndSessionRef,
    ],
  )

  const startRecording = useCallback(async () => {
    setLastInputSource("stt")

    try {
      console.log("[v0] requesting microphone access")
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })

      if (!isMountedRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "audio/wav"

      const mediaRecorder = new MediaRecorder(stream, { mimeType })
      mediaRecorderRef.current = mediaRecorder
      chunksRef.current = []

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data)
        }
      }

      mediaRecorder.onstop = async () => {
        console.log("[v0] recording stopped, waiting for final chunks...")
        stream.getTracks().forEach((track) => track.stop())

        if (!isMountedRef.current) return

        await new Promise((resolve) => setTimeout(resolve, 400))

        if (!isMountedRef.current) return

        const ext = mimeType.split("/")[1]
        const blob = new Blob(chunksRef.current, { type: mimeType })
        console.log("[v0] final blob size:", blob.size)

        if (blob.size < 1000) {
          console.log("[v0] blob too small, ignoring")
          if (isMountedRef.current) setVoiceState("idle")
          return
        }

        const file = new File([blob], `speech.${ext}`, { type: mimeType })

        if (isMountedRef.current) setVoiceState("thinking")

        try {
          console.log("[v0] uploading /api/stt")
          const formData = new FormData()
          formData.append("file", file)

          const sttRes = await fetch("/api/stt", {
            method: "POST",
            body: formData,
          })

          if (!isMountedRef.current) return

          if (!sttRes.ok) {
            const errorData = await sttRes.json().catch(() => ({}))
            throw new Error(errorData.error || "STT API failed")
          }

          const { text, language: detectedLanguage } = await sttRes.json()
          console.log("[v0] transcript received:", text, "detected language:", detectedLanguage)

          if (!isMountedRef.current) return

          if (!text || text.trim().length < 3) {
            console.log("[v0] transcript too short, ignoring")
            if (isMountedRef.current) setVoiceState("idle")
            return
          }

          const normalizedLang: Language = detectedLanguage === "en" ? "en" : "pl"
          setActiveLanguage(normalizedLang)
          console.log("[v0] activeLanguage set to:", normalizedLang)

          await processMessageInternal(text.trim(), normalizedLang, "stt")
        } catch (error) {
          if (error instanceof Error && error.name === "AbortError") {
            console.log("[v0] STT request aborted")
            return
          }
          if (!isMountedRef.current) return
          console.log("[v0] STT Error:", error)
          const errorMessage = error instanceof Error ? error.message : "Transcription failed"
          toast({
            title: "Transcription Error",
            description: errorMessage,
            variant: "destructive",
          })
          setVoiceState("idle")
        }
      }

      mediaRecorder.start(250)
      console.log("[v0] recording started with timeslice 250ms")
      setIsRecording(true)
      setVoiceState("listening")
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        console.log("[v0] Recording request aborted")
        return
      }
      if (!isMountedRef.current) return
      console.log("[v0] Microphone access error:", error)
      toast({
        title: "Microphone Access Denied",
        description: "Could not access microphone. Please check permissions.",
        variant: "destructive",
      })
    }
  }, [processMessageInternal])

  // Store startRecording in ref
  useEffect(() => {
    startRecordingRef.current = startRecording
  }, [startRecording])

  const handleSendMessage = useCallback(
    async (text: string) => {
      const trimmedLower = text.trim().toLowerCase()

      if (trimmedLower === "/arch") {
        setShowArchitectureReport(true)
        return
      }

      if (trimmedLower === "/map") {
        setShowDependencyMap(true)
        return
      }

      if (trimmedLower === "/deps" || trimmedLower === "/tree") {
        setShowDependencyTree(true)
        return
      }

      if (trimmedLower === "/inspect") {
        setShowCodeInspector(true)
        return
      }

      setLastInputSource("text")
      await processMessageInternal(text, activeLanguage, "text")
    },
    [
      activeLanguage,
      processMessageInternal,
      setDevReport,
      setShowObserverPanel,
      setShowCodeInspector,
      setShowDependencyTree,
      setShowDependencyMap,
      // Added setShowArchitectureReport to dependencies
      setShowArchitectureReport,
    ],
  )

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
    }
  }, [])

  const handleMicToggle = useCallback(() => {
    if (isRecording) {
      stopRecording()
    } else {
      startRecording()
    }
  }, [isRecording, stopRecording, startRecording])

  const handlePlayPause = useCallback(() => {
    if (audioRef.current) {
      if (isPlaying) {
        audioRef.current.pause()
        setIsPlaying(false)
        setIsPlayingReflection(false) // Stop reflection playing state
      } else {
        audioRef.current.play()
        setIsPlaying(true)
        setIsPlayingReflection(true) // Start reflection playing state
      }
    }
  }, [isPlaying])

  const handleStop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
      setIsPlaying(false)
      setIsPlayingReflection(false) // Stop reflection playing state
    }
    setVoiceState("idle")

    if (isRecording) {
      stopRecording()
    }
  }, [isRecording, stopRecording])

  const handleSaveInsight = useCallback(() => {
    if (messages.length > 0) {
      const lastAssistantMessage = [...messages].reverse().find((m) => m.role === "assistant")
      if (lastAssistantMessage) {
        const newInsight: Insight = {
          id: crypto.randomUUID(),
          text: lastAssistantMessage.content,
          timestamp: new Date(),
        }
        setInsights((prev) => [...prev, newInsight])
        setProgress((prev) => Math.min(100, prev + 10))
        toast({
          title: activeLanguage === "pl" ? "Zapisano" : "Saved",
          description: activeLanguage === "pl" ? "Zapisano refleksję" : "Insight saved",
        })
      }
    }
  }, [messages, activeLanguage])

  const toggleLanguage = useCallback(() => {
    setActiveLanguage((prev) => {
      const newLang = prev === "pl" ? "en" : "pl"
      updateUserProfile({ preferredLang: newLang })
      return newLang
    })
  }, [])

  const toggleAutoListen = useCallback(() => {
    setAutoListenAfterSpeaking((prev) => !prev)
  }, [])

  const toggleDebug = useCallback(() => {
    setShowDebug((prev) => !prev)
  }, [])

  const handleNewSession = useCallback(() => {
    sessionIdRef.current = crypto.randomUUID()
    setMessages([])
    setInsights([])
    setProgress(0)
    setSessionInitialized(false)
    setShowSessionReport(false)
    setShowSummaryCard(false)
    setShowInsightCard(false)
    setPendingInsight(null)
    setEngineState(null)
    setEngineDecision(null)
    setOrchestratorState(null)
    setLastOrchestratorOutput(null)
    setLastGptSignals(null)
    setPersistentSession(null)
    setSessionState(null)
    setSessionPhase("opening") // Reset session phase
    setSessionMeta({ goal: "self_reflection", stage: "recognition" }) // Reset session meta
    // Use detectedInsights and lastInsightId
    setDetectedInsights(() => [])
    setLastInsightId(() => null)
    setIsPlayingReflection(false) // Reset reflection playing state
    // setBreakthroughPauseMode(() => false) // Removed
    // setPendingBreakthrough(() => null) // Removed
    // setShowBreakthroughPopup(() => false) // Removed
    setShowDependencyTree(() => false)
    setStallTimerId(() => null)
    setShowStallNudge(() => false)
    setStallNudge(() => null)
    setShowDependencyMap(() => false)
    // Reset ArchitectureReport state
    setShowArchitectureReport(false)
  }, [])

  const handleSkipVoice = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
    }
    setIsPlaying(false)
    setIsPlayingReflection(false) // Reset reflection playing state
    setVoiceState("idle")
    // stopFennekSpeech() // REMOVED .catch()
    stopFennekSpeech()
  }, [])

  const handleSkipStep = useCallback(() => {
    if (orchestratorState && lastGptSignals) {
      const { newState, output } = processOrchestratorTurn(
        orchestratorState,
        "pomiń",
        lastGptSignals,
        false,
        undefined,
        activeLanguage,
      )
      setOrchestratorState(newState)
      setLastOrchestratorOutput(output)

      if (output.fork_offered && output.choiceFork) {
        const forkText =
          activeLanguage === "pl"
            ? `${output.choiceFork.options[0].text_pl} czy ${output.choiceFork.options[1].text_pl}?`
            : `${output.choiceFork.options[0].text_en} or ${output.choiceFork.options[1].text_en}?`

        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: forkText,
            timestamp: new Date(),
          },
        ])
      }
    }
  }, [orchestratorState, lastGptSignals, activeLanguage])

  const handleToggleAudio = useCallback(() => {
    const newValue = !audioEnabled
    setAudioEnabled(newValue)
    if (typeof window !== "undefined") {
      localStorage.setItem("adaptain_audio_enabled", String(newValue))
    }
    if (!newValue && audioRef.current) {
      audioRef.current.pause()
      setIsPlaying(false)
      setIsPlayingReflection(false) // Stop reflection playing state if audio is disabled
    }
  }, [audioEnabled])

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("adaptain_audio_enabled")
      if (stored !== null) {
        setAudioEnabled(stored === "true")
      }
    }
  }, [])

  const [stallTimerId, setStallTimerId] = useState<NodeJS.Timeout | null>(null)
  const [showStallNudge, setShowStallNudge] = useState(false)
  const [stallNudge, setStallNudge] = useState<{ text: string; fork: any } | null>(null)

  const ENABLE_STALL_NUDGE = false // This should likely be configurable or a true/false flag

  const resetStallTimer = useCallback(() => {
    if (stallTimerId) {
      clearTimeout(stallTimerId)
    }
    setShowStallNudge(false)

    // Updated useEffect logic to reset stall timer
    if (sessionInitialized && voiceState === "idle" && !isRecording && ENABLE_STALL_NUDGE) {
      const timerId = setTimeout(() => {
        if (isMountedRef.current) {
          const nudge = buildStallNudge(activeLanguage)
          setStallNudge(nudge)
          setShowStallNudge(true)
        }
      }, 20000) // 20 seconds
      setStallTimerId(timerId)
    }
  }, [stallTimerId, sessionInitialized, voiceState, isRecording, activeLanguage])

  useEffect(() => {
    if (stallTimerId) return
    if (!ENABLE_STALL_NUDGE) return

    const id = setTimeout(
      () => {
        const nudge = buildStallNudge(activeLanguage)
        setStallNudge(nudge)
        setShowStallNudge(true)
      },
      3 * 60 * 1000,
    )
    setStallTimerId(id)
  }, [stallTimerId, sessionInitialized, voiceState, isRecording, activeLanguage])

  useEffect(() => {
    if (messages.length > 0) {
      resetStallTimer()
    }
  }, [messages.length])

  useEffect(() => {
    return () => {
      if (stallTimerId) {
        clearTimeout(stallTimerId)
      }
    }
  }, [stallTimerId])

  const handleStallChoice = useCallback(
    (choice: "body" | "concrete") => {
      setShowStallNudge(false)

      const responseText =
        choice === "body"
          ? activeLanguage === "pl"
            ? "Ciało"
            : "Body"
          : activeLanguage === "pl"
            ? "Konkretnie"
            : "Concrete"

      setMessages((prev) => [...prev, { role: "user", content: responseText, timestamp: new Date() }])
      resetStallTimer() // Reset stall timer after user input
    },
    [activeLanguage, resetStallTimer],
  )

  const handleResetSession = useCallback(() => {
    // A) Close current session safely (without showing report)
    if (persistentSession) {
      const completedSession: PersistentSessionState = {
        ...persistentSession,
        completedAt: Date.now(),
        endSignals: lastGptSignals || undefined,
        breakthroughs: detectedInsights as any, // Include insights in completion
      }
      appendSession(completedSession)
    }

    // B) Stop any audio playback
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
    }
    setIsPlaying(false) // Ensure UI reflects stopped state
    setIsPlayingReflection(false) // Reset reflection playing state

    // Stop any active recording
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop()
    }

    // C) Clear all current UI state
    setMessages([])
    setInsights([])
    setProgress(0)
    setVoiceState("idle")
    setIsRecording(false)
    setIsLoading(false)
    setShowSessionReport(false)
    setShowSummaryCard(false)
    setShowInsightCard(false)
    setPendingInsight(null)
    setEngineState(null)
    setEngineDecision(null)
    setOrchestratorState(null)
    setLastOrchestratorOutput(null)
    setLastGptSignals(null)
    setPersistentSession(null)
    setSessionState(null)
    // Use detectedInsights and lastInsightId
    setDetectedInsights(() => [])
    setLastInsightId(() => null)
    // setBreakthroughPauseMode(() => false) // Removed
    // setPendingBreakthrough(() => null) // Removed
    // setShowBreakthroughPopup(() => false) // Removed

    // D) Reset sessionInitialized to trigger new session creation
    setSessionInitialized(() => false)
    setSessionPhase(() => "opening")
    setSessionMeta(() => ({ goal: "self_reflection", stage: "recognition" }))
  }, [persistentSession, lastGptSignals, detectedInsights]) // Added detectedInsights to dependencies

  const emotionalStateDisplay =
    sessionState?.stage === "integration" || sessionState?.stage === "closure"
      ? "empathetic"
      : voiceState === "listening"
        ? "listening"
        : voiceState === "thinking"
          ? "thinking"
          : voiceState === "speaking"
            ? "speaking"
            : "idle"

  const handleReportGenerated = useCallback(
    (report: FullReportData) => {
      if (persistentSession?.sessionId) {
        updateSession(persistentSession.sessionId, {
          report,
          reportVersion: 1,
          reportGeneratedAt: Date.now(),
        })
      }
    },
    [persistentSession?.sessionId],
  )

  const [showButtonPulse, setShowButtonPulse] = useState(true)

  useEffect(() => {
    const pulseTimer = setTimeout(() => {
      setShowButtonPulse(false)
    }, 5000)
    return () => clearTimeout(pulseTimer)
  }, [])

  const handleOrbClick = useCallback(() => {
    // Only open menu if not currently speaking or processing
    if (voiceState !== "speaking" && voiceState !== "thinking") {
      setShowOrbMenu(true)
    }
  }, [voiceState])

  const handleOpenRelationshipStyle = useCallback(() => {
    setShowRelationshipStyle(true)
  }, [])

  const handleRelationshipStyleSave = useCallback((profile: UserContinuityProfile) => {
    // Profile is already saved by the panel, session continues seamlessly
    console.log("[v0] Relationship style updated:", profile)
  }, [])

  const orbState: OrbState =
    voiceState === "thinking" || voiceState === "speaking"
      ? "responding"
      : voiceState === "listening" || isRecording
        ? "listening"
        : "idle"

  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-gradient-to-b from-neutral-950 via-neutral-900 to-neutral-950">
      <div className="absolute top-3 right-3 z-20 md:top-4 md:right-4">
        {showButtonPulse && <div className="absolute inset-0 rounded-[14px] animate-pulse bg-purple-500/20 blur-md" />}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/history")}
          className={`
            relative
            min-w-[44px] min-h-[44px] h-11 w-11 md:h-12 md:w-12
            rounded-[14px]
            bg-gradient-to-br from-neutral-700/50 to-neutral-800/80
            backdrop-blur-md
            border border-white/[0.08]
            shadow-[inset_0_0.5px_0_rgba(255,215,0,0.08),0_2px_8px_rgba(0,0,0,0.3)]
            text-white/70
            transition-all duration-300 ease-out
            hover:scale-105
            hover:bg-gradient-to-br hover:from-neutral-600/60 hover:to-neutral-700/90
            hover:border-[rgba(255,215,0,0.15)]
            hover:shadow-[inset_0_1px_0_rgba(255,215,0,0.12),0_4px_16px_rgba(0,0,0,0.4),0_0_12px_rgba(139,92,246,0.15)]
            hover:text-white/90
            active:scale-95
            p-2.5 md:p-3
            ${showButtonPulse ? "animate-pulse" : ""}
          `}
          title={activeLanguage === "pl" ? "Historia sesji" : "Session History"}
        >
          <BookOpen className="h-5 w-5 md:h-5.5 md:w-5.5 drop-shadow-[0_0_3px_rgba(255,215,0,0.3)]" />
        </Button>
      </div>

      <TopHud
        readiness={readiness}
        state={state}
        progress={progress}
        voiceState={voiceState}
        language={activeLanguage}
        autoListen={autoListenAfterSpeaking}
        onToggleAutoListen={toggleAutoListen}
        onToggleDebug={toggleDebug}
        showDebugButton={true}
        sessionStage={orchestratorState?.currentStage || sessionState?.stage || "start"}
        sessionPhase={sessionPhase}
      />

      <div className="flex flex-1 h-0 min-h-0 flex-col md:flex-row">
        <div className="flex flex-col items-center justify-center py-6 md:py-8 px-4 md:w-80 lg:w-96 shrink-0">
          <SessionInsightStatus
            insights={detectedInsights}
            language={activeLanguage}
            onPlayingStateChange={setIsPlayingReflection}
          />
          <OrbitaAdaptain
            state={orbState}
            size="md"
            onClick={handleOrbClick}
            isPlayingReflection={isPlayingReflection}
          />
        </div>

        <div className="flex-1 h-full min-h-0 flex flex-col border-l border-border/30">
          <DialogueStream
            messages={messages}
            isLoading={isLoading}
            onSendMessage={handleSendMessage}
            insights={detectedInsights}
            language={activeLanguage}
          />
        </div>
      </div>

      <ControlBar
        isPlaying={isPlaying}
        isRecording={isRecording}
        voiceState={voiceState}
        onMicToggle={handleMicToggle}
        onPlayPause={handlePlayPause}
        onStop={handleStop}
        onSaveInsight={handleSaveInsight}
        onEndSession={handleEndSession}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        onSkipVoice={handleSkipVoice}
        onSkipStep={handleSkipStep}
        hasMessages={messages.length > 0}
        language={activeLanguage}
        onResetSession={handleResetSession}
        disabled={isTransitioning}
        onSendMessage={handleSendMessage}
        onStopRecording={stopRecording}
        isPlayingReflection={isPlayingReflection}
      />

      {/* Orb Menu Overlay */}
      {showOrbMenu && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md overflow-auto">
          <div className="min-h-full flex items-start justify-center p-4 pt-8 md:p-6 md:pt-12">
            <div className="w-full max-w-2xl">
              <OrbMenu
                isOpen={showOrbMenu}
                onClose={() => setShowOrbMenu(false)}
                onRelationshipStyle={handleOpenRelationshipStyle}
              />
            </div>
          </div>
        </div>
      )}

      {/* Relationship Style Panel Overlay */}
      {showRelationshipStyle && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md overflow-auto">
          <div className="min-h-full flex items-start justify-center p-4 pt-8 md:p-6 md:pt-12">
            <div className="w-full max-w-2xl">
              <RelationshipStylePanel
                isOpen={showRelationshipStyle}
                onClose={() => setShowRelationshipStyle(false)}
                onSave={handleRelationshipStyleSave}
              />
            </div>
          </div>
        </div>
      )}

      {/* Session Report Overlay */}
      {showSessionReport && sessionState && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md overflow-auto">
          <div className="min-h-full flex items-start justify-center p-4 pt-8 md:p-6 md:pt-12">
            <div className="w-full max-w-2xl">
              <SessionReport
                sessionState={sessionState}
                messages={messages}
                onClose={() => setShowSessionReport(false)}
                language={activeLanguage}
                insights={detectedInsights}
              />
            </div>
          </div>
        </div>
      )}

      {/* Debug Panel - unchanged */}
      {showDebug && (
        <div className="fixed inset-y-0 right-0 z-40 w-80 overflow-auto border-l border-border bg-card/95 backdrop-blur-sm">
          <DebugPanel
            userState={engineState}
            decision={engineDecision as EngineDecision | null}
            orchestratorState={orchestratorState}
            currentSignals={lastGptSignals}
            onClose={() => setShowDebug(false)}
          />
        </div>
      )}

      {showObserverPanel && devReport && (
        <ObserverPanel report={devReport} onClose={() => setShowObserverPanel(false)} />
      )}

      {/* CodeInspector Panel */}
      <CodeInspector isOpen={showCodeInspector} onClose={() => setShowCodeInspector(false)} />

      {/* SystemDependencyTree Panel */}
      <SystemDependencyTree isOpen={showDependencyTree} onClose={() => setShowDependencyTree(false)} />
      {/* SystemDependencyMap Panel */}
      <SystemDependencyMap isOpen={showDependencyMap} onClose={() => setShowDependencyMap(false)} />

      {showArchitectureReport && <ArchitectureReport onClose={() => setShowArchitectureReport(false)} />}

      {/* Stall Nudge Overlay */}
      {ENABLE_STALL_NUDGE && showStallNudge && stallNudge && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black bg-opacity-50 backdrop-blur-sm">
          <div className="rounded-lg bg-card p-6 shadow-lg">
            <h2 className="mb-4 text-lg font-semibold">
              {activeLanguage === "pl" ? "Potrzebujesz chwili?" : "Need a moment?"}
            </h2>
            <p className="mb-6 text-muted-foreground">{stallNudge.text}</p>
            <div className="flex justify-center space-x-4">
              <Button onClick={() => handleStallChoice("body")}>
                {activeLanguage === "pl" ? stallNudge.fork.options[0].text_pl : stallNudge.fork.options[0].text_en}
              </Button>
              <Button onClick={() => handleStallChoice("concrete")}>
                {activeLanguage === "pl" ? stallNudge.fork.options[1].text_pl : stallNudge.fork.options[1].text_en}
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="fixed bottom-4 right-4 px-2 py-1 bg-black/20 text-white/40 text-xs rounded font-mono pointer-events-none z-50">
        {/* Display insights count */}
        Wglądy: {detectedInsights.length}
      </div>
    </div>
  )
}
