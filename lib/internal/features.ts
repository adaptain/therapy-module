/**
 * DEV_FEATURES
 *
 * Centralized list of development features for conflict checking.
 * Used by analyzeCustomIdea to detect duplicate/similar ideas.
 */

export interface DevFeature {
  id: string
  title: string
  description: string
  keywords: string[]
}

export const DEV_FEATURES: DevFeature[] = [
  {
    id: "session-phase-awareness",
    title: "Świadomość etapu sesji",
    description: "AI zna początek, środek i koniec rozmowy — mówi o tym użytkownikowi.",
    keywords: ["etap", "faza", "sesja", "początek", "koniec", "środek"],
  },
  {
    id: "session-goal",
    title: "Cel sesji",
    description: "Każda sesja ma swój typ: autorefleksja, decyzja, emocje itp.",
    keywords: ["cel", "decyzja", "refleksja", "emocje", "typ sesji"],
  },
  {
    id: "observer-insights-ui",
    title: "Observer Suggestion Inspector",
    description: "Pozwala kliknąć sugestię i zobaczyć, z jakiej reguły / promptu się wywodzi.",
    keywords: ["observer", "sugestia", "prompt", "reguła", "debug"],
  },
  {
    id: "adaptain-purpose",
    title: "Świadomość misji Adaptain",
    description: "System ma rozumieć misję Adaptain i oceniać, czy każda sekcja wspiera ten cel.",
    keywords: ["misja", "cel", "wartości", "adaptain"],
  },
  {
    id: "auto-voice-submit",
    title: "Auto Voice Submission",
    description: "Po wykryciu ciszy po wypowiedzi głosowej, wiadomość jest automatycznie wysyłana.",
    keywords: ["cisza", "głos", "mikrofon", "auto", "submit", "wysyłanie"],
  },
  {
    id: "emotion-detection",
    title: "Wykrywanie emocji",
    description: "Wykrywaj ton głosu lub użyte słowa, aby estymować emocje.",
    keywords: ["emocje", "głos", "ton", "dźwięk", "reakcja", "nastrój"],
  },
  {
    id: "multi-language",
    title: "Wielojęzyczność",
    description: "Dodaj warstwę językową (np. EN/PL switch) i pamięć języków użytkownika.",
    keywords: ["język", "angielski", "polski", "translation", "tłumacz"],
  },
  {
    id: "session-memory",
    title: "Pamięć sesji",
    description: "Rozszerz zapamiętywanie sesji o konkretne wnioski użytkownika i kontekst sytuacyjny.",
    keywords: ["pamięć", "zapamiętywanie", "wspomnienia", "historia", "kontynuacja"],
  },
  {
    id: "session-timer",
    title: "Timer sesji",
    description: "Wyświetlanie czasu trwania, godziny rozpoczęcia i zakończenia sesji.",
    keywords: ["czas trwania", "godzina", "czas rozpoczęcia", "czas zakończenia", "minuty", "timer"],
  },
  {
    id: "vr-integration",
    title: "Integracja VR",
    description: "Zintegruj modalność VR z obecnymi fazami rozmowy.",
    keywords: ["vr", "wizualizacja", "scena", "przestrzeń", "immersja"],
  },
  {
    id: "ritual-system",
    title: "System rytuałów",
    description: "Wprowadź mikronawyki i rytuały kończące sesję.",
    keywords: ["rytuał", "nawyk", "oddech", "zamknięcie", "intencja"],
  },
  {
    id: "therapist-handoff",
    title: "Przekazanie terapeucie",
    description: "Stwórz API do płynnego przekazania sesji AI terapeucie.",
    keywords: ["terapeuta", "przekazanie", "raport", "pdf", "specjalista"],
  },
]
