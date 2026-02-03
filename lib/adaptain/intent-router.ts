/**
 * Intent Router v1.1 — ADAPTAIN OS v634
 * Intent-based routing for conversation mode selection
 * Added: /system, /sys, /diag, /diagnostic, /debug command detection
 */

import type { ConversationMode } from "./os-core"
import type { KnowledgeDomain } from "@/lib/knowledge/types"
import type { NextBestMove } from "./os-core"

export interface IntentRoutingResult {
  conversationMode: ConversationMode
  selectedMove: NextBestMove | "direct_answer" | "resolve"
  selectedDomains: KnowledgeDomain[]
  kernelTerminal: boolean
  intent: string
}

// ACTION_PLANNING markers
const ACTION_PLANNING_MARKERS_PL = [
  "plan",
  "minut",
  "czas",
  "harmonogram",
  "zaplanuj",
  "rozłóż",
  "timebox",
  "ile czasu",
  "kiedy",
  "o której",
  "deadline",
  "termin",
]

const ACTION_PLANNING_MARKERS_EN = ["plan", "minute", "time", "schedule", "timebox", "deadline", "when", "how long"]

const SYSTEM_MARKERS = ["/diagnostic", "/debug", "/audit", "/status", "/health", "/version", "/system", "/sys", "/diag"]

// GENERAL markers (non-therapeutic facts/info)
const GENERAL_MARKERS_PL = [
  "ciekawost",
  "obiad",
  "wynik",
  "mecz",
  "pogoda",
  "przepis",
  "ile kosztuje",
  "jaka jest",
  "który jest",
  "gdzie jest",
  "stolica",
  "ludność",
  "policz",
  "oblicz",
  "ile to",
  "procent",
  "%",
  "definicja",
  "czym jest",
  "co to jest",
]

const GENERAL_MARKERS_EN = [
  "trivia",
  "lunch",
  "score",
  "match",
  "weather",
  "recipe",
  "how much",
  "what is the",
  "which is",
  "where is",
  "capital",
  "population",
  "calculate",
  "compute",
  "percent",
  "%",
  "definition",
  "what is",
]

// Therapy-specific markers that override GENERAL
const THERAPY_OVERRIDE_MARKERS_PL = [
  "konflikt",
  "granica",
  "granic",
  "lęk",
  "strach",
  "smutek",
  "złość",
  "wstyd",
  "wina",
  "relacja",
  "związek",
  "emocj",
  "czuję",
  "przeżywam",
  "boli mnie",
  "trudno mi",
  "nie mogę",
  "nie potrafię",
]

const THERAPY_OVERRIDE_MARKERS_EN = [
  "conflict",
  "boundary",
  "boundaries",
  "anxiety",
  "fear",
  "sadness",
  "anger",
  "shame",
  "guilt",
  "relationship",
  "emotion",
  "feel",
  "experience",
  "hurts",
  "difficult",
  "can't",
  "unable",
]

export function routeIntent(userMessage: string, language: "pl" | "en"): IntentRoutingResult {
  const input = userMessage.toLowerCase().trim()

  const actionMarkers = language === "pl" ? ACTION_PLANNING_MARKERS_PL : ACTION_PLANNING_MARKERS_EN
  const generalMarkers = language === "pl" ? GENERAL_MARKERS_PL : GENERAL_MARKERS_EN
  const therapyOverride = language === "pl" ? THERAPY_OVERRIDE_MARKERS_PL : THERAPY_OVERRIDE_MARKERS_EN

  // Check for therapy override first - these always go to THERAPEUTIC
  const hasTherapyMarker = therapyOverride.some((marker) => input.includes(marker))

  if (SYSTEM_MARKERS.some((cmd) => input.startsWith(cmd))) {
    return {
      conversationMode: "SYSTEM",
      selectedMove: "direct_answer",
      selectedDomains: [],
      kernelTerminal: true,
      intent: "system_command",
    }
  }

  // 2. ACTION_PLANNING mode - plans, timeboxes (unless therapy override)
  if (!hasTherapyMarker && actionMarkers.some((marker) => input.includes(marker))) {
    return {
      conversationMode: "ACTION_PLANNING",
      selectedMove: "resolve",
      selectedDomains: ["decision", "behavioral"],
      kernelTerminal: false,
      intent: "action_planning",
    }
  }

  // 3. GENERAL mode - facts, info (unless therapy override)
  if (!hasTherapyMarker && generalMarkers.some((marker) => input.includes(marker))) {
    return {
      conversationMode: "GENERAL",
      selectedMove: "direct_answer",
      selectedDomains: [],
      kernelTerminal: false,
      intent: "general_info",
    }
  }

  // 4. THERAPEUTIC with psychology domain if conflict/boundary markers
  if (
    input.includes("konflikt") ||
    input.includes("granica") ||
    input.includes("granic") ||
    input.includes("conflict") ||
    input.includes("boundary") ||
    input.includes("boundaries")
  ) {
    return {
      conversationMode: "THERAPEUTIC",
      selectedMove: "resolve",
      selectedDomains: ["psychology"],
      kernelTerminal: false,
      intent: "therapeutic_conflict",
    }
  }

  // 5. Default: THERAPEUTIC with narrow move
  return {
    conversationMode: "THERAPEUTIC",
    selectedMove: "narrow",
    selectedDomains: [],
    kernelTerminal: false,
    intent: "therapeutic_default",
  }
}

export function isSystemCommand(userMessage: string): boolean {
  const input = userMessage.toLowerCase().trim()
  return SYSTEM_MARKERS.some((cmd) => input.startsWith(cmd))
}

export function isDevCommand(userMessage: string): boolean {
  const input = userMessage.toLowerCase().trim()
  return (
    input.startsWith("/sys") || input.startsWith("/diag") || input.startsWith("/debug") || input.startsWith("/system")
  )
}
