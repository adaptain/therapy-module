"use client"

import type {
  UserState,
  EngineDecision,
  InterventionCategory,
  SessionStage,
  TherapeuticFramework,
  InterventionType,
  SessionState,
} from "@/lib/adaptain/types"
import type { OrchestratorState, OrchestratorOutput } from "@/lib/adaptain/orchestrator"

interface DebugPanelProps {
  userState: UserState | null
  decision: Partial<EngineDecision> | null
  sessionState?: SessionState | null
  orchestratorState?: OrchestratorState | null
  lastOrchestratorOutput?: OrchestratorOutput | null
}

const INTERVENTION_COLORS: Record<InterventionCategory, string> = {
  regulation: "bg-blue-500",
  validation: "bg-green-500",
  "defense-awareness": "bg-yellow-500",
  integration: "bg-orange-500",
  "micro-action": "bg-purple-500",
}

const STAGE_LABELS: Record<SessionStage, string> = {
  regulation: "Regulation",
  recognition: "Recognition",
  mirror: "Mirror",
  integration: "Integration",
  closure: "Closure",
}

const FRAMEWORK_LABELS: Record<TherapeuticFramework, string> = {
  cbt: "CBT",
  act: "ACT",
  somatic: "Somatic",
  polyvagal: "Polyvagal",
  eft: "EFT",
  attachment: "Attachment",
  mi: "Motivational Int.",
  parts: "Parts-Based",
  mct: "Metacognitive",
}

const INTERVENTION_TYPE_LABELS: Record<InterventionType, string> = {
  reflection: "Reflection",
  clarification: "Clarification",
  "somatic-guidance": "Somatic Guidance",
  "cognitive-reframe": "Cognitive Reframe",
  "values-inquiry": "Values Inquiry",
  "relational-mirroring": "Relational Mirror",
  "parts-dialogue": "Parts Dialogue",
  "micro-experiment": "Micro-Experiment",
}

export function DebugPanel({
  userState,
  decision,
  sessionState,
  orchestratorState,
  lastOrchestratorOutput,
}: DebugPanelProps) {
  return (
    <div className="fixed bottom-20 right-4 z-50 w-80 max-h-[70vh] overflow-y-auto rounded-lg border border-border bg-card p-4 shadow-xl">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">Adaptain Engine Debug</h3>
      </div>

      {orchestratorState && (
        <div className="space-y-2 mb-4 rounded bg-indigo-500/10 p-2">
          <div className="text-muted-foreground text-xs font-semibold">Session Orchestrator</div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded bg-muted p-1.5">
              <div className="text-muted-foreground">Stage</div>
              <div className="font-medium text-indigo-400 capitalize">{orchestratorState.currentStage}</div>
            </div>
            <div className="rounded bg-muted p-1.5">
              <div className="text-muted-foreground">Questions</div>
              <div className="font-medium text-foreground">
                {orchestratorState.questionsAsked} / {orchestratorState.maxQuestions}
              </div>
            </div>
            <div className="rounded bg-muted p-1.5">
              <div className="text-muted-foreground">Last Tag</div>
              <div className="font-medium text-foreground">{orchestratorState.lastQuestionTag || "—"}</div>
            </div>
            <div className="rounded bg-muted p-1.5">
              <div className="text-muted-foreground">Dysreg Count</div>
              <div
                className={`font-medium ${orchestratorState.dysregulatedCount > 0 ? "text-orange-400" : "text-green-400"}`}
              >
                {orchestratorState.dysregulatedCount}
              </div>
            </div>
          </div>

          {lastOrchestratorOutput && (
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">Next Stage:</span>
                <span className="rounded bg-indigo-500/20 px-1.5 py-0.5 font-medium text-indigo-300 capitalize">
                  {lastOrchestratorOutput.nextStage}
                </span>
                {lastOrchestratorOutput.shouldEnd && (
                  <span className="rounded bg-red-500/20 px-1.5 py-0.5 text-red-300">Ending</span>
                )}
              </div>
              {lastOrchestratorOutput.selectedQuestion && (
                <div className="rounded bg-muted p-1.5">
                  <div className="text-muted-foreground mb-0.5">Selected Question</div>
                  <div className="text-foreground text-xs leading-tight">
                    {lastOrchestratorOutput.selectedQuestion.text}
                  </div>
                  <div className="flex gap-1 mt-1">
                    {lastOrchestratorOutput.selectedQuestion.tags.map((tag) => (
                      <span key={tag} className="rounded bg-primary/20 px-1 py-0.5 text-primary text-[10px]">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {lastOrchestratorOutput.microInstruction && (
                <div className="rounded bg-orange-500/10 p-1.5">
                  <div className="text-muted-foreground mb-0.5">Micro-Instruction</div>
                  <div className="text-orange-300 text-xs italic">{lastOrchestratorOutput.microInstruction}</div>
                </div>
              )}
            </div>
          )}

          {orchestratorState.usedQuestionIds.length > 0 && (
            <div className="text-xs">
              <span className="text-muted-foreground">Used IDs: </span>
              <span className="text-foreground">{orchestratorState.usedQuestionIds.join(", ")}</span>
            </div>
          )}
        </div>
      )}

      {userState && (
        <div className="space-y-3 text-xs">
          <div className="rounded bg-primary/10 p-2">
            <div className="text-muted-foreground mb-1">Therapeutic Approach</div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-primary px-2 py-0.5 text-primary-foreground font-medium">
                {decision?.framework ? FRAMEWORK_LABELS[decision.framework] : "—"}
              </span>
              <span className="text-muted-foreground">→</span>
              <span className="rounded bg-muted px-2 py-0.5 font-medium text-foreground">
                {decision?.intervention_type ? INTERVENTION_TYPE_LABELS[decision.intervention_type] : "—"}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Category:</span>
              <span
                className={`rounded px-2 py-0.5 text-white ${INTERVENTION_COLORS[decision?.intervention || "validation"]}`}
              >
                {decision?.intervention || "—"}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-muted-foreground">Stage:</span>
              <span className="rounded bg-muted px-2 py-0.5 font-medium text-foreground">
                {decision?.session_stage ? STAGE_LABELS[decision.session_stage] : STAGE_LABELS[userState.session_stage]}
              </span>
              <span className="text-muted-foreground">
                Depth: {decision?.allowed_depth || userState.allowed_depth}/5
              </span>
            </div>
          </div>

          {userState.clinical_reasoning && (
            <div className="rounded bg-muted p-2">
              <div className="text-muted-foreground mb-1">Clinical Reasoning</div>
              <div className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Emotional:</span>
                  <span className="font-medium text-foreground">
                    {userState.clinical_reasoning.dominant_emotional_state}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">NS State:</span>
                  <span
                    className={`font-medium ${userState.clinical_reasoning.nervous_system_state === "dorsal" ? "text-red-500" : userState.clinical_reasoning.nervous_system_state === "sympathetic" ? "text-orange-500" : "text-green-500"}`}
                  >
                    {userState.clinical_reasoning.nervous_system_state}
                  </span>
                </div>
                {userState.clinical_reasoning.cognitive_pattern !== "none" && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Cognitive:</span>
                    <span className="font-medium text-yellow-600">
                      {userState.clinical_reasoning.cognitive_pattern}
                    </span>
                  </div>
                )}
                {userState.clinical_reasoning.relational_pattern !== "none" && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Relational:</span>
                    <span className="font-medium text-purple-600">
                      {userState.clinical_reasoning.relational_pattern}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Readiness:</span>
                  <span
                    className={`font-medium ${userState.clinical_reasoning.readiness_for_change === "high" ? "text-green-500" : userState.clinical_reasoning.readiness_for_change === "low" ? "text-red-500" : "text-yellow-500"}`}
                  >
                    {userState.clinical_reasoning.readiness_for_change}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* User State Grid */}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded bg-muted p-2">
              <div className="text-muted-foreground">Emotional</div>
              <div className="font-medium text-foreground">{userState.emotional_state}</div>
            </div>
            <div className="rounded bg-muted p-2">
              <div className="text-muted-foreground">Nervous System</div>
              <div className="font-medium text-foreground">{userState.nervous_system}</div>
            </div>
            <div className="rounded bg-muted p-2">
              <div className="text-muted-foreground">Readiness</div>
              <div className="font-medium text-foreground">{userState.readiness}%</div>
            </div>
            <div className="rounded bg-muted p-2">
              <div className="text-muted-foreground">Trust Level</div>
              <div className="font-medium text-foreground">{(userState.trust_level * 100).toFixed(0)}%</div>
            </div>
          </div>

          {/* Session Info */}
          <div className="rounded bg-muted p-2">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Allowed Depth:</span>
              <span className="font-medium text-foreground">{userState.allowed_depth.toFixed(1)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Messages:</span>
              <span className="font-medium text-foreground">{userState.message_count}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Calm Turns:</span>
              <span className="font-medium text-foreground">{userState.consecutive_calm_turns}</span>
            </div>
          </div>

          {userState.intervention_history && userState.intervention_history.length > 0 && (
            <div className="rounded bg-muted p-2">
              <div className="text-muted-foreground mb-1">Learning History (last 5)</div>
              <div className="space-y-1">
                {userState.intervention_history
                  .slice(-5)
                  .reverse()
                  .map((record, i) => (
                    <div key={i} className="flex items-center gap-1 text-xs">
                      <span className="text-muted-foreground">{FRAMEWORK_LABELS[record.framework]}</span>
                      <span className="text-muted-foreground">→</span>
                      <span
                        className={`${record.inferred_effectiveness === "positive" ? "text-green-500" : record.inferred_effectiveness === "negative" ? "text-red-500" : "text-muted-foreground"}`}
                      >
                        {record.inferred_effectiveness === "positive"
                          ? "✓"
                          : record.inferred_effectiveness === "negative"
                            ? "✗"
                            : "○"}
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Dominant Pattern */}
          {userState.dominant_pattern && (
            <div className="rounded bg-yellow-500/10 p-2">
              <div className="text-muted-foreground">Dominant Pattern</div>
              <div className="font-medium text-yellow-600">{userState.dominant_pattern}</div>
            </div>
          )}

          {/* Biometrics */}
          {(userState.biometric_signals.hr ||
            userState.biometric_signals.hrv ||
            userState.biometric_signals.breath_rate) && (
            <div className="rounded bg-muted p-2">
              <div className="text-muted-foreground">Biometrics</div>
              <div className="flex gap-3 font-medium text-foreground">
                <span>HR: {userState.biometric_signals.hr ?? "—"}</span>
                <span>HRV: {userState.biometric_signals.hrv ?? "—"}</span>
                <span>BR: {userState.biometric_signals.breath_rate ?? "—"}</span>
              </div>
            </div>
          )}

          {decision?.forbidden && decision.forbidden.length > 0 && (
            <div className="rounded bg-red-500/10 p-2">
              <div className="text-muted-foreground mb-1">Forbidden</div>
              {decision.forbidden.map((item, i) => (
                <div key={i} className="text-red-600 text-xs">
                  • {item}
                </div>
              ))}
            </div>
          )}

          {/* Warnings */}
          {decision?.warnings && decision.warnings.length > 0 && (
            <div className="rounded bg-orange-500/10 p-2">
              <div className="text-muted-foreground mb-1">Warnings</div>
              {decision.warnings.map((warning, i) => (
                <div key={i} className="text-orange-600 text-xs">
                  • {warning}
                </div>
              ))}
            </div>
          )}

          {/* Response Style */}
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Response:</span>
            <span className="rounded bg-muted px-2 py-0.5 font-medium text-foreground">
              {decision?.response_style || "—"}
            </span>
          </div>

          {/* Techniques */}
          {decision?.techniques && decision.techniques.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {decision.techniques.map((tech, i) => (
                <span key={i} className="rounded bg-primary/10 px-1.5 py-0.5 text-primary">
                  {tech}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {!userState && !orchestratorState && (
        <div className="text-center text-sm text-muted-foreground">No session data yet</div>
      )}
    </div>
  )
}
