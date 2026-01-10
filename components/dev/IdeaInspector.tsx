"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import {
  analyzeCustomIdea,
  generateIdeaExpansionPrompt,
  type IdeaAnalysisResult,
} from "@/lib/inspector/analyzeCustomIdea"
import { Lightbulb, Copy, Check, Loader2, AlertTriangle, CheckCircle, AlertCircle } from "lucide-react"

interface IdeaInspectorProps {
  customIdea?: string
  setCustomIdea?: (value: string) => void
  ideaFeedback?: string | null
  setIdeaFeedback?: (value: string | null) => void
  generatedPrompt?: string | null
  setGeneratedPrompt?: (value: string | null) => void
  embedded?: boolean
}

export default function IdeaInspector({
  customIdea: externalIdea,
  setCustomIdea: setExternalIdea,
  ideaFeedback: externalFeedback,
  setIdeaFeedback: setExternalFeedback,
  generatedPrompt: externalPrompt,
  setGeneratedPrompt: setExternalPrompt,
  embedded = false,
}: IdeaInspectorProps = {}) {
  // Internal state for standalone mode
  const [internalIdea, setInternalIdea] = useState("")
  const [internalAnalysis, setInternalAnalysis] = useState<IdeaAnalysisResult | null>(null)
  const [internalPrompt, setInternalPrompt] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [copied, setCopied] = useState(false)

  // Use external or internal state
  const idea = externalIdea ?? internalIdea
  const setIdea = setExternalIdea ?? setInternalIdea
  const analysis = internalAnalysis
  const prompt = externalPrompt ?? internalPrompt
  const setPrompt = setExternalPrompt ?? setInternalPrompt

  const handleAnalyze = async () => {
    if (!idea.trim()) return
    setIsLoading(true)
    const result = await analyzeCustomIdea(idea)
    setInternalAnalysis(result)
    // Generate the expansion prompt
    const expansionPrompt = generateIdeaExpansionPrompt(result)
    setPrompt(expansionPrompt)
    if (setExternalFeedback) {
      setExternalFeedback(result.suggestion)
    }
    setIsLoading(false)
  }

  const handleCopyPrompt = () => {
    if (prompt) {
      navigator.clipboard.writeText(prompt)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  const getRiskIcon = (risk: string) => {
    switch (risk) {
      case "Low":
        return <CheckCircle className="w-4 h-4 text-green-400" />
      case "Medium":
        return <AlertTriangle className="w-4 h-4 text-yellow-400" />
      case "High":
        return <AlertCircle className="w-4 h-4 text-red-400" />
      default:
        return null
    }
  }

  const getRiskColor = (risk: string) => {
    switch (risk) {
      case "Low":
        return "text-green-400"
      case "Medium":
        return "text-yellow-400"
      case "High":
        return "text-red-400"
      default:
        return "text-neutral-400"
    }
  }

  const getRiskLabel = (risk: string) => {
    switch (risk) {
      case "Low":
        return "Niskie"
      case "Medium":
        return "Srednie"
      case "High":
        return "Wysokie"
      default:
        return risk
    }
  }

  const content = (
    <div className="space-y-4">
      <h3 className="text-sm font-semibold text-amber-300 flex items-center gap-2">
        <Lightbulb className="w-4 h-4" />
        IDEA INSPECTOR
      </h3>

      <Textarea
        rows={3}
        value={idea}
        onChange={(e) => setIdea(e.target.value)}
        placeholder="Wpisz pomysl lub funkcje, np. 'dodaj analize snu i synchronizacje z Apple Watch'"
        className="bg-neutral-900 border-neutral-700 text-white placeholder:text-neutral-500 focus:border-amber-500/50 text-sm"
      />

      <div className="flex items-center gap-3">
        <Button
          onClick={handleAnalyze}
          disabled={isLoading || !idea.trim()}
          size="sm"
          className="bg-amber-600 hover:bg-amber-500 text-black font-medium"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              Analizuje...
            </>
          ) : (
            "Analizuj pomysl"
          )}
        </Button>
      </div>

      {analysis && (
        <div className="space-y-3 pt-3 border-t border-neutral-700">
          {/* Risk indicator */}
          <div className={`flex items-center gap-2 ${getRiskColor(analysis.conflictRisk)}`}>
            {getRiskIcon(analysis.conflictRisk)}
            <span className="text-neutral-500 text-xs">Ryzyko kolizji:</span>
            <strong className="text-xs">{getRiskLabel(analysis.conflictRisk)}</strong>
          </div>

          {/* Match count */}
          <div className="text-xs flex items-center gap-2">
            <span className="text-neutral-500">Dopasowania:</span>
            <span className={analysis.matchCount === 0 ? "text-green-400" : "text-amber-400"}>
              {analysis.matchCount} {analysis.matchCount === 1 ? "modul" : "modulow"}
            </span>
          </div>

          {/* Type indicator */}
          <div className="text-xs flex items-center gap-2">
            <span className="text-neutral-500">Typ:</span>
            <span className={analysis.matchCount === 0 ? "text-purple-400" : "text-blue-400"}>
              {analysis.matchCount === 0 ? "Nowy modul" : "Rozszerzenie"}
            </span>
          </div>

          {/* Suggested targets */}
          {analysis.suggestedTargets.length > 0 && (
            <div className="text-xs">
              <span className="text-neutral-500">Pliki:</span>
              <div className="mt-1 flex flex-wrap gap-1">
                {analysis.suggestedTargets.slice(0, 4).map((file, i) => (
                  <code key={i} className="px-1.5 py-0.5 bg-neutral-800 rounded text-[10px] text-neutral-300">
                    {file}
                  </code>
                ))}
              </div>
            </div>
          )}

          {/* Related functions */}
          {analysis.relatedFunctions.length > 0 && (
            <div className="text-xs">
              <span className="text-neutral-500">Funkcje:</span>
              <div className="mt-1 flex flex-wrap gap-1">
                {analysis.relatedFunctions.slice(0, 4).map((fn, i) => (
                  <code key={i} className="px-1.5 py-0.5 bg-blue-900/30 rounded text-[10px] text-blue-300 font-mono">
                    {fn}()
                  </code>
                ))}
              </div>
            </div>
          )}

          {/* Suggestion */}
          <div className="text-xs text-neutral-400 italic bg-neutral-900/50 p-2 rounded">{analysis.suggestion}</div>

          {/* GPT Prompt */}
          {prompt && (
            <div className="relative mt-2">
              <div className="text-[10px] text-neutral-500 mb-1">Prompt GPT:</div>
              <Textarea
                value={prompt}
                className="bg-neutral-900/50 border-neutral-700 text-neutral-300 text-[10px] font-mono"
                rows={6}
                readOnly
              />
              <button
                onClick={handleCopyPrompt}
                className="absolute top-6 right-2 p-1 bg-neutral-800 hover:bg-neutral-700 rounded transition-colors"
                title="Kopiuj prompt"
              >
                {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3 text-neutral-400" />}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )

  if (embedded) {
    return content
  }

  return (
    <Card className="bg-black/80 border-amber-500/20 text-white">
      <CardContent className="p-4">{content}</CardContent>
    </Card>
  )
}
