// lib/inspector/gptPromptGenerator.ts
// GPT prompt generator for code conflict resolution

export interface ConflictInput {
  file: string
  message: string
}

/**
 * Generates a GPT prompt for resolving code conflicts
 */
export async function generatePromptForConflict(conflicts: ConflictInput[]): Promise<string> {
  const issues = conflicts.map((c) => `- ${c.file}: ${c.message}`).join("\n")

  return `
I have these code issues:
${issues}

Generate a fix plan for a TypeScript + React app.
Return ONLY the code patch or fix suggestion. No extra text.
  `.trim()
}

/**
 * Generates a detailed GPT prompt with context about the Adaptain system
 */
export async function generateDetailedPrompt(conflicts: ConflictInput[]): Promise<string> {
  const issues = conflicts.map((c) => `- **${c.file}**: ${c.message}`).join("\n")

  return `
# Code Conflict Resolution Request

## System Context
This is the Adaptain therapy module - a React/Next.js application with:
- Session phase management (intro → exploration → breakthrough → integration → closing)
- Breakthrough detection system (emotional/cognitive)
- Voice playback via ElevenLabs TTS
- Real-time orb visualization that reflects session state

## Detected Issues
${issues}

## Requirements
1. Maintain session flow integrity - phases should not conflict
2. Prevent duplicate popups or overlapping UI states
3. Ensure voice playback doesn't interrupt phase transitions
4. Keep all changes backward compatible

## Output Format
For each issue, provide:
1. Root cause analysis (1-2 sentences)
2. Suggested fix (TypeScript/React code)
3. Files to modify

Return code patches in markdown code blocks with file paths.
  `.trim()
}

/**
 * Generates a minimal prompt for quick fixes
 */
export function generateQuickFixPrompt(file: string, message: string): string {
  return `Fix this issue in ${file}: ${message}. Return only the corrected code snippet.`
}
