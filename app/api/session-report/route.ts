/**
 * v907: Session Report Generation Endpoint
 * Generates a cognitive-emotional report after session completion
 */

import { NextResponse } from "next/server"
import { saveSessionSummary, type SessionSummaryData } from "@/lib/adaptain/cross-session-storage"
import { loadSnapshot } from "@/lib/adaptain/session-snapshot-store"
import { ConversationStructureStage } from "@/lib/adaptain/session-snapshot"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const { sessionId, userId } = body

    if (!sessionId) {
      return NextResponse.json({ error: "sessionId is required" }, { status: 400 })
    }

    // Load the session snapshot
    const snapshot = await loadSnapshot(sessionId)
    
    if (!snapshot) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 })
    }

    // Extract data from snapshot
    const insights = snapshot.insights || []
    const flowControl = snapshot.flowControl
    const narrativeThread = snapshot.narrativeThreadSummary
    const dominantPatterns = snapshot.dominantPatterns || []

    // Aggregate emotions from all insights
    const allEmotions: string[] = []
    for (const insight of insights) {
      if (insight.emotions) {
        allEmotions.push(...insight.emotions)
      }
    }
    const emotionFrequency: Record<string, number> = {}
    for (const e of allEmotions) {
      emotionFrequency[e] = (emotionFrequency[e] || 0) + 1
    }
    const topEmotions = Object.entries(emotionFrequency)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([e, count]) => ({ emotion: e, count }))

    // Calculate average depth
    const depthProgression = flowControl?.depthProgression || []
    const averageDepth = depthProgression.length > 0
      ? depthProgression.reduce((a, b) => a + b, 0) / depthProgression.length
      : 0

    // Detect if reveal moment was reached
    const revealMomentReached = flowControl?.structureStage === ConversationStructureStage.REVEAL ||
      flowControl?.structureStage === ConversationStructureStage.REFLECT ||
      flowControl?.structureStage === ConversationStructureStage.INTEGRATE

    // Build the report
    const report = {
      sessionId,
      generatedAt: new Date().toISOString(),
      
      // Session overview
      overview: {
        turnCount: snapshot.recentTurns?.length || 0,
        insightsGenerated: insights.length,
        sessionGoal: flowControl?.sessionGoal || "unknown",
        finalStage: flowControl?.structureStage || "unknown",
        revealMomentReached,
        averageDepth: Math.round(averageDepth * 10) / 10,
      },

      // Emotional analysis
      emotions: {
        topEmotions,
        depthProgression,
        emotionalArc: narrativeThread?.emotionalProgression || [],
      },

      // Pattern analysis
      patterns: {
        dominantPatterns: dominantPatterns.slice(0, 5),
        narrativeTheme: narrativeThread?.themeName || null,
        narrativeArc: narrativeThread?.arc || null,
      },

      // Insights summary
      insights: {
        total: insights.length,
        byCategory: {
          cognitive: insights.filter(i => i.category === "cognitive").length,
          emotional: insights.filter(i => i.category === "emotional").length,
          somatic: insights.filter(i => i.category === "somatic").length,
        },
        resolved: insights.filter(i => i.resolved).length,
        unresolved: insights.filter(i => !i.resolved).length,
      },

      // Recommendations for next session
      recommendations: generateRecommendations(
        insights,
        topEmotions,
        flowControl?.sessionGoal,
        revealMomentReached,
        averageDepth
      ),
    }

    // Save session summary for cross-session learning (v905)
    if (userId) {
      const summaryData: SessionSummaryData = {
        userId,
        sessionId,
        dominantEmotions: topEmotions.slice(0, 3).map(e => e.emotion),
        dominantPatterns: dominantPatterns.slice(0, 3).map(p => p.pattern),
        insightsCount: insights.length,
        revealMomentReached,
        sessionGoal: flowControl?.sessionGoal,
        averageDepth,
        turnCount: snapshot.recentTurns?.length || 0,
      }
      
      await saveSessionSummary(summaryData)
      console.log(`[v907] Session summary saved for user ${userId}`)
    }

    return NextResponse.json(report)
  } catch (error) {
    console.error("[v907] Error generating session report:", error)
    return NextResponse.json(
      { error: "Failed to generate session report" },
      { status: 500 }
    )
  }
}

function generateRecommendations(
  insights: any[],
  topEmotions: { emotion: string; count: number }[],
  sessionGoal: string | undefined,
  revealMomentReached: boolean,
  averageDepth: number
): string[] {
  const recommendations: string[] = []

  // Based on insight count
  if (insights.length === 0) {
    recommendations.push("Następna sesja: Spróbuj zadawać więcej otwartych pytań, aby odkryć głębsze wglądy.")
  } else if (insights.length >= 3) {
    recommendations.push("Dobra sesja wglądowa. Następna sesja może skupić się na integracji i zastosowaniu praktycznym.")
  }

  // Based on reveal moment
  if (!revealMomentReached) {
    recommendations.push("Nie osiągnięto momentu 'reveal'. Następna sesja powinna dążyć do głębszego eksplorowania sedna problemu.")
  }

  // Based on depth
  if (averageDepth < 3) {
    recommendations.push("Niska głębokość sesji. Rozważ więcej pytań pogłębiających i mniej pytań powierzchownych.")
  } else if (averageDepth >= 6) {
    recommendations.push("Wysoka głębokość sesji. Użytkownik jest gotowy na głęboką pracę terapeutyczną.")
  }

  // Based on emotions
  if (topEmotions.some(e => e.emotion === "lęk" || e.emotion === "strach")) {
    recommendations.push("Dominujący lęk/strach. Rozważ techniki regulacji nerwowej i grounding w następnej sesji.")
  }
  if (topEmotions.some(e => e.emotion === "złość")) {
    recommendations.push("Obecna złość. Może być warta eksploracji jako sygnał o niezaspokojonych potrzebach.")
  }

  // Based on session goal
  if (sessionGoal === "venting") {
    recommendations.push("Sesja 'venting'. Następna sesja może przejść do eksploracji wzorców.")
  } else if (sessionGoal === "problem_solving" && insights.length < 2) {
    recommendations.push("Użytkownik szukał rozwiązań, ale brakowało wglądów. Rozważ najpierw eksplorację emocji.")
  }

  return recommendations.slice(0, 4) // Max 4 recommendations
}
