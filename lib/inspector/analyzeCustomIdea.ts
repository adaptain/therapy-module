// Projekt: Adaptain Inspector v2
// Cel: Analiza pomysłu użytkownika pod kątem konfliktów z istniejącymi modułami

export interface IdeaAnalysisResult {
  input: string
  matchCount: number
  suggestedTargets: string[]
  conflictRisk: "Low" | "Medium" | "High"
  suggestion: string
  relatedFunctions: string[]
}

// Lista istniejących modułów i ich funkcji w systemie Adaptain
const EXISTING_MODULES = [
  {
    file: "therapy-screen.tsx",
    functions: ["renderTherapyUI", "detectPhase", "handleSendMessage", "processMessageInternal", "handleEndSession"],
  },
  {
    file: "breakthrough.ts",
    functions: [
      "detectBreakthrough",
      "classifyBreakthrough",
      "generateBreakthroughNote",
      "combineBreakthroughDetection",
    ],
  },
  {
    file: "session-phase-manager.ts",
    functions: ["evaluatePhaseTransition", "getPhaseDisplayInfo", "getPhaseVoiceCue"],
  },
  { file: "orbita-adaptain.tsx", functions: ["getOrbColor", "getPhaseColor", "OrbitaAdaptain"] },
  { file: "engine.ts", functions: ["generateSystemPrompt", "buildSystemInstruction", "getSystemPrompt"] },
  { file: "orchestrator.ts", functions: ["processMessage", "analyzeEmotion", "selectIntervention"] },
  { file: "observer-panel.tsx", functions: ["analyzeScreenshot", "generateVoiceSummary", "analyzeCustomIdea"] },
  { file: "reflection-log.tsx", functions: ["saveReflection", "loadReflections", "ReflectionLog"] },
  { file: "elevenlabs.ts", functions: ["speakWithFennek", "stopFennekSpeech", "isFennekSpeaking"] },
  { file: "control-bar.tsx", functions: ["ControlBar", "handleMicToggle", "handleEndSession"] },
]

// Słowa kluczowe mapowane na moduły
const KEYWORD_MODULE_MAP: Record<string, string[]> = {
  phase: ["session-phase-manager.ts", "therapy-screen.tsx"],
  faza: ["session-phase-manager.ts", "therapy-screen.tsx"],
  breakthrough: ["breakthrough.ts"],
  przełom: ["breakthrough.ts"],
  insight: ["breakthrough.ts"],
  orb: ["orbita-adaptain.tsx"],
  kula: ["orbita-adaptain.tsx"],
  color: ["orbita-adaptain.tsx"],
  kolor: ["orbita-adaptain.tsx"],
  voice: ["elevenlabs.ts", "control-bar.tsx"],
  głos: ["elevenlabs.ts", "control-bar.tsx"],
  tts: ["elevenlabs.ts"],
  prompt: ["engine.ts"],
  system: ["engine.ts", "orchestrator.ts"],
  emotion: ["orchestrator.ts"],
  emocja: ["orchestrator.ts"],
  reflection: ["reflection-log.tsx"],
  refleksja: ["reflection-log.tsx"],
  session: ["therapy-screen.tsx", "session-phase-manager.ts"],
  sesja: ["therapy-screen.tsx", "session-phase-manager.ts"],
  observer: ["observer-panel.tsx"],
  inspector: ["CodeInspector.tsx"],
  mic: ["control-bar.tsx"],
  mikrofon: ["control-bar.tsx"],
}

export async function analyzeCustomIdea(input: string): Promise<IdeaAnalysisResult> {
  const keywords = input.toLowerCase()

  // 1. Dopasowanie przez funkcje w modułach
  const functionMatches = EXISTING_MODULES.filter(
    (mod) =>
      mod.functions.some((fn) => keywords.includes(fn.toLowerCase())) ||
      keywords.includes(mod.file.replace(".tsx", "").replace(".ts", "")),
  )

  // 2. Dopasowanie przez słowa kluczowe
  const keywordMatches = new Set<string>()
  for (const [keyword, files] of Object.entries(KEYWORD_MODULE_MAP)) {
    if (keywords.includes(keyword)) {
      files.forEach((f) => keywordMatches.add(f))
    }
  }

  // 3. Połączenie wyników
  const allMatches = new Set([...functionMatches.map((m) => m.file), ...keywordMatches])
  const matchedFiles = Array.from(allMatches)

  // 4. Zebranie powiązanych funkcji
  const relatedFunctions: string[] = []
  for (const file of matchedFiles) {
    const mod = EXISTING_MODULES.find((m) => m.file === file)
    if (mod) {
      relatedFunctions.push(...mod.functions.slice(0, 3)) // Max 3 funkcje per moduł
    }
  }

  // 5. Określenie ryzyka konfliktu
  let conflictRisk: "Low" | "Medium" | "High" = "Low"
  if (matchedFiles.length >= 3) {
    conflictRisk = "High"
  } else if (matchedFiles.length >= 1) {
    conflictRisk = "Medium"
  }

  // 6. Generowanie sugestii
  let suggestion: string
  if (matchedFiles.length === 0) {
    suggestion = "Nie wykryto konfliktów. Pomysł może zostać zaimplementowany jako nowy moduł."
  } else if (matchedFiles.length === 1) {
    suggestion = `Pomysł dotyczy logiki już obecnej w pliku ${matchedFiles[0]}. Rozważ rozszerzenie istniejącej funkcjonalności.`
  } else {
    suggestion = `Pomysł dotyka ${matchedFiles.length} modułów (${matchedFiles.slice(0, 3).join(", ")}). Zalecana ostrożność przy implementacji - sprawdź zależności.`
  }

  return {
    input,
    matchCount: matchedFiles.length,
    suggestedTargets: matchedFiles,
    conflictRisk,
    suggestion,
    relatedFunctions: [...new Set(relatedFunctions)].slice(0, 6),
  }
}

// Pomocnicza funkcja do walidacji czy pomysł jest bezpieczny do implementacji
export function isIdeaSafeToImplement(result: IdeaAnalysisResult): boolean {
  return result.conflictRisk === "Low" || result.matchCount <= 1
}

// Generowanie promptu GPT dla rozwinięcia pomysłu
export function generateIdeaExpansionPrompt(result: IdeaAnalysisResult): string {
  return `
Użytkownik chce dodać nową funkcję do systemu Adaptain (terapeutyczny AI assistant).

POMYSŁ UŻYTKOWNIKA:
${result.input}

WYKRYTE POWIĄZANIA:
- Pliki: ${result.suggestedTargets.join(", ") || "brak"}
- Funkcje: ${result.relatedFunctions.join(", ") || "brak"}
- Ryzyko konfliktu: ${result.conflictRisk}

ZADANIE:
1. Zaproponuj strukturę implementacji (pliki, funkcje)
2. Wskaż potencjalne konflikty z istniejącym kodem
3. Wygeneruj kod startowy (TypeScript/React)

Odpowiedz w formacie:
## Plan implementacji
## Potencjalne konflikty
## Kod startowy
  `.trim()
}
