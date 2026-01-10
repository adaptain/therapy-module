import { type NextRequest, NextResponse } from "next/server"

const POLISH_CORRECTIONS: [RegExp, string][] = [
  // Common phonetic substitutions
  [/\bze\b/gi, "że"],
  [/\bmoze\b/gi, "może"],
  [/\bjuz\b/gi, "już"],
  [/\btez\b/gi, "też"],
  [/\bduzo\b/gi, "dużo"],
  [/\bprosze\b/gi, "proszę"],
  [/\bmysle\b/gi, "myślę"],
  [/\bczuje\b/gi, "czuję"],
  [/\bwiem\b/gi, "wiem"],
  [/\bmoge\b/gi, "mogę"],
  [/\bchce\b/gi, "chcę"],
  [/\bmam\b/gi, "mam"],
  [/\bjest\b/gi, "jest"],
  [/\bjestem\b/gi, "jestem"],
  [/\bbyc\b/gi, "być"],
  [/\brobic\b/gi, "robić"],
  [/\bmowic\b/gi, "mówić"],
  [/\bzyc\b/gi, "żyć"],
  [/\bzycie\b/gi, "życie"],
  [/\bmilosc\b/gi, "miłość"],
  [/\bsmutek\b/gi, "smutek"],
  [/\bzlosc\b/gi, "złość"],
  [/\blek\b/gi, "lęk"],
  [/\bstrach\b/gi, "strach"],
  [/\bradosc\b/gi, "radość"],
  [/\bszczescie\b/gi, "szczęście"],
  [/\bszczegoly\b/gi, "szczegóły"],
  [/\bzyczenia\b/gi, "życzenia"],
  [/\bprzyjaciel\b/gi, "przyjaciel"],
  [/\bprzyjaciolka\b/gi, "przyjaciółka"],
  [/\bdziecko\b/gi, "dziecko"],
  [/\brodziców\b/gi, "rodziców"],
  [/\brodzice\b/gi, "rodzice"],
  [/\bmatka\b/gi, "matka"],
  [/\bojciec\b/gi, "ojciec"],
  [/\bmąż\b/gi, "mąż"],
  [/\bzona\b/gi, "żona"],
  [/\bsiostra\b/gi, "siostra"],
  [/\bbrat\b/gi, "brat"],
]

function applyPolishCorrections(text: string): string {
  let corrected = text
  for (const [pattern, replacement] of POLISH_CORRECTIONS) {
    corrected = corrected.replace(pattern, replacement)
  }
  return corrected
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.OPENAI_API_KEY

  if (!apiKey) {
    return NextResponse.json({ error: "OPENAI_API_KEY not configured" }, { status: 500 })
  }

  const transcribe = async (file: File): Promise<{ text: string; language: "pl" | "en" }> => {
    const whisperFormData = new FormData()
    whisperFormData.append("file", file)
    whisperFormData.append("model", "whisper-1")
    whisperFormData.append("response_format", "verbose_json")

    whisperFormData.append("language", "pl")

    whisperFormData.append(
      "prompt",
      `Transkrypcja rozmowy terapeutycznej po polsku. Używaj polskich znaków diakrytycznych: ą, ę, ć, ł, ń, ó, ś, ź, ż. 
Oczekiwana treść: emocje, uczucia, relacje, stres, lęk, smutek, złość, radość, nadzieja, zmęczenie.
Słowa kluczowe: czuję, myślę, boję się, martwię się, denerwuję się, cieszę się, potrzebuję, chcę, mogę, muszę.
Transkrybuj dokładnie, zachowując pauzy i wahania. Nie pomijaj końcówek wyrazów.`,
    )

    const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: whisperFormData,
    })

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}))
      console.error("[STT] OpenAI error:", errorData)
      throw new Error(errorData.error?.message || "Transcription failed")
    }

    const data = await response.json()
    let text = data.text || ""
    const detectedLang = data.language || "pl"

    text = applyPolishCorrections(text)

    // Normalize to "pl" or "en" (Whisper returns full language names or codes)
    const language: "pl" | "en" = detectedLang === "english" || detectedLang === "en" ? "en" : "pl"

    console.log("[STT] Whisper detected language:", detectedLang, "-> normalized:", language)

    return { text, language }
  }

  try {
    const formData = await req.formData()
    const file = formData.get("file") as File | null

    if (!file) {
      return NextResponse.json({ error: "No audio file provided" }, { status: 400 })
    }

    console.log("[STT] Received file:", file.name, "size:", file.size, "type:", file.type)

    // First transcription attempt
    let result = await transcribe(file)
    console.log("[STT] First attempt transcript length:", result.text.length, "language:", result.language)

    if (result.text.trim().length < 5) {
      console.log("[STT] Short transcript detected, retrying...")
      result = await transcribe(file)
      console.log("[STT] Retry transcript length:", result.text.length)
    }

    return NextResponse.json({ text: result.text, language: result.language })
  } catch (error) {
    console.error("[STT] Error:", error)
    const message = error instanceof Error ? error.message : "Internal server error"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
