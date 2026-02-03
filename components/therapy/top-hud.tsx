"use client"

import Link from "next/link"
import { Mic, Loader2, Volume2, RefreshCw, Bug, Brain, BookOpen, History, LogOut, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { VoiceState, Language } from "./therapy-screen"
import { SessionProgress } from "./session-progress"
import type { Profile } from "@/lib/hooks/use-profile"
import type { SessionFlowStage } from "./therapy-screen" // Declared SessionFlowStage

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
  profile?: Profile | null
  userEmail?: string | null
  onSignOut?: () => void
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
  showExperimental = false,
  profile,
  userEmail,
  onSignOut,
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

  const displayName = profile?.display_name || userEmail?.split("@")[0] || null

  return (
    <header className="flex items-center justify-between bg-transparent px-4 py-3 md:px-6 md:py-4">
      <div className="flex items-center gap-3 md:gap-5">
        <div className="flex items-center gap-1">
          <Link href="/history">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 rounded-full text-muted-foreground/50 hover:text-muted-foreground hover:bg-white/[0.05] transition-all"
              title={language === "en" ? "Session History" : "Historia sesji"}
            >
              <History className="h-4 w-4" />
            </Button>
          </Link>
          <Link href="/journal">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0 rounded-full text-muted-foreground/50 hover:text-muted-foreground hover:bg-white/[0.05] transition-all"
              title={language === "en" ? "Journal" : "Dziennik"}
            >
              <BookOpen className="h-4 w-4" />
            </Button>
          </Link>
        </div>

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
        <span className="text-[9px] font-mono text-muted-foreground/40 px-1.5 py-0.5 rounded bg-muted/20">
          {userEmail ? `✓ ${userEmail.split("@")[0]}` : "anon"}
        </span>

        {displayName && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 px-3 rounded-full text-xs text-muted-foreground/70 hover:text-muted-foreground hover:bg-white/[0.05] transition-all"
              >
                <User className="h-3.5 w-3.5" />
                <span className="hidden sm:inline max-w-[100px] truncate">
                  {language === "en" ? `Hi, ${displayName}` : `Witaj, ${displayName}`}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem asChild>
                <Link href="/profile/setup" className="flex items-center gap-2">
                  <User className="h-4 w-4" />
                  {language === "en" ? "Profile" : "Profil"}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {onSignOut && (
                <DropdownMenuItem onClick={onSignOut} className="flex items-center gap-2 text-red-400">
                  <LogOut className="h-4 w-4" />
                  {language === "en" ? "Sign out" : "Wyloguj"}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {!displayName && userEmail && onSignOut && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onSignOut}
            className="h-8 gap-1.5 px-3 rounded-full text-xs text-red-400/70 hover:text-red-400 hover:bg-red-500/10 transition-all"
            title={language === "en" ? "Sign out" : "Wyloguj"}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Wyloguj</span>
          </Button>
        )}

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
