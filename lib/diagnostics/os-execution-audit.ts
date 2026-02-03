/**
 * OS Execution Audit — Generates before/after state reports for OS mode changes
 */

import { OS_CORE_MODE, OS_ENFORCED, isFullExecution, OS_CORE_STATE, shouldKernelDecide } from "@/lib/adaptain/os-core"
import { KNOWLEDGE_VERSION } from "@/lib/knowledge/knowledge-ingestor"

// ============================================================================
// TYPES
// ============================================================================

export interface OsExecutionBeforeState {
  OS_CORE_MODE: string
  OS_ENFORCED: string
  KNOWLEDGE_ONLY_MODE: string
  HDRL_MODE: string
  DIAGNOSTICS_ON: string
  timestamp: string
}

export interface OsExecutionAfterState extends OsExecutionBeforeState {
  isFullExecution: boolean
  shouldKernelDecide: boolean
  osCoreState: typeof OS_CORE_STATE
}

export interface OsExecutionTraceSample {
  input: string
  expectedTrigger: string
  expectedOutput: string
  actualTrigger?: string
  actualOutput?: string
  passed?: boolean
}

export interface OsExecutionAuditReport {
  version: string
  generatedAt: string
  beforeState: OsExecutionBeforeState
  afterState: OsExecutionAfterState
  validationResult: "success" | "partial" | "failure"
  validationDetails: string[]
  traceSample: OsExecutionTraceSample | null
  nextStepHint: string
  recommendations: string[]
}

// ============================================================================
// AUDIT FUNCTIONS
// ============================================================================

export function captureBeforeState(): OsExecutionBeforeState {
  return {
    OS_CORE_MODE: process.env.OS_CORE_MODE ?? "(not set)",
    OS_ENFORCED: process.env.OS_ENFORCED ?? "(not set)",
    KNOWLEDGE_ONLY_MODE: process.env.KNOWLEDGE_ONLY_MODE ?? "(not set)",
    HDRL_MODE: process.env.HDRL_MODE ?? "(not set)",
    DIAGNOSTICS_ON: process.env.DIAGNOSTICS_ON ?? "(not set)",
    timestamp: new Date().toISOString(),
  }
}

export function captureAfterState(): OsExecutionAfterState {
  return {
    OS_CORE_MODE: OS_CORE_MODE,
    OS_ENFORCED: String(OS_ENFORCED),
    KNOWLEDGE_ONLY_MODE: process.env.KNOWLEDGE_ONLY_MODE ?? "(not set)",
    HDRL_MODE: process.env.HDRL_MODE ?? "(not set)",
    DIAGNOSTICS_ON: process.env.DIAGNOSTICS_ON ?? "(not set)",
    timestamp: new Date().toISOString(),
    isFullExecution,
    shouldKernelDecide: shouldKernelDecide(),
    osCoreState: OS_CORE_STATE,
  }
}

export function validateOsExecutionState(afterState: OsExecutionAfterState): {
  result: "success" | "partial" | "failure"
  details: string[]
} {
  const details: string[] = []
  let failures = 0
  let partials = 0

  // Check OS_CORE_MODE
  if (afterState.OS_CORE_MODE === "full") {
    details.push("[PASS] OS_CORE_MODE=full")
  } else if (afterState.OS_CORE_MODE === "hint") {
    details.push("[PARTIAL] OS_CORE_MODE=hint (not full)")
    partials++
  } else {
    details.push(`[FAIL] OS_CORE_MODE=${afterState.OS_CORE_MODE} (expected: full)`)
    failures++
  }

  // Check OS_ENFORCED
  if (afterState.OS_ENFORCED === "true") {
    details.push("[PASS] OS_ENFORCED=true")
  } else {
    details.push(`[FAIL] OS_ENFORCED=${afterState.OS_ENFORCED} (expected: true)`)
    failures++
  }

  // Check isFullExecution
  if (afterState.isFullExecution) {
    details.push("[PASS] isFullExecution=true")
  } else {
    details.push("[FAIL] isFullExecution=false (expected: true)")
    failures++
  }

  // Check shouldKernelDecide
  if (afterState.shouldKernelDecide) {
    details.push("[PASS] shouldKernelDecide()=true")
  } else {
    details.push("[FAIL] shouldKernelDecide()=false (expected: true)")
    failures++
  }

  // Check KNOWLEDGE_ONLY_MODE (should remain true)
  if (afterState.KNOWLEDGE_ONLY_MODE === "true" || afterState.KNOWLEDGE_ONLY_MODE === "(not set)") {
    details.push("[PASS] KNOWLEDGE_ONLY_MODE preserved")
  } else {
    details.push(`[WARN] KNOWLEDGE_ONLY_MODE=${afterState.KNOWLEDGE_ONLY_MODE}`)
    partials++
  }

  // Check DIAGNOSTICS_ON
  if (afterState.DIAGNOSTICS_ON === "true") {
    details.push("[PASS] DIAGNOSTICS_ON=true")
  } else {
    details.push(`[INFO] DIAGNOSTICS_ON=${afterState.DIAGNOSTICS_ON}`)
  }

  if (failures > 0) {
    return { result: "failure", details }
  } else if (partials > 0) {
    return { result: "partial", details }
  }
  return { result: "success", details }
}

export function generateOsExecutionAudit(
  beforeState: OsExecutionBeforeState,
  traceSample?: OsExecutionTraceSample,
): OsExecutionAuditReport {
  const afterState = captureAfterState()
  const validation = validateOsExecutionState(afterState)

  const recommendations: string[] = []

  if (afterState.OS_CORE_MODE !== "full") {
    recommendations.push("Set OS_CORE_MODE=full in environment variables")
  }
  if (afterState.OS_ENFORCED !== "true") {
    recommendations.push("Set OS_ENFORCED=true in environment variables")
  }
  if (!afterState.isFullExecution) {
    recommendations.push("Verify both OS_CORE_MODE=full AND OS_ENFORCED=true for full execution")
  }
  if (validation.result === "success") {
    recommendations.push("Phase 2: Implement DecisionContract for inter-layer agreements")
    recommendations.push("Phase 2: Add FlowGovernor for cross-domain routing")
  }

  return {
    version: KNOWLEDGE_VERSION,
    generatedAt: new Date().toISOString(),
    beforeState,
    afterState,
    validationResult: validation.result,
    validationDetails: validation.details,
    traceSample: traceSample || null,
    nextStepHint: validation.result === "success" ? "Phase 2 — DecisionContract" : "Fix validation failures first",
    recommendations,
  }
}

export function generateHumanReadableAudit(report: OsExecutionAuditReport): string {
  const lines: string[] = []

  lines.push("═══════════════════════════════════════════════════════════════")
  lines.push("          OS EXECUTION AUDIT REPORT")
  lines.push("═══════════════════════════════════════════════════════════════")
  lines.push("")
  lines.push(`Generated: ${report.generatedAt}`)
  lines.push(`Version: ${report.version}`)
  lines.push("")

  lines.push("─── BEFORE STATE ───")
  lines.push(`  OS_CORE_MODE:       ${report.beforeState.OS_CORE_MODE}`)
  lines.push(`  OS_ENFORCED:        ${report.beforeState.OS_ENFORCED}`)
  lines.push(`  KNOWLEDGE_ONLY_MODE:${report.beforeState.KNOWLEDGE_ONLY_MODE}`)
  lines.push(`  HDRL_MODE:          ${report.beforeState.HDRL_MODE}`)
  lines.push(`  DIAGNOSTICS_ON:     ${report.beforeState.DIAGNOSTICS_ON}`)
  lines.push("")

  lines.push("─── AFTER STATE ───")
  lines.push(`  OS_CORE_MODE:       ${report.afterState.OS_CORE_MODE}`)
  lines.push(`  OS_ENFORCED:        ${report.afterState.OS_ENFORCED}`)
  lines.push(`  isFullExecution:    ${report.afterState.isFullExecution}`)
  lines.push(`  shouldKernelDecide: ${report.afterState.shouldKernelDecide}`)
  lines.push(`  KNOWLEDGE_ONLY_MODE:${report.afterState.KNOWLEDGE_ONLY_MODE}`)
  lines.push(`  HDRL_MODE:          ${report.afterState.HDRL_MODE}`)
  lines.push(`  DIAGNOSTICS_ON:     ${report.afterState.DIAGNOSTICS_ON}`)
  lines.push("")

  lines.push("─── VALIDATION ───")
  lines.push(`  Result: ${report.validationResult.toUpperCase()}`)
  for (const detail of report.validationDetails) {
    lines.push(`    ${detail}`)
  }
  lines.push("")

  if (report.traceSample) {
    lines.push("─── TRACE SAMPLE ───")
    lines.push(`  Input:           "${report.traceSample.input}"`)
    lines.push(`  Expected Trigger: ${report.traceSample.expectedTrigger}`)
    lines.push(`  Expected Output:  "${report.traceSample.expectedOutput}"`)
    if (report.traceSample.actualTrigger !== undefined) {
      lines.push(`  Actual Trigger:   ${report.traceSample.actualTrigger}`)
      lines.push(`  Actual Output:    "${report.traceSample.actualOutput}"`)
      lines.push(`  Passed:           ${report.traceSample.passed ? "YES" : "NO"}`)
    }
    lines.push("")
  }

  lines.push("─── RECOMMENDATIONS ───")
  for (const rec of report.recommendations) {
    lines.push(`  • ${rec}`)
  }
  lines.push("")

  lines.push(`Next Step: ${report.nextStepHint}`)
  lines.push("")
  lines.push("═══════════════════════════════════════════════════════════════")

  return lines.join("\n")
}
