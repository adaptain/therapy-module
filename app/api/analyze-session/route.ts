import { type NextRequest, NextResponse } from "next/server"
import type { SessionTurn, GptSignals, PersistentInterventionRecord } from "@/lib/adaptain/types"

const OPENAI_API_KEY = process.env.OPENAI_API_KEY

interface BreakthroughInput {
  id: string
  insightLevel?: number
  coreInsight?: string
  keywords?: string[]
  timestamp?: number
  breakthroughType?: string
  confidence?: number
}

interface AnalyzeSessionInput {
  turns: SessionTurn[]
  startSignals?: GptSignals
  endSignals?: GptSignals
  interventions?: PersistentInterventionRecord[]
  lang: "pl" | "en"
  breakthroughs?: BreakthroughInput[]
}

function getKeyInsightFromBreakthroughs(
  breakthroughs: BreakthroughInput[] | undefined,
  lang: "pl" | "en",
): { keyInsight: string | null; insightLevel: number | null; keywords: string[] } {
  if (!breakthroughs || breakthroughs.length === 0) {
    return { keyInsight: null, insightLevel: null, keywords: [] }
  }

  // Find breakthroughs with insightLevel >= 2, sorted by level descending
  const qualifiedBreakthroughs = breakthroughs
    .filter((b) => (b.insightLevel ?? 0) >= 2)
    .sort((a, b) => (b.insightLevel ?? 0) - (a.insightLevel ?? 0))

  // Take the last one (most recent) with highest level
  const bestBreakthrough =
    qualifiedBreakthroughs.length > 0 ? qualifiedBreakthroughs[qualifiedBreakthroughs.length - 1] : null

  if (!bestBreakthrough || !bestBreakthrough.coreInsight) {
    return { keyInsight: null, insightLevel: null, keywords: [] }
  }

  return {
    keyInsight: bestBreakthrough.coreInsight,
    insightLevel: bestBreakthrough.insightLevel ?? null,
    keywords: bestBreakthrough.keywords ?? [],
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    const { turns, transcript, startSignals, endSignals, interventions, lang, language, breakthroughs } = body
    const effectiveLang = lang || language || "pl"

    // Convert old format to new if needed
    const effectiveTurns: SessionTurn[] =
      turns ||
      (transcript
        ? transcript.map((t: { role: string; content: string }, i: number) => ({
            id: `t-${i}`,
            role: t.role as "user" | "assistant",
            text: t.content,
            ts: Date.now(),
            lang: effectiveLang,
            source: "text" as const,
          }))
        : [])

    if (!effectiveTurns || effectiveTurns.length === 0) {
      return NextResponse.json({ error: "No transcript provided" }, { status: 400 })
    }

    const breakthroughInsight = getKeyInsightFromBreakthroughs(breakthroughs, effectiveLang)

    if (!OPENAI_API_KEY) {
      // Return mock data if no API key, but use breakthrough insight if available
      const mockReport = getMockReport(effectiveLang)
      if (breakthroughInsight.keyInsight) {
        mockReport.key_insight = breakthroughInsight.keyInsight
        mockReport.insight_level = breakthroughInsight.insightLevel
        mockReport.insight_keywords = breakthroughInsight.keywords
      }
      mockReport.breakthroughs = breakthroughs || []
      return NextResponse.json(mockReport)
    }

    // ... existing code for formattedTranscript, interventionsContext, signalsContext ...

    // Format transcript for analysis
    const formattedTranscript = effectiveTurns
      .map((turn: SessionTurn) => `${turn.role.toUpperCase()}: ${turn.text}`)
      .join("\n\n")

    // Format interventions if provided
    const interventionsContext =
      interventions && interventions.length > 0
        ? `\n\nINTERWENCJE W SESJI:\n${interventions
            .map(
              (i: PersistentInterventionRecord) =>
                `- ${i.name} (${i.category}): ${i.accepted === "yes" ? "przyjęta" : i.accepted === "no" ? "odrzucona" : "częściowo"}`,
            )
            .join("\n")}`
        : ""

    // Format signals context
    const signalsContext =
      startSignals || endSignals
        ? `\n\nSYGNAŁY:\n${startSignals ? `Start: emocja=${startSignals.emotional_label}, intensywność=${startSignals.intensity_1_10}, uk.nerwowy=${startSignals.nervous_system}` : ""}${endSignals ? `\nKoniec: emocja=${endSignals.emotional_label}, intensywność=${endSignals.intensity_1_10}, uk.nerwowy=${endSignals.nervous_system}` : ""}`
        : ""

    const breakthroughContext = breakthroughInsight.keyInsight
      ? "" // Skip GPT key_insight extraction if we have breakthrough data
      : breakthroughs && breakthroughs.length > 0
        ? `\n\nZAPISANE MOMENTY WGLĄDU:\n${breakthroughs
            .map((b: BreakthroughInput) => `- [Level ${b.insightLevel}] ${b.coreInsight}`)
            .join("\n")}`
        : ""

    const systemPrompt =
      effectiveLang === "pl"
        ? `Jesteś ekspertem od analizy sesji terapeutycznych w systemie Adaptain. Przeanalizuj transkrypcję i wyodrębnij szczegółowy raport.

WAŻNE: Używaj języka "sygnał" i "hipoteza" zamiast diagnozy. Nie stawiaj diagnoz medycznych.

Na podstawie FAKTYCZNEJ treści rozmowy, wyodrębnij:

1. summary_3_sentences: 3 zdania podsumowujące co faktycznie się wydarzyło w sesji
2. start_state: stan na początku (emotion, intensity 1-10, nervous_system)
3. end_state: stan na końcu (emotion, intensity 1-10, nervous_system)
4. top_factors: 3 główne czynniki wpływające na stan użytkownika (cytaty lub parafrazy)
5. key_insight: jeden kluczowy wgląd użytkownika (jeśli wystąpił)${breakthroughInsight.keyInsight ? " - POMIŃ TO POLE, zostanie uzupełnione automatycznie" : ""}
6. maintaining_pattern: wzorzec podtrzymujący trudność (np. unikanie, ruminacja)
7. need_or_value: główna potrzeba lub wartość użytkownika widoczna w sesji
8. what_helped: lista tego co pomogło (techniki, słowa, momenty)
9. what_worsened: lista tego co pogorszyło lub nie zadziałało
10. next_24h_plan: 1-3 mikro-kroki na następne 24h
11. next_step_one: jeden konkretny następny krok
12. risk_flags: sygnały wymagające uwagi (puste jeśli brak)

Odpowiedz TYLKO w formacie JSON. Bazuj WYŁĄCZNIE na tym co użytkownik faktycznie powiedział.`
        : `You are an expert in therapeutic session analysis for the Adaptain system. Analyze the transcript and extract a detailed report.

IMPORTANT: Use language like "signal" and "hypothesis" instead of diagnosis. Do not make medical diagnoses.

Based on the ACTUAL conversation content, extract:

1. summary_3_sentences: 3 sentences summarizing what actually happened
2. start_state: state at start (emotion, intensity 1-10, nervous_system)
3. end_state: state at end (emotion, intensity 1-10, nervous_system)
4. top_factors: 3 main factors affecting user's state (quotes or paraphrases)
5. key_insight: one key insight from user (if occurred)${breakthroughInsight.keyInsight ? " - SKIP THIS FIELD, will be auto-filled" : ""}
6. maintaining_pattern: pattern maintaining difficulty (e.g., avoidance, rumination)
7. need_or_value: main need or value visible in session
8. what_helped: list of what helped (techniques, words, moments)
9. what_worsened: list of what worsened or didn't work
10. next_24h_plan: 1-3 micro-steps for next 24h
11. next_step_one: one concrete next step
12. risk_flags: signals requiring attention (empty if none)

Respond ONLY in JSON format. Base ONLY on what the user actually said.`

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: `TRANSKRYPCJA SESJI:\n\n${formattedTranscript}${interventionsContext}${signalsContext}${breakthroughContext}`,
          },
        ],
        temperature: 0.3,
        max_tokens: 1200,
      }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      console.error("[v0] OpenAI API error:", errorData)
      throw new Error("Failed to analyze session")
    }

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content || ""

    // Parse JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      throw new Error("Failed to parse analysis response")
    }

    const analysis = JSON.parse(jsonMatch[0])

    const report = {
      summary_3_sentences: analysis.summary_3_sentences || "",
      start_state: analysis.start_state || { emotion: "unknown", intensity: 5, nervous_system: "unknown" },
      end_state: analysis.end_state || { emotion: "unknown", intensity: 5, nervous_system: "unknown" },
      top_factors: Array.isArray(analysis.top_factors) ? analysis.top_factors : [],
      key_insight: breakthroughInsight.keyInsight || analysis.key_insight || null,
      insight_level: breakthroughInsight.insightLevel,
      insight_keywords: breakthroughInsight.keywords,
      maintaining_pattern: analysis.maintaining_pattern || null,
      need_or_value: analysis.need_or_value || null,
      what_helped: Array.isArray(analysis.what_helped) ? analysis.what_helped : [],
      what_worsened: Array.isArray(analysis.what_worsened) ? analysis.what_worsened : [],
      next_24h_plan: Array.isArray(analysis.next_24h_plan) ? analysis.next_24h_plan : [],
      next_step_one: analysis.next_step_one || null,
      risk_flags: Array.isArray(analysis.risk_flags) ? analysis.risk_flags : [],
      breakthroughs: breakthroughs || [],
    }

    return NextResponse.json(report)
  } catch (error) {
    console.error("[v0] Session analysis error:", error)
    return NextResponse.json({ error: error instanceof Error ? error.message : "Analysis failed" }, { status: 500 })
  }
}

function getMockReport(lang: "pl" | "en"): Record<string, unknown> {
  return {
    summary_3_sentences:
      lang === "pl"
        ? "Sesja rozpoczęła się od eksploracji obecnego stanu emocjonalnego. Użytkownik zidentyfikował napięcie w ciele. Zakończyliśmy ćwiczeniem uziemiającym."
        : "The session started with exploring the current emotional state. The user identified tension in the body. We ended with a grounding exercise.",
    start_state: { emotion: lang === "pl" ? "napięty" : "tense", intensity: 6, nervous_system: "dysregulated" },
    end_state: { emotion: lang === "pl" ? "spokojniejszy" : "calmer", intensity: 4, nervous_system: "regulated" },
    top_factors: [
      lang === "pl" ? "Presja w pracy" : "Work pressure",
      lang === "pl" ? "Brak snu" : "Lack of sleep",
      lang === "pl" ? "Napięcie w relacji" : "Relationship tension",
    ],
    key_insight:
      lang === "pl"
        ? "Rozpoznanie, że napięcie pojawia się przed trudnymi rozmowami"
        : "Recognition that tension appears before difficult conversations",
    insight_level: null,
    insight_keywords: [],
    maintaining_pattern: lang === "pl" ? "Unikanie konfrontacji" : "Avoiding confrontation",
    need_or_value: lang === "pl" ? "Potrzeba bezpieczeństwa" : "Need for safety",
    what_helped: [
      lang === "pl" ? "Uziemienie przez stopy" : "Grounding through feet",
      lang === "pl" ? "Nazywanie emocji" : "Naming emotions",
    ],
    what_worsened: [],
    next_24h_plan: [
      lang === "pl" ? "3 minuty oddychania rano" : "3 minutes of breathing in the morning",
      lang === "pl" ? "Zauważyć moment napięcia" : "Notice moment of tension",
    ],
    next_step_one:
      lang === "pl"
        ? "Jutro rano: 3 głębokie oddechy przed wstaniem z łóżka"
        : "Tomorrow morning: 3 deep breaths before getting out of bed",
    risk_flags: [],
    breakthroughs: [],
  }
}
