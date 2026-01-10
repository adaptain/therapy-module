// lib/inspector/gptApi.ts
// GPT API integration for Code Intelligence Inspector
// Calls server-side API route to keep API key secure

export interface GPTFixResponse {
  success: boolean
  content: string
  model?: string
  usage?: {
    prompt_tokens: number
    completion_tokens: number
    total_tokens: number
  }
}

export async function getFixFromGPT(prompt: string): Promise<string> {
  try {
    const response = await fetch("/api/inspector-gpt", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt }),
    })

    const data = await response.json()

    if (!response.ok || data.error) {
      return `⚠️ Błąd: ${data.error || "Nieznany błąd"}`
    }

    return data.content || "⚠️ GPT nie zwróciło odpowiedzi."
  } catch (error) {
    return `⚠️ Błąd połączenia: ${error instanceof Error ? error.message : "Unknown error"}`
  }
}

// Extended version with response metadata
export async function getFixFromGPTWithMeta(prompt: string): Promise<GPTFixResponse> {
  try {
    const response = await fetch("/api/inspector-gpt", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt }),
    })

    const data = await response.json()

    if (!response.ok || data.error) {
      return {
        success: false,
        content: `⚠️ ${data.error || "Nieznany błąd"}`,
      }
    }

    return {
      success: true,
      content: data.content || "⚠️ GPT nie zwróciło odpowiedzi.",
      model: data.model,
      usage: data.usage,
    }
  } catch (error) {
    return {
      success: false,
      content: `⚠️ Błąd połączenia: ${error instanceof Error ? error.message : "Unknown error"}`,
    }
  }
}

// Quick fix request for single issue
export async function getQuickFix(file: string, issue: string): Promise<string> {
  try {
    const response = await fetch("/api/inspector-gpt", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt: `Fix this issue in ${file}:\n${issue}\n\nReturn ONLY the corrected code snippet.`,
        mode: "quick",
      }),
    })

    const data = await response.json()
    return data.content || "⚠️ GPT nie zwróciło odpowiedzi."
  } catch (error) {
    return `⚠️ Błąd: ${error instanceof Error ? error.message : "Unknown error"}`
  }
}
