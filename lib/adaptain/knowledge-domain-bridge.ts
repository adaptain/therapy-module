/**
 * Knowledge Domain Bridge
 * Maps KnowledgePack domains (work, relationships, health, etc.)
 * to Knowledge Layer domains (neuroscience, psychology, somatic, etc.)
 *
 * Prevents empty selectedDomains by ensuring pack domains always resolve to
 * valid knowledge-layer domains.
 */

import type { KnowledgeDomain } from "@/lib/knowledge/types"

// Pack domain type (from knowledge-packs.ts)
export type PackDomain = "work" | "relationships" | "health" | "sport" | "money" | "self_regulation" | "general"

// Knowledge layer domain type (from lib/knowledge/types.ts)
export type KnowledgeLayerDomain = KnowledgeDomain

/**
 * Mapping from pack domains to knowledge-layer domains
 * Each pack domain maps to 2-3 relevant knowledge-layer domains
 */
export const PACK_TO_KNOWLEDGE_DOMAINS: Record<PackDomain, KnowledgeLayerDomain[]> = {
  work: ["behavioral", "decision", "self"],
  relationships: ["psychology", "self"],
  health: ["somatic", "neuroscience", "behavioral"],
  sport: ["somatic", "behavioral", "neuroscience"],
  money: ["decision", "self", "behavioral"],
  self_regulation: ["behavioral", "self", "neuroscience"],
  general: ["psychology", "self", "behavioral"],
}

// Default fallback domains when no pack match and no retrieval results
export const DEFAULT_FALLBACK_DOMAINS: KnowledgeLayerDomain[] = ["psychology", "self"]

export interface BridgeResult {
  bridgedDomains: KnowledgeLayerDomain[]
  bridgeReason: "pack_match" | "default_fallback" | "none"
  packMatchDomain: PackDomain | null
}

/**
 * Resolves pack domain to knowledge-layer domains
 * Returns bridged domains with reason for audit trace
 */
export function bridgePackToKnowledgeDomains(packDomain: PackDomain | string | null | undefined): BridgeResult {
  if (!packDomain) {
    return {
      bridgedDomains: DEFAULT_FALLBACK_DOMAINS,
      bridgeReason: "default_fallback",
      packMatchDomain: null,
    }
  }

  const normalizedDomain = packDomain.toLowerCase() as PackDomain
  const mapped = PACK_TO_KNOWLEDGE_DOMAINS[normalizedDomain]

  if (mapped && mapped.length > 0) {
    return {
      bridgedDomains: mapped,
      bridgeReason: "pack_match",
      packMatchDomain: normalizedDomain,
    }
  }

  // Unknown pack domain - use fallback
  return {
    bridgedDomains: DEFAULT_FALLBACK_DOMAINS,
    bridgeReason: "default_fallback",
    packMatchDomain: null,
  }
}

/**
 * Ensures domains array is never empty
 * If input is empty, bridges from pack domain or uses default fallback
 */
export function ensureNonEmptyDomains(
  currentDomains: KnowledgeLayerDomain[] | undefined,
  packDomain: PackDomain | string | null | undefined,
): BridgeResult {
  // If we already have valid domains, no bridging needed
  if (currentDomains && currentDomains.length > 0) {
    return {
      bridgedDomains: currentDomains,
      bridgeReason: "none",
      packMatchDomain: null,
    }
  }

  // Bridge from pack domain
  return bridgePackToKnowledgeDomains(packDomain)
}

/**
 * Uniquely merges domain arrays
 */
export function uniqueDomains(domains: KnowledgeLayerDomain[]): KnowledgeLayerDomain[] {
  return [...new Set(domains)]
}
