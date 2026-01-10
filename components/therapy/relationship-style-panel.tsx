"use client"

import { useState, useCallback, useEffect } from "react"
import { cn } from "@/lib/utils"
import { X, ChevronRight, ChevronLeft, Check } from "lucide-react"
import type { UserContinuityProfile } from "@/lib/adaptain/types"
import { loadContinuityProfile, saveContinuityProfile } from "@/lib/adaptain/storage"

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

// Reuse EXACTLY the same 5 questions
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

interface RelationshipStylePanelProps {
  isOpen: boolean
  onClose: () => void
  onSave: (profile: UserContinuityProfile) => void
}

export function RelationshipStylePanel({ isOpen, onClose, onSave }: RelationshipStylePanelProps) {
  const [currentStep, setCurrentStep] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [isSaving, setIsSaving] = useState(false)

  // Pre-fill answers from stored profile
  useEffect(() => {
    if (isOpen) {
      const existingProfile = loadContinuityProfile()
      if (existingProfile) {
        setAnswers({
          prefers_stay_mode: existingProfile.prefers_stay_mode?.toString() ?? "",
          typical_entry_state: existingProfile.typical_entry_state ?? "",
          sensitivity_to_pressure: existingProfile.sensitivity_to_pressure ?? "",
          recovery_speed: existingProfile.recovery_speed ?? "",
          exploration_style: existingProfile.exploration_style ?? "",
        })
      }
      setCurrentStep(0)
    }
  }, [isOpen])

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
    if (!isLastStep) {
      setCurrentStep((prev) => prev + 1)
    }
  }, [isLastStep])

  const handleBack = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1)
    }
  }, [currentStep])

  const handleSave = useCallback(() => {
    setIsSaving(true)
    const profile: UserContinuityProfile = {
      prefers_stay_mode: answers.prefers_stay_mode === "true",
      typical_entry_state: answers.typical_entry_state as UserContinuityProfile["typical_entry_state"],
      sensitivity_to_pressure: answers.sensitivity_to_pressure as UserContinuityProfile["sensitivity_to_pressure"],
      recovery_speed: answers.recovery_speed as UserContinuityProfile["recovery_speed"],
      exploration_style: answers.exploration_style as UserContinuityProfile["exploration_style"],
      createdAt: loadContinuityProfile()?.createdAt || Date.now(),
      updatedAt: Date.now(),
    }
    saveContinuityProfile(profile)
    setTimeout(() => {
      setIsSaving(false)
      onSave(profile)
      onClose()
    }, 300)
  }, [answers, onSave, onClose])

  if (!isOpen) return null

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md transition-opacity duration-300"
        onClick={onClose}
      />

      {/* Panel */}
      <div
        className={cn(
          "fixed z-50 inset-x-4 bottom-4 md:inset-auto md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2",
          "md:w-[480px] md:max-w-[90vw]",
          "bg-neutral-900/95 backdrop-blur-xl",
          "border border-white/[0.08]",
          "rounded-[28px]",
          "shadow-[0_16px_64px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,215,0,0.05)]",
          "max-h-[85vh] overflow-hidden flex flex-col",
          "transition-all duration-300 ease-out",
        )}
      >
        {/* Header */}
        <div className="p-5 pb-4 border-b border-white/[0.06]">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-medium text-white/90">Styl relacji</h2>
              <p className="text-sm text-white/50 mt-1.5 leading-relaxed">
                To nie jest test ani diagnoza.
                <br />
                Możesz to zmienić w każdej chwili.
              </p>
            </div>
            <button onClick={onClose} className="p-2 -mr-1 -mt-1 rounded-full hover:bg-white/10 transition-colors">
              <X className="w-5 h-5 text-white/50" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* Question */}
          <div className="mb-5">
            <h3 className="text-lg font-medium text-white/90 mb-1">{currentQuestion?.title}</h3>
            <p className="text-sm text-white/50">{currentQuestion?.subtitle}</p>
          </div>

          {/* Options */}
          <div className="space-y-2.5">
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
                    "active:scale-[0.98]",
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

          {/* Step indicator */}
          <div className="text-center mt-5 text-white/30 text-sm">
            {currentStep + 1} z {QUESTIONS.length}
          </div>
        </div>

        {/* Footer */}
        <div className="p-5 pt-4 border-t border-white/[0.06]">
          <div className="flex items-center justify-between">
            <button
              onClick={handleBack}
              disabled={currentStep === 0}
              className={cn(
                "flex items-center gap-1.5 px-3 py-2 rounded-xl transition-all duration-200",
                currentStep === 0
                  ? "opacity-0 pointer-events-none"
                  : "text-white/60 hover:text-white/90 hover:bg-white/5",
              )}
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="text-sm">Wstecz</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl text-sm text-white/60 hover:text-white/90 hover:bg-white/5 transition-all duration-200"
              >
                Anuluj
              </button>

              {isLastStep ? (
                <button
                  onClick={handleSave}
                  disabled={!hasCurrentAnswer || isSaving}
                  className={cn(
                    "flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium transition-all duration-200",
                    hasCurrentAnswer && !isSaving
                      ? "bg-gradient-to-r from-cyan-500 to-purple-500 text-white"
                      : "bg-white/10 text-white/30 cursor-not-allowed",
                  )}
                >
                  {isSaving ? (
                    <span>Zapisuję...</span>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Zapisz i wróć</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  onClick={handleNext}
                  disabled={!hasCurrentAnswer}
                  className={cn(
                    "flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium transition-all duration-200",
                    hasCurrentAnswer
                      ? "bg-gradient-to-r from-cyan-500 to-purple-500 text-white"
                      : "bg-white/10 text-white/30 cursor-not-allowed",
                  )}
                >
                  <span>Dalej</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

export default RelationshipStylePanel
