/**
 * ElevenLabs TTS client for DEV OBSERVER voice playback
 * Uses the existing /api/tts route with caching for efficiency
 */

// Cache for generated audio URLs
const voiceCache = new Map<string, string>()

// Track currently playing audio for stop functionality
let currentAudio: HTMLAudioElement | null = null

/**
 * Generate speech using ElevenLabs via the existing TTS API
 * Includes localStorage caching for efficiency
 */
export async function speakWithFennek(text: string, language: "pl" | "en" = "pl"): Promise<void> {
  // Check memory cache first
  const cacheKey = `${language}:${text}`
  let audioUrl = voiceCache.get(cacheKey)

  // Check localStorage cache
  if (!audioUrl) {
    try {
      const storedUrl = localStorage.getItem(`voiceCache:${cacheKey}`)
      if (storedUrl) {
        audioUrl = storedUrl
        voiceCache.set(cacheKey, audioUrl)
      }
    } catch (e) {
      // localStorage might not be available
    }
  }

  // Generate new audio if not cached
  if (!audioUrl) {
    const response = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, language }),
    })

    if (!response.ok) {
      throw new Error(`TTS API error: ${response.statusText}`)
    }

    // Convert audio buffer to base64 data URL
    const audioBuffer = await response.arrayBuffer()
    const base64 = btoa(new Uint8Array(audioBuffer).reduce((data, byte) => data + String.fromCharCode(byte), ""))
    audioUrl = `data:audio/mpeg;base64,${base64}`

    // Store in both caches
    voiceCache.set(cacheKey, audioUrl)
    try {
      localStorage.setItem(`voiceCache:${cacheKey}`, audioUrl)
    } catch (e) {
      // localStorage might be full or unavailable
    }
  }

  // Stop any currently playing audio
  stopFennekSpeech()

  // Play the audio
  currentAudio = new Audio(audioUrl)
  await currentAudio.play()
}

/**
 * Stop currently playing Fennek speech
 */
export function stopFennekSpeech(): void {
  if (currentAudio) {
    currentAudio.pause()
    currentAudio.currentTime = 0
    currentAudio = null
  }
}

/**
 * Check if Fennek is currently speaking
 */
export function isFennekSpeaking(): boolean {
  return currentAudio !== null && !currentAudio.paused
}

/**
 * Clear voice cache (useful for testing or memory management)
 */
export function clearVoiceCache(): void {
  voiceCache.clear()
  try {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith("voiceCache:"))
    keys.forEach((k) => localStorage.removeItem(k))
  } catch (e) {
    // localStorage might not be available
  }
}
