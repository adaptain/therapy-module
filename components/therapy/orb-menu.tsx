"use client"

import { cn } from "@/lib/utils"
import { X, MessageCircle, Settings2 } from "lucide-react"

interface OrbMenuProps {
  isOpen: boolean
  onClose: () => void
  onRelationshipStyle: () => void
}

export function OrbMenu({ isOpen, onClose, onRelationshipStyle }: OrbMenuProps) {
  if (!isOpen) return null

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm transition-opacity duration-300"
        onClick={onClose}
      />

      {/* Menu */}
      <div
        className={cn(
          "fixed z-50 left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2",
          "w-[280px] max-w-[90vw]",
          "bg-neutral-900/95 backdrop-blur-xl",
          "border border-white/[0.08]",
          "rounded-[24px]",
          "shadow-[0_8px_32px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,215,0,0.05)]",
          "p-4",
          "transition-all duration-300 ease-out",
          isOpen ? "opacity-100 scale-100" : "opacity-0 scale-95",
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/[0.06]">
          <span className="text-white/70 text-sm font-medium">Opcje</span>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/10 transition-colors">
            <X className="w-4 h-4 text-white/50" />
          </button>
        </div>

        {/* Menu items */}
        <div className="space-y-2">
          {/* Option 1: Zostań tu */}
          <button
            onClick={onClose}
            className={cn(
              "w-full flex items-center gap-3 p-3 rounded-xl",
              "text-left text-white/80",
              "hover:bg-white/[0.06] active:scale-[0.98]",
              "transition-all duration-200",
            )}
          >
            <div className="w-9 h-9 rounded-full bg-white/[0.05] flex items-center justify-center">
              <div className="w-2 h-2 rounded-full bg-cyan-400" />
            </div>
            <div>
              <div className="font-medium text-sm">Zostań tu</div>
              <div className="text-xs text-white/40">Kontynuuj rozmowę</div>
            </div>
          </button>

          {/* Option 2: Zmień fokus rozmowy (placeholder) */}
          <button
            onClick={onClose}
            className={cn(
              "w-full flex items-center gap-3 p-3 rounded-xl",
              "text-left text-white/80",
              "hover:bg-white/[0.06] active:scale-[0.98]",
              "transition-all duration-200",
            )}
          >
            <div className="w-9 h-9 rounded-full bg-white/[0.05] flex items-center justify-center">
              <MessageCircle className="w-4 h-4 text-purple-400" />
            </div>
            <div>
              <div className="font-medium text-sm">Zmień fokus rozmowy</div>
              <div className="text-xs text-white/40">Przejdź do innego tematu</div>
            </div>
          </button>

          {/* Option 3: Relationship Style */}
          <button
            onClick={() => {
              onClose()
              onRelationshipStyle()
            }}
            className={cn(
              "w-full flex items-center gap-3 p-3 rounded-xl",
              "text-left text-white/80",
              "bg-gradient-to-r from-cyan-500/10 to-purple-500/10",
              "border border-cyan-500/20",
              "hover:from-cyan-500/15 hover:to-purple-500/15",
              "active:scale-[0.98]",
              "transition-all duration-200",
            )}
          >
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-500/20 to-purple-500/20 flex items-center justify-center">
              <Settings2 className="w-4 h-4 text-cyan-300" />
            </div>
            <div>
              <div className="font-medium text-sm text-cyan-200">Jak chcesz, żebym z Tobą rozmawiał?</div>
              <div className="text-xs text-white/40">Dostosuj styl relacji</div>
            </div>
          </button>
        </div>
      </div>
    </>
  )
}

export default OrbMenu
