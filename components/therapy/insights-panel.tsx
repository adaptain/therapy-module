"use client"

import { ChevronDown, ChevronRight, Zap, Volume2, VolumeX } from "lucide-react"
import { useState } from "react"
import type { Insight } from "@/lib/adaptain/insight"
import { speakWithFennek, stopFennekSpeech } from "@/lib/tts/elevenlabs"
import { cn } from "@/lib/utils"

interface InsightsPanelProps {
  insights?: Insight[]
  breakthroughs?: Insight[] // Legacy support
  language: "pl" | "en"
}

export function InsightsPanel({ insights, breakthroughs, language }: InsightsPanelProps) {
  const insightData = insights ?? breakthroughs ?? []

  const [isExpanded, setIsExpanded] = useState(false)
  const [speakingId, setSpeakingId] = useState<string | null>(null)

  if (insightData.length === 0) return null

  const handlePlayInsight = async (insight: Insight) => {
    if (speakingId === insight.id) {
      stopFennekSpeech()
      setSpeakingId(null)
      return
    }

    if (speakingId) {
      stopFennekSpeech()
    }

    setSpeakingId(insight.id)
    try {
      if (insight.audioNote) {
        await speakWithFennek(insight.audioNote, language)
      }
    } catch (e) {
      console.error("Failed to play insight audio:", e)
    } finally {
      setSpeakingId(null)
    }
  }

  const cognitiveCount = insightData.filter((i) => (i.category || i.insightType) !== "emotional").length
  const emotionalCount = insightData.filter((i) => (i.category || i.insightType) === "emotional").length

  return (
    <div className="mb-4">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className={cn(
          "w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl",
          "bg-indigo-500/10 border border-indigo-500/20",
          "hover:bg-indigo-500/15 transition-colors",
          "group",
        )}
      >
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-indigo-400" />
          <span className="text-sm font-medium text-indigo-300">
            {language === "pl" ? "Wglądy" : "Insights"} ({insightData.length})
          </span>
          {!isExpanded && (
            <span className="text-xs text-indigo-400/50 ml-2">
              {cognitiveCount > 0 && `${cognitiveCount} ${language === "pl" ? "pozn." : "cogn."}`}
              {cognitiveCount > 0 && emotionalCount > 0 && " · "}
              {emotionalCount > 0 && `${emotionalCount} ${language === "pl" ? "emoc." : "emot."}`}
            </span>
          )}
        </div>
        {isExpanded ? (
          <ChevronDown className="h-4 w-4 text-indigo-400/60 group-hover:text-indigo-400 transition-colors" />
        ) : (
          <ChevronRight className="h-4 w-4 text-indigo-400/60 group-hover:text-indigo-400 transition-colors" />
        )}
      </button>

      {isExpanded && (
        <div className="mt-2 space-y-2 animate-in slide-in-from-top-2 duration-200">
          {insightData.map((insight) => {
            const isEmotional = insight.insightType === "emotional" || insight.category === "emotional"

            return (
              <div
                key={insight.id}
                className={cn(
                  "rounded-xl p-3 relative",
                  isEmotional
                    ? "bg-amber-500/10 border border-amber-500/20"
                    : "bg-indigo-500/10 border border-indigo-500/20",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className={isEmotional ? "text-amber-400" : "text-indigo-400"}>
                        {isEmotional ? "💛" : "💡"}
                      </span>
                      <span
                        className={cn(
                          "text-[10px] uppercase",
                          isEmotional ? "text-amber-500/60" : "text-indigo-500/60",
                        )}
                      >
                        {isEmotional
                          ? language === "pl"
                            ? "emocjonalny"
                            : "emotional"
                          : language === "pl"
                            ? "poznawczy"
                            : "cognitive"}
                      </span>
                    </div>
                    <p className="text-xs text-foreground/80 leading-relaxed">{insight.coreInsight}</p>
                    <p className="mt-2 text-[10px] text-muted-foreground/40">
                      {new Date(insight.timestamp).toLocaleTimeString()}
                    </p>
                  </div>
                  {insight.audioNote && (
                    <button
                      onClick={() => handlePlayInsight(insight)}
                      className={cn(
                        "p-1.5 rounded-full transition-colors",
                        isEmotional ? "hover:bg-amber-500/20" : "hover:bg-indigo-500/20",
                      )}
                      title={language === "pl" ? "Odtwórz notatkę" : "Play note"}
                    >
                      {speakingId === insight.id ? (
                        <VolumeX className={cn("h-3.5 w-3.5", isEmotional ? "text-amber-400" : "text-indigo-400")} />
                      ) : (
                        <Volume2
                          className={cn("h-3.5 w-3.5", isEmotional ? "text-amber-500/60" : "text-indigo-500/60")}
                        />
                      )}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
