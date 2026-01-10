import { NextResponse } from "next/server"

/**
 * Environment variables for TTS:
 *   - ELEVENLABS_API_KEY: Your ElevenLabs API key
 *   - ELEVENLABS_VOICE_ID: Default/Polish voice ID (e.g., Polish voice)
 *   - ELEVENLABS_VOICE_ID_EN: English voice ID (optional, falls back to default)
 */

export async function POST(request: Request) {
  try {
    const { text, language = "pl" } = await request.json()

    const apiKey = process.env.ELEVENLABS_API_KEY
    const voiceIdPl = process.env.ELEVENLABS_VOICE_ID
    const voiceIdEn = process.env.ELEVENLABS_VOICE_ID_EN || process.env.ELEVENLABS_VOICE_ID

    if (!apiKey || !voiceIdPl) {
      console.warn("ELEVENLABS credentials not configured - TTS disabled")
      return new NextResponse(null, { status: 204 })
    }

    const voiceId = language === "en" ? voiceIdEn : voiceIdPl
    console.log("[TTS] Using voice for language:", language, "voiceId:", voiceId)

    const modelId = language === "en" ? "eleven_turbo_v2" : "eleven_multilingual_v2"

    const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "xi-api-key": apiKey,
      },
      body: JSON.stringify({
        text,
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
      },
    })
  } catch (error) {
    console.error("TTS API error:", error)
    return NextResponse.json({ error: "Failed to generate speech" }, { status: 500 })
  }
}
