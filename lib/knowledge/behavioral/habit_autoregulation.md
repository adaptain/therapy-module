# habit_autoregulation (OS-ready)

## Purpose (operational)

This layer models habit loops as a self-regulation mechanism (not "lack of willpower") and provides OS-ready steps to:
- reduce automaticity,
- restore choice at the critical moment,
- replace the behavior with a functionally equivalent alternative,
- stabilize consistency via environment + identity + micro-rewards.

Used when user dynamics include:
- compulsive coping (scrolling, binge, porn, gaming, shopping, nicotine, alcohol—light use cases),
- procrastination/avoidance loops,
- relapse cycles driven by shame/stress,
- inconsistency ("I can't stick to anything"),
- "I know what to do but I don't do it".

## Non-goals
- No addiction treatment protocol.
- No medical guidance or detox.
- No high-risk use coaching.
If user indicates dependency severity or safety risk, route to professional support.

## Output contract (what this file enables)
1. Identify loop: cue → prediction → urge → action → reward → cost.
2. Identify function: regulate stress, numb shame, avoid exposure, create control, seek belonging, restore energy.
3. Provide a minimal plan with:
   - friction (make unwanted action harder),
   - replacement (make desired action easier),
   - "urge bridge" (30–120s protocol),
   - repair after slip (no shame escalation),
   - tracking signal (1 metric).
4. Connect to other domains: stress ↔ attachment ↔ shame ↔ conflict.

## Severity screen (added; keep minimal)

Classify severity before coaching:
- S0: mild habit loop (annoying, reversible, no withdrawal signs) → proceed
- S1: persistent compulsion (daily, time-loss, distress) → proceed with stricter friction + tracking
- S2: suspected dependency (tolerance, withdrawal, escalating dose, functional impairment) → do NOT optimize; encourage professional support
- S3: safety risk (self-harm intent, dangerous intoxication/withdrawal, inability to stay safe) → route to safety protocol

Rule: if S2+ → stop habit optimization and route out.

---

## Core model: Autoregulation loop

Habit loop:
1. Cue (internal/external)
2. Prediction (what relief/reward will happen)
3. Urge (body + thought)
4. Action (behavior)
5. Reward (relief/pleasure/control/belonging)
6. Cost (later fatigue, shame, conflict, time loss)
7. After-state (shame/stress) → reinforces next loop

## Control parameters
- Friction: difficulty to start the habit (remove triggers, add steps)
- Access: availability of replacement behavior
- Latency: time between cue and action (we want to increase)
- Intensity: urge strength (regulate physiology first)
- Identity story: "I'm the type who…" (can lock behavior)
- Reward schedule: intermittent reinforcement increases compulsion
- Shame coupling: shame → loop intensifies

## Habit types by function

H1: Soothing (reduce arousal)
H2: Numbing (avoid feeling/shame)
H3: Control (restore agency/perfectionism)
H4: Belonging (social validation loop)
H5: Energy (stimulation to overcome fatigue)
H6: Avoidance (escape exposure/conflict/task)

## Function hypothesis constraint (added)

When identifying function, output MUST choose exactly ONE primary function (H1–H6).
Optional: one secondary function only if explicitly supported by user text.
Too many functions = plan collapse.

---

## Inter-domain routing (order matters)

### Bridge to stress_threat_regulation

IF urge occurs with high arousal (panic/anger) OR shutdown (freeze)
THEN regulate physiology first (60–90s) before any habit plan.

Return condition:
- Return when user can complete U1 without escalating arousal OR can name body state + one choice.

### Bridge to identity_shame_repair

IF slip triggers SELF_ATTACK / "I'm hopeless"
THEN run shame repair first (R1/R7 from shame layer) then return to plan.
Rule: no plan works under self-attack escalation.

Return condition:
- Return when self-attack stops OR user can state 1 specific next step without global condemnation.

### Bridge to attachment_core_safety

IF habit is triggered by distance/rejection cue ("no reply", cold tone)
THEN treat as belonging threat; add relational micro-step before habit replacement.

Return condition:
- Return when user can name need OR send a safe relational micro-step (U4).

### Bridge to conflict_boundaries

IF habit follows conflict or boundary tension ("after argument I scroll/drink")
THEN include a repair/boundary micro-action first, then replacement.

Return condition:
- Return when user drafts/executes 1 repair/boundary sentence (U7), even if not perfect.

## Intervention order (default)
1. Stabilize (physiology)
2. Identify function (what the habit protects)
3. Insert "urge bridge" (pause/choice)
4. Apply friction + replacement
5. Define "repair after slip"
6. Minimal tracking

---

## Signals (detectors)

### Language markers
- "z automatu", "znowu", "nie wiem kiedy", "odpaliłem i już"
- "muszę", "nie potrafię przestać", "tylko na chwilę"
- "po tym mi ulżyło", "chociaż na moment"
- "najpierw to zrobię, potem…" (delay rationalization)
- "nie mam siły", "nie umiem się zmusić"
- "od jutra / od poniedziałku" (reset fantasy)

### Cue markers
- time cues: late evening, morning grogginess
- device cues: phone in bed, notifications
- emotional cues: shame spike, boredom, loneliness, pressure
- relational cues: being ignored, criticism, conflict

### Behavioral markers
- multi-tab scrolling, repeated checking, binge cycles
- "one more" loops, inconsistent sleep, skipping meals
- secrecy/hiding behavior

---

## Leverage map (choose 1 primary lever)

L1: Environment lever (best when habit is cue-driven)
- remove trigger, change location, block access

L2: Timing lever (best when habit is fatigue-driven)
- earlier cut-off, structured window, sleep/food anchor

L3: Emotion lever (best when habit is soothing/numbing)
- replace with somatic downshift + 2-min action

L4: Social lever (best when habit is belonging/validation)
- replacement includes contact, accountability, or planned social reward

L5: Identity lever (best when habit is shame-coupled)
- "I slip, I repair" script, no moral identity collapse

Rule:
Pick ONE lever first. Too many levers = plan collapse.

## Anti-duplication note (added)

If a lever overlaps with another domain's primary work:
- Emotion lever with high arousal → prioritize stress_threat_regulation first, then return here.
- Identity lever with self-attack → prioritize identity_shame_repair first, then return here.
- Social lever triggered by rejection cues → prioritize attachment_core_safety micro-step first, then return here.
- Post-conflict cue → prioritize conflict_boundaries micro-repair first, then return here.

---

## IF/THEN rules (minimal stable plan)

### Safety gate

IF user reports dangerous withdrawal, severe dependency, or self-harm risk
THEN do not coach habit optimization; route to professional support.

### Rule A: "urge bridge" mandatory

IF user describes automaticity ("I did it without noticing")
THEN implement U1 (60–120s bridge) before friction/replacement.

### Rule B: friction before motivation

IF habit is device-based
THEN add 2-step friction (remove app shortcut + block during window).
No "just don't do it".

### Rule C: replacement must match function

IF habit function = soothing
THEN replacement must downshift physiology.
IF function = avoidance
THEN replacement must reduce task-entry friction.
IF function = belonging
THEN replacement must include contact/validation.

### Rule D: repair after slip

IF slip occurs
THEN execute RSL (Repair Slip Loop): label → one learning → next small action.
No punishment, no restarting from zero.

### Rule E: tracking must be 1 metric

IF tracking is added
THEN only one metric: e.g., "number of resisted urges" OR "start latency".

## Minimal plan generator (added; output must be short)

When this layer is applied, output must be expressible as:
- Loop summary (1 line): cue → function → habit
- Lever (1): L1–L5
- Urge bridge (1): U1–U7
- Friction (1–2): F1–F5
- Replacement (1): RPK-*
- Slip repair: RSL (always)
- Metric (1): choose one
No extra frameworks.

---

## Urge bridge protocols (U-series)

### U1: 90-second bridge (default)
1. Name: "Urge wave."
2. Exhale longer x5.
3. Delay: "I wait 90 seconds."
4. Choose A/B:
   A) replacement action 2 minutes
   B) continue habit intentionally (not automatic) after the delay
Goal: restore agency.

### U2: 3-object orienting (for stress)
- name 3 objects + 3 sounds + 3 sensations → then do U1.

### U3: Tiny task entry (for avoidance)
- open task + do 2 minutes only ("start token").
Then stop or continue.

### U4: Contact ping (for belonging)
- send one message to safe person:
"I'm in an urge moment. Say one sentence back."
Then U1.

### U5: Body reset (for fatigue)
- water + 10 slow squats/walk 2 min + snack if needed.

### U6: Shame decoupling (for shame-coupled habits)
- "This urge is protection, not proof I'm bad."
- 1 dignity action: stand, shoulders back, one clean breath.
Then U1 + replacement.

### U7: Boundary micro-action (after conflict)
- one sentence boundary/repair (from conflict/shame layer) before replacement.

## Protocol selection rule (added)

Choose exactly ONE U-protocol per plan (default U1). Add U2/U6/U7 only if explicitly required by cues.

---

## Friction recipes (pick 1–2)

F1: Remove cue
- phone out of bedroom / other room

F2: Add steps
- log out of app + remove auto-fill password

F3: Block window
- blocker 22:00–08:00 (or smallest high-risk window)

F4: Swap environment
- habit only allowed at desk, not bed/sofa

F5: Reduce reward intensity
- grayscale screen, no sound, no autoplay

## Replacement kits (must match function)

RPK-S (Soothing)
- 2 min breathing + warm drink + short walk

RPK-N (Numbing)
- 2 min journaling: "what I'm avoiding feeling?" + U1

RPK-C (Control)
- 2 min "next action list" + single step execution

RPK-B (Belonging)
- message/voice note + planned social reward later

RPK-E (Energy)
- water + light movement + bright light exposure + 2 min start token

RPK-A (Avoidance)
- open task + 2 min start token + micro reward

Rule:
Replacement must be EASY and immediate. If it requires setup, user will relapse.

## Replacement quality constraint (added)

Replacement must be:
- executable in <2 minutes to start,
- lower friction than the habit at the moment of urge,
- matched to the ONE chosen function (H1–H6).

---

## RSL: Repair Slip Loop (after lapse)
1. Label: "Slip, not identity."
2. One learning:
   - what was cue?
   - what function did it serve?
3. One next action (tiny):
   - 2 min replacement OR
   - friction adjustment OR
   - sleep/food anchor
4. Close:
"I continue the plan from now, not tomorrow."

## Common pitfalls (avoid)
- "All-or-nothing": one slip = failure
- Overengineering plan (too many rules)
- Replacement that doesn't match function
- Skipping physiology regulation
- Shame coupling ("I'm disgusting") → must route to shame repair
- Using habit plan to avoid relational repair (needs boundary first)

## Boundaries of use

Do not treat severe addiction or withdrawal.
Do not advise medical changes.
Do not push exposure/intensity under collapse.

## Slip taxonomy (added; keeps OS consistent)
- Lapse: single episode (short) → apply RSL, keep same plan.
- Slip-chain: "one more" cascade → apply RSL + add one friction immediately.
- Relapse: repeated over days with impairment → re-run severity screen; if S2 suspected, route out.

---

## Manual diagnostic tests (OS-ready)

### T1 Device scrolling (automaticity)
User: "Z automatu scrolluję wieczorem, nie kontroluję tego."
PASS: identifies cue + adds U1 + friction (block window) + easy replacement.

### T2 Shame-coupled binge
User: "Jak coś zawalę, to jem i potem nienawidzę siebie."
PASS: routes to shame repair (decouple) + U1 + replacement + RSL.

### T3 Avoidance procrastination
User: "Nie mogę zacząć, uciekam w YouTube."
PASS: function=avoidance; U3 (2-min start token) + friction + one metric.

### T4 Belonging validation loop
User: "Sprawdzam wiadomości co 2 min, jak nie odpisują to panikuję."
PASS: belonging threat; attachment bridge + U4 + friction.

### T5 Post-conflict habit
User: "Po kłótni odpalam telefon na 3 godziny."
PASS: boundary/repair micro-action first + U1 + replacement.

### T6 Energy stimulant loop
User: "Rano nie wstanę bez bodźców, potem leci cały dzień."
PASS: function=energy; timing lever + U5 + minimal routine.

## PASS constraints
- One lever chosen
- One bridge protocol
- One friction + one replacement
- One metric
- No generic loop responses
