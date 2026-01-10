"use client"

import { ScrollArea } from "@/components/ui/scroll-area"
import { Lightbulb, Zap, Volume2, VolumeX } from "lucide-react"
import { useState } from "react"
import type { Insight } from "./therapy-screen"
import type { BreakthroughEvent } from "@/lib/adaptain/breakthrough"
import { speakWithFennek, stopFennekSpeech } from "@/lib/tts/elevenlabs"

interface ReflectionLogProps {
  insights: Insight[]
  progress: number
  breakthroughs?: BreakthroughEvent[]
  language?: "pl" | "en"
}

export function ReflectionLog({ insights, progress, breakthroughs = [], language = "pl" }: ReflectionLogProps) {
  const [speakingId, setSpeakingId] = useState<string | null>(null)

  const handlePlayBreakthrough = async (breakthrough: BreakthroughEvent) => {
    if (speakingId === breakthrough.id) {
      stopFennekSpeech()
      setSpeakingId(null)
      return
    }

    if (speakingId) {
      stopFennekSpeech()
    }

    setSpeakingId(breakthrough.id)
    try {
      if (breakthrough.audioNote) {
        await speakWithFennek(breakthrough.audioNote, language)
      }
    } catch (e) {
      console.error("Failed to play breakthrough audio:", e)
    } finally {
      setSpeakingId(null)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="px-4 py-4">
        <h2 className="flex items-center gap-2 text-xs font-medium text-muted-foreground/50 uppercase tracking-wider">
          <Lightbulb className="h-3 w-3" />
          Reflections
        </h2>

        <div className="mt-6 flex items-center justify-center">
          <div className="relative h-20 w-20">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                className="text-border/30"
              />
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="none"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={`${progress * 2.51} 251`}
                className="text-primary/60 transition-all duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="font-mono text-sm font-medium text-foreground/70">{progress}%</span>
            </div>
          </div>
        </div>
      </div>

      <ScrollArea className="flex-1 px-4 pb-20">
        {breakthroughs.length > 0 && (
          <div className="mb-4">
            <h3 className="flex items-center gap-1.5 text-[10px] font-medium text-amber-500/70 uppercase tracking-wider mb-2">
              <Zap className="h-3 w-3" />
              {language === "pl" ? "Wglądy" : "Insights"}
            </h3>
            <div className="space-y-2">
              {breakthroughs.map((breakthrough) => (
                <div
                  key={breakthrough.id}
                  className="rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 relative"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-amber-400">
                          {breakthrough.breakthroughType === "emotional" ? "💛" : "💡"}
                        </span>
                        <span className="text-[10px] text-amber-500/60 uppercase">
                          {breakthrough.breakthroughType === "emotional"
                            ? language === "pl"
                              ? "emocjonalny"
                              : "emotional"
                            : language === "pl"
                              ? "poznawczy"
                              : "cognitive"}
                        </span>
                      </div>
                      <p className="text-xs text-foreground/80 leading-relaxed">{breakthrough.coreInsight}</p>
                      <p className="mt-2 text-[10px] text-muted-foreground/40">
                        {new Date(breakthrough.timestamp).toLocaleTimeString()}
                      </p>
                    </div>
                    {breakthrough.audioNote && (
                      <button
                        onClick={() => handlePlayBreakthrough(breakthrough)}
                        className="p-1.5 rounded-full hover:bg-amber-500/20 transition-colors"
                        title={language === "pl" ? "Odtwórz notatkę" : "Play note"}
                      >
                        {speakingId === breakthrough.id ? (
                          <VolumeX className="h-3.5 w-3.5 text-amber-400" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5 text-amber-500/60" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {insights.length === 0 && breakthroughs.length === 0 ? (
          <p className="text-center text-xs text-muted-foreground/40 py-8 leading-relaxed">
            {language === "pl"
              ? "Spostrzeżenia pojawią się tutaj w miarę postępów"
              : "Insights will appear here as you progress"}
          </p>
        ) : (
          <div className="space-y-2">
            {insights.map((insight) => (
              <div key={insight.id} className="rounded-xl bg-secondary/20 p-3">
                <p className="text-xs text-foreground/70 leading-relaxed">{insight.text}</p>
                <p className="mt-2 text-[10px] text-muted-foreground/40">{insight.timestamp.toLocaleTimeString()}</p>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  )
}
