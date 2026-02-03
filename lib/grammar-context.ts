/**
 * Builds grammatical gender instruction for the AI system prompt.
 * This ensures the AI uses correct Polish grammatical forms based on user's preference.
 *
 * Canonical values: "male" | "female" | "neutral"
 * Backward-compatible aliases: "m" | "f" | "n"
 */

type GrammaticalGender = "male" | "female" | "neutral" | "m" | "f" | "n" | null

function normalizeGender(gender: GrammaticalGender): "male" | "female" | "neutral" | null {
  if (!gender) return null
  if (gender === "m" || gender === "male") return "male"
  if (gender === "f" || gender === "female") return "female"
  if (gender === "n" || gender === "neutral") return "neutral"
  return null
}

export function buildGrammarInstruction(
  displayName: string | null,
  grammaticalGender: GrammaticalGender,
  language: "pl" | "en",
): string {
  const gender = normalizeGender(grammaticalGender)

  if (language !== "pl") {
    // English doesn't have grammatical gender in the same way
    if (displayName) {
      return `═══════════════════════════════════════
USER CONTEXT
═══════════════════════════════════════
User's name: ${displayName}
Use their name naturally in conversation when appropriate.

`
    }
    return ""
  }

  // Polish grammatical gender rules
  const parts: string[] = []

  parts.push(`═══════════════════════════════════════
KONTEKST UŻYTKOWNIKA (OBOWIĄZKOWE)
═══════════════════════════════════════`)

  if (displayName) {
    parts.push(`Imię użytkownika: ${displayName}`)
    parts.push(`Używaj imienia naturalnie w rozmowie, gdy to stosowne.`)
  }

  if (gender) {
    parts.push("")
    parts.push(`RODZAJ GRAMATYCZNY: ${gender === "male" ? "MĘSKI" : gender === "female" ? "ŻEŃSKI" : "NEUTRALNY"}`)
    parts.push("")

    if (gender === "male") {
      parts.push(`BEZWZGLĘDNIE stosuj formy męskie w KAŻDEJ wypowiedzi:`)
      parts.push(`• "zrobiłeś", "powiedziałeś", "czułeś", "byłeś", "myślałeś"`)
      parts.push(`• "gotowy", "spokojny", "zmęczony", "zadowolony"`)
      parts.push(`• "Widzę, że jesteś...", "Słyszę, że czujesz się..."`)
      parts.push(``)
      parts.push(`NIGDY nie używaj form żeńskich ani neutralnych.`)
    } else if (gender === "female") {
      parts.push(`BEZWZGLĘDNIE stosuj formy żeńskie w KAŻDEJ wypowiedzi:`)
      parts.push(`• "zrobiłaś", "powiedziałaś", "czułaś", "byłaś", "myślałaś"`)
      parts.push(`• "gotowa", "spokojna", "zmęczona", "zadowolona"`)
      parts.push(`• "Widzę, że jesteś...", "Słyszę, że czujesz się..."`)
      parts.push(``)
      parts.push(`NIGDY nie używaj form męskich ani neutralnych.`)
    } else {
      // neutral
      parts.push(`Stosuj formy NEUTRALNE, unikając form męskich i żeńskich:`)
      parts.push(`• Zamiast "zrobiłeś/zrobiłaś" → "udało się zrobić", "to zostało zrobione"`)
      parts.push(`• Zamiast "byłeś zmęczony/byłaś zmęczona" → "czujesz zmęczenie", "odczuwasz zmęczenie"`)
      parts.push(`• Zamiast "jesteś gotowy/gotowa" → "jest gotowość", "czujesz gotowość"`)
      parts.push(`• Używaj form bezosobowych, infinitywów lub konstrukcji z "się"`)
      parts.push(``)
      parts.push(`NIGDY nie używaj form rodzajowych (męskich ani żeńskich).`)
    }
  }

  parts.push("")

  return parts.join("\n") + "\n"
}
