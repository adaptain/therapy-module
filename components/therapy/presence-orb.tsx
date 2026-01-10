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

  // Simulate audio amplitude during speaking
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

  // Determine visual state
  const visualState = useMemo(() => {
    if (voiceState === "listening") return "listening"
    if (voiceState === "thinking") return "thinking"
    if (voiceState === "speaking") return "speaking"
    if (emotionalState === "empathetic" || sessionStage === "integration") return "empathetic"
    return "idle"
  }, [voiceState, emotionalState, sessionStage])

  const mobileReduction = isMobile ? 0.6 : 1

  // State-specific configurations
  const stateConfig = useMemo(() => {
    switch (visualState) {
      case "idle":
        return {
          coreColor: "from-blue-600/80 via-blue-500/60 to-indigo-600/40",
          haloColor: "rgba(59, 130, 246, 0.15)",
          glowIntensity: "shadow-[0_0_60px_rgba(59,130,246,0.3)]",
          breathingSpeed: "6s",
          particleDensity: Math.round(8 * mobileReduction),
          showBreathingRings: true,
        }
      case "listening":
        return {
          coreColor: "from-cyan-500/80 via-blue-400/60 to-teal-500/40",
          haloColor: "rgba(34, 211, 238, 0.2)",
          glowIntensity: "shadow-[0_0_80px_rgba(34,211,238,0.4)]",
          breathingSpeed: "4s",
          particleDensity: Math.round(12 * mobileReduction),
          showBreathingRings: false,
        }
      case "thinking":
        return {
          coreColor: "from-violet-600/90 via-purple-500/70 to-indigo-600/50",
          haloColor: "rgba(139, 92, 246, 0.25)",
          glowIntensity: "shadow-[0_0_100px_rgba(139,92,246,0.5)]",
          breathingSpeed: "3s",
          particleDensity: Math.round(20 * mobileReduction),
          showBreathingRings: false,
        }
      case "speaking":
        return {
          coreColor: "from-blue-500/80 via-teal-400/60 to-cyan-500/40",
          haloColor: "rgba(20, 184, 166, 0.2)",
          glowIntensity: "shadow-[0_0_90px_rgba(20,184,166,0.4)]",
          breathingSpeed: "2s",
          particleDensity: Math.round(15 * mobileReduction),
          showBreathingRings: false,
        }
      case "empathetic":
        return {
          coreColor: "from-purple-500/70 via-violet-400/50 to-indigo-500/30",
          haloColor: "rgba(168, 85, 247, 0.15)",
          glowIntensity: "shadow-[0_0_70px_rgba(168,85,247,0.3)]",
          breathingSpeed: "7s",
          particleDensity: Math.round(6 * mobileReduction),
          showBreathingRings: true,
        }
      default:
        return {
          coreColor: "from-blue-600/80 via-blue-500/60 to-indigo-600/40",
          haloColor: "rgba(59, 130, 246, 0.15)",
          glowIntensity: "shadow-[0_0_60px_rgba(59,130,246,0.3)]",
          breathingSpeed: "6s",
          particleDensity: Math.round(8 * mobileReduction),
          showBreathingRings: true,
        }
    }
  }, [visualState, mobileReduction])

  // Generate particles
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
      {/* Outermost ambient field - reduced intensity on mobile */}
      <div
        className={`absolute inset-0 rounded-full blur-3xl transition-all duration-1000 ${
          isActive ? (isMobile ? "opacity-45" : "opacity-60") : isMobile ? "opacity-20" : "opacity-30"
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
          opacity: voiceState === "speaking" ? 0.6 + audioAmplitude * 0.4 : voiceState === "listening" ? 0.5 : 0.2,
          boxShadow: `0 0 ${20 + audioAmplitude * (isMobile ? 20 : 30)}px ${stateConfig.haloColor}`,
        }}
      />

      {/* Breathing rings (only in calm/empathetic states) */}
      {stateConfig.showBreathingRings && (
        <>
          <div
            className="absolute rounded-full border border-blue-400/20"
            style={{
              width: `${ringBaseSizes[0]}px`,
              height: `${ringBaseSizes[0]}px`,
              animation: `breathe-ring ${stateConfig.breathingSpeed} ease-in-out infinite`,
            }}
          />
          <div
            className="absolute rounded-full border border-indigo-400/15"
            style={{
              width: `${ringBaseSizes[1]}px`,
              height: `${ringBaseSizes[1]}px`,
              animation: `breathe-ring ${stateConfig.breathingSpeed} ease-in-out infinite 0.5s`,
            }}
          />
          <div
            className="absolute rounded-full border border-violet-400/10"
            style={{
              width: `${ringBaseSizes[2]}px`,
              height: `${ringBaseSizes[2]}px`,
              animation: `breathe-ring ${stateConfig.breathingSpeed} ease-in-out infinite 1s`,
            }}
          />
        </>
      )}

      {/* Thinking - rotational inner layers - scaled for mobile */}
      {visualState === "thinking" && (
        <>
          <div
            className="absolute rounded-full border border-violet-500/30"
            style={{
              width: isMobile ? "90px" : "144px",
              height: isMobile ? "90px" : "144px",
              animation: "spin 8s linear infinite",
            }}
          />
          <div
            className="absolute rounded-full border border-purple-400/40"
            style={{
              width: isMobile ? "70px" : "112px",
              height: isMobile ? "70px" : "112px",
              animation: "spin 6s linear infinite reverse",
            }}
          />
          <div
            className="absolute rounded-full border border-indigo-400/50"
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
                  ? "rgba(139, 92, 246, 0.8)"
                  : visualState === "speaking"
                    ? "rgba(20, 184, 166, 0.7)"
                    : visualState === "listening"
                      ? "rgba(34, 211, 238, 0.7)"
                      : "rgba(99, 102, 241, 0.6)",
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
            className="absolute rounded-full bg-teal-400/10"
            style={{
              width: `${(isMobile ? 70 : 100) + audioAmplitude * (isMobile ? 40 : 60)}px`,
              height: `${(isMobile ? 70 : 100) + audioAmplitude * (isMobile ? 40 : 60)}px`,
              animation: "pulse-wave 1s ease-out infinite",
            }}
          />
          <div
            className="absolute rounded-full bg-cyan-400/10"
            style={{
              width: `${(isMobile ? 55 : 80) + audioAmplitude * (isMobile ? 25 : 40)}px`,
              height: `${(isMobile ? 55 : 80) + audioAmplitude * (isMobile ? 25 : 40)}px`,
              animation: "pulse-wave 1s ease-out infinite 0.3s",
            }}
          />
        </>
      )}

      {/* Core light - emotional center */}
      <div
        className={`relative rounded-full transition-all duration-700 ${stateConfig.glowIntensity}`}
        style={{
          width: visualState === "speaking" ? `${coreSize + audioAmplitude * (isMobile ? 12 : 20)}px` : `${coreSize}px`,
          height:
            visualState === "speaking" ? `${coreSize + audioAmplitude * (isMobile ? 12 : 20)}px` : `${coreSize}px`,
          animation: `core-breathe ${stateConfig.breathingSpeed} ease-in-out infinite`,
        }}
      >
        {/* Inner gradient core */}
        <div
          className={`absolute inset-0 rounded-full bg-gradient-radial ${stateConfig.coreColor}`}
          style={{
            background: `radial-gradient(circle at 30% 30%, 
              ${
                visualState === "thinking"
                  ? "rgba(139, 92, 246, 0.9)"
                  : visualState === "speaking"
                    ? "rgba(20, 184, 166, 0.9)"
                    : visualState === "listening"
                      ? "rgba(34, 211, 238, 0.9)"
                      : visualState === "empathetic"
                        ? "rgba(168, 85, 247, 0.8)"
                        : "rgba(59, 130, 246, 0.8)"
              } 0%,
              ${
                visualState === "thinking"
                  ? "rgba(99, 102, 241, 0.6)"
                  : visualState === "speaking"
                    ? "rgba(59, 130, 246, 0.6)"
                    : visualState === "listening"
                      ? "rgba(59, 130, 246, 0.6)"
                      : visualState === "empathetic"
                        ? "rgba(139, 92, 246, 0.5)"
                        : "rgba(79, 70, 229, 0.5)"
              } 50%,
              ${visualState === "empathetic" ? "rgba(99, 102, 241, 0.3)" : "rgba(67, 56, 202, 0.3)"} 100%)`,
          }}
        />

        {/* Core highlight */}
        <div className="absolute top-2 left-3 w-6 h-4 rounded-full bg-white/30 blur-sm" />

        {/* Listening - audio reactive inner ring */}
        {visualState === "listening" && (
          <div
            className="absolute inset-2 rounded-full border-2 border-cyan-300/50"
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
          background: "radial-gradient(circle, transparent 40%, rgba(0,0,0,0.1) 100%)",
        }}
      />

      {/* CSS Keyframes */}
      <style jsx>{`
        @keyframes breathe-ring {
          0%, 100% {
            transform: scale(1);
            opacity: 0.3;
          }
          50% {
            transform: scale(1.08);
            opacity: 0.15;
          }
        }

        @keyframes core-breathe {
          0%, 100% {
            transform: scale(1);
          }
          50% {
            transform: scale(1.05);
          }
        }

        @keyframes particle-orbit {
          0% {
            opacity: 0.3;
          }
          50% {
            opacity: 0.8;
          }
          100% {
            opacity: 0.3;
          }
        }

        @keyframes pulse-wave {
          0% {
            transform: scale(1);
            opacity: 0.4;
          }
          100% {
            transform: scale(2);
            opacity: 0;
          }
        }

        @keyframes listening-pulse {
          0%, 100% {
            transform: scale(1);
            opacity: 0.5;
          }
          50% {
            transform: scale(1.1);
            opacity: 0.3;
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
