"use client"
import { motion } from "framer-motion"

export type OrbState = "idle" | "listening" | "responding"

interface OrbitaAdaptainProps {
  state?: OrbState
  size?: "sm" | "md" | "lg"
  showLabel?: boolean
  onClick?: () => void
  isPlayingReflection?: boolean
}

export function OrbitaAdaptain({
  state = "idle",
  size = "md",
  showLabel = false,
  onClick,
  isPlayingReflection = false,
}: OrbitaAdaptainProps) {
  const sizeClasses = {
    sm: { container: "h-[160px]", aurora: "w-[140px] h-[140px]", orb: "w-[80px] h-[80px]", core: "w-[50px] h-[50px]" },
    md: {
      container: "h-[240px]",
      aurora: "w-[180px] h-[180px]",
      orb: "w-[120px] h-[120px]",
      core: "w-[70px] h-[70px]",
    },
    lg: {
      container: "h-[320px]",
      aurora: "w-[240px] h-[240px]",
      orb: "w-[160px] h-[160px]",
      core: "w-[100px] h-[100px]",
    },
  }

  const s = sizeClasses[size]

  const stateConfig = {
    idle: {
      pulseDuration: 9,
      floatDuration: 7,
      floatY: -3,
      glowOpacity: 0.25,
      ringScale: [1, 1.05, 1],
      coreScale: 1,
    },
    listening: {
      pulseDuration: 3,
      floatDuration: 3,
      floatY: -5,
      glowOpacity: 0.4,
      ringScale: [1, 1.1, 1],
      coreScale: 1.02,
    },
    responding: {
      pulseDuration: 1.6,
      floatDuration: 2,
      floatY: -7,
      glowOpacity: 0.55,
      ringScale: [1, 1.15, 1],
      coreScale: 1.04,
    },
  }

  const baseConfig = stateConfig[state]
  const config = isPlayingReflection
    ? {
        pulseDuration: 1.8,
        floatDuration: 2.5,
        floatY: -6,
        glowOpacity: 0.65,
        ringScale: [1, 1.12, 1],
        coreScale: 1.05,
      }
    : baseConfig

  const isActive = state !== "idle" || isPlayingReflection

  return (
    <div
      className={`relative flex flex-col items-center justify-center ${s.container} ${onClick ? "cursor-pointer" : ""}`}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") onClick()
            }
          : undefined
      }
    >
      {/* Aurora glow - gold */}
      <motion.div
        className={`absolute ${s.aurora} rounded-full blur-2xl z-0`}
        style={{
          background: isActive
            ? "radial-gradient(circle, rgba(255,211,105,0.3) 0%, rgba(242,201,76,0.15) 50%, transparent 70%)"
            : "radial-gradient(circle, rgba(242,201,76,0.2) 0%, rgba(230,183,74,0.1) 50%, transparent 70%)",
        }}
        animate={{
          opacity: [config.glowOpacity - 0.1, config.glowOpacity, config.glowOpacity - 0.1],
          scale: [1, 1.02, 1],
        }}
        transition={{
          duration: config.pulseDuration,
          repeat: Number.POSITIVE_INFINITY,
          ease: "easeInOut",
        }}
      />

      {isPlayingReflection && (
        <motion.div
          className={`absolute ${s.aurora} rounded-full blur-3xl z-0`}
          style={{
            background: "radial-gradient(circle, rgba(255,215,0,0.4) 0%, rgba(255,200,0,0.1) 60%, transparent 80%)",
          }}
          animate={{
            opacity: [0.3, 0.6, 0.3],
            scale: [1, 1.15, 1],
          }}
          transition={{
            duration: 1.8,
            repeat: Number.POSITIVE_INFINITY,
            ease: "easeInOut",
          }}
        />
      )}

      {/* Ring - gold border */}
      <motion.div
        className={`absolute ${s.aurora} rounded-full z-0`}
        style={{
          border: isActive ? "1px solid rgba(255,211,105,0.35)" : "1px solid rgba(242,201,76,0.18)",
        }}
        animate={{
          scale: config.ringScale,
          opacity: isActive ? [0.3, 0.55, 0.3] : [0.15, 0.3, 0.15],
        }}
        transition={{
          duration: config.pulseDuration,
          repeat: Number.POSITIVE_INFINITY,
          ease: "easeInOut",
        }}
      />

      {/* Main orb - gold gradient */}
      <motion.div
        className={`relative z-10 ${s.orb} rounded-full overflow-hidden`}
        style={{
          background: isActive
            ? "radial-gradient(circle at 38% 38%, rgba(255,211,105,1) 0%, rgba(242,201,76,0.95) 25%, rgba(204,163,55,0.95) 55%, rgba(153,122,41,1) 100%)"
            : "radial-gradient(circle at 38% 38%, rgba(242,201,76,0.95) 0%, rgba(230,183,74,0.9) 25%, rgba(184,146,59,0.95) 55%, rgba(133,106,35,1) 100%)",
          boxShadow: isPlayingReflection
            ? "0 0 40px rgba(255,215,0,0.5), 0 0 80px rgba(255,200,0,0.25), inset 0 -8px 20px rgba(102,76,20,0.5)"
            : isActive
              ? "0 0 30px rgba(255,211,105,0.4), 0 0 60px rgba(242,201,76,0.2), inset 0 -8px 20px rgba(102,76,20,0.5)"
              : "0 0 20px rgba(242,201,76,0.3), inset 0 -6px 15px rgba(102,76,20,0.4)",
        }}
        animate={{
          y: [0, config.floatY, 0],
          scale: [1, config.coreScale, 1],
        }}
        transition={{
          y: { duration: config.floatDuration, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" },
          scale: { duration: config.pulseDuration, repeat: Number.POSITIVE_INFINITY, ease: "easeInOut" },
        }}
      >
        {/* Inner core highlight */}
        <motion.div
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 ${s.core} rounded-full`}
          style={{
            background:
              "radial-gradient(circle at 45% 45%, rgba(255,245,220,0.4) 0%, rgba(255,230,180,0.2) 40%, transparent 70%)",
          }}
          animate={{
            opacity: isPlayingReflection ? [0.6, 0.9, 0.6] : isActive ? [0.5, 0.75, 0.5] : [0.35, 0.5, 0.35],
          }}
          transition={{
            duration: config.pulseDuration * 0.8,
            repeat: Number.POSITIVE_INFINITY,
            ease: "easeInOut",
          }}
        />

        {/* Specular highlight */}
        <div
          className="absolute top-[10%] left-[15%] w-[16%] h-[10%] rounded-full"
          style={{
            background:
              "radial-gradient(ellipse at 50% 50%, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.15) 50%, transparent 70%)",
          }}
        />
      </motion.div>

      {showLabel && <p className="text-sm text-white/40 text-center mt-4 tracking-wide z-10">Adaptain AI</p>}
    </div>
  )
}

export default OrbitaAdaptain
