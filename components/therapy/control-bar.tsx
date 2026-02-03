"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import {
  Mic,
  MicOff,
  Square,
  Bookmark,
  LogOut,
  SkipForward,
  Volume2,
  VolumeX,
  Volume1,
  RotateCcw,
  MoreHorizontal,
  Send,
  Loader2,
} from "lucide-react"
import type { VoiceState, VoiceMode } from "./therapy-screen"
import type { MicState } from "./therapy-screen"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface ControlBarProps {
  isPlaying: boolean
  isRecording: boolean
  voiceState: VoiceState
  micState?: MicState
  onMicToggle: () => void
  onPlayPause: () => void
  onStop: () => void
  onSaveInsight: () => void
  onEndSession: () => void
  voiceMode: VoiceMode
  onVoiceModeChange: (mode: VoiceMode) => void
  onSkipVoice: () => void
  onSkipStep: () => void
  hasMessages: boolean
  language?: "pl" | "en"
  onResetSession?: () => void
  disabled?: boolean
  onSendMessage?: (text: string) => void
  onStopRecording?: () => void
  isPlayingReflection?: boolean
}

export function ControlBar({
  isPlaying,
  isRecording,
  voiceState,
  micState = "idle",
  onMicToggle,
  onPlayPause,
  onStop,
  onSaveInsight,
  onEndSession,
  voiceMode,
  onVoiceModeChange,
  onSkipVoice,
  onSkipStep,
  hasMessages,
  language = "pl",
  onResetSession,
  disabled = false,
  onSendMessage,
  onStopRecording,
  isPlayingReflection,
}: ControlBarProps) {
  const isBusy = disabled || voiceState === "thinking" || voiceState === "speaking" || micState === "processing"
  const isSpeaking = voiceState === "speaking" || isPlaying

  const [showSkipToast, setShowSkipToast] = useState(false)
  const [showResetModal, setShowResetModal] = useState(false)
  const [showBottomSheet, setShowBottomSheet] = useState(false)
  const [text, setText] = useState("")

  const cycleVoiceMode = () => {
    const modes: VoiceMode[] = ["off", "on_demand", "auto"]
    const currentIndex = modes.indexOf(voiceMode)
    const nextIndex = (currentIndex + 1) % modes.length
    onVoiceModeChange(modes[nextIndex])
  }

  const getVoiceModeIcon = () => {
    switch (voiceMode) {
      case "off":
        return <VolumeX className="h-4 w-4" />
      case "on_demand":
        return <Volume1 className="h-4 w-4" />
      case "auto":
        return <Volume2 className="h-4 w-4" />
    }
  }

  const getVoiceModeLabel = () => {
    switch (voiceMode) {
      case "off":
        return language === "pl" ? "Głos: WYŁ" : "Voice: OFF"
      case "on_demand":
        return language === "pl" ? "Głos: Na żądanie" : "Voice: On demand"
      case "auto":
        return language === "pl" ? "Głos: AUTO" : "Voice: AUTO"
    }
  }

  const getVoiceModeColorClass = () => {
    switch (voiceMode) {
      case "off":
        return "text-muted-foreground/40"
      case "on_demand":
        return "text-amber-500/70"
      case "auto":
        return "text-primary/60"
    }
  }

  const getMicLabel = () => {
    if (micState === "processing") {
      return language === "pl" ? "Przetwarzam…" : "Processing…"
    }
    if (micState === "speaking") {
      return language === "pl" ? "Mów…" : "Speak…"
    }
    if (micState === "listening" || isRecording) {
      return language === "pl" ? "Słucham…" : "Listening…"
    }
    return language === "pl" ? "Zacznij mówić" : "Start speaking"
  }

  const handleSend = () => {
    if (!text.trim() || !onSendMessage) return
    onSendMessage(text.trim())
    setText("")
  }

  const handleTyping = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isRecording && onStopRecording) {
      onStopRecording()
    }
    setText(e.target.value)
  }

  const handleSkipWithToast = () => {
    onSkipVoice()
    setShowSkipToast(true)
  }

  useEffect(() => {
    if (showSkipToast) {
      const timer = setTimeout(() => setShowSkipToast(false), 1200)
      return () => clearTimeout(timer)
    }
  }, [showSkipToast])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isSpeaking) {
        e.preventDefault()
        handleSkipWithToast()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [isSpeaking])

  return (
    <footer
      className={`relative flex flex-col gap-3 bg-transparent px-4 py-4 md:py-5 pb-[calc(1rem+env(safe-area-inset-bottom))] transition-opacity duration-200 ${disabled ? "pointer-events-none opacity-40" : ""}`}
    >
      {showSkipToast && (
        <div className="absolute -top-10 right-4 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <div className="rounded-full bg-card/80 px-3 py-1.5 text-xs text-primary/80 shadow-lg backdrop-blur-md">
            <span className="flex items-center gap-1.5">
              <SkipForward className="h-3 w-3" />
              {language === "pl" ? "Pominięto" : "Skipped"}
            </span>
          </div>
        </div>
      )}

      {onSendMessage && (
        <div className="flex items-center gap-3 w-full max-w-lg mx-auto p-1.5 rounded-full bg-white/[0.03] backdrop-blur-sm border border-white/[0.06]">
          <button
            type="button"
            onClick={onMicToggle}
            disabled={isBusy}
            className={`relative h-11 w-11 rounded-full flex items-center justify-center transition-all duration-300 ${
              micState === "processing"
                ? "bg-blue-500/20 text-blue-400"
                : micState === "speaking"
                  ? "bg-green-500/20 text-green-400 shadow-[0_0_20px_rgba(34,197,94,0.4),inset_0_0_12px_rgba(34,197,94,0.2)]"
                  : isRecording
                    ? "bg-amber-500/20 text-amber-400 shadow-[0_0_20px_rgba(245,158,11,0.4),inset_0_0_12px_rgba(245,158,11,0.2)]"
                    : "bg-gradient-to-br from-primary/20 to-primary/10 text-primary shadow-[0_0_16px_rgba(168,85,247,0.25),inset_0_0_8px_rgba(168,85,247,0.1)] hover:shadow-[0_0_24px_rgba(168,85,247,0.35)]"
            } disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            {micState === "speaking" && <span className="absolute inset-0 rounded-full animate-ping bg-green-500/30" />}
            {isRecording && micState !== "speaking" && micState !== "processing" && (
              <span className="absolute inset-0 rounded-full animate-ping bg-amber-500/30" />
            )}
            {micState === "processing" ? (
              <Loader2 className="h-5 w-5 relative z-10 animate-spin" />
            ) : isRecording ? (
              <MicOff className="h-5 w-5 relative z-10" />
            ) : (
              <Mic className="h-5 w-5 relative z-10" />
            )}
          </button>

          <input
            type="text"
            placeholder={
              micState === "processing"
                ? language === "pl"
                  ? "Przetwarzam..."
                  : "Processing..."
                : micState === "speaking"
                  ? language === "pl"
                    ? "Mów... (auto-wyślę po ciszy)"
                    : "Speak... (auto-send on silence)"
                  : isRecording
                    ? language === "pl"
                      ? "Słucham... (pisz aby przerwać)"
                      : "Listening... (type to stop)"
                    : language === "pl"
                      ? "Napisz lub mów…"
                      : "Type or speak…"
            }
            value={text}
            onChange={handleTyping}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
            disabled={isBusy}
            className="flex-1 h-11 bg-transparent border-0 px-4 text-sm text-foreground placeholder:text-muted-foreground/40 focus:outline-none focus:ring-0 disabled:opacity-40"
          />

          <button
            type="button"
            onClick={handleSend}
            disabled={isBusy || !text.trim()}
            className={`relative h-10 w-10 rounded-full flex items-center justify-center transition-all duration-300 ${
              text.trim() && !isBusy
                ? "bg-gradient-to-br from-cyan-400 to-blue-500 text-white shadow-[0_0_20px_rgba(34,211,238,0.5),0_0_40px_rgba(59,130,246,0.3)] hover:shadow-[0_0_28px_rgba(34,211,238,0.6),0_0_50px_rgba(59,130,246,0.4)] hover:scale-105"
                : "bg-white/[0.04] text-muted-foreground/30"
            } disabled:cursor-not-allowed disabled:hover:scale-100`}
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="flex items-center justify-center gap-3 md:gap-4">
        <Button
          variant="ghost"
          size="icon"
          className={`h-9 w-9 rounded-full ${getVoiceModeColorClass()} hover:bg-white/[0.03] relative group`}
          onClick={cycleVoiceMode}
          title={getVoiceModeLabel()}
          disabled={disabled}
        >
          {getVoiceModeIcon()}
          <span className="absolute -top-8 left-1/2 -translate-x-1/2 px-2 py-1 bg-card/90 rounded text-[10px] whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
            {getVoiceModeLabel()}
          </span>
        </Button>

        {!onSendMessage && (
          <Button
            variant={isRecording ? "destructive" : "ghost"}
            size="icon"
            className={`h-16 w-16 md:h-14 md:w-14 rounded-full transition-all ${
              isRecording
                ? "bg-red-500/20 text-red-400 animate-pulse shadow-[0_0_30px_rgba(239,68,68,0.3)]"
                : "bg-primary/10 text-primary hover:bg-primary/20 shadow-[0_0_20px_rgba(var(--primary),0.15)]"
            }`}
            onClick={onMicToggle}
            disabled={isBusy}
          >
            {isRecording ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
          </Button>
        )}

        {isSpeaking ? (
          <Button
            variant="ghost"
            className="h-9 gap-1.5 rounded-full px-3 text-xs text-primary/70 hover:text-primary hover:bg-primary/10"
            onClick={handleSkipWithToast}
            title={language === "pl" ? "Pomiń (Esc)" : "Skip (Esc)"}
            disabled={disabled}
          >
            <SkipForward className="h-3.5 w-3.5" />
            <span>{language === "pl" ? "Pomiń" : "Skip"}</span>
          </Button>
        ) : (
          <div className="w-9" />
        )}

        <div className="hidden md:flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-full text-muted-foreground/40 hover:text-muted-foreground hover:bg-white/[0.03]"
            onClick={onSaveInsight}
            disabled={disabled || !hasMessages}
            title={language === "pl" ? "Zapisz refleksję" : "Save reflection"}
            aria-label={language === "pl" ? "Zapisz refleksję" : "Save reflection"}
          >
            <Bookmark className="h-4 w-4" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-full text-muted-foreground/40 hover:text-muted-foreground hover:bg-white/[0.03]"
            onClick={onStop}
            disabled={disabled || !hasMessages}
            title="Stop"
          >
            <Square className="h-3.5 w-3.5" />
          </Button>

          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9 rounded-full text-muted-foreground/40 hover:text-muted-foreground hover:bg-white/[0.03]"
            onClick={() => setShowResetModal(true)}
            disabled={disabled || !hasMessages || isBusy}
            title={language === "pl" ? "Wyczyść czat" : "Reset chat"}
          >
            <RotateCcw className="h-4 w-4" />
          </Button>
        </div>

        <Button
          variant="ghost"
          className="hidden md:flex h-9 gap-1.5 rounded-full px-3 text-xs text-destructive/60 hover:text-destructive hover:bg-destructive/10"
          onClick={onEndSession}
          disabled={disabled || !hasMessages}
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{language === "pl" ? "Zakończ" : "End"}</span>
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 rounded-full text-muted-foreground/40 hover:text-muted-foreground hover:bg-white/[0.03] md:hidden"
          onClick={() => setShowBottomSheet(true)}
          disabled={disabled}
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </div>

      <Dialog open={showResetModal} onOpenChange={setShowResetModal}>
        <DialogContent className="border-border/50 bg-card/95 backdrop-blur-md max-w-[90vw] sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base">
              {language === "pl" ? "Zresetować sesję?" : "Reset session?"}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground/70">
              {language === "pl"
                ? "Bieżąca rozmowa zostanie zamknięta i wyczyszczona."
                : "The current conversation will be closed and cleared."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="ghost" onClick={() => setShowResetModal(false)} className="rounded-full text-sm">
              {language === "pl" ? "Anuluj" : "Cancel"}
            </Button>
            <Button variant="default" onClick={() => onResetSession?.()} className="rounded-full text-sm">
              {language === "pl" ? "Resetuj" : "Reset"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {showBottomSheet && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-md animate-in fade-in duration-400"
            onClick={() => setShowBottomSheet(false)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === "Escape" && setShowBottomSheet(false)}
            aria-label="Close menu"
          />

          <div className="absolute bottom-0 inset-x-0 animate-in slide-in-from-bottom-12 duration-500 ease-out">
            <div className="h-12 bg-gradient-to-t from-black/60 via-black/30 to-transparent blur-sm" />

            <div className="relative bg-neutral-900/95 backdrop-blur-xl rounded-t-[28px] border-t border-white/[0.1] shadow-[0_-12px_60px_rgba(0,0,0,0.6),0_-4px_20px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,215,0,0.1),inset_0_0_40px_rgba(0,0,0,0.3)] pb-[env(safe-area-inset-bottom)]">
              <div className="absolute inset-x-0 -top-1 h-1 bg-gradient-to-r from-transparent via-primary/30 to-transparent animate-pulse opacity-60" />

              <div className="flex justify-center pt-3 pb-2">
                <div className="w-12 h-1.5 rounded-full bg-white/25 shadow-inner" />
              </div>

              <div className="px-4 pb-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2 min-h-[56px] px-4 py-3.5 rounded-2xl bg-white/[0.04] border border-white/[0.06]">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-primary/15 flex items-center justify-center shadow-inner">
                      {getVoiceModeIcon()}
                    </div>
                    <span className="text-base text-white/90 font-medium">
                      {language === "pl" ? "Tryb głosu" : "Voice mode"}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    {(["off", "on_demand", "auto"] as VoiceMode[]).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => onVoiceModeChange(mode)}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                          voiceMode === mode
                            ? mode === "off"
                              ? "bg-muted-foreground/20 text-white"
                              : mode === "on_demand"
                                ? "bg-amber-500/20 text-amber-400"
                                : "bg-primary/20 text-primary"
                            : "bg-white/[0.04] text-white/50 hover:bg-white/[0.08]"
                        }`}
                      >
                        {mode === "off" ? "OFF" : mode === "on_demand" ? (language === "pl" ? "RĘCZ" : "MAN") : "AUTO"}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onSaveInsight()
                    setShowBottomSheet(false)
                  }}
                  disabled={disabled || !hasMessages}
                  className="w-full flex items-center gap-4 min-h-[56px] px-4 py-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] active:scale-[0.97] border border-white/[0.06] hover:border-white/[0.12] transition-all duration-300 ease-in-out disabled:opacity-40 disabled:cursor-not-allowed shadow-[inset_0_1px_0_rgba(255,215,0,0.06),0_2px_8px_rgba(0,0,0,0.2)] hover:shadow-[inset_0_1px_1px_rgba(255,215,0,0.15),0_4px_16px_rgba(0,0,0,0.3)]"
                >
                  <div className="h-10 w-10 rounded-xl bg-amber-500/15 flex items-center justify-center shadow-inner">
                    <Bookmark className="h-5 w-5 text-amber-400/90" />
                  </div>
                  <span className="text-base text-white/90 font-medium tracking-wide">
                    {language === "pl" ? "Zapisz refleksję" : "Save reflection"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onStop()
                    setShowBottomSheet(false)
                  }}
                  disabled={disabled || !hasMessages}
                  className="w-full flex items-center gap-4 min-h-[56px] px-4 py-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] active:scale-[0.97] border border-white/[0.06] hover:border-white/[0.12] transition-all duration-300 ease-in-out disabled:opacity-40 disabled:cursor-not-allowed shadow-[inset_0_1px_0_rgba(255,215,0,0.06),0_2px_8px_rgba(0,0,0,0.2)] hover:shadow-[inset_0_1px_1px_rgba(255,215,0,0.15),0_4px_16px_rgba(0,0,0,0.3)]"
                >
                  <div className="h-10 w-10 rounded-xl bg-blue-500/15 flex items-center justify-center shadow-inner">
                    <Square className="h-5 w-5 text-blue-400/90" />
                  </div>
                  <span className="text-base text-white/90 font-medium tracking-wide">Stop</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowBottomSheet(false)
                    setShowResetModal(true)
                  }}
                  disabled={disabled || !hasMessages || isBusy}
                  className="w-full flex items-center gap-4 min-h-[56px] px-4 py-3.5 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] active:scale-[0.97] border border-white/[0.06] hover:border-white/[0.12] transition-all duration-300 ease-in-out disabled:opacity-40 disabled:cursor-not-allowed shadow-[inset_0_1px_0_rgba(255,215,0,0.06),0_2px_8px_rgba(0,0,0,0.2)] hover:shadow-[inset_0_1px_1px_rgba(255,215,0,0.15),0_4px_20px_rgba(0,0,0,0.3)]"
                >
                  <div className="h-10 w-10 rounded-xl bg-purple-500/15 flex items-center justify-center shadow-inner">
                    <RotateCcw className="h-5 w-5 text-purple-400/90" />
                  </div>
                  <span className="text-base text-white/90 font-medium tracking-wide">
                    {language === "pl" ? "Wyczyść czat" : "Reset chat"}
                  </span>
                </button>

                <div className="h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent my-4" />

                <button
                  type="button"
                  onClick={() => {
                    onEndSession()
                    setShowBottomSheet(false)
                  }}
                  disabled={disabled || !hasMessages}
                  className="w-full flex items-center gap-4 min-h-[56px] px-4 py-3.5 rounded-2xl bg-red-500/[0.1] hover:bg-red-500/[0.18] active:scale-[0.97] border border-red-500/25 hover:border-red-500/40 transition-all duration-300 ease-in-out disabled:opacity-40 disabled:cursor-not-allowed shadow-[inset_0_1px_0_rgba(239,68,68,0.12),0_2px_8px_rgba(0,0,0,0.2)] hover:shadow-[inset_0_1px_1px_rgba(239,68,68,0.2),0_4px_20px_rgba(239,68,68,0.15),0_0_30px_rgba(239,68,68,0.08)]"
                >
                  <div className="h-10 w-10 rounded-xl bg-red-500/20 flex items-center justify-center shadow-inner">
                    <LogOut className="h-5 w-5 text-red-400" />
                  </div>
                  <span className="text-base text-red-400 font-medium tracking-wide">
                    {language === "pl" ? "Zakończ sesję" : "End session"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowBottomSheet(false)}
                  className="w-full min-h-[52px] px-4 py-3 mt-3 rounded-2xl bg-white/[0.06] hover:bg-white/[0.1] active:scale-[0.97] border border-white/[0.08] hover:border-white/[0.12] transition-all duration-300 ease-in-out shadow-[0_2px_6px_rgba(0,0,0,0.15)]"
                >
                  <span className="text-base text-white/70 font-medium">{language === "pl" ? "Anuluj" : "Cancel"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </footer>
  )
}
