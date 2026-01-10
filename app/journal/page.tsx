"use client"

import { Suspense } from "react"
import Link from "next/link"
import { ArrowLeft, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BookJournal } from "@/components/journal/book-journal"

function JournalLoading() {
  return (
    <div className="flex h-full items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  )
}

export default function JournalPage() {
  return (
    <div className="flex h-screen flex-col bg-background">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-border/30 px-6 py-4">
        <div className="flex items-center gap-4">
          <Link href="/therapy">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Powrót
            </Button>
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/history">
            <Button variant="ghost" size="sm">
              Historia sesji
            </Button>
          </Link>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 overflow-hidden p-6">
        <Suspense fallback={<JournalLoading />}>
          <BookJournal />
        </Suspense>
      </main>
    </div>
  )
}
