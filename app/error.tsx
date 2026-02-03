"use client"

import { useEffect } from "react"
// import { Button } from "@/components/ui/button"
// import { AlertTriangle, RefreshCw } from "lucide-react"

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Log the error to console for debugging
    console.error("[v0] App error boundary caught:", error)
  }, [error])

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center space-y-6">
        {/* <div className="flex justify-center">
          <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center">
            <AlertTriangle className="w-8 h-8 text-red-500" />
          </div>
        </div> */}

        {/* <div className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">Coś poszło nie tak</h1>
          <p className="text-sm text-muted-foreground">Wystąpił nieoczekiwany błąd. Spróbuj odświeżyć stronę.</p>
        </div> */}

        {/* <div className="bg-card/50 rounded-lg p-4 text-left">
          <p className="text-xs font-mono text-muted-foreground break-all">{error.message || "Unknown error"}</p>
          {error.digest && <p className="text-xs font-mono text-muted-foreground/50 mt-1">Digest: {error.digest}</p>}
        </div> */}

        <div style={{ padding: 24, fontFamily: "ui-monospace, Menlo, monospace" }}>
          <h2>APP ERROR</h2>
          <pre style={{ whiteSpace: "pre-wrap" }}>{String(error?.message || error)}</pre>
          <button onClick={reset} style={{ marginTop: 12, padding: 8 }}>
            Retry
          </button>
        </div>

        {/* <div className="flex gap-3 justify-center">
          <Button variant="outline" onClick={() => (window.location.href = "/")}>
            Strona główna
          </Button>
          <Button onClick={reset}>
            <RefreshCw className="w-4 h-4 mr-2" />
            Spróbuj ponownie
          </Button>
        </div> */}
      </div>
    </div>
  )
}
