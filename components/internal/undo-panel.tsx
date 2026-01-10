"use client"

import { useState, useEffect } from "react"
import { X, RotateCcw, Trash2, Clock, FileCode, ChevronDown, ChevronRight } from "lucide-react"
import {
  getAllUndoEntries,
  removeUndoEntry,
  clearUndoLog,
  getDiffSummary,
  type UndoEntry,
} from "@/lib/internal/undo-log"

interface UndoPanelProps {
  isOpen: boolean
  onClose: () => void
  onRestore?: (entry: UndoEntry) => void
}

export function UndoPanel({ isOpen, onClose, onRestore }: UndoPanelProps) {
  const [entries, setEntries] = useState<UndoEntry[]>([])
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [viewMode, setViewMode] = useState<"before" | "after">("before")

  useEffect(() => {
    if (isOpen) {
      setEntries(getAllUndoEntries())
    }
  }, [isOpen])

  const handleRemove = (id: string) => {
    removeUndoEntry(id)
    setEntries(getAllUndoEntries())
  }

  const handleClearAll = () => {
    if (confirm("Czy na pewno chcesz usunąć całą historię zmian?")) {
      clearUndoLog()
      setEntries([])
    }
  }

  const handleRestore = (entry: UndoEntry) => {
    if (onRestore) {
      onRestore(entry)
    } else {
      // Default: copy "before" content to clipboard
      navigator.clipboard.writeText(entry.before)
      alert("Poprzednia wersja skopiowana do schowka")
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl max-h-[80vh] bg-neutral-900 border border-neutral-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-700 bg-neutral-800/50">
          <div className="flex items-center gap-3">
            <RotateCcw className="w-5 h-5 text-blue-400" />
            <h2 className="text-lg font-semibold text-neutral-100">Historia zmian</h2>
            <span className="text-xs text-neutral-500">
              ({entries.length} {entries.length === 1 ? "wpis" : "wpisów"})
            </span>
          </div>
          <div className="flex items-center gap-2">
            {entries.length > 0 && (
              <button
                onClick={handleClearAll}
                className="px-3 py-1.5 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors"
              >
                Wyczyść wszystko
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 text-neutral-400 hover:text-neutral-200 hover:bg-neutral-700 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {entries.length === 0 ? (
            <div className="text-center py-12 text-neutral-500">
              <RotateCcw className="w-10 h-10 mx-auto mb-3 opacity-30" />
              <p>Brak zapisanych zmian</p>
              <p className="text-xs mt-1">Snapshoty pojawią się po edycji plików</p>
            </div>
          ) : (
            entries.map((entry) => {
              const isExpanded = expandedId === entry.id
              const diff = getDiffSummary(entry)

              return (
                <div key={entry.id} className="bg-neutral-800/50 border border-neutral-700 rounded-xl overflow-hidden">
                  {/* Entry Header */}
                  <div
                    onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                    className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-neutral-700/30 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 text-neutral-500" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-neutral-500" />
                      )}
                      <FileCode className="w-4 h-4 text-blue-400" />
                      <div>
                        <p className="text-sm text-neutral-200 font-medium">{entry.file.split("/").pop()}</p>
                        <p className="text-xs text-neutral-500">{entry.file}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span
                        className={`text-xs px-2 py-0.5 rounded ${
                          diff.changeType === "added"
                            ? "bg-green-500/20 text-green-400"
                            : diff.changeType === "removed"
                              ? "bg-red-500/20 text-red-400"
                              : "bg-amber-500/20 text-amber-400"
                        }`}
                      >
                        {diff.changeType === "added"
                          ? "dodano"
                          : diff.changeType === "removed"
                            ? "usunięto"
                            : "zmieniono"}
                      </span>
                      <div className="flex items-center gap-1 text-xs text-neutral-500">
                        <Clock className="w-3 h-3" />
                        {new Date(entry.timestamp).toLocaleTimeString("pl-PL", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Content */}
                  {isExpanded && (
                    <div className="border-t border-neutral-700">
                      {entry.description && (
                        <p className="px-4 py-2 text-xs text-neutral-400 bg-neutral-800/30">{entry.description}</p>
                      )}

                      {/* View Toggle */}
                      <div className="flex items-center gap-2 px-4 py-2 bg-neutral-800/30 border-b border-neutral-700">
                        <button
                          onClick={() => setViewMode("before")}
                          className={`px-3 py-1 text-xs rounded-lg transition-colors ${
                            viewMode === "before"
                              ? "bg-blue-500/20 text-blue-400"
                              : "text-neutral-500 hover:text-neutral-300"
                          }`}
                        >
                          Przed ({diff.linesBefore} linii)
                        </button>
                        <button
                          onClick={() => setViewMode("after")}
                          className={`px-3 py-1 text-xs rounded-lg transition-colors ${
                            viewMode === "after"
                              ? "bg-blue-500/20 text-blue-400"
                              : "text-neutral-500 hover:text-neutral-300"
                          }`}
                        >
                          Po ({diff.linesAfter} linii)
                        </button>
                      </div>

                      {/* Code Preview */}
                      <div className="max-h-48 overflow-auto">
                        <pre className="p-4 text-xs text-neutral-300 font-mono whitespace-pre-wrap break-all">
                          {viewMode === "before" ? entry.before : entry.after}
                        </pre>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center justify-between px-4 py-3 bg-neutral-800/30 border-t border-neutral-700">
                        <button
                          onClick={() => handleRestore(entry)}
                          className="flex items-center gap-2 px-3 py-1.5 text-xs text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 rounded-lg transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Przywróć poprzednią wersję
                        </button>
                        <button
                          onClick={() => handleRemove(entry.id)}
                          className="flex items-center gap-2 px-3 py-1.5 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Usuń
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      </div>
    </div>
  )
}
