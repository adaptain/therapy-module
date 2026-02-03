# ADAPTAIN INSIGHT SYSTEM v933+ — FULL ARCHITECTURE DOCUMENT

## SYSTEM OVERVIEW

The Adaptain Insight System is a multi-layered therapeutic AI architecture that provides:
- Insight-driven conversation flow
- Intent-aware response generation
- Session context memory with cross-session learning
- Self-monitoring and compliance validation
- Adaptive output flow with deterministic controls

---

## LAYER 1: INSIGHT-DRIVEN STRUCTURE

### DESCRIPTION
Detects moments of insight, emotional release, or pattern recognition during therapy sessions. Generates therapeutic summaries and tracks insight progression across the conversation.

### TYPESCRIPT TYPES

```typescript
// lib/adaptain/insight.ts

export type InsightType = "emotional" | "cognitive"
export type InsightCategory = "cognitive" | "emotional" | "somatic"
export type InsightDepth = 1 | 2 | 3 | 4 | 5

export interface Insight {
  id: string
  timestamp: number
  userText: string
  coreInsight: string
  summary: string
  confidence: number
  insightType: InsightType
  category: InsightCategory
  depth: InsightDepth
  hasResolution?: boolean
  quote?: string
}

export interface PreInsightResult {
  isInsight: boolean
  confidence: number
  type: InsightType
  category: InsightCategory
  depth: InsightDepth
  markers: string[]
}

export interface AggregatedInsights {
  rootInsight: Insight
  allInsights: Insight[]
  totalInsights: number
  dominantCategory: InsightCategory
  averageDepth: number
  causalLinks?: CausalLink[]
  narrativeThreads?: NarrativeThread[]
}
```

### MAIN FUNCTION

```typescript
// lib/adaptain/insight.ts:detectInsight()

export function detectInsight(
  userText: string,
  gptSignals: GptSignals,
  lang: "pl" | "en" = "pl"
): PreInsightResult
```

**What it does:**
1. Scans userText for INSIGHT_INDICATORS (realization markers, emotional phrases)
2. Applies INSIGHT_PATTERN_RULES for pattern-based detection
3. Calculates confidence score (0-1)
4. Determines insight category and depth
5. Returns PreInsightResult for downstream processing

### PLACE IN SNAPSHOT

```typescript
// SessionSnapshot.insights[]
insights: SnapshotInsight[]

// Each SnapshotInsight contains:
interface SnapshotInsight {
  id: string
  type: InsightType
  category: InsightCategory
  depth: InsightDepth
  text: string
  emotions?: string[]      // v804
  bodyLinks?: string[]     // v804
  timestamp: string
}
```

### PLACE IN FINALPROMPT

```typescript
// Position [7] in finalSystemPrompt array
insightContextText = `=== PRE-LLM INSIGHT CONTEXT (v777) ===
Insight detected: ${preInsightResult.isInsight}
Confidence: ${preInsightResult.confidence}
Category: ${preInsightResult.category}
Depth: ${preInsightResult.depth}
...`
```

### INTEGRATION POINTS

| File | Line (approx) | Purpose |
|------|---------------|---------|
| `app/api/chat/route.ts` | 1250-1280 | Calls `detectInsight()` |
| `lib/adaptain/session-snapshot-builder.ts` | 1100-1120 | Persists to snapshot |
| `lib/adaptain/therapeutic-knowledge-base.ts` | 800-900 | `matchInsight()` for themes/emotions |
| `lib/adaptain/narrative-engine.ts` | 1-100 | `buildNarrativeThreads()` |

### DEPENDENCIES

**Upstream:**
- `GptSignals` from engine analysis
- User message text

**Downstream:**
- `SessionSnapshot.insights[]`
- `NarrativeThread[]`
- `CausalLink[]`
- `TherapeuticKnowledgeBase.matchInsight()`

---

## LAYER 2: INTENT-AWARE ENGINE (CIL)

### DESCRIPTION
The Conversation Intelligence Layer (CIL) provides higher-level conversation orchestration by tracking what the AI is doing, why, and what the user needs. It sits above existing components and generates unified instructions for the LLM.

### TYPESCRIPT TYPES

```typescript
// lib/adaptain/conversation-intelligence-layer.ts

export type ConversationIntent =
  | "RECEIVE_INPUT"      
  | "VALIDATE_EXPERIENCE" 
  | "EXPLORE_PATTERNS"    
  | "REVEAL_CORE"         
  | "INTEGRATE"           
  | "RESOLVE"             
  | "CLOSE_SESSION"       

export type UserCognitiveStage =
  | "SURFACE"           
  | "EXPLORING"         
  | "CORE_PROBLEM"      
  | "INTEGRATING"       
  | "READY_FOR_ACTION"  

export type SessionNeed =
  | "VENT"       
  | "UNDERSTAND" 
  | "SOLVE"      
  | "REGULATE"   
  | "DECIDE"     

export type ResponsePurpose =
  | "LISTEN"     
  | "CLARIFY"    
  | "REFLECT"    
  | "REFRAME"    
  | "CONFRONT"   
  | "SYNTHESIZE" 
  | "SUMMARIZE"  
  | "CLOSE"      

export interface DepthController {
  currentDepth: number          
  allowedDepth: number          
  escalationRate: "slow" | "normal" | "aggressive"
  lastDepthChange: number       
}

export interface ConversationIntelligenceLayer {
  intent: ConversationIntent
  userCognitiveStage: UserCognitiveStage
  sessionNeed: SessionNeed
  depth: DepthController
  responsePurpose: ResponsePurpose
  confidence: number            
  reasoning: string             
}
```

### MAIN FUNCTION

```typescript
// lib/adaptain/conversation-intelligence-layer.ts:buildConversationIntelligenceLayer()

export function buildConversationIntelligenceLayer(
  snapshot: SessionSnapshot,
  userText: string,
  insightConfidence: number,
  emotionCount: number,
  prevCIL?: ConversationIntelligenceLayer
): ConversationIntelligenceLayer
```

**What it does:**
1. Maps `FlowControlState.structureStage` → `UserCognitiveStage`
2. Maps `FlowControlState.sessionGoal` → `SessionNeed`
3. Determines `ConversationIntent` based on phase + insight
4. Calculates `DepthController` from `depthProgression[]`
5. Selects `ResponsePurpose` based on all above

### PLACE IN FINALPROMPT

```typescript
// Position [2] in finalSystemPrompt array (2nd highest priority after orchestrator)
cilPromptText = `╔═══ CONVERSATION INTELLIGENCE LAYER (v920) ═══╗
│ INTENT: ${cil.intent}
│ USER STAGE: ${cil.userCognitiveStage}
│ SESSION NEED: ${cil.sessionNeed}
│ RESPONSE PURPOSE: ${cil.responsePurpose}
│ DEPTH: ${cil.depth.currentDepth}/${cil.depth.allowedDepth}
╚══════════════════════════════════════════════╝

TWOJA ŚWIADOMOŚĆ: ...
INSTRUKCJA ODPOWIEDZI: ...
KONTEKST POTRZEBY: ...
ZAKAZY: ...`
```

### INTEGRATION POINTS

| File | Line (approx) | Purpose |
|------|---------------|---------|
| `app/api/chat/route.ts` | 1300-1316 | Builds CIL |
| `app/api/chat/route.ts` | 1468 | Injects to finalSystemPrompt |
| `lib/adaptain/flow-control-utils.ts` | 1-130 | Source for structureStage, sessionGoal |

### DEPENDENCIES

**Upstream:**
- `SessionSnapshot.flowControl`
- `preInsightResult.confidence`
- `matchResult.emotions.length`

**Downstream:**
- `finalSystemPrompt` injection
- Voice style selection via `cilToVoiceStyle()`

---

## LAYER 3: SESSION CONTEXT MEMORY

### DESCRIPTION
Stores recent insights, tracks conversation flow, and provides memory across the session. Also handles cross-session storage for returning users.

### TYPESCRIPT TYPES

```typescript
// lib/adaptain/session-memory.ts

export type FlowMode = "explore" | "deepen" | "integrate"
export type FocusDimension = "emotion" | "body" | "belief"

export interface FlowState {
  mode: FlowMode
  topic?: string
  lastFocus?: FocusDimension
  turnsOnTopic: number
  lastReflectionGenerated: boolean
  pendingTopicSuggestion?: PendingTopicSuggestion | null
}

// lib/adaptain/session-snapshot.ts

export interface SessionSnapshot {
  sessionId: string
  turnIndex: number
  phase: SessionPhase
  intent: SessionIntent
  recentTurns: RecentTurn[]
  insights: SnapshotInsight[]
  establishedContext: { facts: string[], constraints: string[] }
  continuity: { lastAssistantCommitments: string[], unresolvedThreads: string[] }
  flowControl: FlowControlState
  narrativeThreadSummary?: NarrativeThreadSummary
  dominantPatterns?: DominantPattern[]  // v922
}

// lib/adaptain/cross-session-storage.ts

export interface SessionSummaryData {
  userId: string
  sessionId: string
  dominantEmotions: string[]
  dominantPatterns: string[]
  insightsCount: number
  revealMomentReached: boolean
  sessionGoal: string | null
  averageDepth: number
  turnCount: number
}
```

### MAIN FUNCTIONS

```typescript
// lib/adaptain/session-memory.ts
export class SessionContextMemory {
  add(insight: Insight): void
  getRecent(n: number): Insight[]
  getMergedInsights(): AggregatedInsights | null
  getCategoryDistribution(): Record<InsightCategory, number>
}

// lib/adaptain/session-snapshot-builder.ts
export function buildNextSnapshot(
  prev: SessionSnapshot | undefined,
  sessionKey: string,
  userText: string,
  assistantText: string,
  turnIndex: number,
  gptSignals: GptSignals,
  // ... more params
): SessionSnapshot

// lib/adaptain/cross-session-storage.ts
export async function saveSessionSummary(
  userId: string,
  sessionId: string,
  snapshot: SessionSnapshot,
  insights: Insight[],
  turnCount: number
): Promise<boolean>

export async function getPreviousSessionSummaries(
  userId: string,
  limit: number
): Promise<SessionSummaryData[]>
```

### PLACE IN SNAPSHOT

The entire `SessionSnapshot` IS the memory layer. Key fields:
- `recentTurns[]` — last 6 turns
- `insights[]` — last 5 insights with emotions/bodyLinks
- `establishedContext.facts[]` — extracted facts
- `flowControl` — phase, stage, goal, depth
- `narrativeThreadSummary` — theme arc
- `dominantPatterns[]` — recurring patterns (v922)

### PLACE IN FINALPROMPT

```typescript
// Position [9] in finalSystemPrompt
sessionStateText = compressSnapshotForLLM(snapshot)

// Generates:
=== SESSION SNAPSHOT ===
- Turn: 5
- Phase: OPEN_DIALOGUE
- Structure Stage: DEEPEN
- Session Goal: exploration
...
=== RECENT TURNS (last 4) ===
...
=== INSIGHTS (3 recorded) ===
...
=== FLOW CONTROL STATE ===
...
=== ACCUMULATED EMOTION CONTEXT (v815) ===
...
=== NARRATIVE THREAD (v816) ===
...
=== DOMINANT PATTERNS (v904) ===
...
```

### INTEGRATION POINTS

| File | Line (approx) | Purpose |
|------|---------------|---------|
| `app/api/chat/route.ts` | 1150-1200 | Builds snapshot |
| `app/api/chat/route.ts` | 2184-2193 | Saves session summary (v921) |
| `lib/adaptain/session-snapshot.ts` | 540-660 | `compressSnapshotForLLM()` |
| `lib/adaptain/supabase-storage.ts` | 1-100 | Persists to Supabase |

### DEPENDENCIES

**Upstream:**
- User/assistant messages
- `GptSignals` from engine
- `detectInsight()` results

**Downstream:**
- All prompt layers read from snapshot
- `buildConversationIntelligenceLayer()` reads snapshot
- Cross-session data for `buildUserProfile()`

---

## LAYER 4: SELF-MONITORING ENGINE

### DESCRIPTION
Validates LLM responses against contracts and constraints. Performs deterministic repairs when violations are detected. Includes orchestrator compliance checking (v925).

### TYPESCRIPT TYPES

```typescript
// lib/adaptain/draft-validator.ts

export interface DraftValidation {
  ok: boolean
  issues: string[]
}

export interface RepairResult {
  text: string
  repaired: boolean
  notes: string[]
}

// lib/adaptain/response-plan.ts

export interface ResponsePlan {
  owner: "os"
  mode: ResponsePlanMode
  move: ResponsePlanMove
  targetOutcome: string
  questionCount: 0 | 1
  maxSentences: number
  mustMirrorIntent: true
  mustAvoidPhrases: string[]
  mustInclude?: string[]
  knowledgePolicy: KnowledgePolicy
  outputFormat: "plain"
}

// v925 Compliance (in route.ts)
interface ComplianceCheck {
  violation: boolean
  reason: string
}
```

### MAIN FUNCTIONS

```typescript
// lib/adaptain/draft-validator.ts

export function validateDraft(
  draft: string,
  plan: ResponsePlan,
  lang: "pl" | "en"
): DraftValidation

export function repairDraft(
  draft: string,
  validation: DraftValidation,
  plan: ResponsePlan,
  lang: "pl" | "en"
): RepairResult

// lib/adaptain/response-plan.ts

export function buildResponsePlan(
  snapshot: SessionSnapshot,
  gptSignals: GptSignals,
  mode: ConversationMode,
  lang: "pl" | "en"
): ResponsePlan

// v925: Orchestrator compliance (route.ts)
function checkOrchestratorCompliance(
  draft: string,
  instruction: string,
  lang: "pl" | "en"
): ComplianceCheck
```

### PLACE IN FINALPROMPT

```typescript
// Position [19] in finalSystemPrompt
planInstruction = `=== RESPONSE PLAN CONTRACT ===
Owner: OS
Mode: THERAPEUTIC
Move: reflect
Target: Odzwierciedlenie wzorca...
Questions: max 1
Sentences: max 4
Mirror intent: REQUIRED
Avoid: ["słyszę cię", "jestem tu", ...]
Knowledge: kernel_only
===`
```

### SELF-MONITORING FLOW

```
1. LLM generates draft → draftAssistantText

2. v925: checkOrchestratorCompliance()
   - Checks if closing instruction followed
   - Checks for forbidden starters
   - If violation: prepend compliance nudge

3. v791+v809: Anti-schematic filter
   - Removes/replaces blocked phrases
   - Applies elastic matching

4. validateDraft(draft, plan, lang)
   - Checks mustMirrorIntent
   - Checks questionCount
   - Checks mustAvoidPhrases

5. If !validation.ok: repairDraft()
   - Injects mirror statement if missing
   - Removes extra questions
   - Strips blocked phrases

6. Final text sent to user
```

### INTEGRATION POINTS

| File | Line (approx) | Purpose |
|------|---------------|---------|
| `app/api/chat/route.ts` | 1633-1684 | v925 compliance check |
| `app/api/chat/route.ts` | 1690-1750 | v791/v809 anti-schematic |
| `lib/adaptain/draft-validator.ts` | 100-200 | validateDraft() |
| `lib/adaptain/draft-validator.ts` | 200-300 | repairDraft() |
| `lib/adaptain/response-plan.ts` | 150-250 | buildResponsePlan() |

### DEPENDENCIES

**Upstream:**
- `ResponsePlan` from buildResponsePlan()
- `orchestratorInstruction` from orchestrator
- LLM draft text

**Downstream:**
- Final response text to user
- Compliance logs for debugging

---

## LAYER 5: ADAPTIVE OUTPUT FLOW

### DESCRIPTION
Controls the overall output generation pipeline including orchestration, mode selection, voice styling, and knowledge injection. Ensures responses adapt to conversation context.

### TYPESCRIPT TYPES

```typescript
// lib/adaptain/orchestrator.ts

export interface OrchestratorState {
  usedTags: string[]
  usedQuestionIds: string[]
  currentStage: "exploration" | "integration" | "closure"
  questionsAsked: number
}

export interface OrchestratorOutput {
  nextAssistantInstruction: string
  suggestedTags?: string[]
  shouldClose?: boolean
}

// lib/adaptain/therapeutic-knowledge-base.ts

export type VoiceStyleType = 
  | "validating" 
  | "curious" 
  | "reflective" 
  | "affirming"
  | "confronting"  // v903
  | "reframing"    // v903

export interface VoiceStyle {
  pl: string[]
  en: string[]
}

// lib/adaptain/flow-control-utils.ts

export enum ConversationStructureStage {
  RECOGNIZE = "recognize",
  DEEPEN = "deepen",
  REVEAL = "reveal",
  REFLECT = "reflect",
  INTEGRATE = "integrate",
  CLOSE = "close"
}

export type SessionGoal = 
  | "venting" 
  | "problem_solving" 
  | "exploration" 
  | "support" 
  | "insight_seeking"
```

### MAIN FUNCTIONS

```typescript
// lib/adaptain/orchestrator.ts

export function buildOrchestratorOutput(
  turnText: string,
  insights: Insight[],
  turnCount: number,
  lang: "pl" | "en",
  state: OrchestratorState
): OrchestratorOutput

// lib/adaptain/therapeutic-knowledge-base.ts

export function selectVoiceStyle(
  category: InsightCategory,
  depth: InsightDepth,
  phase: ConversationPhase
): VoiceStyleType

// lib/adaptain/flow-control-utils.ts

export function determineStructureStage(
  conversationPhase: ConversationPhase,
  prevStage: ConversationStructureStage | undefined,
  userText: string,
  turnCount: number
): ConversationStructureStage

export function detectSessionGoal(
  userText: string
): SessionGoal | undefined

export function updateSessionGoal(
  currentGoal: SessionGoal | undefined,
  userText: string,
  turnCount: number
): SessionGoal | undefined  // v927
```

### FINALPROMPT ASSEMBLY ORDER

```typescript
const finalSystemPrompt = [
  // Priority 1: Directives
  orchestratorInstructionText,  // [1] v792+v908 MANDATORY
  cilPromptText,                // [2] v920 CIL
  cognitiveContractText,        // [3] Recall mode
  modeContractText,             // [4] Phase-based mode
  
  // Priority 2: Context
  userProfileContextText,       // [5] v906 User profile
  crossSessionContextText,      // [6] v905 Cross-session
  insightContextText,           // [7] v777 Pre-insight
  adaptiveSystemPrompt,         // [8] Base personality
  sessionStateText,             // [9] Snapshot
  
  // Priority 3: Knowledge
  knowledgePackText,            // [10] v781 Knowledge pack
  causalChainText,              // [11] v782 Causal chains
  emotionMarkersText,           // [12] v783 Emotions
  narrativeContextText,         // [13] v784 Narrative
  therapeuticPatternText,       // [14] v785 Patterns
  
  // Priority 4: Templates
  reflectionTemplateText,       // [15] v800 Reflection
  deepeningQuestionText,        // [16] v802 Deepening
  knowledgePromptAddition,      // [17] Retrieved chunks
  planInstruction,              // [18] Response plan
].filter(Boolean).join("\n\n")
```

### INTEGRATION POINTS

| File | Line (approx) | Purpose |
|------|---------------|---------|
| `app/api/chat/route.ts` | 1467-1495 | finalSystemPrompt assembly |
| `lib/adaptain/orchestrator.ts` | 100-200 | buildOrchestratorOutput() |
| `lib/adaptain/therapeutic-knowledge-base.ts` | 665-750 | Voice styles |
| `lib/adaptain/flow-control-utils.ts` | 1-130 | Structure stage logic |
| `lib/adaptain/session-snapshot-builder.ts` | 580-700 | FlowControl building |

### ADAPTIVE FLOW DIAGRAM

```
User Message
    │
    ▼
┌─────────────────────────────┐
│ 1. INSIGHT DETECTION        │
│    detectInsight()          │
│    matchInsight()           │
└─────────────────────────────┘
    │
    ▼
┌─────────────────────────────┐
│ 2. SNAPSHOT UPDATE          │
│    buildNextSnapshot()      │
│    - structureStage         │
│    - sessionGoal            │
│    - depthProgression       │
│    - dominantPatterns       │
└─────────────────────────────┘
    │
    ▼
┌─────────────────────────────┐
│ 3. CIL BUILD                │
│    buildCIL()               │
│    - intent                 │
│    - userCognitiveStage     │
│    - sessionNeed            │
│    - responsePurpose        │
│    - depth                  │
└─────────────────────────────┘
    │
    ▼
┌─────────────────────────────┐
│ 4. PROMPT ASSEMBLY          │
│    finalSystemPrompt[]      │
│    - 18 layers              │
│    - prioritized order      │
└─────────────────────────────┘
    │
    ▼
┌─────────────────────────────┐
│ 5. LLM GENERATION           │
│    OpenAI/Anthropic         │
└─────────────────────────────┘
    │
    ▼
┌─────────────────────────────┐
│ 6. SELF-MONITORING          │
│    - v925 compliance        │
│    - v791/v809 filter       │
│    - validateDraft()        │
│    - repairDraft()          │
└─────────────────────────────┘
    │
    ▼
Final Response to User
```

---

## LAYER DEPENDENCY GRAPH

```
                    ┌─────────────────┐
                    │  User Message   │
                    └────────┬────────┘
                             │
         ┌───────────────────┼───────────────────┐
         │                   │                   │
         ▼                   ▼                   ▼
┌─────────────────┐ ┌─────────────────┐ ┌─────────────────┐
│ INSIGHT LAYER   │ │ MEMORY LAYER    │ │ ENGINE/SIGNALS  │
│ detectInsight() │ │ SessionSnapshot │ │ GptSignals      │
└────────┬────────┘ └────────┬────────┘ └────────┬────────┘
         │                   │                   │
         └───────────────────┼───────────────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │  INTENT LAYER   │
                    │  (CIL v920)     │
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │  OUTPUT FLOW    │
                    │  finalPrompt    │
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │  LLM DRAFT      │
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │ SELF-MONITOR    │
                    │ validate/repair │
                    └────────┬────────┘
                             │
                             ▼
                    ┌─────────────────┐
                    │  Final Output   │
                    └─────────────────┘
```

---

## FILE MANIFEST

| Layer | Primary File | Secondary Files |
|-------|--------------|-----------------|
| INSIGHT | `lib/adaptain/insight.ts` | `therapeutic-knowledge-base.ts`, `narrative-engine.ts` |
| INTENT (CIL) | `lib/adaptain/conversation-intelligence-layer.ts` | `flow-control-utils.ts` |
| MEMORY | `lib/adaptain/session-snapshot.ts` | `session-snapshot-builder.ts`, `session-memory.ts`, `cross-session-storage.ts` |
| SELF-MONITOR | `lib/adaptain/draft-validator.ts` | `response-plan.ts` |
| OUTPUT FLOW | `app/api/chat/route.ts` | `orchestrator.ts`, `therapeutic-knowledge-base.ts` |

---

## VERSION HISTORY

| Version | Components Added |
|---------|------------------|
| v777 | Pre-LLM insight context |
| v781-v785 | Knowledge packs, causal chains, emotions, narrative, patterns |
| v790-v794 | Pattern rules, anti-schematic, therapeutic patterns, emotion phrases |
| v800-v809 | Reflection templates, voice styles, deepening questions |
| v810-v818 | Soft thresholds, knowledge pack selection, diagnostics |
| v900-v910 | Structure stages, reveal detection, session goal, depth progression |
| v920 | Conversation Intelligence Layer (CIL) |
| v921-v927 | Cross-session save, dominant patterns, post-reveal, compliance |
| v928-v933 | Save endpoint, progress dashboard, relationships |

---

## DIAGNOSTIC COMMANDS

```typescript
// v818 Diagnostics (logged every turn)
console.log(`[v818_DIAGNOSTICS] Layer status:`, {
  orchestratorInstruction: !!orchestratorInstructionText,
  cil: cil ? `${cil.intent}/${cil.responsePurpose}/${cil.sessionNeed}` : "null",
  cognitiveContract: !!cognitiveContractText,
  modeContract: !!modeContractText,
  userProfile: !!userProfileContextText,
  crossSession: !!crossSessionContextText,
  insightContext: !!insightContextText,
  voiceStyle: !!voiceStyleText,
  knowledgePack: !!knowledgePackText,
  causalChain: !!causalChainText,
  emotionMarkers: !!emotionMarkersText,
  narrativeContext: !!narrativeContextText,
  therapeuticPattern: !!therapeuticPatternText,
  reflectionTemplate: !!reflectionTemplateText,
  deepeningQuestion: !!deepeningQuestionText,
  preInsight: `conf=${preInsightResult.confidence.toFixed(2)}, is=${preInsightResult.isInsight}`,
  matchResult: `themes=${matchResult.themes.length}, emotions=${matchResult.emotions.length}`,
})
```

---

## END OF ARCHITECTURE DOCUMENT
