/**
 * v933: Relationship Analysis Engine
 * 
 * Analyzes patterns between linked profiles for couples/family therapy.
 * Detects complementary patterns, conflicts, and dynamics.
 */

import { createClient } from "@supabase/supabase-js"

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// TYPES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface RelationshipDynamics {
  relationshipId: string
  userAId: string
  userBId: string
  relationshipType: string
  
  // Complementary patterns (one person does X, other does Y)
  complementaryPatterns: ComplementaryPattern[]
  
  // Conflict patterns (both do conflicting things)
  conflictPatterns: ConflictPattern[]
  
  // Communication patterns
  communicationStyle: {
    userA: CommunicationStyle
    userB: CommunicationStyle
    compatibility: number // 0-100
  }
  
  // Emotional dynamics
  emotionalDynamics: {
    userADominantEmotions: string[]
    userBDominantEmotions: string[]
    sharedEmotionalThemes: string[]
    emotionalPolarity: "aligned" | "complementary" | "conflicting"
  }
  
  // Overall health score
  healthScore: number // 0-100
  
  // Recommendations
  recommendations: TherapyRecommendation[]
}

export interface ComplementaryPattern {
  patternA: string // What user A does
  patternB: string // What user B does in response
  frequency: number
  impact: "positive" | "negative" | "neutral"
  description: string
}

export interface ConflictPattern {
  trigger: string
  userAResponse: string
  userBResponse: string
  escalationRisk: "low" | "medium" | "high"
  description: string
}

export type CommunicationStyle = 
  | "assertive"
  | "passive"
  | "aggressive"
  | "passive_aggressive"
  | "avoidant"
  | "anxious"
  | "secure"

export interface TherapyRecommendation {
  priority: "high" | "medium" | "low"
  area: string
  recommendation_pl: string
  recommendation_en: string
  exercises?: string[]
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// PATTERN DETECTION RULES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

const COMPLEMENTARY_PATTERN_RULES: {
  patternA: string
  patternB: string
  impact: "positive" | "negative" | "neutral"
  description_pl: string
}[] = [
  {
    patternA: "emotional_suppression",
    patternB: "emotional_expression",
    impact: "negative",
    description_pl: "Jedna osoba tłumi emocje, druga je wyraża intensywnie — może prowadzić do napięć"
  },
  {
    patternA: "avoidance",
    patternB: "confronting",
    impact: "negative",
    description_pl: "Wzorzec unikanie-konfrontacja — typowy cykl prowadzący do eskalacji"
  },
  {
    patternA: "people_pleasing",
    patternB: "control_issues",
    impact: "negative",
    description_pl: "Jeden partner ustępuje, drugi kontroluje — nierównowaga władzy"
  },
  {
    patternA: "perfectionism",
    patternB: "shame_core",
    impact: "negative",
    description_pl: "Perfekcjonizm jednej osoby może wzmacniać poczucie wstydu u drugiej"
  },
  {
    patternA: "self_criticism",
    patternB: "self_criticism",
    impact: "negative",
    description_pl: "Oboje samokrytyczni — mogą wzajemnie wzmacniać negatywne przekonania"
  },
]

const CONFLICT_TRIGGER_PATTERNS = [
  {
    trigger: "criticism",
    description_pl: "Krytyka jako wyzwalacz konfliktu"
  },
  {
    trigger: "stonewalling",
    description_pl: "Milczenie/wycofanie jako odpowiedź na konflikt"
  },
  {
    trigger: "defensiveness",
    description_pl: "Defensywność zamiast słuchania"
  },
  {
    trigger: "contempt",
    description_pl: "Pogarda lub wyższość w komunikacji"
  },
]

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// ANALYSIS FUNCTIONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export async function analyzeRelationshipDynamics(
  relationshipId: string
): Promise<RelationshipDynamics | null> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
  
  // Get relationship
  const { data: relationship } = await supabase
    .from("profile_relationships")
    .select("*")
    .eq("id", relationshipId)
    .single()
  
  if (!relationship) return null
  
  // Get session summaries for both users
  const { data: summariesA } = await supabase
    .from("user_session_summaries")
    .select("*")
    .eq("user_id", relationship.user_a_id)
    .order("created_at", { ascending: false })
    .limit(10)
  
  const { data: summariesB } = await supabase
    .from("user_session_summaries")
    .select("*")
    .eq("user_id", relationship.user_b_id)
    .order("created_at", { ascending: false })
    .limit(10)
  
  // Extract patterns from summaries
  const patternsA = extractPatterns(summariesA || [])
  const patternsB = extractPatterns(summariesB || [])
  
  // Detect complementary patterns
  const complementaryPatterns = detectComplementaryPatterns(patternsA, patternsB)
  
  // Detect conflict patterns
  const conflictPatterns = detectConflictPatterns(patternsA, patternsB)
  
  // Analyze communication styles
  const communicationA = inferCommunicationStyle(patternsA)
  const communicationB = inferCommunicationStyle(patternsB)
  const compatibility = calculateCompatibility(communicationA, communicationB)
  
  // Extract emotions
  const emotionsA = extractDominantEmotions(summariesA || [])
  const emotionsB = extractDominantEmotions(summariesB || [])
  const sharedEmotions = emotionsA.filter(e => emotionsB.includes(e))
  const emotionalPolarity = determineEmotionalPolarity(emotionsA, emotionsB)
  
  // Calculate health score
  const healthScore = calculateHealthScore(
    complementaryPatterns,
    conflictPatterns,
    compatibility,
    emotionalPolarity
  )
  
  // Generate recommendations
  const recommendations = generateRecommendations(
    complementaryPatterns,
    conflictPatterns,
    communicationA,
    communicationB,
    healthScore
  )
  
  // Save analysis to database
  const dynamics: RelationshipDynamics = {
    relationshipId,
    userAId: relationship.user_a_id,
    userBId: relationship.user_b_id,
    relationshipType: relationship.relationship_type,
    complementaryPatterns,
    conflictPatterns,
    communicationStyle: {
      userA: communicationA,
      userB: communicationB,
      compatibility,
    },
    emotionalDynamics: {
      userADominantEmotions: emotionsA,
      userBDominantEmotions: emotionsB,
      sharedEmotionalThemes: sharedEmotions,
      emotionalPolarity,
    },
    healthScore,
    recommendations,
  }
  
  // Save detected patterns to relationship_patterns table
  await saveRelationshipPatterns(supabase, relationshipId, complementaryPatterns, conflictPatterns)
  
  return dynamics
}

function extractPatterns(summaries: any[]): string[] {
  const patterns: string[] = []
  for (const s of summaries) {
    if (s.dominant_patterns) {
      patterns.push(...(s.dominant_patterns as string[]))
    }
  }
  return [...new Set(patterns)]
}

function detectComplementaryPatterns(
  patternsA: string[],
  patternsB: string[]
): ComplementaryPattern[] {
  const detected: ComplementaryPattern[] = []
  
  for (const rule of COMPLEMENTARY_PATTERN_RULES) {
    const hasA = patternsA.includes(rule.patternA)
    const hasB = patternsB.includes(rule.patternB)
    
    // Check both directions
    if (hasA && hasB) {
      detected.push({
        patternA: rule.patternA,
        patternB: rule.patternB,
        frequency: 1,
        impact: rule.impact,
        description: rule.description_pl,
      })
    }
    
    // Check reverse
    const hasAReverse = patternsA.includes(rule.patternB)
    const hasBReverse = patternsB.includes(rule.patternA)
    
    if (hasAReverse && hasBReverse) {
      detected.push({
        patternA: rule.patternB,
        patternB: rule.patternA,
        frequency: 1,
        impact: rule.impact,
        description: rule.description_pl,
      })
    }
  }
  
  return detected
}

function detectConflictPatterns(
  patternsA: string[],
  patternsB: string[]
): ConflictPattern[] {
  const conflicts: ConflictPattern[] = []
  
  // Avoidance + Confrontation cycle
  if (
    (patternsA.includes("avoidance") && patternsB.includes("control_issues")) ||
    (patternsB.includes("avoidance") && patternsA.includes("control_issues"))
  ) {
    conflicts.push({
      trigger: "control_attempt",
      userAResponse: patternsA.includes("avoidance") ? "withdrawal" : "escalation",
      userBResponse: patternsB.includes("avoidance") ? "withdrawal" : "escalation",
      escalationRisk: "high",
      description: "Cykl kontrola-unikanie: jedna osoba próbuje kontrolować, druga się wycofuje, co prowadzi do eskalacji",
    })
  }
  
  // Criticism + Defensiveness
  if (
    (patternsA.includes("perfectionism") && patternsB.includes("shame_core")) ||
    (patternsB.includes("perfectionism") && patternsA.includes("shame_core"))
  ) {
    conflicts.push({
      trigger: "perceived_criticism",
      userAResponse: patternsA.includes("perfectionism") ? "criticism" : "shame_reaction",
      userBResponse: patternsB.includes("perfectionism") ? "criticism" : "shame_reaction",
      escalationRisk: "medium",
      description: "Perfekcjonizm jednej osoby uruchamia wstyd u drugiej, co może prowadzić do konfliktów",
    })
  }
  
  return conflicts
}

function inferCommunicationStyle(patterns: string[]): CommunicationStyle {
  if (patterns.includes("avoidance") || patterns.includes("emotional_suppression")) {
    return "avoidant"
  }
  if (patterns.includes("people_pleasing")) {
    return "passive"
  }
  if (patterns.includes("control_issues")) {
    return "aggressive"
  }
  if (patterns.includes("relationship_anxiety")) {
    return "anxious"
  }
  if (patterns.includes("self_criticism") && patterns.includes("people_pleasing")) {
    return "passive_aggressive"
  }
  return "secure"
}

function calculateCompatibility(styleA: CommunicationStyle, styleB: CommunicationStyle): number {
  const COMPATIBILITY_MATRIX: Record<string, Record<string, number>> = {
    secure: { secure: 95, assertive: 90, passive: 70, aggressive: 50, avoidant: 60, anxious: 65, passive_aggressive: 55 },
    assertive: { secure: 90, assertive: 85, passive: 60, aggressive: 40, avoidant: 50, anxious: 55, passive_aggressive: 45 },
    passive: { secure: 70, assertive: 60, passive: 50, aggressive: 30, avoidant: 45, anxious: 55, passive_aggressive: 35 },
    aggressive: { secure: 50, assertive: 40, passive: 30, aggressive: 20, avoidant: 25, anxious: 30, passive_aggressive: 35 },
    avoidant: { secure: 60, assertive: 50, passive: 45, aggressive: 25, avoidant: 40, anxious: 35, passive_aggressive: 30 },
    anxious: { secure: 65, assertive: 55, passive: 55, aggressive: 30, avoidant: 35, anxious: 45, passive_aggressive: 40 },
    passive_aggressive: { secure: 55, assertive: 45, passive: 35, aggressive: 35, avoidant: 30, anxious: 40, passive_aggressive: 25 },
  }
  
  return COMPATIBILITY_MATRIX[styleA]?.[styleB] || 50
}

function extractDominantEmotions(summaries: any[]): string[] {
  const emotionCounts: Record<string, number> = {}
  
  for (const s of summaries) {
    if (s.dominant_emotions) {
      for (const e of s.dominant_emotions as string[]) {
        emotionCounts[e] = (emotionCounts[e] || 0) + 1
      }
    }
  }
  
  return Object.entries(emotionCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([emotion]) => emotion)
}

function determineEmotionalPolarity(
  emotionsA: string[],
  emotionsB: string[]
): "aligned" | "complementary" | "conflicting" {
  const shared = emotionsA.filter(e => emotionsB.includes(e))
  const sharedRatio = shared.length / Math.max(emotionsA.length, emotionsB.length, 1)
  
  if (sharedRatio > 0.5) return "aligned"
  if (sharedRatio > 0.2) return "complementary"
  return "conflicting"
}

function calculateHealthScore(
  complementary: ComplementaryPattern[],
  conflicts: ConflictPattern[],
  compatibility: number,
  polarity: "aligned" | "complementary" | "conflicting"
): number {
  let score = compatibility
  
  // Deduct for negative complementary patterns
  for (const p of complementary) {
    if (p.impact === "negative") score -= 10
    if (p.impact === "positive") score += 5
  }
  
  // Deduct for conflict patterns
  for (const c of conflicts) {
    if (c.escalationRisk === "high") score -= 15
    if (c.escalationRisk === "medium") score -= 10
    if (c.escalationRisk === "low") score -= 5
  }
  
  // Adjust for emotional polarity
  if (polarity === "aligned") score += 10
  if (polarity === "conflicting") score -= 10
  
  return Math.max(0, Math.min(100, score))
}

function generateRecommendations(
  complementary: ComplementaryPattern[],
  conflicts: ConflictPattern[],
  styleA: CommunicationStyle,
  styleB: CommunicationStyle,
  healthScore: number
): TherapyRecommendation[] {
  const recommendations: TherapyRecommendation[] = []
  
  // Critical recommendations
  if (healthScore < 40) {
    recommendations.push({
      priority: "high",
      area: "general",
      recommendation_pl: "Relacja wymaga pilnej interwencji. Rozważ intensywną terapię par.",
      recommendation_en: "Relationship requires urgent intervention. Consider intensive couples therapy.",
    })
  }
  
  // Communication style recommendations
  if (styleA === "avoidant" || styleB === "avoidant") {
    recommendations.push({
      priority: "medium",
      area: "communication",
      recommendation_pl: "Pracuj nad bezpieczną przestrzenią do wyrażania emocji bez unikania.",
      recommendation_en: "Work on creating safe space for emotional expression without avoidance.",
      exercises: ["scheduled_check_ins", "emotion_journaling", "gradual_exposure"],
    })
  }
  
  if (styleA === "anxious" || styleB === "anxious") {
    recommendations.push({
      priority: "medium",
      area: "attachment",
      recommendation_pl: "Buduj poczucie bezpieczeństwa w relacji poprzez przewidywalność i konsekwencję.",
      recommendation_en: "Build security in relationship through predictability and consistency.",
      exercises: ["reassurance_rituals", "clear_communication", "boundary_setting"],
    })
  }
  
  // Pattern-specific recommendations
  for (const c of conflicts) {
    if (c.escalationRisk === "high") {
      recommendations.push({
        priority: "high",
        area: "conflict_resolution",
        recommendation_pl: `Przerwij cykl: ${c.description}. Wprowadź technikę "time-out" i zasady fair play w konflikcie.`,
        recommendation_en: `Break the cycle: ${c.description}. Introduce "time-out" technique and fair fighting rules.`,
        exercises: ["timeout_protocol", "fair_fighting_rules", "repair_attempts"],
      })
    }
  }
  
  return recommendations.slice(0, 5)
}

async function saveRelationshipPatterns(
  supabase: any,
  relationshipId: string,
  complementary: ComplementaryPattern[],
  conflicts: ConflictPattern[]
) {
  // Save complementary patterns
  for (const p of complementary) {
    await supabase
      .from("relationship_patterns")
      .upsert({
        relationship_id: relationshipId,
        pattern_type: `complementary_${p.patternA}_${p.patternB}`,
        description: p.description,
        severity: p.impact === "negative" ? "medium" : "low",
        first_detected: new Date().toISOString(),
        occurrences: p.frequency,
      }, { onConflict: "relationship_id,pattern_type" })
  }
  
  // Save conflict patterns
  for (const c of conflicts) {
    await supabase
      .from("relationship_patterns")
      .upsert({
        relationship_id: relationshipId,
        pattern_type: `conflict_${c.trigger}`,
        description: c.description,
        severity: c.escalationRisk,
        first_detected: new Date().toISOString(),
        occurrences: 1,
      }, { onConflict: "relationship_id,pattern_type" })
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// CONTEXT INJECTION FOR RELATIONSHIP SESSIONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function buildRelationshipContextForSession(
  dynamics: RelationshipDynamics,
  currentUserId: string,
  lang: "pl" | "en"
): string {
  const isUserA = currentUserId === dynamics.userAId
  const partnerStyle = isUserA 
    ? dynamics.communicationStyle.userB 
    : dynamics.communicationStyle.userA
  
  const lines: string[] = []
  
  if (lang === "pl") {
    lines.push("=== KONTEKST RELACJI (v933) ===")
    lines.push("")
    lines.push(`Typ relacji: ${dynamics.relationshipType}`)
    lines.push(`Zdrowie relacji: ${dynamics.healthScore}/100`)
    lines.push(`Styl komunikacji partnera: ${partnerStyle}`)
    lines.push(`Polarność emocjonalna: ${dynamics.emotionalDynamics.emotionalPolarity}`)
    
    if (dynamics.complementaryPatterns.length > 0) {
      lines.push("")
      lines.push("Wzorce komplementarne do uwzględnienia:")
      for (const p of dynamics.complementaryPatterns.slice(0, 2)) {
        lines.push(`- ${p.description}`)
      }
    }
    
    if (dynamics.conflictPatterns.length > 0) {
      lines.push("")
      lines.push("OSTRZEŻENIE — wykryte wzorce konfliktowe:")
      for (const c of dynamics.conflictPatterns.slice(0, 2)) {
        lines.push(`- ${c.description}`)
      }
    }
    
    if (dynamics.recommendations.length > 0) {
      lines.push("")
      lines.push("Priorytetowe rekomendacje:")
      for (const r of dynamics.recommendations.filter(r => r.priority === "high").slice(0, 2)) {
        lines.push(`- ${r.recommendation_pl}`)
      }
    }
  } else {
    lines.push("=== RELATIONSHIP CONTEXT (v933) ===")
    lines.push("")
    lines.push(`Relationship type: ${dynamics.relationshipType}`)
    lines.push(`Relationship health: ${dynamics.healthScore}/100`)
    lines.push(`Partner communication style: ${partnerStyle}`)
    lines.push(`Emotional polarity: ${dynamics.emotionalDynamics.emotionalPolarity}`)
    
    if (dynamics.complementaryPatterns.length > 0) {
      lines.push("")
      lines.push("Complementary patterns to consider:")
      for (const p of dynamics.complementaryPatterns.slice(0, 2)) {
        lines.push(`- ${p.description}`)
      }
    }
    
    if (dynamics.conflictPatterns.length > 0) {
      lines.push("")
      lines.push("WARNING — detected conflict patterns:")
      for (const c of dynamics.conflictPatterns.slice(0, 2)) {
        lines.push(`- ${c.description}`)
      }
    }
    
    if (dynamics.recommendations.length > 0) {
      lines.push("")
      lines.push("Priority recommendations:")
      for (const r of dynamics.recommendations.filter(r => r.priority === "high").slice(0, 2)) {
        lines.push(`- ${r.recommendation_en}`)
      }
    }
  }
  
  return lines.join("\n")
}
