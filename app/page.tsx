"use client"
import Link from "next/link"
export default function Home() {
  return (
    <div style={{ padding: 24 }}>
      <h1>Adaptain</h1>
      <div style={{ marginTop: 12, display: "flex", gap: 12 }}>
        <Link href="/therapy">Start Therapy</Link>
        <Link href="/auth/login">Login</Link>
        <Link href="/history">History</Link>
      </div>
    </div>
  )
}
