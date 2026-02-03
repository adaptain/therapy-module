"use client"

import { useMemo } from "react"
import type { InsightCategory, Insight } from "@/lib/adaptain/insight"

interface InsightVisualizationProps {
  category: InsightCategory
  summaryText?: string
  language: "pl" | "en"
  compact?: boolean
  insights?: Insight[]
  animateBuild?: boolean
  buildDurationMs?: number
}

export function InsightVisualization({
  category,
  summaryText,
  language,
  compact = false,
  insights,
  animateBuild = false,
  buildDurationMs = 2400,
}: InsightVisualizationProps) {
  const prefersReducedMotion = useMemo(() => {
    if (typeof window === "undefined") return false
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches
  }, [])

  // Disable animation if reduced motion is preferred
  const shouldAnimate = animateBuild && !prefersReducedMotion

  // Generate deterministic seed from summary text for stable visuals (base layer)
  const seed = useMemo(() => {
    if (!summaryText) return 42
    let hash = 0
    for (let i = 0; i < summaryText.length; i++) {
      const char = summaryText.charCodeAt(i)
      hash = (hash << 5) - hash + char
      hash = hash & hash
    }
    return Math.abs(hash)
  }, [summaryText])

  // Seeded random for consistent visuals
  const seededRandom = (offset: number) => {
    const x = Math.sin(seed + offset) * 10000
    return x - Math.floor(x)
  }

  const insightFragments = useMemo(() => {
    if (!insights || insights.length === 0) return []

    // Cap to 6 insights for performance
    const cappedInsights = insights.slice(0, 6)

    return cappedInsights.map((insight, index) => {
      // Deterministic hash from insight data
      const insightKey = insight.id || insight.quote || insight.coreInsight || JSON.stringify(insight)
      let fragmentHash = 0
      for (let i = 0; i < insightKey.length; i++) {
        const char = insightKey.charCodeAt(i)
        fragmentHash = (fragmentHash << 5) - fragmentHash + char
        fragmentHash = fragmentHash & fragmentHash
      }
      fragmentHash = Math.abs(fragmentHash)

      // Seeded random for this fragment
      const fragRandom = (offset: number) => {
        const x = Math.sin(fragmentHash + offset) * 10000
        return x - Math.floor(x)
      }

      // Derive fragment parameters deterministically
      const angle = (index / 6) * Math.PI * 2 + fragRandom(0) * 0.5
      const distance = 20 + fragRandom(1) * 30
      const cx = 75 + Math.cos(angle) * distance
      const cy = 50 + Math.sin(angle) * distance
      const curveDirection = fragRandom(2) > 0.5 ? 1 : -1
      const curveAmplitude = 5 + fragRandom(3) * 15
      const nodeCount = 2 + Math.floor(fragRandom(4) * 3)
      const weight = 0.5 + fragRandom(5) * 1

      // Use insight category for accent color, fall back to dominant category
      const fragmentCategory = insight.category || category

      return {
        index,
        hash: fragmentHash,
        cx,
        cy,
        angle,
        distance,
        curveDirection,
        curveAmplitude,
        nodeCount,
        weight,
        category: fragmentCategory,
        fragRandom,
      }
    })
  }, [insights, category])

  const totalElements = insightFragments.length + 4 // fragments + base elements
  const staggerDelay = shouldAnimate ? buildDurationMs / (totalElements + 2) : 0

  const title = language === "pl" ? "Ślad zrozumienia" : "Insight Trace"
  const caption = language === "pl" ? "Zapis rezonansu tej sesji" : "Resonance imprint of this session"

  const getAnimationProps = (elementIndex: number) => {
    if (!shouldAnimate) {
      return {
        style: {},
        className: "",
      }
    }
    return {
      style: {
        animation: `sigilBuildIn ${buildDurationMs * 0.4}ms ease-out ${elementIndex * staggerDelay}ms both`,
      },
      className: "",
    }
  }

  if (compact) {
    return (
      <div className="w-full max-w-[180px] mx-auto my-3">
        <div className="rounded-xl p-3 bg-white/[0.03] border border-white/[0.05] overflow-hidden relative">
          {/* Title */}
          <p className="text-[8px] uppercase tracking-widest text-center text-muted-foreground/50 mb-2">{title}</p>

          {/* Visualization container - smaller */}
          <div className="relative h-20 flex items-center justify-center">
            {category === "cognitive" && (
              <CognitiveVisualization
                seed={seed}
                seededRandom={seededRandom}
                compact
                insightFragments={insightFragments}
                shouldAnimate={shouldAnimate}
                staggerDelay={staggerDelay}
                buildDurationMs={buildDurationMs}
              />
            )}
            {category === "emotional" && (
              <EmotionalVisualization
                seed={seed}
                seededRandom={seededRandom}
                compact
                insightFragments={insightFragments}
                shouldAnimate={shouldAnimate}
                staggerDelay={staggerDelay}
                buildDurationMs={buildDurationMs}
              />
            )}
            {category === "somatic" && (
              <SomaticVisualization
                seed={seed}
                seededRandom={seededRandom}
                compact
                insightFragments={insightFragments}
                shouldAnimate={shouldAnimate}
                staggerDelay={staggerDelay}
                buildDurationMs={buildDurationMs}
              />
            )}
          </div>

          {/* Caption */}
          <p className="text-[7px] text-center text-muted-foreground/30 mt-2 italic">{caption}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full max-w-xs mx-auto">
      <style jsx>{`
        @keyframes sigilBuildIn {
          0% {
            opacity: 0;
            transform: translateY(3px) scale(0.96);
          }
          100% {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>

      <div className="glass-card-elevated rounded-2xl p-4 overflow-hidden relative">
        {/* Title */}
        <p className="text-[10px] uppercase tracking-widest text-center text-muted-foreground/60 mb-3">{title}</p>

        {/* Visualization container */}
        <div className="relative h-32 flex items-center justify-center">
          {category === "cognitive" && (
            <CognitiveVisualization
              seed={seed}
              seededRandom={seededRandom}
              insightFragments={insightFragments}
              shouldAnimate={shouldAnimate}
              staggerDelay={staggerDelay}
              buildDurationMs={buildDurationMs}
            />
          )}
          {category === "emotional" && (
            <EmotionalVisualization
              seed={seed}
              seededRandom={seededRandom}
              insightFragments={insightFragments}
              shouldAnimate={shouldAnimate}
              staggerDelay={staggerDelay}
              buildDurationMs={buildDurationMs}
            />
          )}
          {category === "somatic" && (
            <SomaticVisualization
              seed={seed}
              seededRandom={seededRandom}
              insightFragments={insightFragments}
              shouldAnimate={shouldAnimate}
              staggerDelay={staggerDelay}
              buildDurationMs={buildDurationMs}
            />
          )}
        </div>

        {/* Caption */}
        <p className="text-[9px] text-center text-muted-foreground/40 mt-3 italic">{caption}</p>
      </div>
    </div>
  )
}

interface InsightFragment {
  index: number
  hash: number
  cx: number
  cy: number
  angle: number
  distance: number
  curveDirection: number
  curveAmplitude: number
  nodeCount: number
  weight: number
  category: InsightCategory
  fragRandom: (offset: number) => number
}

interface VisualizationProps {
  seed: number
  seededRandom: (n: number) => number
  compact?: boolean
  insightFragments?: InsightFragment[]
  shouldAnimate?: boolean
  staggerDelay?: number
  buildDurationMs?: number
}

const FRAGMENT_COLORS: Record<InsightCategory, string> = {
  cognitive: "oklch(0.65 0.16 280)",
  emotional: "oklch(0.65 0.18 350)",
  somatic: "oklch(0.7 0.16 85)",
}

// Cognitive: structured grid/lines representing thought patterns
function CognitiveVisualization({
  seed,
  seededRandom,
  compact,
  insightFragments = [],
  shouldAnimate = false,
  staggerDelay = 0,
  buildDurationMs = 2400,
}: VisualizationProps) {
  const lines = useMemo(() => {
    const count = compact ? 5 : 7
    return Array.from({ length: count }, (_, i) => ({
      x1: 20 + seededRandom(i * 10) * 60,
      y1: 15 + i * (compact ? 12 : 15),
      x2: 60 + seededRandom(i * 10 + 1) * 60,
      y2: 20 + i * (compact ? 12 : 15) + seededRandom(i * 10 + 2) * 10,
      delay: i * 0.15,
      opacity: 0.3 + seededRandom(i * 10 + 3) * 0.5,
    }))
  }, [seed, seededRandom, compact])

  const nodes = useMemo(() => {
    const count = compact ? 3 : 5
    return Array.from({ length: count }, (_, i) => ({
      cx: 30 + seededRandom(i * 20) * 90,
      cy: 25 + seededRandom(i * 20 + 1) * (compact ? 50 : 80),
      r: (compact ? 2 : 3) + seededRandom(i * 20 + 2) * (compact ? 2 : 4),
      delay: i * 0.2,
    }))
  }, [seed, seededRandom, compact])

  const getAnimStyle = (elementIndex: number) => {
    if (!shouldAnimate) return {}
    return {
      animation: `sigilBuildIn ${buildDurationMs * 0.35}ms ease-out ${elementIndex * staggerDelay}ms both`,
    }
  }

  return (
    <svg viewBox="0 0 150 100" className="w-full h-full">
      <style>
        {`
          @keyframes sigilBuildIn {
            0% { opacity: 0; transform: translateY(3px) scale(0.96); }
            100% { opacity: 1; transform: translateY(0) scale(1); }
          }
        `}
      </style>
      <defs>
        <linearGradient id="cognitiveGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="oklch(0.6 0.18 280)" stopOpacity="0.8" />
          <stop offset="100%" stopColor="oklch(0.5 0.15 250)" stopOpacity="0.4" />
        </linearGradient>
      </defs>
      {/* Base layer - existing lines */}
      {lines.map((line, i) => (
        <line
          key={i}
          x1={line.x1}
          y1={line.y1}
          x2={line.x2}
          y2={line.y2}
          stroke="url(#cognitiveGrad)"
          strokeWidth={compact ? 1 : 1.5}
          strokeLinecap="round"
          opacity={line.opacity}
          className={shouldAnimate ? "" : "animate-in fade-in duration-700"}
          style={shouldAnimate ? getAnimStyle(i) : { animationDelay: `${line.delay}s` }}
        />
      ))}
      {/* Base layer - existing nodes */}
      {nodes.map((node, i) => (
        <circle
          key={i}
          cx={node.cx}
          cy={node.cy}
          r={node.r}
          fill="oklch(0.65 0.16 280)"
          opacity="0.7"
          className={shouldAnimate ? "" : "animate-in zoom-in duration-500"}
          style={shouldAnimate ? getAnimStyle(lines.length + i) : { animationDelay: `${node.delay}s` }}
        />
      ))}
      {insightFragments.map((frag, fi) => {
        const fragColor = FRAGMENT_COLORS[frag.category]
        const fragmentLines = Array.from({ length: frag.nodeCount }, (_, li) => {
          const startX = frag.cx + frag.fragRandom(li * 10) * 20 - 10
          const startY = frag.cy + frag.fragRandom(li * 10 + 1) * 20 - 10
          const endX = startX + frag.fragRandom(li * 10 + 2) * 25 * frag.curveDirection
          const endY = startY + frag.fragRandom(li * 10 + 3) * 15
          return { startX, startY, endX, endY }
        })
        const baseIndex = lines.length + nodes.length + fi * 2
        return (
          <g key={`frag-${fi}`} style={shouldAnimate ? getAnimStyle(baseIndex) : undefined}>
            {fragmentLines.map((fl, li) => (
              <line
                key={`fl-${fi}-${li}`}
                x1={fl.startX}
                y1={fl.startY}
                x2={fl.endX}
                y2={fl.endY}
                stroke={fragColor}
                strokeWidth={frag.weight}
                strokeLinecap="round"
                opacity={0.5 + frag.fragRandom(li + 100) * 0.3}
                className={shouldAnimate ? "" : "animate-in fade-in zoom-in duration-700"}
                style={shouldAnimate ? {} : { animationDelay: `${0.3 + fi * 0.15}s` }}
              />
            ))}
            <circle
              cx={frag.cx}
              cy={frag.cy}
              r={compact ? 2 : 3}
              fill={fragColor}
              opacity="0.8"
              className={shouldAnimate ? "" : "animate-in zoom-in duration-500"}
              style={shouldAnimate ? {} : { animationDelay: `${0.4 + fi * 0.12}s` }}
            />
          </g>
        )
      })}
    </svg>
  )
}

// Emotional: flowing waves representing emotion
function EmotionalVisualization({
  seed,
  seededRandom,
  compact,
  insightFragments = [],
  shouldAnimate = false,
  staggerDelay = 0,
  buildDurationMs = 2400,
}: VisualizationProps) {
  const waves = useMemo(() => {
    const count = compact ? 3 : 4
    return Array.from({ length: count }, (_, i) => {
      const amplitude = (compact ? 8 : 10) + seededRandom(i * 15) * (compact ? 10 : 15)
      const frequency = 0.03 + seededRandom(i * 15 + 1) * 0.02
      const phase = seededRandom(i * 15 + 2) * Math.PI * 2
      const yBase = (compact ? 20 : 30) + i * (compact ? 18 : 22)

      let d = `M 0 ${yBase}`
      for (let x = 0; x <= 150; x += 5) {
        const y = yBase + Math.sin(x * frequency + phase) * amplitude
        d += ` L ${x} ${y}`
      }

      return {
        d,
        delay: i * 0.2,
        opacity: 0.4 + seededRandom(i * 15 + 3) * 0.4,
        strokeWidth: (compact ? 1 : 1.5) + seededRandom(i * 15 + 4) * (compact ? 1 : 1.5),
      }
    })
  }, [seed, seededRandom, compact])

  const getAnimStyle = (elementIndex: number) => {
    if (!shouldAnimate) return {}
    return {
      animation: `sigilBuildIn ${buildDurationMs * 0.35}ms ease-out ${elementIndex * staggerDelay}ms both`,
    }
  }

  return (
    <svg viewBox="0 0 150 100" className="w-full h-full">
      <style>
        {`
          @keyframes sigilBuildIn {
            0% { opacity: 0; transform: translateY(3px) scale(0.96); }
            100% { opacity: 1; transform: translateY(0) scale(1); }
          }
        `}
      </style>
      <defs>
        <linearGradient id="emotionalGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="oklch(0.65 0.2 350)" stopOpacity="0.8" />
          <stop offset="50%" stopColor="oklch(0.6 0.22 330)" stopOpacity="0.6" />
          <stop offset="100%" stopColor="oklch(0.55 0.18 310)" stopOpacity="0.4" />
        </linearGradient>
      </defs>
      {waves.map((wave, i) => (
        <path
          key={i}
          d={wave.d}
          fill="none"
          stroke="url(#emotionalGrad)"
          strokeWidth={wave.strokeWidth}
          strokeLinecap="round"
          opacity={wave.opacity}
          className={shouldAnimate ? "" : "animate-in fade-in slide-in-from-left-4 duration-1000"}
          style={shouldAnimate ? getAnimStyle(i) : { animationDelay: `${wave.delay}s` }}
        />
      ))}
      {insightFragments.map((frag, fi) => {
        const fragColor = FRAGMENT_COLORS[frag.category]
        const startX = frag.cx - 15
        const startY = frag.cy
        const amplitude = frag.curveAmplitude * 0.6

        let d = `M ${startX} ${startY}`
        for (let x = 0; x <= 30; x += 3) {
          const y = startY + Math.sin((x + frag.hash) * 0.3) * amplitude * frag.curveDirection
          d += ` L ${startX + x} ${y}`
        }

        const baseIndex = waves.length + fi
        return (
          <g key={`frag-${fi}`} style={shouldAnimate ? getAnimStyle(baseIndex) : undefined}>
            <path
              d={d}
              fill="none"
              stroke={fragColor}
              strokeWidth={frag.weight}
              strokeLinecap="round"
              opacity={0.6}
              className={shouldAnimate ? "" : "animate-in fade-in slide-in-from-left-2 duration-700"}
              style={shouldAnimate ? {} : { animationDelay: `${0.5 + fi * 0.15}s` }}
            />
            <circle
              cx={startX}
              cy={startY}
              r={compact ? 1.5 : 2}
              fill={fragColor}
              opacity="0.7"
              className={shouldAnimate ? "" : "animate-in zoom-in duration-500"}
              style={shouldAnimate ? {} : { animationDelay: `${0.6 + fi * 0.12}s` }}
            />
          </g>
        )
      })}
    </svg>
  )
}

// Somatic: concentric rings/pulse representing body awareness
function SomaticVisualization({
  seed,
  seededRandom,
  compact,
  insightFragments = [],
  shouldAnimate = false,
  staggerDelay = 0,
  buildDurationMs = 2400,
}: VisualizationProps) {
  const rings = useMemo(() => {
    const count = compact ? 4 : 5
    return Array.from({ length: count }, (_, i) => ({
      r: (compact ? 10 : 15) + i * (compact ? 10 : 12),
      delay: i * 0.15,
      opacity: 0.6 - i * 0.1,
      strokeWidth: (compact ? 1.5 : 2) - i * 0.3,
    }))
  }, [seed, compact])

  const pulseNodes = useMemo(() => {
    const count = compact ? 4 : 6
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + seededRandom(i * 5) * 0.5
      const distance = (compact ? 25 : 35) + seededRandom(i * 5 + 1) * (compact ? 15 : 20)
      return {
        cx: 75 + Math.cos(angle) * distance,
        cy: 50 + Math.sin(angle) * distance,
        r: (compact ? 1.5 : 2) + seededRandom(i * 5 + 2) * (compact ? 2 : 3),
        delay: 0.5 + i * 0.1,
      }
    })
  }, [seed, seededRandom, compact])

  const getAnimStyle = (elementIndex: number) => {
    if (!shouldAnimate) return {}
    return {
      animation: `sigilBuildIn ${buildDurationMs * 0.35}ms ease-out ${elementIndex * staggerDelay}ms both`,
    }
  }

  return (
    <svg viewBox="0 0 150 100" className="w-full h-full">
      <style>
        {`
          @keyframes sigilBuildIn {
            0% { opacity: 0; transform: translateY(3px) scale(0.96); }
            100% { opacity: 1; transform: translateY(0) scale(1); }
          }
        `}
      </style>
      <defs>
        <radialGradient id="somaticGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="oklch(0.7 0.18 85)" stopOpacity="0.8" />
          <stop offset="100%" stopColor="oklch(0.6 0.15 60)" stopOpacity="0.3" />
        </radialGradient>
      </defs>
      {rings.map((ring, i) => (
        <circle
          key={i}
          cx="75"
          cy="50"
          r={ring.r}
          fill="none"
          stroke="url(#somaticGrad)"
          strokeWidth={ring.strokeWidth}
          opacity={ring.opacity}
          className={shouldAnimate ? "" : "animate-in zoom-in duration-700"}
          style={shouldAnimate ? getAnimStyle(i) : { animationDelay: `${ring.delay}s` }}
        />
      ))}
      {pulseNodes.map((node, i) => (
        <circle
          key={`node-${i}`}
          cx={node.cx}
          cy={node.cy}
          r={node.r}
          fill="oklch(0.75 0.16 85)"
          opacity="0.7"
          className={shouldAnimate ? "" : "animate-in fade-in duration-500"}
          style={shouldAnimate ? getAnimStyle(rings.length + i) : { animationDelay: `${node.delay}s` }}
        />
      ))}
      {insightFragments.map((frag, fi) => {
        const fragColor = FRAGMENT_COLORS[frag.category]
        const arcRadius = 20 + frag.distance * 0.8
        const startAngle = frag.angle - 0.3
        const endAngle = frag.angle + 0.3
        const startX = 75 + Math.cos(startAngle) * arcRadius
        const startY = 50 + Math.sin(startAngle) * arcRadius
        const endX = 75 + Math.cos(endAngle) * arcRadius
        const endY = 50 + Math.sin(endAngle) * arcRadius

        const d = `M ${startX} ${startY} A ${arcRadius} ${arcRadius} 0 0 1 ${endX} ${endY}`
        const baseIndex = rings.length + pulseNodes.length + fi

        return (
          <g key={`frag-${fi}`} style={shouldAnimate ? getAnimStyle(baseIndex) : undefined}>
            <path
              d={d}
              fill="none"
              stroke={fragColor}
              strokeWidth={frag.weight + 0.5}
              strokeLinecap="round"
              opacity={0.7}
              className={shouldAnimate ? "" : "animate-in fade-in zoom-in duration-700"}
              style={shouldAnimate ? {} : { animationDelay: `${0.4 + fi * 0.15}s` }}
            />
            <circle
              cx={frag.cx}
              cy={frag.cy}
              r={compact ? 2 : 2.5}
              fill={fragColor}
              opacity="0.8"
              className={shouldAnimate ? "" : "animate-in zoom-in duration-500"}
              style={shouldAnimate ? {} : { animationDelay: `${0.5 + fi * 0.12}s` }}
            />
          </g>
        )
      })}
      {/* Center pulse */}
      <circle
        cx="75"
        cy="50"
        r={compact ? 5 : 8}
        fill="oklch(0.8 0.15 85)"
        opacity="0.8"
        className="animate-pulse"
        style={{ animationDuration: "2s" }}
      />
    </svg>
  )
}
