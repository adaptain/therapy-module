"use client"

import { Mic, Loader2, Volume2, RefreshCw, Bug, Brain } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { VoiceState, Language } from "./therapy-screen"
import type { SessionFlowStage } from "@/lib/adaptain/types"
import { SessionProgress } from "./session-progress"

interface TopHudProps {
  readiness: number
  state: "calm" | "focused" | "reflective"
  progress: number
  voiceState: VoiceState
  language: Language
  autoListen: boolean
  onToggleAutoListen: () => void
  onToggleDebug?: () => void
  showDebugButton?: boolean
  sessionStage: SessionFlowStage
  showExperimental?: boolean
}

export function TopHud({
  readiness,
  state,
  progress,
  voiceState,
  language,
  autoListen,
  onToggleAutoListen,
  onToggleDebug,
  showDebugButton,
  sessionStage,
  showExperimental = false, // Default to false, can be enabled for future updates
}: TopHudProps) {
  const voiceStateConfig = {
    idle: { label: "", icon: null, color: "text-muted-foreground/50" },
    listening: { label: "Listening", icon: Mic, color: "text-cyan-400/90" },
    thinking: { label: "Thinking", icon: Loader2, color: "text-violet-400/90" },
    speaking: { label: "Speaking", icon: Volume2, color: "text-teal-400/90" },
  }

  const currentVoiceState = voiceStateConfig[voiceState]
  const VoiceIcon = currentVoiceState.icon

  const stateConfig = {
    calm: { color: "bg-emerald-500/20 text-emerald-400" },
    focused: { color: "bg-amber-500/20 text-amber-400" },
    reflective: { color: "bg-violet-500/20 text-violet-400" },
  }

  return (
    <header className="flex items-center justify-between bg-transparent px-4 py-3 md:px-6 md:py-4">
      <div className="flex items-center gap-3 md:gap-5">
        {showExperimental && <SessionProgress stage={sessionStage} />}

        {VoiceIcon && (
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-white/[0.03] backdrop-blur-sm">
            <VoiceIcon
              className={`h-3.5 w-3.5 ${currentVoiceState.color} ${voiceState === "thinking" ? "animate-spin" : voiceState === "listening" ? "animate-pulse" : ""}`}
            />
            <span className={`text-xs font-medium ${currentVoiceState.color}`}>{currentVoiceState.label}</span>
          </div>
        )}

        {showExperimental && (
          <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full ${stateConfig[state].color}`}>
            <Brain className="h-3.5 w-3.5" />
            <span className="text-xs font-medium capitalize">{state}</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        {showDebugButton && onToggleDebug && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onToggleDebug}
            className="h-8 w-8 p-0 rounded-full text-muted-foreground/50 hover:text-muted-foreground hover:bg-white/[0.05] transition-all"
            title="Toggle Debug Panel"
          >
            <Bug className="h-3.5 w-3.5" />
          </Button>
        )}

        <Button
          variant={autoListen ? "default" : "ghost"}
          size="sm"
          onClick={onToggleAutoListen}
          className={`h-8 gap-1.5 px-3 rounded-full text-xs transition-all ${
            autoListen
              ? "bg-primary/20 text-primary hover:bg-primary/30 shadow-[0_0_8px_rgba(139,92,246,0.2)]"
              : "text-muted-foreground/60 hover:text-muted-foreground hover:bg-white/[0.05]"
          }`}
          title={autoListen ? "Auto-listen ON" : "Auto-listen OFF"}
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${autoListen ? "animate-spin" : ""}`}
            style={{ animationDuration: "3s" }}
          />
          <span className="hidden sm:inline">Auto</span>
        </Button>

        <span className="text-[10px] font-medium text-muted-foreground/40 uppercase tracking-wider px-2">
          {language || "pl"}
        </span>
      </div>
    </header>
  )
}
