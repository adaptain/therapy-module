// Hard runtime flag for Knowledge-Only mode
// In production, this is enabled to ensure GPT only responds with grounded knowledge
export const KNOWLEDGE_ONLY_MODE = process.env.KNOWLEDGE_ONLY_MODE !== "false"

// Fallback responses when knowledge gate blocks
export const KNOWLEDGE_GATE_FALLBACK_RESPONSES = {
  NO_CHUNKS:
    "Zatrzymajmy się na moment: zanim odpowiem, potrzebuję doprecyzowania kontekstu. Co dokładnie wydarzyło się tuż przed tym uczuciem?",
  POLICY_REJECTED:
    "Nie mogę odpowiedzieć bez oparcia w dostępnej bazie wiedzy. Doprecyzuj: co jest tutaj najważniejsze — lęk, napięcie w ciele, czy relacja z kimś konkretnym?",
  VALIDATION_FAILED:
    "Potrzebuję więcej kontekstu, żeby móc Ci pomóc w oparciu o dostępną wiedzę. Czy możesz powiedzieć więcej o tym, co czujesz w tej chwili?",
}

// Minimum chunks required for response
export const MIN_CHUNKS_REQUIRED = 1

// Maximum chunks to include in prompt
export const MAX_CHUNKS_IN_PROMPT = 5
