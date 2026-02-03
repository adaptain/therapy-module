"use client"

import type React from "react"

import { useMemo } from "react"

// ============================================================================
// MOTIF TYPES & PRIORITY ORDER
// ============================================================================

type MotifType =
  | "ANXIETY"
  | "LOSS"
  | "ANGER"
  | "OVERWHELM"
  | "FATIGUE"
  | "CONFLICT"
  | "TENSION"
  | "SADNESS"
  | "BOUNDARY"
  | "DECISION"
  | "CLARITY"
  | "CALM"

const MOTIF_PRIORITY: MotifType[] = [
  "ANXIETY",
  "LOSS",
  "ANGER",
  "OVERWHELM",
  "FATIGUE",
  "CONFLICT",
  "TENSION",
  "SADNESS",
  "BOUNDARY",
  "DECISION",
  "CLARITY",
  "CALM",
]

// ============================================================================
// BILINGUAL KEYWORD MAP (PL + EN)
// ============================================================================

const KEYWORD_MAP: Record<MotifType, string[]> = {
  FATIGUE: [
    // PL
    "wyczerp",
    "zmęcz",
    "brak sił",
    "padam",
    "przemęcz",
    "wypalen",
    "senność",
    // EN
    "exhaust",
    "fatigue",
    "burnout",
    "tired",
    "drained",
    "no energy",
  ],
  OVERWHELM: [
    // PL
    "przytłocz",
    "za dużo",
    "natłok",
    "chaos",
    "rozprasza",
    "rozproszen",
    "nie ogarniam",
    // EN
    "overwhelm",
    "too much",
    "chaos",
    "scattered",
    "distract",
    "can't handle",
  ],
  ANXIETY: [
    // PL
    "lęk",
    "boję",
    "strach",
    "panik",
    "niepokój",
    "zagroż",
    "obawa",
    // EN
    "anxiety",
    "fear",
    "panic",
    "worry",
    "nervous",
    "threat",
  ],
  TENSION: [
    // PL
    "napię",
    "spięt",
    "stres",
    "presja",
    "ciśnienie",
    "nerwy",
    // EN
    "tension",
    "stress",
    "pressure",
    "tight",
    "tense",
  ],
  SADNESS: [
    // PL
    "smut",
    "przykro",
    "żal",
    "pustka",
    "bez sensu",
    "depres",
    // EN
    "sad",
    "grief",
    "empty",
    "meaningless",
    "depress",
  ],
  LOSS: [
    // PL
    "strat",
    "odejś",
    "rozsta",
    "śmier",
    "żałob",
    "brak",
    "tęskn",
    // EN
    "loss",
    "breakup",
    "death",
    "grief",
    "miss",
    "absence",
    "longing",
  ],
  ANGER: [
    // PL
    "złość",
    "wkur",
    "frustr",
    "gniew",
    "iryt",
    "agres",
    // EN
    "anger",
    "mad",
    "furious",
    "frustrat",
    "irritat",
    "rage",
  ],
  CONFLICT: [
    // PL
    "kłót",
    "konflikt",
    "spięcie",
    "nie dogad",
    "pretens",
    "zderzen",
    // EN
    "conflict",
    "argument",
    "fight",
    "clash",
    "misunderstand",
  ],
  BOUNDARY: [
    // PL
    "granica",
    "limit",
    "odmówi",
    "nie mogę",
    "muszę przesta",
    "chronić",
    "zalega",
    // EN
    "boundary",
    "limit",
    "say no",
    "can't",
    "stop",
    "protect",
  ],
  DECISION: [
    // PL
    "decyz",
    "wybier",
    "postan",
    "krok",
    "zmieniam",
    "plan",
    "działam",
    // EN
    "decide",
    "choice",
    "commit",
    "step",
    "change",
    "plan",
    "action",
  ],
  CLARITY: [
    // PL
    "zrozum",
    "uświad",
    "jasne",
    "widzę",
    "perspektyw",
    "sedno",
    "wniosek",
    // EN
    "clarity",
    "realize",
    "aware",
    "i see",
    "insight",
    "core",
    "conclusion",
  ],
  CALM: [
    // PL
    "spokój",
    "ulga",
    "oddech",
    "reset",
    "relaks",
    "wycisz",
    "równowag",
    // EN
    "calm",
    "relief",
    "breath",
    "reset",
    "relax",
    "ease",
    "balance",
  ],
}

// ============================================================================
// MOTIF VISUAL CONFIGS
// ============================================================================

interface MotifVisual {
  primaryColor: string
  secondaryColor: string
  glowColor: string
  renderSvg: (seed: number) => React.ReactNode
}

const seededRandom = (seed: number) => {
  const x = Math.sin(seed) * 10000
  return x - Math.floor(x)
}

const MOTIF_VISUALS: Record<MotifType, MotifVisual> = {
  // ANXIETY - storm/lightning
  ANXIETY: {
    primaryColor: "#a855f7",
    secondaryColor: "#7c3aed",
    glowColor: "rgba(168, 85, 247, 0.3)",
    renderSvg: (seed) => {
      const r = seededRandom(seed)
      return (
        <>
          <path d={`M12 4 L${14 + r * 2} 10 L11 10 L${13 + r} 16 L10 11 L13 11 Z`} fill="currentColor" opacity={0.8} />
          <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="0.5" opacity={0.3} />
        </>
      )
    },
  },
  // LOSS - fracture/broken
  LOSS: {
    primaryColor: "#64748b",
    secondaryColor: "#475569",
    glowColor: "rgba(100, 116, 139, 0.3)",
    renderSvg: (seed) => {
      const r = seededRandom(seed)
      return (
        <>
          <path d={`M6 6 L12 ${10 + r * 2} L18 6`} fill="none" stroke="currentColor" strokeWidth="1.5" opacity={0.7} />
          <path d={`M8 12 L12 ${16 + r} L16 12`} fill="none" stroke="currentColor" strokeWidth="1" opacity={0.5} />
          <circle cx="12" cy={18 - r} r="1" fill="currentColor" opacity={0.6} />
        </>
      )
    },
  },
  // ANGER - sharp shards
  ANGER: {
    primaryColor: "#ef4444",
    secondaryColor: "#dc2626",
    glowColor: "rgba(239, 68, 68, 0.3)",
    renderSvg: (seed) => {
      const r = seededRandom(seed)
      return (
        <>
          <path d={`M12 4 L${14 + r} 8 L12 12 L${10 - r} 8 Z`} fill="currentColor" opacity={0.8} />
          <path d={`M6 10 L10 12 L6 14`} fill="currentColor" opacity={0.6} />
          <path d={`M18 10 L14 12 L18 14`} fill="currentColor" opacity={0.6} />
          <path d={`M12 16 L14 20 L10 20 Z`} fill="currentColor" opacity={0.5} />
        </>
      )
    },
  },
  // OVERWHELM - pressure/waves
  OVERWHELM: {
    primaryColor: "#6366f1",
    secondaryColor: "#4f46e5",
    glowColor: "rgba(99, 102, 241, 0.3)",
    renderSvg: (seed) => {
      const r = seededRandom(seed)
      return (
        <>
          <path
            d={`M4 12 Q8 ${8 + r * 2} 12 12 Q16 ${16 - r * 2} 20 12`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            opacity={0.7}
          />
          <path
            d={`M4 16 Q8 ${12 + r * 2} 12 16 Q16 ${20 - r * 2} 20 16`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            opacity={0.5}
          />
          <path
            d={`M4 8 Q8 ${4 + r * 2} 12 8 Q16 ${12 - r * 2} 20 8`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            opacity={0.5}
          />
        </>
      )
    },
  },
  // FATIGUE - fog/weight
  FATIGUE: {
    primaryColor: "#94a3b8",
    secondaryColor: "#64748b",
    glowColor: "rgba(148, 163, 184, 0.3)",
    renderSvg: (seed) => {
      const r = seededRandom(seed)
      return (
        <>
          <ellipse cx="12" cy="14" rx={8 + r} ry="3" fill="currentColor" opacity={0.3} />
          <ellipse cx="12" cy="12" rx={6 + r * 0.5} ry="2" fill="currentColor" opacity={0.4} />
          <ellipse cx="12" cy="10" rx={4 + r * 0.3} ry="1.5" fill="currentColor" opacity={0.5} />
          <line x1="12" y1="16" x2="12" y2="20" stroke="currentColor" strokeWidth="2" opacity={0.4} />
        </>
      )
    },
  },
  // CONFLICT - crossing lines
  CONFLICT: {
    primaryColor: "#f97316",
    secondaryColor: "#ea580c",
    glowColor: "rgba(249, 115, 22, 0.3)",
    renderSvg: (seed) => {
      const r = seededRandom(seed)
      return (
        <>
          <line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" strokeWidth="1.5" opacity={0.7} />
          <line x1="18" y1="6" x2="6" y2="18" stroke="currentColor" strokeWidth="1.5" opacity={0.7} />
          <circle cx="12" cy="12" r={2 + r} fill="none" stroke="currentColor" strokeWidth="1" opacity={0.5} />
        </>
      )
    },
  },
  // TENSION - tight lines
  TENSION: {
    primaryColor: "#eab308",
    secondaryColor: "#ca8a04",
    glowColor: "rgba(234, 179, 8, 0.3)",
    renderSvg: (seed) => {
      const r = seededRandom(seed)
      return (
        <>
          <line x1="4" y1={10 + r} x2="20" y2={10 + r} stroke="currentColor" strokeWidth="1" opacity={0.6} />
          <line x1="4" y1="12" x2="20" y2="12" stroke="currentColor" strokeWidth="1.5" opacity={0.8} />
          <line x1="4" y1={14 - r} x2="20" y2={14 - r} stroke="currentColor" strokeWidth="1" opacity={0.6} />
          <circle cx="12" cy="12" r="2" fill="currentColor" opacity={0.7} />
        </>
      )
    },
  },
  // SADNESS - downfall/rain
  SADNESS: {
    primaryColor: "#3b82f6",
    secondaryColor: "#2563eb",
    glowColor: "rgba(59, 130, 246, 0.3)",
    renderSvg: (seed) => {
      const r = seededRandom(seed)
      return (
        <>
          <path d={`M12 4 Q${10 + r} 8 12 12 Q${14 - r} 8 12 4`} fill="currentColor" opacity={0.6} />
          <line x1="8" y1="14" x2="8" y2={18 + r} stroke="currentColor" strokeWidth="1" opacity={0.5} />
          <line x1="12" y1="14" x2="12" y2={19 + r * 0.5} stroke="currentColor" strokeWidth="1" opacity={0.6} />
          <line x1="16" y1="14" x2="16" y2={17 + r * 0.7} stroke="currentColor" strokeWidth="1" opacity={0.5} />
        </>
      )
    },
  },
  // BOUNDARY - ring/barrier
  BOUNDARY: {
    primaryColor: "#14b8a6",
    secondaryColor: "#0d9488",
    glowColor: "rgba(20, 184, 166, 0.3)",
    renderSvg: (seed) => {
      const r = seededRandom(seed)
      return (
        <>
          <circle cx="12" cy="12" r={8 + r} fill="none" stroke="currentColor" strokeWidth="2" opacity={0.6} />
          <circle cx="12" cy="12" r={5 + r * 0.5} fill="none" stroke="currentColor" strokeWidth="1" opacity={0.4} />
          <circle cx="12" cy="12" r="2" fill="currentColor" opacity={0.7} />
        </>
      )
    },
  },
  // DECISION - arrow/shift
  DECISION: {
    primaryColor: "#22c55e",
    secondaryColor: "#16a34a",
    glowColor: "rgba(34, 197, 94, 0.3)",
    renderSvg: (seed) => {
      const r = seededRandom(seed)
      return (
        <>
          <path d={`M12 4 L12 16`} stroke="currentColor" strokeWidth="2" opacity={0.7} />
          <path
            d={`M8 ${12 + r} L12 16 L16 ${12 + r}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            opacity={0.8}
          />
          <line x1="6" y1="20" x2="18" y2="20" stroke="currentColor" strokeWidth="1" opacity={0.4} />
        </>
      )
    },
  },
  // CLARITY - beam/spiral
  CLARITY: {
    primaryColor: "#fbbf24",
    secondaryColor: "#f59e0b",
    glowColor: "rgba(251, 191, 36, 0.3)",
    renderSvg: (seed) => {
      const r = seededRandom(seed)
      return (
        <>
          <circle cx="12" cy="12" r={3 + r * 0.5} fill="currentColor" opacity={0.7} />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => {
            const rad = (angle * Math.PI) / 180
            const x1 = 12 + Math.cos(rad) * 5
            const y1 = 12 + Math.sin(rad) * 5
            const x2 = 12 + Math.cos(rad) * (8 + r)
            const y2 = 12 + Math.sin(rad) * (8 + r)
            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke="currentColor"
                strokeWidth="1"
                opacity={0.5 + (i % 2) * 0.2}
              />
            )
          })}
        </>
      )
    },
  },
  // CALM - still light
  CALM: {
    primaryColor: "#06b6d4",
    secondaryColor: "#0891b2",
    glowColor: "rgba(6, 182, 212, 0.3)",
    renderSvg: (seed) => {
      const r = seededRandom(seed)
      return (
        <>
          <circle cx="12" cy="12" r={4 + r} fill="currentColor" opacity={0.4} />
          <circle cx="12" cy="12" r={2 + r * 0.5} fill="currentColor" opacity={0.6} />
          <ellipse cx="12" cy="18" rx={6 + r} ry="1" fill="currentColor" opacity={0.2} />
        </>
      )
    },
  },
}

// ============================================================================
// MOTIF SELECTION LOGIC
// ============================================================================

function selectMotif(text: string): { motif: MotifType; matchCount: number } {
  const lowerText = text.toLowerCase()

  // Count matches for each motif
  const matchCounts: Record<MotifType, number> = {} as Record<MotifType, number>

  for (const motif of MOTIF_PRIORITY) {
    matchCounts[motif] = 0
    for (const keyword of KEYWORD_MAP[motif]) {
      if (lowerText.includes(keyword.toLowerCase())) {
        matchCounts[motif]++
      }
    }
  }

  // Find best match by priority order, then match count
  let bestMotif: MotifType | null = null
  let bestCount = 0

  for (const motif of MOTIF_PRIORITY) {
    if (matchCounts[motif] > 0) {
      if (bestMotif === null || matchCounts[motif] > bestCount) {
        bestMotif = motif
        bestCount = matchCounts[motif]
      } else if (matchCounts[motif] === bestCount) {
        // Tie: keep the higher priority (earlier in MOTIF_PRIORITY)
        // Since we iterate in priority order, first one wins
      }
    }
  }

  // Fallback: deterministic hash -> motif index
  if (!bestMotif) {
    let hash = 0
    for (let i = 0; i < text.length; i++) {
      hash = (hash << 5) - hash + text.charCodeAt(i)
      hash = hash & hash
    }
    const index = Math.abs(hash) % MOTIF_PRIORITY.length
    bestMotif = MOTIF_PRIORITY[index]
  }

  return { motif: bestMotif, matchCount: bestCount }
}

function computeSeed(text: string): number {
  let hash = 0
  for (let i = 0; i < text.length; i++) {
    hash = (hash << 5) - hash + text.charCodeAt(i)
    hash = hash & hash
  }
  return Math.abs(hash)
}

// ============================================================================
// COMPONENT
// ============================================================================

interface KeyInsightMotifProps {
  text: string
  size?: number
  className?: string
}

export function KeyInsightMotif({ text, size = 24, className = "" }: KeyInsightMotifProps) {
  const { motif, seed, visual } = useMemo(() => {
    const { motif } = selectMotif(text)
    const seed = computeSeed(text)
    const visual = MOTIF_VISUALS[motif]
    return { motif, seed, visual }
  }, [text])

  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
      style={{
        width: size,
        height: size,
        filter: `drop-shadow(0 0 4px ${visual.glowColor})`,
      }}
      title={motif}
    >
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        style={{ color: visual.primaryColor }}
        className="motion-safe:animate-[fadeIn_0.5s_ease-out]"
      >
        {visual.renderSvg(seed)}
      </svg>
    </div>
  )
}
