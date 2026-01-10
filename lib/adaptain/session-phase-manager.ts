/**
 * Session Phase Manager
 * Centralized module for all session phase detection, transitions, and state management.
 * This eliminates duplicate phase logic across route.ts, breakthrough.ts, and therapy-screen.tsx.
 */

import type { SessionPhase, GptSignals, ImmersiveSessionPhase } from "./types"

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export interface PhaseTransitionContext {
  currentPhase: SessionPhase | ImmersiveSessionPhase
  turnCount: number
  signals: GptSignals | null
  userInput: string
  hasBreakthrough: boolean
  voicePlaybackActive: boolean
  isTransitioning: boolean
}

export interface PhaseTransitionResult {
  shouldTransition: boolean
  newPhase: SessionPhase | ImmersiveSessionPhase
  reason: string
  blocked: boolean
  blockReason?: string
}

export interface PhaseDisplayInfo {
  label: string
  labelEn: string
  icon: string
  color: string
  description: string
  descriptionEn: string
}

// ═══════════════════════════════════════════════════════════════════════════════
// GLOBAL STATE (Phase Transitioning Lock)
// ═══════════════════════════════════════════════════════════════════════════════

let isPhaseTransitioning = false
let transitionTimeout: ReturnType<typeof setTimeout> | null = null

/**
 * Set the global phase transitioning state
 * Auto-releases after 5 seconds as safety net
 */
export function setPhaseTransitioning(value: boolean): void {
  isPhaseTransitioning = value

  // Clear any existing timeout
  if (transitionTimeout) {
    clearTimeout(transitionTimeout)
    transitionTimeout = null
  }

  // Auto-release after 5s as safety net
  if (value) {
    transitionTimeout = setTimeout(() => {
      isPhaseTransitioning = false
      console.warn("[session-phase-manager] Auto-released phase transition lock after 5s")
    }, 5000)
  }
}

/**
 * Get the current phase transitioning state
 */
export function getPhaseTransitioning(): boolean {
  return isPhaseTransitioning
}

// ═══════════════════════════════════════════════════════════════════════════════
// PHASE DETECTION (Turn-based)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Detect session phase based on turn count
 * This is the primary phase detection used throughout the system.
 */
export function detectPhaseFromTurnCount(turnCount: number): SessionPhase {
  if (turnCount <= 2) return "opening"
  if (turnCount >= 10) return "closing"
  return "exploration"
}

/**
 * Detect immersive phase based on turn count and context
 */
export function detectImmersivePhase(turnCount: number, hasBreakthrough = false): ImmersiveSessionPhase {
  if (turnCount <= 1) return "intro"
  if (hasBreakthrough) return "breakthrough"
  if (turnCount >= 10) return "closing"
  if (turnCount >= 7) return "integration"
  return "exploration"
}

// ═══════════════════════════════════════════════════════════════════════════════
// PHASE TRANSITION EVALUATION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Evaluate if a phase transition should occur
 * Checks all blocking conditions and returns a structured result
 */
export function evaluatePhaseTransition(context: PhaseTransitionContext): PhaseTransitionResult {
  const { currentPhase, turnCount, signals, userInput, hasBreakthrough, voicePlaybackActive, isTransitioning } = context

  // Check blocking conditions
  if (isTransitioning || getPhaseTransitioning()) {
    return {
      shouldTransition: false,
      newPhase: currentPhase,
      reason: "Transition already in progress",
      blocked: true,
      blockReason: "phase_transitioning",
    }
  }

  if (voicePlaybackActive) {
    return {
      shouldTransition: false,
      newPhase: currentPhase,
      reason: "Voice playback active",
      blocked: true,
      blockReason: "voice_active",
    }
  }

  // If in closing phase, do not transition further
  if (currentPhase === "closing") {
    return {
      shouldTransition: false,
      newPhase: currentPhase,
      reason: "Already in closing phase",
      blocked: false,
    }
  }

  // Determine new phase based on turn count
  const suggestedPhase = detectPhaseFromTurnCount(turnCount)

  // Check for explicit closing signals in user input
  const closingSignals = [
    "koniec",
    "zakończ",
    "stop",
    "wystarczy",
    "na dziś",
    "to tyle",
    "end",
    "finish",
    "stop",
    "enough",
    "that's all",
    "for today",
  ]
  const hasClosingSignal = closingSignals.some((s) => userInput.toLowerCase().includes(s))

  if (hasClosingSignal) {
    return {
      shouldTransition: true,
      newPhase: "closing",
      reason: "User signaled session end",
      blocked: false,
    }
  }

  // Check for breakthrough-triggered phase change
  if (hasBreakthrough && currentPhase === "exploration") {
    // After breakthrough, can move to closing if late in session
    if (turnCount >= 8) {
      return {
        shouldTransition: true,
        newPhase: "closing",
        reason: "Breakthrough in late session, transitioning to closing",
        blocked: false,
      }
    }
  }

  // Standard turn-based transition
  if (suggestedPhase !== currentPhase) {
    return {
      shouldTransition: true,
      newPhase: suggestedPhase,
      reason: `Turn count ${turnCount} suggests phase change`,
      blocked: false,
    }
  }

  return {
    shouldTransition: false,
    newPhase: currentPhase,
    reason: "No transition needed",
    blocked: false,
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// PHASE DISPLAY INFORMATION
// ═══════════════════════════════════════════════════════════════════════════════

const PHASE_INFO: Record<SessionPhase | ImmersiveSessionPhase, PhaseDisplayInfo> = {
  opening: {
    label: "Otwarcie",
    labelEn: "Opening",
    icon: "🌅",
    color: "indigo",
    description: "Nawiązanie kontaktu i orientacja",
    descriptionEn: "Establishing contact and orientation",
  },
  exploration: {
    label: "Eksploracja",
    labelEn: "Exploration",
    icon: "🔍",
    color: "purple",
    description: "Głębsze badanie tematu",
    descriptionEn: "Deeper exploration of the topic",
  },
  closing: {
    label: "Zamknięcie",
    labelEn: "Closing",
    icon: "🌙",
    color: "rose",
    description: "Podsumowanie i zakończenie",
    descriptionEn: "Summary and closure",
  },
  intro: {
    label: "Wprowadzenie",
    labelEn: "Introduction",
    icon: "🌅",
    color: "indigo",
    description: "Początek sesji",
    descriptionEn: "Session start",
  },
  breakthrough: {
    label: "Przełom",
    labelEn: "Breakthrough",
    icon: "✨",
    color: "amber",
    description: "Moment wglądu",
    descriptionEn: "Moment of insight",
  },
  integration: {
    label: "Integracja",
    labelEn: "Integration",
    icon: "🌿",
    color: "green",
    description: "Utrwalanie zmian",
    descriptionEn: "Integrating changes",
  },
}

/**
 * Get display information for a phase
 */
export function getPhaseDisplayInfo(
  phase: SessionPhase | ImmersiveSessionPhase,
  language: "pl" | "en" = "pl",
): { label: string; icon: string; color: string; description: string } {
  const info = PHASE_INFO[phase] || PHASE_INFO.exploration
  return {
    label: language === "pl" ? info.label : info.labelEn,
    icon: info.icon,
    color: info.color,
    description: language === "pl" ? info.description : info.descriptionEn,
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// VOICE CUES FOR PHASE TRANSITIONS
// ═══════════════════════════════════════════════════════════════════════════════

const PHASE_VOICE_CUES: Record<SessionPhase | ImmersiveSessionPhase, { pl: string; en: string }> = {
  opening: {
    pl: "Zaczynamy. Jestem tutaj z tobą.",
    en: "We're starting. I'm here with you.",
  },
  exploration: {
    pl: "Idźmy głębiej.",
    en: "Let's go deeper.",
  },
  closing: {
    pl: "Zbliżamy się do końca. Podsumujmy to, czego doświadczyłeś.",
    en: "We're approaching the end. Let's summarize what you experienced.",
  },
  intro: {
    pl: "Witaj. Zaczynamy nową sesję.",
    en: "Welcome. We're starting a new session.",
  },
  breakthrough: {
    pl: "Widzę, że dotarłeś do czegoś ważnego.",
    en: "I see you've reached something important.",
  },
  integration: {
    pl: "Teraz pozwólmy temu się utrwalić.",
    en: "Now let's allow this to integrate.",
  },
}

/**
 * Get voice cue for a phase transition
 */
export function getPhaseVoiceCue(phase: SessionPhase | ImmersiveSessionPhase, language: "pl" | "en" = "pl"): string {
  const cues = PHASE_VOICE_CUES[phase] || PHASE_VOICE_CUES.exploration
  return language === "pl" ? cues.pl : cues.en
}

// ═══════════════════════════════════════════════════════════════════════════════
// PHASE GUARDS (for preventing actions during certain phases)
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Check if breakthrough detection should be blocked
 */
export function shouldBlockBreakthroughDetection(
  currentPhase: SessionPhase | ImmersiveSessionPhase,
  voicePlaybackActive: boolean,
): { blocked: boolean; reason?: string } {
  if (currentPhase === "closing") {
    return { blocked: true, reason: "Phase is closing" }
  }
  if (voicePlaybackActive) {
    return { blocked: true, reason: "Voice playback active" }
  }
  if (getPhaseTransitioning()) {
    return { blocked: true, reason: "Phase transition in progress" }
  }
  return { blocked: false }
}

/**
 * Check if popup should be shown
 */
export function shouldShowBreakthroughPopup(
  currentPhase: SessionPhase | ImmersiveSessionPhase,
  popupAlreadyVisible: boolean,
): { allowed: boolean; reason?: string } {
  if (popupAlreadyVisible) {
    return { allowed: false, reason: "Popup already visible" }
  }
  if (currentPhase === "closing") {
    return { allowed: false, reason: "Phase is closing" }
  }
  if (getPhaseTransitioning()) {
    return { allowed: false, reason: "Phase transition in progress" }
  }
  return { allowed: true }
}

// ═══════════════════════════════════════════════════════════════════════════════
// ORB COLOR MAPPING
// ═══════════════════════════════════════════════════════════════════════════════

const PHASE_ORB_COLORS: Record<SessionPhase | ImmersiveSessionPhase, string> = {
  opening: "from-indigo-500 via-indigo-400 to-indigo-600",
  exploration: "from-purple-500 via-purple-400 to-purple-600",
  closing: "from-rose-500 via-rose-400 to-rose-600",
  intro: "from-indigo-500 via-indigo-400 to-indigo-600",
  breakthrough: "from-amber-500 via-amber-400 to-amber-600",
  integration: "from-green-500 via-green-400 to-green-600",
}

/**
 * Get orb color classes for a phase
 */
export function getPhaseOrbColor(phase: SessionPhase | ImmersiveSessionPhase): string {
  return PHASE_ORB_COLORS[phase] || PHASE_ORB_COLORS.exploration
}
