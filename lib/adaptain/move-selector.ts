/**
 * Move Selector v1.0
 * Upgrades move selection based on signals instead of always defaulting to "narrow"
 */

import type { ConversationMode, NextBestMove } from "./os-core"

export interface MoveSelectionResult {
  selectedMove: NextBestMove | "resolve" | "bridge" | "direct_answer"
  moveReason: string
  wasOverridden: boolean
}

// Markers indicating user wants resolution/action
const RESOLVE_MARKERS = [
  "co robić",
  "co zrobić",
  "jak przestać",
  "jak zacząć",
  "jak zmienić",
  "jak to przerwać",
  "zawsze",
  "nigdy",
  "odpuszczam",
  "boję się",
  "boje sie",
  "nie mogę",
  "nie moge",
  "nie potrafię",
  "nie potrafie",
  "chcę zmienić",
  "chce zmienic",
  "pomóż mi",
  "pomoz mi",
]

// Markers for short/unclear input
const SHORT_INPUT_THRESHOLD = 30

/**
 * Select move based on mode, input signals, and domains
 */
export function selectMoveBySignals(
  input: string,
  mode: ConversationMode,
  domains: string[],
  currentMove?: NextBestMove,
): MoveSelectionResult {
  const inputLower = input.toLowerCase()
  const inputLength = input.trim().length

  // SYSTEM mode - always narrow (handled by kernel)
  if (mode === "SYSTEM") {
    return {
      selectedMove: "narrow",
      moveReason: "SYSTEM mode - kernel handles",
      wasOverridden: false,
    }
  }

  // ACTION_PLANNING - always resolve
  if (mode === "ACTION_PLANNING") {
    return {
      selectedMove: "resolve",
      moveReason: "ACTION_PLANNING mode - provide structured plan",
      wasOverridden: currentMove !== "resolve" && currentMove !== undefined,
    }
  }

  // GENERAL - direct answer
  if (mode === "GENERAL") {
    return {
      selectedMove: "direct_answer",
      moveReason: "GENERAL mode - factual direct answer",
      wasOverridden: true,
    }
  }

  // THERAPEUTIC mode - apply heuristics
  if (mode === "THERAPEUTIC" || mode === "DEEP_RESPONSE") {
    // Check for resolve markers
    for (const marker of RESOLVE_MARKERS) {
      if (inputLower.includes(marker)) {
        return {
          selectedMove: "resolve",
          moveReason: `resolve marker detected: "${marker}"`,
          wasOverridden: currentMove !== "resolve" && currentMove !== undefined,
        }
      }
    }

    // Multi-domain -> bridge
    if (domains.length >= 2) {
      return {
        selectedMove: "bridge",
        moveReason: `multi-domain (${domains.length}) - bridging across: ${domains.join(", ")}`,
        wasOverridden: currentMove !== "bridge" && currentMove !== undefined,
      }
    }

    // Short and general -> narrow
    if (inputLength < SHORT_INPUT_THRESHOLD) {
      return {
        selectedMove: "narrow",
        moveReason: "short input - staying narrow",
        wasOverridden: false,
      }
    }

    // Default to clarify for therapeutic exploration
    return {
      selectedMove: currentMove || "clarify",
      moveReason: "default therapeutic exploration",
      wasOverridden: false,
    }
  }

  // EXPLANATORY / other modes
  return {
    selectedMove: currentMove || "clarify",
    moveReason: `${mode} mode - default clarify`,
    wasOverridden: false,
  }
}

export const selectMove = selectMoveBySignals
