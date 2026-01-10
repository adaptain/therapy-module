"use client"

import type React from "react"
import { useState, useCallback, useEffect } from "react"
import {
  X,
  FolderTree,
  AlertTriangle,
  AlertCircle,
  CheckCircle,
  Lightbulb,
  Copy,
  ChevronDown,
  ChevronRight,
  Layers,
  FileCode,
  Wrench,
  RefreshCw,
  Brain,
  Sparkles,
} from "lucide-react"
import { analyzeProjectStructure, getLayerSummary, type CodeNode } from "@/lib/dev-inspector/analyzeStructure"
import { checkForConflicts, type CodeAlert } from "@/lib/dev-inspector/checkConflicts"
import { generateFixPrompt, type FixSuggestion } from "@/lib/dev-inspector/generateFixes"
import { analyzeCodebase, type ConflictItem } from "@/lib/inspector/analyzeCodebase"
import { generatePromptForConflict } from "@/lib/inspector/gptPromptGenerator"
import { getFixFromGPT } from "@/lib/inspector/gptApi"

interface CodeInspectorProps {
  isOpen: boolean
  onClose: () => void
}

export function CodeInspector({ isOpen, onClose }: CodeInspectorProps) {
  const [alerts, setAlerts] = useState<CodeAlert[]>([])
  const [structure, setStructure] = useState<CodeNode[]>([])
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set(["app", "components", "lib"]))
  const [selectedFix, setSelectedFix] = useState<FixSuggestion | null>(null)
  const [layerSummary, setLayerSummary] = useState<Record<string, number>>({})
  const [isScanning, setIsScanning] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [gptPrompt, setGptPrompt] = useState<string>("")
  const [showGptPrompt, setShowGptPrompt] = useState(false)
  const [gptConflicts, setGptConflicts] = useState<ConflictItem[]>([])
  const [fixPrompt, setFixPrompt] = useState<string>("")
  const [showFix, setShowFix] = useState(false)
  const [isLoadingFix, setIsLoadingFix] = useState(false)
  const [perConflictFixes, setPerConflictFixes] = useState<Record<string, string>>({})
  const [loadingConflictId, setLoadingConflictId] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      runGptAnalysis()
    }
  }, [isOpen])

  const runGptAnalysis = useCallback(async () => {
    setIsScanning(true)
    const result = await analyzeCodebase()
    setGptConflicts(result.conflicts)
    setIsScanning(false)
  }, [])

  const handleGenerateGptPrompt = useCallback(async () => {
    const prompt = await generatePromptForConflict(gptConflicts)
    setGptPrompt(prompt)
    setShowGptPrompt(true)
  }, [gptConflicts])

  const handleCopyGptPrompt = useCallback(() => {
    navigator.clipboard.writeText(gptPrompt)
    setCopiedId("gpt-prompt")
    setTimeout(() => setCopiedId(null), 2000)
  }, [gptPrompt])

  const handleFixPrompt = useCallback(async () => {
    if (gptConflicts.length === 0) return

    setIsLoadingFix(true)
    try {
      const prompt = await generatePromptForConflict(gptConflicts)
      const response = await getFixFromGPT(prompt)
      setFixPrompt(response)
      setShowFix(true)
    } catch (error) {
      setFixPrompt("Wystapil blad podczas komunikacji z GPT. Sprobuj ponownie.")
      setShowFix(true)
    } finally {
      setIsLoadingFix(false)
    }
  }, [gptConflicts])

  const handleCopyFix = useCallback((fix: FixSuggestion) => {
    const textToCopy = fix.codeHint || fix.promptPL
    navigator.clipboard.writeText(textToCopy)
    setCopiedId(fix.alert.file + fix.alert.message)
    setTimeout(() => setCopiedId(null), 2000)
  }, [])

  const loadStructure = useCallback(() => {
    const projectStructure = analyzeProjectStructure()
    setStructure(projectStructure)
    setLayerSummary(getLayerSummary())
  }, [])

  const scanConflicts = useCallback(() => {
    setIsScanning(true)

    const mockCode: Record<string, string> = {
      "components/therapy/therapy-screen.tsx": `
        if (phase === "closing") { 
          // Some closing logic
        }
        setImmersivePhase("breakthrough")
        <BreakthroughPopup />
        speakWithFennek("test")
      `,
      "components/therapy/breakthrough-popup.tsx": `
        speakWithFennek(voiceNote)
        playAudio(url)
      `,
    }

    setTimeout(() => {
      const results = checkForConflicts(mockCode)
      setAlerts(results)
      setIsScanning(false)
    }, 500)
  }, [])

  const toggleFolder = useCallback((path: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev)
      if (next.has(path)) {
        next.delete(path)
      } else {
        next.add(path)
      }
      return next
    })
  }, [])

  const renderNode = (node: CodeNode, depth = 0): React.ReactNode => {
    const isExpanded = expandedFolders.has(node.path)
    const paddingLeft = depth * 16

    if (node.type === "folder") {
      return (
        <div key={node.path}>
          <button
            onClick={() => toggleFolder(node.path)}
            className="flex items-center gap-1.5 w-full text-left px-2 py-1 hover:bg-white/5 rounded text-sm"
            style={{ paddingLeft }}
          >
            {isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5 text-neutral-500" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-neutral-500" />
            )}
            <FolderTree className="w-3.5 h-3.5 text-amber-400/70" />
            <span className="text-neutral-300">{node.name}</span>
          </button>
          {isExpanded && node.children && <div>{node.children.map((child) => renderNode(child, depth + 1))}</div>}
        </div>
      )
    }

    const layerColors: Record<string, string> = {
      engine: "text-purple-400",
      prompt: "text-blue-400",
      ui: "text-green-400",
      api: "text-orange-400",
      internal: "text-amber-400",
      storage: "text-cyan-400",
    }

    return (
      <div
        key={node.path}
        className="flex items-center gap-1.5 px-2 py-1 hover:bg-white/5 rounded text-sm"
        style={{ paddingLeft: paddingLeft + 16 }}
      >
        <FileCode className={`w-3.5 h-3.5 ${layerColors[node.layer || ""] || "text-neutral-500"}`} />
        <span className="text-neutral-400">{node.name}</span>
        {node.layer && (
          <span className={`text-[10px] px-1.5 py-0.5 rounded ${layerColors[node.layer]} bg-white/5`}>
            {node.layer}
          </span>
        )}
      </div>
    )
  }

  const getSeverityIcon = (severity: string) => {
    switch (severity) {
      case "high":
        return <AlertCircle className="w-4 h-4 text-red-400" />
      case "medium":
        return <AlertTriangle className="w-4 h-4 text-amber-400" />
      case "low":
        return <Lightbulb className="w-4 h-4 text-blue-400" />
      default:
        return <CheckCircle className="w-4 h-4 text-green-400" />
    }
  }

  const getSeverityLabel = (severity: string) => {
    switch (severity) {
      case "high":
        return "Wysoki"
      case "medium":
        return "Średni"
      case "low":
        return "Niski"
      default:
        return severity
    }
  }

  const getTypeLabel = (type: string) => {
    switch (type) {
      case "conflict":
        return "Konflikt"
      case "duplicate":
        return "Duplikat"
      case "suggestion":
        return "Sugestia"
      case "warning":
        return "Ostrzeżenie"
      case "logic-chain":
        return "Łańcuch logiki"
      default:
        return type
    }
  }

  const handleFixSingleConflict = useCallback(async (conflict: ConflictItem) => {
    const conflictId = `${conflict.file}-${conflict.message}`
    setLoadingConflictId(conflictId)

    try {
      const prompt = `Fix this problem in ${conflict.file}: ${conflict.message}\n\nContext: This is part of Adaptain therapy system (React/TypeScript/Next.js). Return ONLY the code patch or fix suggestion. No extra text.`
      const fix = await getFixFromGPT(prompt)
      setPerConflictFixes((prev) => ({ ...prev, [conflictId]: fix }))
    } catch (error) {
      setPerConflictFixes((prev) => ({
        ...prev,
        [conflictId]: "Wystapil blad podczas komunikacji z GPT. Sprobuj ponownie.",
      }))
    } finally {
      setLoadingConflictId(null)
    }
  }, [])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-[90vw] max-w-5xl max-h-[85vh] bg-gradient-to-br from-zinc-900 via-zinc-900 to-zinc-800 border border-cyan-500/20 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-cyan-500/20 bg-gradient-to-r from-cyan-500/10 to-purple-500/10">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500/20 to-purple-500/20 flex items-center justify-center">
              <Brain className="w-4 h-4 text-cyan-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-cyan-100">Code Intelligence Inspector</h2>
              <p className="text-xs text-neutral-500">Analiza struktury, wykrywanie konfliktów, integracja GPT</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {gptConflicts.length > 0 ? (
              <span className="text-xs px-2 py-1 bg-amber-500/20 text-amber-300 rounded-full">
                {gptConflicts.length} problemów
              </span>
            ) : (
              <span className="text-xs px-2 py-1 bg-green-500/20 text-green-300 rounded-full">Brak problemów</span>
            )}
            <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-lg transition-colors">
              <X className="w-5 h-5 text-neutral-400" />
            </button>
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex items-center gap-3 px-6 py-3 border-b border-white/5 bg-black/20">
          <button
            onClick={loadStructure}
            className="flex items-center gap-2 px-3 py-1.5 bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 rounded-lg text-sm transition-colors"
          >
            <FolderTree className="w-4 h-4" />
            Załaduj strukturę
          </button>
          <button
            onClick={scanConflicts}
            disabled={isScanning}
            className="flex items-center gap-2 px-3 py-1.5 bg-orange-600/20 hover:bg-orange-600/30 text-orange-300 rounded-lg text-sm transition-colors disabled:opacity-50"
          >
            {isScanning ? <RefreshCw className="w-4 h-4 animate-spin" /> : <AlertTriangle className="w-4 h-4" />}
            Skanuj konflikty
          </button>
          {gptConflicts.length > 0 && (
            <button
              onClick={handleGenerateGptPrompt}
              className="flex items-center gap-2 px-3 py-1.5 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 rounded-lg text-sm transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              Wygeneruj prompt GPT
            </button>
          )}
          {gptConflicts.length > 0 && (
            <button
              onClick={handleFixPrompt}
              disabled={isLoadingFix}
              className="flex items-center gap-2 px-3 py-1.5 bg-green-600/20 hover:bg-green-600/30 text-green-300 rounded-lg text-sm transition-colors disabled:opacity-50"
            >
              {isLoadingFix ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Brain className="w-4 h-4" />}
              {isLoadingFix ? "Generowanie..." : "Pobierz fix od GPT"}
            </button>
          )}

          {Object.keys(layerSummary).length > 0 && (
            <div className="flex items-center gap-2 ml-auto text-xs text-neutral-500">
              <Layers className="w-3.5 h-3.5" />
              {Object.entries(layerSummary).map(([layer, count]) => (
                <span key={layer} className="px-2 py-0.5 bg-white/5 rounded">
                  {layer}: {count}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex h-[calc(85vh-140px)] overflow-hidden">
          {/* Left: Project Tree */}
          <div className="w-1/3 border-r border-white/5 overflow-y-auto p-4">
            <h3 className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-3 flex items-center gap-2">
              <FolderTree className="w-3.5 h-3.5" />
              Struktura projektu
            </h3>
            {structure.length > 0 ? (
              <div className="space-y-0.5">{structure.map((node) => renderNode(node))}</div>
            ) : (
              <p className="text-sm text-neutral-600 italic">
                Kliknij "Załaduj strukturę" aby zobaczyć drzewo projektu
              </p>
            )}
          </div>

          {/* Right: Alerts & Fixes */}
          <div className="flex-1 overflow-y-auto p-4">
            {showFix && fixPrompt && (
              <div className="mb-4 bg-green-500/10 border border-green-500/20 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-semibold text-green-300 flex items-center gap-2">
                    <Brain className="w-4 h-4" />
                    Odpowiedz GPT - sugerowana poprawka
                  </h4>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(fixPrompt)
                        setCopiedId("gpt-fix")
                        setTimeout(() => setCopiedId(null), 2000)
                      }}
                      className="flex items-center gap-1.5 px-2 py-1 bg-white/5 hover:bg-white/10 rounded text-xs text-neutral-400 transition-colors"
                    >
                      {copiedId === "gpt-fix" ? (
                        <>
                          <CheckCircle className="w-3.5 h-3.5 text-green-400" />
                          Skopiowano!
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Kopiuj
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => setShowFix(false)}
                      className="p-1 hover:bg-white/10 rounded transition-colors"
                    >
                      <X className="w-3.5 h-3.5 text-neutral-500" />
                    </button>
                  </div>
                </div>
                <pre className="text-xs bg-black/40 p-3 rounded-lg overflow-x-auto text-green-400/90 font-mono max-h-[300px] whitespace-pre-wrap">
                  {fixPrompt}
                </pre>
              </div>
            )}

            {showGptPrompt && gptPrompt && (
              <div className="mb-4 bg-purple-500/10 border border-purple-500/20 rounded-xl p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-semibold text-purple-300 flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    Prompt naprawczy dla GPT
                  </h4>
                  <button
                    onClick={handleCopyGptPrompt}
                    className="flex items-center gap-1.5 px-2 py-1 bg-white/5 hover:bg-white/10 rounded text-xs text-neutral-400 transition-colors"
                  >
                    {copiedId === "gpt-prompt" ? (
                      <>
                        <CheckCircle className="w-3.5 h-3.5 text-green-400" />
                        Skopiowano!
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Kopiuj
                      </>
                    )}
                  </button>
                </div>
                <pre className="text-xs bg-black/40 p-3 rounded-lg overflow-x-auto text-neutral-300 font-mono max-h-[200px] whitespace-pre-wrap">
                  {gptPrompt}
                </pre>
              </div>
            )}

            {gptConflicts.length > 0 && (
              <div className="space-y-3 mb-4">
                {gptConflicts.map((conflict, i) => {
                  const conflictId = `${conflict.file}-${conflict.message}`
                  const isLoading = loadingConflictId === conflictId
                  const hasFix = perConflictFixes[conflictId]

                  return (
                    <div
                      key={`gpt-${i}`}
                      className="bg-purple-500/5 border border-purple-500/10 rounded-xl p-4 hover:border-purple-500/20 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2">
                          {getSeverityIcon(conflict.severity)}
                          <span className="text-xs px-2 py-0.5 bg-purple-500/10 rounded text-purple-300">
                            {getTypeLabel(conflict.type)}
                          </span>
                          <span className="text-xs px-2 py-0.5 bg-white/5 rounded text-neutral-400">
                            {getSeverityLabel(conflict.severity)}
                          </span>
                        </div>
                        <span className="text-xs text-neutral-600 font-mono">{conflict.file}</span>
                      </div>
                      <p className="text-sm text-neutral-300 mb-3">{conflict.messagePL}</p>

                      {/* Per-conflict GPT Fix button */}
                      <div className="flex justify-end">
                        <button
                          onClick={() => handleFixSingleConflict(conflict)}
                          disabled={isLoading}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 rounded-lg text-xs transition-colors disabled:opacity-50"
                        >
                          {isLoading ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              Generowanie...
                            </>
                          ) : (
                            <>
                              <Lightbulb className="w-3.5 h-3.5" />
                              GPT Fix
                            </>
                          )}
                        </button>
                      </div>

                      {/* Display per-conflict fix */}
                      {hasFix && (
                        <div className="mt-3 relative">
                          <pre className="text-xs bg-black/40 p-3 rounded-lg overflow-x-auto text-green-400/90 font-mono whitespace-pre-wrap max-h-[200px]">
                            {perConflictFixes[conflictId]}
                          </pre>
                          <button
                            onClick={() => {
                              navigator.clipboard.writeText(perConflictFixes[conflictId])
                              setCopiedId(conflictId)
                              setTimeout(() => setCopiedId(null), 2000)
                            }}
                            className="absolute top-2 right-2 p-1.5 bg-white/10 hover:bg-white/20 rounded transition-colors"
                          >
                            {copiedId === conflictId ? (
                              <CheckCircle className="w-3.5 h-3.5 text-green-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-neutral-400" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}

            {alerts.length > 0 ? (
              <div className="space-y-3">
                {alerts.map((alert, i) => {
                  const fix = generateFixPrompt(alert)
                  const isCopied = copiedId === alert.file + alert.message

                  return (
                    <div
                      key={i}
                      className="bg-black/30 border border-white/5 rounded-xl p-4 hover:border-white/10 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2">
                          {getSeverityIcon(alert.severity)}
                          <span className="text-xs px-2 py-0.5 bg-white/5 rounded text-neutral-400">
                            {getTypeLabel(alert.type)}
                          </span>
                          <span className="text-xs px-2 py-0.5 bg-white/5 rounded text-neutral-400">
                            {getSeverityLabel(alert.severity)}
                          </span>
                        </div>
                        <span className="text-xs text-neutral-600 font-mono">{alert.file}</span>
                      </div>

                      <p className="text-sm text-neutral-300 mb-2">{alert.messagePL}</p>
                      <p className="text-xs text-neutral-500 mb-3">
                        <span className="text-cyan-400/70">Rekomendacja:</span> {alert.recommendationPL}
                      </p>

                      {fix.codeHint && (
                        <div className="relative">
                          <pre className="text-xs bg-black/40 p-3 rounded-lg overflow-x-auto text-green-400/80 font-mono">
                            {fix.codeHint}
                          </pre>
                          <button
                            onClick={() => handleCopyFix(fix)}
                            className="absolute top-2 right-2 p-1.5 bg-white/5 hover:bg-white/10 rounded transition-colors"
                          >
                            {isCopied ? (
                              <CheckCircle className="w-3.5 h-3.5 text-green-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5 text-neutral-500" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : gptConflicts.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-neutral-600">
                <Wrench className="w-12 h-12 mb-3 opacity-30" />
                <p className="text-sm">Kliknij "Skanuj konflikty" aby rozpocząć analizę</p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}

export default CodeInspector
