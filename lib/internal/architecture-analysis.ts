/**
 * ADAPTAIN ARCHITECTURE ANALYSIS REPORT
 * Generated: 2026-01-06
 * Purpose: Identify logical conflicts, duplications, cross-dependencies, and refactoring priorities
 */

export interface ArchitectureIssue {
  id: string
  component: string
  severity: "critical" | "high" | "medium" | "low"
  category: "duplication" | "cross_dependency" | "collision" | "growth_risk"
  description: string
  affects: string[]
  recommendation: "immediate_refactor" | "split_component" | "unify" | "monitor"
  effort: "small" | "medium" | "large"
  status?: "resolved" | "in_progress" | "open"
  resolvedBy?: string
  resolvedDate?: string
}

export const RESOLVED_ISSUES: ArchitectureIssue[] = [
  {
    id: "RESOLVED-001",
    component: "Phase detection logic",
    severity: "high",
    category: "duplication",
    description:
      "DRY duplication in phase detection logic - rozproszona logika detekcji faz między route.ts, breakthrough.ts, therapy-screen.tsx",
    affects: ["app/api/chat/route.ts", "lib/adaptain/breakthrough.ts", "components/therapy/therapy-screen.tsx"],
    recommendation: "unify",
    effort: "medium",
    status: "resolved",
    resolvedBy: "lib/adaptain/session-phase-manager.ts",
    resolvedDate: "2026-01-06",
  },
  {
    id: "RESOLVED-002",
    component: "stopFennekSpeech typing",
    severity: "critical",
    category: "collision",
    description: "stopFennekSpeech() zwracał void ale kod próbował użyć .catch()",
    affects: ["therapy-screen.tsx", "observer-panel.tsx", "breakthrough-popup.tsx"],
    recommendation: "unify",
    effort: "small",
    status: "resolved",
    resolvedBy: "Usunięto .catch() z wywołań stopFennekSpeech()",
    resolvedDate: "2026-01-06",
  },
  {
    id: "RESOLVED-003",
    component: "Race conditions in state updates",
    severity: "high",
    category: "collision",
    description: "Sekwencyjne setState() zamiast atomowych - ryzyko flickerowania i nakładania się popupów",
    affects: ["therapy-screen.tsx"],
    recommendation: "immediate_refactor",
    effort: "small",
    status: "resolved",
    resolvedBy: "Zmieniono na funkcjonalną formę setState(() => value)",
    resolvedDate: "2026-01-06",
  },
  {
    id: "RESOLVED-004",
    component: "Phase transitioning lock",
    severity: "high",
    category: "collision",
    description: "Brak blokady przejść między fazami - popup mógł się pokazać podczas zmiany fazy",
    affects: ["therapy-screen.tsx", "breakthrough-popup.tsx", "breakthrough.ts"],
    recommendation: "immediate_refactor",
    effort: "medium",
    status: "resolved",
    resolvedBy:
      "lib/adaptain/session-phase-manager.ts - setPhaseTransitioning/getPhaseTransitioning with 5s auto-release",
    resolvedDate: "2026-01-06",
  },
  {
    id: "RESOLVED-005",
    component: "Breakthrough detection centralization",
    severity: "critical",
    category: "duplication",
    description: "detectBreakthrough logika rozproszona między wieloma plikami",
    affects: ["therapy-screen.tsx", "chat/route.ts", "breakthrough-popup.tsx"],
    recommendation: "unify",
    effort: "medium",
    status: "resolved",
    resolvedBy: "lib/adaptain/breakthrough.ts - single detectBreakthrough() called from therapy-screen.tsx",
    resolvedDate: "2026-01-06",
  },
  {
    id: "RESOLVED-006",
    component: "Breakthrough history leak",
    severity: "critical",
    category: "collision",
    description: "Breakthrough history not cleared on session start - breakthroughs[] could leak between sessions",
    affects: ["therapy-screen.tsx", "handleNewSession", "handleResetChat"],
    recommendation: "immediate_refactor",
    effort: "small",
    status: "resolved",
    resolvedBy:
      "Verified: setBreakthroughs(() => []) present in handleNewSession (line 1180) and handleResetChat (line 1372)",
    resolvedDate: "2026-01-07",
  },
  {
    id: "RESOLVED-007",
    component: "Breakthrough voice auto-play overlap",
    severity: "high",
    category: "collision",
    description: "Automatic breakthrough voice playback could overlap with user conversation and other voice sources",
    affects: ["breakthrough-popup.tsx", "elevenlabs.ts", "therapy-screen.tsx"],
    recommendation: "immediate_refactor",
    effort: "small",
    status: "resolved",
    resolvedBy:
      "Removed auto-play useEffect from breakthrough-popup.tsx - voice is now USER-CONTROLLED via replay button only",
    resolvedDate: "2026-01-07",
  },
  {
    id: "RESOLVED-008",
    component: "Breakthrough visualization and UX",
    severity: "high",
    category: "collision",
    description: "Breakthrough modal/popup interrupted user conversation flow - intrusive UX pattern",
    affects: ["breakthrough-widget.tsx", "therapy-screen.tsx"],
    recommendation: "immediate_refactor",
    effort: "medium",
    status: "resolved",
    resolvedBy:
      "Created breakthrough-widget.tsx - silent, persistent visual widget on right side. No modal interruption. User clicks to expand and view details/replay audio. Session-bound artifacts persist to reports.",
    resolvedDate: "2026-01-07",
  },
]

export const ARCHITECTURE_ISSUES: ArchitectureIssue[] = [
  // === CRITICAL ISSUES ===
  {
    id: "CRIT-002",
    component: "therapy-screen.tsx",
    severity: "medium",
    category: "collision",
    description:
      "Breakthrough state simplified: breakthroughPauseMode, showBreakthroughPopup, pendingBreakthrough REMOVED. Only breakthroughs[] array remains - widget handles display.",
    affects: ["breakthrough-widget.tsx", "reflection-log.tsx", "storage.ts"],
    recommendation: "monitor",
    effort: "small",
    status: "in_progress",
  },

  // === HIGH PRIORITY ===
  {
    id: "HIGH-001",
    component: "therapy-screen.tsx",
    severity: "high",
    category: "growth_risk",
    description:
      "Plik ma 1653 linie - zbyt duży, zawiera logikę UI, state management, voice, breakthrough, phase, memory",
    affects: ["All child components", "storage.ts", "engine.ts", "breakthrough.ts"],
    recommendation: "split_component",
    effort: "large",
    status: "open",
  },
  {
    id: "HIGH-002",
    component: "sessionPhase vs immersivePhase",
    severity: "low",
    category: "collision",
    description: "Dwa równoległe systemy faz sesji - zarządzane przez session-phase-manager.ts",
    affects: ["engine.ts", "types.ts", "therapy-screen.tsx", "session-phase-manager.ts"],
    recommendation: "monitor",
    effort: "small",
    status: "resolved",
    resolvedBy: "session-phase-manager.ts unifies phase detection",
    resolvedDate: "2026-01-06",
  },
  {
    id: "HIGH-003",
    component: "chat/route.ts",
    severity: "medium",
    category: "cross_dependency",
    description: "Route zależy od breakthrough.ts - celowa architektura dla GPT breakthrough analysis",
    affects: ["breakthrough.ts", "therapy-screen.tsx", "observer-context.ts"],
    recommendation: "monitor",
    effort: "medium",
    status: "in_progress",
  },
  {
    id: "HIGH-004",
    component: "Voice playback system",
    severity: "medium",
    category: "duplication",
    description:
      "speakWithFennek wywoływane w 4 miejscach - wszystkie teraz user-controlled (no auto-play). VoiceQueueManager scope: on-demand SYSTEM voice only, no automatic interruptions.",
    affects: ["breakthrough-popup.tsx", "reflection-log.tsx", "observer-panel.tsx", "elevenlabs.ts"],
    recommendation: "monitor",
    effort: "medium",
    status: "in_progress",
  },

  // === MEDIUM PRIORITY ===
  {
    id: "MED-001",
    component: "storage.ts",
    severity: "medium",
    category: "growth_risk",
    description:
      "Rosnący zestaw helperów storage (saveUserProfile, saveSessionMemory, saveBreakthrough, etc.) - brak struktury modułowej",
    affects: ["therapy-screen.tsx", "profile/page.tsx", "reflection-log.tsx"],
    recommendation: "split_component",
    effort: "small",
    status: "open",
  },
  {
    id: "MED-002",
    component: "observer-context.ts",
    severity: "medium",
    category: "growth_risk",
    description:
      "Plik zawiera 1000+ linii z funkcjami analitycznymi, promptami GPT, kontekstem Adaptain - za dużo odpowiedzialności",
    affects: ["observer-panel.tsx", "dev-observer.ts", "features.ts"],
    recommendation: "split_component",
    effort: "medium",
    status: "open",
  },
  {
    id: "MED-003",
    component: "types.ts",
    severity: "medium",
    category: "collision",
    description:
      "BreakthroughEvent zawiera zarówno 'type' (insight/emotional_release/etc) jak i 'breakthroughType' (emotional/cognitive) - zduplikowana koncepcja",
    affects: ["breakthrough.ts", "therapy-screen.tsx", "breakthrough-popup.tsx"],
    recommendation: "unify",
    effort: "small",
    status: "open",
  },
  {
    id: "MED-004",
    component: "Dev tools sprawl",
    severity: "medium",
    category: "duplication",
    description:
      "4 różne panele dev (observer-panel, CodeInspector, IdeaInspector, SystemDependencyMap/Tree) - nakładające się funkcje",
    affects: ["therapy-screen.tsx (all /dev commands)", "lib/inspector/*", "lib/internal/*"],
    recommendation: "unify",
    effort: "medium",
    status: "open",
  },

  // === LOW PRIORITY (MONITOR) ===
  {
    id: "LOW-001",
    component: "engine.ts",
    severity: "low",
    category: "growth_risk",
    description:
      "buildSystemInstruction() staje się bardzo długie z wieloma sekcjami - potencjalnie rozbić na podmoduły",
    affects: ["chat/route.ts", "orchestrator.ts"],
    recommendation: "monitor",
    effort: "medium",
    status: "open",
  },
  {
    id: "LOW-002",
    component: "Naming inconsistency",
    severity: "low",
    category: "collision",
    description: "Mieszanie camelCase i snake_case: sessionPhase vs session_phase, userProfile vs user_profile",
    affects: ["All TypeScript files"],
    recommendation: "unify",
    effort: "small",
    status: "open",
  },
]

// === IMPACT MAP ===
export interface ComponentImpactMap {
  component: string
  directDependencies: string[]
  reverseDependencies: string[]
  riskLevel: "very_high" | "high" | "medium" | "low"
  changeImpactRadius: number // Number of files affected by changes
}

export const COMPONENT_IMPACT_MAP: ComponentImpactMap[] = [
  {
    component: "therapy-screen.tsx",
    directDependencies: [
      "breakthrough.ts",
      "engine.ts",
      "storage.ts",
      "elevenlabs.ts",
      "orchestrator.ts",
      "types.ts",
      "breakthrough-widget.tsx",
      "reflection-log.tsx",
      "control-bar.tsx",
      "orbita-adaptain.tsx",
    ],
    reverseDependencies: ["app/therapy/page.tsx"],
    riskLevel: "very_high",
    changeImpactRadius: 15,
  },
  {
    component: "breakthrough.ts",
    directDependencies: ["types.ts", "elevenlabs.ts"],
    reverseDependencies: [
      "therapy-screen.tsx",
      "chat/route.ts",
      "breakthrough-widget.tsx",
      "reflection-log.tsx",
      "observer-context.ts",
    ],
    riskLevel: "very_high",
    changeImpactRadius: 8,
  },
  {
    component: "types.ts",
    directDependencies: [],
    reverseDependencies: ["ALL_FILES (central type definitions)"],
    riskLevel: "very_high",
    changeImpactRadius: 30,
  },
  {
    component: "elevenlabs.ts",
    directDependencies: ["app/api/tts/route.ts"],
    reverseDependencies: [
      "therapy-screen.tsx",
      "breakthrough-widget.tsx",
      "reflection-log.tsx",
      "observer-panel.tsx",
      "breakthrough.ts",
    ],
    riskLevel: "high",
    changeImpactRadius: 7,
  },
  {
    component: "engine.ts",
    directDependencies: ["types.ts", "orchestrator.ts", "interventions.ts", "response-policy.ts"],
    reverseDependencies: ["chat/route.ts", "therapy-screen.tsx", "analyze-session/route.ts"],
    riskLevel: "high",
    changeImpactRadius: 10,
  },
  {
    component: "storage.ts",
    directDependencies: ["types.ts"],
    reverseDependencies: ["therapy-screen.tsx", "profile/page.tsx", "history/page.tsx", "app/page.tsx"],
    riskLevel: "medium",
    changeImpactRadius: 6,
  },
  {
    component: "observer-context.ts",
    directDependencies: ["adaptain-purpose.ts", "features.ts", "dev-observer.ts", "status-descriptions.ts"],
    reverseDependencies: ["observer-panel.tsx"],
    riskLevel: "low",
    changeImpactRadius: 3,
  },
  {
    component: "chat/route.ts",
    directDependencies: ["engine.ts", "orchestrator.ts", "breakthrough.ts", "types.ts"],
    reverseDependencies: ["therapy-screen.tsx (via API calls)"],
    riskLevel: "high",
    changeImpactRadius: 4,
  },
]

// === REFACTORING PRIORITIES ===
export interface RefactoringPriority {
  priority: 1 | 2 | 3 | 4 | 5
  issueIds: string[]
  title: string
  description: string
  estimatedEffort: string
  benefits: string[]
  risks: string[]
}

export const REFACTORING_PRIORITIES: RefactoringPriority[] = [
  {
    priority: 1,
    issueIds: ["CRIT-002", "HIGH-004"],
    title: "Zunifikować zarządzanie stanem przełomów i głosem",
    description: "Stworzyć jeden context/hook dla breakthrough state i voice queue manager",
    estimatedEffort: "3-5 dni",
    benefits: [
      "Eliminacja desynchronizacji stanów",
      "Centralne zarządzanie kolejką głosu",
      "Łatwiejsze debugowanie",
      "Mniej bugów przy dodawaniu nowych funkcji",
    ],
    risks: ["Wymaga refaktoryzacji therapy-screen.tsx", "Może złamać istniejące przepływy"],
  },
  {
    priority: 2,
    issueIds: ["HIGH-003"],
    title: "Rozdzielić breakthrough logic od API route",
    description: "Przenieść GPT breakthrough analysis do osobnego service layer",
    estimatedEffort: "2-3 dni",
    benefits: ["Czysta separacja warstw", "Łatwiejsze testowanie", "Możliwość reużycia logiki"],
    risks: ["Wymaga zmian w chat/route.ts"],
  },
  {
    priority: 3,
    issueIds: ["HIGH-001"],
    title: "Rozdzielić therapy-screen.tsx na mniejsze komponenty",
    description: "Wydzielić: SessionManager, BreakthroughManager, VoiceManager, MessageHandler",
    estimatedEffort: "5-7 dni",
    benefits: [
      "Znacznie lepsza czytelność",
      "Łatwiejsze maintenance",
      "Możliwość równoległej pracy wielu devów",
      "Lepsze izolowanie błędów",
    ],
    risks: ["Duży zakres zmian", "Ryzyko wprowadzenia regresji", "Wymaga dokładnego testowania"],
  },
  {
    priority: 4,
    issueIds: ["MED-003"],
    title: "Zunifikować systemy faz i typów przełomów",
    description: "Jeden spójny system SessionPhase i uproszczony BreakthroughEvent",
    estimatedEffort: "2-3 dni",
    benefits: ["Eliminacja duplikacji konceptualnej", "Spójniejszy kod", "Łatwiejsze zrozumienie systemu"],
    risks: ["Wymaga zmian w types.ts (wpływ na wiele plików)", "Trzeba zaktualizować prompty w engine.ts"],
  },
  {
    priority: 5,
    issueIds: ["MED-001", "MED-002", "MED-004"],
    title: "Uporządkować strukturę internal/dev tools",
    description: "Scalić nakładające się panele dev i zmodularyzować storage/observer-context",
    estimatedEffort: "3-4 dni",
    benefits: ["Mniej zduplikowanego kodu", "Jedno miejsce dla dev tools", "Lepsza organizacja"],
    risks: ["Niskoprioryteto we - może poczekać"],
  },
]

// === QUICK WINS (małe wysiłki, duży zysk) ===
export const QUICK_WINS = [
  {
    issue: "CRIT-003",
    action: "Dodać Promise<void> do wszystkich voice funkcji i centralny error handler",
    effort: "30 min",
    impact: "Eliminuje potencjalne crashes",
  },
  {
    issue: "MED-003",
    action: "Usunąć 'type' z BreakthroughEvent, zostawić tylko 'breakthroughType'",
    effort: "1-2h",
    impact: "Upraszcza model danych",
  },
  {
    issue: "LOW-002",
    action: "Ujednolicić naming (snake_case w types, camelCase wszędzie indziej)",
    effort: "2-3h z find&replace",
    impact: "Lepsza spójność kodu",
  },
]

// === ARCHITECTURE SYNC STATUS ===
export const ARCHITECTURE_SYNC_STATUS = {
  lastSync: "2026-01-07",
  resolvedCount: 8,
  openCount: 6,
  inProgressCount: 3,
  closedThisSession: [
    "CRIT-002-partial (breakthrough history clear)",
    "RESOLVED-007 (breakthrough voice auto-play removed)",
    "RESOLVED-008 (breakthrough widget replaces popup)",
  ],
  notes: [
    "Phase detection DRY issue CLOSED - session-phase-manager.ts",
    "Breakthrough detection centralized - breakthrough.ts",
    "stopFennekSpeech typing fixed",
    "Race conditions in setState fixed",
    "Phase transitioning lock implemented with auto-release",
    "analyzeCustomIdea duplicate renamed to analyzeCustomIdeaSimple",
    "CRIT-002 partial: breakthrough history clear VERIFIED - already implemented in handleNewSession and handleResetChat",
    "RESOLVED-007: Breakthrough voice auto-play DISABLED - voice is now user-controlled only (replay button)",
    "HIGH-004: VoiceQueueManager scope updated - handles on-demand SYSTEM voice only, no automatic interruptions",
    "RESOLVED-008: Breakthrough visualization changed from modal popup to persistent silent widget on right side - no interruption, user-controlled expansion and audio replay",
    "CRIT-002: Simplified from 4 states to 1 (breakthroughs[] only) - breakthroughPauseMode, showBreakthroughPopup, pendingBreakthrough REMOVED",
  ],
}
