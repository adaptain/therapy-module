"use client"

import { useMemo, useEffect, useState, useRef } from "react"
import type { VoiceState } from "./therapy-screen"
import type { SessionStage } from "@/lib/adaptain/types"

interface PresenceOrbProps {
  voiceState: VoiceState
  sessionStage: SessionStage
  isActive: boolean
  emotionalState?: "calm" | "focused" | "reflective" | "empathetic"
  isMobile?: boolean
}

export function PresenceOrb({
  voiceState,
  sessionStage,
  isActive,
  emotionalState = "calm",
  isMobile = false,
}: PresenceOrbProps) {
  const [audioAmplitude, setAudioAmplitude] = useState(0)
  const animationRef = useRef<number>(0)

  useEffect(() => {
    if (voiceState === "speaking") {
      const animate = () => {
        setAudioAmplitude(0.3 + Math.random() * 0.7)
        animationRef.current = requestAnimationFrame(animate)
      }
      animationRef.current = requestAnimationFrame(animate)
      return () => cancelAnimationFrame(animationRef.current)
    } else {
      setAudioAmplitude(0)
    }
  }, [voiceState])

  const visualState = useMemo(() => {
    if (voiceState === "listening") return "listening"
    if (voiceState === "thinking") return "thinking"
    if (voiceState === "speaking") return "speaking"
    if (emotionalState === "empathetic" || sessionStage === "integration") return "empathetic"
    return "idle"
  }, [voiceState, emotionalState, sessionStage])

  const mobileReduction = isMobile ? 0.6 : 1

  const stateConfig = useMemo(() => {
    switch (visualState) {
      case "idle":
        return {
          coreColor: "from-indigo-500/70 via-violet-500/50 to-purple-600/30",
          haloColor: "oklch(0.55 0.16 280 / 0.12)",
          glowIntensity: "shadow-[0_0_50px_oklch(0.55_0.16_280/0.25)]",
          breathingSpeed: "7s",
          particleDensity: Math.round(6 * mobileReduction),
          showBreathingRings: true,
        }
      case "listening":
        return {
          coreColor: "from-cyan-400/70 via-teal-400/50 to-blue-500/30",
          haloColor: "oklch(0.6 0.18 195 / 0.15)",
          glowIntensity: "shadow-[0_0_60px_oklch(0.6_0.18_195/0.35)]",
          breathingSpeed: "4s",
          particleDensity: Math.round(10 * mobileReduction),
          showBreathingRings: false,
        }
      case "thinking":
        return {
          coreColor: "from-violet-500/80 via-purple-400/60 to-indigo-500/40",
          haloColor: "oklch(0.55 0.2 280 / 0.2)",
          glowIntensity: "shadow-[0_0_80px_oklch(0.55_0.2_280/0.45)]",
          breathingSpeed: "3s",
          particleDensity: Math.round(16 * mobileReduction),
          showBreathingRings: false,
        }
      case "speaking":
        return {
          coreColor: "from-teal-400/70 via-cyan-400/50 to-blue-400/30",
          haloColor: "oklch(0.6 0.16 180 / 0.15)",
          glowIntensity: "shadow-[0_0_70px_oklch(0.6_0.16_180/0.35)]",
          breathingSpeed: "2s",
          particleDensity: Math.round(12 * mobileReduction),
          showBreathingRings: false,
        }
      case "empathetic":
        return {
          coreColor: "from-purple-400/60 via-violet-400/40 to-indigo-400/25",
          haloColor: "oklch(0.6 0.15 300 / 0.12)",
          glowIntensity: "shadow-[0_0_55px_oklch(0.6_0.15_300/0.28)]",
          breathingSpeed: "8s",
          particleDensity: Math.round(5 * mobileReduction),
          showBreathingRings: true,
        }
      default:
        return {
          coreColor: "from-indigo-500/70 via-violet-500/50 to-purple-600/30",
          haloColor: "oklch(0.55 0.16 280 / 0.12)",
          glowIntensity: "shadow-[0_0_50px_oklch(0.55_0.16_280/0.25)]",
          breathingSpeed: "7s",
          particleDensity: Math.round(6 * mobileReduction),
          showBreathingRings: true,
        }
    }
  }, [visualState, mobileReduction])

  // ... existing code for particles generation ...

  const particles = useMemo(() => {
    return Array.from({ length: stateConfig.particleDensity }, (_, i) => ({
      id: i,
      angle: (360 / stateConfig.particleDensity) * i,
      distance: isMobile ? 50 + Math.random() * 40 : 80 + Math.random() * 60,
      size: 2 + Math.random() * 3,
      duration: 3 + Math.random() * 4,
      delay: Math.random() * 2,
    }))
  }, [stateConfig.particleDensity, isMobile])

  const orbSize = isMobile ? "h-48 w-48 md:h-80 md:w-80" : "h-80 w-80"
  const coreSize = isMobile ? 60 : 80
  const ringBaseSizes = isMobile ? [120, 140, 160] : [180, 200, 220]
  const haloRingSize = isMobile ? 160 : 220

  return (
    <div className={`relative flex items-center justify-center ${orbSize}`}>
      <div
        className={`absolute inset-0 rounded-full blur-3xl transition-all duration-1000 ${
          isActive ? (isMobile ? "opacity-40" : "opacity-55") : isMobile ? "opacity-18" : "opacity-25"
        }`}
        style={{
          background: `radial-gradient(circle, ${stateConfig.haloColor} 0%, transparent 70%)`,
        }}
      />

      {/* Voice-reactive halo ring */}
      <div
        className="absolute rounded-full border transition-all duration-100"
        style={{
          width: `${haloRingSize + audioAmplitude * (isMobile ? 25 : 40)}px`,
          height: `${haloRingSize + audioAmplitude * (isMobile ? 25 : 40)}px`,
          borderColor: stateConfig.haloColor,
          borderWidth: voiceState === "listening" ? "2px" : `${1 + audioAmplitude * 3}px`,
          opacity: voiceState === "speaking" ? 0.5 + audioAmplitude * 0.35 : voiceState === "listening" ? 0.45 : 0.18,
          boxShadow: `0 0 ${15 + audioAmplitude * (isMobile ? 18 : 28)}px ${stateConfig.haloColor}`,
        }}
      />

      {stateConfig.showBreathingRings && (
        <>
          <div
            className="absolute rounded-full border border-indigo-400/15"
            style={{
              width: `${ringBaseSizes[0]}px`,
              height: `${ringBaseSizes[0]}px`,
              animation: `breathe-ring ${stateConfig.breathingSpeed} ease-in-out infinite`,
            }}
          />
          <div
            className="absolute rounded-full border border-violet-400/12"
            style={{
              width: `${ringBaseSizes[1]}px`,
              height: `${ringBaseSizes[1]}px`,
              animation: `breathe-ring ${stateConfig.breathingSpeed} ease-in-out infinite 0.5s`,
            }}
          />
          <div
            className="absolute rounded-full border border-purple-400/8"
            style={{
              width: `${ringBaseSizes[2]}px`,
              height: `${ringBaseSizes[2]}px`,
              animation: `breathe-ring ${stateConfig.breathingSpeed} ease-in-out infinite 1s`,
            }}
          />
        </>
      )}

      {/* Thinking - rotational inner layers */}
      {visualState === "thinking" && (
        <>
          <div
            className="absolute rounded-full border border-violet-400/25"
            style={{
              width: isMobile ? "90px" : "144px",
              height: isMobile ? "90px" : "144px",
              animation: "spin 8s linear infinite",
            }}
          />
          <div
            className="absolute rounded-full border border-purple-300/35"
            style={{
              width: isMobile ? "70px" : "112px",
              height: isMobile ? "70px" : "112px",
              animation: "spin 6s linear infinite reverse",
            }}
          />
          <div
            className="absolute rounded-full border border-indigo-300/45"
            style={{
              width: isMobile ? "50px" : "80px",
              height: isMobile ? "50px" : "80px",
              animation: "spin 4s linear infinite",
            }}
          />
        </>
      )}

      {/* Particle field */}
      <div className="absolute inset-0">
        {particles.map((particle) => (
          <div
            key={particle.id}
            className="absolute rounded-full"
            style={{
              width: `${particle.size}px`,
              height: `${particle.size}px`,
              left: "50%",
              top: "50%",
              marginLeft: `-${particle.size / 2}px`,
              marginTop: `-${particle.size / 2}px`,
              background:
                visualState === "thinking"
                  ? "oklch(0.65 0.18 280 / 0.75)"
                  : visualState === "speaking"
                    ? "oklch(0.65 0.16 180 / 0.7)"
                    : visualState === "listening"
                      ? "oklch(0.65 0.18 195 / 0.7)"
                      : "oklch(0.6 0.15 280 / 0.55)",
              boxShadow: `0 0 ${particle.size * 2}px currentColor`,
              animation: `particle-orbit ${particle.duration}s linear infinite`,
              animationDelay: `${particle.delay}s`,
              transform: `rotate(${particle.angle}deg) translateX(${particle.distance}px)`,
            }}
          />
        ))}
      </div>

      {/* Speaking - outward light waves */}
      {visualState === "speaking" && (
        <>
          <div
            className="absolute rounded-full bg-teal-400/8"
            style={{
              width: `${(isMobile ? 70 : 100) + audioAmplitude * (isMobile ? 40 : 60)}px`,
              height: `${(isMobile ? 70 : 100) + audioAmplitude * (isMobile ? 40 : 60)}px`,
              animation: "pulse-wave 1s ease-out infinite",
            }}
          />
          <div
            className="absolute rounded-full bg-cyan-400/8"
            style={{
              width: `${(isMobile ? 55 : 80) + audioAmplitude * (isMobile ? 25 : 40)}px`,
              height: `${(isMobile ? 55 : 80) + audioAmplitude * (isMobile ? 25 : 40)}px`,
              animation: "pulse-wave 1s ease-out infinite 0.3s",
            }}
          />
        </>
      )}

      <div
        className={`relative rounded-full transition-all duration-700 ${stateConfig.glowIntensity}`}
        style={{
          width: visualState === "speaking" ? `${coreSize + audioAmplitude * (isMobile ? 12 : 20)}px` : `${coreSize}px`,
          height:
            visualState === "speaking" ? `${coreSize + audioAmplitude * (isMobile ? 12 : 20)}px` : `${coreSize}px`,
          animation: `core-breathe ${stateConfig.breathingSpeed} ease-in-out infinite`,
        }}
      >
        <div
          className={`absolute inset-0 rounded-full bg-gradient-radial ${stateConfig.coreColor}`}
          style={{
            background: `radial-gradient(circle at 30% 30%, 
              ${
                visualState === "thinking"
                  ? "oklch(0.6 0.18 280 / 0.85)"
                  : visualState === "speaking"
                    ? "oklch(0.65 0.16 180 / 0.85)"
                    : visualState === "listening"
                      ? "oklch(0.65 0.18 195 / 0.85)"
                      : visualState === "empathetic"
                        ? "oklch(0.6 0.15 300 / 0.75)"
                        : "oklch(0.55 0.16 280 / 0.75)"
              } 0%,
              ${
                visualState === "thinking"
                  ? "oklch(0.5 0.15 270 / 0.55)"
                  : visualState === "speaking"
                    ? "oklch(0.55 0.14 200 / 0.55)"
                    : visualState === "listening"
                      ? "oklch(0.55 0.15 210 / 0.55)"
                      : visualState === "empathetic"
                        ? "oklch(0.5 0.14 290 / 0.45)"
                        : "oklch(0.5 0.14 275 / 0.45)"
              } 50%,
              ${visualState === "empathetic" ? "oklch(0.45 0.12 280 / 0.25)" : "oklch(0.42 0.12 270 / 0.25)"} 100%)`,
          }}
        />

        {/* Core highlight - more subtle */}
        <div className="absolute top-2 left-3 w-5 h-3.5 rounded-full bg-white/25 blur-sm" />

        {/* Listening - audio reactive inner ring */}
        {visualState === "listening" && (
          <div
            className="absolute inset-2 rounded-full border-2 border-cyan-300/40"
            style={{
              animation: "listening-pulse 2s ease-in-out infinite",
            }}
          />
        )}
      </div>

      {/* Soft vignette edge */}
      <div
        className="absolute inset-0 rounded-full pointer-events-none"
        style={{
          background: "radial-gradient(circle, transparent 40%, oklch(0 0 0 / 0.08) 100%)",
        }}
      />

      {/* CSS Keyframes */}
      <style jsx>{`
        @keyframes breathe-ring {
          0%, 100% {
            transform: scale(1);
            opacity: 0.25;
          }
          50% {
            transform: scale(1.06);
            opacity: 0.12;
          }
        }

        @keyframes core-breathe {
          0%, 100% {
            transform: scale(1);
          }
          50% {
            transform: scale(1.04);
          }
        }

        @keyframes particle-orbit {
          0% {
            opacity: 0.25;
          }
          50% {
            opacity: 0.7;
          }
          100% {
            opacity: 0.25;
          }
        }

        @keyframes pulse-wave {
          0% {
            transform: scale(1);
            opacity: 0.35;
          }
          100% {
            transform: scale(2);
            opacity: 0;
          }
        }

        @keyframes listening-pulse {
          0%, 100% {
            transform: scale(1);
            opacity: 0.4;
          }
          50% {
            transform: scale(1.08);
            opacity: 0.25;
          }
        }

        @keyframes spin {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  )
}
