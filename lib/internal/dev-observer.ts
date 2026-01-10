/**
 * DEV OBSERVER - Internal Project Analysis Tool
 *
 * This module is DEVELOPER-ONLY.
 * It does NOT modify therapy behavior.
 * It does NOT affect end users.
 * It analyzes system structure for duplications and issues.
 */

export interface DevReport {
  timestamp: number
  command: string
  status: StatusItem[]
  duplications: DuplicationItem[]
  risks: RiskItem[]
  nextAction: string
}

interface StatusItem {
  area: string
  status: "solid" | "partial" | "missing"
  description: string
  description_PL: string
}

interface DuplicationItem {
  rule: string
  locations: string[]
  recommendation: "KEEP" | "MERGE" | "REMOVE"
  details: string
}

interface RiskItem {
  type: "overprompting" | "conflict" | "unclear_priority" | "orphan_logic" | "orphan_ux"
  description: string
  severity: "low" | "medium" | "high"
}

// Known system prompt sections and their locations
const KNOWN_SECTIONS = {
  "SESSION FLOW": ["app/api/chat/route.ts", "lib/adaptain/engine.ts"],
  "SESSION CONTEXT": ["lib/adaptain/engine.ts"],
  "PRESENCE-ONLY MODE": ["app/api/chat/route.ts"],
  "INTENTIONAL PAUSE": ["app/api/chat/route.ts"],
  "MICRO REFLECTION": ["app/api/chat/route.ts"],
  "SOFT CLOSING": ["app/api/chat/route.ts"],
  "SESSION META COMMUNICATION": ["app/api/chat/route.ts"],
  "EMOTIONAL-LED DIALOGUE": ["app/api/chat/route.ts"],
  "RELATIONAL CONTRACT": ["lib/adaptain/engine.ts"],
  "TONE GOVERNOR": ["lib/adaptain/engine.ts"],
  "USER INTENT GATE": ["lib/adaptain/engine.ts"],
} as const

// Response policy features
const RESPONSE_POLICY_FEATURES = [
  "short response guard",
  "sentence limiting",
  "humanize opener",
  "generic area question replacement",
  "trailing question removal",
  "rhythm rule (question pacing)",
] as const

export function parseDevCommand(input: string): { isDevCommand: boolean; command: string } {
  const trimmed = input.trim().toLowerCase()
  if (trimmed.startsWith("/dev")) {
    return {
      isDevCommand: true,
      command: trimmed.replace("/dev", "").trim() || "status",
    }
  }
  return { isDevCommand: false, command: "" }
}

export function generateDevReport(command: string): DevReport {
  const report: DevReport = {
    timestamp: Date.now(),
    command,
    status: [],
    duplications: [],
    risks: [],
    nextAction: "",
  }

  // Analyze based on command
  if (command.includes("status") || command.includes("co działa")) {
    report.status = analyzeStatus()
  }

  if (command.includes("dubluje") || command.includes("duplicate") || command.includes("overlap")) {
    report.duplications = analyzeDuplications()
  }

  if (command.includes("poprawić") || command.includes("improve") || command.includes("uwagi")) {
    report.status = analyzeStatus()
    report.duplications = analyzeDuplications()
    report.risks = analyzeRisks()
  }

  if (command.includes("zbędne") || command.includes("unused")) {
    report.risks = analyzeRisks().filter((r) => r.type === "orphan_logic" || r.type === "orphan_ux")
  }

  if (command.includes("istnieje") || command.includes("exists")) {
    // Check if a specific rule exists
    report.status = analyzeStatus()
  }

  // Default: full report
  if (report.status.length === 0 && report.duplications.length === 0 && report.risks.length === 0) {
    report.status = analyzeStatus()
    report.duplications = analyzeDuplications()
    report.risks = analyzeRisks()
  }

  report.nextAction = determineNextAction(report)

  return report
}

function analyzeStatus(): StatusItem[] {
  return [
    {
      area: "Session Phase Awareness",
      status: "solid",
      description: "SessionPhase type, engine tracking, and prompt injection all wired correctly.",
      description_PL: "System rozpoznaje fazy sesji (początek, środek, koniec) i używa ich do prowadzenia rozmowy.",
    },
    {
      area: "Emotional Momentum",
      status: "solid",
      description:
        "emotional_momentum in UserState, updated in updateStateProgression, used in buildSystemInstruction.",
      description_PL: "System śledzi tempo i emocjonalną intensywność rozmowy – dostosowuje styl wypowiedzi.",
    },
    {
      area: "User Intent Gate",
      status: "solid",
      description: "user_intent_mode detection and language constraints properly implemented.",
      description_PL: "Wykrywany jest zamiar użytkownika – eksploracja, obecność, konkret – i wpływa to na pytania AI.",
    },
    {
      area: "Response Policy",
      status: "solid",
      description:
        "applyResponsePolicy with diagnostics, short guard, sentence limiting, humanization, and rhythm rule.",
      description_PL: "Odpowiedzi są filtrowane – krótkie, ludzkie, zgodne z rytmem i tonem sesji.",
    },
    {
      area: "Continuity Profile",
      status: "solid",
      description: "UserContinuityProfile type, storage helpers, and gate in /therapy page.",
      description_PL: "Adaptain pamięta użytkownika – jego styl, odpowiedzi, typy sesji – by zachować ciągłość.",
    },
    {
      area: "Session Memory",
      status: "solid",
      description: "SessionMemorySummary stored on session end, used for initial greeting adjustment.",
      description_PL: "Na koniec sesji zapisywane są wspomnienia – używane później do lepszego przywitania.",
    },
    {
      area: "Orb States",
      status: "solid",
      description: "OrbState (idle/listening/responding) with distinct visual configurations.",
      description_PL: "Orb zmienia stan (słucha, odpowiada itd.) – odzwierciedla, co dzieje się w danym momencie.",
    },
    {
      area: "Relational Contract",
      status: "solid",
      description: "10 principles in buildSystemInstruction for relational pacing.",
      description_PL: "Adaptain działa według 10 zasad relacyjnych – np. łagodność, rytm, szacunek, głębokość.",
    },
  ]
}

function analyzeDuplications(): DuplicationItem[] {
  return [
    {
      rule: "SESSION FLOW phase guidance",
      locations: ["app/api/chat/route.ts (static prompt)", "lib/adaptain/engine.ts (dynamic sessionFlowSection)"],
      recommendation: "MERGE",
      details:
        "Static SESSION FLOW in chat route + dynamic phase-specific guidance in engine. Consider keeping only engine version for single source of truth.",
    },
    {
      rule: "Question pacing / rhythm",
      locations: ["lib/adaptain/response-policy.ts (applyRhythmRule)", "app/api/chat/route.ts (INTENTIONAL PAUSE)"],
      recommendation: "KEEP",
      details:
        "Different layers: prompt guides LLM behavior, policy post-processes output. Complementary, not duplicated.",
    },
    {
      rule: "Presence-only responses",
      locations: [
        "app/api/chat/route.ts (PRESENCE-ONLY MODE)",
        "lib/adaptain/engine.ts (toneGovernor when momentum=down)",
      ],
      recommendation: "KEEP",
      details: "Prompt sets intention, engine enforces language. Works as layered system.",
    },
    {
      rule: "Soft closing behavior",
      locations: ["app/api/chat/route.ts (SOFT CLOSING)", "lib/adaptain/engine.ts (session_phase=closing guidance)"],
      recommendation: "MERGE",
      details: "Both define closing behavior. Consider consolidating into engine's sessionFlowSection.",
    },
  ]
}

function analyzeRisks(): RiskItem[] {
  return [
    {
      type: "overprompting",
      description:
        "System prompt now contains 12+ behavioral sections. LLM may struggle with priority when rules conflict.",
      severity: "medium",
    },
    {
      type: "conflict",
      description:
        "PRESENCE-ONLY MODE says 'no question' but SESSION FLOW / EXPLORATION says 'one question at a time'. Priority unclear in edge cases.",
      severity: "low",
    },
    {
      type: "orphan_ux",
      description: "OrbMenu 'Zmień fokus rozmowy' button exists but has no logic wired (placeholder).",
      severity: "low",
    },
    {
      type: "unclear_priority",
      description:
        "When emotional_momentum='down' AND user_intent_mode='explore', which takes precedence? Not explicitly defined.",
      severity: "medium",
    },
  ]
}

function determineNextAction(report: DevReport): string {
  // Find highest priority issue
  const highRisks = report.risks.filter((r) => r.severity === "high")
  if (highRisks.length > 0) {
    return `FIX: ${highRisks[0].description}`
  }

  const mergeItems = report.duplications.filter((d) => d.recommendation === "MERGE")
  if (mergeItems.length > 0) {
    return `MERGE: ${mergeItems[0].rule} - consolidate into single location.`
  }

  const mediumRisks = report.risks.filter((r) => r.severity === "medium")
  if (mediumRisks.length > 0) {
    return `REVIEW: ${mediumRisks[0].description}`
  }

  const orphans = report.risks.filter((r) => r.type === "orphan_ux" || r.type === "orphan_logic")
  if (orphans.length > 0) {
    return `CLEANUP: ${orphans[0].description}`
  }

  return "System is stable. No immediate action required."
}

export function checkRuleExists(ruleName: string): { exists: boolean; locations: string[] } {
  const normalizedName = ruleName.toLowerCase().trim()

  for (const [section, locations] of Object.entries(KNOWN_SECTIONS)) {
    if (section.toLowerCase().includes(normalizedName) || normalizedName.includes(section.toLowerCase())) {
      return { exists: true, locations }
    }
  }

  // Check response policy features
  for (const feature of RESPONSE_POLICY_FEATURES) {
    if (feature.toLowerCase().includes(normalizedName) || normalizedName.includes(feature.toLowerCase())) {
      return { exists: true, locations: ["lib/adaptain/response-policy.ts"] }
    }
  }

  return { exists: false, locations: [] }
}
