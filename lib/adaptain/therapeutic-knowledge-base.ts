/**
 * TherapeuticKnowledgeBase
 *
 * Baza wiedzy terapeutycznej zbudowana na podstawie:
 * - psychoterapii (CBT, ACT, IFS)
 * - hipnoterapii (struktury transowe, kotwiczenie)
 * - pracy z ciałem (oddech, somatyzacja)
 * - logiki transformacji (przekonania → emocje → ciało → zachowania)
 */

import type { InsightCategory, Insight } from "./insight"
import {
  resolveInsightFromKnowledgeGraph,
  generateResolutionVoiceFromGraph,
  type KnowledgeGraphResolution,
} from "@/lib/therapy/TherapeuticKnowledgeGraph"

// ============================================================================
// TYPY
// ============================================================================

export interface TherapeuticPattern {
  id: string
  name: string
  description_pl: string
  description_en: string
  /** Markery wskazujące na ten wzorzec */
  markers: string[]
  /** Powiązane kategorie */
  categories: InsightCategory[]
  /** Powiązane obszary ciała */
  bodyAreas?: string[]
  /** Typowe emocje */
  emotions?: string[]
  /** Typowe przekonania */
  beliefs?: string[]
}

export interface ReflectionTemplate {
  id: string
  /** Wymagane kategorie do aktywacji szablonu */
  requiredCategories: InsightCategory[]
  /** Minimalny poziom pewności */
  minConfidence: number
  /** Szablony tekstu (z placeholderami) */
  templates_pl: string[]
  templates_en: string[]
}

export interface TherapeuticRule {
  id: string
  /** Warunki aktywacji */
  conditions: {
    hasCategory?: InsightCategory[]
    hasMarker?: string[]
    hasEmotion?: string[]
    hasBodyArea?: string[]
    minInsights?: number
    minConfidence?: number
  }
  /** Priorytet (wyższy = ważniejszy) */
  priority: number
  /** Generowany rodzaj refleksji */
  reflectionType: "integration" | "connection" | "awareness" | "release" | "pattern"
  /** Szablon refleksji */
  template_pl: string
  template_en: string
}

export interface SymptomBodyBeliefMap {
  symptom: string
  bodyArea: string
  typicalBeliefs: string[]
  typicalEmotions: string[]
  therapeuticFocus: string
}

export interface SpokenReflection {
  text: string
  emphasisWords: string[]
  pausePoints: number[] // positions in text where to pause
  paceMultiplier: number // 0.8 = slower, 1.2 = faster
}

export interface Resolution {
  text: string
  source: string
  patternId?: string
}

// ============================================================================
// WZORCE TERAPEUTYCZNE
// ============================================================================

export const THERAPEUTIC_PATTERNS: TherapeuticPattern[] = [
  {
    id: "control_pattern",
    name: "Wzorzec kontroli",
    description_pl: "Potrzeba kontroli jako mechanizm obronny przed lękiem",
    description_en: "Need for control as a defense mechanism against anxiety",
    markers: [
      "kontrola",
      "muszę",
      "powinienem",
      "nie mogę odpuścić",
      "control",
      "must",
      "should",
      "can't let go",
      "wszystko zależy ode mnie",
      "muszę sam",
      "perfekcyjnie",
    ],
    categories: ["cognitive", "emotional"],
    bodyAreas: ["ramiona", "szczęka", "kark"],
    emotions: ["lęk", "napięcie", "frustracja"],
    beliefs: ["Jeśli stracę kontrolę, stanie się coś złego", "Muszę wszystko przewidzieć"],
  },
  {
    id: "inner_critic",
    name: "Wewnętrzny krytyk",
    description_pl: "Surowy głos wewnętrzny osądzający i krytykujący",
    description_en: "Harsh inner voice judging and criticizing",
    markers: [
      "jestem głupi",
      "jestem beznadziejny",
      "nie jestem wystarczający",
      "stupid",
      "worthless",
      "not enough",
      "nie jestem wystarczający",
      "nikt mnie nie docenia",
      "jestem słaby",
      "muszę zasłużyć",
      "ciągle próbuję",
    ],
    categories: ["cognitive", "emotional"],
    emotions: ["wstyd", "wina", "smutek"],
    beliefs: ["Nie jestem wystarczająco dobry", "Muszę być idealny"],
  },
  {
    id: "emotional_suppression",
    name: "Tłumienie emocji",
    description_pl: "Blokowanie lub tłumienie emocji jako mechanizm przetrwania",
    description_en: "Blocking or suppressing emotions as survival mechanism",
    markers: ["nie czuję", "odcinam się", "nie pokazuję", "don't feel", "cut off", "don't show"],
    categories: ["emotional", "somatic"],
    bodyAreas: ["klatka piersiowa", "brzuch", "gardło"],
    emotions: ["pustka", "odrętwienie"],
    beliefs: ["Emocje są słabością", "Nie wolno mi czuć"],
  },
  {
    id: "abandonment_fear",
    name: "Lęk przed porzuceniem",
    description_pl: "Głęboki strach przed odrzuceniem i samotnością",
    description_en: "Deep fear of rejection and loneliness",
    markers: [
      "boję się odrzucenia",
      "nikt mnie nie chce",
      "zostawią mnie",
      "fear rejection",
      "nobody wants",
      "leave me",
    ],
    categories: ["emotional", "cognitive"],
    emotions: ["lęk", "smutek", "desperacja"],
    beliefs: ["Nie jestem warty miłości", "Zostanę sam"],
  },
  {
    id: "body_disconnect",
    name: "Odcięcie od ciała",
    description_pl: "Brak kontaktu z odczuciami cielesnymi",
    description_en: "Lack of connection with bodily sensations",
    markers: ["nie czuję ciała", "jestem w głowie", "don't feel body", "in my head"],
    categories: ["somatic", "cognitive"],
    bodyAreas: ["całe ciało"],
    emotions: ["dysocjacja", "odrętwienie"],
    beliefs: ["Ciało jest nieważne", "Myślenie jest ważniejsze"],
  },
  {
    id: "perfectionism",
    name: "Perfekcjonizm",
    description_pl: "Nierealistyczne standardy i strach przed błędem",
    description_en: "Unrealistic standards and fear of making mistakes",
    markers: ["musi być idealnie", "nie mogę popełnić błędu", "perfect", "can't make mistake"],
    categories: ["cognitive"],
    emotions: ["lęk", "napięcie", "frustracja"],
    beliefs: ["Błąd oznacza porażkę", "Muszę być najlepszy"],
  },
  {
    id: "somatic_tension",
    name: "Napięcie somatyczne",
    description_pl: "Chroniczne napięcie w ciele jako manifestacja stresu",
    description_en: "Chronic body tension as stress manifestation",
    markers: ["napięcie", "ból", "ścisk", "tension", "pain", "tightness"],
    categories: ["somatic"],
    bodyAreas: ["ramiona", "kark", "plecy", "szczęka"],
    emotions: ["stres", "lęk"],
    beliefs: ["Nie mogę się rozluźnić", "Muszę być czujny"],
  },
  {
    id: "self_worth",
    name: "Niska samoocena",
    description_pl: "Przekonanie o własnej małej wartości",
    description_en: "Belief in one's low self-worth",
    markers: ["nie jestem wart", "nie zasługuję", "jestem gorszy", "not worth", "don't deserve", "worse than"],
    categories: ["cognitive", "emotional"],
    emotions: ["wstyd", "smutek", "bezradność"],
    beliefs: ["Nie jestem wystarczająco dobry", "Inni są lepsi"],
  },
  {
    id: "food_emotion",
    name: "Emocjonalne jedzenie",
    description_pl: "Jedzenie jako sposób radzenia sobie z emocjami",
    description_en: "Eating as a way to cope with emotions",
    markers: [
      "za dużo jem",
      "zajadanie stresu",
      "głód emocjonalny",
      "czekolada",
      "objadam się",
      "jedzenie mnie uspokaja",
      "jem gdy jestem smutny",
      "jem ze stresu",
      "emotional eating",
    ],
    categories: ["emotional", "somatic"],
    bodyAreas: ["brzuch", "gardło"],
    emotions: ["stres", "smutek", "pustka", "samotność"],
    beliefs: ["Jedzenie mnie uspokoi", "Zasługuję na nagrodę"],
  },
  {
    id: "work_overload",
    name: "Przeciążenie pracą",
    description_pl: "Nadmierne obciążenie pracą jako ucieczka lub przymus",
    description_en: "Work overload as escape or compulsion",
    markers: [
      "za dużo pracuję",
      "nie mogę przestać",
      "praca mnie pochłania",
      "ciężko pracować",
      "przepracowany",
      "workaholic",
      "nie mam czasu dla siebie",
      "tylko praca",
    ],
    categories: ["cognitive", "somatic"],
    bodyAreas: ["kark", "plecy", "oczy"],
    emotions: ["wyczerpanie", "lęk", "poczucie winy"],
    beliefs: ["Muszę ciężko pracować żeby być wartościowy", "Odpoczynek to lenistwo"],
  },
  {
    id: "relationship_conflict",
    name: "Konflikty w relacjach",
    description_pl: "Powtarzające się konflikty i trudności w relacjach",
    description_en: "Recurring conflicts and difficulties in relationships",
    markers: [
      "kłócę się",
      "ciągle się sprzeczamy",
      "konflikt",
      "nie mogę się dogadać",
      "kłótnie",
      "nie rozumiemy się",
      "ciągle te same problemy",
      "mniej się kłócić",
    ],
    categories: ["emotional", "cognitive"],
    emotions: ["frustracja", "złość", "smutek", "bezsilność"],
    beliefs: ["Nikt mnie nie rozumie", "Zawsze muszę ustępować"],
  },
  {
    id: "emotional_overload",
    name: "Przeciążenie emocjonalne",
    description_pl: "Nadmiar emocji i poczucie przytłoczenia",
    description_en: "Emotional overload and feeling overwhelmed",
    markers: [
      "czuję się przytłoczony",
      "nie wytrzymuję",
      "za dużo na mnie",
      "wszystko mnie dusi",
      "nie daję rady",
      "overwhelmed",
    ],
    categories: ["emotional", "somatic"],
    bodyAreas: ["klatka piersiowa", "głowa"],
    emotions: ["przytłoczenie", "bezsilność", "lęk"],
    beliefs: ["Nie dam rady", "To za dużo dla mnie"],
  },
  {
    id: "stimulant_sensitivity",
    name: "Wrażliwość na substancje pobudzające",
    description_pl: "Nadmierna reakcja ciała na kawę, cukier lub inne substancje pobudzające",
    description_en: "Body's excessive reaction to coffee, sugar, or other stimulants",
    markers: [
      "kawa",
      "kawę",
      "kofeina",
      "za dużo kawy",
      "nie mogę pić",
      "rozdygotana",
      "rozdygotany",
      "pobudzona",
      "pobudzony",
      "trzęsę się",
      "kołatanie serca",
      "energetyk",
      "coffee",
      "caffeine",
      "jittery",
      "shaky",
    ],
    categories: ["somatic", "cognitive"],
    bodyAreas: ["serce", "dłonie", "całe ciało"],
    emotions: ["niepokój", "pobudzenie", "dyskomfort"],
    beliefs: ["Potrzebuję kawy żeby funkcjonować", "Nie dam rady bez stymulantów"],
  },
  {
    id: "parenting_stress",
    name: "Stres rodzicielski",
    description_pl: "Obawy i odpowiedzialność związana z opieką nad dziećmi",
    description_en: "Concerns and responsibility related to childcare",
    markers: [
      "dzieci",
      "dziecko",
      "zostawiać",
      "niebezpieczne",
      "bezpieczeństwo",
      "rodzic",
      "mama",
      "tata",
      "opiekować się",
      "martwię się o",
      "children",
      "child",
      "leave alone",
      "dangerous",
      "safety",
    ],
    categories: ["cognitive", "emotional"],
    emotions: ["lęk", "odpowiedzialność", "troska", "wina"],
    beliefs: ["Muszę być idealnym rodzicem", "Wszystko zależy ode mnie"],
  },
  // v793: Expanded therapeutic markers
  {
    id: "voice_suppression",
    name: "Tłumienie głosu",
    description_pl: "Wzorzec wycofywania się i milczenia w relacjach, często wynikający z wczesnych doświadczeń odrzucenia lub karania za wyrażanie siebie",
    description_en: "Pattern of withdrawal and silence in relationships, often stemming from early experiences of rejection or punishment for self-expression",
    markers: [
      "milczę",
      "milczenie",
      "nie mówię",
      "boję się mówić",
      "nie potrafię powiedzieć",
      "wycofuję się",
      "unikam rozmów",
      "nie wyrażam",
      "trzymam dla siebie",
      "krzyczał",
      "krzyczała",
      "krzyki",
      "kara",
      "karanie",
      "karał",
      "karała",
      "wyrażanie zdania",
      "swoje zdanie",
      "moja opinia",
      "mówić głośniej",
      "powiedzieć wprost",
    ],
    categories: ["emotional", "cognitive"],
    bodyAreas: ["gardło", "klatka piersiowa", "szczęka"],
    emotions: ["strach", "wstyd", "bezsilność", "rezygnacja"],
    beliefs: ["Lepiej milczeć niż ryzykować odrzucenie", "Moje zdanie nie ma znaczenia"],
  },
  {
    id: "identity_confusion",
    name: "Zagubienie tożsamości",
    description_pl: "Poczucie odcięcia od siebie, brak jasności kim się jest i co się naprawdę czuje",
    description_en: "Sense of disconnection from self, lack of clarity about who one is and what one truly feels",
    markers: [
      "nie wiem kim jestem",
      "kim naprawdę jestem",
      "odklejony od siebie",
      "odklejona od siebie",
      "nie czuję się sobą",
      "odcięty od siebie",
      "odcięta od siebie",
      "straciłem siebie",
      "straciłam siebie",
      "nie poznaję siebie",
      "wszystko wydaje się odklejone",
      "robię wydaje się",
      "odcięty",
      "odłączony",
      "nie jestem sobą",
    ],
    categories: ["cognitive", "emotional"],
    bodyAreas: ["głowa", "całe ciało"],
    emotions: ["pustka", "dezorientacja", "lęk", "smutek"],
    beliefs: ["Nie wiem kim jestem", "Straciłem kontakt ze sobą"],
  },
  {
    id: "parental_trauma",
    name: "Trauma rodzicielska",
    description_pl: "Wpływ trudnych doświadczeń z rodzicami na obecne funkcjonowanie i relacje",
    description_en: "Impact of difficult parental experiences on current functioning and relationships",
    markers: [
      "mój ojciec",
      "moja matka",
      "moi rodzice",
      "jako dziecko",
      "w dzieciństwie",
      "gdy byłem mały",
      "gdy byłam mała",
      "od tamtej pory",
      "od tego czasu",
      "krzyczał",
      "krzyczała",
      "bił",
      "biła",
      "karał",
      "karała",
      "opuszczał",
      "zostawiał",
      "nieobecny",
      "nieobecna",
    ],
    categories: ["emotional", "developmental"],
    bodyAreas: ["klatka piersiowa", "brzuch", "ramiona"],
    emotions: ["strach", "smutek", "złość", "opuszczenie"],
    beliefs: ["Nie jestem wystarczająco dobry", "Muszę zasłużyć na miłość"],
  },
]

// ============================================================================
// MAPY SYMPTOM-CIAŁO-PRZEKONANIE
// ============================================================================

export const SYMPTOM_BODY_BELIEF_MAPS: SymptomBodyBeliefMap[] = [
  {
    symptom: "napięcie w ramionach",
    bodyArea: "ramiona",
    typicalBeliefs: ["Muszę nieść ciężar", "Muszę wszystko dźwigać sam"],
    typicalEmotions: ["odpowiedzialność", "przeciążenie"],
    therapeuticFocus: "odpuszczanie kontroli",
  },
  {
    symptom: "ścisk w klatce piersiowej",
    bodyArea: "klatka piersiowa",
    typicalBeliefs: ["Nie wolno mi pokazać słabości", "Muszę być silny"],
    typicalEmotions: ["smutek", "żal", "tęsknota"],
    therapeuticFocus: "otwarcie na emocje",
  },
  {
    symptom: "guz w gardle",
    bodyArea: "gardło",
    typicalBeliefs: ["Nie wolno mi mówić", "Nikt nie chce słuchać"],
    typicalEmotions: ["frustracja", "bezsilność"],
    therapeuticFocus: "wyrażanie siebie",
  },
  {
    symptom: "napięcie w szczęce",
    bodyArea: "szczęka",
    typicalBeliefs: ["Muszę się powstrzymać", "Nie wolno mi eksplodować"],
    typicalEmotions: ["złość", "frustracja"],
    therapeuticFocus: "zdrowe wyrażanie złości",
  },
  {
    symptom: "ból pleców",
    bodyArea: "plecy",
    typicalBeliefs: ["Brak wsparcia", "Jestem sam"],
    typicalEmotions: ["samotność", "przeciążenie"],
    therapeuticFocus: "proszenie o pomoc",
  },
  {
    symptom: "napięcie w brzuchu",
    bodyArea: "brzuch",
    typicalBeliefs: ["Świat jest niebezpieczny", "Muszę być czujny"],
    typicalEmotions: ["lęk", "niepokój"],
    therapeuticFocus: "poczucie bezpieczeństwa",
  },
]

// ============================================================================
// REGUŁY TERAPEUTYCZNE
// ============================================================================

export const THERAPEUTIC_RULES: TherapeuticRule[] = [
  // Pełna integracja (wszystkie 3 kategorie)
  {
    id: "full_integration",
    conditions: {
      hasCategory: ["cognitive", "emotional", "somatic"],
      minInsights: 2,
      minConfidence: 0.6,
    },
    priority: 100,
    reflectionType: "integration",
    template_pl:
      "Dostrzegasz głębokie połączenie – myśl, która się pojawia, budzi emocje, a te rezonują w ciele. To pełna integracja świadomości.",
    template_en:
      "You're noticing a deep connection – a thought arises, awakens emotions, and resonates in the body. This is full integration of awareness.",
  },
  // Połączenie myśl-emocja
  {
    id: "thought_emotion_connection",
    conditions: {
      hasCategory: ["cognitive", "emotional"],
      minInsights: 1,
    },
    priority: 80,
    reflectionType: "connection",
    template_pl:
      "Widzisz, jak Twoje myśli i przekonania wpływają na to, co czujesz. To pierwszy krok do zmiany wzorca.",
    template_en:
      "You see how your thoughts and beliefs affect what you feel. This is the first step toward changing the pattern.",
  },
  // Połączenie emocja-ciało
  {
    id: "emotion_body_connection",
    conditions: {
      hasCategory: ["emotional", "somatic"],
      minInsights: 1,
    },
    priority: 80,
    reflectionType: "connection",
    template_pl: "Twoje emocje i ciało mówią tym samym językiem. Wsłuchując się w ciało, słyszysz głos swoich uczuć.",
    template_en:
      "Your emotions and body speak the same language. By listening to your body, you hear the voice of your feelings.",
  },
  // Połączenie myśl-ciało
  {
    id: "thought_body_connection",
    conditions: {
      hasCategory: ["cognitive", "somatic"],
      minInsights: 1,
    },
    priority: 75,
    reflectionType: "connection",
    template_pl: "Zauważasz, jak Twoje myśli manifestują się w ciele. Ta świadomość to most między umysłem a ciałem.",
    template_en: "You notice how your thoughts manifest in the body. This awareness is a bridge between mind and body.",
  },
  // Uwolnienie emocjonalne
  {
    id: "emotional_release",
    conditions: {
      hasCategory: ["emotional"],
      hasEmotion: ["ulga", "relief", "lżej", "lighter"],
      minConfidence: 0.65,
    },
    priority: 70,
    reflectionType: "release",
    template_pl: "Pozwalasz sobie poczuć i uwolnić to, co nosiłeś w sobie. To akt odwagi i troski o siebie.",
    template_en:
      "You're allowing yourself to feel and release what you've been carrying. This is an act of courage and self-care.",
  },
  // Rozpoznanie wzorca
  {
    id: "pattern_recognition",
    conditions: {
      hasCategory: ["cognitive"],
      hasMarker: ["wzorzec", "schemat", "pattern", "zawsze", "always", "powtarza"],
    },
    priority: 65,
    reflectionType: "pattern",
    template_pl:
      "Rozpoznajesz wzorzec, który kształtował Twoje doświadczenia. Sama świadomość to pierwszy krok do zmiany.",
    template_en:
      "You're recognizing a pattern that has shaped your experiences. Awareness alone is the first step toward change.",
  },
  // Świadomość somatyczna
  {
    id: "somatic_awareness",
    conditions: {
      hasCategory: ["somatic"],
      minConfidence: 0.5,
    },
    priority: 60,
    reflectionType: "awareness",
    template_pl: "Twoje ciało mówi do Ciebie. Słuchając go, odkrywasz mądrość, która była zawsze w Tobie.",
    template_en: "Your body is speaking to you. By listening to it, you discover wisdom that was always within you.",
  },
  // Podstawowa świadomość emocjonalna
  {
    id: "emotional_awareness",
    conditions: {
      hasCategory: ["emotional"],
    },
    priority: 50,
    reflectionType: "awareness",
    template_pl: "Pozwalasz sobie dostrzec i nazwać to, co czujesz. To ważny krok w kierunku siebie.",
    template_en:
      "You're allowing yourself to notice and name what you feel. This is an important step toward yourself.",
  },
  // Podstawowa świadomość poznawcza
  {
    id: "cognitive_awareness",
    conditions: {
      hasCategory: ["cognitive"],
    },
    priority: 40,
    reflectionType: "awareness",
    template_pl: "Zaczynasz dostrzegać nową perspektywę. Każde takie spojrzenie poszerza Twoją świadomość.",
    template_en: "You're starting to see a new perspective. Each such view expands your awareness.",
  },
]

// ============================================================================
// SZABLONY REFLEKSJI
// ============================================================================

// v926: Lowered thresholds for more frequent activation
export const REFLECTION_TEMPLATES: ReflectionTemplate[] = [
  {
    id: "deep_integration",
    requiredCategories: ["cognitive", "emotional", "somatic"],
    minConfidence: 0.5, // v926: lowered from 0.7
    templates_pl: [
      "Widzę, że łączysz w sobie trzy wymiary doświadczenia – myśli, emocje i odczucia z ciała. To głęboka integracja, która pozwala Ci pełniej rozumieć siebie.",
      "Dostrzegasz, jak Twoje przekonania budzą emocje, a te manifestują się w ciele. Ta świadomość to fundament prawdziwej zmiany.",
      "Zaczynasz widzieć całość – umysł, serce i ciało jako jedność. To moment, w którym fragmenty układają się w spójny obraz.",
    ],
    templates_en: [
      "I see you're connecting three dimensions of experience – thoughts, emotions, and body sensations. This is deep integration that allows you to understand yourself more fully.",
      "You notice how your beliefs awaken emotions, and these manifest in your body. This awareness is the foundation of true change.",
      "You're beginning to see the whole – mind, heart, and body as one. This is a moment when fragments come together into a coherent picture.",
    ],
  },
  {
    id: "cognitive_emotional",
    requiredCategories: ["cognitive", "emotional"],
    minConfidence: 0.4, // v926: lowered from 0.6
    templates_pl: [
      "Widzisz połączenie między tym, co myślisz, a tym, co czujesz. To ważne odkrycie – bo zmiana perspektywy może zmienić także emocje.",
      "Dostrzegasz, jak Twoje przekonania wpływają na uczucia. Ta świadomość otwiera drzwi do nowych możliwości.",
      "Łączysz rozumienie z odczuwaniem – i to jest siła, która może Cię prowadzić ku zmianie.",
    ],
    templates_en: [
      "You see the connection between what you think and what you feel. This is an important discovery – because changing perspective can also change emotions.",
      "You notice how your beliefs affect your feelings. This awareness opens doors to new possibilities.",
      "You're connecting understanding with feeling – and this is the power that can guide you toward change.",
    ],
  },
  {
    id: "emotional_somatic",
    requiredCategories: ["emotional", "somatic"],
    minConfidence: 0.4, // v926: lowered from 0.6
    templates_pl: [
      "Twoje ciało i emocje są w dialogu. Wsłuchując się w ten wewnętrzny język, odkrywasz prawdę o sobie.",
      "Zauważasz, jak uczucia manifestują się w ciele. Ta świadomość to klucz do głębszego zrozumienia siebie.",
      "Ciało pamięta więcej niż umysł chce przyznać. Słuchając go, dajesz głos temu, co było milczące.",
    ],
    templates_en: [
      "Your body and emotions are in dialogue. By listening to this inner language, you discover truth about yourself.",
      "You notice how feelings manifest in the body. This awareness is a key to deeper self-understanding.",
      "The body remembers more than the mind wants to admit. By listening to it, you give voice to what was silent.",
    ],
  },
]

// ============================================================================
// THERAPIST VOICE STYLES
// ============================================================================

export const THERAPIST_VOICE_STYLES = {
  validating: {
    pl: [
      "To ma znaczenie.",
      "To, co mówisz, może być punktem wyjścia.",
      "To ważny temat.",
      "To, co mówisz, jest ważne.",
    ],
    en: [
      "This matters.",
      "What you're saying could be a starting point.",
      "This is an important topic.",
      "What you're saying is important.",
    ],
  },
  curious: {
    pl: ["Ciekawi mnie, co jeszcze za tym stoi...", "Zastanawiam się...", "Co jeszcze się z tym łączy?"],
    en: ["I'm curious what else is behind this...", "I wonder...", "What else connects with this?"],
  },
  reflective: {
    pl: ["Zastanawiam się, co to może znaczyć głębiej...", "To skłania do refleksji..."],
    en: ["I wonder what this might mean more deeply...", "This invites reflection..."],
  },
  affirming: {
    pl: ["To ważne odkrycie.", "Widzę Twój postęp.", "To odważny krok."],
    en: ["This is an important discovery.", "I see your progress.", "This is a courageous step."],
  },
  // v903: Extended voice styles
  confronting: {
    pl: [
      "Zauważam pewną sprzeczność w tym, co mówisz...",
      "Czy widzisz, że to co mówisz teraz, różni się od tego co mówiłeś wcześniej?",
      "Pozwól, że zwrócę uwagę na coś ważnego...",
      "Chciałbym, żebyś spojrzał na to z innej strony.",
    ],
    en: [
      "I notice a contradiction in what you're saying...",
      "Do you see that what you're saying now differs from what you said earlier?",
      "Let me point out something important...",
      "I'd like you to look at this from a different angle.",
    ],
  },
  reframing: {
    pl: [
      "A gdyby spojrzeć na to inaczej...",
      "Co jeśli to nie jest problem, ale okazja?",
      "Zastanów się, czy to naprawdę jest słabość, czy może siła w innej formie?",
      "A jeśli to, co uważasz za porażkę, jest częścią procesu?",
    ],
    en: [
      "What if we look at this differently...",
      "What if this isn't a problem, but an opportunity?",
      "Consider whether this is really a weakness, or perhaps strength in another form?",
      "What if what you see as failure is part of the process?",
    ],
  },
}

export type VoiceStyleType = keyof typeof THERAPIST_VOICE_STYLES

export function selectVoiceStyle(
  categoryDistribution: Record<InsightCategory, number>,
  flowMode: "explore" | "deepen" | "integrate",
  preferredStyle?: VoiceStyleType,
): VoiceStyleType {
  // If preferred style is explicitly set, use it
  if (preferredStyle) return preferredStyle

  // In explore mode, be validating (not curious - more supportive)
  if (flowMode === "explore") return "validating"

  // In deepen mode, be curious to encourage exploration
  if (flowMode === "deepen") return "curious"

  // In integrate mode, affirm and reflect
  if (flowMode === "integrate") {
    // If more emotional content, be reflective
    if (categoryDistribution.emotional > categoryDistribution.cognitive) {
      return "reflective"
    }
    return "affirming"
  }

  // Default to validating
  return "validating"
}

function safeToLower(text: string | undefined | null): string {
  if (!text || typeof text !== "string") return ""
  return text.toLowerCase()
}

// ============================================================================
// DEEPENING QUESTIONS
// ============================================================================

export const DEEPENING_QUESTIONS = {
  cognitive: {
    pl: [
      "Jakie przekonanie może za tym stać?",
      "Co ta myśl mówi o tym, jak postrzegasz siebie?",
      "Skąd pochodzi ta perspektywa?",
    ],
    en: [
      "What belief might be behind this?",
      "What does this thought say about how you see yourself?",
      "Where does this perspective come from?",
    ],
  },
  emotional: {
    pl: [
      "Gdzie w ciele czujesz tę emocję?",
      "Co ta emocja próbuje Ci powiedzieć?",
      "Kiedy po raz pierwszy poczułeś to podobnie?",
    ],
    en: [
      "Where in your body do you feel this emotion?",
      "What is this emotion trying to tell you?",
      "When did you first feel something similar?",
    ],
  },
  somatic: {
    pl: [
      "Gdyby to napięcie mogło mówić, co by powiedziało?",
      "Czy to odczucie jest Ci znajome?",
      "Co by się stało, gdybyś pozwolił temu być?",
    ],
    en: [
      "If this tension could speak, what would it say?",
      "Is this sensation familiar to you?",
      "What would happen if you allowed this to just be?",
    ],
  },
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function extractUserQuote(text: string, maxLength = 40): string {
  if (!text || typeof text !== "string") return ""
  const cleaned = text.trim()
  if (cleaned.length <= maxLength) return cleaned
  // Find a natural break point
  const breakPoints = [". ", ", ", " - ", ": "]
  for (const bp of breakPoints) {
    const idx = cleaned.indexOf(bp)
    if (idx > 10 && idx < maxLength) {
      return cleaned.substring(0, idx)
    }
  }
  return cleaned.substring(0, maxLength) + "..."
}

// ============================================================================
// THERAPEUTIC KNOWLEDGE BASE INTERFACE
// ============================================================================

export const TherapeuticKnowledgeBase = {
  /**
   * Match insight text against therapeutic patterns
   */
  matchInsight(text: string): { themes: string[]; bodyLinks: string[]; emotions: string[] } {
    const lowerText = safeToLower(text)
    if (!lowerText) return { themes: [], bodyLinks: [], emotions: [] }

    const themes: string[] = []
    const bodyLinks: string[] = []
    const emotions: string[] = []

    // Match against therapeutic patterns
    for (const pattern of THERAPEUTIC_PATTERNS) {
      const hasMarker = pattern.markers.some((m) => lowerText.includes(safeToLower(m)))
      if (hasMarker) {
        themes.push(pattern.id)
        if (pattern.bodyAreas) bodyLinks.push(...pattern.bodyAreas)
        if (pattern.emotions) emotions.push(...pattern.emotions)
      }
    }

    // Match against symptom-body-belief maps
    for (const map of SYMPTOM_BODY_BELIEF_MAPS) {
      if (lowerText.includes(map.bodyArea) || lowerText.includes(map.symptom)) {
        bodyLinks.push(map.bodyArea)
        emotions.push(...map.typicalEmotions)
      }
    }

    // v794: Contextual emotion detection from phrases
    const EMOTION_CONTEXT_PHRASES: Record<string, string[]> = {
      strach: ["boję się", "strach", "lęk", "obawa", "przerażenie", "krzyczał", "krzyczała", "krzyki", "bił", "biła"],
      smutek: ["smutno", "smutek", "przygnębienie", "pustka", "samotność", "odklejony", "odklejona", "straciłem", "straciłam"],
      wstyd: ["wstyd", "wstydzę się", "zawstydzenie", "upokorzenie", "głupi", "beznadziejny"],
      złość: ["złość", "wściekłość", "irytacja", "frustracja", "denerwuje mnie", "wkurza mnie"],
      bezsilność: ["nie wiem", "nie potrafię", "bezradność", "nie umiem", "milczę", "nie mogę", "nie daję rady"],
      lęk: ["niepokój", "niespokojny", "niespokojna", "martwię się", "obawiam się"],
      opuszczenie: ["zostawił", "zostawiła", "porzucony", "porzucona", "nieobecny", "nieobecna", "od tamtej pory"],
    }

    for (const [emotion, phrases] of Object.entries(EMOTION_CONTEXT_PHRASES)) {
      if (phrases.some((phrase) => lowerText.includes(phrase))) {
        emotions.push(emotion)
      }
    }

    return {
      themes: [...new Set(themes)],
      bodyLinks: [...new Set(bodyLinks)],
      emotions: [...new Set(emotions)],
    }
  },

  /**
   * Find the dominant theme from a list of matched themes
   */
  findDominantTheme(themes: string[]): string {
    if (themes.length === 0) return "general"

    // Count occurrences
    const counts: Record<string, number> = {}
    for (const theme of themes) {
      counts[theme] = (counts[theme] || 0) + 1
    }

    // Find most frequent
    let maxCount = 0
    let dominant = themes[0]
    for (const [theme, count] of Object.entries(counts)) {
      if (count > maxCount) {
        maxCount = count
        dominant = theme
      }
    }

    return dominant
  },

  /**
   * Synthesize reflection with dynamic interpolation
   * Now includes actual insight text for personalization
   */
  synthesizeReflection(
    context: {
      theme: string
      categories: InsightCategory[]
      body: string[]
      emotions: string[]
      hasCausalChain?: boolean
      insightTexts?: string[]
      flowMode?: "explore" | "deepen" | "integrate"
    },
    language: "pl" | "en",
  ): string {
    const pattern = THERAPEUTIC_PATTERNS.find((p) => p.id === context.theme)

    // Build dynamic reflection
    let reflection = ""

    const categoryDistribution: Record<InsightCategory, number> = {
      cognitive: context.categories.filter((c) => c === "cognitive").length,
      emotional: context.categories.filter((c) => c === "emotional").length,
      somatic: context.categories.filter((c) => c === "somatic").length,
    }
    const voiceStyle = selectVoiceStyle(categoryDistribution, context.flowMode || "explore")
    const styleOptions = THERAPIST_VOICE_STYLES[voiceStyle][language]
    const stylePrefix = styleOptions[Math.floor(Math.random() * styleOptions.length)]

    reflection = stylePrefix + " "

    // Check for rules that match
    const matchedRule = THERAPEUTIC_RULES.find((rule) => {
      if (rule.conditions.hasCategory) {
        const hasAll = rule.conditions.hasCategory.every((c) => context.categories.includes(c))
        if (!hasAll) return false
      }
      return true
    })

    if (matchedRule) {
      reflection += language === "pl" ? matchedRule.template_pl : matchedRule.template_en
    } else if (pattern) {
      // Use pattern-based reflection
      reflection += language === "pl" ? pattern.description_pl : pattern.description_en
    } else {
      if (context.insightTexts && context.insightTexts.length > 0) {
        const phrases = context.insightTexts.slice(0, 3).filter((p) => p && p.trim())
        if (phrases.length > 0) {
          if (language === "pl") {
            reflection += `Dostrzegasz, że ${phrases.join(", co może wskazywać, że ")}.`
          } else {
            reflection += `You notice that ${phrases.join(", which may indicate that ")}.`
          }
        } else {
          reflection += this.getDefaultReflection(context.categories, language)
        }
      } else {
        reflection += this.getDefaultReflection(context.categories, language)
      }
    }

    // Add causal chain awareness
    if (context.hasCausalChain) {
      if (language === "pl") {
        reflection += " Widzisz, jak jedno doświadczenie prowadzi do drugiego."
      } else {
        reflection += " You see how one experience leads to another."
      }
    }

    // Add body awareness if somatic
    if (context.body.length > 0 && context.categories.includes("somatic")) {
      const bodyPart = context.body[0]
      if (language === "pl") {
        reflection += ` Twoje ${bodyPart} może nieść ważne przesłanie.`
      } else {
        reflection += ` Your ${bodyPart} may carry an important message.`
      }
    }

    return reflection
  },

  /**
   * Get default reflection based on categories
   */
  getDefaultReflection(categories: InsightCategory[], language: "pl" | "en"): string {
    if (categories.includes("somatic") && categories.includes("emotional")) {
      return language === "pl"
        ? "Twoje ciało i emocje są w dialogu – wsłuchaj się w ten wewnętrzny język."
        : "Your body and emotions are in dialogue – listen to this inner language."
    }
    if (categories.includes("cognitive") && categories.includes("emotional")) {
      return language === "pl"
        ? "Łączysz rozumienie z odczuwaniem – to prowadzi do głębszej świadomości."
        : "You're connecting understanding with feeling – this leads to deeper awareness."
    }
    return language === "pl"
      ? "Każde spostrzeżenie poszerza Twoją świadomość."
      : "Each observation expands your awareness."
  },

  /**
   * Generate default summary for a single insight when merge is not possible
   * Now uses insight text + deepening question instead of generic phrases
   */
  defaultSummary(insight: import("./insight").AggregatedInsights, language: "pl" | "en"): string {
    const lastInsight = insight.allInsights[insight.allInsights.length - 1]
    if (!lastInsight) {
      return language === "pl"
        ? "Każde spostrzeżenie poszerza Twoją świadomość."
        : "Each observation expands your awareness."
    }

    // Get user quote
    const userQuote = extractUserQuote(lastInsight.coreInsight || lastInsight.userText || "", 50)

    // Get dominant category for deepening question
    const dominantCategory = lastInsight.category || "cognitive"
    const questions =
      DEEPENING_QUESTIONS[dominantCategory as keyof typeof DEEPENING_QUESTIONS] || DEEPENING_QUESTIONS.cognitive
    const questionList = questions[language]
    const deepeningQuestion = questionList[Math.floor(Math.random() * questionList.length)]

    // Select voice style prefix
    const styleOptions = THERAPIST_VOICE_STYLES.validating[language]
    const stylePrefix = styleOptions[Math.floor(Math.random() * styleOptions.length)]

    if (userQuote) {
      if (language === "pl") {
        return `${stylePrefix} Mówisz: „${userQuote}" – to ważne spostrzeżenie. ${deepeningQuestion}`
      } else {
        return `${stylePrefix} You say: "${userQuote}" – this is an important observation. ${deepeningQuestion}`
      }
    }

    // Fallback without quote but with question
    if (language === "pl") {
      return `${stylePrefix} Dostrzegasz coś istotnego w swoim doświadczeniu. ${deepeningQuestion}`
    }
    return `${stylePrefix} You're noticing something meaningful in your experience. ${deepeningQuestion}`
  },
}

// ============================================================================
// FUNKCJE POMOCNICZE
// ============================================================================

/**
 * Find matching therapeutic patterns for insights
 */
export function findMatchingPatterns(insights: Insight[]): TherapeuticPattern[] {
  const allText = insights.map((i) => safeToLower(i.coreInsight || i.userText)).join(" ")

  return THERAPEUTIC_PATTERNS.filter((pattern) =>
    pattern.markers.some((marker) => allText.includes(safeToLower(marker))),
  )
}

/**
 * Find symptom-body-belief map for somatic insights
 */
export function findBodyBeliefConnection(insights: Insight[]): SymptomBodyBeliefMap | null {
  const somaticInsights = insights.filter((i) => i.category === "somatic")
  if (somaticInsights.length === 0) return null

  const allText = somaticInsights.map((i) => safeToLower(i.coreInsight || i.userText)).join(" ")

  for (const map of SYMPTOM_BODY_BELIEF_MAPS) {
    if (allText.includes(map.bodyArea) || allText.includes(map.symptom)) {
      return map
    }
  }

  return null
}

/**
 * Find matching therapeutic rule
 */
export function findMatchingRule(insights: Insight[], categories: Set<InsightCategory>): TherapeuticRule | null {
  const allText = insights.map((i) => safeToLower(i.coreInsight || i.userText)).join(" ")
  const avgConfidence = insights.reduce((sum, i) => sum + i.confidence, 0) / insights.length

  // Sort rules by priority (descending)
  const sortedRules = [...THERAPEUTIC_RULES].sort((a, b) => b.priority - a.priority)

  for (const rule of sortedRules) {
    const { conditions } = rule

    // Check category conditions
    if (conditions.hasCategory) {
      const hasAllCategories = conditions.hasCategory.every((cat) => categories.has(cat))
      if (!hasAllCategories) continue
    }

    // Check marker conditions
    if (conditions.hasMarker) {
      const hasAnyMarker = conditions.hasMarker.some((marker) => allText.includes(safeToLower(marker)))
      if (!hasAnyMarker) continue
    }

    // Check minimum insights
    if (conditions.minInsights && insights.length < conditions.minInsights) continue

    // Check minimum confidence
    if (conditions.minConfidence && avgConfidence < conditions.minConfidence) continue

    // Check emotion conditions
    if (conditions.hasEmotion) {
      const hasAnyEmotion = conditions.hasEmotion.some((emotion) => allText.includes(safeToLower(emotion)))
      if (!hasAnyEmotion) continue
    }

    // All conditions met
    return rule
  }

  return null
}

/**
 * Generate reflection based on knowledge base
 */
export function generateKnowledgeBasedReflection(insights: Insight[], language: "pl" | "en"): string | null {
  if (insights.length === 0) return null

  // Collect categories
  const categories = new Set<InsightCategory>(insights.map((i) => i.category))

  // Find matching rule
  const matchedRule = findMatchingRule(insights, categories)

  if (matchedRule) {
    return language === "pl" ? matchedRule.template_pl : matchedRule.template_en
  }

  // Find matching reflection template
  const avgConfidence = insights.reduce((sum, i) => sum + i.confidence, 0) / insights.length

  for (const template of REFLECTION_TEMPLATES) {
    const hasAllCategories = template.requiredCategories.every((cat) => categories.has(cat))
    if (hasAllCategories && avgConfidence >= template.minConfidence) {
      const templates = language === "pl" ? template.templates_pl : template.templates_en
      const randomIndex = Math.floor(Math.random() * templates.length)
      return templates[randomIndex]
    }
  }

  return null
}

/**
 * Analyze insights and generate context-based reflection
 */
export function analyzeAndGenerateReflection(
  insights: Insight[],
  language: "pl" | "en",
): {
  reflection: string
  matchedPatterns: TherapeuticPattern[]
  bodyConnection: SymptomBodyBeliefMap | null
  appliedRule: TherapeuticRule | null
} {
  const matchedPatterns = findMatchingPatterns(insights)
  const bodyConnection = findBodyBeliefConnection(insights)
  const categories = new Set<InsightCategory>(insights.map((i) => i.category))
  const appliedRule = findMatchingRule(insights, categories)

  // Determine voice style based on categories
  const categoryDistribution: Record<InsightCategory, number> = {
    cognitive: insights.filter((i) => i.category === "cognitive").length,
    emotional: insights.filter((i) => i.category === "emotional").length,
    somatic: insights.filter((i) => i.category === "somatic").length,
  }

  const voiceStyle = selectVoiceStyle(categoryDistribution, "deepen")
  const styleOptions = THERAPIST_VOICE_STYLES[voiceStyle][language]
  const stylePrefix = styleOptions[Math.floor(Math.random() * styleOptions.length)]

  const sortedByDepth = [...insights].sort((a, b) => (b.depth || 1) - (a.depth || 1))
  const bestInsight = sortedByDepth[0]
  const userQuote = extractUserQuote(bestInsight?.coreInsight || bestInsight?.userText || "", 50)

  // Generate base reflection from rules/patterns
  const baseReflection =
    generateKnowledgeBasedReflection(insights, language) ||
    (language === "pl"
      ? "Dostrzegasz coś ważnego w swoim doświadczeniu."
      : "You're noticing something important in your experience.")

  let reflection = stylePrefix + " "

  if (userQuote) {
    if (language === "pl") {
      reflection += `Kiedy mówisz „${userQuote}", ${baseReflection.charAt(0).toLowerCase()}${baseReflection.slice(1)}`
    } else {
      reflection += `When you say "${userQuote}", ${baseReflection.charAt(0).toLowerCase()}${baseReflection.slice(1)}`
    }
  } else {
    reflection += baseReflection
  }

  return {
    reflection,
    matchedPatterns,
    bodyConnection,
    appliedRule,
  }
}

// ============================================================================
// PROSODY HINTS
// ============================================================================

/**
 * Add prosody hints to reflection text for better TTS
 */
export function addProsodyHints(text: string, language: "pl" | "en"): SpokenReflection {
  const emphasisWords =
    language === "pl"
      ? ["ważne", "zauważasz", "wniosek", "emocje", "ciało", "głęboko", "integracja"]
      : ["important", "notice", "realize", "emotions", "body", "deeply", "integration"]

  // Find emphasis word positions
  const foundEmphasis: string[] = []
  for (const word of emphasisWords) {
    if (text.toLowerCase().includes(word)) {
      foundEmphasis.push(word)
    }
  }

  // Calculate pause points (after punctuation, before connectors)
  const pausePoints: number[] = []
  const pauseMarkers = [".", ",", "–", "—", ";"]
  for (let i = 0; i < text.length; i++) {
    if (pauseMarkers.includes(text[i])) {
      pausePoints.push(i)
    }
  }

  return {
    text,
    emphasisWords: foundEmphasis,
    pausePoints,
    paceMultiplier: 0.95, // slightly slower for therapeutic context
  }
}

// ============================================================================
// ============================================================================

/**
 * Extended therapeutic patterns for resolution matching
 */
const RESOLUTION_PATTERNS: {
  category: string
  keywords: string[]
  resolution: string
  source: string
}[] = [
  {
    category: "self-image",
    keywords: ["niewystarczający", "gorszy", "nie jestem dość dobry", "nie zasługuję", "jestem beznadziejny"],
    resolution: `Kiedy czujesz się niewystarczający, warto zapytać: skąd ten głos pochodzi? Czy to Twoje własne myśli, czy echo kogoś innego? Dopiero rozróżniając to, możesz zacząć odzyskiwać siebie.`,
    source: "TherapeuticKnowledgeBase.v1",
  },
  {
    category: "fear",
    keywords: ["lęk", "strach", "boję się", "przeraża mnie", "niepokój", "panika"],
    resolution: `Lęk nie zawsze oznacza, że coś jest niebezpieczne. Czasem to tylko Twoje ciało przypomina Ci o dawnym doświadczeniu. Czy możesz dziś nazwać, co naprawdę chcesz ochronić?`,
    source: "TherapeuticKnowledgeBase.v1",
  },
  {
    category: "family-pattern",
    keywords: ["ojciec", "matka", "rodzina", "zawsze tak było", "kłótnie w domu", "rodzice", "dzieciństwo"],
    resolution: `Powtarzające się wzorce rodzinne często wydają się nieuniknione. Ale wystarczy jedno Twoje "nie chcę już tego" — by zacząć nowy cykl. Co możesz dziś przerwać jako pierwszy?`,
    source: "TherapeuticKnowledgeBase.v1",
  },
  {
    category: "control",
    keywords: ["kontrola", "muszę", "powinienem", "nie mogę odpuścić", "wszystko zależy ode mnie"],
    resolution: `Potrzeba kontroli często chroni nas przed lękiem. Co by się stało, gdybyś przez chwilę pozwolił rzeczom potoczyć się same? Czy potrafisz zaufać, że poradzisz sobie, nawet jeśli stracisz kontrolę?`,
    source: "TherapeuticKnowledgeBase.v1",
  },
  {
    category: "emotional",
    keywords: ["smutek", "żal", "płacz", "tęsknota", "pustka", "samotność"],
    resolution: `Emocje, które teraz czujesz, są sygnałem. Co Twoje ciało próbuje Ci powiedzieć? Pozwól sobie na chwilę przestać walczyć z tym, co czujesz, i po prostu to zauważyć.`,
    source: "TherapeuticKnowledgeBase.v1",
  },
  {
    category: "cognitive",
    keywords: ["myślę", "rozumiem", "zdaję sobie sprawę", "widzę teraz", "uświadadam sobie"],
    resolution: `To, co właśnie rozpoznajesz, to początek zmiany. Wiedza sama nie zmienia zachowań, ale otwiera drzwi. Jaki pierwszy, mały krok mógłbyś zrobić, by wprowadzić tę wiedzę w życie?`,
    source: "TherapeuticKnowledgeBase.v1",
  },
  {
    category: "somatic",
    keywords: ["w brzuchu", "w klatce", "napięcie", "ścisk", "ciężar", "ciało", "czuję w"],
    resolution: `Twoje ciało pamięta więcej, niż umysł chce przyznać. Ten sygnał somatyczny to zaproszenie do głębszego spojrzenia. Co Twoje ciało próbuje Ci teraz powiedzieć?`,
    source: "TherapeuticKnowledgeBase.v1",
  },
]

/**
 * Resolve insight using knowledge base patterns
 * Matches insight content against therapeutic patterns and returns appropriate resolution
 * Now enhanced with TherapeuticKnowledgeGraph for scientific grounding
 */
export function resolveInsightUsingKnowledge(insight: Insight): Resolution | null {
  // Use coreInsight, quote, or userText as content source
  const content = (insight.coreInsight || insight.quote || insight.userText || "").toLowerCase()
  const category = insight.category

  if (insight.depth && insight.depth >= 3) {
    const graphCategory =
      category === "somatic"
        ? "somatic"
        : category === "emotional"
          ? "emotional"
          : category === "cognitive"
            ? "cognitive"
            : undefined

    const graphResolution = resolveInsightFromKnowledgeGraph(content, graphCategory)
    if (graphResolution) {
      // Build a rich resolution from knowledge graph
      const text = [
        graphResolution.mechanismExplanation,
        graphResolution.supportingStatement,
        `Jeden z kroków: ${graphResolution.suggestedStrategy}.`,
      ].join(" ")

      return {
        text,
        source: `TherapeuticKnowledgeGraph.${graphResolution.nodeId}`,
        patternId: graphResolution.nodeId,
      }
    }
  }

  // Fallback to existing pattern matching
  // First try to match by explicit category
  for (const pattern of RESOLUTION_PATTERNS) {
    if (pattern.category === category) {
      const match = pattern.keywords.some((k) => content.includes(k))
      if (match) {
        return {
          text: pattern.resolution,
          source: pattern.source,
          patternId: pattern.category,
        }
      }
    }
  }

  // Fallback: try matching any pattern by keywords regardless of category
  for (const pattern of RESOLUTION_PATTERNS) {
    const match = pattern.keywords.some((k) => content.includes(k))
    if (match) {
      return {
        text: pattern.resolution,
        source: pattern.source,
        patternId: pattern.category,
      }
    }
  }

  return null
}

export { resolveInsightFromKnowledgeGraph, generateResolutionVoiceFromGraph }
export type { KnowledgeGraphResolution }
