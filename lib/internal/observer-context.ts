/**
 * OBSERVER CONTEXT
 *
 * Central context provider for the DEV OBSERVER system.
 * Imports and aggregates all internal reference materials.
 * Used by observer-panel.tsx and dev-observer.ts for alignment checking.
 */

import {
  ADAPTAIN_IDENTITY,
  ADAPTAIN_MISSION,
  ADAPTAIN_PRINCIPLES,
  ADAPTAIN_MODALITIES,
  ADAPTAIN_ANTIPATTERNS,
  OBSERVER_CONTEXT as PURPOSE_CONTEXT,
} from "./adaptain-purpose"

import { DEV_FEATURES, type DevFeature } from "./features"

import { resolveInsightUsingKnowledge } from "@/lib/adaptain/therapeutic-knowledge-base"

// =============================================================================
// =============================================================================

export interface ObserverLog {
  stage: string
  insight: {
    detected: boolean
    depth?: number
    category?: string
    id?: string
  } | null
  response: {
    text: string
    questionSource?: string
    hasResolution?: boolean
  }
  flags: {
    isInsight: boolean
    knowledgeUsed: boolean
    resolutionGenerated: boolean
    osCoreMode?: string
    hdrlMode?: string
    conversationMode?: string
  }
  timestamp?: number
}

const observerLogs: ObserverLog[] = []
const MAX_OBSERVER_LOGS = 100

export function logObserverContext(log: ObserverLog): void {
  const enrichedLog = {
    ...log,
    timestamp: Date.now(),
  }

  observerLogs.push(enrichedLog)

  // Keep only last N logs
  if (observerLogs.length > MAX_OBSERVER_LOGS) {
    observerLogs.shift()
  }

  // Console output for debugging
  console.log(
    "[OBSERVER]",
    JSON.stringify({
      stage: enrichedLog.stage,
      insight: enrichedLog.insight?.detected
        ? {
            depth: enrichedLog.insight.depth,
            category: enrichedLog.insight.category,
          }
        : null,
      flags: enrichedLog.flags,
      responseLength: enrichedLog.response.text.length,
      questionSource: enrichedLog.response.questionSource,
    }),
  )
}

export function getObserverLogs(): ObserverLog[] {
  return [...observerLogs]
}

export function getLastObserverLog(): ObserverLog | null {
  return observerLogs.length > 0 ? observerLogs[observerLogs.length - 1] : null
}

export function clearObserverLogs(): void {
  observerLogs.length = 0
}

// =============================================================================
// AGGREGATED CONTEXT FOR OBSERVER USE
// =============================================================================

export const FULL_CONTEXT = {
  identity: ADAPTAIN_IDENTITY,
  mission: ADAPTAIN_MISSION,
  principles: ADAPTAIN_PRINCIPLES,
  modalities: ADAPTAIN_MODALITIES,
  antipatterns: ADAPTAIN_ANTIPATTERNS,
  meta: PURPOSE_CONTEXT,
}

// =============================================================================
// ALIGNMENT CHECK UTILITIES
// =============================================================================

/**
 * Check if a proposed feature aligns with Adaptain's core principles
 */
export function checkFeatureAlignment(featureDescription: string): {
  aligned: boolean
  concerns: string[]
  supportedBy: string[]
} {
  const description = featureDescription.toLowerCase()
  const concerns: string[] = []
  const supportedBy: string[] = []

  // Check against antipatterns
  for (const antipattern of ADAPTAIN_ANTIPATTERNS) {
    const pattern = antipattern.toLowerCase()
    if (
      (pattern.includes("advice") && description.includes("porad")) ||
      (pattern.includes("advice") && description.includes("advice")) ||
      (pattern.includes("rushing") && description.includes("szybk")) ||
      (pattern.includes("jargon") && description.includes("termin")) ||
      (pattern.includes("positivity") && description.includes("optymizm"))
    ) {
      concerns.push(`Potencjalny konflikt z zasadą: "${antipattern}"`)
    }
  }

  // Check alignment with core principles
  for (const principle of ADAPTAIN_PRINCIPLES.core) {
    const p = principle.toLowerCase()
    if (
      (p.includes("bezpieczeństwo") && description.includes("bezpiecz")) ||
      (p.includes("łagodność") && description.includes("delikatn")) ||
      (p.includes("transformacja") && description.includes("zmian")) ||
      (p.includes("głębia") && description.includes("głęb"))
    ) {
      supportedBy.push(principle)
    }
  }

  // Check alignment with therapeutic principles
  for (const principle of ADAPTAIN_PRINCIPLES.therapeutic) {
    const p = principle.toLowerCase()
    if (
      (p.includes("obecność") && description.includes("obecn")) ||
      (p.includes("cisza") && description.includes("cisz")) ||
      (p.includes("pytania") && description.includes("pytan"))
    ) {
      supportedBy.push(principle)
    }
  }

  return {
    aligned: concerns.length === 0 || supportedBy.length > concerns.length,
    concerns,
    supportedBy,
  }
}

/**
 * Get a summary of current system alignment
 */
export function getAlignmentSummary(): {
  coreValuesCovered: string[]
  coreValuesMissing: string[]
  modalitiesActive: string[]
  modalitiesPending: string[]
} {
  return {
    coreValuesCovered: [
      "Transformacja (session memory, emotional momentum)",
      "Bezpieczeństwo (response policy, presence-only mode)",
      "Łagodność (tone governor, relational contract)",
      "Struktura (session phases, session flow)",
      "Głębopia (user intent gate, emotional-led dialogue)",
    ],
    coreValuesMissing: [],
    modalitiesActive: ADAPTAIN_MODALITIES.current,
    modalitiesPending: [...ADAPTAIN_MODALITIES.planned, ...ADAPTAIN_MODALITIES.experimental],
  }
}

/**
 * Check if a prompt rule might violate Adaptain's principles
 */
export function checkPromptRuleAlignment(rule: string): {
  safe: boolean
  warnings: string[]
} {
  const ruleLower = rule.toLowerCase()
  const warnings: string[] = []

  // Check for directive language that might conflict with values
  if (ruleLower.includes("musisz") || ruleLower.includes("zawsze")) {
    warnings.push("Użycie mocnego imperatywu — sprawdź czy nie narusza łagodności")
  }

  if (ruleLower.includes("nigdy") && !ruleLower.includes("bezpieczeństwo")) {
    warnings.push("Użycie 'nigdy' — upewnij się, że nie blokuje naturalnego flow")
  }

  if (
    (ruleLower.includes("pytaj") || ruleLower.includes("pytanie")) &&
    !ruleLower.includes("nie") &&
    !ruleLower.includes("jedno")
  ) {
    warnings.push("Reguła zachęca do pytań — sprawdź zgodność z 'cisza jako przestrzeń'")
  }

  return {
    safe: warnings.length === 0,
    warnings,
  }
}

// =============================================================================
// IMPROVEMENT SUGGESTIONS FOR ROADMAP ITEMS
// =============================================================================

/**
 * Generate improvement suggestions for specific roadmap features
 * Used by observer-panel.tsx when "Zaproponuj rozwinięcie" is clicked
 */
export function generateImprovementSuggestion(featureId: string): string {
  const suggestions: Record<string, string> = {
    "observer-insights-ui":
      "Dodaj możliwość kliknięcia w sugestię, by zobaczyć, które prompt lub zasada ją wywołały — zwiększy to przejrzystość logiki systemu.",
    "adaptain-purpose":
      "Zintegruj misję Adaptain jako filtr – każda nowa funkcja powinna mieć znacznik: 'wspiera / nie wspiera' misji systemu.",
    "session-memory-expansion":
      "Rozszerz zapamiętywanie sesji o konkretne wnioski użytkownika i kontekst sytuacyjny – AI może wtedy wracać do doświadczeń.",
    "vr-integration":
      "Zintegruj modalność VR z obecnymi fazami rozmowy – np. etap 'pogłębienia' włącza dopasowaną scenę wizualną lub dźwiękową.",
    "emotion-detection":
      "Wykrywaj ton głosu lub użyte słowa, aby estymować emocje – i dynamicznie dostosowywać głębokość lub tempo sesji.",
    "multi-language":
      "Dodaj warstwę językową (np. EN/PL switch) i pamięć języków użytkownika – by mógł prowadzić sesję w różnych językach.",
    "ritual-system":
      "Wprowadź mikronawyki i rytuały kończące sesję (np. oddech, intencja, wdzięczność), które pomagają zintegrować proces.",
    "therapist-handoff":
      "Stwórz API do płynnego przekazania sesji AI terapeucie (np. PDF raport, historia, wnioski) – by ułatwić pracę specjalistom.",
    "breakthrough-tracking":
      "Dodaj system śledzenia przełomów (breakthroughs) — zapisuj emocjonalne i kognitwne przełomy w trakcie sesji.",
  }

  return suggestions[featureId] || "Brak gotowej propozycji – zaplanuj ręcznie, opierając się na wartościach Adaptain."
}

// =============================================================================
// CUSTOM IDEA ANALYZER
// =============================================================================

const FEATURE_KEYWORD_MAP: Record<string, string[]> = {
  "emotion-detection": ["emocje", "głos", "ton", "dźwięk", "reakcja", "nastrój"],
  "multi-language": ["język", "angielski", "polski", "translation", "tłumacz"],
  "session-goal": ["decyzja", "cel", "refleksja", "typ sesji"],
  "session-memory": ["pamięć", "zapamiętywanie", "wspomnienia", "historia", "kontynuacja"],
  "session-timer": ["czas trwania", "godzina", "czas rozpoczęcia", "czas zakończenia", "minuty", "timer"],
  "vr-integration": ["vr", "wizualizacja", "scena", "przestrzeń"],
  "ritual-system": ["rytuał", "nawyk", "oddech", "zamknięcie"],
  "auto-voice-submit": ["cisza", "mikrofon", "auto", "submit"],
  "session-phase-awareness": ["etap", "faza", "początek", "koniec", "środek"],
  "breakthrough-tracking": ["przełom", "breakthrough", "emocjonalny", "kognitwny"],
}

/**
 * Check if a custom idea conflicts with existing features
 */
function checkForExistingFeature(ideaText: string): DevFeature | null {
  const text = ideaText.toLowerCase()

  // Check for keyword overlap
  const matchedIds: string[] = []
  for (const featureId in FEATURE_KEYWORD_MAP) {
    if (FEATURE_KEYWORD_MAP[featureId].some((word) => text.includes(word))) {
      matchedIds.push(featureId)
    }
  }

  // Check against DEV_FEATURES
  const existingFeature = DEV_FEATURES.find((f) => {
    const idMatch = matchedIds.includes(f.id)
    const titleMatch = f.title && text.includes(f.title.toLowerCase())
    const descMatch = f.description && text.includes(f.description.toLowerCase().slice(0, 30))
    const keywordMatch = f.keywords?.some((kw) => text.includes(kw.toLowerCase()))
    return idMatch || titleMatch || descMatch || keywordMatch
  })

  return existingFeature || null
}

// with lib/inspector/analyzeCustomIdea.ts which has a different signature
export function analyzeCustomIdeaSimple(ideaText: string): string {
  const text = ideaText.toLowerCase()

  const existingFeature = checkForExistingFeature(ideaText)
  if (existingFeature) {
    return `Pomysł podobny do istniejącej funkcji: "${existingFeature.title}" (${existingFeature.id}).\n\nZamiast duplikatu – rozważ uzupełnienie tej funkcji lub aktualizację roadmapy.`
  }

  // Emotion/voice related
  if (text.includes("emocje") || text.includes("ton") || text.includes("głos") || text.includes("emocja")) {
    return "To może być część modułu 'emotion-detection' – rozważ dodanie jako rozwinięcie istniejącej warstwy emotional_momentum lub tone_governor."
  }

  // Language/multi-language related
  if (text.includes("język") || text.includes("angielski") || text.includes("tłumacz") || text.includes("english")) {
    return "To pasuje do planowanego modułu 'multi-language'. Można dodać jako osobną warstwę w buildSystemInstruction() w engine.ts."
  }

  // Decision/future related
  if (text.includes("decyzja") || text.includes("przyszłość") || text.includes("wybór") || text.includes("cel")) {
    return "To warto rozważyć jako część 'session_goal: decision_support'. Sprawdź, czy da się połączyć z etapem 'integration' w SessionProgressStage."
  }

  // Session/conversation flow
  if (text.includes("sesja") || text.includes("rozmowa") || text.includes("faza") || text.includes("etap")) {
    return "To może rozszerzyć istniejący system session_phase lub session_meta. Sprawdź SessionState w types.ts i buildSystemInstruction() w engine.ts."
  }

  // Memory/continuity
  if (
    text.includes("pamięć") ||
    text.includes("historia") ||
    text.includes("kontynuacja") ||
    text.includes("poprzedni")
  ) {
    return "To pasuje do 'session-memory-expansion'. Rozważ rozszerzenie SessionMemorySummary w types.ts lub storage.ts."
  }

  // VR/immersive
  if (text.includes("vr") || text.includes("wizualizacja") || text.includes("scena 3d")) {
    return "To może być część modułu 'vr-integration'. Można dodać jako warunkową warstwę w therapy-screen.tsx z dodatkowym stanem."
  }

  // Ritual/habits
  if (text.includes("rytuał") || text.includes("zamknięcie") || text.includes("oddech")) {
    return "To pasuje do 'ritual-system'. Rozważ dodanie jako części SOFT CLOSING w promptach lub osobny komponent RitualStep."
  }

  // Safety/security
  if (text.includes("bezpiecz") || text.includes("granica") || text.includes("limit") || text.includes("ochrona")) {
    return "To wspiera wartość 'bezpieczeństwo' Adaptain. Sprawdź response-policy.ts i OUTPUT SAFETY w promptach – może wymagać rozszerzenia."
  }

  // Prompt/rules
  if (text.includes("prompt") || text.includes("reguła") || text.includes("instrukcja") || text.includes("zasada")) {
    return "To dotyczy warstwy promptów. Sprawdź adaptiveSystemPrompt w chat/route.ts lub buildSystemInstruction() w engine.ts."
  }

  // UI/visual
  if (text.includes("ui") || text.includes("przycisk") || text.includes("wygląd") || text.includes("styl")) {
    return "To dotyczy warstwy UI. Sprawdź komponenty w components/therapy/ – szczególnie therapy-screen.tsx, orbita-adaptain.tsx, control-bar.tsx."
  }

  // Breakthrough tracking
  if (text.includes("przełom") || text.includes("breakthrough") || text.includes("insight") || text.includes("uwaga")) {
    return "To może być część modułu 'breakthrough-tracking'. Rozważ dodanie jako osobnej warstwy w engine.ts."
  }

  // Check alignment with core principles
  const alignment = checkFeatureAlignment(ideaText)
  if (alignment.concerns.length > 0) {
    return `Uwaga: ${alignment.concerns[0]} – rozważ modyfikację pomysłu, by był zgodny z wartościami Adaptain.`
  }
  if (alignment.supportedBy.length > 0) {
    return `Pomysł wspiera zasadę: "${alignment.supportedBy[0]}". Możesz stworzyć nowy wpis w ROADMAP z tym ID i dodać opis oraz zależności.`
  }

  return "Pomysł przyjęty – możesz stworzyć nowy wpis w ROADMAP z unikalnym ID i dodać opis, cel oraz zależności."
}

// =============================================================================
// FEATURE PROMPT GENERATOR
// =============================================================================

/**
 * Generate a structured ROADMAP prompt for a custom idea
 * Used by observer-panel.tsx when "Wygeneruj prompt" is clicked
 */
export function generateFeaturePrompt(ideaText: string): string {
  const text = ideaText.toLowerCase()

  // Voice/audio related
  if (text.includes("cisza") || text.includes("głos") || text.includes("mikrofon") || text.includes("audio")) {
    return `{
  id: "auto-voice-submit",
  title: "Auto Voice Submission",
  status: "planned",
  description: "Po wykryciu ciszy po wypowiedzi głosowej, wiadomość jest automatycznie wysyłana.",
  purpose: "Ułatwia płynność sesji głosowej bez konieczności ręcznego klikania mikrofonu.",
  depends_on: ["voice-input", "emotion-detection", "tone_governor"]
}`
  }

  // Emotion detection
  if (text.includes("emocj") || text.includes("ton") || text.includes("nastrój")) {
    return `{
  id: "emotion-detection",
  title: "Emotion Detection",
  status: "planned",
  description: "${ideaText}",
  purpose: "Wykrywanie emocji użytkownika dla lepszego dostosowania odpowiedzi.",
  depends_on: ["voice-input", "emotional_momentum"]
}`
  }

  // Memory/history
  if (text.includes("pamięć") || text.includes("historia") || text.includes("kontynuacja")) {
    return `{
  id: "session-memory-expansion",
  title: "Session Memory Expansion",
  status: "planned",
  description: "${ideaText}",
  purpose: "Rozszerzenie pamięci sesji dla lepszej ciągłości rozmowy.",
  depends_on: ["SessionMemorySummary", "storage.ts"]
}`
  }

  // VR/immersive
  if (text.includes("vr") || text.includes("wizualizacja") || text.includes("scena")) {
    return `{
  id: "vr-integration",
  title: "VR Integration",
  status: "planned",
  description: "${ideaText}",
  purpose: "Integracja modalności VR z sesjami terapeutycznymi.",
  depends_on: ["session_phase", "emotion-detection"]
}`
  }

  // Ritual/habits
  if (text.includes("rytuał") || text.includes("nawyk") || text.includes("oddech")) {
    return `{
  id: "ritual-system",
  title: "Ritual System",
  status: "planned",
  description: "${ideaText}",
  purpose: "System mikronawyków i rytuałów wspierających integrację procesu.",
  depends_on: ["session_phase", "SOFT_CLOSING"]
}`
  }

  // Breakthrough tracking
  if (text.includes("przełom") || text.includes("breakthrough") || text.includes("insight") || text.includes("uwaga")) {
    return `{
  id: "breakthrough-tracking",
  title: "Breakthrough Tracking",
  status: "planned",
  description: "${ideaText}",
  purpose: "Śledzenie emocjonalnych i kognitwnych przełomów w trakcie sesji.",
  depends_on: ["engine.ts", "breakthrough-popup.tsx"]
}`
  }

  // Default template
  return `{
  id: "custom-feature",
  title: "Nowa funkcja",
  status: "planned",
  description: "${ideaText}",
  purpose: "Opisz cel funkcji.",
  depends_on: []
}`
}

// =============================================================================
// STRUCTURED PROMPT GENERATOR FROM DEV IDEA
// =============================================================================

/**
 * Convert a dev idea into a full structured prompt for implementation
 * Used by observer-panel.tsx for generating implementation specs
 */
export function generateStructuredPromptFromIdea(ideaText: string): string {
  const text = ideaText.toLowerCase()

  // Drag and drop / screenshot upload
  if (
    text.includes("zrzut") ||
    text.includes("drag and drop") ||
    text.includes("przeciągnij") ||
    text.includes("upuść")
  ) {
    return `// ✅ Prompt: Enable drag-and-drop screenshot upload
// Language: TypeScript / React
// File: components/internal/observer-panel.tsx

// GOAL: Allow user to drag a screenshot directly onto dev panel to trigger analysis.

STEP 1: Add onDrop and onDragOver event listeners to the dev panel wrapper div.
STEP 2: When file is dropped, read it as base64 using FileReader.
STEP 3: Call analyzeScreenshotForErrors(base64) with the image data.
STEP 4: Show confirmation toast and response block with feedback.

// CONSTRAINTS:
// - Do not change existing UI layout
// - Add visual feedback during drag (e.g., border highlight)
// - Support only image files (png, jpg, webp)`
  }

  // Voice / audio auto-submit
  if (text.includes("cisza") || (text.includes("auto") && text.includes("wyślij")) || text.includes("voice submit")) {
    return `// ✅ Prompt: Add auto voice submission on silence detection
// Language: TypeScript / React
// File: components/therapy/control-bar.tsx

// GOAL: Automatically submit voice message when user stops speaking.

STEP 1: In voice recording logic, add silence detection using AudioContext analyser.
STEP 2: Track audio levels over time (e.g., rolling average of last 500ms).
STEP 3: If audio level stays below threshold for 1.5s, trigger auto-submit.
STEP 4: Add visual indicator showing silence countdown.
STEP 5: Allow user to cancel auto-submit by continuing to speak.

// CONSTRAINTS:
// - Do not break manual submit functionality
// - Make silence threshold configurable
// - Respect user_intent_mode ("stay" mode should have longer threshold)`
  }

  // Emotion detection
  if (text.includes("emocj") || (text.includes("wykrywa") && text.includes("ton"))) {
    return `// ✅ Prompt: Add emotion detection from voice/text
// Language: TypeScript
// Files: lib/adaptain/engine.ts, app/api/chat/route.ts

// GOAL: Detect user emotion and adjust response style accordingly.

STEP 1: In types.ts, add DetectedEmotion type (calm, anxious, sad, frustrated, hopeful).
STEP 2: In engine.ts, add detectEmotionFromText(text: string) helper function.
STEP 3: In updateStateProgression(), call emotion detection and store in UserState.
STEP 4: In buildSystemInstruction(), add emotion-aware language adjustments.

// CONSTRAINTS:
// - Do not override existing emotional_momentum logic
// - Keep detection lightweight (keyword-based, not ML)
// - Emotion should influence tone_governor, not force response style`
  }

  // Session memory expansion
  if (text.includes("pamięć") || text.includes("zapamiętaj") || text.includes("historia sesji")) {
    return `// ✅ Prompt: Expand session memory with user insights
// Language: TypeScript
// Files: lib/adaptain/types.ts, lib/adaptain/storage.ts

// GOAL: Store user insights and breakthroughs across sessions.

STEP 1: In types.ts, add UserInsight interface { text: string, sessionId: string, timestamp: number, theme: string }.
STEP 2: In storage.ts, add saveUserInsight() and loadUserInsights() functions.
STEP 3: In handleEndSession, extract key insights using GPT and save them.
STEP 4: In initializeSession, load recent insights and include in greeting context.

// CONSTRAINTS:
// - Max 10 insights stored (FIFO)
// - Do not store raw conversation text
// - Insights should be abstract, not personal details`
  }

  // VR integration
  if (text.includes("vr") || text.includes("wizualizacja") || text.includes("scena 3d")) {
    return `// ✅ Prompt: Add VR scene integration layer
// Language: TypeScript / React
// Files: components/therapy/vr-scene.tsx, lib/adaptain/types.ts

// GOAL: Display contextual VR scenes based on session phase and emotion.

STEP 1: Create VRScene component with Three.js/R3F setup.
STEP 2: In types.ts, add VRSceneType enum (calm_forest, ocean_waves, starfield, etc.).
STEP 3: Map session phases to appropriate scenes (opening → calm, exploration → dynamic).
STEP 4: Add scene transition logic based on emotional_momentum changes.

// CONSTRAINTS:
// - VR is optional - must work without it
// - Scenes should be calming, not distracting
// - Respect user preferences (can disable VR)`
  }

  // Ritual / closing
  if (text.includes("rytuał") || text.includes("zamknięcie") || text.includes("oddech")) {
    return `// ✅ Prompt: Add closing ritual system
// Language: TypeScript / React
// Files: components/therapy/closing-ritual.tsx, lib/adaptain/types.ts

// GOAL: Guide user through a brief closing ritual at session end.

STEP 1: Create ClosingRitual component with breath timer and intention prompt.
STEP 2: In types.ts, add RitualType enum (breath, gratitude, intention, silence).
STEP 3: Trigger ritual in SOFT CLOSING phase or when user signals completion.
STEP 4: Store completed rituals in session memory for continuity.

// CONSTRAINTS:
// - Ritual should be optional (skip button)
// - Keep duration short (30-60 seconds max)
// - Match ritual to session depth (shallow → simple breath, deep → full ritual)`
  }

  // Breakthrough tracking
  if (text.includes("przełom") || text.includes("breakthrough") || text.includes("insight") || text.includes("uwaga")) {
    return `// ✅ Prompt: Add breakthrough tracking system
// Language: TypeScript / React
// Files: lib/adaptain/breakthrough.ts, components/therapy/breakthrough-popup.tsx

// GOAL: Track and display emotional and cognitive breakthroughs during the session.

STEP 1: In lib/adaptain/breakthrough.ts, add detectBreakthrough() function.
STEP 2: Create BreakthroughPopup component to display insights.
STEP 3: Integrate breakthrough detection into session logic.
STEP 4: Show popup when breakthrough is detected.

// CONSTRAINTS:
// - Breakthroughs should be stored in session memory
// - Popup should be non-intrusive and easy to dismiss
// - Respect user preferences for notifications`
  }

  // UI improvements
  if (text.includes("ui") || text.includes("przycisk") || text.includes("wygląd") || text.includes("styl")) {
    return `// ✅ Prompt: UI improvement task
// Language: TypeScript / React / Tailwind
// File: [specify component file]

// GOAL: ${ideaText}

STEP 1: Identify the target component and current styling.
STEP 2: Apply changes following Design Guidelines (max 5 colors, flexbox priority).
STEP 3: Ensure responsive design (mobile-first with md: breakpoints).
STEP 4: Test accessibility (ARIA labels, keyboard navigation, contrast).

// CONSTRAINTS:
// - Use existing design tokens from globals.css
// - Do not break existing functionality
// - Match Adaptain's calm, professional aesthetic`
  }

  // Default / unclassified
  return `// ✅ Prompt: Custom feature implementation
// Language: TypeScript
// File: [określ plik docelowy]

// GOAL: ${ideaText}

STEP 1: Zidentyfikuj miejsce implementacji (engine.ts, therapy-screen.tsx, types.ts, etc.).
STEP 2: Sprawdź istniejące wzorce w kodzie - czy podobna funkcja już istnieje?
STEP 3: Zaimplementuj minimalną wersję bez łamania istniejącej logiki.
STEP 4: Dodaj testy lub console.log do weryfikacji działania.

// CONSTRAINTS:
// - Nie modyfikuj niepowiązanych plików
// - Zachowaj zgodność z wartościami Adaptain (transformacja, bezpieczeństwo, łagodność)
// - Dodaj JSDoc komentarze dla nowych funkcji

Pomysł nie został automatycznie sklasyfikowany — dodaj ręcznie szczegóły implementacji.`
}

// =============================================================================
// SCREENSHOT ERROR ANALYZER
// =============================================================================

/**
 * Analyze a screenshot for common visual errors
 * In a real implementation, this could use a vision model for more sophisticated analysis
 */
export async function analyzeScreenshotForErrors(imageData: string): Promise<string> {
  // Basic heuristic checks based on image data patterns
  // In production, this could be enhanced with actual vision AI

  const dataLower = imageData.toLowerCase()

  // Check for indicators of white/blank screen
  if (
    dataLower.includes(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    )
  ) {
    return "Wykryto potencjalnie biały ekran — możliwy problem z renderowaniem komponentu. Sprawdź importy i czy komponent jest prawidłowo eksportowany."
  }

  // Check if image is very small (might indicate missing content)
  if (imageData.length < 1000) {
    return "Zrzut ekranu jest bardzo mały — możliwe, że brakuje treści lub komponent nie renderuje się prawidłowo."
  }

  // Check for common error patterns in base64 (simplified heuristic)
  if (imageData.includes("red") || imageData.includes("error")) {
    return "Możliwy błąd wizualny — sprawdź konsolę przeglądarki i logi błędów React."
  }

  // Generic analysis suggestions
  const suggestions = [
    "Przesłano zrzut ekranu. Jeśli widzisz:",
    "• Biały ekran → Sprawdź importy i eksporty komponentów",
    "• Brakujące elementy → Sprawdź warunki renderowania (np. && lub ?:)",
    "• Błędne kolory → Sprawdź globals.css i zmienne CSS",
    "• Złe układy → Sprawdź klasy Tailwind i flexbox/grid",
    "• Brak danych → Sprawdź fetch/API i stany loading",
    "",
    "Dodaj opis problemu w polu 'Moja uwaga' aby uzyskać bardziej szczegółową analizę.",
  ]

  return suggestions.join("\n")
}

// =============================================================================
// PROMPT FINE-TUNING LAYER
// =============================================================================

/**
 * System file structure map for context-aware prompt generation
 * Maps feature areas to their target files and required imports
 */
const SYSTEM_FILES_MAP: Record<string, { files: string[]; imports: string[]; layer: string; description?: string }> = {
  // Engine / logic layer
  session_phase: {
    files: ["lib/adaptain/engine.ts", "lib/adaptain/types.ts"],
    imports: ["SessionPhase", "SessionState", "buildSystemInstruction"],
    layer: "engine",
  },
  emotional_momentum: {
    files: ["lib/adaptain/engine.ts", "lib/adaptain/types.ts"],
    imports: ["UserState", "updateStateProgression"],
    layer: "engine",
  },
  response_policy: {
    files: ["lib/adaptain/response-policy.ts"],
    imports: ["applyResponsePolicy", "ResponseStyle"],
    layer: "policy",
  },
  user_intent: {
    files: ["lib/adaptain/engine.ts", "lib/adaptain/types.ts"],
    imports: ["UserState", "user_intent_mode"],
    layer: "engine",
  },
  tone_governor: {
    files: ["lib/adaptain/engine.ts"],
    imports: ["buildSystemInstruction", "toneGovernor"],
    layer: "engine",
  },
  breakthrough: {
    files: ["lib/adaptain/breakthrough.ts", "components/therapy/breakthrough-popup.tsx"],
    imports: ["detectBreakthrough", "createBreakthroughEvent", "BreakthroughPopup"],
    layer: "engine",
    description: "Breakthrough detection and popup UI",
  },

  // Prompt layer
  system_prompt: {
    files: ["app/api/chat/route.ts"],
    imports: ["adaptiveSystemPrompt"],
    layer: "prompt",
  },
  session_flow: {
    files: ["app/api/chat/route.ts", "lib/adaptain/engine.ts"],
    imports: ["SESSION_FLOW", "sessionFlowSection"],
    layer: "prompt",
  },

  // Storage layer
  session_memory: {
    files: ["lib/adaptain/storage.ts", "lib/adaptain/types.ts"],
    imports: ["SessionMemorySummary", "saveSessionMemory", "loadSessionMemories"],
    layer: "storage",
  },
  continuity_profile: {
    files: ["lib/adaptain/storage.ts", "lib/adaptain/types.ts"],
    imports: ["UserContinuityProfile", "saveContinuityProfile", "loadContinuityProfile"],
    layer: "storage",
  },

  // UI layer
  therapy_screen: {
    files: ["components/therapy/therapy-screen.tsx"],
    imports: ["useState", "useEffect", "useCallback"],
    layer: "ui",
  },
  orb: {
    files: ["components/therapy/orbita-adaptain.tsx"],
    imports: ["OrbState"],
    layer: "ui",
  },
  control_bar: {
    files: ["components/therapy/control-bar.tsx"],
    imports: ["ControlBarProps"],
    layer: "ui",
  },
  session_report: {
    files: ["components/therapy/session-widgets.tsx"],
    imports: ["SessionReport", "SessionSummary"],
    layer: "ui",
  },

  // Observer layer
  dev_observer: {
    files: ["lib/internal/dev-observer.ts", "components/internal/observer-panel.tsx"],
    imports: ["DevReport", "analyzeSystem"],
    layer: "internal",
  },
}

/**
 * Patterns that indicate unclear or vague ideas
 */
const VAGUE_PATTERNS = [
  /zrób.*żeby.*działał/i,
  /napraw.*to/i,
  /popraw/i,
  /dodaj.*coś/i,
  /zmień.*jakoś/i,
  /lepiej/i,
  /ładniej/i,
  /fajniej/i,
  /nie wiem.*jak/i,
  /cokolwiek/i,
]

/**
 * Detect which system layer a prompt idea targets
 */
function detectTargetLayer(text: string): string[] {
  const layers: string[] = []
  const t = text.toLowerCase()

  // Engine/logic keywords
  if (t.includes("engine") || t.includes("state") || t.includes("momentum") || t.includes("tone")) {
    layers.push("engine")
  }

  // Prompt keywords
  if (t.includes("prompt") || t.includes("instrukcja") || t.includes("reguła") || t.includes("zasada")) {
    layers.push("prompt")
  }

  // Storage keywords
  if (t.includes("pamięć") || t.includes("storage") || t.includes("zapisz") || t.includes("historia")) {
    layers.push("storage")
  }

  // UI keywords
  if (
    t.includes("ui") ||
    t.includes("przycisk") ||
    t.includes("komponent") ||
    t.includes("wygląd") ||
    t.includes("ekran")
  ) {
    layers.push("ui")
  }

  // API keywords
  if (t.includes("api") || t.includes("route") || t.includes("endpoint") || t.includes("fetch")) {
    layers.push("api")
  }

  return layers.length > 0 ? layers : ["unknown"]
}

/**
 * Detect specific system area from text
 */
function detectSystemArea(text: string): string | null {
  const t = text.toLowerCase()

  for (const area in SYSTEM_FILES_MAP) {
    const areaWords = area.split("_")
    if (areaWords.every((word) => t.includes(word))) {
      return area
    }
  }

  // Fuzzy matching
  if (t.includes("emocj") || t.includes("nastroj")) return "emotional_momentum"
  if (t.includes("faz") || t.includes("etap")) return "session_phase"
  if (t.includes("ton") || t.includes("język")) return "tone_governor"
  if (t.includes("policy") || t.includes("odpowied")) return "response_policy"
  if (t.includes("pamięć") || t.includes("memory")) return "session_memory"
  if (t.includes("profil") || t.includes("continuity")) return "continuity_profile"
  if (t.includes("orb") || t.includes("kula")) return "orb"
  if (t.includes("raport") || t.includes("report")) return "session_report"
  if (t.includes("observer") || t.includes("dev")) return "dev_observer"
  if (t.includes("przełom") || t.includes("breakthrough")) return "breakthrough"

  return null
}

/**
 * Check if idea text is vague and needs clarification
 */
function isVagueIdea(text: string): boolean {
  return VAGUE_PATTERNS.some((pattern) => pattern.test(text))
}

/**
 * Transform vague idea into concrete implementation steps
 */
function clarifyVagueIdea(text: string): string {
  const t = text.toLowerCase()

  // "zrób żeby działało" type
  if (/zrób.*żeby.*działał/i.test(text) || /napraw.*to/i.test(text)) {
    return `UWAGA: Pomysł jest zbyt ogólny. Opisz konkretnie:
1. CO dokładnie nie działa? (np. "przycisk nie wysyła wiadomości")
2. GDZIE występuje problem? (np. "w control-bar.tsx")
3. KIEDY się pojawia? (np. "po kliknięciu przycisku mikrofonu")

Przykład poprawnego opisu:
"Przycisk wysyłania w control-bar.tsx nie reaguje na kliknięcie — sprawdź onClick handler i stan isSubmitting."`
  }

  // "popraw" / "lepiej" type
  if (/popraw/i.test(text) || /lepiej/i.test(text) || /ładniej/i.test(text)) {
    return `UWAGA: Określ konkretnie co wymaga poprawy:
1. ASPEKT: UI, logika, wydajność, bezpieczeństwo?
2. AKTUALNY STAN: Jak działa teraz?
3. OCZEKIWANY STAN: Jak powinno działać?

Przykład poprawnego opisu:
"Orb w orbita-adaptain.tsx ma zbyt intensywną animację — zmniejsz amplitudę pulse do 1.02 i wydłuż czas do 4s."`
  }

  // "dodaj coś" type
  if (/dodaj.*coś/i.test(text) || /cokolwiek/i.test(text)) {
    return `UWAGA: Sprecyzuj co chcesz dodać:
1. FUNKCJA: Co dokładnie ma robić?
2. MIEJSCE: Gdzie w interfejsie/logice?
3. INTERAKCJA: Jak użytkownik ma z tym wchodzić w interakcję?

Przykład poprawnego opisu:
"Dodaj przycisk 'Pomiń' w closing-ritual który pozwala użytkownikowi zakończyć sesję bez rytuału zamknięcia."`
  }

  return text
}

/**
 * Fine-tune a raw prompt/idea into a structured, Adaptain-aligned implementation spec
 */
export function finetunePrompt(rawIdea: string): {
  refinedPrompt: string
  targetFiles: string[]
  requiredImports: string[]
  layer: string
  warnings: string[]
  isComplete: boolean
} {
  const warnings: string[] = []
  let refinedPrompt = rawIdea

  // Step 1: Check for vague ideas
  if (isVagueIdea(rawIdea)) {
    const clarification = clarifyVagueIdea(rawIdea)
    return {
      refinedPrompt: clarification,
      targetFiles: [],
      requiredImports: [],
      layer: "unknown",
      warnings: ["Pomysł wymaga doprecyzowania przed implementacją."],
      isComplete: false,
    }
  }

  // Step 2: Detect target layer and area
  const layers = detectTargetLayer(rawIdea)
  const systemArea = detectSystemArea(rawIdea)
  const fileInfo = systemArea ? SYSTEM_FILES_MAP[systemArea] : null

  // Step 3: Generate refined prompt with full context
  const targetFiles = fileInfo?.files || []
  const requiredImports = fileInfo?.imports || []
  const layer = fileInfo?.layer || layers[0] || "unknown"

  // Step 4: Build structured prompt
  const structuredPrompt = generateStructuredPromptFromIdea(rawIdea)

  // Step 5: Enhance with file context if detected
  if (fileInfo) {
    refinedPrompt = `// ✅ Fine-tuned Prompt
// Language: TypeScript${layer === "ui" ? " / React" : ""}
// Target Files: ${targetFiles.join(", ")}
// Required Imports: ${requiredImports.join(", ")}
// Layer: ${layer}

${structuredPrompt}

// FILE CONTEXT:
// ${targetFiles.map((f) => `• ${f}`).join("\n// ")}

// INTEGRATION NOTES:
${generateIntegrationNotes(layer, systemArea)}`
  } else {
    refinedPrompt = structuredPrompt

    warnings.push("Nie wykryto konkretnego obszaru systemu — sprawdź ręcznie gdzie dodać implementację.")
  }

  // Step 6: Check alignment
  const alignment = checkFeatureAlignment(rawIdea)
  if (alignment.concerns.length > 0) {
    warnings.push(...alignment.concerns)
  }

  return {
    refinedPrompt,
    targetFiles,
    requiredImports,
    layer,
    warnings,
    isComplete: targetFiles.length > 0 && warnings.length === 0,
  }
}

/**
 * Generate integration notes based on layer and area
 */
function generateIntegrationNotes(layer: string, area: string | null): string {
  const notes: string[] = []

  switch (layer) {
    case "engine":
      notes.push(
        "// • Zmiany w engine.ts wymagają aktualizacji types.ts jeśli dodajesz nowe pola do UserState/SessionState",
      )
      notes.push("// • buildSystemInstruction() to główne miejsce dla nowych sekcji promptu po stronie silnika")
      notes.push("// • Pamiętaj o wersjach PL i EN dla każdej sekcji językowej")
      break
    case "prompt":
      notes.push("// • System prompt jest w adaptiveSystemPrompt w chat/route.ts")
      notes.push("// • Zachowaj strukturę sekcji: [NAZWA SEKCJI] + opis + reguły")
      notes.push("// • Dodaj wersję PL i EN dla każdej nowej sekcji")
      break
    case "storage":
      notes.push("// • Używaj localStorage z prefixem 'adaptain_'")
      notes.push("// • Dodaj funkcje save/load dla nowych typów danych")
      notes.push("// • Pamiętaj o limitach (np. max 20 wpisów dla historii)")
      break
    case "ui":
      notes.push("// • Komponenty terapeutyczne są w components/therapy/")
      notes.push("// • Używaj istniejących design tokens z globals.css")
      notes.push("// • Zachowaj spójność z estetyką Adaptain (spokój, głębia, łagodność)")
      break
    case "api":
      notes.push("// • Route handlery są w app/api/")
      notes.push("// • Używaj AI SDK dla wywołań LLM")
      notes.push("// • Pamiętaj o obsłudze błędów i timeoutów")
      break
  }

  if (area) {
    notes.push(`// • Ten obszar (${area}) ma zdefiniowane zależności — sprawdź SYSTEM_FILES_MAP`)
  }

  return notes.join("\n")
}

// =============================================================================
// CORE BLOCKER DETECTION AND FIX SUGGESTION
// =============================================================================

import type { Insight, InsightCategory } from "@/lib/adaptain/insight"
import { buildNarrativeThreads } from "@/lib/adaptain/narrative-engine"

export interface SessionInsightHistory {
  sessionId: string
  timestamp: number
  insights: Insight[]
}

export interface InsightStats {
  total: number
  byCategory: Record<InsightCategory, number>
  avgDepth: number
  resolutionRate: number
  repetitionRate: number
}

export interface FailurePattern {
  type: "stagnation" | "repetition" | "shallow" | "disconnected"
  severity: "low" | "medium" | "high"
  evidence: string[]
}

export interface CoreBlocker {
  id: string
  name: string
  description: string
  affectedLayers: string[]
  severity: "low" | "medium" | "high" | "critical"
}

export interface CoreFix {
  module: string
  action: string
  parameters: Record<string, unknown>
  priority: number
}

export interface CoreFixSuggestion {
  blocker: CoreBlocker
  fix: CoreFix
  rationale: string
  prompt: string
}

function flatten<T>(arrays: T[][]): T[] {
  return arrays.reduce((acc, arr) => acc.concat(arr), [])
}

function analyzeInsightPatterns(insights: Insight[]): InsightStats {
  if (insights.length === 0) {
    return {
      total: 0,
      byCategory: { cognitive: 0, emotional: 0, somatic: 0 },
      avgDepth: 0,
      resolutionRate: 0,
      repetitionRate: 0,
    }
  }

  const byCategory: Record<InsightCategory, number> = { cognitive: 0, emotional: 0, somatic: 0 }
  let totalDepth = 0
  const coreInsights = new Set<string>()
  let duplicates = 0

  for (const insight of insights) {
    byCategory[insight.category]++
    totalDepth += insight.depth

    const normalized = insight.coreInsight.toLowerCase().trim()
    if (coreInsights.has(normalized)) {
      duplicates++
    } else {
      coreInsights.add(normalized)
    }
  }

  return {
    total: insights.length,
    byCategory,
    avgDepth: totalDepth / insights.length,
    resolutionRate: insights.filter((i) => i.depth >= 4).length / insights.length,
    repetitionRate: duplicates / insights.length,
  }
}

function detectNarrativeStagnation(insights: Insight[]): FailurePattern[] {
  const patterns: FailurePattern[] = []
  const threads = buildNarrativeThreads(insights)

  // Check for shallow threads (no progression)
  const shallowThreads = threads.filter((t) => t.arc === "beginning" && t.insights.length > 3)
  if (shallowThreads.length > 0) {
    patterns.push({
      type: "stagnation",
      severity: shallowThreads.length > 2 ? "high" : "medium",
      evidence: shallowThreads.map((t) => `Thread "${t.theme}" stuck at beginning with ${t.insights.length} insights`),
    })
  }

  // Check for repetition (same core insight appearing multiple times)
  const coreInsightCounts = new Map<string, number>()
  for (const insight of insights) {
    const key = insight.coreInsight.toLowerCase().slice(0, 50)
    coreInsightCounts.set(key, (coreInsightCounts.get(key) || 0) + 1)
  }
  const repeatedInsights = Array.from(coreInsightCounts.entries()).filter(([, count]) => count > 2)
  if (repeatedInsights.length > 0) {
    patterns.push({
      type: "repetition",
      severity: repeatedInsights.some(([, c]) => c > 4) ? "high" : "medium",
      evidence: repeatedInsights.map(([text, count]) => `"${text}" repeated ${count} times`),
    })
  }

  // Check for shallow depth overall
  const avgDepth = insights.reduce((sum, i) => sum + i.depth, 0) / (insights.length || 1)
  if (avgDepth < 2 && insights.length > 5) {
    patterns.push({
      type: "shallow",
      severity: avgDepth < 1.5 ? "high" : "medium",
      evidence: [`Average insight depth: ${avgDepth.toFixed(2)} (expected >= 2.5)`],
    })
  }

  // Check for disconnected insights (no thematic grouping)
  if (threads.length === 0 && insights.length > 3) {
    patterns.push({
      type: "disconnected",
      severity: "medium",
      evidence: [`${insights.length} insights with no narrative threads formed`],
    })
  }

  return patterns
}

function detectDominantBlocker(stats: InsightStats, patterns: FailurePattern[]): CoreBlocker {
  // Priority: critical patterns first
  const highSeverityPatterns = patterns.filter((p) => p.severity === "high")

  if (highSeverityPatterns.some((p) => p.type === "repetition")) {
    return {
      id: "question-repetition",
      name: "Question Repetition Loop",
      description: "System is asking similar questions repeatedly, preventing depth progression",
      affectedLayers: ["dialogue-plan.ts", "session-memory.ts", "QuestionHistoryTracker"],
      severity: "critical",
    }
  }

  if (highSeverityPatterns.some((p) => p.type === "stagnation")) {
    return {
      id: "narrative-stagnation",
      name: "Narrative Stagnation",
      description: "Insights are not progressing through narrative arcs (beginning → climax → resolution)",
      affectedLayers: ["narrative-engine.ts", "insight.ts", "generateResolution"],
      severity: "high",
    }
  }

  if (highSeverityPatterns.some((p) => p.type === "shallow")) {
    return {
      id: "shallow-engagement",
      name: "Shallow Engagement",
      description: "Insights remain at surface level (depth < 2.5), system not deepening",
      affectedLayers: ["os-core.ts", "DEEP_RESPONSE", "buildStyleGovernor"],
      severity: "high",
    }
  }

  if (stats.resolutionRate < 0.1 && stats.total > 5) {
    return {
      id: "missing-resolution",
      name: "Missing Resolution Mapping",
      description: "Insights detected but not converted to actionable resolutions",
      affectedLayers: ["insight.ts", "generateResolution", "conversation-kernel.ts"],
      severity: "medium",
    }
  }

  if (patterns.some((p) => p.type === "disconnected")) {
    return {
      id: "disconnected-insights",
      name: "Disconnected Insights",
      description: "Insights are not forming coherent narrative threads",
      affectedLayers: ["narrative-engine.ts", "buildNarrativeThreads", "session-memory.ts"],
      severity: "medium",
    }
  }

  // Default: no major blocker
  return {
    id: "none",
    name: "No Critical Blocker",
    description: "System is operating within normal parameters",
    affectedLayers: [],
    severity: "low",
  }
}

interface SessionStructureSnapshot {
  totalTurns: number
  insightCount: number
  lastMode: string
  activeModules: string[]
}

function getSessionStructureSnapshot(): SessionStructureSnapshot {
  return {
    totalTurns: 0, // Would be populated from actual session
    insightCount: 0,
    lastMode: "THERAPEUTIC",
    activeModules: ["generateResolution", "QuestionHistoryTracker", "DEEP_RESPONSE"],
  }
}

function suggestNextIntervention(
  blocker: CoreBlocker,
  context: { availableModules: string[]; sessionStructure: SessionStructureSnapshot },
): CoreFix {
  switch (blocker.id) {
    case "question-repetition":
      return {
        module: "QuestionHistoryTracker",
        action: "increase_history_size",
        parameters: { newSize: 30, similarityThreshold: 0.4 },
        priority: 1,
      }

    case "narrative-stagnation":
      return {
        module: "generateResolution",
        action: "force_resolution_generation",
        parameters: { minDepthForResolution: 2, alwaysIncludeAction: true },
        priority: 1,
      }

    case "shallow-engagement":
      return {
        module: "DEEP_RESPONSE",
        action: "lower_activation_threshold",
        parameters: { conflictThreshold: 0.5, depthThreshold: 2 },
        priority: 2,
      }

    case "missing-resolution":
      return {
        module: "generateResolution",
        action: "enable_resolution_injection",
        parameters: { injectIntoHDRL: true, appendToResponse: true },
        priority: 1,
      }

    case "disconnected-insights":
      return {
        module: "narrativeTracker",
        action: "enable_theme_grouping",
        parameters: { minInsightsForThread: 2, forceThemeExtraction: true },
        priority: 2,
      }

    default:
      return {
        module: "none",
        action: "monitor",
        parameters: {},
        priority: 0,
      }
  }
}

function explainWhyFixHelps(blocker: CoreBlocker, fix: CoreFix): string {
  const explanations: Record<string, string> = {
    "question-repetition": `Increasing QuestionHistoryTracker size to ${fix.parameters.newSize} and lowering similarity threshold to ${fix.parameters.similarityThreshold} will prevent the system from asking similar questions within a larger window of conversation history.`,
    "narrative-stagnation": `Forcing resolution generation at depth ${fix.parameters.minDepthForResolution} ensures that insights don't stagnate at the "beginning" arc but progress toward actionable conclusions.`,
    "shallow-engagement": `Lowering DEEP_RESPONSE activation thresholds (conflict: ${fix.parameters.conflictThreshold}, depth: ${fix.parameters.depthThreshold}) will trigger deeper, more substantive responses earlier in the conversation.`,
    "missing-resolution": `Enabling resolution injection ensures that every detected insight is mapped to an actionable next step, breaking the pattern of generic follow-up questions.`,
    "disconnected-insights": `Enabling theme grouping with minimum ${fix.parameters.minInsightsForThread} insights will force narrative thread formation, creating coherent conversation arcs.`,
  }
  return explanations[blocker.id] || "This fix addresses the detected blocker by adjusting system parameters."
}

function generateSystemPromptForFix(fix: CoreFix): string {
  const prompts: Record<string, string> = {
    QuestionHistoryTracker: `// Adjust QuestionHistoryTracker in session-memory.ts
const MAX_QUESTION_HISTORY = ${fix.parameters.newSize || 20}
const SIMILARITY_THRESHOLD = ${fix.parameters.similarityThreshold || 0.5}

// In isTooSimilar(), use the new threshold for word overlap calculation`,

    generateResolution: `// In insight.ts generateResolution()
// Lower depth requirement and ensure action is always included
if (insight.depth >= ${fix.parameters.minDepthForResolution || 2}) {
  return buildResolutionPlan(insight, { alwaysIncludeAction: true })
}`,

    DEEP_RESPONSE: `// In os-core.ts detectDeepResponseMode()
const CONFLICT_THRESHOLD = ${fix.parameters.conflictThreshold || 0.5}
const DEPTH_THRESHOLD = ${fix.parameters.depthThreshold || 2}

if (latentState.conflict > CONFLICT_THRESHOLD || insightDepth >= DEPTH_THRESHOLD) {
  return "DEEP_RESPONSE"
}`,

    narrativeTracker: `// In narrative-engine.ts buildNarrativeThreads()
const MIN_INSIGHTS_FOR_THREAD = ${fix.parameters.minInsightsForThread || 2}

// Force theme extraction even with fewer insights
if (insights.length >= MIN_INSIGHTS_FOR_THREAD) {
  return extractThemes(insights, { forceGrouping: true })
}`,
  }
  return prompts[fix.module] || `// Apply fix to ${fix.module}: ${fix.action}`
}

export async function detectCoreBlockerAndSuggestFix(
  sessionHistory: SessionInsightHistory[],
): Promise<CoreFixSuggestion> {
  const allInsights = flatten(sessionHistory.map((s) => s.insights))
  const insightStats = analyzeInsightPatterns(allInsights)
  const failurePatterns = detectNarrativeStagnation(allInsights)
  const blocker = detectDominantBlocker(insightStats, failurePatterns)
  const fix = suggestNextIntervention(blocker, {
    availableModules: ["generateResolution", "intentDetector", "knowledgeLinker", "narrativeTracker"],
    sessionStructure: getSessionStructureSnapshot(),
  })

  return {
    blocker,
    fix,
    rationale: explainWhyFixHelps(blocker, fix),
    prompt: generateSystemPromptForFix(fix),
  }
}

// =============================================================================
// EXPORT FOR DEV-OBSERVER INTEGRATION
// =============================================================================

export { ADAPTAIN_IDENTITY, ADAPTAIN_MISSION, ADAPTAIN_PRINCIPLES, ADAPTAIN_MODALITIES, ADAPTAIN_ANTIPATTERNS }

// =============================================================================
// =============================================================================

import type { CausalLink } from "@/lib/adaptain/session-memory"

export interface ResolutionVoiceContext {
  insight: Insight
  causalLinks?: CausalLink[]
  sessionHasResolution?: boolean
}

// Updated generateResolutionVoice signature and return type
export interface ResolutionVoiceOutput {
  text: string
  type: "resolution"
  shouldMarkResolution: boolean
}

/**
 * Generates deep, transformational voice response for insights with depth >= 3
 * Produces resolution-focused content based on category, causal chains, and insight depth
 */
export function generateResolutionVoice(
  insights: Insight[], // Accepts an array of insights
  causalLinks: CausalLink[] = [],
  voice: "fennek" | "default" = "fennek", // Added voice parameter
): ResolutionVoiceOutput | null {
  // Find deep insight without resolution
  const deepInsight = insights.find((i) => i.depth >= 3 && !i.hasResolution)
  if (!deepInsight) return null

  // Try to resolve using knowledge base first
  const knowledgeResolution = resolveInsightUsingKnowledge(deepInsight)
  if (knowledgeResolution) {
    // Mark insight as resolved
    deepInsight.hasResolution = true

    return {
      text: knowledgeResolution.text,
      type: "resolution",
      shouldMarkResolution: true,
    }
  }

  // Fallback to existing pattern-based resolution
  const promptLines: string[] = []

  // Opening based on voice style
  if (voice === "fennek") {
    promptLines.push("To, co teraz widzisz, jest ważne.")
  } else {
    promptLines.push("Zauważam coś znaczącego w tym, co powiedziałeś.")
  }

  // Pattern detection from insight content
  const content = (deepInsight.coreInsight || deepInsight.userText || "").toLowerCase()

  const hasFearPattern = /lęk|strach|boję się|przeraża/.test(content)
  const hasSelfImagePattern = /niewystarczający|gorszy|nie jestem dość|nie zasługuję/.test(content)
  const hasFamilyPattern = /ojciec|matka|rodzina|rodzice|dzieciństwo/.test(content)

  // Category-specific reflections
  if (hasFearPattern) {
    promptLines.push("Dostrzegasz, że lęk napędza wiele Twoich działań.")
    promptLines.push("To już bardzo głęboka obserwacja.")
    promptLines.push("Co byłoby dla Ciebie możliwe, gdyby ten lęk nie kierował Twoimi decyzjami?")
  } else if (hasSelfImagePattern) {
    promptLines.push("Wydaje się, że dotykasz swojego obrazu siebie.")
    promptLines.push("Zastanów się: czy to Twoje własne przekonanie, czy głos, który przejąłeś od kogoś?")
  } else if (hasFamilyPattern) {
    promptLines.push("Widzisz wzór, który powtarza się w Twojej relacji z rodziną.")
    promptLines.push("Czy ten schemat służy Ci teraz, czy może już czas go zakończyć?")
  }

  // Causal chain reflection
  if (causalLinks.length > 1) {
    const chainTexts = causalLinks.map((link) => {
      const fromText = link.from.coreInsight || link.from.userText?.slice(0, 30) || "..."
      const toText = link.to.coreInsight || link.to.userText?.slice(0, 30) || "..."
      return `${fromText.slice(0, 25)}... → ${toText.slice(0, 25)}...`
    })

    promptLines.push("Zauważam ciąg zależności w tym, co mówisz:")
    promptLines.push(`→ ${chainTexts.slice(0, 3).join(" → ")}`)
    promptLines.push("Które ogniwo tego łańcucha mógłbyś dziś zmienić?")
  }

  // Depth-specific deepening
  if (deepInsight.depth >= 4) {
    promptLines.push("To, co teraz widzisz, sięga głęboko.")
    promptLines.push("Pozwól sobie poczuć, co to oznacza dla Ciebie.")
  }

  // Fallback if no specific pattern matched (only opener added)
  if (promptLines.length === 1) {
    promptLines.push("Co z tego, co teraz rozumiesz, chciałbyś zacząć zmieniać w swoim działaniu?")
  }

  // Mark insight as resolved
  deepInsight.hasResolution = true

  return {
    text: promptLines.join(" "),
    type: "resolution",
    shouldMarkResolution: true,
  }
}

/**
 * Check if resolution should be generated for given insight
 */
export function shouldGenerateResolution(insight: Insight, sessionHasResolution: boolean): boolean {
  return insight.depth >= 3 && !sessionHasResolution
}
