/**
 * State Label Normalizer
 * Converts internal emotional state labels to human-readable Polish equivalents
 * for display in reports and TTS output.
 *
 * This affects LANGUAGE OUTPUT ONLY - does NOT change scoring logic or internal values.
 */

// Emotional state label mappings
const EMOTION_LABELS_PL: Record<string, string> = {
  // Core states from UserState
  calm: "spokojny",
  anxious: "zaniepokojony",
  shutdown: "zamknięty",
  angry: "zły",
  focused: "skupiony",

  // Extended states from GptSignals
  sad: "smutny",
  numb: "odrętwiony",
  overwhelmed: "przytłoczony",
  hopeful: "pełen nadziei",
  mixed: "mieszany",

  // Common variations
  stressed: "zestresowany",
  neutral: "neutralny",
  positive: "pozytywny",
  negative: "negatywny",
  relaxed: "zrelaksowany",
  tense: "spięty",
  worried: "zmartwiony",
  content: "zadowolony",
  frustrated: "sfrustrowany",
  tired: "zmęczony",
  energized: "pełen energii",
  confused: "zdezorientowany",
  relieved: "odczuwający ulgę",

  // Nervous system states
  regulated: "zregulowany",
  dysregulated: "rozregulowany",
  sympathetic: "pobudzony",
  dorsal: "zamrożony",

  // Stability states
  stable: "stabilny",
  unstable: "niestabilny",
}

const EMOTION_LABELS_EN: Record<string, string> = {
  calm: "calm",
  anxious: "anxious",
  shutdown: "shut down",
  angry: "angry",
  focused: "focused",
  sad: "sad",
  numb: "numb",
  overwhelmed: "overwhelmed",
  hopeful: "hopeful",
  mixed: "mixed",
  stressed: "stressed",
  neutral: "neutral",
  positive: "positive",
  negative: "negative",
  relaxed: "relaxed",
  tense: "tense",
  worried: "worried",
  content: "content",
  frustrated: "frustrated",
  tired: "tired",
  energized: "energized",
  confused: "confused",
  relieved: "relieved",
  regulated: "regulated",
  dysregulated: "dysregulated",
  sympathetic: "activated",
  dorsal: "frozen",
  stable: "stable",
  unstable: "unstable",
}

/**
 * Normalize an emotional state label to human-readable form
 */
export function normalizeStateLabel(label: string, lang: "pl" | "en" = "pl"): string {
  const normalized = label.toLowerCase().trim()
  const labels = lang === "pl" ? EMOTION_LABELS_PL : EMOTION_LABELS_EN

  // Check for exact match
  if (labels[normalized]) {
    return labels[normalized]
  }

  // Check for partial match (e.g., "calm/neutral" -> use first part)
  const firstPart = normalized.split(/[/,\s]+/)[0]
  if (labels[firstPart]) {
    return labels[firstPart]
  }

  // Return original with first letter capitalized if no match
  return label.charAt(0).toUpperCase() + label.slice(1).toLowerCase()
}

/**
 * Normalize nervous system state to human-readable Polish
 */
export function normalizeNervousSystem(state: string, lang: "pl" | "en" = "pl"): string {
  const normalized = state.toLowerCase().trim()

  if (lang === "pl") {
    switch (normalized) {
      case "regulated":
        return "zregulowany"
      case "dysregulated":
        return "rozregulowany"
      case "sympathetic":
        return "pobudzony (współczulny)"
      case "dorsal":
        return "zamrożony (grzbietowy)"
      default:
        return state
    }
  }

  // English - just capitalize
  return state.charAt(0).toUpperCase() + state.slice(1).toLowerCase()
}

/**
 * Convert numeric intensity to spoken Polish phrase
 * e.g., "3/10" -> "trzy na dziesięć"
 */
export function intensityToSpokenPolish(intensity: number): string {
  const numberWords: Record<number, string> = {
    0: "zero",
    1: "jeden",
    2: "dwa",
    3: "trzy",
    4: "cztery",
    5: "pięć",
    6: "sześć",
    7: "siedem",
    8: "osiem",
    9: "dziewięć",
    10: "dziesięć",
  }

  const clamped = Math.max(0, Math.min(10, Math.round(intensity)))
  return `${numberWords[clamped]} na dziesięć`
}

/**
 * Format intensity for display (not TTS)
 */
export function formatIntensityDisplay(intensity: number, lang: "pl" | "en" = "pl"): string {
  return `${intensity}/10`
}

/**
 * Full state description for TTS
 * e.g., "spokojny z intensywnością trzy na dziesięć"
 */
export function stateToSpokenPhrase(emotion: string, intensity: number, lang: "pl" | "en" = "pl"): string {
  const normalizedEmotion = normalizeStateLabel(emotion, lang)

  if (lang === "pl") {
    return `${normalizedEmotion} z intensywnością ${intensityToSpokenPolish(intensity)}`
  }

  return `${normalizedEmotion} with intensity ${intensity} out of 10`
}
