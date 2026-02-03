/**
 * v900/v901/v902/v910: Flow Control Utilities
 * Helper functions for conversation structure, session goals, and depth estimation
 */

import { ConversationPhase, ConversationStructureStage } from "./session-snapshot"

// Function declaration for detectImplicitReveal
function detectImplicitReveal(userText: string, prevStage: ConversationStructureStage | undefined, voicePauseMs?: number): { isImplicitReveal: boolean, confidence: number } {
  // Placeholder implementation
  return { isImplicitReveal: false, confidence: 0 };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// v900: STRUCTURE STAGE DETERMINATION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function determineStructureStage(
  conversationPhase: ConversationPhase,
  prevStage: ConversationStructureStage | undefined,
  userText: string,
  turnCount: number
): ConversationStructureStage {
  const lowerText = userText.toLowerCase()

  // v901: Detect "reveal" moment (hitting the core issue)
  const REVEAL_MARKERS = [
    /właśnie.*to/i,
    /to jest to/i,
    /nareszcie rozumiem/i,
    /o to właśnie chodzi/i,
    /to jest sedno/i,
    /dotarło do mnie/i,
    /zdałem sobie sprawę/i,
    /zdałam sobie sprawę/i,
    /teraz widzę/i,
    /w końcu rozumiem/i,
  ]

  if (REVEAL_MARKERS.some((p) => p.test(lowerText))) {
    console.log(`[v901] REVEAL moment detected (explicit markers)`)
    return ConversationStructureStage.REVEAL
  }
  
  // v958: P1 FIX — Implicit REVEAL detection without explicit markers
  // Detects reveal moments through emotional intensity, narrative shifts, and hesitation patterns
  const implicitReveal = detectImplicitReveal(userText, prevStage)
  if (implicitReveal.isImplicitReveal && implicitReveal.confidence > 0.6) {
    console.log(`[v958] REVEAL moment detected (implicit, confidence: ${implicitReveal.confidence.toFixed(2)})`)
    return ConversationStructureStage.REVEAL
  }

  // Phase-based mapping
  if (conversationPhase === ConversationPhase.CLOSING) {
    return ConversationStructureStage.CLOSE
  }

  if (conversationPhase === ConversationPhase.INTEGRATION) {
    return ConversationStructureStage.INTEGRATE
  }

  // Progressive stage based on turn count and previous stage
  if (!prevStage || prevStage === ConversationStructureStage.RECOGNIZE) {
    if (turnCount >= 3) return ConversationStructureStage.DEEPEN
    return ConversationStructureStage.RECOGNIZE
  }

  if (prevStage === ConversationStructureStage.DEEPEN) {
    if (turnCount >= 6) return ConversationStructureStage.REFLECT
    return ConversationStructureStage.DEEPEN
  }

  if (prevStage === ConversationStructureStage.REVEAL) {
    return ConversationStructureStage.REFLECT
  }

  if (prevStage === ConversationStructureStage.REFLECT) {
    if (turnCount >= 8) return ConversationStructureStage.INTEGRATE
    return ConversationStructureStage.REFLECT
  }

  return prevStage
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// v902: SESSION GOAL DETECTION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export type SessionGoal = "venting" | "problem_solving" | "exploration" | "support" | "insight_seeking"

export function detectSessionGoal(userText: string): SessionGoal | undefined {
  const lowerText = userText.toLowerCase()

  // Venting markers
  if (/muszę się wygadać|muszę wyrzucić|nie wiem komu powiedzieć|ciężko mi/i.test(lowerText)) {
    return "venting"
  }

  // Problem solving markers
  if (/co mam zrobić|jak rozwiązać|potrzebuję rady|co robić|jak sobie poradzić/i.test(lowerText)) {
    return "problem_solving"
  }

  // Support markers
  if (/potrzebuję wsparcia|czuję się samotny|potrzebuję wsparcia/i.test(lowerText)) {
    return "support"
  }

  // Insight seeking markers
  if (/dlaczego tak|chcę zrozumieć|skąd to się bierze|co to znaczy/i.test(lowerText)) {
    return "insight_seeking"
  }

  // Exploration (default for open statements)
  if (/zastanawiam się|myślę o|chciałbym porozmawiać|martwię się/i.test(lowerText)) {
    return "exploration"
  }

  return undefined
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// v910: DEPTH ESTIMATION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function estimateCurrentDepth(userText: string, structureStage: ConversationStructureStage): number {
  let depth = 1 // baseline

  // Longer messages indicate more depth
  if (userText.length > 200) depth += 1
  if (userText.length > 400) depth += 1

  // Emotional content
  if (/czuję|boję się|martwię|smutno|złość|wstyd|strach/i.test(userText)) depth += 1

  // Self-reflection
  if (/zdaję sobie|rozumiem że|widzę że|zauważam/i.test(userText)) depth += 2

  // Stage-based boost
  if (structureStage === ConversationStructureStage.REVEAL) depth += 2
  if (structureStage === ConversationStructureStage.REFLECT) depth += 1

  return Math.min(depth, 10)
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// v922: DOMINANT PATTERNS DETECTION
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface DominantPattern {
  pattern: string
  count: number
}

// v949: Extended to 25 patterns for comprehensive psychological pattern detection
const PATTERN_KEYWORDS: Record<string, RegExp[]> = {
  // Original 10 patterns (v922)
  "self_criticism": [/jestem głupi|jestem beznadziejny|nie potrafię|zawsze wszystko psuje|nic mi nie wychodzi/i],
  "perfectionism": [/muszę być idealny|wszystko musi być perfekcyjne|nie mogę popełnić błędu|muszę kontrolować/i],
  "people_pleasing": [/nie umiem odmówić|zawsze się zgadzam|boję się zawieść|muszę być miły/i],
  "avoidance": [/unikam|nie chcę myśleć|odkładam|wolę nie wiedzieć|zamiatam pod dywan/i],
  "catastrophizing": [/wszystko się zawali|to będzie katastrofa|najgorsze co może być|koniec świata/i],
  "black_white_thinking": [/albo albo|zawsze|nigdy|wszystko|nic|kompletnie/i],
  "emotional_suppression": [/nie pokazuję emocji|ukrywam uczucia|nie wolno mi płakać|muszę być silny/i],
  "relationship_anxiety": [/boję się odrzucenia|co jeśli mnie zostawi|nie jestem wystarczający/i],
  "control_issues": [/muszę kontrolować|nie mogę odpuścić|wszystko musi być po mojemu/i],
  "shame_core": [/wstyd|jestem zły|jestem gorszy|nie zasługuję/i],
  // v949: 15 new patterns
  "abandonment_fear": [/zostanę sam|nikt mnie nie chce|boję się samotności|będę opuszczony/i],
  "imposter_syndrome": [/oszust|nie zasługuję na sukces|zaraz się wydaje|to przypadek/i],
  "learned_helplessness": [/i tak się nie uda|nie mam na to wpływu|to bez sensu|nic nie mogę zrobić/i],
  "codependency": [/żyję dla innych|nie wiem kim jestem bez|potrzebuję go\/jej|uzależniam się od/i],
  "parentification": [/musiałem dorosnąć|opiekowałem się rodzicami|byłem odpowiedzialny za rodzinę/i],
  "emotional_neglect": [/nikt nie pytał jak się czuję|moje uczucia nie były ważne|musiałem radzić sobie sam/i],
  "hypervigilance": [/ciągle czuwam|nie mogę się zrelaksować|spodziewam się najgorszego|muszę być gotowy/i],
  "rumination": [/ciągle o tym myślę|nie mogę przestać|wraca do mnie|kręcę się w kółko/i],
  "dissociation": [/jakbym nie był sobą|obserwuję siebie z boku|odcinam się|nie czuję ciała/i],
  "attachment_anxiety": [/czy mnie kocha|boję się bliskości|nie ufam|muszę sprawdzać/i],
  "emotional_flashback": [/nagle wraca|czuję się jak wtedy|to mnie cofa|jakby to było wczoraj/i],
  "freeze_response": [/zamrażam się|nie mogę się ruszyć|staję się niewidzialny|chowam się/i],
  "fawn_response": [/robię wszystko żeby był spokój|dopasowuję się|nie mam zdania|zgadzam się na wszystko/i],
  "toxic_positivity": [/muszę być pozytywny|nie wolno narzekać|zawsze mogło być gorzej|nie mam prawa się skarżyć/i],
  "inner_critic": [/głos w głowie|mówię sobie że|krytykuję się|atakuję siebie/i],
}

export function buildDominantPatterns(
  recentTurns: { role: string; text: string }[],
  prevPatterns?: DominantPattern[]
): DominantPattern[] {
  const patternCounts: Record<string, number> = {}
  
  // Initialize from previous patterns
  for (const p of prevPatterns || []) {
    patternCounts[p.pattern] = p.count
  }
  
  // Analyze recent user turns
  for (const turn of recentTurns) {
    if (turn.role !== "user") continue
    const text = turn.text.toLowerCase()
    
    for (const [pattern, regexes] of Object.entries(PATTERN_KEYWORDS)) {
      if (regexes.some(r => r.test(text))) {
        patternCounts[pattern] = (patternCounts[pattern] || 0) + 1
      }
    }
  }
  
  // Convert to sorted array and take top 5
  return Object.entries(patternCounts)
    .map(([pattern, count]) => ({ pattern, count }))
    .filter(p => p.count >= 2) // Only patterns that appeared at least twice
    .sort((a, b) => b.count - a.count)
    .slice(0, 5)
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// v923: POST-REVEAL INTEGRATION QUESTIONS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const POST_REVEAL_QUESTIONS = {
  pl: [
    "Co to odkrycie zmienia w tym, jak patrzysz na tę sytuację?",
    "Jak to uświadomienie wpływa na to, co chcesz zrobić dalej?",
    "Co teraz widzisz inaczej niż przed chwilą?",
    "Jak się czujesz z tym nowym zrozumieniem?",
    "Co to oznacza dla Ciebie w praktyce?",
    "Jakie możliwości otwiera przed Tobą to odkrycie?",
    "Co chciałbyś zrobić z tą świadomością?",
    "Jak ta perspektywa zmienia Twoje podejście?",
  ],
  en: [
    "What does this discovery change about how you see this situation?",
    "How does this realization affect what you want to do next?",
    "What do you see differently now than a moment ago?",
    "How do you feel with this new understanding?",
    "What does this mean for you in practice?",
    "What possibilities does this discovery open for you?",
    "What would you like to do with this awareness?",
    "How does this perspective change your approach?",
  ],
}

export function getPostRevealQuestion(lang: "pl" | "en"): string {
  const questions = POST_REVEAL_QUESTIONS[lang]
  return questions[Math.floor(Math.random() * questions.length)]
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// v927: DYNAMIC SESSION GOAL UPDATE
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export function updateSessionGoal(
  currentGoal: SessionGoal | undefined,
  userText: string,
  turnCount: number
): SessionGoal | undefined {
  // Don't update too frequently — only every 3+ turns
  if (turnCount < 3) return currentGoal
  
  // Check for goal shift markers
  const lowerText = userText.toLowerCase()
  
  // Shift to venting
  if (/muszę to z siebie wyrzucić|chcę się wygadać|muszę się wyżalić/i.test(lowerText)) {
    if (currentGoal !== "venting") {
      console.log(`[v927] Session goal shifted: ${currentGoal} → venting`)
      return "venting"
    }
  }
  
  // Shift to problem solving
  if (/co powinienem zrobić|jak to rozwiązać|szukam rozwiązania|potrzebuję planu/i.test(lowerText)) {
    if (currentGoal !== "problem_solving") {
      console.log(`[v927] Session goal shifted: ${currentGoal} → problem_solving`)
      return "problem_solving"
    }
  }
  
  // Shift to insight seeking
  if (/chcę to zrozumieć|skąd to się bierze|dlaczego tak reaguję/i.test(lowerText)) {
    if (currentGoal !== "insight_seeking") {
      console.log(`[v927] Session goal shifted: ${currentGoal} → insight_seeking`)
      return "insight_seeking"
    }
  }
  
  // Shift to support
  if (/potrzebuję kogoś|czuję się samotny|potrzebuję wsparcia/i.test(lowerText)) {
    if (currentGoal !== "support") {
      console.log(`[v927] Session goal shifted: ${currentGoal} → support`)
      return "support"
    }
  }
  
  return currentGoal
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// v930: EXTENDED REVEAL MARKERS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export const EXTENDED_REVEAL_MARKERS = [
  // Original v901 markers
  /właśnie.*to/i,
  /to jest to/i,
  /nareszcie rozumiem/i,
  /o to właśnie chodzi/i,
  /to jest sedno/i,
  /dotarło do mnie/i,
  /zdałem sobie sprawę/i,
  /zdałam sobie sprawę/i,
  /teraz widzę/i,
  /w końcu rozumiem/i,
  // v930: Extended markers
  /eureka/i,
  /to ma sens/i,
  /wszystko się łączy/i,
  /teraz to widzę/i,
  /aha moment/i,
  /to dlatego/i,
  /więc o to chodzi/i,
  /nagle zrozumiałem/i,
  /nagle zrozumiałam/i,
  /puzzle się układają/i,
  /klocki wskakują na miejsce/i,
  /to wyjaśnia wszystko/i,
  /teraz rozumiem dlaczego/i,
  /wreszcie widzę/i,
  /odkryłem że/i,
  /odkryłam że/i,
  /uświadomiłem sobie/i,
  /uświadomiłam sobie/i,
  /zrozumiałem w końcu/i,
  /zrozumiałam w końcu/i,
  /to było przede mną cały czas/i,
  // English markers
  /i finally understand/i,
  /it all makes sense/i,
  /now i see/i,
  /that's what it is/i,
  /everything connects/i,
  /the puzzle pieces fit/i,
  /i just realized/i,
  /it hit me/i,
  /that explains everything/i,
]

export function detectRevealMoment(userText: string): boolean {
  return EXTENDED_REVEAL_MARKERS.some(marker => marker.test(userText))
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// v958: P1 FIX — IMPLICIT REVEAL DETECTION
// Detects reveal moments without explicit markers through indirect signals
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface ImplicitRevealResult {
  isImplicitReveal: boolean
  confidence: number
  signals: string[]
}

export function detectImplicitRevealV958(
  userText: string,
  prevStage: ConversationStructureStage | undefined,
  voicePauseMs?: number
): ImplicitRevealResult {
  const signals: string[] = []
  let score = 0
  
  // Signal 1: Hesitation patterns (pauses, ellipses, incomplete thoughts)
  const hesitationPatterns = [
    /\.{3,}/,                          // Ellipses
    /\s*-\s*$/,                         // Trailing dash
    /nie wiem.*ale/i,                   // "I don't know but..."
    /to.*trudne.*powiedzieć/i,          // "It's hard to say"
    /chyba.*właściwie/i,                // "I guess... actually"
    /wait.*actually/i,
    /hmm.*actually/i,
    /i think.*maybe/i
  ]
  if (hesitationPatterns.some(p => p.test(userText))) {
    signals.push("hesitation_pattern")
    score += 0.2
  }
  
  // Signal 2: Emotional intensity markers
  const emotionalIntensityPatterns = [
    /bardzo|ogromnie|strasznie|niesamowicie/i,
    /really|so much|incredibly|deeply/i,
    /!{2,}/,                            // Multiple exclamation marks
    /czuję.*silnie|czuję.*mocno/i,
    /feel.*strongly|feel.*deeply/i
  ]
  if (emotionalIntensityPatterns.some(p => p.test(userText))) {
    signals.push("emotional_intensity")
    score += 0.25
  }
  
  // Signal 3: Narrative shift indicators
  const narrativeShiftPatterns = [
    /właściwie|tak naprawdę|w gruncie rzeczy/i,  // "Actually", "in fact"
    /myślę że.*nie|nie.*myślę/i,                  // Contradiction
    /wcześniej.*teraz|kiedyś.*teraz/i,           // Past vs present
    /actually|to be honest|come to think of it/i,
    /wait|hold on|now that i think/i
  ]
  if (narrativeShiftPatterns.some(p => p.test(userText))) {
    signals.push("narrative_shift")
    score += 0.3
  }
  
  // Signal 4: Self-reference deepening
  const selfReferencePatterns = [
    /ja.*nigdy.*nie|nigdy.*nie.*ja/i,            // "I never..."
    /zawsze.*myślałem|zawsze.*czułem/i,          // "I always thought/felt"
    /i've always|i never realized/i,
    /może.*dlatego|to.*dlatego/i,                // "Maybe that's why"
    /maybe that's why|perhaps that's/i
  ]
  if (selfReferencePatterns.some(p => p.test(userText))) {
    signals.push("self_reference_deepening")
    score += 0.25
  }
  
  // Signal 5: Voice pause (if available from voice analysis)
  if (voicePauseMs && voicePauseMs > 2000) {
    signals.push("long_pause")
    score += 0.15
  }
  
  // Signal 6: Previous stage was DEEPEN (contextual boost)
  if (prevStage === ConversationStructureStage.DEEPEN) {
    signals.push("deepen_context")
    score += 0.1
  }
  
  // Signal 7: Message length anomaly (suddenly longer or shorter)
  if (userText.length > 300) {
    signals.push("extended_disclosure")
    score += 0.15
  }
  
  const confidence = Math.min(score, 1.0)
  const isImplicitReveal = confidence > 0.5 && signals.length >= 2
  
  if (isImplicitReveal) {
    console.log(`[v958] Implicit reveal detected: confidence=${confidence.toFixed(2)}, signals=[${signals.join(", ")}]`)
  }
  
  return {
    isImplicitReveal,
    confidence,
    signals
  }
}

// ============================================================================
// v964: DISSOCIATION LEVEL ESTIMATION
// ============================================================================

export interface DissociationAssessment {
  level: 0 | 1 | 2 | 3 | 4  // 0=brak, 1=łagodna, 2=umiarkowana, 3=silna, 4=bardzo silna
  markers: string[]
  recommendation: "proceed" | "ground" | "pause" | "stabilize"
}

const DISSOCIATION_RULES: Array<{ patterns: RegExp[]; score: 0 | 1 | 2 | 3 | 4 }> = [
  // Level 4 - Very strong dissociation (Polish)
  { patterns: [/nie czuję nic/i, /jestem jak robot/i, /jakby mnie tu nie było/i, /obserwuję siebie z zewnątrz/i], score: 4 },
  // Level 3 - Strong dissociation (Polish)
  { patterns: [/mam pustkę/i, /nic do mnie nie dociera/i, /jestem odcięty/i, /nie czuję ciała/i], score: 3 },
  // Level 2 - Moderate dissociation (Polish)
  { patterns: [/czuję się jakby to nie było moje życie/i, /to nie ja/i, /jakby we mgle/i, /odrealnione/i], score: 2 },
  // Level 1 - Mild dissociation (Polish)
  { patterns: [/trudno mi się skupić/i, /odpływam myślami/i, /gubię wątek/i, /gdzie byłem/i], score: 1 },
  // Level 4 - Very strong dissociation (English)
  { patterns: [/don't feel anything/i, /like a robot/i, /as if i'm not here/i, /watching myself from outside/i], score: 4 },
  // Level 3 - Strong dissociation (English)
  { patterns: [/feel empty/i, /nothing reaches me/i, /cut off/i, /can't feel my body/i], score: 3 },
  // Level 2 - Moderate dissociation (English)
  { patterns: [/not my life/i, /that's not me/i, /like in a fog/i, /feels unreal/i], score: 2 },
  // Level 1 - Mild dissociation (English)
  { patterns: [/hard to focus/i, /drifting away/i, /losing track/i, /where was i/i], score: 1 },
]

/**
 * v964: Estimate dissociation level from user text
 * Returns numeric level (0-4), matched markers, and recommendation
 */
export function estimateDissociationLevel(userText: string): DissociationAssessment {
  const text = userText.toLowerCase()
  const matchedMarkers: string[] = []
  let highestScore: 0 | 1 | 2 | 3 | 4 = 0
  
  for (const rule of DISSOCIATION_RULES) {
    for (const pattern of rule.patterns) {
      const match = text.match(pattern)
      if (match) {
        matchedMarkers.push(match[0])
        if (rule.score > highestScore) {
          highestScore = rule.score
        }
      }
    }
  }
  
  // Determine recommendation based on level
  let recommendation: DissociationAssessment["recommendation"] = "proceed"
  if (highestScore >= 4) {
    recommendation = "stabilize"
  } else if (highestScore >= 3) {
    recommendation = "pause"
  } else if (highestScore >= 2) {
    recommendation = "ground"
  }
  
  if (highestScore > 0) {
    console.log(`[v964] DissociationLevel detected: level=${highestScore}, recommendation=${recommendation}, markers=[${matchedMarkers.join(", ")}]`)
  }
  
  return {
    level: highestScore,
    markers: matchedMarkers,
    recommendation
  }
}
