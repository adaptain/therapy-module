/**
 * Domain Map v1.0 — ADAPTAIN OS v630
 * Logical connections between knowledge domains
 * Used for CrossDomain Reasoning Bridge
 */

import type { KnowledgeDomain } from "./types"

export const DOMAIN_MAP: Record<KnowledgeDomain, KnowledgeDomain[]> = {
  psychology: ["self", "decision", "behavioral"],
  neuroscience: ["somatic"],
  self: ["behavioral", "decision"],
  behavioral: ["decision", "self"],
  decision: ["behavioral", "psychology"],
  somatic: ["neuroscience"],
}

export function getRelatedDomains(domain: KnowledgeDomain): KnowledgeDomain[] {
  return DOMAIN_MAP[domain] || []
}

export function areDomainsConnected(domain1: KnowledgeDomain, domain2: KnowledgeDomain): boolean {
  const related1 = DOMAIN_MAP[domain1] || []
  const related2 = DOMAIN_MAP[domain2] || []
  return related1.includes(domain2) || related2.includes(domain1)
}

export function getConnectedDomainChain(startDomain: KnowledgeDomain, maxDepth = 2): KnowledgeDomain[] {
  const visited = new Set<KnowledgeDomain>([startDomain])
  const queue: Array<{ domain: KnowledgeDomain; depth: number }> = [{ domain: startDomain, depth: 0 }]
  const result: KnowledgeDomain[] = [startDomain]

  while (queue.length > 0) {
    const { domain, depth } = queue.shift()!
    if (depth >= maxDepth) continue

    const related = DOMAIN_MAP[domain] || []
    for (const relatedDomain of related) {
      if (!visited.has(relatedDomain)) {
        visited.add(relatedDomain)
        result.push(relatedDomain)
        queue.push({ domain: relatedDomain, depth: depth + 1 })
      }
    }
  }

  return result
}
