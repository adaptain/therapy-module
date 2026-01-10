/**
 * NarrativeEngine
 * Groups insights by semantic theme and builds narrative arcs
 * for more coherent therapeutic reflections
 */

import type { Insight, InsightCategory } from "./insight"
import { detectCausalLinks, type CausalLink } from "./session-memory"
import { TherapeuticKnowledgeBase, THERAPEUTIC_PATTERNS } from "./therapeutic-knowledge-base"

// ============================================================================
// TYPES
// ============================================================================

export type NarrativeArc = "beginning" | "rising" | "climax" | "resolution"

export interface NarrativeThread {
  id: string
  theme: string
  themeName: string
  arc: NarrativeArc
  insights: Insight[]
  causalLinks: CausalLink[]
  summary: string
  emotionalProgression: string[]
}

export interface SemanticGroup {
  theme: string
  insights: Insight[]
  dominantCategory: InsightCategory
  averageDepth: number
}

// ============================================================================
// SEMANTIC GROUPING
// ============================================================================

/**
 * Group insights by semantic theme
 */
export function groupBySemanticTheme(insights: Insight[]): SemanticGroup[] {
  const themeMap = new Map<string, Insight[]>()

  for (const insight of insights) {
    const text = insight.userText.toLowerCase()
    const matched = TherapeuticKnowledgeBase.matchInsight(text)

    // Use first matched theme, or "general" if none
    const theme = matched.themes[0] || "general"

    if (!themeMap.has(theme)) {
      themeMap.set(theme, [])
    }
    themeMap.get(theme)!.push(insight)
  }

  // Convert to SemanticGroup array
  const groups: SemanticGroup[] = []

  for (const [theme, themeInsights] of themeMap) {
    // Calculate dominant category
    const categoryCounts: Record<InsightCategory, number> = {
      cognitive: 0,
      emotional: 0,
      somatic: 0,
    }

    for (const i of themeInsights) {
      categoryCounts[i.category]++
    }

    let dominantCategory: InsightCategory = "cognitive"
    let maxCount = 0
    for (const [cat, count] of Object.entries(categoryCounts)) {
      if (count > maxCount) {
        maxCount = count
        dominantCategory = cat as InsightCategory
      }
    }

    // Calculate average depth
    const totalDepth = themeInsights.reduce((sum, i) => sum + i.depth, 0)
    const averageDepth = themeInsights.length > 0 ? totalDepth / themeInsights.length : 1

    groups.push({
      theme,
      insights: themeInsights,
      dominantCategory,
      averageDepth,
    })
  }

  return groups.sort((a, b) => b.insights.length - a.insights.length)
}

// ============================================================================
// NARRATIVE ARC DETECTION
// ============================================================================

/**
 * Detect narrative arc based on insight progression
 */
function detectArc(insights: Insight[]): NarrativeArc {
  if (insights.length === 0) return "beginning"
  if (insights.length === 1) return "beginning"

  const depths = insights.map((i) => i.depth)
  const lastDepth = depths[depths.length - 1]
  const maxDepth = Math.max(...depths)

  // Check for resolution (integration present)
  if (lastDepth === 5) return "resolution"

  // Check for climax (peak insight reached)
  if (maxDepth >= 4 && lastDepth === maxDepth) return "climax"

  // Check for rising (progressive deepening)
  const isRising = depths.slice(1).every((d, i) => d >= depths[i])
  if (isRising && depths.length >= 2) return "rising"

  return "beginning"
}

/**
 * Extract emotional progression from insights
 */
function extractEmotionalProgression(insights: Insight[]): string[] {
  const emotions: string[] = []

  for (const insight of insights) {
    const matched = TherapeuticKnowledgeBase.matchInsight(insight.userText)
    if (matched.emotions.length > 0) {
      emotions.push(matched.emotions[0])
    }
  }

  return [...new Set(emotions)]
}

// ============================================================================
// NARRATIVE THREAD BUILDER
// ============================================================================

/**
 * Build narrative threads from insights
 * Groups semantically and detects story arcs
 */
export function buildNarrativeThreads(insights: Insight[]): NarrativeThread[] {
  const groups = groupBySemanticTheme(insights)
  const threads: NarrativeThread[] = []

  for (const group of groups) {
    // Sort by timestamp
    const sorted = [...group.insights].sort((a, b) => a.timestamp - b.timestamp)

    // Detect causal links within group
    const causalLinks = detectCausalLinks(sorted)

    // Detect arc
    const arc = detectArc(sorted)

    // Get theme name
    const pattern = THERAPEUTIC_PATTERNS.find((p) => p.id === group.theme)
    const themeName = pattern?.name || "Ogólne spostrzeżenia"

    // Extract emotional progression
    const emotionalProgression = extractEmotionalProgression(sorted)

    // Generate summary based on arc
    const summary = generateThreadSummary(group, arc, emotionalProgression)

    threads.push({
      id: `thread-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      theme: group.theme,
      themeName,
      arc,
      insights: sorted,
      causalLinks,
      summary,
      emotionalProgression,
    })
  }

  return threads.sort((a, b) => b.insights.length - a.insights.length)
}

/**
 * Generate summary for a narrative thread
 */
function generateThreadSummary(group: SemanticGroup, arc: NarrativeArc, emotions: string[]): string {
  const pattern = THERAPEUTIC_PATTERNS.find((p) => p.id === group.theme)

  // Arc-specific templates
  const arcTemplates: Record<NarrativeArc, { pl: string; en: string }> = {
    beginning: {
      pl: "Zaczynasz dostrzegać coś ważnego w obszarze {theme}.",
      en: "You're starting to notice something important in the area of {theme}.",
    },
    rising: {
      pl: "Twoje zrozumienie {theme} się pogłębia – każde spostrzeżenie prowadzi do kolejnego.",
      en: "Your understanding of {theme} is deepening – each insight leads to the next.",
    },
    climax: {
      pl: "Dotarłeś do kluczowego momentu w eksploracji {theme}.",
      en: "You've reached a key moment in exploring {theme}.",
    },
    resolution: {
      pl: "Integrujesz nowe zrozumienie {theme} – to moment prawdziwej transformacji.",
      en: "You're integrating a new understanding of {theme} – this is a moment of true transformation.",
    },
  }

  const template = arcTemplates[arc]
  const themeName = pattern?.name || group.theme

  let summary = template.pl.replace("{theme}", themeName.toLowerCase())

  // Add emotional context if available
  if (emotions.length > 0) {
    summary += ` Towarzyszą Ci emocje: ${emotions.slice(0, 3).join(", ")}.`
  }

  return summary
}

// ============================================================================
// NARRATIVE-BASED REFLECTION
// ============================================================================

/**
 * Generate reflection based on narrative threads
 */
export function generateNarrativeReflection(threads: NarrativeThread[], language: "pl" | "en" = "pl"): string {
  if (threads.length === 0) return ""

  // Find thread with highest resolution potential
  const primaryThread = threads.find((t) => t.arc === "resolution" || t.arc === "climax") || threads[0]

  let reflection = primaryThread.summary

  // If multiple threads, connect them
  if (threads.length > 1) {
    const secondaryThemes = threads
      .slice(1, 3)
      .map((t) => t.themeName.toLowerCase())
      .join(" i ")

    if (language === "pl") {
      reflection += ` To może łączyć się z tym, co zauważasz w obszarze ${secondaryThemes}.`
    } else {
      reflection += ` This may connect with what you're noticing in the area of ${secondaryThemes}.`
    }
  }

  // Add causal chain awareness
  const totalCausalLinks = threads.reduce((sum, t) => sum + t.causalLinks.length, 0)
  if (totalCausalLinks >= 2) {
    if (language === "pl") {
      reflection += " Widzisz, jak jedno prowadzi do drugiego – to głębokie zrozumienie."
    } else {
      reflection += " You see how one leads to another – this is deep understanding."
    }
  }

  return reflection
}
