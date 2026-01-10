"use client"

import { useRef, useEffect } from "react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Loader2 } from "lucide-react"
import type { Message } from "./therapy-screen"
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
}

export function DialogueStream({
  messages,
  isLoading,
  onSendMessage,
  insights,
  breakthroughs,
  language = "pl",
}: DialogueStreamProps) {
  const insightData = insights ?? breakthroughs ?? []

  const scrollRef = useRef<HTMLDivElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, isLoading, insightData])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <ScrollArea className="flex-1 h-0 min-h-0 px-4 md:px-6" ref={scrollRef}>
        {insightData.length > 0 && (
          <div className="pt-4">
            <InsightsPanel insights={insightData} language={language} />
          </div>
        )}

        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center py-16">
            <div className="bg-neutral-800/50 dark:bg-neutral-800/50 light:bg-white/70 backdrop-blur-md rounded-2xl px-6 py-4 shadow-lg">
              <p className="text-center text-sm text-white/60 dark:text-white/60 light:text-neutral-600 max-w-[200px] leading-relaxed">
                Tap the microphone to begin your session
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4 pb-6 pt-4">
            {messages.map((message, index) => {
              const displayContent =
                message.role === "assistant" ? stripAdaptainJson(message.content) : message.content || ""

              if ((!displayContent || !displayContent.trim()) && message.role === "assistant") {
                return null
              }

              return (
                <div key={message.id}>
                  <div
                    className={`flex ${message.role === "user" ? "justify-end" : "justify-start"} animate-in fade-in slide-in-from-bottom-2 duration-300`}
                    style={{ animationDelay: `${Math.min(index * 50, 200)}ms` }}
                  >
                    <div
                      className={`max-w-[80%] rounded-[28px] px-5 py-3.5 backdrop-blur-md shadow-xl 
                        transition-all duration-300 ease-in-out cursor-default select-text
                        hover:scale-[1.02] active:scale-[0.98]
                        ${
                          message.role === "user"
                            ? `bg-gradient-to-br from-cyan-500/20 to-blue-600/20 
                               dark:from-cyan-500/20 dark:to-blue-600/20
                               border border-cyan-400/20 
                               shadow-[0_0_15px_rgba(34,211,238,0.15),inset_0_0.5px_0_rgba(255,215,0,0.08)]
                               hover:shadow-[0_0_20px_rgba(34,211,238,0.2),inset_0_1px_0_rgba(255,215,0,0.12),0_-1px_8px_rgba(255,215,0,0.05)]
                               hover:border-[rgba(255,215,0,0.15)]`
                            : `bg-neutral-800/70 dark:bg-neutral-800/70
                               border border-white/[0.08] 
                               shadow-[0_0_20px_rgba(129,140,248,0.1),inset_0_0.5px_0_rgba(255,215,0,0.06)]
                               hover:shadow-[0_0_25px_rgba(129,140,248,0.15),inset_0_1px_0_rgba(255,215,0,0.1),0_-1px_6px_rgba(255,215,0,0.04)]
                               hover:border-[rgba(255,215,0,0.12)]`
                        }`}
                      style={{
                        whiteSpace: "pre-wrap",
                        wordBreak: "break-word",
                      }}
                    >
                      <p className="text-sm leading-relaxed text-white/90 dark:text-white/90">{displayContent}</p>
                    </div>
                  </div>
                </div>
              )
            })}
            {isLoading && (
              <div className="flex justify-start animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="rounded-[28px] bg-neutral-800/70 dark:bg-neutral-800/70 backdrop-blur-md border border-white/[0.08] px-5 py-3.5 shadow-[0_0_20px_rgba(129,140,248,0.1),inset_0_0.5px_0_rgba(255,215,0,0.06)] transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] hover:shadow-[0_0_25px_rgba(129,140,248,0.15),inset_0_1px_0_rgba(255,215,0,0.1),0_-1px_6px_rgba(255,215,0,0.04)] hover:border-[rgba(255,215,0,0.12)]">
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-purple-400/80" />
                    <span className="text-xs text-white/50 dark:text-white/50">Adaptain thinking...</span>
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
