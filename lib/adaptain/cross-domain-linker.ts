/**
 * Cross Domain Linker v1.0
 * Expands OS-selected domains using domain-map neighbors and keyword heuristics
 */

import domainMapJson from "@/lib/knowledge/domain-map.json"

type DomainMap = Record<string, string[]>
const domainMap: DomainMap = domainMapJson as DomainMap

// Keyword heuristics for domain detection
const KEYWORD_DOMAIN_MAP: { keywords: string[]; domain: string }[] = [
  {
    keywords: ["wstyd", "beznadziejny", "jestem zły", "jestem zła", "jestem głupi", "jestem głupia", "porażka"],
    domain: "self",
  },
  {
    keywords: ["granica", "kłótnia", "konfrontacja", "konflikt", "relacja", "partner", "mama", "tata", "rodzice"],
    domain: "psychology",
  },
  {
    keywords: ["ciało", "napięcie", "oddech", "somatycznie", "spinam", "ściska", "ból", "fizycznie"],
    domain: "somatic",
  },
  { keywords: ["nawyk", "odpuszczam", "znowu", "powtarzam", "cykl", "schemat", "automatycznie"], domain: "behavioral" },
  { keywords: ["decyzja", "zmienić", "wybrać", "wybór", "co zrobić", "jak postąpić", "opcje"], domain: "decision" },
  { keywords: ["stres", "lęk", "panika", "niepokój", "strach", "zagrożenie", "alarm"], domain: "neuroscience" },
]

export interface LinkerResult {
  original: string[]
  added: string[]
  final: string[]
  heuristicsUsed: string[]
}

/**
 * Expands selected domains using domain-map neighbors and keyword heuristics
 * @param selectedDomains - Domains selected by OS Core
 * @param userInput - User message for keyword analysis
 * @param maxAdded - Maximum domains to add (default: 2)
 */
export function expandDomains(selectedDomains: string[], userInput: string, maxAdded = 2): LinkerResult {
  const originalSet = new Set(selectedDomains)
  const addedSet = new Set<string>()
  const heuristicsUsed: string[] = []
  const inputLower = userInput.toLowerCase()

  // 1) Add neighbors from domain-map (max 1 per original domain)
  for (const domain of selectedDomains) {
    const neighbors = domainMap[domain] || []
    for (const neighbor of neighbors) {
      if (!originalSet.has(neighbor) && !addedSet.has(neighbor)) {
        addedSet.add(neighbor)
        heuristicsUsed.push(`neighbor:${domain}->${neighbor}`)
        break // only 1 neighbor per original domain
      }
    }
  }

  // 2) Add domains based on keyword heuristics
  for (const { keywords, domain } of KEYWORD_DOMAIN_MAP) {
    if (originalSet.has(domain) || addedSet.has(domain)) continue

    for (const kw of keywords) {
      if (inputLower.includes(kw)) {
        addedSet.add(domain)
        heuristicsUsed.push(`keyword:${kw}->${domain}`)
        break
      }
    }
  }

  // 3) Limit added domains
  const addedArray = Array.from(addedSet).slice(0, maxAdded)

  // 4) Build final list: original + added
  const final = [...selectedDomains, ...addedArray]

  console.log(
    `[CROSS_DOMAIN_LINKER] original=[${selectedDomains.join(",")}] added=[${addedArray.join(",")}] final=[${final.join(",")}]`,
  )

  return {
    original: selectedDomains,
    added: addedArray,
    final,
    heuristicsUsed,
  }
}
