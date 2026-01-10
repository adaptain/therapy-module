// Server-side API route for Code Inspector GPT requests
// Keeps OPENAI_API_KEY secure on the server

import { type NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  try {
    const { prompt, mode } = await request.json()

    if (!prompt || typeof prompt !== "string") {
      return NextResponse.json({ error: "Missing or invalid prompt" }, { status: 400 })
    }

    const apiKey = process.env.OPENAI_API_KEY
    if (!apiKey) {
      return NextResponse.json({ error: "OpenAI API key not configured" }, { status: 500 })
    }

    const systemMessage =
      mode === "quick"
        ? "You are a code assistant. Return ONLY the corrected code snippet. No explanations."
        : "You are a senior TypeScript/React developer helping fix code issues in the Adaptain therapy app. Return only code patches and brief explanations. Be concise."

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4",
        messages: [
          { role: "system", content: systemMessage },
          { role: "user", content: prompt },
        ],
        temperature: 0.2,
        max_tokens: 2000,
      }),
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      return NextResponse.json(
        { error: `OpenAI API Error: ${errorData.error?.message || response.statusText}` },
        { status: response.status },
      )
    }

    const data = await response.json()
    const content = data.choices?.[0]?.message?.content?.trim()

    return NextResponse.json({
      success: true,
      content: content || "GPT nie zwróciło odpowiedzi.",
      model: data.model,
      usage: data.usage,
    })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 })
  }
}
