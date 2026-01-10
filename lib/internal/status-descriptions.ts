/**
 * Polish translations for DEV Observer status areas
 * Centralizes all translation strings for easier maintenance
 */

export const STATUS_TRANSLATIONS: Record<string, string> = {
  // Session awareness
  "Session Phase Awareness":
    "System rozpoznaje fazy sesji (początek, środek, koniec) i używa ich do prowadzenia rozmowy.",

  // Emotional tracking
  "Emotional Momentum": "System śledzi tempo i emocjonalną intensywność rozmowy – dostosowuje styl wypowiedzi.",

  // User intent
  "User Intent Gate": "Wykrywany jest zamiar użytkownika – eksploracja, obecność, konkret – i wpływa to na pytania AI.",

  // Response processing
  "Response Policy": "Odpowiedzi są filtrowane – krótkie, ludzkie, zgodne z rytmem i tonem sesji.",

  // User memory
  "Continuity Profile": "Adaptain pamięta użytkownika – jego styl, odpowiedzi, typy sesji – by zachować ciągłość.",

  // Session memory
  "Session Memory": "Na koniec sesji zapisywane są wspomnienia – używane później do lepszego przywitania.",

  // Visual feedback
  "Orb States": "Orb zmienia stan (słucha, odpowiada itd.) – odzwierciedla, co dzieje się w danym momencie.",

  // Relational behavior
  "Relational Contract": "Adaptain działa według 10 zasad relacyjnych – np. łagodność, rytm, szacunek, głębokość.",

  // Session goal
  "Session Goal": "Każda sesja ma cel: autorefleksja, emocje, decyzja – wpływa na styl i głębokość prowadzenia.",

  // Session stage
  "Session Stage": "System wie, na jakim etapie jest praca: rozpoznanie, pogłębienie, działanie, integracja.",
}

// Risk type translations
export const RISK_TYPE_TRANSLATIONS: Record<string, string> = {
  overprompting: "nadmiar promptów",
  conflict: "konflikt reguł",
  unclear_priority: "niejasny priorytet",
  orphan_logic: "osierocona logika",
  orphan_ux: "osierocony UX",
}

// Severity translations
export const SEVERITY_TRANSLATIONS: Record<string, string> = {
  high: "WYSOKI",
  medium: "ŚREDNI",
  low: "NISKI",
}

// Recommendation translations
export const RECOMMENDATION_TRANSLATIONS: Record<string, string> = {
  KEEP: "ZACHOWAJ",
  MERGE: "POŁĄCZ",
  REMOVE: "USUŃ",
}
