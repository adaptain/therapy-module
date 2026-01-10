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
// BREAKTHROUGH TRACKING
// =============================================================================

export interface BreakthroughTrackingEntry {
  sessionId: string
  timestamp: number
  type: "emotional" | "cognitive"
  coreInsight: string
  savedToReflections: boolean
  voiceNotePlayed: boolean
}

const breakthroughLog: BreakthroughTrackingEntry[] = []

export function logBreakthroughToObserver(entry: BreakthroughTrackingEntry): void {
  breakthroughLog.push(entry)
  // Keep only last 50 entries
  if (breakthroughLog.length > 50) {
    breakthroughLog.shift()
  }
}

export function getBreakthroughLog(): BreakthroughTrackingEntry[] {
  return [...breakthroughLog]
}

export function getBreakthroughStats(): {
  total: number
  emotional: number
  cognitive: number
  savedToReflections: number
  lastBreakthrough: BreakthroughTrackingEntry | null
} {
  const emotional = breakthroughLog.filter((b) => b.type === "emotional").length
  const cognitive = breakthroughLog.filter((b) => b.type === "cognitive").length
  const savedToReflections = breakthroughLog.filter((b) => b.savedToReflections).length

  return {
    total: breakthroughLog.length,
    emotional,
    cognitive,
    savedToReflections,
    lastBreakthrough: breakthroughLog[breakthroughLog.length - 1] || null,
  }
}

// =============================================================================
// EXPORT FOR DEV-OBSERVER INTEGRATION
// =============================================================================

export { ADAPTAIN_IDENTITY, ADAPTAIN_MISSION, ADAPTAIN_PRINCIPLES, ADAPTAIN_MODALITIES, ADAPTAIN_ANTIPATTERNS }
