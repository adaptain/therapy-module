"use client"

import { useState, useEffect } from "react"
import { TherapyScreen } from "@/components/therapy/therapy-screen"
import { ContinuityProfileSetup } from "@/components/therapy/continuity-profile-setup"
import {
  hasContinuityProfile,
  isContinuityProfileSkipped,
  markContinuityProfileSkipped,
  saveContinuityProfile,
} from "@/lib/adaptain/storage"
import type { UserContinuityProfile } from "@/lib/adaptain/types"

export default function TherapyPage() {
  const [isLoading, setIsLoading] = useState(true)
  const [needsSetup, setNeedsSetup] = useState(false)

  useEffect(() => {
    const hasProfile = hasContinuityProfile()
    const wasSkipped = isContinuityProfileSkipped()

    if (!hasProfile && !wasSkipped) {
      setNeedsSetup(true)
    }
    setIsLoading(false)
  }, [])

  const handleProfileComplete = (profile: UserContinuityProfile) => {
    saveContinuityProfile(profile)
    setNeedsSetup(false)
  }

  const handleProfileSkip = () => {
    markContinuityProfileSkipped()
    setNeedsSetup(false)
  }

  // Show nothing while checking
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-white/20 border-t-white/60 rounded-full animate-spin" />
      </div>
    )
  }

  if (needsSetup) {
    return <ContinuityProfileSetup onComplete={handleProfileComplete} onSkip={handleProfileSkip} />
  }

  // Profile exists or was skipped - render therapy
  return <TherapyScreen />
}
