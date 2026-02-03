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
import { Play } from "lucide-react"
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
  BreakthroughNextStep, // Fix import path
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
  createSessionRun,
  appendSessionMessage,
  appendSessionInsight,
  finalizeSessionRun,
} from "@/lib/adaptain/supabase-storage"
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
import { ErrorBoundary } from "@/components/internal/ErrorBoundary"
import { CodeInspector } from "@/components/dev-inspector/CodeInspector"
import { detectInsight, createInsight, type Insight as InsightEvent } from "@/lib/adaptain/insight"
import { generateResolutionVoice, shouldGenerateResolution } from "@/lib/internal/observer-context"
import { detectCausalLinks } from "@/lib/adaptain/session-memory"
import { suggestPhaseAfterBreakthrough } from "@/lib/adaptain/breakthrough" // Keep for phase suggestion
import { stopFennekSpeech } from "@/lib/tts/elevenlabs" // Added import
import SystemDependencyTree from "@/components/dev/SystemDependencyTree" // Fix import path
import SystemDependencyMap from "@/components/dev/SystemDependencyMap"
import { toast } from "@/components/ui/use-toast" // Import toast
import { SessionInsightStatus } from "./session-insight-status" // Import SessionInsightStatus
import type { Profile } from "@/lib/hooks/use-profile"
import { classifyPauseReason, updateRmsHistory, updateAvgSpeechRms } from "@/lib/voice/pause-classifier"

async function runMicVadAudit(): Promise<void> {
  console.log("[MIC_AUDIT] ========== START ==========")

  let permissionState = "unknown"
  let trackMuted = false
  let trackEnabled = true
  let trackReadyState = ""
  let maxRms = 0
  let avgRms = 0
  let audioInputCount = 0

  // A) PERMISSIONS
  try {
    if (navigator.permissions && navigator.permissions.query) {
      const result = await navigator.permissions.query({ name: "microphone" as PermissionName })
      permissionState = result.state
      console.log("[MIC_AUDIT] permissions:", permissionState)
    } else {
      console.log("[MIC_AUDIT] permissions: navigator.permissions.query not available")
    }
  } catch (err) {
    console.log("[MIC_AUDIT] permissions: error -", (err as Error).message)
  }

  // B) DEVICES
  try {
    const devices = await navigator.mediaDevices.enumerateDevices()
    const audioInputs = devices.filter((d) => d.kind === "audioinput")
    audioInputCount = audioInputs.length
    console.log("[MIC_AUDIT] devices: found", audioInputCount, "audio input(s)")
    audioInputs.forEach((d, i) => {
      console.log(`[MIC_AUDIT] devices [${i}]:`, {
        label: d.label || "(empty)",
        deviceId: d.deviceId.slice(0, 8) + "...",
        groupId: d.groupId.slice(0, 8) + "...",
      })
    })

    const supported = navigator.mediaDevices.getSupportedConstraints()
    console.log("[MIC_AUDIT] devices supportedConstraints:", Object.keys(supported).join(", "))
  } catch (err) {
    console.log("[MIC_AUDIT] devices: error -", (err as Error).message)
  }

  // C) SELECTED DEVICE + STREAM
  let stream: MediaStream | null = null
  try {
    const constraints = { audio: true }
    console.log("[MIC_AUDIT] selectedDevice constraints:", JSON.stringify(constraints))

    stream = await navigator.mediaDevices.getUserMedia(constraints)
    console.log("[MIC_AUDIT] selectedDevice streamId:", stream.id)
    console.log("[MIC_AUDIT] selectedDevice audioTracks:", stream.getAudioTracks().length)

    const track = stream.getAudioTracks()[0]
    if (track) {
      trackMuted = track.muted
      trackEnabled = track.enabled
      trackReadyState = track.readyState

      console.log("[MIC_AUDIT] trackState:", {
        label: track.label,
        readyState: track.readyState,
        enabled: track.enabled,
        muted: track.muted,
      })
      console.log("[MIC_AUDIT] trackState settings:", track.getSettings())
      console.log("[MIC_AUDIT] trackState constraints:", track.getConstraints())
    }
  } catch (err) {
    console.log("[MIC_AUDIT] selectedDevice: error -", (err as Error).message)
  }

  // D) WEB AUDIO + RMS
  if (stream) {
    try {
      const audioContext = new AudioContext()
      if (audioContext.state === "suspended") {
        await audioContext.resume()
      }
      console.log("[MIC_AUDIT] webAudio state:", audioContext.state, "sampleRate:", audioContext.sampleRate)

      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 2048
      const source = audioContext.createMediaStreamSource(stream)
      source.connect(analyser)

      const dataArray = new Float32Array(analyser.fftSize)
      const rmsValues: number[] = []

      // Collect 10 samples over ~1500ms
      for (let i = 0; i < 10; i++) {
        await new Promise((r) => setTimeout(r, 150))
        analyser.getFloatTimeDomainData(dataArray)

        let sum = 0
        for (let j = 0; j < dataArray.length; j++) {
          // FIX: The 'data' variable was undeclared. Using 'dataArray' instead.
          sum += dataArray[j] * dataArray[j]
        }
        const rms = Math.sqrt(sum / dataArray.length)
        rmsValues.push(rms)
        console.log(`[MIC_AUDIT] rms ${i + 1}/10:`, rms.toFixed(6))
      }

      maxRms = Math.max(...rmsValues)
      avgRms = rmsValues.reduce((a, b) => a + b, 0) / rmsValues.length
      console.log("[MIC_AUDIT] rms summary:", {
        maxRms: maxRms.toFixed(6),
        avgRms: avgRms.toFixed(6),
        samples: rmsValues.length,
      })

      // Cleanup audit AudioContext
      source.disconnect()
      await audioContext.close()
    } catch (err) {
      console.log("[MIC_AUDIT] webAudio error:", (err as Error).message)
    }

    // Cleanup stream
    stream.getTracks().forEach((t) => t.stop())
  }

  // E) VERDICT
  let verdict = ""
  if (audioInputCount === 0) {
    verdict = "P5_NO_AUDIO_INPUT_DEVICES — enumerateDevices returned 0 audioinput"
  } else if (permissionState !== "granted" && permissionState !== "unknown") {
    verdict = `P2_PROMPT_OR_DENIED — permissions.state = ${permissionState}`
  } else if (trackReadyState !== "live" || !trackEnabled) {
    verdict = `P4_TRACK_DISABLED_OR_ENDED — readyState=${trackReadyState}, enabled=${trackEnabled}`
  } else if (trackMuted) {
    verdict = "P3_TRACK_MUTED_TRUE — track.muted=true (hardware mute or system block)"
  } else if (maxRms < 0.01) {
    verdict = `P1_GRANTED_SIGNAL_TOO_LOW — maxRms=${maxRms.toFixed(6)} (no audio signal reaching VAD)`
  } else {
    verdict = `P0_GRANTED_SIGNAL_OK — maxRms=${maxRms.toFixed(6)} (signal present)`
  }

  console.log("[MIC_AUDIT] verdict:", verdict)
  console.log("[MIC_AUDIT] ========== END ==========")
}

async function getSafeAudioStream(): Promise<MediaStream> {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices()
    const mics = devices.filter((d) => d.kind === "audioinput")

    console.log("[MIC] getSafeAudioStream: found", mics.length, "audio inputs")
    mics.forEach((d, i) => console.log(`[MIC]   [${i}]: ${d.label || "(no label)"}`))

    // Priority order: AirPods > external > default
    const preferredMic =
      mics.find((d) => d.label.toLowerCase().includes("airpods")) ||
      mics.find((d) => d.label.toLowerCase().includes("external")) ||
      mics.find((d) => d.label.toLowerCase().includes("usb")) ||
      mics.find((d) => d.label.toLowerCase().includes("bluetooth")) ||
      mics.find((d) => !d.label.toLowerCase().includes("built-in") && d.label.length > 0)

    if (preferredMic) {
      console.log("[MIC] getSafeAudioStream: selected preferred mic:", preferredMic.label)
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { deviceId: { exact: preferredMic.deviceId } },
      })

      // Verify the track is not muted
      const track = stream.getAudioTracks()[0]
      if (track && !track.muted) {
        console.log("[MIC] getSafeAudioStream: preferred mic OK, muted=false")
        return stream
      } else {
        console.warn("[MIC] getSafeAudioStream: preferred mic is muted, trying fallback")
        stream.getTracks().forEach((t) => t.stop())
      }
    }

    // Fallback: try each mic until we find one that's not muted
    for (const mic of mics) {
      try {
        console.log("[MIC] getSafeAudioStream: trying mic:", mic.label || mic.deviceId.slice(0, 8))
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { deviceId: { exact: mic.deviceId } },
        })
        const track = stream.getAudioTracks()[0]
        if (track && !track.muted) {
          console.log("[MIC] getSafeAudioStream: found working mic:", track.label, "muted=false")
          return stream
        } else {
          console.log("[MIC] getSafeAudioStream: mic muted, skipping:", mic.label)
          stream.getTracks().forEach((t) => t.stop())
        }
      } catch (err) {
        console.warn("[MIC] getSafeAudioStream: mic failed:", mic.label, (err as Error).message)
      }
    }

    // Final fallback: default audio
    console.warn("[MIC] getSafeAudioStream: all mics muted or failed, using default")
    return await navigator.mediaDevices.getUserMedia({ audio: true })
  } catch (err) {
    console.warn("[MIC] getSafeAudioStream: fallback to default due to error:", (err as Error).message)
    return await navigator.mediaDevices.getUserMedia({ audio: true })
  }
}

if (typeof window !== "undefined") {
  ;(window as unknown as { __ADAPTAIN_RUN_MIC_AUDIT__?: typeof runMicVadAudit }).__ADAPTAIN_RUN_MIC_AUDIT__ =
    runMicVadAudit
  console.log("[MIC_AUDIT] installed: window.__ADAPTAIN_RUN_MIC_AUDIT__()")
}

// Fix: Import BreakthroughNextStep type (moved up)
// import type { BreakthroughNextStep } from "@/lib/adaptain/types"

export interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp?: Date
  source?: "text" | "voice" | "system_error"
}

export interface Insight {
  id: string
  text: string
  timestamp: Date
}

export type VoiceState = "idle" | "listening" | "thinking" | "speaking"
export type MicState = "idle" | "listening" | "speaking" | "processing"
export type Language = "pl" | "en"

export type VoiceMode = "off" | "on_demand" | "auto"

interface TherapyScreenProps {
  profile?: Profile | null
  userEmail?: string | null
  onSignOut?: () => void
}

export function TherapyScreen({ profile, userEmail, onSignOut }: TherapyScreenProps) {
  const [messages, setMessages] = useState<Message[]>([])
  const [insights, setInsights] = useState<Insight[]>([])
  const [progress, setProgress] = useState(0)
  const [state, setState] = useState<"calm" | "focused" | "reflective">("calm")
  const [readiness, setReadiness] = useState(85)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [voiceMode, setVoiceMode] = useState<VoiceMode>("auto")
  const [pendingAudioUrl, setPendingAudioUrl] = useState<string | null>(null)
  const [voiceState, setVoiceState] = useState<VoiceState>("idle")
  const [isRecording, setIsRecording] = useState(false)
  const [micState, setMicState] = useState<MicState>("idle")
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
  const [sessionStarted, setSessionStarted] = useState(false)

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
  const [sessionHasResolution, setSessionHasResolution] = useState(false)
  const [lastResolutionText, setLastResolutionText] = useState<string | null>(null)

  const [currentTtsUrl, setCurrentTtsUrl] = useState<string | null>(null) // v513

  // ADDED: Turn count ref for VAD logic deferral
  const turnCountRef = useRef<number>(0)

  useEffect(() => {
    const savedView = sessionStorage.getItem("adaptain_last_therapy_view")
    console.log("[v0] v514: Checking saved therapy view:", savedView)
    if (savedView === "active") {
      console.log("[v0] v514: Restoring active session view")
      setSessionStarted(true)
    }
  }, [])

  // Removed InsightToast state declarations
  const lastToastTimeRef = useRef<number>(0)
  const TOAST_COOLDOWN_MS = 150000 // 2.5 minutes cooldown

  const sessionIdRef = useRef<string>(crypto.randomUUID())
  const supabaseSessionIdRef = useRef<string | null>(null)

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const isMountedRef = useRef(true)

  const audioContextRef = useRef<AudioContext | null>(null)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const vadFrameIdRef = useRef<number | null>(null)
  const hasSpeechStartedRef = useRef(false)
  const lastVoiceAtRef = useRef<number>(0)
  const recordingStartedAtRef = useRef<number>(0)
  const streamRef = useRef<MediaStream | null>(null)

  const rmsHistoryRef = useRef<number[]>([])
  const avgSpeechRmsRef = useRef<number>(0)
  const speechSampleCountRef = useRef<number>(0)

  const SPEECH_THRESHOLD = 0.02
  const SILENCE_SEND_MS = 1500 // 1.5s silence = end of utterance, send message
  const PAUSE_THRESHOLD_MS = 800 // < 0.8s = thinking pause, don't send
  const MIN_SPEECH_MS = 400
  const NO_SPEECH_TIMEOUT_MS = 30000 // Increased to 30s - in ARMING mode, we wait longer
  const MAX_RECORDING_MS = 45000

  const playAudioRef = useRef<((url: string) => Promise<void>) | null>(null)
  const handleEndSessionRef = useRef<(() => void) | null>(null)
  const startRecordingRef = useRef<(() => Promise<void>) | null>(null)
  const audioResolveRef = useRef<(() => void) | null>(null)
  const ttsAbortRef = useRef<AbortController | null>(null)

  const router = useRouter()

  useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
    }
  }, [])

  useEffect(() => {
    console.log("[v0] AUDYT START — v504")

    if (typeof window === "undefined") {
      console.log("[v0] Błąd: brak dostępu do window (server-side)")
    } else {
      console.log("[v0] window.location.pathname =", window.location.pathname)
      console.log("[v0] window.localStorage.keys =", Object.keys(window.localStorage))
      console.log("[v0] sessionStorage keys =", Object.keys(sessionStorage))
    }

    if (typeof document !== "undefined") {
      const therapyRoot = document.querySelector("#therapy-root")
      if (!therapyRoot) {
        console.warn("[v0] Brak elementu #therapy-root")
      } else {
        console.log("[v0] therapy-root status: istnieje")
        console.log("[v0] innerHTML:", therapyRoot.innerHTML.slice(0, 200))
      }
    }

    console.log("[v0] AUDYT END — v504")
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
      // v513: Set the current TTS URL for diagnostics
      setCurrentTtsUrl(url)
      return new Promise<void>((resolve) => {
        let resolved = false
        const safeResolve = () => {
          if (!resolved) {
            resolved = true
            audioResolveRef.current = null
            resolve()
          }
        }
        audioResolveRef.current = safeResolve

        if (!audioRef.current) {
          audioRef.current = new Audio()
        }
        const audio = audioRef.current

        audio.onended = () => {
          if (!isMountedRef.current) {
            safeResolve()
            return
          }
          setIsPlaying(false)
          setVoiceState("idle")
          setIsPlayingReflection(false) // Reset reflection playing state
          safeResolve()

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
            safeResolve()
            return
          }
          setIsPlaying(false)
          setVoiceState("idle")
          setIsPlayingReflection(false) // Reset reflection playing state
          safeResolve()
        }

        audio.onpause = () => {
          // Only resolve if not already resolved (skip triggered externally)
          safeResolve()
        }

        audio.src = url
        setIsPlaying(true)
        setIsPlayingReflection(true) // Set reflection playing state
        audio.play().catch((err) => {
          if (!isMountedRef.current) {
            safeResolve()
            return
          }
          console.log("[v0] Audio play error:", err)
          setIsPlaying(false)
          setVoiceState("idle")
          setIsPlayingReflection(false) // Reset reflection playing state
          safeResolve()
        })
      })
    },
    [autoListenAfterSpeaking],
  )

  // Store playAudio in ref
  useEffect(() => {
    playAudioRef.current = playAudio
  }, [playAudio])

  useEffect(() => {
    if (!currentTtsUrl) return
    const audio = audioRef.current
    if (!audio) return

    console.log("[v0] TTS update detected, reloading audio:", currentTtsUrl)

    audio.pause()
    audio.src = currentTtsUrl
    audio.load()

    const playPromise = audio.play()
    if (playPromise !== undefined) {
      playPromise
        .then(() => console.log("[v0] TTS playback started"))
        .catch((err) => console.warn("[v0] TTS playback error", err))
    }
  }, [currentTtsUrl])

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

      if (profile?.id && supabaseSessionIdRef.current) {
        finalizeSessionRun(supabaseSessionIdRef.current, profile.id, {
          endSignals: lastGptSignals || undefined,
          keyInsight: completedSession.keyInsight,
          durationSeconds,
          stage: "completed",
        }).catch((err) => console.error("[v0] Supabase finalizeSessionRun error:", err))

        // Save insights to Supabase
        if (detectedInsights.length > 0) {
          for (const insight of detectedInsights) {
            appendSessionInsight(supabaseSessionIdRef.current, profile.id, {
              insightType: insight.insightLevel,
              insightCategory: insight.category,
              depth: insight.depth,
              quote: insight.quote,
              coreInsight: insight.coreInsight,
            }).catch((err) => console.error("[v0] Supabase appendSessionInsight error:", err))
          }
        }
      }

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
  }, [persistentSession, lastGptSignals, activeLanguage, messages, detectedInsights, profile])

  const initializeSession = useCallback((): string => {
    if (sessionInitialized) return ""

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

    if (profile?.id) {
      createSessionRun(profile.id, {
        startSignals: initialSignals,
        stage: "opening",
      })
        .then((supabaseId) => {
          if (supabaseId) {
            supabaseSessionIdRef.current = supabaseId
            // Save initial assistant message to Supabase
            appendSessionMessage(supabaseId, profile.id, "assistant", initMessage.content, {
              lang: activeLanguage,
              source: "text",
            }).catch((err) => console.error("[v0] Supabase appendSessionMessage error:", err))
          }
        })
        .catch((err) => console.error("[v0] Supabase createSessionRun error:", err))
    }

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

    return initMessageContent
  }, [sessionInitialized, activeLanguage, profile])

  // useEffect(() => {
  //   if (!sessionInitialized) {
  //     initializeSession()
  //   }
  // }, [sessionInitialized, initializeSession])

  const handleStartSession = useCallback(async () => {
    setSessionStarted(true)
    sessionStorage.setItem("adaptain_last_therapy_view", "active")
    console.log("[v0] v514: Session started, saved view to sessionStorage")

    const firstMessageContent = initializeSession()

    if (!firstMessageContent) {
      setVoiceState("idle")
      return
    }

    if (voiceMode !== "auto") {
      console.log("[TTS_UI] auto disabled in handleStartSession", { voiceMode })
      setVoiceState("idle")
      return
    }

    try {
      const ttsResponse = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: firstMessageContent,
          language: activeLanguage,
          voiceEnabled: true, // Always true when we reach here (voiceMode=auto)
        }),
      })

      const contentType = ttsResponse.headers.get("content-type") || ""

      if (contentType.includes("application/json")) {
        // Response is JSON - either skipped or error
        const data = await ttsResponse.json()
        if (data?.skipped === true) {
          console.log("[TTS_UI] skipped", { reason: "voice_disabled", callSite: "handleStartSession" })
          setVoiceState("idle")
          return
        }
        if (data?.ok === false) {
          console.warn("[TTS_UI] invalid_response", data)
          setVoiceState("idle")
          return
        }
      }

      // Response is audio binary
      if (ttsResponse.ok && ttsResponse.status !== 204) {
        const audioBlob = await ttsResponse.blob()
        const audioUrl = URL.createObjectURL(audioBlob)
        console.log("[TTS_UI] audio_ready", { urlLen: audioUrl.length, callSite: "handleStartSession" })

        if (playAudioRef.current) {
          await playAudioRef.current(audioUrl)
        }
      } else {
        setVoiceState("idle")
      }
    } catch (err) {
      console.log("[v0] TTS error for first message:", err)
      setVoiceState("idle")
    }
  }, [initializeSession, activeLanguage, voiceMode])

  const enableAudio = useCallback(async () => {
    // This function might need to be rethought based on voiceMode
    // For now, it just enables auto-listen if voiceMode is 'auto'
    if (voiceMode === "auto") {
      // setAudioEnabled(true) // This state is removed
      if (pendingAudioUrl && audioRef.current) {
        audioRef.current.src = pendingAudioUrl
        await audioRef.current.play().catch((err) => {
          console.log("[v0] Audio play failed after enable:", err)
        })
        setPendingAudioUrl(null)
        setIsPlaying(true)
      }
    }
  }, [pendingAudioUrl, voiceMode])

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

  const resetRecordingState = useCallback(() => {
    hasSpeechStartedRef.current = false
    lastVoiceAtRef.current = 0
    recordingStartedAtRef.current = Date.now()
    chunksRef.current = []
    rmsHistoryRef.current = []
    avgSpeechRmsRef.current = 0
    speechSampleCountRef.current = 0
    console.log("[MIC] armed — waiting for speech")
  }, [])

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

      if (profile?.id && supabaseSessionIdRef.current) {
        appendSessionMessage(supabaseSessionIdRef.current, profile.id, "user", text, {
          lang,
          source,
        }).catch((err) => console.error("[v0] Supabase appendSessionMessage error:", err))
      }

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
        // v817: Pass full orchestrator state for advanced server-side logic
        const orchestratorStatePayload = orchestratorState ? {
          usedTags: orchestratorState.usedTags?.slice(-5) || [],
          usedQuestionIds: orchestratorState.usedQuestionIds?.slice(-5) || [],
          currentStage: orchestratorState.currentStage || null,
          questionsAsked: orchestratorState.questionsAsked || 0,
        } : null

        const chatRes = await fetchWithRetry("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            language: lang,
            sessionId: sessionIdRef.current,
            orchestratorInstruction,
            orchestratorState: orchestratorStatePayload, // v817
            displayName: profile?.display_name || null,
            grammaticalGender: profile?.grammatical_gender || null,
          }),
        })

        if (!isMountedRef.current) return

        if (!chatRes.ok) {
          const errorData = await chatRes.json().catch(() => ({}))

          if (errorData.assistant_text) {
            console.log(
              "[v0] Received assistant_text from error response (status:",
              chatRes.status,
              "):",
              errorData.assistant_text,
            )

            // Create error message marked as system_error
            const errorMessage: Message = {
              id: crypto.randomUUID(),
              role: "assistant",
              content: errorData.assistant_text,
              timestamp: new Date(),
              source: "system_error", // Mark as system error - excluded from analysis/history
            }
            setMessages((prev) => [...prev, errorMessage])

            // Reset ALL busy flags
            setIsLoading(false)
            setVoiceState("idle")
            setMicState("idle")
            setIsPlaying(false)
            setIsPlayingReflection(false)
            setState("calm")

            // Stop any playing audio
            if (audioRef.current) {
              audioRef.current.pause()
              audioRef.current.currentTime = 0
            }
            stopFennekSpeech()

            // Abort any pending TTS request
            if (ttsAbortRef.current) {
              ttsAbortRef.current.abort()
              ttsAbortRef.current = null
            }

            // Force-resolve any pending audio promise
            if (audioResolveRef.current) {
              audioResolveRef.current()
              audioResolveRef.current = null
            }

            // DO NOT save to Supabase - system_error messages are transient
            // DO NOT play TTS for error messages

            return
          }

          // No assistant_text in error response - throw to trigger catch block
          throw new Error(errorData.error || "Chat API failed")
        }

        const data = await chatRes.json()
        const aiText = data.reply ?? data.assistant_text ?? ""

        if (!aiText) {
          console.warn("[v0] No AI text in response. Received keys:", Object.keys(data))
        }

        const {
          engineState: newEngineState,
          decision,
          sessionState: newSessionState,
          signals: gptSignals,
          intent,
          stop_condition,
          nextQuestion,
          stageSuggestion,
        } = data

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

          if (profile?.id && supabaseSessionIdRef.current) {
            appendSessionMessage(supabaseSessionIdRef.current, profile.id, "assistant", aiText, {
              lang,
              source: "text",
            }).catch((err) => console.error("[v0] Supabase appendSessionMessage error:", err))
          }

          // Play final TTS if enabled
          const audioEnabledForTTS = voiceMode === "auto" || voiceMode === "on_demand"
          if (audioEnabledForTTS && aiText) {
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
            coreInsight: insightEvent.coreInsight,
          })

          setDetectedInsights((prev) => {
            console.log("[v0] setDetectedInsights called, prev length:", prev.length, "adding:", insightEvent.id)
            return [...prev, insightEvent]
          })
          setLastInsightId(insightEvent.id)

          if (shouldGenerateResolution(insightEvent, sessionHasResolution)) {
            // Get causal links from all detected insights
            const allInsights = [...detectedInsights, insightEvent]
            const causalLinks = detectCausalLinks(allInsights)

            const resolutionResult = generateResolutionVoice(insightEvent, causalLinks, sessionHasResolution)

            if (resolutionResult) {
              console.log("[v0] resolution voice generated:", {
                insightId: insightEvent.id,
                depth: insightEvent.depth,
                resolutionType: resolutionResult.type,
                textPreview: resolutionResult.text.slice(0, 80) + "...",
              })

              setLastResolutionText(resolutionResult.text)
              setSessionHasResolution(true)

              // Add resolution as a special message
              const resolutionMessage: Message = {
                id: `resolution-${insightEvent.id}`,
                role: "assistant",
                content: resolutionResult.text,
              }
              setMessages((prev) => [...prev, resolutionMessage])
            }
          }
          // </CHANGE>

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

        // After adding assistant message to state, also save to Supabase
        const assistantMessage: Message = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: aiText,
          timestamp: new Date(),
        }
        setMessages((prev) => [...prev, assistantMessage])

        if (profile?.id && supabaseSessionIdRef.current) {
          appendSessionMessage(supabaseSessionIdRef.current, profile.id, "assistant", aiText, {
            lang,
            source: "text",
          }).catch((err) => console.error("[v0] Supabase appendSessionMessage error:", err))
        }

        if (orchestratorState) {
          const progressPercent = Math.min(
            100,
            Math.round((orchestratorState.questionsAsked / orchestratorState.maxQuestions) * 100),
          )
          setProgress(progressPercent)
        }

        setIsLoading(false)
        setVoiceState("speaking")

        // Handle TTS playback based on voiceMode
        const audioEnabledForTTS = voiceMode === "auto" || voiceMode === "on_demand"
        if (!audioEnabledForTTS) {
          console.log("[TTS_UI] skipped", { reason: "voice_mode_off", callSite: "sendMessage" })
          setVoiceState("idle")
          if (autoListenAfterSpeaking && startRecordingRef.current) {
            setTimeout(() => {
              if (isMountedRef.current && startRecordingRef.current) {
                startRecordingRef.current()
              }
            }, 500)
          }
          return // Exit early if TTS is disabled
        }

        if (voiceMode !== "auto") {
          console.log("[TTS_UI] auto disabled in sendMessage", { voiceMode })
          setVoiceState("idle")
          // Continue with the rest of sendMessage logic, just skip TTS
        } else {
          console.log("[v0] sending /api/tts")
          try {
            ttsAbortRef.current = new AbortController()
            const ttsRes = await fetch("/api/tts", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ text: aiText, language: lang, voiceEnabled: true }), // Always true when auto
              signal: ttsAbortRef.current.signal,
            })
            ttsAbortRef.current = null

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

            const contentType = ttsRes.headers.get("content-type") || ""

            if (contentType.includes("application/json")) {
              const data = await ttsRes.json()
              if (data?.skipped === true) {
                console.log("[TTS_UI] skipped", { reason: "backend_guard", callSite: "sendMessage" })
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
            }

            if (!ttsRes.ok) {
              throw new Error("TTS API failed")
            }

            const audioBlob = await ttsRes.blob()
            const audioUrl = URL.createObjectURL(audioBlob)

            console.log("[TTS_UI] audio_ready", { urlLen: audioUrl.length, callSite: "sendMessage" })
            if (playAudioRef.current) {
              await playAudioRef.current(audioUrl)
            }
            console.log("[v0] New TTS URL received:", audioUrl)
          } catch (err: unknown) {
            if (err instanceof Error && err.name === "AbortError") {
              console.log("[v0] TTS fetch aborted by user skip")
            } else {
              console.log("[v0] TTS error:", err)
            }
            setVoiceState("idle")
            // Continue to call startRecordingRef if autoListenAfterSpeaking is true
            if (autoListenAfterSpeaking && startRecordingRef.current) {
              setTimeout(() => {
                if (isMountedRef.current && startRecordingRef.current) {
                  startRecordingRef.current()
                }
              }, 500)
            }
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
      orchestratorState,
      lastGptSignals,
      lastOrchestratorOutput,
      voiceMode, // Added voiceMode dependency
      playAudio,
      sessionPhase,
      sessionMeta,
      profile,
      sessionState,
      sessionIdRef,
      setOrchestratorState,
      setLastOrchestratorOutput,
      setLastGptSignals,
      setMessages,
      setPersistentSession,
      setSessionState,
      setEngineState,
      setEngineDecision,
      setIsLoading,
      setState,
      setVoiceState,
      fetchWithRetry,
      activeLanguage,
      isMountedRef,
      handleEndSessionRef,
      sessionInitialized,
      progress,
      startRecordingRef,
      stopFennekSpeech,
      audioResolveRef,
      ttsAbortRef,
      sessionHasResolution, // Added sessionHasResolution
      detectedInsights, // Added detectedInsights
      lastResolutionText, // Added lastResolutionText
      setLastResolutionText, // Added setLastResolutionText
      setSessionHasResolution, // Added setSessionHasResolution
    ],
  )

  const stopRecording = useCallback(() => {
    if (vadFrameIdRef.current) {
      cancelAnimationFrame(vadFrameIdRef.current)
      vadFrameIdRef.current = null
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
    }
    // Cleanup audio context on stop
    if (audioContextRef.current) {
      audioContextRef.current.close()
      audioContextRef.current = null
    }
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  const startRecording = useCallback(async () => {
    if (isRecording) return

    const isDevOrPreview =
      process.env.NODE_ENV !== "production" ||
      (typeof window !== "undefined" && window.location.hostname.includes("vusercontent"))
    if (isDevOrPreview) {
      console.log("[MIC] Running auto mic audit before recording...")
      await runMicVadAudit()
    }

    try {
      console.log("[v0] requesting microphone access with VAD")
      const stream = await getSafeAudioStream()

      const audioTrack = stream.getAudioTracks()[0]
      console.log("[v0] Audio track diagnostics:", {
        label: audioTrack?.label,
        enabled: audioTrack?.enabled,
        muted: audioTrack?.muted,
        readyState: audioTrack?.readyState,
        constraints: audioTrack?.getConstraints(),
      })

      try {
        const devices = await navigator.mediaDevices.enumerateDevices()
        const audioInputs = devices.filter((d) => d.kind === "audioinput")
        console.log("[v0] Detected audio input devices:", audioInputs.length)
        audioInputs.forEach((d, i) => console.log(`[v0]   mic[${i}]: ${d.label || "(no label)"}`))
      } catch (enumErr) {
        console.warn("[v0] enumerateDevices failed:", enumErr)
      }

      if (!isMountedRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      streamRef.current = stream

      // Setup AudioContext for VAD
      const audioContext = new AudioContext()
      audioContextRef.current = audioContext

      if (audioContext.state === "suspended") {
        await audioContext.resume()
        console.warn("[v0] AudioContext was suspended — resumed")
      }

      console.log("[v0] AudioContext state after resume:", audioContext.state)

      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 256
      analyserRef.current = analyser

      const source = audioContext.createMediaStreamSource(stream)
      source.connect(analyser)

      const mimeType = MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
          ? "audio/mp4"
          : "audio/wav"

      const mediaRecorder = new MediaRecorder(stream, { mimeType })
      mediaRecorderRef.current = mediaRecorder
      // chunksRef.current = [] // This is now reset in resetRecordingState

      // Reset VAD state and pause classifier state
      resetRecordingState() // Use the new reset function

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data)
        }
      }

      mediaRecorder.onstop = async () => {
        console.log("[v0] recording stopped, processing...")

        // Cleanup VAD
        if (vadFrameIdRef.current) {
          cancelAnimationFrame(vadFrameIdRef.current)
          vadFrameIdRef.current = null
        }
        if (audioContextRef.current) {
          audioContextRef.current.close()
          audioContextRef.current = null
        }

        stream.getTracks().forEach((track) => track.stop())
        streamRef.current = null

        if (!isMountedRef.current) return

        // Check for auto-stop reason and classify pause
        const pauseReason = classifyPauseReason({
          hasSpeechStarted: hasSpeechStartedRef.current,
          lastVoiceAt: lastVoiceAtRef.current,
          recordingStartedAt: recordingStartedAtRef.current,
          silenceMs: SILENCE_SEND_MS, // Use SILENCE_SEND_MS for final silence check
          minSpeechMs: MIN_SPEECH_MS,
          noSpeechTimeoutMs: NO_SPEECH_TIMEOUT_MS,
          maxRecordingMs: MAX_RECORDING_MS,
          avgSpeechRms: avgSpeechRmsRef.current, // Pass average RMS
          rmsHistory: rmsHistoryRef.current, // Pass RMS history
          lastRms: null, // Last RMS is not directly available here, but it's calculated in vadLoop
        })

        // Check if we had speech
        if (!hasSpeechStartedRef.current) {
          console.log("[MIC] no speech detected, ignoring")
          setMicState("idle")
          setVoiceState("idle")
          return
        }

        setMicState("processing")
        await new Promise((resolve) => setTimeout(resolve, 400))

        if (!isMountedRef.current) return

        const ext = mimeType.split("/")[1]
        const blob = new Blob(chunksRef.current, { type: mimeType })
        console.log("[v0] final blob size:", blob.size)

        if (blob.size < 1000) {
          console.log("[v0] blob too small, ignoring")
          if (isMountedRef.current) {
            setMicState("idle")
            setVoiceState("idle")
          }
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
            toast({
              title: activeLanguage === "pl" ? "Nie usłyszałem" : "Didn't hear",
              description: activeLanguage === "pl" ? "Spróbuj ponownie" : "Please try again",
            })
            if (isMountedRef.current) {
              setMicState("idle")
              setVoiceState("idle")
            }
            return
          }

          const normalizedLang: Language = detectedLanguage === "en" ? "en" : "pl"
          setActiveLanguage(normalizedLang)
          console.log("[v0] activeLanguage set to:", normalizedLang)

          await processMessageInternal(text.trim(), normalizedLang, "stt")

          // ADDED: Increment turn count after successful voice message
          turnCountRef.current++

          setMicState("idle")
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
          setMicState("idle")
          setVoiceState("idle")
        }
      }

      // Start recording
      mediaRecorder.start(250)
      console.log("[v0] recording started with VAD")
      setIsRecording(true)
      setMicState("listening")
      setVoiceState("listening")

      const dataArray = new Uint8Array(analyser.frequencyBinCount)

      // Inside startRecording function, replace the vadLoop with the new two-mode logic:
      const vadLoop = () => {
        if (!isMountedRef.current) return
        if (!analyserRef.current) return
        if (mediaRecorderRef.current?.state !== "recording") {
          return
        }

        analyserRef.current.getByteTimeDomainData(dataArray)

        // Calculate RMS
        let sum = 0
        for (let i = 0; i < dataArray.length; i++) {
          const normalized = (dataArray[i] - 128) / 128
          sum += normalized * normalized
        }
        const rms = Math.sqrt(sum / dataArray.length)

        rmsHistoryRef.current = updateRmsHistory(rmsHistoryRef.current, rms, 50)

        const now = Date.now()
        const elapsed = now - recordingStartedAtRef.current

        // ============================================
        // MODE 1: ARMING_WAIT_FOR_SPEECH
        // ============================================
        if (!hasSpeechStartedRef.current) {
          // Check for speech detection
          if (rms > SPEECH_THRESHOLD) {
            console.log("[MIC] speech detected — switching to IN_SPEECH mode")
            hasSpeechStartedRef.current = true
            lastVoiceAtRef.current = now
            setMicState("speaking")

            const updated = updateAvgSpeechRms(
              avgSpeechRmsRef.current,
              speechSampleCountRef.current,
              rms,
              SPEECH_THRESHOLD,
            )
            avgSpeechRmsRef.current = updated.avg
            speechSampleCountRef.current = updated.count
          }

          // In ARMING mode, only timeout after very long wait (30s) - silence is IGNORED
          if (elapsed > NO_SPEECH_TIMEOUT_MS) {
            console.log("[MIC] no speech detected after 30s, stopping")
            stopRecording()
            return
          }

          // Continue waiting for speech
          vadFrameIdRef.current = requestAnimationFrame(vadLoop)
          return
        }

        // ============================================
        // MODE 2: IN_SPEECH (speech has been detected)
        // ============================================

        // Update speech tracking
        if (rms > SPEECH_THRESHOLD) {
          lastVoiceAtRef.current = now

          const updated = updateAvgSpeechRms(
            avgSpeechRmsRef.current,
            speechSampleCountRef.current,
            rms,
            SPEECH_THRESHOLD,
          )
          avgSpeechRmsRef.current = updated.avg
          speechSampleCountRef.current = updated.count
        }

        // Calculate silence duration
        const silenceDuration = now - lastVoiceAtRef.current

        // Log pause status periodically (every ~500ms of silence)
        if (silenceDuration > PAUSE_THRESHOLD_MS && silenceDuration % 500 < 20) {
          console.log("[MIC] pause —", Math.round(silenceDuration), "ms")
        }

        // Check if silence exceeds send threshold (1.5s)
        if (silenceDuration > SILENCE_SEND_MS) {
          console.log("[MIC] send triggered — silence duration:", Math.round(silenceDuration), "ms")
          stopRecording()
          return
        }

        // Max recording time
        if (elapsed > MAX_RECORDING_MS) {
          console.log("[MIC] max recording time reached, stopping")
          stopRecording()
          return
        }

        vadFrameIdRef.current = requestAnimationFrame(vadLoop)
      }

      vadFrameIdRef.current = requestAnimationFrame(vadLoop)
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
      setMicState("idle")
    }
  }, [isRecording, processMessageInternal, activeLanguage, stopRecording, resetRecordingState]) // Added resetRecordingState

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
      setShowArchitectureReport,
      setShowCodeInspector,
      setShowDependencyTree,
      setShowDependencyMap,
    ],
  )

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
    supabaseSessionIdRef.current = null // Reset Supabase session ID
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
    setSessionStarted(false) // Reset session started state
    sessionStorage.setItem("adaptain_last_therapy_view", "welcome")
    console.log("[v0] v514: Session reset, cleared view in sessionStorage")

    // Reset voice mode to default
    setVoiceMode("auto") // Reset to default voice mode
    localStorage.setItem("adaptain_voice_mode", "auto") // Also update localStorage

    setMicState("idle") // Reset mic state
    // Reset recording-related states
    setIsRecording(false)
    chunksRef.current = [] // Clear chunks
    rmsHistoryRef.current = [] // Clear RMS history
    avgSpeechRmsRef.current = 0
    speechSampleCountRef.current = 0

    // Reset session specific states related to resolution
    setSessionHasResolution(false)
    setLastResolutionText(null)
  }, [])

  const handleSkipVoice = useCallback(() => {
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort()
      ttsAbortRef.current = null
    }

    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.currentTime = 0
    }

    if (audioResolveRef.current) {
      audioResolveRef.current()
      audioResolveRef.current = null
    }

    setIsPlaying(false)
    setIsPlayingReflection(false)
    setVoiceState("idle")
    setMicState("idle")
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

  const handleVoiceModeChange = useCallback((newMode: VoiceMode) => {
    setVoiceMode(newMode)
    if (typeof window !== "undefined") {
      localStorage.setItem("adaptain_voice_mode", newMode)
    }
    console.log("[VOICE_MODE] changed", { newMode })
    if (newMode === "off" && audioRef.current) {
      audioRef.current.pause()
      setIsPlaying(false)
      setIsPlayingReflection(false)
    }
  }, [])

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("adaptain_voice_mode")
      if (stored === "off" || stored === "on_demand" || stored === "auto") {
        setVoiceMode(stored)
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
    // A) Stop any audio and recording
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.src = ""
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop()
    }
    chunksRef.current = []

    // B) Save current session before reset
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
    }

    // C) Generate new sessionId
    sessionIdRef.current = crypto.randomUUID()
    supabaseSessionIdRef.current = null // Reset Supabase session ID
    // Clear TTS abort controller and audio resolve function on reset
    ttsAbortRef.current = null
    audioResolveRef.current = null

    // CHANGE: Reset turn count on full session reset
    turnCountRef.current = 0

    // D) Clear all state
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
    setDetectedInsights(() => [])
    setLastInsightId(() => null)
    setSessionInitialized(() => false)
    setSessionPhase(() => "opening")
    setSessionMeta(() => ({ goal: "self_reflection", stage: "recognition" }))
    setSessionStarted(false)
    sessionStorage.setItem("adaptain_last_therapy_view", "welcome")
    console.log("[v0] v514: Full session reset, cleared view in sessionStorage")

    // Reset voice mode to default
    setVoiceMode("auto") // Reset to default voice mode
    localStorage.setItem("adaptain_voice_mode", "auto") // Also update localStorage

    setMicState("idle") // Reset mic state
    // Reset recording-related states
    chunksRef.current = []
    rmsHistoryRef.current = []
    avgSpeechRmsRef.current = 0
    speechSampleCountRef.current = 0

    // Reset session specific states related to resolution
    setSessionHasResolution(false)
    setLastResolutionText(null)
  }, [])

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
      // Save report to Supabase
      if (profile?.id && supabaseSessionIdRef.current) {
        finalizeSessionRun(supabaseSessionIdRef.current, profile.id, {
          extractedReport: report,
        }).catch((err) => console.error("[v0] Supabase updateSessionRun with report error:", err))
      }
    },
    [persistentSession?.sessionId, profile, supabaseSessionIdRef],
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

  const playMessageTts = useCallback(
    async (text: string) => {
      if (voiceMode === "off") {
        console.log("[TTS_UI] blocked", { reason: "voice_mode_off" })
        return
      }
      console.log("[TTS_UI] on_demand play requested", { textLength: text.length })
      try {
        const ttsRes = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, language: activeLanguage, voiceEnabled: true }), // Always send voiceEnabled: true for on-demand
        })
        const contentType = ttsRes.headers.get("content-type") || ""
        if (contentType.includes("application/json")) {
          const data = await ttsRes.json()
          if (data?.skipped === true) {
            console.log("[TTS_UI] on_demand skipped by backend")
            return
          }
        }
        if (!ttsRes.ok) {
          throw new Error("TTS API failed")
        }
        const audioBlob = await ttsRes.blob()
        const audioUrl = URL.createObjectURL(audioBlob)
        if (playAudioRef.current) {
          await playAudioRef.current(audioUrl)
        }
      } catch (err) {
        console.warn("[TTS_UI] on_demand error:", err)
      }
    },
    [voiceMode, activeLanguage],
  )

  const orbState: OrbState =
    voiceState === "thinking" || voiceState === "speaking"
      ? "responding"
      : voiceState === "listening" || isRecording
        ? "listening"
        : "idle"

  // sendMessage was defined in processMessageInternal, here we just use it
  const sendMessage = useCallback(
    (text: string) => {
      // Ensure this function calls the correct handler, which is processMessageInternal
      // For simplicity, assuming activeLanguage is correctly set
      processMessageInternal(text, activeLanguage, "text")
    },
    [processMessageInternal, activeLanguage],
  )

  return (
    <div
      id="therapy-root"
      className="relative flex h-screen flex-col overflow-hidden bg-gradient-to-b from-neutral-950 via-neutral-900 to-neutral-950"
    >
      {!sessionStarted && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-gradient-to-b from-neutral-950 via-neutral-900 to-neutral-950">
          <div className="flex flex-col items-center gap-8 px-6 text-center">
            {/* Orb preview */}
            <div className="relative">
              <OrbitaAdaptain state="idle" size="md" />
            </div>

            {/* Welcome text */}
            <div className="space-y-3 max-w-md">
              <h1 className="text-2xl font-medium text-white/90">{activeLanguage === "pl" ? "Witaj" : "Welcome"}</h1>
              <p className="text-base text-white/60 leading-relaxed">
                {activeLanguage === "pl"
                  ? "Jestem tu, żeby Ci towarzyszyć. Kiedy będziesz gotowy, rozpocznij sesję."
                  : "I'm here to accompany you. When you're ready, start the session."}
              </p>
            </div>

            {/* Start button */}
            <Button
              onClick={handleStartSession}
              size="lg"
              className="
                relative group
                min-w-[200px] h-14
                rounded-2xl
                bg-gradient-to-br from-violet-600/90 to-purple-700/90
                hover:from-violet-500/95 hover:to-purple-600/95
                border border-white/10
                shadow-[0_4px_20px_rgba(139,92,246,0.3),inset_0_1px_0_rgba(255,255,255,0.1)]
                hover:shadow-[0_6px_30px_rgba(139,92,246,0.4),inset_0_1px_0_rgba(255,255,255,0.15)]
                text-white font-medium text-lg
                transition-all duration-300 ease-out
                hover:scale-[1.02]
                active:scale-[0.98]
              "
            >
              <Play className="w-5 h-5 mr-2 fill-current" />
              {activeLanguage === "pl" ? "Rozpocznij sesję" : "Start Session"}
            </Button>

            {/* Language toggle hint */}
            <p className="text-xs text-white/30">
              {activeLanguage === "pl" ? "Język można zmienić w ustawieniach" : "Language can be changed in settings"}
            </p>
          </div>
        </div>
      )}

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
        profile={profile}
        userEmail={userEmail}
        onSignOut={onSignOut}
      />

      <div className="flex flex-1 h-0 min-h-0 flex-col md:flex-row">
        {/* LEFT / TOP PANEL - visible on both mobile and desktop */}
        <div className="w-full md:w-80 lg:w-96 shrink-0 flex flex-col items-center justify-start pt-4 pb-2 px-4 md:py-8 gap-3">
          <SessionInsightStatus
            insights={detectedInsights}
            language={activeLanguage}
            onPlayingStateChange={setIsPlayingReflection}
          />
          {/* Orb preview */}
          <div className="w-[180px] h-[180px] md:w-[280px] md:h-[280px] lg:w-[320px] lg:h-[320px] flex items-center justify-center">
            <OrbitaAdaptain
              state={orbState}
              size="md"
              onClick={handleOrbClick}
              isPlayingReflection={isPlayingReflection}
            />
          </div>
        </div>

        {/* CHAT AREA */}
        <div className="flex-1 min-h-0 flex flex-col md:border-l border-border/30">
          <div className="flex-1 min-h-0">
            <DialogueStream
              messages={messages}
              isLoading={isLoading}
              onSendMessage={sendMessage}
              insights={detectedInsights}
              language={activeLanguage}
              voiceMode={voiceMode}
              onPlayMessage={playMessageTts}
            />
          </div>
        </div>
      </div>

      <ControlBar
        isPlaying={isPlaying}
        isRecording={isRecording}
        voiceState={voiceState}
        micState={micState}
        onMicToggle={handleMicToggle}
        onPlayPause={handlePlayPause}
        onStop={handleStop}
        onSaveInsight={handleSaveInsight}
        onEndSession={handleEndSession}
        voiceMode={voiceMode}
        onVoiceModeChange={handleVoiceModeChange} // Changed handler name
        onSkipVoice={handleSkipVoice}
        onSkipStep={handleSkipStep}
        hasMessages={messages.length > 0}
        language={activeLanguage}
        onResetSession={handleResetSession}
        disabled={!sessionStarted}
        onSendMessage={handleSendMessage} // Use the specific handler for text input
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

      {showObserverPanel && (
        <ErrorBoundary label="ObserverPanel">
          <ObserverPanel
            report={devReport || { timestamp: Date.now(), layers: [], insights: [], warnings: [] }}
            onClose={() => setShowObserverPanel(false)}
          />
        </ErrorBoundary>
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

      {/* DEV Entry Button - always visible */}
      <button
        data-testid="dev-entry"
        onClick={() => {
          console.log("[DEV_ENTRY] clicked, opening ObserverPanel")
          setShowObserverPanel(true)
        }}
        className="fixed bottom-4 right-20 z-[99999] px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded shadow-lg pointer-events-auto transition-colors"
        style={{ zIndex: 99999, pointerEvents: "auto" }}
      >
        DEV
      </button>

      <div className="fixed bottom-4 right-4 px-2 py-1 bg-black/20 text-white/40 text-xs rounded font-mono pointer-events-none z-50">
        {/* Display insights count */}
        Wglądy: {detectedInsights.length}
      </div>
    </div>
  )
}
