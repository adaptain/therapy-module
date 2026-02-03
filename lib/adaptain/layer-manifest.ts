/**
 * LAYER MANIFEST — Single Source of Truth for all OS layers
 * ADAPTAIN OS v635
 */

export type LayerStatus = "ACTIVE" | "PRESENT_NOT_WIRED" | "MISSING"

export type LayerType = "engine" | "policy" | "kernel" | "retriever" | "ingestor" | "bridge" | "selector" | "router"

export interface LayerManifestEntry {
  name: string
  path: string
  type: LayerType
  expectedCaller?: string
}

export const LAYER_MANIFEST: LayerManifestEntry[] = [
  // Core engines
  { name: "os-core", path: "@/lib/adaptain/os-core", type: "engine", expectedCaller: "route.ts" },
  { name: "pipeline-governor", path: "@/lib/adaptain/pipeline-governor", type: "engine", expectedCaller: "route.ts" },
  { name: "insight-engine", path: "@/lib/adaptain/insight", type: "engine", expectedCaller: "route.ts" },
  { name: "narrative-engine", path: "@/lib/adaptain/narrative-engine", type: "engine", expectedCaller: "pipeline-governor" },
  { name: "resolution-engine", path: "@/lib/adaptain/insight", type: "engine", expectedCaller: "route.ts" },
  { name: "therapeutic-summary", path: "@/lib/adaptain/therapeutic-knowledge-base", type: "engine", expectedCaller: "route.ts" },
  
  // Policies
  { name: "response-policy", path: "@/lib/adaptain/response-policy", type: "policy", expectedCaller: "route.ts" },
  { name: "draft-validator", path: "@/lib/adaptain/draft-validator", type: "policy", expectedCaller: "route.ts" },
  { name: "response-plan", path: "@/lib/adaptain/response-plan", type: "policy", expectedCaller: "pipeline-governor" },
  
  // Kernels
  { name: "os-kernel", path: "@/lib/os/os-kernel", type: "kernel", expectedCaller: "route.ts" },
  { name: "dev-command-kernel", path: "@/lib/adaptain/dev-command-kernel", type: "kernel", expectedCaller: "route.ts" },
  
  // Knowledge system
  { name: "knowledge-gate", path: "@/lib/knowledge/knowledge-gate", type: "retriever", expectedCaller: "route.ts" },
  { name: "knowledge-retriever", path: "@/lib/knowledge/knowledge-retriever", type: "retriever", expectedCaller: "knowledge-gate" },
  { name: "knowledge-ingestor", path: "@/lib/knowledge/knowledge-ingestor", type: "ingestor", expectedCaller: "knowledge-retriever" },
  { name: "knowledge-domain-bridge", path: "@/lib/adaptain/knowledge-domain-bridge", type: "bridge", expectedCaller: "knowledge-gate" },
  
  // New v630+ layers
  { name: "intent-router", path: "@/lib/adaptain/intent-router", type: "router", expectedCaller: "route.ts" },
  { name: "cross-domain-linker", path: "@/lib/adaptain/cross-domain-linker", type: "bridge", expectedCaller: "knowledge-gate" },
  { name: "move-selector", path: "@/lib/adaptain/move-selector", type: "selector", expectedCaller: "pipeline-governor" },
  { name: "reasoning-bridge", path: "@/lib/adaptain/reasoning-bridge", type: "bridge", expectedCaller: "pipeline-governor" },
  { name: "decision-contract", path: "@/lib/adaptain/decision-contract", type: "engine", expectedCaller: "route.ts" },
  
  // LLM
  { name: "llm-driver", path: "UNKNOWN", type: "engine", expectedCaller: "route.ts" },
]
