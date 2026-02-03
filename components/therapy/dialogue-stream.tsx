"use client"

import { useRef, useEffect } from "react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Loader2, Volume2 } from "lucide-react"
import type { Message, VoiceMode } from "./therapy-screen"
import type { Insight } from "@/lib/adaptain/insight"
import { InsightsPanel } from "./insights-panel"

function stripAdaptainJson(content: string | undefined | null): string {
  // Handle undefined/null safely
  if (!content || typeof content !== "string") return ""

  let cleaned = content

  // Remove <ADAPTAIN_JSON>...</ADAPTAIN_JSON> blocks (including multiline)
  cleaned = cleaned.replace(/<ADAPTAIN_JSON>[\s\S]*?<\/ADAPTAIN_JSON>/gi, "")

  // Remove any orphaned opening/closing tags
  cleaned = cleaned.replace(/<\/?ADAPTAIN_JSON>/gi, "")

  // Remove any JSON-like objects that might have leaked (more patterns)
  cleaned = cleaned.replace(/\{[\s\S]*?"assistant_text"[\s\S]*?\}/g, "")
  cleaned = cleaned.replace(/\{[\s\S]*?"signals"[\s\S]*?\}/g, "")
  cleaned = cleaned.replace(/\{[\s\S]*?"next_question"[\s\S]*?\}/g, "")
  cleaned = cleaned.replace(/\{[\s\S]*?"emotional_label"[\s\S]*?\}/g, "")
  cleaned = cleaned.replace(/\{[\s\S]*?"stop_condition"[\s\S]*?\}/g, "")

  // Remove orphaned JSON fragments like { "key": "value" } at start/end
  cleaned = cleaned.replace(/^\s*\{[^{}]*\}\s*/g, "")
  cleaned = cleaned.replace(/\s*\{[^{}]*\}\s*$/g, "")

  // Remove any remaining curly brace patterns that look like JSON
  cleaned = cleaned.replace(/\{"[^"]+"\s*:\s*"[^"]*"\}/g, "")

  return cleaned.trim()
}

interface DialogueStreamProps {
  messages: Message[]
  isLoading: boolean
  onSendMessage: (text: string) => void
  insights?: Insight[]
  breakthroughs?: Insight[] // Legacy support
  language?: "pl" | "en"
  voiceMode?: VoiceMode
  onPlayMessage?: (text: string) => void
}

export function DialogueStream({
  messages,
  isLoading,
  onSendMessage,
  insights,
  breakthroughs,
  language = "pl",
  voiceMode = "auto",
  onPlayMessage,
}: DialogueStreamProps) {
  const insightData = insights ?? breakthroughs ?? []

  const scrollRef = useRef<HTMLDivElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, isLoading, insightData])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ScrollArea className="flex-1 min-h-0 px-4 md:px-6" ref={scrollRef}>
        {insightData.length > 0 && (
          <div className="pt-4">
            <InsightsPanel insights={insightData} language={language} />
          </div>
        )}

        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center py-16">
            <div className="glass-card-elevated rounded-2xl px-6 py-4">
              <p className="text-center text-sm text-foreground/50 max-w-[200px] leading-relaxed">
                Tap the microphone to begin your session
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-5 pb-6 pt-4">
            {messages.map((message, index) => {
              const displayContent =
                message.role === "assistant" ? stripAdaptainJson(message.content) : message.content || ""

              if ((!displayContent || !displayContent.trim()) && message.role === "assistant") {
                return null
              }

              const showPlayButton =
                voiceMode === "on_demand" && message.role === "assistant" && displayContent && onPlayMessage

              return (
                <div key={message.id || index}>
                  <div
                    className={`flex ${message.role === "user" ? "justify-end" : "justify-start"} animate-in fade-in slide-in-from-bottom-2 duration-300`}
                    style={{ animationDelay: `${Math.min(index * 50, 200)}ms` }}
                  >
                    <div
                      className={`max-w-[85%] md:max-w-[75%] rounded-[24px] px-5 py-3.5 backdrop-blur-xl 
                        transition-all duration-300 ease-out cursor-default select-text
                        ${
                          message.role === "user"
                            ? "bg-gradient-to-br from-primary/25 to-primary/15 text-foreground border border-primary/20 shadow-[0_2px_12px_rgba(var(--primary),0.1)]"
                            : "bg-white/[0.04] text-foreground/90 border border-white/[0.06] shadow-[0_2px_12px_rgba(0,0,0,0.1)]"
                        }`}
                    >
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">{displayContent}</p>

                      {showPlayButton && (
                        <button
                          onClick={() => onPlayMessage(displayContent)}
                          className="mt-2 flex items-center gap-1.5 text-xs text-primary/60 hover:text-primary transition-colors"
                          title={language === "pl" ? "Odtwórz" : "Play"}
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>{language === "pl" ? "Odtwórz" : "Play"}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}

            {isLoading && (
              <div className="flex justify-start animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="rounded-[24px] bg-white/[0.04] px-5 py-4 backdrop-blur-xl border border-white/[0.06]">
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary/60" />
                    <span className="text-sm text-foreground/50">{language === "pl" ? "Myślę..." : "Thinking..."}</span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </ScrollArea>
    </div>
  )
}
