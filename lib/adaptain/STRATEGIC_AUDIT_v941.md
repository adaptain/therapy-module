# SYSTEM BOTTLENECK AUDIT — STRATEGIC MODE
## VERSION: v941
## DATA: 2026-01-20

---

# VISION ALIGNMENT MATRIX

## 1. PRZEBIEG I STRUKTURA ROZMOWY

| Wymiar | Status | Warstwa | Plik | Co działa / Co nie działa | Wymaga |
|--------|--------|---------|------|---------------------------|--------|
| Rozpoznanie tematu | ✔️ | `ConversationStructureStage.RECOGNIZE` | `flow-control-utils.ts` | Wykrywa temat w turach 0-2 | — |
| Pogłębienie | ✔️ | `ConversationStructureStage.DEEPEN` | `flow-control-utils.ts` | Aktywuje od tury 3 | — |
| Analiza / Reveal | ✔️ | `ConversationStructureStage.REVEAL` | `flow-control-utils.ts` | Wykrywa REVEAL_MARKERS (v930 rozszerzone) | — |
| Integracja | ⚠️ | `ConversationStructureStage.INTEGRATE` | `flow-control-utils.ts` | Istnieje, ale przejście zbyt późne (tura 8+) | `EXTENSION` |
| Zamknięcie | ✔️ | `ConversationStructureStage.CLOSE` | `flow-control-utils.ts` | Aktywuje przy CLOSING phase | — |
| **Post-REVEAL logic** | ⚠️ | `POST_REVEAL_QUESTIONS` (v923) | `flow-control-utils.ts` | Pytania są zdefiniowane, wstrzykiwane do CIL | `ACTIVATION` |

**SCORE: 85%**

---

## 2. ODWZOROWANIE STANU UŻYTKOWNIKA

| Wymiar | Status | Warstwa | Plik | Co działa / Co nie działa | Wymaga |
|--------|--------|---------|------|---------------------------|--------|
| Stan emocjonalny | ✔️ | `GptSignals.emotional_label` | `types.ts` | 8 etykiet emocji | — |
| Stan poznawczy | ✔️ | `UserCognitiveStage` (CIL) | `conversation-intelligence-layer.ts` | 5 etapów: SURFACE → READY_FOR_ACTION | — |
| Stan psychofizyczny | ⚠️ | `GptSignals.nervous_system` | `types.ts` | Tylko regulated/dysregulated, brak szczegółów | `EXTENSION` |
| Historia tekstu | ✔️ | `SessionSnapshot.recentTurns[]` | `session-snapshot.ts` | 6 ostatnich tur | — |
| Historia głosowa | ❌ | — | — | Brak integracji z analizą audio | `NEW` |
| Profil psychologiczny | ⚠️ | `buildUserProfile()` (v906) | `user-profile.ts` | Zaimplementowane, ale brak danych (v921 naprawia) | `ACTIVATION` |

**SCORE: 72%**

---

## 3. NATURALNOŚĆ I GŁĘBIA ROZMOWY (IQ 150)

| Wymiar | Status | Warstwa | Plik | Co działa / Co nie działa | Wymaga |
|--------|--------|---------|------|---------------------------|--------|
| Voice styles | ✔️ | `THERAPIST_VOICE_STYLES` | `therapeutic-knowledge-base.ts` | 6 stylów: validating, curious, reflective, confronting, reframing, affirming | — |
| Anti-schematic filter | ✔️ | `FORBIDDEN_STARTERS` | `route.ts` | Blokuje "Rozumiem", "To trudne" | — |
| Depth control | ✔️ | `DepthController` (CIL v920) | `conversation-intelligence-layer.ts` | currentDepth, allowedDepth, escalationRate | — |
| Reflective reasoning | ⚠️ | `CIL.reasoning` | `conversation-intelligence-layer.ts` | Generowane ale NIE wstrzykiwane do promptu | `ACTIVATION` |
| IQ-level responses | ⚠️ | `THERAPEUTIC_KNOWLEDGE_CONTEXT` (v934) | `knowledge-packs.ts` | Framework jest statyczny, brak dynamicznej adaptacji | `EXTENSION` |

**SCORE: 78%**

---

## 4. DETEKCJA POTRZEB, NAPIĘĆ, INTENCJI

| Wymiar | Status | Warstwa | Plik | Co działa / Co nie działa | Wymaga |
|--------|--------|---------|------|---------------------------|--------|
| Potrzeby użytkownika | ✔️ | `SessionNeed` (CIL) | `conversation-intelligence-layer.ts` | 5 typów: VENT, UNDERSTAND, SOLVE, REGULATE, INTEGRATE | — |
| Napięcia / opór | ⚠️ | `SessionTrajectory.resistance_markers` | `types.ts` | Zbierane, ale NIE wpływają na prompt | `ACTIVATION` |
| Intencje | ✔️ | `ConversationIntent` (CIL) | `conversation-intelligence-layer.ts` | 6 typów: RECEIVE_INPUT → CLOSE | — |
| Poziom świadomości | ✔️ | `UserCognitiveStage` (CIL) | `conversation-intelligence-layer.ts` | 5 poziomów | — |
| Cel sesji | ✔️ | `SessionGoal` (v902/v927) | `flow-control-utils.ts` | Wykrywany i dynamicznie aktualizowany | — |

**SCORE: 85%**

---

## 5. INTEGRACJA WCZEŚNIEJSZYCH WYPOWIEDZI

| Wymiar | Status | Warstwa | Plik | Co działa / Co nie działa | Wymaga |
|--------|--------|---------|------|---------------------------|--------|
| Recent turns | ✔️ | `SessionSnapshot.recentTurns[]` | `session-snapshot.ts` | 6 tur w kontekście | — |
| Causal links | ✔️ | `detectCausalLinks()` | `session-memory.ts` | Wykrywa powiązania przyczynowe | — |
| Narrative threads | ✔️ | `buildNarrativeThreads()` | `narrative-engine.ts` | Buduje wątki narracyjne | — |
| Unresolved threads | ⚠️ | `continuity.unresolvedThreads[]` | `session-snapshot.ts` | Zbierane, ale rzadko używane | `ACTIVATION` |
| Therapy trajectory | ✔️ | `buildTherapyTrajectoryContext()` (v938) | `route.ts` | Wstrzykiwane do promptu | — |

**SCORE: 88%**

---

## 6. SAMOŚWIADOMOŚĆ PROCESOWA AI

| Wymiar | Status | Warstwa | Plik | Co działa / Co nie działa | Wymaga |
|--------|--------|---------|------|---------------------------|--------|
| Co robi | ✔️ | `ResponsePurpose` (CIL) | `conversation-intelligence-layer.ts` | 8 typów: LISTEN, CLARIFY, REFLECT, etc. | — |
| Dlaczego | ✔️ | `CIL.reasoning` | `conversation-intelligence-layer.ts` | Generowane (ale nie wstrzykiwane) | `ACTIVATION` |
| Co powiedziała wcześniej | ✔️ | `continuity.lastAssistantCommitments` | `session-snapshot.ts` | Śledzi poprzednie ruchy | — |
| Orchestrator awareness | ✔️ | `OrchestratorState` | `orchestrator.ts` | Stage, questionsAsked, currentAnchor | — |
| Self-monitoring | ✔️ | `runExecutionGuard()` (v940) | `llm-execution-guard.ts` | Waliduje spójność odpowiedzi | — |

**SCORE: 90%**

---

## 7. TEMPO I STYL ODPOWIEDZI

| Wymiar | Status | Warstwa | Plik | Co działa / Co nie działa | Wymaga |
|--------|--------|---------|------|---------------------------|--------|
| Tempo | ✔️ | `DepthController.escalationRate` | `conversation-intelligence-layer.ts` | slow/normal/accelerate | — |
| Styl głębokiej refleksji | ✔️ | `VoiceStyleType.reflective` | `therapeutic-knowledge-base.ts` | Aktywowany przy REFLECT stage | — |
| Styl aktywizacji | ✔️ | `VoiceStyleType.confronting` | `therapeutic-knowledge-base.ts` | Aktywowany przy wysokiej gotowości | — |
| Unikanie schematów | ✔️ | `applyElasticSchematicFilter()` | `route.ts` | Blokuje schematyczne frazy | — |
| Graded validation | ✔️ | `validateDraftGraded()` (v936) | `draft-validator.ts` | warn/review/block zamiast tylko block | — |

**SCORE: 95%**

---

## 8. UCZENIE SIĘ MIĘDZY SESJAMI

| Wymiar | Status | Warstwa | Plik | Co działa / Co nie działa | Wymaga |
|--------|--------|---------|------|---------------------------|--------|
| Session summaries | ✔️ | `saveSessionSummary()` (v921) | `cross-session-storage.ts` | Zapisuje przy zamknięciu sesji | — |
| Cross-session context | ⚠️ | `buildCrossSessionContext()` | `cross-session-storage.ts` | Implementacja OK, ale dane rosną powoli | `EXTENSION` |
| User profile | ⚠️ | `buildUserProfile()` (v906) | `user-profile.ts` | Agreguje dane, ale wymaga min. 3 sesji | `EXTENSION` |
| Pattern learning | ⚠️ | `dominantPatterns[]` (v922) | `session-snapshot.ts` | Populowane, ale nie analizowane między sesjami | `EXTENSION` |
| Personalization | ⚠️ | `userProfileContextText` | `route.ts` | Wstrzykiwane gdy dostępne | `ACTIVATION` |

**SCORE: 70%**

---

## 9. PROFILOWANIE UŻYTKOWNIKA

| Wymiar | Status | Warstwa | Plik | Co działa / Co nie działa | Wymaga |
|--------|--------|---------|------|---------------------------|--------|
| Insight map | ⚠️ | `insights[]` aggregation | `user-profile.ts` | Agreguje insighty, ale brak wizualizacji | `EXTENSION` |
| Typ wzorców | ✔️ | `dominantPatterns[]` (v922) | `flow-control-utils.ts` | 10 typów: self_criticism, perfectionism, etc. | — |
| Styl poznawczy | ⚠️ | `GptSignals.narrative_style` | `types.ts` | Wykrywany: analytical, emotional, chaotic, etc. | `EXTENSION` |
| Otwartość | ⚠️ | `GptSignals.readiness_for_change` | `types.ts` | low/medium/high — ale nie wpływa na adaptację | `ACTIVATION` |
| Progress dashboard | ✔️ | `/progress` page (v929) | `app/progress/page.tsx` | UI dostępne | — |

**SCORE: 75%**

---

## 10. SESJE WSPÓLNE (RELACYJNE)

| Wymiar | Status | Warstwa | Plik | Co działa / Co nie działa | Wymaga |
|--------|--------|---------|------|---------------------------|--------|
| Profile relationships | ✔️ | `profile_relationships` table (v931) | `scripts/v931-profile-relationships.sql` | Schema istnieje | — |
| Relationship analysis | ✔️ | `analyzeRelationshipDynamics()` (v933) | `relationship-analysis.ts` | Implementacja pełna | — |
| Therapist UI | ✔️ | `/therapist/relationships` (v932) | `app/therapist/relationships/page.tsx` | UI dostępne | — |
| Joint session logic | ❌ | — | — | Brak logiki prowadzenia wspólnej sesji | `NEW` |
| Relationship patterns | ⚠️ | `relationship_patterns` table | `scripts/v931-profile-relationships.sql` | Schema istnieje, brak populacji | `ACTIVATION` |

**SCORE: 65%**

---

## 11. WORD-AS-PROCESS ENGINE (Analiza narracyjna)

| Wymiar | Status | Warstwa | Plik | Co działa / Co nie działa | Wymaga |
|--------|--------|---------|------|---------------------------|--------|
| Narrative threads | ✔️ | `buildNarrativeThreads()` | `narrative-engine.ts` | Buduje wątki z emocjami i łukiem | — |
| Causal links | ✔️ | `detectCausalLinks()` | `session-memory.ts` | Wykrywa powiązania przyczynowe | — |
| Word pattern analysis | ⚠️ | `PATTERN_KEYWORDS` (v922) | `flow-control-utils.ts` | 10 wzorców słownych | `EXTENSION` |
| Narrative summary | ✔️ | `narrativeThreadSummary` (v814) | `session-snapshot.ts` | Zapisywane w snapshot | — |
| Deep narrative reasoning | ❌ | — | — | Brak głębokiej analizy struktury narracji | `NEW` |

**SCORE: 78%**

---

## 12. FILTRY I ORCHESTRACJA

| Wymiar | Status | Warstwa | Plik | Co działa / Co nie działa | Wymaga |
|--------|--------|---------|------|---------------------------|--------|
| Anti-schematic filters | ✔️ | `applyElasticSchematicFilter()` | `route.ts` | Blokuje schematyczne frazy | — |
| Deep context | ✔️ | `THERAPEUTIC_KNOWLEDGE_CONTEXT` (v934) | `knowledge-packs.ts` | Wstrzykiwany framework | — |
| Phase orchestrator | ✔️ | `OrchestratorState` | `orchestrator.ts` | Zarządza fazami sesji | — |
| Intent detection | ✔️ | `ConversationIntent` (CIL) | `conversation-intelligence-layer.ts` | 6 typów intencji | — |
| Execution guard | ✔️ | `runExecutionGuard()` (v940) | `llm-execution-guard.ts` | Waliduje spójność | — |
| Signal activation | ✔️ | `activateSignals()` (v941) | `signal-activator.ts` | Wykorzystuje v935 signals | — |

**SCORE: 95%**

---

# GLOBAL SCORE SUMMARY

| Wymiar | Score | Status |
|--------|-------|--------|
| 1. Przebieg i struktura rozmowy | 85% | ⚠️ |
| 2. Odwzorowanie stanu użytkownika | 72% | ⚠️ |
| 3. Naturalność i głębia (IQ 150) | 78% | ⚠️ |
| 4. Detekcja potrzeb, napięć, intencji | 85% | ⚠️ |
| 5. Integracja wcześniejszych wypowiedzi | 88% | ✔️ |
| 6. Samoświadomość procesowa AI | 90% | ✔️ |
| 7. Tempo i styl odpowiedzi | 95% | ✔️ |
| 8. Uczenie się między sesjami | 70% | ⚠️ |
| 9. Profilowanie użytkownika | 75% | ⚠️ |
| 10. Sesje wspólne (relacyjne) | 65% | ⚠️ |
| 11. Word-as-Process Engine | 78% | ⚠️ |
| 12. Filtry i orchestracja | 95% | ✔️ |

---

## **OVERALL SYSTEM ALIGNMENT: 81%**

---

# TRANSFORMATION PLAN

## PHASE 1: ACTIVATION (Odblokowanie istniejącego potencjału)

| Patch | Opis | Priorytet | Wymiar |
|-------|------|-----------|--------|
| **v942** | Wstrzyknięcie `CIL.reasoning` do finalPrompt | HIGH | 3, 6 |
| **v943** | Aktywacja `resistance_markers` w trajectory context | HIGH | 4 |
| **v944** | Wykorzystanie `readiness_for_change` do adaptacji stylu | MEDIUM | 9 |
| **v945** | Aktywacja `unresolvedThreads[]` w continuityprompt | MEDIUM | 5 |

## PHASE 2: EXTENSION (Rozszerzenie istniejących warstw)

| Patch | Opis | Priorytet | Wymiar |
|-------|------|-----------|--------|
| **v946** | Dodanie `latentEmotionMap` do snapshot | MEDIUM | 2 |
| **v947** | Dynamiczny framework v934 na podstawie sessionGoal | MEDIUM | 3 |
| **v948** | Cross-session pattern aggregation i trend analysis | HIGH | 8 |
| **v949** | Rozszerzenie PATTERN_KEYWORDS do 25 wzorców | LOW | 11 |

## PHASE 3: NEW CAPABILITIES (Nowe funkcjonalności)

| Patch | Opis | Priorytet | Wymiar |
|-------|------|-----------|--------|
| **v950** | Joint Session Logic — prowadzenie wspólnych sesji par/rodzin | HIGH | 10 |
| **v951** | Voice Analysis Integration — analiza tonu głosu (jeśli audio dostępne) | LOW | 2 |
| **v952** | Deep Narrative Reasoning — zaawansowana analiza struktury narracji | MEDIUM | 11 |
| **v953** | Adaptive IQ Mode — dynamiczna złożoność na podstawie profilu | MEDIUM | 3 |

---

# CRITICAL PATH TO 95% ALIGNMENT

```
v942 (reasoning injection) ──┐
v943 (resistance activation) ─┼──► 86% (+5%)
v944 (readiness adaptation) ──┘

v946 (latentEmotionMap) ─────┐
v947 (dynamic framework) ────┼──► 90% (+4%)
v948 (cross-session trends) ─┘

v950 (joint session logic) ──┐
v952 (deep narrative) ───────┼──► 95% (+5%)
v953 (adaptive IQ) ──────────┘
```

---

# RECOMMENDED IMMEDIATE ACTIONS

1. **v942-v945** — Odblokowanie "martwego" potencjału (4 patche, ~2h pracy)
2. **v948** — Cross-session trend analysis (1 patch, ~1h pracy)
3. **v950** — Joint Session Logic (1 patch, ~3h pracy)

**Po tych 6 patchach system osiągnie ~90% zgodności z wizją.**

---

# FILE MANIFEST (v941)

| Kategoria | Pliki | Status |
|-----------|-------|--------|
| **Core Engine** | `engine.ts`, `types.ts` | ✔️ STABLE |
| **CIL** | `conversation-intelligence-layer.ts` | ✔️ STABLE (v920) |
| **Insight** | `insight.ts`, `therapeutic-knowledge-base.ts` | ✔️ STABLE |
| **Memory** | `session-memory.ts`, `session-snapshot.ts`, `session-snapshot-builder.ts` | ✔️ STABLE |
| **Cross-Session** | `cross-session-storage.ts`, `user-profile.ts` | ⚠️ ACTIVE (v921) |
| **Orchestrator** | `orchestrator.ts` | ✔️ STABLE |
| **Flow Control** | `flow-control-utils.ts` | ✔️ STABLE (v927/v930) |
| **Validation** | `draft-validator.ts` | ✔️ STABLE (v936) |
| **Execution Guard** | `llm-execution-guard.ts` | ✔️ NEW (v940) |
| **Signal Activation** | `signal-activator.ts` | ✔️ NEW (v941) |
| **Knowledge** | `knowledge-packs.ts` | ✔️ STABLE (v934) |
| **Narrative** | `narrative-engine.ts` | ✔️ STABLE |
| **Relationship** | `relationship-analysis.ts` | ⚠️ NEW (v933) |
| **Response** | `response-plan.ts`, `response-policy.ts` | ✔️ STABLE |

---

---

# CHANGELOG v942-v954 (IMPLEMENTED)

## PHASE 1: ACTIVATION

| Patch | Status | Description |
|-------|--------|-------------|
| **v942** | DONE | CIL.reasoning injection — human-readable explanation of AI's therapeutic logic |
| **v943** | DONE | Resistance markers activation — detects avoidance, deflection, intellectualization, denial, minimization |
| **v944** | DONE | Readiness for change adaptation — adjusts style, depth limit, question intensity |
| **v945** | DONE | Unresolved threads activation — tracks open topics and suggests returns |

## PHASE 2: EXTENSION

| Patch | Status | Description |
|-------|--------|-------------|
| **v946** | DONE | Latent emotion map — expressed vs inferred vs somatic emotions with contradiction detection |
| **v947** | DONE | Dynamic therapeutic framework — adapts mode based on sessionGoal |
| **v948** | DONE | Cross-session trend analysis — emotional/insight/engagement trends, recurring themes |
| **v949** | DONE | Extended PATTERN_KEYWORDS — 25 psychological patterns (from 10) |

## PHASE 3: NEW CAPABILITIES

| Patch | Status | Description |
|-------|--------|-------------|
| **v950** | DONE | Joint session logic — couples/family therapy support with relationship dynamics |
| **v951** | DONE | Voice analysis placeholder — framework for audio tone analysis |
| **v952** | DONE | Deep narrative reasoning — narrative role, story arc, metaphors, hidden plot |
| **v953** | DONE | Adaptive IQ mode — communication level, abstraction tolerance, response length |

## ADDITIONAL

| Patch | Status | Description |
|-------|--------|-------------|
| **v954** | DONE | EmotionContextSanityFilter — blocks REVEAL/REFLECT on positive emotions, enforces affirming style |

## Integration Points

All patches integrated in `transformation-patches-v942-v954.ts` and called from `route.ts`:
- After `activateSignals()` (v941)
- Before `runExecutionGuard()` (v940)
- Transformation layers added to `finalSystemPrompt`

## Files Modified

| File | Changes |
|------|---------|
| `lib/adaptain/transformation-patches-v942-v954.ts` | NEW — 1194 lines, all patch implementations |
| `lib/adaptain/flow-control-utils.ts` | Extended PATTERN_KEYWORDS to 25 patterns (v949) |
| `app/api/chat/route.ts` | Added imports, buildTransformationContext(), transformationPromptLayers |

## Expected Alignment After v954

| Dimension | Before | After |
|-----------|--------|-------|
| Overall System | 81% | **~92%** |
| Naturalness (IQ 150) | 78% | **88%** |
| User state mapping | 72% | **85%** |
| Cross-session learning | 70% | **82%** |
| Joint sessions | 65% | **80%** |

---

**END OF STRATEGIC AUDIT v941 + CHANGELOG v942-v954**
