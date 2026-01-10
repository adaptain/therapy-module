"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { ContinuityProfileSetup } from "@/components/therapy/continuity-profile-setup"
import { getUserProfile, updateUserProfile } from "@/lib/adaptain/storage"
import type { UserContinuityProfile } from "@/lib/adaptain/types"

export default function ProfilePage() {
  const router = useRouter()
  const [existingProfile, setExistingProfile] = useState<Partial<UserContinuityProfile> | undefined>()

  useEffect(() => {
    const profile = getUserProfile()
    if ((profile as any).continuityProfile) {
      setExistingProfile((profile as any).continuityProfile)
    }
  }, [])

  const handleComplete = (profile: UserContinuityProfile) => {
    // Save to user profile (extends existing UserProfile)
    updateUserProfile({ continuityProfile: profile } as any)
    router.push("/therapy")
  }

  const handleSkip = () => {
    router.push("/therapy")
  }

  return <ContinuityProfileSetup onComplete={handleComplete} onSkip={handleSkip} initialProfile={existingProfile} />
}
