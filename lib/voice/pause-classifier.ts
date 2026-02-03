/**
 * PauseReasonClassifier
 * Heuristic-based classification of speech pauses to distinguish:
 * - "thinking" - user is gathering thoughts, should wait longer
 * - "breathing" - brief breath pause, should continue listening
 * - "finished" - user has finished speaking, can stop recording
 */

export type PauseReason = "thinking" | "breathing" | "finished"

export interface PauseClassifierParams {
  silenceDuration: number
  rmsHistory: number[]
  lastRms: number
  avgSpeechRms: number
}

export function classifyPauseReason(params: PauseClassifierParams): PauseReason {
  const { silenceDuration, rmsHistory, lastRms, avgSpeechRms } = params

  // If not enough history, default to finished after standard timeout
  if (rmsHistory.length < 10 || avgSpeechRms === 0) {
    return "finished"
  }

  // Calculate recent average (last 10 frames) vs overall speech average
  const recentSlice = rmsHistory.slice(-10)
  const recentAvg = recentSlice.reduce((a, b) => a + b, 0) / recentSlice.length
  const ratio = recentAvg / avgSpeechRms

  // Check for micro-variations in recent RMS (indicates breathing/subvocalization)
  const variance = recentSlice.reduce((acc, val) => acc + Math.pow(val - recentAvg, 2), 0) / recentSlice.length
  const hasVariation = variance > 0.00001

  // Thinking pause: RMS still relatively high, short silence, some variation
  // User is likely gathering thoughts before continuing
  if (ratio > 0.6 && silenceDuration < 2000 && hasVariation) {
    return "thinking"
  }

  // Breathing pause: moderate RMS, very short silence
  // Brief natural pause in speech flow
  if (ratio > 0.4 && silenceDuration < 1500) {
    return "breathing"
  }

  // Extended thinking: even with lower ratio, if silence is short and there's variation
  if (ratio > 0.3 && silenceDuration < 1800 && hasVariation) {
    return "thinking"
  }

  // Otherwise, user has likely finished speaking
  return "finished"
}

/**
 * Helper to maintain rolling RMS buffer
 */
export function updateRmsHistory(history: number[], newRms: number, maxLength = 50): number[] {
  const updated = [...history, newRms]
  if (updated.length > maxLength) {
    return updated.slice(-maxLength)
  }
  return updated
}

/**
 * Helper to compute running average of speech RMS
 * Only updates when RMS is above threshold (actual speech)
 */
export function updateAvgSpeechRms(
  currentAvg: number,
  sampleCount: number,
  newRms: number,
  speechThreshold = 0.02,
): { avg: number; count: number } {
  if (newRms < speechThreshold) {
    return { avg: currentAvg, count: sampleCount }
  }

  const newCount = sampleCount + 1
  const newAvg = currentAvg + (newRms - currentAvg) / newCount
  return { avg: newAvg, count: newCount }
}
