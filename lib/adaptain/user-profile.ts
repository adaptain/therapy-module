/**
 * v906: User Profile Building
 * Builds a therapeutic profile based on aggregated session data
 */

import { getPreviousSessionSummaries, type SessionSummaryData } from "./cross-session-storage"

export interface UserTherapeuticProfile {
  userId: string
  // Emotional patterns
  dominantEmotions: string[]
  emotionFrequency: Record<string, number>
  // Cognitive patterns
  cognitiveDistortions: string[]
  recurringPatterns: string[]
  // Behavioral patterns
  reactionStyles: ("avoidant" | "confronting" | "rationalizing" | "emotional")[]
  // Therapeutic progress
  coreNeeds: string[]
  integrationLevel: "low" | "medium" | "high"
  totalInsights: number
  revealMomentRate: number
  // Session history
  sessionCount: number
  averageDepth: number
  commonGoals: string[]
}

/**
 * Build user therapeutic profile from session history
 */
export async function buildUserProfile(userId: string): Promise<UserTherapeuticProfile | null> {
  const summaries = await getPreviousSessionSummaries(userId, 10)
  
  if (summaries.length === 0) {
    return null
  }

  // Aggregate emotions
  const emotionFrequency: Record<string, number> = {}
  for (const s of summaries) {
    for (const e of s.dominantEmotions) {
      emotionFrequency[e] = (emotionFrequency[e] || 0) + 1
    }
  }
  const dominantEmotions = Object.entries(emotionFrequency)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([e]) => e)

  // Aggregate patterns
  const patternFrequency: Record<string, number> = {}
  for (const s of summaries) {
    for (const p of s.dominantPatterns) {
      patternFrequency[p] = (patternFrequency[p] || 0) + 1
    }
  }
  const recurringPatterns = Object.entries(patternFrequency)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([p]) => p)

  // Calculate integration level
  const totalInsights = summaries.reduce((acc, s) => acc + s.insightsCount, 0)
  const avgInsightsPerSession = totalInsights / summaries.length
  const revealCount = summaries.filter((s) => s.revealMomentReached).length
  const revealMomentRate = revealCount / summaries.length

  let integrationLevel: "low" | "medium" | "high" = "low"
  if (avgInsightsPerSession >= 3 && revealMomentRate >= 0.5) {
    integrationLevel = "high"
  } else if (avgInsightsPerSession >= 1.5 || revealMomentRate >= 0.3) {
    integrationLevel = "medium"
  }

  // Detect reaction styles from patterns
  const reactionStyles = detectReactionStyles(recurringPatterns, dominantEmotions)

  // Detect cognitive distortions from patterns
  const cognitiveDistortions = detectCognitiveDistortions(recurringPatterns)

  // Detect core needs
  const coreNeeds = detectCoreNeeds(dominantEmotions, recurringPatterns)

  // Calculate average depth
  const averageDepth =
    summaries.reduce((acc, s) => acc + s.averageDepth, 0) / summaries.length

  // Common goals
  const goalFrequency: Record<string, number> = {}
  for (const s of summaries) {
    if (s.sessionGoal) {
      goalFrequency[s.sessionGoal] = (goalFrequency[s.sessionGoal] || 0) + 1
    }
  }
  const commonGoals = Object.entries(goalFrequency)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([g]) => g)

  return {
    userId,
    dominantEmotions,
    emotionFrequency,
    cognitiveDistortions,
    recurringPatterns,
    reactionStyles,
    coreNeeds,
    integrationLevel,
    totalInsights,
    revealMomentRate,
    sessionCount: summaries.length,
    averageDepth,
    commonGoals,
  }
}

function detectReactionStyles(
  patterns: string[],
  emotions: string[]
): UserTherapeuticProfile["reactionStyles"] {
  const styles: UserTherapeuticProfile["reactionStyles"] = []

  // Avoidant
  if (
    patterns.some((p) => p.includes("unikanie") || p.includes("wycofanie")) ||
    emotions.some((e) => e.includes("lęk") || e.includes("strach"))
  ) {
    styles.push("avoidant")
  }

  // Confronting
  if (
    patterns.some((p) => p.includes("konfrontacja") || p.includes("asertyw")) ||
    emotions.some((e) => e.includes("złość") || e.includes("frustracja"))
  ) {
    styles.push("confronting")
  }

  // Rationalizing
  if (
    patterns.some((p) => p.includes("analiza") || p.includes("kontrola")) ||
    emotions.length === 0
  ) {
    styles.push("rationalizing")
  }

  // Emotional
  if (
    emotions.some(
      (e) =>
        e.includes("smutek") ||
        e.includes("rozpacz") ||
        e.includes("bezsilność")
    )
  ) {
    styles.push("emotional")
  }

  return styles.length > 0 ? styles : ["emotional"]
}

function detectCognitiveDistortions(patterns: string[]): string[] {
  const distortions: string[] = []

  const DISTORTION_MARKERS: Record<string, string[]> = {
    catastrophizing: ["katastrofizacja", "najgorsze", "koniec"],
    "black-and-white": ["wszystko albo nic", "zawsze", "nigdy"],
    "mind-reading": ["wie co myślę", "na pewno myśli"],
    personalization: ["to moja wina", "przeze mnie"],
    "should-statements": ["powinienem", "muszę", "trzeba"],
    overgeneralization: ["wszyscy", "nikt", "każdy"],
  }

  for (const [distortion, markers] of Object.entries(DISTORTION_MARKERS)) {
    if (patterns.some((p) => markers.some((m) => p.toLowerCase().includes(m)))) {
      distortions.push(distortion)
    }
  }

  return distortions
}

function detectCoreNeeds(emotions: string[], patterns: string[]): string[] {
  const needs: string[] = []

  // Safety/security
  if (
    emotions.some((e) => e.includes("lęk") || e.includes("strach")) ||
    patterns.some((p) => p.includes("kontrola") || p.includes("bezpieczeństwo"))
  ) {
    needs.push("safety")
  }

  // Connection/belonging
  if (
    emotions.some((e) => e.includes("samotność") || e.includes("odrzucenie")) ||
    patterns.some((p) => p.includes("relacje") || p.includes("bliskość"))
  ) {
    needs.push("connection")
  }

  // Autonomy
  if (
    patterns.some((p) => p.includes("kontrola") || p.includes("niezależność"))
  ) {
    needs.push("autonomy")
  }

  // Self-worth
  if (
    emotions.some((e) => e.includes("wstyd") || e.includes("wina")) ||
    patterns.some((p) => p.includes("wartość") || p.includes("akceptacja"))
  ) {
    needs.push("self-worth")
  }

  return needs
}

/**
 * Build user profile context for LLM injection
 */
export function buildUserProfileContext(profile: UserTherapeuticProfile): string {
  const lines: string[] = []
  lines.push("=== USER THERAPEUTIC PROFILE (v906) ===")
  lines.push(`Sessions analyzed: ${profile.sessionCount}`)
  lines.push(`Integration level: ${profile.integrationLevel.toUpperCase()}`)

  if (profile.dominantEmotions.length > 0) {
    lines.push(`Dominant emotions: ${profile.dominantEmotions.join(", ")}`)
  }

  if (profile.recurringPatterns.length > 0) {
    lines.push(`Recurring patterns: ${profile.recurringPatterns.join(", ")}`)
  }

  if (profile.cognitiveDistortions.length > 0) {
    lines.push(`Cognitive distortions: ${profile.cognitiveDistortions.join(", ")}`)
  }

  if (profile.coreNeeds.length > 0) {
    lines.push(`Core needs: ${profile.coreNeeds.join(", ")}`)
  }

  if (profile.reactionStyles.length > 0) {
    lines.push(`Reaction styles: ${profile.reactionStyles.join(", ")}`)
  }

  lines.push(`Reveal moment rate: ${(profile.revealMomentRate * 100).toFixed(0)}%`)
  lines.push(`Average session depth: ${profile.averageDepth.toFixed(1)}/10`)

  if (profile.commonGoals.length > 0) {
    lines.push(`Common session goals: ${profile.commonGoals.join(", ")}`)
  }

  return lines.join("\n")
}
