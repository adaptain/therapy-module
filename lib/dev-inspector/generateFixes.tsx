"use client"

// =============================
// Fix Suggestion Generator
// =============================

import type { CodeAlert } from "./checkConflicts"

export interface FixSuggestion {
  alert: CodeAlert
  prompt: string
  promptPL: string
  codeHint?: string
}

const FIX_TEMPLATES: Record<string, { prompt: string; promptPL: string; codeHint?: string }> = {
  "phase-override": {
    prompt: `Add a phase guard to prevent closing/breakthrough overlap:
1. Create a shared state: isPhaseTransitioning
2. Check this state before any phase change
3. Set it to true during transitions, false after completion`,
    promptPL: `Dodaj strażnika fazy aby zapobiec nakładaniu się closing/breakthrough:
1. Utwórz współdzielony stan: isPhaseTransitioning
2. Sprawdzaj ten stan przed każdą zmianą fazy
3. Ustaw na true podczas przejść, false po zakończeniu`,
    codeHint: `// lib/session-engine.ts
let isPhaseTransitioning = false;

export function setPhaseTransitioning(value: boolean) {
  isPhaseTransitioning = value;
  if (value) {
    // Auto-reset after 5s safety timeout
    setTimeout(() => { isPhaseTransitioning = false; }, 5000);
  }
}

export function getPhaseTransitioning() {
  return isPhaseTransitioning;
}

// Usage in therapy-screen.tsx:
if (getPhaseTransitioning()) return;
setPhaseTransitioning(true);
// ... phase change logic
setPhaseTransitioning(false);`,
  },
  "duplicate-popup": {
    prompt: `Refactor popup into singleton pattern:
1. Move popup state to a central controller
2. Use a single popup instance with dynamic content
3. Add queue for multiple popup requests`,
    promptPL: `Przenieś popup do wzorca singleton:
1. Przenieś stan popup do centralnego kontrolera
2. Użyj jednej instancji popup z dynamiczną zawartością
3. Dodaj kolejkę dla wielu żądań popup`,
    codeHint: `// Create a popup controller
const [activePopup, setActivePopup] = useState<PopupType | null>(null);
const [popupQueue, setPopupQueue] = useState<PopupType[]>([]);

function showPopup(type: PopupType) {
  if (activePopup) {
    setPopupQueue(prev => [...prev, type]);
  } else {
    setActivePopup(type);
  }
}

// Single popup instance in JSX:
{activePopup && <UnifiedPopup type={activePopup} onClose={handlePopupClose} />}`,
  },
  "voice-overlap": {
    prompt: `Add voice playback guards:
1. Check isSpeaking before new playback
2. Cancel previous audio before starting new
3. Use a voice queue for sequential playback`,
    promptPL: `Dodaj zabezpieczenia odtwarzania głosu:
1. Sprawdź isSpeaking przed nowym odtwarzaniem
2. Anuluj poprzednie audio przed rozpoczęciem nowego
3. Użyj kolejki głosowej dla sekwencyjnego odtwarzania`,
    codeHint: `// Before playing new audio:
if (isFennekSpeaking()) {
  stopFennekSpeech();
  await new Promise(r => setTimeout(r, 100)); // Brief pause
}
await speakWithFennek(text);`,
  },
  "missing-abort": {
    prompt: `Add AbortController for cancellable requests:
1. Create AbortController before fetch
2. Pass signal to fetch options
3. Abort on component unmount or new request`,
    promptPL: `Dodaj AbortController dla żądań z możliwością anulowania:
1. Utwórz AbortController przed fetch
2. Przekaż signal do opcji fetch
3. Anuluj przy odmontowaniu komponentu lub nowym żądaniu`,
    codeHint: `const abortControllerRef = useRef<AbortController | null>(null);

async function fetchData() {
  // Cancel previous request
  abortControllerRef.current?.abort();
  abortControllerRef.current = new AbortController();
  
  try {
    const res = await fetch(url, {
      signal: abortControllerRef.current.signal
    });
    // handle response
  } catch (err) {
    if (err.name === 'AbortError') return; // Ignore abort errors
    throw err;
  }
}

// Cleanup on unmount
useEffect(() => {
  return () => abortControllerRef.current?.abort();
}, []);`,
  },
  "hardcoded-strings": {
    prompt: `Move hardcoded strings to constants:
1. Create UI_STRINGS object with pl/en variants
2. Replace inline strings with references
3. Use activeLanguage to select variant`,
    promptPL: `Przenieś zakodowane teksty do stałych:
1. Utwórz obiekt UI_STRINGS z wariantami pl/en
2. Zamień inline stringi na referencje
3. Użyj activeLanguage do wyboru wariantu`,
    codeHint: `// lib/constants/ui-strings.ts
export const UI_STRINGS = {
  pl: {
    endSession: "Zakończ sesję",
    continue: "Kontynuuj",
    back: "Wróć",
  },
  en: {
    endSession: "End session",
    continue: "Continue",
    back: "Back",
  }
} as const;

// Usage:
import { UI_STRINGS } from '@/lib/constants/ui-strings';
<Button>{UI_STRINGS[activeLanguage].endSession}</Button>`,
  },
}

export function generateFixPrompt(alert: CodeAlert): FixSuggestion {
  // Find matching template based on alert characteristics
  let templateKey: string | null = null

  if (alert.message.includes("phase override") || alert.messagePL.includes("nadpisania fazy")) {
    templateKey = "phase-override"
  } else if (alert.message.includes("BreakthroughPopup") || alert.messagePL.includes("BreakthroughPopup")) {
    templateKey = "duplicate-popup"
  } else if (alert.message.includes("voice playback") || alert.messagePL.includes("odtwarzania głosu")) {
    templateKey = "voice-overlap"
  } else if (alert.message.includes("AbortController") || alert.messagePL.includes("Abort Controller")) {
    templateKey = "missing-abort"
  } else if (alert.message.includes("Hardcoded") || alert.messagePL.includes("Zakodowane")) {
    templateKey = "hardcoded-strings"
  }

  if (templateKey && FIX_TEMPLATES[templateKey]) {
    const template = FIX_TEMPLATES[templateKey]
    return {
      alert,
      prompt: template.prompt,
      promptPL: template.promptPL,
      codeHint: template.codeHint,
    }
  }

  // Generic fix suggestion
  return {
    alert,
    prompt: `You are a code assistant. The following alert was detected in file ${alert.file}:
"${alert.message}"
Recommendation: ${alert.recommendation || "Please resolve this issue."}

Write a TypeScript fix or refactor for this.`,
    promptPL: `Jesteś asystentem kodu. Wykryto następujący alert w pliku ${alert.file}:
"${alert.messagePL}"
Rekomendacja: ${alert.recommendationPL || "Proszę rozwiązać ten problem."}

Napisz poprawkę lub refaktor w TypeScript.`,
  }
}

export function getAllFixTemplates(): Record<string, { prompt: string; promptPL: string; codeHint?: string }> {
  return FIX_TEMPLATES
}
