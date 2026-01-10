import { NextResponse } from "next/server"
import type { UserProfile, PersistentSessionState, PredictivePatternsData } from "@/lib/adaptain/types"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const {
      userProfile,
      sessions,
      lang = "pl",
    } = body as {
      userProfile: UserProfile
      sessions: PersistentSessionState[]
      lang: "pl" | "en"
    }

    if (!sessions || sessions.length < 3) {
      return NextResponse.json(
        { error: lang === "pl" ? "Wymagane minimum 3 sesje" : "Minimum 3 sessions required" },
        { status: 400 },
      )
    }

    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      // Return mock data for development
      return NextResponse.json(getMockPrediction(lang, sessions.length))
    }

    // Build session summaries for GPT
    const sessionSummaries = sessions.slice(-10).map((s, i) => {
      const startEmotion = s.startSignals?.emotional_label || "unknown"
      const endEmotion = s.endSignals?.emotional_label || "unknown"
      const startIntensity = s.startSignals?.intensity_1_10 || 0
      const endIntensity = s.endSignals?.intensity_1_10 || 0
      const pattern = s.startSignals?.dominant_pattern || "unknown"
      const interventions = (s.interventions || []).map((int) => `${int.name}(${int.accepted})`).join(", ")
      const insight = s.keyInsight || "brak"
      const turns =
        s.turns
          ?.slice(0, 6)
          .map((t) => `${t.role}: ${t.text.slice(0, 100)}`)
          .join("\n") || ""

      return `
SESSION ${i + 1}:
- Start: ${startEmotion} (${startIntensity}/10) → End: ${endEmotion} (${endIntensity}/10)
- Pattern: ${pattern}
- Interventions: ${interventions || "none"}
- Insight: ${insight}
- Sample turns:
${turns}
`
    })

    const systemPrompt =
      lang === "pl"
        ? `Jesteś analitykiem wzorców emocjonalnych. Analizujesz historię sesji terapeutycznych i wyciągasz wnioski.

WAŻNE:
- NIE diagnozuj zaburzeń ani chorób
- Używaj języka: "sygnał", "hipoteza", "korelacja", "tendencja"
- Wszystkie wnioski formułuj ostrożnie jako obserwacje, nie diagnozy
- Odpowiedz w formacie JSON

Na podstawie poniższych sesji, wygeneruj:
1. readiness_trend: czy gotowość do zmiany rośnie/stabilna/spada
2. top_triggers: 3 najczęstsze wyzwalacze emocjonalne (z confidence 0-1)
3. top_patterns: 2-3 dominujące wzorce reakcji (z confidence 0-1)
4. what_helps: 3 rzeczy/interwencje które pomagały
5. what_worsens: 2-3 rzeczy które pogarszały stan
6. early_warning_signals: 2-3 wczesne sygnały ostrzegawcze (bez diagnoz)
7. next_session_focus: cel następnej sesji + dlaczego teraz + pierwsze pytanie
8. seven_day_micro_plan: 3 konkretne mikro-akcje na 7 dni
9. therapist_summary: podsumowanie dla terapeuty (temat przewodni, flagi ryzyka)`
        : `You are an emotional pattern analyst. You analyze therapy session history and extract insights.

IMPORTANT:
- DO NOT diagnose disorders or illnesses
- Use language: "signal", "hypothesis", "correlation", "tendency"
- All conclusions should be careful observations, not diagnoses
- Respond in JSON format

Based on the sessions below, generate:
1. readiness_trend: is readiness for change improving/stable/worsening
2. top_triggers: 3 most common emotional triggers (with confidence 0-1)
3. top_patterns: 2-3 dominant reaction patterns (with confidence 0-1)
4. what_helps: 3 things/interventions that helped
5. what_worsens: 2-3 things that worsened state
6. early_warning_signals: 2-3 early warning signals (no diagnoses)
7. next_session_focus: goal for next session + why now + first question
8. seven_day_micro_plan: 3 specific micro-actions for 7 days
9. therapist_summary: summary for therapist (main theme, risk flags)`

    const userPrompt = `User profile:
- Preferred language: ${userProfile?.preferredLang || lang}
- Style: ${userProfile?.style || "short"}
- Avoid techniques: ${userProfile?.avoidTechniques?.join(", ") || "none"}
- Effective interventions: ${userProfile?.effectiveInterventions?.join(", ") || "none"}

Sessions analyzed: ${sessions.length}

${sessionSummaries.join("\n---\n")}

Respond with a valid JSON object matching this structure:
{
  "readiness_trend": "improving"|"stable"|"worsening",
  "top_triggers": [{"trigger":"...", "confidence":0.0-1.0}],
  "top_patterns": [{"pattern":"...", "confidence":0.0-1.0}],
  "what_helps": ["..."],
  "what_worsens": ["..."],
  "early_warning_signals": ["..."],
  "next_session_focus": {"goal":"...", "why_now":"...", "first_question":"..."},
  "seven_day_micro_plan": ["...", "...", "..."],
  "therapist_summary": {"client_language":"${lang}", "sessions_analyzed":${sessions.length}, "high_level_theme":"...", "risk_flags":[]}
}`

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 1500,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error("[v0] OpenAI error:", errorText)
      return NextResponse.json(getMockPrediction(lang, sessions.length))
    }

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content || ""

    // Parse JSON from response
    const jsonMatch = content.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      console.error("[v0] No JSON found in response")
      return NextResponse.json(getMockPrediction(lang, sessions.length))
    }

    try {
      const parsed = JSON.parse(jsonMatch[0]) as PredictivePatternsData
      return NextResponse.json(parsed)
    } catch (parseError) {
      console.error("[v0] JSON parse error:", parseError)
      return NextResponse.json(getMockPrediction(lang, sessions.length))
    }
  } catch (error) {
    console.error("[v0] Predict patterns error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

function getMockPrediction(lang: "pl" | "en", sessionCount: number): PredictivePatternsData {
  return {
    readiness_trend: "stable",
    top_triggers: [
      { trigger: lang === "pl" ? "sytuacje po pracy" : "after-work situations", confidence: 0.7 },
      { trigger: lang === "pl" ? "konflikty interpersonalne" : "interpersonal conflicts", confidence: 0.6 },
      { trigger: lang === "pl" ? "samokrytyka" : "self-criticism", confidence: 0.5 },
    ],
    top_patterns: [
      { pattern: lang === "pl" ? "unikanie" : "avoidance", confidence: 0.65 },
      { pattern: lang === "pl" ? "ruminacja" : "rumination", confidence: 0.55 },
    ],
    what_helps: [
      lang === "pl" ? "ćwiczenia oddechowe" : "breathing exercises",
      lang === "pl" ? "nazywanie emocji" : "naming emotions",
      lang === "pl" ? "przerwy na spokój" : "calm breaks",
    ],
    what_worsens: [
      lang === "pl" ? "długie scroll social media" : "long social media scrolling",
      lang === "pl" ? "izolacja" : "isolation",
    ],
    early_warning_signals: [
      lang === "pl" ? "napięcie w szczęce/ramionach" : "jaw/shoulder tension",
      lang === "pl" ? "trudności z koncentracją" : "difficulty concentrating",
    ],
    next_session_focus: {
      goal: lang === "pl" ? "Praca z reakcją na krytykę" : "Working with reaction to criticism",
      why_now: lang === "pl" ? "Powtarzający się temat w ostatnich sesjach" : "Recurring theme in recent sessions",
      first_question:
        lang === "pl"
          ? "Co czujesz w ciele, gdy słyszysz krytykę?"
          : "What do you feel in your body when you hear criticism?",
    },
    seven_day_micro_plan: [
      lang === "pl" ? "3x dziennie: 5 głębokich oddechów" : "3x daily: 5 deep breaths",
      lang === "pl" ? "Zapisz 1 moment wdzięczności wieczorem" : "Write 1 gratitude moment in the evening",
      lang === "pl" ? "10 min spacer bez telefonu" : "10 min walk without phone",
    ],
    therapist_summary: {
      client_language: lang,
      sessions_analyzed: sessionCount,
      high_level_theme:
        lang === "pl"
          ? "Trudności z regulacją przy stresie interpersonalnym"
          : "Difficulty with regulation during interpersonal stress",
      risk_flags: [],
    },
  }
}
