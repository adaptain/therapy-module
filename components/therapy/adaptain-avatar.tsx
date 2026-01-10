"use client"

import { useMemo } from "react"
import type { VoiceState } from "./therapy-screen"
import type { SessionStage } from "@/lib/adaptain/types"

interface AdaptainAvatarProps {
  voiceState: VoiceState
  sessionStage: SessionStage
  isActive: boolean
}

export function AdaptainAvatar({ voiceState, sessionStage, isActive }: AdaptainAvatarProps) {
  // Determine animation classes based on state
  const stateStyles = useMemo(() => {
    // Base breathing speed varies by stage
    const breathingClass =
      sessionStage === "regulation"
        ? "animate-breath-slow"
        : sessionStage === "closure"
          ? "animate-breath-still"
          : "animate-breath-normal"

    // Core glow intensity based on stage
    const coreGlow =
      sessionStage === "integration"
        ? "shadow-[0_0_80px_rgba(139,92,246,0.6)]"
        : sessionStage === "closure"
          ? "shadow-[0_0_60px_rgba(251,191,36,0.4)]"
          : "shadow-[0_0_40px_rgba(99,102,241,0.4)]"

    // Posture lean based on stage
    const postureLean = sessionStage === "integration" ? "translate-y-[-4px]" : ""

    return { breathingClass, coreGlow, postureLean }
  }, [sessionStage])

  // Voice state specific animations
  const voiceStyles = useMemo(() => {
    switch (voiceState) {
      case "listening":
        return {
          eyeAnimation: "animate-eye-focus",
          bodyAnimation: "animate-attentive",
          mouthAnimation: "",
        }
      case "speaking":
        return {
          eyeAnimation: "",
          bodyAnimation: "animate-speaking-emphasis",
          mouthAnimation: "animate-mouth-speak",
        }
      case "thinking":
        return {
          eyeAnimation: "animate-eye-think",
          bodyAnimation: "animate-thinking-sway",
          mouthAnimation: "",
        }
      default:
        return {
          eyeAnimation: "animate-eye-idle",
          bodyAnimation: "",
          mouthAnimation: "",
        }
    }
  }, [voiceState])

  return (
    <div className="relative flex items-center justify-center">
      {/* Ambient glow field */}
      <div
        className={`absolute h-80 w-80 rounded-full bg-gradient-to-br from-indigo-500/10 via-violet-500/5 to-cyan-500/10 blur-3xl transition-opacity duration-1000 ${
          isActive ? "opacity-100" : "opacity-50"
        }`}
      />

      {/* Holographic scan lines background */}
      <div className="absolute h-72 w-72 overflow-hidden rounded-full opacity-20">
        <div className="animate-scan-lines absolute inset-0 bg-[repeating-linear-gradient(0deg,transparent,transparent_2px,rgba(99,102,241,0.1)_2px,rgba(99,102,241,0.1)_4px)]" />
      </div>

      {/* Avatar container */}
      <div
        className={`relative transition-all duration-700 ${stateStyles.postureLean} ${stateStyles.breathingClass} ${voiceStyles.bodyAnimation}`}
      >
        {/* Core energy field */}
        <div
          className={`absolute left-1/2 top-1/2 h-24 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-t from-indigo-600/30 via-violet-500/20 to-transparent blur-xl transition-all duration-500 ${
            sessionStage === "integration" ? "scale-125 opacity-100" : "scale-100 opacity-70"
          }`}
        />

        {/* Humanoid silhouette */}
        <svg
          viewBox="0 0 120 200"
          className={`h-64 w-40 ${stateStyles.coreGlow} transition-shadow duration-700`}
          style={{ filter: "drop-shadow(0 0 20px rgba(99, 102, 241, 0.3))" }}
        >
          {/* Head */}
          <defs>
            <radialGradient id="headGradient" cx="50%" cy="30%" r="60%">
              <stop offset="0%" stopColor="rgba(199, 210, 254, 0.9)" />
              <stop offset="50%" stopColor="rgba(139, 92, 246, 0.6)" />
              <stop offset="100%" stopColor="rgba(79, 70, 229, 0.3)" />
            </radialGradient>
            <radialGradient id="bodyGradient" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="rgba(165, 180, 252, 0.7)" />
              <stop offset="60%" stopColor="rgba(99, 102, 241, 0.4)" />
              <stop offset="100%" stopColor="rgba(67, 56, 202, 0.2)" />
            </radialGradient>
            <linearGradient id="coreGradient" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="rgba(251, 191, 36, 0.6)" />
              <stop offset="50%" stopColor="rgba(139, 92, 246, 0.8)" />
              <stop offset="100%" stopColor="rgba(99, 102, 241, 0.4)" />
            </linearGradient>
          </defs>

          {/* Neck */}
          <path d="M55 55 Q55 65 52 75 L68 75 Q65 65 65 55" fill="url(#bodyGradient)" className="opacity-80" />

          {/* Shoulders and torso */}
          <path
            d="M52 75 Q20 80 15 100 L15 140 Q15 160 40 165 L80 165 Q105 160 105 140 L105 100 Q100 80 68 75 Z"
            fill="url(#bodyGradient)"
            className="opacity-70"
          />

          {/* Inner core light */}
          <ellipse
            cx="60"
            cy="120"
            rx="15"
            ry="25"
            fill="url(#coreGradient)"
            className={`transition-opacity duration-500 ${sessionStage === "integration" ? "opacity-100" : "opacity-60"}`}
          >
            <animate attributeName="opacity" values="0.5;0.8;0.5" dur="3s" repeatCount="indefinite" />
          </ellipse>

          {/* Head shape */}
          <ellipse cx="60" cy="32" rx="22" ry="28" fill="url(#headGradient)" />

          {/* Face features container */}
          <g className={voiceStyles.eyeAnimation}>
            {/* Left eye */}
            <ellipse cx="50" cy="30" rx="5" ry="3" fill="rgba(199, 210, 254, 0.9)">
              <animate attributeName="ry" values="3;2.5;3" dur="4s" repeatCount="indefinite" />
            </ellipse>
            <ellipse cx="50" cy="30" rx="2" ry="2" fill="rgba(99, 102, 241, 1)" />

            {/* Right eye */}
            <ellipse cx="70" cy="30" rx="5" ry="3" fill="rgba(199, 210, 254, 0.9)">
              <animate attributeName="ry" values="3;2.5;3" dur="4s" repeatCount="indefinite" begin="0.5s" />
            </ellipse>
            <ellipse cx="70" cy="30" rx="2" ry="2" fill="rgba(99, 102, 241, 1)" />
          </g>

          {/* Mouth */}
          <g className={voiceStyles.mouthAnimation}>
            <path
              d="M52 45 Q60 48 68 45"
              stroke="rgba(199, 210, 254, 0.6)"
              strokeWidth="1.5"
              fill="none"
              strokeLinecap="round"
            >
              {voiceState === "speaking" && (
                <animate
                  attributeName="d"
                  values="M52 45 Q60 48 68 45;M52 45 Q60 52 68 45;M52 45 Q60 48 68 45"
                  dur="0.3s"
                  repeatCount="indefinite"
                />
              )}
            </path>
          </g>

          {/* Arms suggestion */}
          <path
            d="M15 100 Q5 120 10 145"
            stroke="url(#bodyGradient)"
            strokeWidth="8"
            fill="none"
            strokeLinecap="round"
            className="opacity-50"
          />
          <path
            d="M105 100 Q115 120 110 145"
            stroke="url(#bodyGradient)"
            strokeWidth="8"
            fill="none"
            strokeLinecap="round"
            className="opacity-50"
          />

          {/* Energy particles */}
          {isActive && (
            <>
              <circle cx="60" cy="100" r="1.5" fill="rgba(251, 191, 36, 0.8)">
                <animate attributeName="cy" values="100;80;100" dur="2s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.8;0.3;0.8" dur="2s" repeatCount="indefinite" />
              </circle>
              <circle cx="45" cy="110" r="1" fill="rgba(139, 92, 246, 0.7)">
                <animate attributeName="cy" values="110;90;110" dur="2.5s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.7;0.2;0.7" dur="2.5s" repeatCount="indefinite" />
              </circle>
              <circle cx="75" cy="115" r="1" fill="rgba(99, 102, 241, 0.7)">
                <animate attributeName="cy" values="115;95;115" dur="3s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.7;0.2;0.7" dur="3s" repeatCount="indefinite" />
              </circle>
            </>
          )}
        </svg>

        {/* Holographic rim light */}
        <div className="absolute inset-0 rounded-full bg-gradient-to-t from-transparent via-transparent to-indigo-400/10 pointer-events-none" />
      </div>

      {/* Ground reflection */}
      <div
        className={`absolute bottom-0 h-8 w-32 bg-gradient-to-t from-indigo-500/20 to-transparent blur-md transition-opacity duration-500 ${
          isActive ? "opacity-60" : "opacity-30"
        }`}
      />
    </div>
  )
}
