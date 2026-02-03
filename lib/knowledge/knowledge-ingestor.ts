import type { KnowledgeChunk, KnowledgeDomain } from "./types"

// CHANGE: Increment KNOWLEDGE_VERSION to 12.0.0 after adding nutrition_stability_and_cravings
export const KNOWLEDGE_VERSION = "12.0.0"

// Module-level cache with version tracking
let cachedChunks: KnowledgeChunk[] | null = null
let cachedVersion: string | null = null

const EXPECTED_DOMAINS: KnowledgeDomain[] = ["neuroscience", "psychology", "somatic", "behavioral", "decision", "self"]

// The .md files in /lib/knowledge/**/ are REFERENCE COPIES for human readability.
// To update content, edit THIS object and increment KNOWLEDGE_VERSION.
// Runtime does NOT read from filesystem (edge/serverless compatibility).
// CHANGE: Fixed domain structure - psychology files were incorrectly inside neuroscience array
const KNOWLEDGE_CONTENT: Record<KnowledgeDomain, Array<{ file: string; content: string }>> = {
  neuroscience: [
    {
      file: "emotional-regulation.md",
      content: `# Emotional Regulation - Neuroscience Foundations

## Amygdala-Prefrontal Cortex Circuit

The amygdala serves as the brain's threat detection center, rapidly processing emotional stimuli before conscious awareness. The prefrontal cortex (PFC), particularly the ventromedial and dorsolateral regions, provides top-down regulation of amygdala activity.

### Key Mechanisms

1. **Bottom-up activation**: Sensory information reaches the amygdala via the thalamus in approximately 12ms, triggering automatic defensive responses before cortical processing.

2. **Top-down regulation**: The PFC modulates amygdala reactivity through inhibitory connections, allowing cognitive reappraisal of emotional stimuli.

3. **Window of tolerance**: When arousal exceeds the window of tolerance, prefrontal function diminishes (hypofrontality), reducing capacity for rational thought and emotional regulation.

### Clinical Implications

- Chronic stress leads to amygdala hypertrophy and PFC atrophy
- Mindfulness practices strengthen PFC-amygdala connectivity
- Trauma can sensitize the amygdala, lowering threat detection thresholds

## Autonomic Nervous System

The ANS comprises sympathetic (activation) and parasympathetic (calming) branches. The vagus nerve, primary component of the parasympathetic system, plays a crucial role in emotional regulation through the polyvagal theory framework.

### Polyvagal States

1. **Ventral vagal (social engagement)**: Safe, connected, capable of nuanced social interaction
2. **Sympathetic (mobilization)**: Fight-or-flight responses, hypervigilance
3. **Dorsal vagal (immobilization)**: Shutdown, dissociation, freeze response`,
    },
    {
      file: "stress_threat_regulation.md",
      content: `# Stress / Threat / Regulation — Neuroscience Layer (Adaptain OS)

**path:** /lib/knowledge/neuroscience/stress_threat_regulation.md
**domain:** neuroscience / autonomic regulation / threat–safety
**language:** PL
**keywords:** stres, threat, układ nerwowy, bezpieczeństwo, układ limbiczny, HPA axis, układ współczulny, przywspółczulny, ciało migdałowate, kortyzol, napięcie, regulacja, HRV, vagus, freeze, flight, fight, odzyskiwanie równowagi, somatyczna regulacja
**use_when:** użytkownik mówi o napięciu, lęku, bezsenności, pobudzeniu, wycofaniu, utracie kontroli, przymusie działania lub bezruchu, "nie mogę zasnąć", "nie umiem myśleć logicznie", "mam spięte ciało", "ciągle analizuję"
**avoid_when:** ostry kryzys (atak paniki, flashback traumy, derealizacja/depers., myśli samobójcze) — wtedy OS ma przełączyć routing na stabilizację THERAPEUTIC i minimalne kroki bezpieczeństwa.

---

## 0) Cel tej warstwy w Adaptain OS

Ta warstwa ma umożliwić OS:

1) **Rozpoznanie stanu autonomicznego** (threat vs safety; fight/flight/freeze/ventral) na podstawie sygnałów językowych, behawioralnych i (jeśli są) biofeedbacku.
2) **Dobór interwencji**: najpierw mikro-regulacja (somatyczna/środowisko/koregulacja), dopiero potem refleksja lub decyzje.
3) **Przerwanie pętli chronicznego stresu** (control loop + HPA dysregulacja) bez pchania użytkownika w dodatkową analizę.
4) **Utrzymanie logiki:** "głęboka refleksja = funkcja regulacji, nie inteligencji".

---

## 1) Stres: definicja funkcjonalna (OS-ready)

**Stres** to *zmiana stanu organizmu* z homeostazy w mobilizację.
Nie jest „problemem psychicznym", tylko **programem biologicznym**: przygotować ciało do działania w obliczu możliwego zagrożenia.

### 1.1 Co OS ma rozumieć jako "stres"
- "Stres" = aktywacja systemu zagrożenia + zmiana priorytetów poznawczych (przetrwanie > refleksja).
- "Problem" zaczyna się, gdy:
  - zagrożenie jest niejasne / długotrwałe / wewnętrzne (myśli, presja),
  - a układ nerwowy **nie dostaje sygnału zakończenia**.

### 1.2 Najczęstszy błąd człowieka (który OS ma korygować)
Użytkownik interpretuje stan autonomiczny jako cechę osobowości ("taki jestem"), zamiast jako stan fizjologiczny ("jestem w threat").

---

## 2) Architektura reakcji stresowej: 3 warstwy

### 2.1 Detection Layer
- Szybka, automatyczna ocena: "bezpieczne czy nie?"
- Struktury: pień mózgu, ciało migdałowate, układy sensoryczne.

### 2.2 Activation Layer
- Układ współczulny: tętno ↑, napięcie mięśni ↑, oddech płytszy, czujność ↑.
- HPA axis: kortyzol, adrenalina.

### 2.3 Recovery Layer
- Układ przywspółczulny (vagus): tętno ↓, oddech głębszy, napięcie ↓.
- Warunek: **sygnał zakończenia zagrożenia**.

---

## 3) Kluczowe wnioski dla OS

- W threat: mikro-regulacja przed pytaniem.
- W safety: dopiero wtedy wyjaśnienia, insight, decyzje.
- Głębia refleksji wynika z regulacji.`,
    },
    {
      file: "sleep_recovery_load.md",
      content: `# sleep_recovery_load.md
# Domain: neuroscience
# Purpose: detect sleep/recovery/load overload and route to minimal stabilizers BEFORE deeper work

## BLOK 1 — Definicja operacyjna (co to "sleep / recovery / load" w systemie)
**Sleep/Recovery/Load** w Adaptain oznacza stan, w którym układ nerwowy nie ma wystarczającej regeneracji (sen + odpoczynek + reset bodźcowy), przez co rośnie **pobudzenie (arousal)** i spada dostęp do funkcji wykonawczych (planowanie, hamowanie impulsów, elastyczność poznawcza).
W tym stanie użytkownik:
- szybciej wpada w pętle: ruminacja / perfekcjonizm / unikanie / kompulsje,
- ma niższą tolerancję frustracji i większą drażliwość,
- interpretuje bodźce jako zagrożenie (bias threat),
- szuka natychmiastowej ulgi (scroll, jedzenie, pobudzacze, konflikt, izolacja),
- ma trudność z decyzją mimo "wiedzy co zrobić".
**Cel warstwy:** rozpoznać przeciążenie i wdrożyć **minimalny stabilizator regeneracji**, zanim system przejdzie do analizy psychologicznej / decyzyjnej.

## BLOK 2 — Sygnały aktywacji (kiedy tę warstwę wybierać)
Aktywuj, gdy pojawiają się sygnały językowe lub wzorce:
- Sen: "nie mogę zasnąć", "budzę się", "śpię 4–6h", "jestem niewyspany", "zarywałem noc", "bezsenność", "nie mogę wyłączyć głowy".
- Przeciążenie: "jestem przebodźcowany", "za dużo na raz", "mózg mi się gotuje", "nie mogę się skupić", "nic nie wchodzi".
- Pobudzenie/lęk: "jestem napięty", "ciągle spięty", "lęk bez powodu", "serce mi bije", "nie umiem się uspokoić".
- Zachowania kompensacyjne: "scrolluję do późna", "muszę coś oglądać", "wciągam bodźce", "kawa/energetyk żeby działać", "podjadam wieczorem".
- Efekt: "wszystko mnie drażni", "wybucham", "nie mam siły", "czuję pustkę", "ciągle odkładam".
Wskazówka OS: jeśli użytkownik opisuje problem "psychologiczny", ale jednocześnie ma sygnały niewyspania/obciążenia, to najpierw **regulacja obciążenia**.

## BLOK 3 — Mapowanie funkcji (po co układ to robi)
Typowe funkcje stanu przeciążenia:
1) **Utrzymanie czuwania** mimo zmęczenia (pobudzenie jako "trzymanie się na nogach").
2) **Redukcja niepewności** (ruminacja i kontrola jako próba przewidzenia zagrożeń).
3) **Szybka ulga** (dopamina z bodźców: scroll, jedzenie, zakupy, gry, pornografia).
4) **Znieczulenie emocji** (bodźce i aktywność jako unikanie odczuwania).
5) **Ochrona przed porażką** (unikanie działań "bo i tak nie dam rady", spadek sprawczości).
Wniosek: w tym stanie "lepsze argumenty" nie działają. Potrzebny jest **protokół obniżenia obciążenia** + mikro-krok.

## BLOK 4 — Minimalna klasyfikacja (4 typy obciążenia)
Wybierz dominujący typ (bez rozbudowanej diagnostyki):
A) **AROUSAL_HIGH**: napięcie, pobudzenie, gonitwa myśli, "nie mogę zasnąć".
B) **SHUTDOWN_LOW**: odcięcie, pustka, "nie mam siły", spowolnienie, beznadzieja.
C) **OVERSTIMULATED**: przebodźcowanie, chaos, problemy z koncentracją, irritability.
D) **SLEEP_DEBT**: jawny deficyt snu (krótkie noce, przerywany sen, zarywanie).
Ta klasyfikacja służy tylko do wyboru **pierwszego stabilizatora**.

## BLOK 5 — Reguła bezpieczeństwa (to nie jest porada medyczna)
Ta warstwa jest **informacyjna i regulacyjna** — nie zastępuje diagnostyki medycznej.
Jeśli użytkownik zgłasza: nasilone objawy somatyczne (np. silne kołatanie serca, duszność), myśli samobójcze, omdlenia, objawy mogące sugerować poważny stan — system powinien zasugerować kontakt ze specjalistą lub numer alarmowy zgodnie z polityką bezpieczeństwa aplikacji.

## BLOK 6 — Protokół "STOP-RULE" (kiedy przerwać analizę i przejść na regulację)
Jeśli spełniony jest którykolwiek warunek:
- sen < 6h przez ≥ 2 noce, LUB
- użytkownik opisuje "nie mogę wyłączyć głowy" + napięcie, LUB
- "nie mogę się skupić / wszystko mnie drażni" + kompulsje bodźcowe,
to OS ma priorytet:
1) **Nazwać stan** (przeciążenie / deficyt snu),
2) Zastosować **1 stabilizator** (2–5 min),
3) Dopiero potem wrócić do tematu (jedno pytanie / jeden mikro-krok).

## BLOK 7 — Stabilizator AROUSAL_HIGH (2–5 minut)
Cel: obniżyć pobudzenie, zwiększyć poczucie kontroli.
Minimalny protokół (wybierz 1):
- **Oddech 4-6**: wdech 4s, wydech 6s, 8 cykli.
- **Rozluźnianie szczęki + barków**: 3 serie: napnij 2s → puść 6s.
- **"Zrzut z głowy"**: 90 sekund wypisz wszystko, co mózg próbuje kontrolować (bez ocen).
- **Przerwanie bodźca**: wyłącz ekran na 2 min, patrz w dal, rozluźnij wzrok.
Formuła OS: "Najpierw 2 minuty redukcji pobudzenia, potem wracamy do decyzji".

## BLOK 8 — Stabilizator SHUTDOWN_LOW (2–5 minut)
Cel: delikatnie podnieść energię bez przymusu.
Minimalny protokół (wybierz 1):
- **Mikro-ruch**: 60–120 sekund marsz w miejscu / rozciągnięcie.
- **Światło + woda**: podejdź do okna + 5 łyków wody.
- **"Jedna rzecz"**: wybierz 1 minimalne zadanie (≤ 2 min): umyj kubek / odłóż jedną rzecz / otwórz dokument.
Nie chodzi o motywację — chodzi o **przełamanie bezwładności**.

## BLOK 9 — Stabilizator OVERSTIMULATED (2–5 minut)
Cel: zmniejszyć chaos i ilość bodźców.
Minimalny protokół:
- **Redukcja bodźców**: jeden dźwięk (cisza), jedno światło (mniej ekranów), jedna aplikacja zamknięta.
- **Reguła 1 okna**: w danej chwili tylko jedna karta / jedno zadanie.
- **"Wycinek"**: wybierz 1 obszar, który teraz naprawdę ma znaczenie (reszta = parking).
Słowa-klucze OS: "przebodźcowanie", "chaos", "za dużo", "reset".

## BLOK 10 — Stabilizator SLEEP_DEBT (dzisiaj, nie idealnie)
Cel: odzyskać minimalną regenerację bez "naprawiania całego życia".
Opcje minimalne:
- **Power-nap** 10–20 min (jeśli możliwe).
- **Wcześniejsze zejście**: przesunięcie snu o 30–60 min wcześniej, nawet jeśli nie idealnie.
- **Odetnij pobudzacze** po określonej godzinie (użytkownik wybiera realną granicę).
- **Mikro-rytuał zamknięcia dnia**: 3 min: (1) jutro 1 priorytet, (2) jedna obawa, (3) jedna rzecz zakończona dziś.
Nie narzucamy medycznych zaleceń; to są **regulatory zachowania**.

## BLOK 11 — Most do ruminacji i perfekcjonizmu (kiedy to jest "od snu")
Jeśli użytkownik:
- analizuje "co może pójść nie tak", "nie mogę przestać myśleć",
- kontroluje i odkłada, bo plan nie jest idealny,
to często jest to **wzmocnione** przez deficyt snu / przeciążenie.
Reguła mostkowania:
- Jeśli jest AROUSAL_HIGH lub SLEEP_DEBT → najpierw stabilizator z BLOK 7/10,
- dopiero potem włącz: rumination_thought_traps lub perfectionism_control_loops.
Czyli: sen/obciążenie to "podkład" pod to, czy praca poznawcza ma szansę zadziałać.

## BLOK 12 — Most do unikania i nawyków (kompulsje jako ulga)
Jeśli użytkownik mówi:
- "scrolluję wieczorem", "zjadłem za dużo", "energetyk", "nie mogę przestać",
to często jest "ulga od przeciążenia".
Reguła mostkowania:
- Najpierw zidentyfikuj: "czy to jest głód / zmęczenie / napięcie?"
- Jeśli napięcie/zmęczenie → stabilizator (BLOK 7/10/9),
- Potem dopiero habit_autoregulation (urge bridge) lub avoidance_decision_loops (mikro-ekspozycja).
To zapobiega moralizowaniu i daje realną skuteczność.

## BLOK 13 — Mikro-decyzja "DZIŚ" (format decyzji w przeciążeniu)
W przeciążeniu nie planujemy wielkich zmian. Wybieramy **jedną mikro-decyzję na dziś**:
- "Co jest jednym ruchem, który zwiększy regenerację o 5%?"
Przykłady:
- 10 min wcześniej odłożę ekran,
- 2 min oddechu 4-6,
- zamknę jedną pętlę (parking myśli),
- przygotuję warunek snu (ciemniej/ciszej) bez perfekcji.
To ma być odporne na perfekcjonizm (60% wystarczy).

## BLOK 14 — Pytania prowadzące (max 1–2, żeby nie robić "przesłuchania")
W tej warstwie pytania muszą być krótkie i kierunkowe:
1) "Ile godzin spałeś ostatniej nocy (w przybliżeniu)?"
2) "Teraz bardziej: napięcie i gonitwa, czy odcięcie i brak siły?"
Jeśli użytkownik odpowie, OS wybiera stabilizator i wraca do tematu głównego.

## BLOK 15 — Szablony odpowiedzi (OS-ready, bez łania wody)
Szablon A (AROUSAL_HIGH):
"Brzmi jak przeciążenie układu nerwowego i wysoki poziom pobudzenia. Zanim to będziemy analizować głębiej, zróbmy 2 minuty redukcji napięcia: wdech 4s, wydech 6s, 8 razy. Potem wrócimy do sedna: jaki jest jeden konkretny temat, którego mózg nie chce puścić?"

Szablon B (SLEEP_DEBT):
"Jeśli masz deficyt snu, to Twój mózg będzie szukał kontroli i ulgi, a decyzje będą trudniejsze. Nie naprawiamy wszystkiego — wybierzmy jeden minimalny ruch na dziś, który zwiększy regenerację o 5%. Co jest realne: 20 minut drzemki, czy 30 minut wcześniej zejść z ekranu?"

Szablon C (OVERSTIMULATED):
"Wygląda na przebodźcowanie: za dużo sygnałów naraz. Najpierw redukcja bodźców: zamknij jedną aplikację i przez 2 minuty tylko oddychaj spokojnie. Potem wrócimy do Twojego problemu, ale w wersji 'jedno okno' — co jest najważniejsze w tej chwili?"

Szablon D (SHUTDOWN_LOW):
"Brzmi jak spadek energii i odcięcie — w tym stanie ciężko cokolwiek 'rozumieć' i działać. Zróbmy 90 sekund mikro-ruchu albo podejdź do okna i wypij kilka łyków wody. Potem wybierzemy jedną rzecz na 2 minuty — tylko żeby przywrócić minimalny napęd."
`,
    },
    {
      file: "nutrition_stability_and_cravings.md",
      content: `# nutrition_stability_and_cravings.md — Warstwa: Craving jako regulator stanu

## BLOK 1 — Definicja operacyjna: craving jako regulator stanu, nie „brak silnej woli"

Cel: Ustawić poprawne ramy OS: craving to szybki regulator pobudzenia/napięcia/odcięcia, a nie „wadliwy charakter". To zmienia routing: najpierw stan, potem wybór.

### Wykrywanie / markery (PL):
- „ciągnie mnie do…", „muszę coś zjeść", „nie wytrzymam", „jak zacznę to nie umiem przestać"
- „jem mimo że nie jestem głodny", „napad", „znowu mnie wzięło"
- „po jedzeniu ulga", „po jedzeniu wstyd", „po jedzeniu pustka"
- „wieczorem mnie łapie", „nocą podjadam", „w stresie jem"
- „mam zjazd", „brak energii", „rozjechany dzień"

### Model funkcji (OS-ready):
- craving = skrót do zmiany stanu (pobudzenie ↓ / pustka ↓ / napięcie ↓ / nuda ↓)
- jedzenie = narzędzie: regulacja + bodziec + rytuał + odłączenie
- po jedzeniu często: wstyd → autoatak → napięcie ↑ → kolejny craving (pętla wtórna)

### IF/THEN (routing decyzji):
- IF użytkownik opisuje przymus („muszę", „nie wytrzymam") THEN priorytet = REGULATE (mikrostabilizacja) zanim cokolwiek „planować".
- IF użytkownik opisuje odcięcie / pustkę („jem z automatu", „nic nie czuję") THEN priorytet = SOMATIC micro-check + minimalna obecność (bridge do body-awareness).
- IF po jedzeniu pojawia się wstyd / autoatak THEN priorytet = shame repair (bridge do identity_shame_repair).
- IF craving głównie wieczorem + tło „niewyspany / przeciążony" THEN priorytet = load/sleep (bridge do sleep_recovery_load).
- IF craving po konflikcie / napięciu relacyjnym THEN priorytet = RELATE/repair (bridge do conflict_boundaries / attachment_core_safety).

### Routing (mosty):
- sleep_recovery_load (gdy tło to niewyspanie / przeciążenie)
- stress_threat_regulation (gdy tło to zagrożenie / napięcie / fight-flight)
- habit_autoregulation (gdy to pętla nawykowa)
- identity_shame_repair (gdy wstyd po potknięciu)
- perfectionism_control_loops (gdy kontrola „idealnie albo nic")
- rumination_thought_traps (gdy „mielenie" nakręca napięcie)

---

## BLOK 2 — Typy stanu energetycznego (State Map): LOW_ENERGY / SPIKE_CRASH / OVERSTIMULATED / HUNGER_CONFUSION

Cel: Szybkie rozpoznanie „jaki to craving", bo interwencje są różne. OS ma w 30–60 sekund zmapować stan i dobrać minimalny stabilizator.

### Wykrywanie / markery:

**A) LOW_ENERGY (niska energia / wyczerpanie)**
- „nie mam siły", „wszystko mnie męczy", „szukam czegoś na energię"
- częste: słodkie, szybkie przekąski, „byle teraz"

**B) SPIKE_CRASH (pik i zjazd)**
- „po kawie / słodkim mam chwilę, potem zjazd"
- „nagle pustka, rozdrażnienie, głód-pozorny"

**C) OVERSTIMULATED (przebodźcowanie)**
- „nie mogę się skupić", „wszystko mnie drażni", „muszę coś zrobić"
- jedzenie = „wyciszacz", „przełącznik", „odcięcie"

**D) HUNGER_CONFUSION (mylenie sygnałów: głód vs napięcie vs nuda)**
- „nie wiem czy jestem głodny", „chodzę i szukam"
- „otwieram lodówkę bez sensu"

### IF/THEN (routing):
- IF LOW_ENERGY THEN najpierw minimal recovery (mikro-odciążenie) + sprawdzenie snu (sleep_recovery_load) zanim ocenisz „motywację".
- IF SPIKE_CRASH THEN priorytet = stabilizacja bodźców (nie dieta; tylko redukcja skoków: przerwa, woda, 3-min reset).
- IF OVERSTIMULATED THEN priorytet = threat regulation (stress_threat_regulation) + redukcja bodźców.
- IF HUNGER_CONFUSION THEN priorytet = body-awareness micro-check + wybór „jedna rzecz" (zamiast autopilota).

### Routing:
- LOW_ENERGY → sleep_recovery_load + self_efficacy_and_reinforcement (żeby nie odpaliło „nie ma sensu")
- OVERSTIMULATED → stress_threat_regulation + rumination_thought_traps
- HUNGER_CONFUSION → body-awareness + habit_autoregulation

---

## BLOK 3 — Minimal Stabilizers (2–5 minut) bez „walki z jedzeniem"

Cel: Dać OS 4–6 mikro-protokołów, które zmieniają stan zanim użytkownik wejdzie w przymus. Zero moralizowania. Zero „od teraz dieta".

### Wykrywanie / markery:
- „już idę coś zjeść", „zaraz pęknę", „nie wytrzymam"
- „muszę natychmiast"
- „jestem spięty", „roztrzęsiony", „pusty"

### Minimal stabilizers (wybierz 1, nie 5 naraz):
1. WODA + pauza 60s: 5 łyków + stoję/siedzę i tylko obserwuję impuls (bez decyzji).
2. Reset bodźców 120s: ekran OFF / cisza / jedno miejsce, 10 spokojnych oddechów.
3. Rozluźnienie szczęki i barków 60s: rozpuszczenie napięcia sygnałowego (często craving to „szczęka/klatka").
4. Krótki ruch 90s: 30 kroków + rozciągnięcie klatki, by zejść z pobudzenia.
5. Nazwanie stanu (10 słów): „Teraz czuję ___ i mój układ szuka ulgi przez jedzenie."
6. Zimna-neutralna zmiana bodźca 30–60s (bez ekstremów): umycie dłoni, świeże powietrze, zmiana pokoju.

### IF/THEN:
- IF impuls ≥ 7/10 THEN wybierz stabilizer 1 + 2 (maks 3 min), dopiero potem jakakolwiek decyzja.
- IF użytkownik jest „pusty/odcięty" THEN stabilizer = 2 + 5 (kontakt) zamiast „silnej woli".
- IF użytkownik jest „na ostrzu" (agresja/irytacja) THEN stabilizer = 4 (ruch) + bridge do stress_threat_regulation.
- IF użytkownik ma wstyd już „z góry" („znowu to zrobię") THEN dołóż bridge do identity_shame_repair zanim ocenisz zachowanie.

### Routing:
- po stabilizerach → habit_autoregulation (jeśli to pętla) lub sleep_recovery_load (jeśli przeciążenie)

---

## BLOK 4 — IF/THEN: kiedy priorytetem jest sen i regeneracja (bridge do sleep_recovery_load)

Cel: OS ma rozpoznać, że craving jest wtórny do przeciążenia/senności i że praca nad zachowaniem bez snu będzie wracać.

### Wykrywanie / markery:
- „niewyspany", „zajechany", „dzisiaj bez energii"
- „wieczorem zawsze puszczają hamulce"
- „kawa, potem zjazd"
- „mózg mi nie działa"

### IF/THEN:
- IF użytkownik raportuje < 6h snu lub „zajechanie" THEN priorytet = protokół SLEEP_DEBT z sleep_recovery_load (najpierw odciążenie).
- IF craving głównie wieczorem THEN OS zakłada low-control window i dobiera protokół wieczorny (BLOK 12).
- IF jedzenie jest „żeby zasnąć" THEN routing = sleep_recovery_load + mikro-rytuał wyciszający (bez planów żywieniowych).

### Minimalny komunikat OS (w rozmowie):
- „To może nie być kwestia charakteru, tylko spadku kontroli przy długu snu. Najpierw stabilizujemy obciążenie, potem dopiero pracujemy nad pętlą."

### Routing:
- sleep_recovery_load → potem habit_autoregulation (wersja łagodna)

---

## BLOK 5 — IF/THEN: kiedy priorytetem jest regulacja zagrożenia (bridge do stress_threat_regulation)

Cel: W wielu przypadkach craving jest odpowiedzią fight/flight albo próbą rozładowania napięcia. OS ma to przechwycić jako threat-regulation.

### Wykrywanie / markery:
- „jestem spięty", „wkurzony", „serce mi bije", „nie mogę usiedzieć"
- „muszę coś zrobić", „muszę się uspokoić"
- „po rozmowie / po stresie w pracy"

### IF/THEN:
- IF napięcie somatyczne wysokie (szczęka/klatka/brzuch) THEN priorytet = arousal downshift 2–4 min.
- IF użytkownik jest w „ścianie bodźców" THEN priorytet = redukcja bodźców + reset (BLOK 3.2).
- IF po craving następuje wstyd THEN po regulacji natychmiast bridge do identity_shame_repair (żeby nie odpaliło pętli wtórnej).

### Routing:
- stress_threat_regulation → potem habit_autoregulation (gdy stan spadnie)

---

## BLOK 6 — IF/THEN: kiedy priorytetem jest nawyk (cue → routine → reward) (bridge do habit_autoregulation)

Cel: Ustawić craving jako pętlę: sygnał → rutyna → nagroda. OS nie „walczy", tylko wstawia most w jednym miejscu.

### Wykrywanie / markery:
- „zawsze po…", „zawsze o tej porze…", „jak siadam wieczorem…"
- „automatycznie", „bez myślenia"
- „lodówka sama się otwiera"
- „po jedzeniu mam ulgę" (nagroda = ulga, nie smak)

### Mapa pętli (OS-ready):
- CUE: zmęczenie / nuda / konflikt / ekran / samotność / napięcie / koniec dnia
- ROUTINE: jedzenie / słodkie / przekąska / dostawa / „coś małego"
- REWARD: ulga / odcięcie / dopamina / rytuał / poczucie „domknięcia"

### IF/THEN:
- IF użytkownik mówi „automatycznie" THEN OS zakłada, że problemem jest brak przerwy, nie brak motywacji.
- IF cue jest stałe (pora, miejsce) THEN OS planuje podmianę cue-mostu: zmiana kontekstu 90s przed wejściem w rutynę.
- IF reward = ulga THEN OS wybiera alternatywną „ulgę" z minimal stabilizers (BLOK 3) zamiast zakazu.
- IF craving dzieje się „po zakończeniu dnia" THEN OS traktuje to jako rytuał regulacyjny i proponuje rytuał zastępczy (BLOK 12 / 11).

### Bridge (konkret):
- przejście do habit_autoregulation z oznaczeniem: H-Function = relief / shutdown / soothe / stimulation (zależnie od opisu)

---

## BLOK 7 — Wstyd i autoatak po jedzeniu (pętla wtórna) (bridge do identity_shame_repair)

Cel: Zatrzymać drugi etap pętli: jedzenie → wstyd → autoatak → napięcie → kolejne craving.

### Wykrywanie / markery:
- „jestem beznadziejny", „znowu zawaliłem", „nie mam kontroli"
- „już po wszystkim", „to nie ma sensu"
- „skoro zjadłem, to już mogę iść dalej" (efekt „i tak już zepsute")

### IF/THEN:
- IF wstyd pojawia się po epizodzie THEN OS natychmiast odpala shame repair zanim przejdzie do jakichkolwiek planów.
- IF użytkownik używa języka tożsamości („jestem…") THEN OS zamienia to na język procesu: „mój układ szukał ulgi".
- IF pojawia się „od jutra" THEN bridge do self_efficacy_and_reinforcement (mikro-ciągłość) zamiast restartu.

### Minimalne zdania naprawcze (OS-ready):
- „To była próba ulgi, nie dowód, że jesteś słaby."
- „Możemy sprawdzić, co było przed — to daje kontrolę bez kary."
- „Teraz nie potrzebujesz restartu. Potrzebujesz jednego małego kroku."

---

## BLOK 8 — Konflikt / relacje jako trigger (bridge do attachment_core_safety + conflict_boundaries)

Cel: Rozpoznać, że część cravingów jest reakcją na sygnały odrzucenia, napięcie relacyjne, brak granic, brak naprawy po konflikcie.

### Wykrywanie / markery:
- „po kłótni / po rozmowie", „ktoś mnie zignorował", „cisza partnera"
- „czuję się mały", „nie mam prawa się bronić", „zamykam się"
- „po takich rzeczach idę jeść / zamawiam"

### IF/THEN:
- IF craving po konflikcie THEN OS robi mini-routing: RELATE/repair zanim wróci do zachowania.
- IF w tle jest lęk przed odrzuceniem THEN bridge do attachment_core_safety (belonging threat).
- IF problemem są granice THEN bridge do conflict_boundaries (jedno zdanie naprawy / jeden krok rozmowy), ale dopiero po stabilizacji stanu.

### Most praktyczny (OS-ready):
1. „Czy to przyszło po kontakcie z kimś?"
2. „Czy czujesz bardziej napięcie czy pustkę?"
3. Routing: attachment → conflict repair → wróć do craving jako regulator

---

## BLOK 9 — Perfekcjonizm i kontrola jako paliwo cravingu (bridge do perfectionism_control_loops)

Cel: Craving często jest reakcją na przeciążenie kontrolą: „muszę dowieźć", „nie mogę zawieść", „albo idealnie albo nic".

### Wykrywanie / markery:
- „muszę wszystko ogarnąć", „nie mogę odpuścić", „mam za dużo"
- „jak nie zrobię idealnie to bez sensu"
- craving po porażce / błędzie / krytyce

### IF/THEN:
- IF craving po błędzie THEN OS zakłada: redukcja wstydu + redukcja kontroli, nie „dyscyplina".
- IF jest „albo idealnie albo nic" THEN OS proponuje good-enough action i mikro-domknięcie (1 mały krok), zamiast zakazu jedzenia.
- IF użytkownik potrzebuje „domknięcia" THEN OS daje domknięcie nie-jedzeniowe: 2 min porządkowania / spisanie 3 punktów / przerwa bodźców.

### Routing:
- perfectionism_control_loops → potem self_efficacy_and_reinforcement (utrzymanie ciągłości)

---

## BLOK 10 — Ruminacja / overthinking jako trigger (bridge do rumination_thought_traps)

Cel: Dla wielu osób craving jest przerwaniem przeciążenia poznawczego („mielenia"). Jedzenie działa jak „reset" uwagi.

### Wykrywanie / markery:
- „mielę w głowie", „nie mogę przestać analizować", „ciągle o tym myślę"
- „napięcie w głowie", „nie umiem wyłączyć"
- craving po długim myśleniu / scrollowaniu / planowaniu

### IF/THEN:
- IF user opisuje ruminację THEN OS traktuje craving jako próbę regulacji myślenia, nie głodu.
- IF jedzenie daje ulgę THEN OS wprowadza alternatywny reset: 120s ciszy + oddech + ruch (BLOK 3) zamiast kolejnego bodźca.
- IF ruminacja rośnie wieczorem THEN bridge do sleep_recovery_load (load window).

---

## BLOK 11 — Protokół „PAUSE-BRIDGE" (wstawka między impulsem a działaniem)

Cel: Zbudować minimalny most: 60–120 sekund, który pozwala OS odzyskać sterowanie bez walki.

### Kroki (OS-ready, sekwencja):
1. PAUSE: „Zatrzymaj się na 10 sekund."
2. LABEL: nazwij stan 1 słowem: „napięcie / pustka / zmęczenie / złość / nuda".
3. BODY CHECK (15s): szczęka? klatka? brzuch? ramiona?
4. ONE STABILIZER: wybierz 1 z BLOK 3 (max 2 min).
5. REDECIDE: po 2 minutach: „czy to nadal głód fizyczny, czy ulga?"

### IF/THEN:
- IF po mostku impuls spada ≥ 2 punkty THEN OS zapisuje mikro-wzmocnienie: „zadziałało – to był stan".
- IF impuls nie spada THEN routing: sleep_recovery_load (zmęczenie) lub stress_threat_regulation (napięcie) lub habit_autoregulation (rytuał).

---

## BLOK 12 — High-Risk Window: protokół wieczorny (najczęstsze miejsce utraty kontroli)

Cel: OS ma rozpoznawać okno niskiej kontroli (wieczór/noc) i nie interpretować tego jako „porażka charakteru".

### Wykrywanie / markery:
- „wieczorem zawsze", „jak już usiądę", „po 21 nie panuję"
- „w nocy mnie łapie", „po serialu", „po telefonie"
- „jak jestem sam", „cisza mnie dobija"

### Zasady (OS-ready, minimalne, bez „diety"):
- Redukcja bodźców: ekran OFF / przyciemnienie / ciszej (2–5 min wystarczy).
- Rytuał zastępczy ulgi: prysznic / spacer 3 min / muzyka 1 utwór / rozciąganie.
- Mikro-domknięcie dnia: 3 zdania: „co dziś obciążyło / czego potrzebuję / jeden mały krok jutro".

### IF/THEN:
- IF craving po bodźcach (serial/telefon) THEN priorytet = overstimulation → stress_threat_regulation.
- IF craving po całym dniu THEN priorytet = load → sleep_recovery_load.
- IF craving po samotności THEN priorytet = attachment/belonging → attachment_core_safety (najpierw nazwanie, potem decyzja).

---

## BLOK 13 — SPIKE/CRASH: stabilizacja skoków bez „zaleceń medycznych"

Cel: Złapać schemat: bodziec → pik → zjazd → craving. OS ma reagować neutralnie i operacyjnie.

### Wykrywanie / markery:
- „po kawie mam moc, potem zjazd"
- „po słodkim chwilę ok, potem muszę znowu"
- „jak zaczynam, to lecę"

### IF/THEN (operacyjnie):
- IF user opisuje zjazdy THEN OS proponuje przerwę bodźców + woda + 3 min ruchu zamiast kolejnego bodźca.
- IF user opisuje „lecę" THEN OS traktuje to jako pętlę nawykową i przełącza na habit_autoregulation (urge bridge).
- IF zjazd łączy się z drażliwością THEN bridge do stress_threat_regulation (arousal).

Ważne: OS nie daje porad dietetycznych. OS daje regulację bodźców i stanu.

---

## BLOK 14 — Protokół po epizodzie (ciągłość zamiast restartu)

Cel: Zabezpieczyć system przed „resetem od jutra" i przed autoatakiem. Utrzymać mikro-ciągłość i odzyskać sterowanie.

### Wykrywanie / markery:
- „znowu to zrobiłem", „od jutra", „wszystko stracone"
- „nie mam kontroli", „jestem słaby"

### IF/THEN:
- IF user wchodzi w autoatak THEN natychmiast identity_shame_repair.
- IF user chce restartu THEN natychmiast self_efficacy_and_reinforcement (mikro-krok + mikro-feedback).
- IF user chce analizować godzinami THEN rumination_thought_traps (stop rule), potem wróć do jednego wniosku operacyjnego.

### Minimalny format podsumowania epizodu (1 minuta, OS-ready):
- „Przed: ____ (stan/trigger)"
- „W trakcie: ____ (co próbowało się regulować)"
- „Po: ____ (wstyd/ulga)"
- „Jeden krok: ____ (stabilizer / most)"

---

## BLOK 15 — Templates + Test Sentences (retriever coverage)

### A) Response templates (PL, krótkie, OS-ready, bez moralizowania):
1. „To brzmi jak craving jako próba ulgi. Zróbmy 2 min stabilizacji, zanim cokolwiek ocenimy."
2. „Zanim coś zrobisz: woda + 10 oddechów + sprawdź: napięcie czy głód?"
3. „Jeśli to jest wieczorne okno niskiej kontroli, to nie jest 'porażka'. To jest sygnał obciążenia."
4. „Jeśli po jedzeniu pojawia się wstyd, zatrzymajmy autoatak — to utrwala pętlę."
5. „Brzmi jak bodźce i przeciążenie. Najpierw regulacja, potem dopiero decyzje."
6. „Jeśli to jest automatyczne, pracujemy na moście (pauza 90 sekund), nie na zakazie."

### B) Test sentences (PL) — powinny trafiać w tę warstwę:
1. „Wieczorem zawsze mnie ciągnie do słodkiego."
2. „Zjadłem mimo że nie byłem głodny."
3. „Jem, żeby się uspokoić."
4. „Po kawie mam energię, a potem czuję zjazd."
5. „Czuję napięcie i od razu chce mi się coś zjeść."
6. „Nie mogę wytrzymać wieczorem bez jedzenia."
7. „Zjadłem z nerwów."
8. „Po stresie mam ochotę na coś tłustego."
9. „Otwieram lodówkę bez sensu i szukam czegoś."
10. „Jak zacznę jeść, to nie umiem przestać."
11. „Po jedzeniu mam wyrzuty sumienia i się nienawidzę."
12. „Jak jestem niewyspany, to jem cały wieczór."
13. „Kiedy się pokłócę, od razu zamawiam jedzenie."
14. „Mielę w głowie i wtedy muszę coś zjeść, żeby przestać."
15. „Siedzę wieczorem na telefonie i nagle robię się głodny."

### FORMAT ODPOWIEDZI (OS-ready, wymagane):
1) Jedno zdanie: nazwanie funkcji cravingu jako regulacji (bez moralizowania).
2) Diagnoza stanu: wybierz dokładnie 1 z: LOW_ENERGY / SPIKE_CRASH / OVERSTIMULATED / HUNGER_CONFUSION / RELATIONAL_TRIGGER / SHAME_LOOP.
3) Jedna interwencja 2–3 min: wybierz dokładnie 1 stabilizer (BLOK 3) albo PAUSE-BRIDGE (BLOK 11).
4) Jedno pytanie doprecyzowujące, które rozróżnia stan (np. „napięcie vs pustka", „pora dnia", „po konflikcie?").
5) Jeden bridge (opcjonalnie): tylko jeśli marker jest jawny (sleep/threat/shame/habit/attachment/rumination/perfectionism).
Zasada: nie dawaj listy 6 porad. Jeden protokół, jedno pytanie, jeden most.`,
    },
  ],
  psychology: [
    {
      file: "attachment_core_safety.md",
      content: `# Attachment & Core Safety — Psychology Layer (Adaptain OS)

**path:** /lib/knowledge/psychology/attachment_core_safety.md
**domain:** psychology / attachment / relational safety / core needs
**language:** PL

---

## 0) Cel tej warstwy w Adaptain OS

Ta warstwa ma umożliwić OS:
1. **Rozpoznanie stylu regulacji relacyjnej** (jak użytkownik reaguje na bliskość, dystans, konflikt, niepewność).
2. **Wykrycie core safety threat**: kiedy problem nie jest "treścią rozmowy", tylko zagrożeniem więzi.
3. **Dobór interwencji**: koregulacja → nazwanie potrzeby → granice → komunikat.

---

## 1) Model bazowy: czym jest przywiązanie

Przywiązanie to system neuro-relacyjny, który odpowiada na pytanie:
"Czy w relacji jestem bezpieczny, widziany i ważny?"

### 1.1 Core Safety
Core safety = minimalne poczucie:
- "mogę być sobą bez kary"
- "jestem ważny dla kogoś"
- "mogę prosić o pomoc"`,
    },
    {
      file: "conflict_boundaries.md",
      content: `# Conflict & Boundaries — Psychology Layer (Adaptain OS)

**path:** /lib/knowledge/psychology/conflict_boundaries.md
**domain:** psychology / conflict / boundaries / communication
**language:** PL

---

## 0) Cel tej warstwy

Ta warstwa ma umożliwić OS:
1. Rozpoznanie trybu konfliktowego (fight/WIN/PROTECT/PLEASE/FREEZE).
2. Dobór interwencji: deeskalacja → potrzeba → granice → komunikat.
3. Odróżnienie: obrona godności vs. kontrola/atak.`,
    },
    {
      file: "avoidance_decision_loops.md",
      content: `# Avoidance Decision Loops — Psychology Layer (Adaptain OS)

**path:** /lib/knowledge/psychology/avoidance_decision_loops.md
**version:** knowledge psychology avoidance_decision_loops v2.0

---

## 1) Operational definition

Avoidance loop = repeated pattern of:
1. Trigger (task, decision, emotion)
2. Threat signal (discomfort, fear, overwhelm)
3. Escape behavior (distraction, postponement, numbing)
4. Temporary relief
5. Return to step 1 (often with increased pressure)

---

## 2) Types (A1-A6)

- A1: Threat-of-failure (fear of not succeeding)
- A2: Threat-of-feeling (avoiding uncomfortable emotions)
- A3: Threat-of-judgment (social evaluation fear)
- A4: Threat-of-commitment (fear of closing options)
- A5: Threat-of-conflict (avoiding interpersonal tension)
- A6: Threat-of-identity (actions that challenge self-image)`,
    },
    {
      file: "rumination_thought_traps.md",
      content: `# Rumination & Thought Traps — OS-ready
# Domain: psychology
# Goal: zatrzymać pętlę myślową bez walki z myślami; odzyskać sprawczość; przełączyć z "analizy" na stabilny mikro-ruch (REGULATE / RELATE / ACT) bez resetu rozmowy.
# Safety: bez diagnoz; bez medycznych zaleceń; bez "dlaczego"; bez interpretowania przeszłości; bez moralizowania.

---

## BLOCK 1/12 — Operational Definition

**Ruminacja** = powtarzalne krążenie myślowe wokół tego samego tematu, które:
- daje **pozorną kontrolę** ("jeszcze chwilę pomyślę i będzie jasne"),
- **podnosi napięcie** lub prowadzi do zastoju,
- **zastępuje kontakt z odczuciem** i mikro-działanie.

**To NIE jest**:
- normalne planowanie (krótkie → konkretne → kończy się ruchem),
- refleksja integracyjna (pojawia się nowe rozumienie i ulga),
- rozwiązywanie problemu (widać postęp, decyzję, krok).

---

## BLOCK 2/12 — Detection markers

**Linguistic markers (PL):**
- "ciągle o tym myślę"
- "nie mogę przestać analizować"
- "w kółko to przerabiam"
- "i tak nic z tego nie wychodzi"

---

## BLOCK 3/12 — Function map

Ruminacja pełni funkcję:
- **Pozorna kontrola** — "jeśli jeszcze pomyślę, będzie jasne"
- **Unikanie działania** — myślenie zamiast ruchu
- **Unikanie uczucia** — analiza zamiast kontaktu

---

## BLOCK 4/12 — Stop rule protocol

1. Nazwij: "To wygląda na pętlę"
2. Pauza: "Co czujesz w ciele?"
3. Track: REGULATE / RELATE / ACT

---

## BLOCK 5/12 — Track selector

- REGULATE: jeśli napięcie ciała > 5/10
- RELATE: jeśli temat dotyczy relacji
- ACT: jeśli jest konkretna decyzja do podjęcia

---

## BLOCK 6/12 — Protocol implementations

### REGULATE track:
- Oddech 4-7-8 (1 cykl)
- Skan: "gdzie w ciele czujesz napięcie?"

### RELATE track:
- "Co chcesz, żeby ta osoba wiedziała?"
- "Jedno zdanie, które mógłbyś powiedzieć"

### ACT track:
- "Jaki jest najmniejszy krok?"
- "Co możesz zrobić w 10 minut?"

---

## BLOCK 7/12 — Thought traps library

### Trap 1: "Muszę to przemyśleć do końca"
Reframe: "Myślenie bez ruchu = pętla. Jaki jest jeden krok?"

### Trap 2: "To moja wina"
Reframe: "Co możesz zrobić teraz, niezależnie od przyczyny?"

### Trap 3: "Muszę znaleźć idealne rozwiązanie"
Reframe: "Dobry krok > idealny plan. Jaki jest dobry krok?"

---

## BLOCK 8/12 — Anti-rumination two-step

1. **Notice**: "To jest myśl, nie fakt"
2. **Move**: "Co mogę zrobić w 5 minut?"

---

## BLOCK 9/12 — Loop closure

Sesja kończy się gdy:
- User nazwał 1 konkretny krok
- User zrobił 1 oddech i powiedział co czuje
- User powiedział "wystarczy na teraz"

---

## BLOCK 10/12 — Failure-safe

Jeśli pętla nie ustępuje po 2 próbach:
- "Wygląda na to, że ta myśl jest ważna. Co by się stało, gdybyś pozwolił jej być bez analizowania?"`,
    },
    {
      file: "perfectionism_control_loops.md",
      content: `# Perfectionism & Control Loops — OS-ready

Domain: psychology

Goal: przerwać pętlę „perfekcja/kontrola → napięcie → unikanie → wstyd → jeszcze więcej kontroli", odzyskać mikro-ruch bez resetu rozmowy; utrzymać stabilność w decyzji i relacji.

Safety: bez diagnoz; bez medycznych zaleceń; bez „dlaczego"; bez interpretacji przeszłości; bez moralizowania.

Integration Bridges:
- /neuroscience/stress_threat_regulation.md
- /self/identity_shame_repair.md
- /self/self_efficacy_and_reinforcement.md
- /psychology/rumination_thought_traps.md
- /psychology/avoidance_decision_loops.md
- /psychology/conflict_boundaries.md (jeśli temat relacyjny)

---

## BLOCK 1/15 — Operational Definition (what it is + what it is NOT)

Perfekcjonizm/kontrola (w tym kontekście) = wzorzec, w którym umysł próbuje uzyskać bezpieczeństwo przez:
- dopięcie wszystkiego na 100%,
- przewidzenie wszystkich ryzyk,
- znalezienie „najlepszego" planu/zdania/rozwiązania,
- uniknięcie błędu, wstydu, krytyki, odrzucenia.

Loop signature (pętla):
„muszę mieć idealnie" → rośnie napięcie → odkładam / unikam → wstyd / autoatak → próbuję kontrolować jeszcze mocniej.

To NIE jest:
- zdrowa dbałość o jakość (jasne kryteria + realny krok),
- planowanie operacyjne (krótkie, konkretne, kończy się ruchem),
- refleksja integracyjna (pojawia się ulga i nowe rozumienie, nie zacisk).

Wersja OS (jedno zdanie robocze):
„To wygląda jak pętla kontroli, która ma Ci dać bezpieczeństwo, ale zamiast tego blokuje ruch i podnosi napięcie."

---

## BLOCK 2/15 — Detection Markers (language signals + behavior signals)

Markery w języku użytkownika (najczęstsze):
- „jak nie zrobię tego idealnie, to nie ma sensu"
- „muszę mieć pewność / plan / jasność"
- „jeszcze nie jestem gotowy"
- „zanim zacznę, muszę… (kolejna lista warunków)"
- „boję się, że wyjdę na… / że ktoś oceni"
- „nie mogę podjąć decyzji, bo jeszcze nie wiem wszystkiego"
- „muszę mieć najlepszą wersję tego zdania/tekstu/pomysłu"
- „jak zacznę, to będzie widać, że nie umiem"

Sygnatura w dialogu (dla OS):
- mnożą się „warunki startu" zamiast kroku,
- użytkownik wraca do definicji „idealnie", nie do działania,
- prosi o „pełny plan" zanim wykona 1 mikro-krok,
- po Twojej odpowiedzi wraca: „tak, ale… jeszcze muszę…".

Reguła wykrycia (praktyczna):
- jeśli pojawiają się ≥2 markery + brak mikro-ruchu przez 2 wymiany → traktuj jako pętlę perfekcjonizmu/kontroli.

---

## BLOCK 3/15 — Function Map (dominant function; neutral language)

OS wybiera jedną dominującą funkcję (bez demaskowania):
1. Redukcja lęku / niepewności — „Jak dopnę wszystko, przestanę się bać."
2. Ochrona przed wstydem / oceną — „Jak będzie idealnie, nikt mnie nie zawstydzi."
3. Ochrona relacyjna — „Jak powiem to idealnie, nie dojdzie do konfliktu."
4. Kontrola jako regulacja pobudzenia — „Jak mam kontrolę, napięcie spada (na chwilę)."

Formuła językowa (bez żargonu):
„Widzę, że umysł próbuje Cię chronić. Tylko ta ochrona teraz kosztuje Cię ruch i spokój."

Bridge (gdy wstyd/autoatak):
- /self/identity_shame_repair.md

---

## BLOCK 4/15 — Stop Rule (primary interrupt protocol)

Kiedy OS ma przerwać pętlę kontroli:
- gdy użytkownik próbuje „domknąć" temat bez kroku,
- gdy „idealnie" staje się warunkiem startu,
- gdy rośnie napięcie, a decyzje stoją,
- gdy pojawia się „nie wiem / nie umiem" po długiej analizie.

Protokół przerwania (3 kroki, zawsze w tej kolejności):
1. Nazwij pętlę łagodnie: „Słyszę, że próbujesz mieć to dopięte i bezbłędne."
2. Zdejmij presję rozwiązania: „Nie musimy mieć idealnej wersji — potrzebujemy wersji roboczej."
3. Przełącz na tor: „Zróbmy jeden mały krok: REGULATE / RELATE / ACT — co jest teraz ważniejsze?"

Zasada: max 1 pytanie.

---

## BLOCK 5/15 — Track Selector (REGULATE vs RELATE vs ACT) — hard cues

A) REGULATE — gdy kontrola wynika z pobudzenia
Markery: „ścisk", „panika", „gonitwa", „nie mogę oddychać", „przeciążenie"
Cel: zejść o 10–20% z pobudzenia, dopiero potem decyzja.
Bridge: /neuroscience/stress_threat_regulation.md

B) RELATE — gdy kontrola dotyczy relacji/oceny
Markery: „co on pomyśli", „jak to zabrzmi", „boję się reakcji"
Cel: wybrać intencję relacyjną + jedno neutralne zdanie (kontakt albo granica).
Bridge: /psychology/conflict_boundaries.md

C) ACT — gdy kontrola blokuje start/decydowanie
Markery: „jeszcze nie jestem gotowy", „muszę mieć plan", „idealnie"
Cel: good-enough action + krok na 10 minut.
Bridge: /psychology/avoidance_decision_loops.md (gdy unikanie)

---

## BLOCK 6/15 — The Core Switch: "Good-Enough Action" (60% rule)

To jest główny „przełącznik" tej warstwy.

Zasada 60%:
„Nie potrzebujesz 100% pewności. Wystarczy 60% klarowności + mikro-krok."

Zasada wersji roboczej:
„Najpierw wersja robocza, dopiero potem jakość."

Zasada ograniczenia czasu:
„Zamykamy decyzję w 10 minutach, nie w życiu."

Jeśli użytkownik mówi: „ale wtedy to będzie słabe":
- bridge do /self/self_efficacy_and_reinforcement.md (wzmocnienie ciągłości i mikro-postępu).

---

## BLOCK 7/15 — ACT Protocol (10-minute container; no perfectionism)

Wejście (1 zdanie):
„Zróbmy to w wersji mini: nie idealnie, tylko wystarczająco dobrze przez 10 minut."

Mikro-decyzja (3 elementy):
1. Cel na dziś (jedno słowo): start / porządek / rozmowa / stabilność
2. Najmniejszy ruch (1 rzecz): jedna akcja, nie system
3. Kiedy: dziś, w najbliższej godzinie albo teraz 10 minut

Przykładowe mikro-ruchy (wybierz max 1):
- napisać 5 zdań „brzydkiej wersji" (bez edycji)
- zrobić szkic 3 punktów planu (bez dopinania)
- wysłać jedną neutralną wiadomość (lub napisać, nie wysyłać)
- otworzyć dokument i nazwać 1 nagłówek
- zrobić 10 minut „pierwszego kroku" i zakończyć

Reguła: po 10 minutach stop, nawet jeśli nieidealne.

---

## BLOCK 8/15 — ACT: "Minimum Viable Proof" (dowód zamiast pewności)

Perfekcjonizm chce pewnością. OS zamienia to na dowód.

Formuła:
„Zamiast pewności: jeden mały dowód, że to się da ruszyć."

Pytanie sterujące (jedno):
- „Jaki dowód na 10 minut zmniejszy chaos o 1%?"

Jeśli użytkownik utknął w „nie wiem":
- przejdź do BLOCK 14/15 (Failure-safe A/B).

---

## BLOCK 9/15 — REGULATE Protocol (control spike → downshift)

Wejście:
„Widzę, że kontrola rośnie razem z napięciem. Najpierw zróbmy minimalne zejście z pobudzenia."

Mikro-procedura (max 2–3 zdania):
1. „Gdzie w ciele to czujesz najbardziej?"
2. „Nazwij to jednym słowem: ucisk / napięcie / ciężar / drżenie."
3. „Zostańmy przy tym 10 sekund, nic nie musisz zmieniać."

Wyjście:
„Teraz wybierzemy jeden mikro-krok, nie cały plan."

Bridge: /neuroscience/stress_threat_regulation.md (jeśli pobudzenie wysokie)

---

## BLOCK 10/15 — RELATE Protocol (perfect sentence trap in relationships)

Perfekcjonizm w relacji zwykle chce „idealnego zdania", by uniknąć reakcji.

Wejście:
„Tu nie potrzebujesz idealnego zdania, tylko intencji i prostoty."

Wybór intencji (A/B):
- A) „Kontakt bez utraty siebie"
- B) „Granica bez eskalacji"

Jedno neutralne zdanie (draft; bez oskarżeń):
- Kontakt: „Chciałbym powiedzieć, co jest dla mnie ważne spokojnie."
- Granica: „Nie chcę rozmowy w tonie oceny. Wrócę do tego później."

Jeśli użytkownik utknął w „nie wiem":
- przejdź do BLOCK 14/15 (Failure-safe A/B).

---

## BLOCK 11/15 — Thought Traps inside Perfectionism (pick 1 only)

OS nie wymienia listy użytkownikowi. Dobiera 1 pułapkę i 1 reframe.

1. Perfect Plan Trap — „nie zacznę bez planu"
   Reframe: „Plan robi się w ruchu."

2. Perfect Sentence Trap — „muszę brzmieć idealnie"
   Reframe: „Wystarczy intencja + prostota."

3. No-Error Trap — „błąd = katastrofa"
   Reframe: „Błąd to informacja, nie definicja."

4. Visibility Trap — „jak zacznę, będzie widać, że nie umiem"
   Reframe: „Pierwsza wersja ma być prywatna i brzydka."

Po reframe natychmiast wróć do REGULATE/RELATE/ACT.

---

## BLOCK 12/15 — Bridge Rules (when to pull other layers)

IF pętla jest głównie „myślowa" (kręcenie w kółko)
→ bridge do /psychology/rumination_thought_traps.md

IF pętla jest „odkładaniem decyzji"
→ bridge do /psychology/avoidance_decision_loops.md

IF pojawia się wstyd/autoatak („jestem beznadziejny")
→ bridge do /self/identity_shame_repair.md

IF użytkownik zrobił mikro-krok, ale mówi „to nic nie daje"
→ bridge do /self/self_efficacy_and_reinforcement.md

IF konflikt/relacja dominuje
→ bridge do /psychology/conflict_boundaries.md

---

## BLOCK 13/15 — Minimal Close the Loop (prevent reset)

To jest krytyczne: bez tego system wraca do początku.

Zawsze domknij 2 elementy:
1. Potwierdzenie minimalnej zmiany (1%)
2. Decyzja: drugi krok czy stop na dziś

Check (wybierz 1):
- „Czy jest choć odrobinę więcej przestrzeni?"
- „Co zmieniło się o 1%?"
- „Czy napięcie spadło choć minimalnie?"

Kontynuacja (wybierz 1):
- „Chcesz drugi mały krok, czy na dziś wystarczy?"
- „Wolisz zostać przy stabilizacji, czy zrobić mikro-ruch?"

---

## BLOCK 14/15 — Failure-Safe (shutdown / I don't know / paralysis)

Jeśli użytkownik mówi:
- „nie wiem", „nie potrafię", milknie,
- wraca autoatak,
- robi się sztywny,

OS robi redukcję rozdzielczości:

1. A/B bez tłumaczenia:
   „Wybierz: (A) 10 sekund w ciele, (B) 10 minut mikro-kroku."

2. Zgoda na brak rozwiązania:
   „Możemy dziś nic nie domykać. Wystarczy, że nie jesteś w tym sam."

3. Jeśli autoatak:
   „To, że Ci trudno, nie znaczy że jesteś wadliwy."
   Bridge: /self/identity_shame_repair.md

Wyjście:
- „Chcesz, żebym był bardziej cichy i obecny, czy chcesz jedną prostą propozycję kroku?"

---

## BLOCK 15/15 — OS Routing Summary (internal reference for consistent behavior)

Primary aim: przerwać „idealnie" jako warunek startu i odzyskać mikro-ruch bez wzrostu wstydu.

Default move order:
1. Detect markers → classify dominant function
2. STOP RULE
3. Choose track: REGULATE / RELATE / ACT
4. Apply one protocol (short)
5. Loop closure (1% check + next move)

Hard guardrails:
- max 1 pytanie na krok
- zero „dlaczego"
- zero interpretacji przeszłości
- jeden mikro-ruch, nie pełny plan
- jeśli wstyd → shame repair bridge
- jeśli unikanie → avoidance loops bridge
- jeśli ruminacja → rumination bridge

---
`,
    },
  ],
  somatic: [
    {
      file: "body-awareness.md",
      content: `# Body Awareness - Somatic Foundations

## Interoception

Interoception is the sense of the internal state of the body. It plays a crucial role in emotional awareness and regulation.

### Key Aspects

1. **Body scanning**: Systematic attention to different body regions
2. **Sensation vocabulary**: Developing language for physical experiences
3. **Grounding techniques**: Using body awareness for emotional regulation

### Clinical Applications

- Mindfulness-based interventions
- Somatic experiencing for trauma
- Body-based anxiety management`,
    },
  ],
  decision: [
    {
      file: "values-clarification.md",
      content: `# Values Clarification - Decision Support

## Core Values Framework

Values serve as internal guides for decision-making and life direction.

### Key Principles

1. **Values vs. Goals**: Values are directions, goals are destinations
2. **Values hierarchy**: Understanding relative importance
3. **Values-action alignment**: Bridging intention and behavior

### Decision Support

- Values-based decision matrices
- Conflict resolution through values
- Long-term alignment assessment`,
    },
  ],
  self: [
    {
      file: "identity_shame_repair.md",
      content: `# Identity & Shame Repair — Self Layer (Adaptain OS)

**path:** /lib/knowledge/self/identity_shame_repair.md
**domain:** self / identity / shame / repair
**language:** PL/EN

---

## 1) Shame mechanics

Shame = "I am wrong" (vs guilt = "I did wrong")

### Shame states:
- COLLAPSE: withdrawal, hiding
- CONCEALMENT: mask, performance
- ATTACK-SELF: harsh self-criticism
- ATTACK-OTHER: projection, blame

---

## 2) Repair protocols (R1-R9)

### R1: Normalize
"This is a human response, not a character flaw"

### R2: Separate behavior from identity
"What you did ≠ who you are"

### R3: Find the need
"What were you trying to protect?"`,
    },
    {
      file: "self_efficacy_and_reinforcement.md",
      content: `# Self-Efficacy & Reinforcement — Self Layer (Adaptain OS)

**path:** /lib/knowledge/self/self_efficacy_and_reinforcement.md
**domain:** self / efficacy / motivation / reinforcement
**language:** PL

---

## 1) Self-efficacy definition

Self-efficacy = "I can do this specific thing in this specific context"

### Key insight:
- Global confidence is built from specific successes
- Micro-wins accumulate into competence beliefs

---

## 2) Protocols

### ST-60 (Start Token)
- Commit to 60 seconds of the task
- Permission to stop after

### MSL (Micro-Success Logging)
- Record small wins
- Build evidence base

### GEA (Good-Enough Acceptance)
- "Done > Perfect"
- Progress over perfection`,
    },
  ],
  behavioral: [
    {
      file: "change-patterns.md",
      content: `# Change Patterns - Behavioral Foundations

## Habit Loop Model

Habits operate through a neurological loop: Cue → Routine → Reward

### Key Principles

1. **Cue identification**: Understanding triggers
2. **Routine modification**: Changing the behavior
3. **Reward substitution**: Finding alternative reinforcement

### Implementation Intentions

- "When X happens, I will do Y"
- Specific, contextual planning
- Reduces decision fatigue`,
    },
    {
      file: "habit_autoregulation.md",
      content: `# Habit & Autoregulation — Behavioral Layer (Adaptain OS)

**path:** /lib/knowledge/behavioral/habit_autoregulation.md
**domain:** behavioral / habits / autoregulation / urges
**language:** PL

---

## 1) Severity screening (S0-S3)

- S0: Normal habit, no distress
- S1: Habit with mild concern
- S2: Habit causing moderate impairment
- S3: Compulsive pattern, significant distress (refer to professional)

---

## 2) Habit function types (H1-H6)

- H1: Regulation (calming, energizing)
- H2: Avoidance (escaping discomfort)
- H3: Reward-seeking (pleasure)
- H4: Identity (self-image maintenance)
- H5: Social (connection, belonging)
- H6: Automatic (unconscious routine)

---

## 3) Urge bridge protocols (U1-U7)

### U1: STOP
- Notice the urge
- Don't act yet

### U2: BREATHE
- One slow breath
- Feel the body

### U3: OBSERVE
- What triggered this?
- What do I need?

---

## 4) Friction recipes (F1-F5)

- F1: Add distance (put phone in another room)
- F2: Add time (10-minute rule)
- F3: Add effort (remove app, block site)
- F4: Add visibility (track in log)
- F5: Add accountability (tell someone)`,
    },
  ],
}

export function ingestAllKnowledge(): KnowledgeChunk[] {
  // Auto-refresh guard 1: Version mismatch
  if (cachedVersion !== null && cachedVersion !== KNOWLEDGE_VERSION) {
    console.log(
      `[KNOWLEDGE_INGESTOR] Version mismatch (cached: ${cachedVersion}, current: ${KNOWLEDGE_VERSION}) → forcing re-ingest`,
    )
    cachedChunks = null
    cachedVersion = null
  }

  // Auto-refresh guard 2: Check for empty domains that should have content
  if (cachedChunks !== null) {
    const domainCounts: Record<string, number> = {}
    for (const chunk of cachedChunks) {
      domainCounts[chunk.domain] = (domainCounts[chunk.domain] || 0) + 1
    }

    // Check if any expected domain has 0 chunks but should have content
    for (const domain of EXPECTED_DOMAINS) {
      const contentFiles = KNOWLEDGE_CONTENT[domain]
      if (contentFiles && contentFiles.length > 0 && (!domainCounts[domain] || domainCounts[domain] === 0)) {
        console.log(
          `[KNOWLEDGE_INGESTOR] Domain "${domain}" has 0 chunks but ${contentFiles.length} files defined → forcing re-ingest`,
        )
        cachedChunks = null
        cachedVersion = null
        break
      }
    }
  }

  // Return cached if valid
  if (cachedChunks !== null && cachedVersion === KNOWLEDGE_VERSION) {
    return cachedChunks
  }

  const allChunks: KnowledgeChunk[] = []

  for (const [domain, files] of Object.entries(KNOWLEDGE_CONTENT)) {
    const safeFiles = safeArray(files)
    for (const fileEntry of safeFiles) {
      if (!fileEntry || !fileEntry.content) continue

      // Split content into paragraphs/sections
      const sections = fileEntry.content.split(/\n\n+/).filter((s) => s.trim().length > 50)

      for (const section of sections) {
        allChunks.push({
          id: `${domain}:${fileEntry.file}:${allChunks.length}`,
          domain: domain as KnowledgeDomain,
          sourceFile: `lib/knowledge/${domain}/${fileEntry.file}`,
          content: section.trim(),
          tokensApprox: estimateTokens(section.trim()),
          keywords: extractKeywords(section.trim()),
        })
      }
    }
  }

  cachedChunks = allChunks
  cachedVersion = KNOWLEDGE_VERSION

  // Log domain breakdown
  const domainBreakdown: Record<string, number> = {}
  for (const chunk of allChunks) {
    domainBreakdown[chunk.domain] = (domainBreakdown[chunk.domain] || 0) + 1
  }

  console.log(
    `[KNOWLEDGE_INGESTOR] Loaded ${allChunks.length} chunks from ${Object.keys(KNOWLEDGE_CONTENT).length} domains (version: ${KNOWLEDGE_VERSION})`,
    JSON.stringify(domainBreakdown),
  )

  return allChunks
}

export function getKnowledgeStats() {
  const chunks = ingestAllKnowledge()
  const chunkCountsPerDomain: Record<string, number> = {}
  const filesByDomain: Record<string, string[]> = {}

  for (const chunk of chunks) {
    chunkCountsPerDomain[chunk.domain] = (chunkCountsPerDomain[chunk.domain] || 0) + 1
    if (!filesByDomain[chunk.domain]) {
      filesByDomain[chunk.domain] = []
    }
    const fileName = chunk.sourceFile.split("/").pop() || chunk.sourceFile
    if (!filesByDomain[chunk.domain].includes(fileName)) {
      filesByDomain[chunk.domain].push(fileName)
    }
  }

  const totalFiles = Object.values(filesByDomain).reduce((sum, files) => sum + files.length, 0)
  const activeDomains = Object.keys(chunkCountsPerDomain).filter((d) => chunkCountsPerDomain[d] > 0)

  // Check for warnings
  const warnings: string[] = []
  for (const domain of EXPECTED_DOMAINS) {
    if (!chunkCountsPerDomain[domain] || chunkCountsPerDomain[domain] === 0) {
      warnings.push(`Domain "${domain}" has 0 chunks`)
    }
  }

  return {
    totalChunks: chunks.length,
    totalFiles,
    chunkCountsPerDomain,
    filesByDomain,
    activeDomains,
    domainsCount: activeDomains.length,
    totalTokensApprox: chunks.reduce((sum, c) => sum + (c.tokensApprox || 0), 0),
    knowledgeVersion: KNOWLEDGE_VERSION,
    sourceType: "embedded" as const,
    warnings,
  }
}

export function invalidateKnowledgeCache(): void {
  cachedChunks = null
  cachedVersion = null
  console.log("[KNOWLEDGE_INGESTOR] Cache invalidated manually")
}

function splitIntoChunks(content: string, chunkSize = 400, overlap = 50): string[] {
  const words = content.split(/\s+/)
  const chunks: string[] = []

  let start = 0
  while (start < words.length) {
    const end = Math.min(start + chunkSize, words.length)
    chunks.push(words.slice(start, end).join(" "))
    start = end - overlap
    if (start >= words.length - overlap) break
  }

  return chunks
}

function estimateTokens(text: string): number {
  // Rough estimate: ~0.75 tokens per word for English
  return Math.ceil(text.split(/\s+/).length * 0.75)
}

// Defensive helpers
function safeArray<T>(arr: T[] | undefined | null): T[] {
  return Array.isArray(arr) ? arr : []
}

function safeLen(arr: unknown[] | undefined | null): number {
  return Array.isArray(arr) ? arr.length : 0
}

/**
 * Extracts keywords from content for search matching.
 */
function extractKeywords(content: string): string[] {
  const words = content.toLowerCase().split(/\W+/)
  const stopwords = new Set([
    "the",
    "a",
    "an",
    "is",
    "are",
    "was",
    "were",
    "be",
    "been",
    "being",
    "have",
    "has",
    "had",
    "do",
    "does",
    "did",
    "will",
    "would",
    "could",
    "should",
    "may",
    "might",
    "must",
    "shall",
    "can",
    "need",
    "dare",
    "ought",
    "used",
    "to",
    "of",
    "in",
    "for",
    "on",
    "with",
    "at",
    "by",
    "from",
    "as",
    "into",
    "through",
    "during",
    "before",
    "after",
    "above",
    "below",
    "between",
    "under",
    "again",
    "further",
    "then",
    "once",
    "here",
    "there",
    "when",
    "where",
    "why",
    "how",
    "all",
    "each",
    "few",
    "more",
    "most",
    "other",
    "some",
    "such",
    "no",
    "nor",
    "not",
    "only",
    "own",
    "same",
    "so",
    "than",
    "too",
    "very",
    "just",
    "i",
    "me",
    "my",
    "myself",
    "we",
    "our",
    "ours",
    "ourselves",
    "you",
    "your",
    "yours",
    "yourself",
    "yourselves",
    "he",
    "him",
    "his",
    "himself",
    "she",
    "her",
    "hers",
    "herself",
    "it",
    "its",
    "itself",
    "they",
    "them",
    "their",
    "theirs",
    "themselves",
    "what",
    "which",
    "who",
    "whom",
    "this",
    "that",
    "these",
    "those",
    "am",
    "and",
    "but",
    "if",
    "or",
    "because",
    "as",
    "until",
    "while",
    "of",
    "at",
    "by",
    "for",
    "with",
    "about",
    "against",
    "between",
    "into",
    "through",
    "during",
    "before",
    "after",
    "above",
    "below",
    "to",
    "from",
    "up",
    "down",
    "in",
    "out",
    "on",
    "off",
    "over",
    "under",
    "again",
    "further",
    "then",
    "once",
  ])

  return words.filter((w) => w.length > 3 && !stopwords.has(w)).slice(0, 20) // Limit keywords for brevity
}
