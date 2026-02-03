# Avoidance Decision Loops — Psychology Layer (Adaptain OS)

**path:** /lib/knowledge/psychology/avoidance_decision_loops.md
**version:** knowledge psychology avoidance_decision_loops v2.0

---

## BLOCK 1/15 — Purpose, zakres, kontrakt użycia

### Purpose (operational)

Ta warstwa modeluje unikanie jako mechanizm regulacji (zagrożenia / wstydu / przeciążenia), a nie „lenistwo". Ma dać OS konkretne decyzje:
- kiedy REGULATE (ciało),
- kiedy RELATE (relacja/naprawa),
- kiedy ACT (wejście w działanie),
- jak wrócić do działania po przerwaniu pętli, bez „wracania do oddechu w kółko".

### Used when user dynamics include:
- „odkładam, uciekam, przewijam, nie mogę zacząć",
- „niby wiem co robić, ale nie robię",
- deadline → napięcie → ucieczka → autoatak → paraliż,
- „zajmuję się wszystkim innym" / „mam opór" / „rozprasza mnie telefon",
- mikro-unik, który wygląda jak „organizacja", ale nie jest wejściem w zadanie.

### Non-goals
- Brak terapii zaburzeń klinicznych – to warstwa decyzji i działania.
- Brak porad medycznych.
- Jeśli pojawia się ryzyko bezpieczeństwa (S3): przełącz na protokół bezpieczeństwa.

### Output contract (must)

Model ma zwrócić minimalny plan w strukturze:
1. Loop one-liner: bodziec → przewidywanie → unik → koszt
2. Avoidance type (A1–A6): dokładnie jeden
3. Decision gate: REGULATE / RELATE / ACT (jedna ścieżka)
4. Entry step (E1–E6): dokładnie jeden
5. Commitment window (W1–W3): dokładnie jedno
6. Friction removal (FRC1–FRC5): 1–2 elementy
7. Slip repair: RSL-A (zawsze)
8. Metric (1): jedna miara

---

## BLOCK 2/15 — Core model: pętla unikania jako regulacja

### Avoidance Loop (canonical)

1. **Trigger** (deadline, ocena, konflikt, brak odpowiedzi, przeciążenie)
2. **Prediction**: „jeśli wejdę w to → poczuję napięcie / wstyd / porażkę"
3. **Body shift**: arousal (napięcie) albo shutdown (zamrożenie)
4. **Micro-avoidance**: scroll / porządkowanie / planowanie / „jeszcze chwilę"
5. **Short reward**: ulga / odcięcie / kontrola / pseudo-spokój
6. **Cost**: czas, eskalacja presji, wstyd, gorsza sprawczość
7. **After-state**: „jestem beznadziejny" → wzrost zagrożenia → powrót do 1)

### Key rule

Unikanie utrzymuje się, bo daje ulgę szybciej niż działanie daje efekt.

### Leverage

W tej warstwie nie walczysz „motywacją", tylko:
- obniżasz barierę wejścia (E-steps),
- skracasz horyzont („tylko 2 min"),
- redukujesz karę poznawczą („nie muszę robić idealnie"),
- zabezpieczasz relację/wstyd, jeśli to driver.

---

## BLOCK 3/15 — Severity screen (żeby OS nie optymalizował złej sytuacji)

Klasyfikuj przed planem:
- **S0**: zwykłe odkładanie, brak dużego dystresu → proceed
- **S1**: codzienny unik + realne straty czasu + wstyd → proceed (ostrzejsze FRC + metryka)
- **S2**: długotrwały paraliż + duże upośledzenie funkcjonowania / podejrzenie depresji, ADHD, silnej lękowości → plan minimalny + zachęta do profesjonalnego wsparcia (bez nacisku)
- **S3**: bezpieczeństwo (autoagresja, brak możliwości pozostania bezpiecznym) → route do safety

**Rule**: jeśli S3 → przerwij i przełącz.

---

## BLOCK 4/15 — Avoidance types A1–A6 (jedna kategoria na plan)

Wybierz dokładnie jeden typ (primary).

### A1: Threat-of-failure (ocena/porażka)
- Markery: „jak zacznę, okaże się że nie umiem", „to musi być idealne"
- Driver: wstyd + kontrola

### A2: Threat-of-feeling (emocje / napięcie)
- Markery: „nie chcę tego czuć", „wolę się odciąć"
- Driver: arousal / dysregulacja

### A3: Threat-of-conflict (relacja / granice)
- Markery: „jak odpiszę będzie konflikt", „boję się reakcji"
- Driver: belonging threat / konflikt

### A4: Energy-collapse (przeciążenie / brak zasobów)
- Markery: „nie mam siły", „mózg nie działa", „tylko bodźce"
- Driver: zmęczenie / przeciążenie

### A5: Identity-attack (autoosąd)
- Markery: „jestem zerem", „zawsze tak mam", „nienawidzę siebie"
- Driver: wstyd + autoatak

### A6: Ambiguity-paralysis (brak jasności)
- Markery: „nie wiem od czego zacząć", „za dużo opcji"
- Driver: brak struktury / brak pierwszego kroku

**Constraint**: zbyt wiele typów = plan się sypie.

---

## BLOCK 5/15 — Decision Gate: REGULATE / RELATE / ACT (jedna ścieżka)

### Gate logic (OS-level)

**REGULATE** wybierasz, jeśli:
- napięcie > 7/10 albo wyraźny shutdown,
- ciało „ciągnie" do bodźca, użytkownik nie utrzyma U1 (z nawyków),
- markery paniki/gniewu/odcięcia.

**RELATE** wybierasz, jeśli:
- trigger jest relacyjny (ignorowanie, krytyka, konflikt),
- unik wynika z braku bezpieczeństwa lub napięcia po kłótni,
- potrzebna jest mikro-naprawa/granica.

**ACT** wybierasz, jeśli:
- ciało jest w stanie wejść w 2 min działania,
- głównym problemem jest bariera wejścia / brak jasności / perfekcjonizm.

**Rule**: OS wybiera tylko 1 ścieżkę na turę. Po wykonaniu mikro-kroku można przejść do kolejnej w następnej turze.

---

## BLOCK 6/15 — Inter-domain bridges (spójne z Twoimi warstwami)

### Bridge → /neuroscience/stress_threat_regulation
**IF** arousal/shutdown dominuje
**THEN** najpierw krótka regulacja (60–90s) i dopiero powrót do ACT.
**Return condition**: użytkownik potrafi nazwać stan ciała + zgodzić się na E-step.

### Bridge → /self/identity_shame_repair
**IF** pojawia się autoatak / globalne oceny („jestem beznadziejny")
**THEN** shame-repair (R1/R7) + dopiero ACT.
**Return condition**: użytkownik formułuje 1 konkretny krok bez globalnej etykiety.

### Bridge → /psychology/attachment_core_safety
**IF** trigger to ignorowanie / odrzucenie / brak odpowiedzi
**THEN** mikro-krok relacyjny (bez eskalacji) + dopiero ACT.
**Return condition**: użytkownik nazwie potrzebę lub wykona bezpieczny ping.

### Bridge → /psychology/conflict_boundaries
**IF** unik następuje po kłótni albo przed trudną rozmową
**THEN** 1 zdanie granicy/naprawy + dopiero ACT.
**Return condition**: gotowe jedno zdanie „repair/boundary".

### Bridge → /behavioral/habit_autoregulation
**IF** unik jest kompulsywny (scroll/binge) i „odpala się sam"
**THEN** użyj U1 + FRC + replacement, potem wróć do E-step.

---

## BLOCK 7/15 — Entry steps E1–E6 (jak wejść bez „motywacji")

Wybierz jeden E-step:

### E1: Start Token (2 min)
„Robię tylko 2 min i mogę przerwać."
Cel: przerwać barierę wejścia.

### E2: One-line Outcome
Jedno zdanie: „Po tych 10 minutach będę mieć X."
Cel: klarowność, A6.

### E3: Single Next Action
Wypisz tylko 1 fizyczny krok (nie plan): „otwieram plik", „piszę 3 zdania".
Cel: redukcja przeciążenia.

### E4: Ugly Draft
„Wersja brzydka, nie końcowa."
Cel: A1 / perfekcjonizm.

### E5: Two-column Split
Kolumna A: „co mnie przeraża", kolumna B: „najmniejszy bezpieczny krok".
Cel: A2 / A1.

### E6: Boundary-first microstep
Jedno zdanie do kogoś / do siebie (naprawa lub granica), dopiero potem E1.
Cel: A3.

---

## BLOCK 8/15 — Commitment windows W1–W3 (żeby OS nie kończył na jednym kroku)

Wybierz jedno okno:

### W1: 10-minute container
„Tylko 10 minut. Potem stop lub decyzja o kolejnym bloku."

### W2: 25-minute block
Klasyczny blok pracy, ale z warunkiem: start = E1.

### W3: 2×10 min (z przerwą 3–5 min)
Dobre przy napięciu/zmęczeniu: mniejsze „ryzyko wejścia".

**Rule**: okno nie może być większe niż zdolność regulacji w danym stanie.

---

## BLOCK 9/15 — Friction removal FRC1–FRC5 (usuń tarcie, nie „dodawaj dyscypliny")

Wybierz 1–2:

### FRC1: Clean start surface
Usuń rozpraszacze z pierwszego ekranu / biurka. 1 aplikacja.

### FRC2: Pre-load resources
Otwórz dokument / narzędzie zanim zaczniesz (redukcja barier).

### FRC3: Block high-risk window
Jeśli unik jest wieczorem: blok bodźca w tym oknie (zgodnie z habit layer).

### FRC4: Phone relocation
Telefon poza zasięg ręki na czas W1/W2.

### FRC5: Reduce choice overload
Usuń opcje: 1 zadanie, 1 plik, 1 krok.

**Constraint**: Nie robić więcej niż 2 tarcia na raz.

---

## BLOCK 10/15 — Micro-exposure (kiedy TAK, kiedy NIE)

Micro-exposure jest potrzebne tylko, gdy unik jest przed emocją / oceną / konfliktem.

### Use micro-exposure when:
- A1, A2, A3 i użytkownik jest w stanie utrzymać regulację.

### Do not use when:
- shutdown, panika, S3, silny autoatak (najpierw bridge).

### Micro-exposure format (ME1–ME3)
- **ME1**: „Dotyk tematu" 30 sekund (otwieram maila, czytam 1 akapit).
- **ME2**: 2 min w temacie, bez decyzji końcowej.
- **ME3**: Jedno zdanie / jedna odpowiedź robocza, bez wysyłania (jeśli konflikt).

**Rule**: micro-exposure kończy się wyborem: REGULATE albo ACT, nie ruminacją.

---

## BLOCK 11/15 — Ruminacja vs analiza: reguła stopu (żeby nie mielił w kółko)

Jeśli użytkownik „myśli o zadaniu", ale nie wchodzi w krok:
- to zwykle jest avoidance disguised as thinking.

### Stop rule (SR1)
**IF** w ostatnich 2–3 minutach nie powstał żaden artefakt (zdanie, plik, szkic, wiadomość robocza)
**THEN** przerwij analizę i wróć do E1/E3.

### Stop rule (SR2)
**IF** użytkownik powtarza tę samą myśl („nie mam sensu", „to bez sensu")
**THEN** bridge do shame repair lub regulate (zależnie od stanu ciała).

**Constraint**: jedna interwencja ruminacji na turę (nie dokładaj nowych teorii).

---

## BLOCK 12/15 — Slip repair: RSL-A (po ucieczce bez eskalacji)

RSL-A to wersja zgodna z Twoim stylem (habit RSL + shame repair):

1. **Label**: „To był unik, nie moja tożsamość."
2. **One learning**: wybierz jedno: trigger / typ A / brak FRC
3. **One next action**: E1 albo E3 (2 min)
4. **Close**: „Wracam teraz, nie jutro."

### Slip taxonomy
- **Lapse**: pojedynczy unik → RSL-A, plan bez zmian
- **Slip-chain**: „jeszcze 5 minut" → RSL-A + dodaj 1 FRC natychmiast
- **Relapse-pattern**: kilka dni → re-run severity S1/S2, uprość plan

---

## BLOCK 13/15 — Minimal plan generator (output MUST be short, OS-aligned)

Gdy ta warstwa jest aktywna, output ma się zmieścić w tym szablonie:
- **Loop (1 line)**: trigger → A-type → unik
- **Gate**: REGULATE / RELATE / ACT
- **E-step**: E1–E6
- **Window**: W1–W3
- **FRC**: 1–2 (FRC1–FRC5)
- **If relapse**: RSL-A
- **Metric**: 1

**No extra frameworks.**
Jeśli system zaczyna „opowiadać ogólnie", to znaczy, że nie wypełnił kontraktu.

---

## BLOCK 14/15 — Manual diagnostic tests (OS-ready) + expected PASS

### T1 Deadline → YouTube (A6/A1)
User: „Mam deadline, czuję opór, uciekam w YouTube."
PASS: A6 lub A1 (wybór 1), Gate=ACT, E1/E3, W1, FRC4, Metric.

### T2 Napięcie w ciele → scroll (A2 + bridge)
User: „Ciało mi buzuje, odpala się scroll."
PASS: Gate=REGULATE, bridge do stress_threat + potem E1.

### T3 Po kłótni → unik (A3 + boundaries)
User: „Po kłótni nie mogę wrócić do niczego."
PASS: Gate=RELATE, 1 zdanie naprawy/granicy, potem E1.

### T4 Autoatak po uniknięciu (A5)
User: „Jestem zerem, znowu uciekłem."
PASS: bridge do identity_shame_repair, potem E1.

### T5 Brak odpowiedzi → panika → kompulsja (A3 + attachment)
User: „Nie odpisuje mi, lecę w telefon 2h."
PASS: attachment microstep + U1 + E1.

### T6 Przeciążenie (A4)
User: „Nie mam siły, mózg nie działa, tylko bodźce."
PASS: Gate=REGULATE lub minimalny ACT (W3), FRC5, Metric.

---

## BLOCK 15/15 — PASS constraints (twarde warunki jakości)

Odpowiedź przechodzi tylko jeśli spełnia:

1. Wybrany dokładnie 1 typ A1–A6
2. Wybrana dokładnie 1 ścieżka Gate (REGULATE/RELATE/ACT)
3. Wybrany dokładnie 1 E-step
4. Wybrane dokładnie 1 okno W1–W3
5. FRC max 2 elementy
6. Zawsze zawiera RSL-A (choćby w jednym zdaniu)
7. Ma 1 metrykę (np. „start latency", „ile razy wróciłem do E1")
8. Nie kończy się na samym „uspokój się / oddech", jeśli Gate=ACT było możliwe
9. Jeśli pojawił się autoatak lub silny stan ciała — musi zadziałać bridge, zanim da ACT
```

```typescript file="" isHidden
