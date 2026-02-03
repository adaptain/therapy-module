import { NextResponse } from "next/server"
import { paceForTTS, type PacingContext } from "@/lib/adaptain/dialogue-plan"

/**
 * Environment variables for TTS:
 *   - ELEVENLABS_API_KEY: Your ElevenLabs API key
 *   - ELEVENLABS_VOICE_ID: Default/Polish voice ID (e.g., Polish voice)
 *   - ELEVENLABS_VOICE_ID_EN: English voice ID (optional, falls back to default)
 */

export async function POST(request: Request) {
  try {
    const {
      text,
      language = "pl",
      sessionVector,
      deepeningHook,
      bridgeSentence,
      voiceEnabled = true,
    } = await request.json()

    if (voiceEnabled === false) {
      console.log("[TTS_GUARD] skip elevenlabs", { reason: "voice_disabled", textLength: text?.length ?? 0 })
      return NextResponse.json({ ok: true, skipped: true, audioUrl: null })
    }

    const apiKey = process.env.ELEVENLABS_API_KEY
    const voiceIdPl = process.env.ELEVENLABS_VOICE_ID
    const voiceIdEn = process.env.ELEVENLABS_VOICE_ID_EN || process.env.ELEVENLABS_VOICE_ID

    if (!apiKey || !voiceIdPl) {
      console.warn("ELEVENLABS credentials not configured - TTS disabled")
      return NextResponse.json({ ok: false, skipped: true, audioUrl: null, error: "credentials_missing" })
    }

    const voiceId = language === "en" ? voiceIdEn : voiceIdPl

    const pacingCtx: PacingContext | undefined =
      sessionVector || deepeningHook || bridgeSentence ? { sessionVector, deepeningHook, bridgeSentence } : undefined

    const pacedText = paceForTTS(text, pacingCtx)
    const usedPacer = pacedText !== text

    console.log("[TTS_CALL] sending to elevenlabs", {
      language,
      voiceId,
      textLength: pacedText.length,
      usedPacer,
    })

    const modelId = language === "en" ? "eleven_turbo_v2" : "eleven_multilingual_v2"

    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "xi-api-key": apiKey,
      },
      body: JSON.stringify({
        text: pacedText,
        model_id: modelId,
        voice_settings: {
          stability: 0.75,
          similarity_boost: 0.75,
        },
      }),
    })

    if (!response.ok) {
      throw new Error(`ElevenLabs API error: ${response.statusText}`)
    }

    const audioBuffer = await response.arrayBuffer()

    return new NextResponse(audioBuffer, {
      headers: {
        "Content-Type": "audio/mpeg",
        "X-TTS-Skipped": "false",
      },
    })
  } catch (error) {
    console.error("TTS API error:", error)
    return NextResponse.json({ ok: false, skipped: false, audioUrl: null, error: "api_error" }, { status: 500 })
  }
}
