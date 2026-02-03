"use client"

import React, { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { TherapyScreen } from "@/components/therapy/therapy-screen"
import { useProfile } from "@/lib/hooks/use-profile"
import { authLog } from "@/lib/auth-debug"

class TherapyBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[TherapyBoundary] crash:", error)
    console.error("[TherapyBoundary] componentStack:", info.componentStack)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen bg-background flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-destructive/10 border border-destructive/30 rounded-xl p-6">
            <h2 className="text-lg font-semibold text-destructive mb-3">Wystąpił błąd</h2>
            <pre className="text-sm text-muted-foreground whitespace-pre-wrap font-mono bg-background/50 p-3 rounded-lg overflow-auto max-h-60">
              {this.state.error.message}
            </pre>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              Odśwież stronę
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

export default function TherapyPage() {
  const router = useRouter()
  const { user, profile, isLoading, isProfileComplete, signOut } = useProfile()

  const hasMountedTherapyRef = useRef(false)

  useEffect(() => {
    authLog("TherapyPage", "Page loaded", {
      isLoading,
      hasUser: !!user,
      userId: user?.id?.slice(0, 8),
      hasProfile: !!profile,
      isProfileComplete,
    })
  }, [isLoading, user, profile, isProfileComplete])

  useEffect(() => {
    if (!isLoading && user && isProfileComplete) {
      hasMountedTherapyRef.current = true
    }
  }, [isLoading, user, isProfileComplete])

  useEffect(() => {
    fetch("/api/diagnostics/knowledge-graph")
      .then((res) => res.json())
      .then((data) => {
        console.log("KNOWLEDGE_GRAPH_DIAGNOSTIC_RESULT", data)
      })
      .catch((err) => {
        console.error("KNOWLEDGE_GRAPH_DIAGNOSTIC_ERROR", err)
      })
  }, [])

  useEffect(() => {
    fetch("/api/diagnostics/knowledge-layer")
      .then((res) => res.json())
      .then((data) => {
        console.log("KNOWLEDGE_LAYER_DIAGNOSTIC_RESULT", data)
      })
      .catch((err) => {
        console.error("KNOWLEDGE_LAYER_DIAGNOSTIC_ERROR", err)
      })
  }, [])

  useEffect(() => {
    const testParams = {
      userUtterance: "Czuję, że nie potrafię się odciąć od dawnych schematów, mimo że wiem, że mi szkodzą.",
      insightCategory: "behavioral",
      retrievedKnowledgeOnly: true,
      contextQuote: "Nie potrafię się odciąć od dawnych schematów, mimo że wiem, że mi szkodzą.",
      causalChain: ["schemat", "powtarzalność", "poczucie braku zmiany"],
      language: "pl",
    }

    fetch("/api/diagnostics/resolution-voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(testParams),
    })
      .then((res) => res.json())
      .then((data) => {
        console.log("RESOLUTION_VOICE_TEST_RESULT", data)
        if (data.resolutionResult) {
          console.log("RESOLUTION_TEXT:", data.resolutionResult.text)
        }
      })
      .catch((err) => {
        console.error("RESOLUTION_VOICE_TEST_ERROR", err)
      })
  }, [])

  useEffect(() => {
    const testMessage = "Z jednej strony chcę X, ale boję się Y"
    fetch(`/api/diagnostics/os-core?m=${encodeURIComponent(testMessage)}&lang=pl`)
      .then((res) => res.json())
      .then((data) => {
        console.log("OS_CORE_DIAGNOSTIC_RESULT", data)
      })
      .catch((err) => {
        console.error("OS_CORE_DIAGNOSTIC_ERROR", err)
      })
  }, [])

  useEffect(() => {
    if (!isLoading && user && !isProfileComplete) {
      authLog("TherapyPage", "Profile incomplete, redirecting to setup")
      router.replace("/profile/setup")
    }
  }, [isLoading, user, isProfileComplete, router])

  if (isLoading && !hasMountedTherapyRef.current) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-muted-foreground text-sm">Ładowanie...</div>
      </div>
    )
  }

  if (user && !isProfileComplete && !hasMountedTherapyRef.current) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-muted-foreground text-sm">Przekierowanie do ustawień profilu...</div>
      </div>
    )
  }

  return (
    <TherapyBoundary>
      <TherapyScreen profile={profile} userEmail={user?.email ?? null} onSignOut={signOut} />
      {isLoading && hasMountedTherapyRef.current && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
          <div className="text-sm text-muted-foreground">Synchronizacja...</div>
        </div>
      )}
    </TherapyBoundary>
  )
}
