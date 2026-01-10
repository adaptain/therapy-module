"use client"

import { Circle, CheckCircle2, Shield, Eye, Puzzle, Heart } from "lucide-react"
import type { SessionFlowStage } from "@/lib/adaptain/types"

interface SessionProgressProps {
  currentStage: SessionFlowStage
  progress: number
}

const stages: { key: SessionFlowStage; icon: typeof Circle; label: string }[] = [
  { key: "start", icon: Circle, label: "Start" },
  { key: "regulation", icon: Shield, label: "Regulation" },
  { key: "recognition", icon: Eye, label: "Recognition" },
  { key: "integration", icon: Puzzle, label: "Integration" },
  { key: "closure", icon: Heart, label: "Closure" },
]

export function SessionProgress({ currentStage, progress }: SessionProgressProps) {
  const currentIndex = stages.findIndex((s) => s.key === currentStage)
  const isCompleted = currentStage === "completed"

  return (
    <div className="flex items-center gap-1">
      {stages.map((stage, index) => {
        const Icon = stage.icon
        const isPast = index < currentIndex || isCompleted
        const isCurrent = index === currentIndex && !isCompleted

        return (
          <div key={stage.key} className="flex items-center">
            <div
              className={`relative flex h-7 w-7 items-center justify-center rounded-full transition-all duration-300 ${
                isPast
                  ? "bg-emerald-500/20 text-emerald-400"
                  : isCurrent
                    ? "bg-primary/20 text-primary ring-2 ring-primary/50"
                    : "bg-muted/50 text-muted-foreground"
              }`}
              title={stage.label}
            >
              {isPast ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : (
                <Icon className={`h-4 w-4 ${isCurrent ? "animate-pulse" : ""}`} />
              )}
            </div>
            {index < stages.length - 1 && (
              <div
                className={`h-0.5 w-4 transition-colors duration-300 ${isPast ? "bg-emerald-500/50" : "bg-muted/30"}`}
              />
            )}
          </div>
        )
      })}
      {isCompleted && (
        <div className="ml-2 rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-medium text-emerald-400">Done</div>
      )}
    </div>
  )
}
