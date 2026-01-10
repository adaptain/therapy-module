"use client"

import { useState, useCallback } from "react"
import { cn } from "@/lib/utils"
import { ChevronRight, ChevronLeft, Check } from "lucide-react"
import type { UserContinuityProfile } from "@/lib/adaptain/types"

interface Question {
  id: keyof Omit<UserContinuityProfile, "createdAt" | "updatedAt">
  title: string
  subtitle: string
  options: {
    value: string
    label: string
    description?: string
  }[]
}

const QUESTIONS: Question[] = [
  {
    id: "prefers_stay_mode",
    title: "Gdy robi się ciężko...",
    subtitle: "...częściej chcesz po prostu pobyć, czy raczej zrozumieć co się dzieje?",
    options: [
      { value: "true", label: "Zostać", description: "Potrzebuję obecności, nie analizy" },
      { value: "false", label: "Zrozumieć", description: "Chcę wiedzieć, co się dzieje" },
    ],
  },
  {
    id: "typical_entry_state",
    title: "Z jakim stanem najczęściej zaczynasz rozmowę?",
    subtitle: "Pomyśl o ostatnich kilku tygodniach.",
    options: [
      { value: "overwhelmed", label: "Przytłoczony", description: "Za dużo na głowie" },
      { value: "neutral", label: "Neutralny", description: "Spokojnie, bez napięcia" },
      { value: "curious", label: "Ciekawy", description: "Chcę odkryć coś nowego" },
    ],
  },
  {
    id: "sensitivity_to_pressure",
    title: "Czy presja i pytania...",
    subtitle: "...pchają Cię do przodu, czy raczej Cię zamykają?",
    options: [
      { value: "low", label: "Pomagają", description: "Potrzebuję impulsu z zewnątrz" },
      { value: "high", label: "Raczej przeszkadzają", description: "Wolę własne tempo" },
    ],
  },
  {
    id: "recovery_speed",
    title: "Jak szybko zwykle wracasz do równowagi...",
    subtitle: "...po trudnych emocjach?",
    options: [
      { value: "slow", label: "Wolno", description: "Potrzebuję więcej czasu" },
      { value: "normal", label: "Normalnie", description: "Zależy od sytuacji" },
      { value: "fast", label: "Szybko", description: "Łatwo się regeneruję" },
    ],
  },
  {
    id: "exploration_style",
    title: "Gdy chcesz coś zgłębić...",
    subtitle: "...co jest Ci bliższe?",
    options: [
      { value: "emotional", label: "Emocje", description: "Co czuję, nie co myślę" },
      { value: "analytical", label: "Myślenie", description: "Analiza, logika, rozumienie" },
      { value: "mixed", label: "Jedno i drugie", description: "Zależy od tematu" },
    ],
  },
]

interface ContinuityProfileSetupProps {
  onComplete: (profile: UserContinuityProfile) => void
  onSkip?: () => void
  initialProfile?: Partial<UserContinuityProfile>
}

export function ContinuityProfileSetup({ onComplete, onSkip, initialProfile }: ContinuityProfileSetupProps) {
  const [currentStep, setCurrentStep] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>(() => {
    if (!initialProfile) return {}
    return {
      prefers_stay_mode: initialProfile.prefers_stay_mode?.toString() ?? "",
      typical_entry_state: initialProfile.typical_entry_state ?? "",
      sensitivity_to_pressure: initialProfile.sensitivity_to_pressure ?? "",
      recovery_speed: initialProfile.recovery_speed ?? "",
      exploration_style: initialProfile.exploration_style ?? "",
    }
  })
  const [isCompleting, setIsCompleting] = useState(false)

  const currentQuestion = QUESTIONS[currentStep]
  const isLastStep = currentStep === QUESTIONS.length - 1
  const hasCurrentAnswer = answers[currentQuestion?.id] !== undefined && answers[currentQuestion?.id] !== ""

  const handleSelect = useCallback(
    (value: string) => {
      setAnswers((prev) => ({
        ...prev,
        [currentQuestion.id]: value,
      }))
    },
    [currentQuestion?.id],
  )

  const handleNext = useCallback(() => {
    if (isLastStep) {
      setIsCompleting(true)
      const profile: UserContinuityProfile = {
        prefers_stay_mode: answers.prefers_stay_mode === "true",
        typical_entry_state: answers.typical_entry_state as UserContinuityProfile["typical_entry_state"],
        sensitivity_to_pressure: answers.sensitivity_to_pressure as UserContinuityProfile["sensitivity_to_pressure"],
        recovery_speed: answers.recovery_speed as UserContinuityProfile["recovery_speed"],
        exploration_style: answers.exploration_style as UserContinuityProfile["exploration_style"],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
      setTimeout(() => onComplete(profile), 300)
    } else {
      setCurrentStep((prev) => prev + 1)
    }
  }, [isLastStep, answers, onComplete])

  const handleBack = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1)
    }
  }, [currentStep])

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4 sm:p-8">
      <div className="relative z-10 w-full max-w-lg">
        <div className="text-center mb-8">
          <h1 className="text-2xl sm:text-3xl font-light text-white/90 mb-4">Poznajmy się</h1>
          <p className="text-white/50 text-sm sm:text-base leading-relaxed">
            To nie jest test ani diagnoza.
            <br />
            Chodzi tylko o to, jak chcesz, żebym z Tobą rozmawiał.
          </p>
        </div>

        {/* Question card - no animations */}
        <div
          key={currentStep}
          className={cn(
            "rounded-[28px] p-6 sm:p-8",
            "bg-neutral-900/80 backdrop-blur-xl",
            "border border-white/[0.08]",
            "shadow-[0_8px_32px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,215,0,0.05)]",
          )}
        >
          {/* Question text */}
          <div className="mb-6">
            <h2 className="text-xl sm:text-2xl font-medium text-white/90 mb-2">{currentQuestion?.title}</h2>
            <p className="text-white/50 text-sm sm:text-base">{currentQuestion?.subtitle}</p>
          </div>

          {/* Options */}
          <div className="space-y-3">
            {currentQuestion?.options.map((option) => {
              const isSelected = answers[currentQuestion.id] === option.value
              return (
                <button
                  key={option.value}
                  onClick={() => handleSelect(option.value)}
                  className={cn(
                    "w-full text-left p-4 rounded-2xl transition-all duration-200",
                    "border",
                    isSelected
                      ? "bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border-cyan-500/40"
                      : "bg-white/[0.03] border-white/[0.08] hover:bg-white/[0.06] hover:border-white/[0.12]",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div
                        className={cn("font-medium transition-colors", isSelected ? "text-cyan-300" : "text-white/80")}
                      >
                        {option.label}
                      </div>
                      {option.description && <div className="text-sm text-white/40 mt-0.5">{option.description}</div>}
                    </div>
                    {isSelected && (
                      <div className="w-6 h-6 rounded-full bg-cyan-500/20 flex items-center justify-center">
                        <Check className="w-4 h-4 text-cyan-400" />
                      </div>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-between mt-6">
          <button
            onClick={handleBack}
            disabled={currentStep === 0}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-xl transition-all duration-200",
              currentStep === 0
                ? "opacity-0 pointer-events-none"
                : "text-white/60 hover:text-white/90 hover:bg-white/5",
            )}
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="text-sm">Wstecz</span>
          </button>

          <div className="flex items-center gap-3">
            <button
              onClick={handleNext}
              disabled={!hasCurrentAnswer}
              className={cn(
                "flex items-center gap-2 px-6 py-3 rounded-xl font-medium transition-all duration-200",
                hasCurrentAnswer
                  ? "bg-gradient-to-r from-cyan-500 to-purple-500 text-white"
                  : "bg-white/10 text-white/30 cursor-not-allowed",
              )}
            >
              {isCompleting ? (
                <span>Zapisuję...</span>
              ) : isLastStep ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Gotowe</span>
                </>
              ) : (
                <>
                  <span>Dalej</span>
                  <ChevronRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {currentStep === 0 && onSkip && (
          <div className="flex flex-col items-center gap-3 mt-8 pt-6 border-t border-white/[0.06]">
            <button
              onClick={handleNext}
              disabled={!hasCurrentAnswer}
              className={cn(
                "w-full py-3 rounded-xl font-medium transition-all duration-200",
                hasCurrentAnswer
                  ? "bg-gradient-to-r from-cyan-500 to-purple-500 text-white"
                  : "bg-white/10 text-white/30 cursor-not-allowed",
              )}
            >
              Uzupełnij teraz
            </button>
            <button onClick={onSkip} className="text-sm text-white/40 hover:text-white/60 transition-colors py-2">
              Pomiń na razie
            </button>
          </div>
        )}

        {/* Step indicator - simple text, no progress bar */}
        <div className="text-center mt-6 text-white/30 text-sm">
          {currentStep + 1} z {QUESTIONS.length}
        </div>
      </div>
    </div>
  )
}

export default ContinuityProfileSetup
