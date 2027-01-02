/**
 * The tutorial's text in Spanish, by lesson and step id (`guide/tutorial-lessons.ts` is the English source, and
 * `guide/tutorial-text.ts` lays this over it). Lesson titles are app text (`howToPlay.lesson.<id>`). Card names are the
 * Spanish printed names (`content/card-names-es.ts`) and game terms follow `content/glossary-es.ts`.
 * `tutorial-text.test.ts` checks every step has exactly the fields its English has.
 */
export interface TutorialStepText {
  readonly title: string;
  readonly body: string;
  readonly tip?: string;
  readonly short?: string;
  readonly secondaryLabel?: string;
  readonly doThis?: string;
  readonly doThisSmallScreen?: string;
  /** One line per payer, in the step's own order. */
  readonly payWith?: readonly string[];
  readonly pickSource?: string;
  readonly pickTarget?: string;
  readonly confirmTarget?: string;
}

export interface TutorialLessonText {
  readonly waitingCopy?: string;
  readonly steps: Readonly<Record<string, TutorialStepText>>;
}

export const TUTORIAL_LESSONS_ES: Readonly<Record<string, TutorialLessonText>> = {
  "how-to-win": {
    steps: {
      "how-to-win-intro": {
        title: "Una forma de ganar, dos de perder",
        body:
          "Derrota a Rino en sus dos etapas y ganas. Si [[mainScheme|¡Allanamiento!]] llega a su objetivo de " +
          "[[threat|Amenaza]] o cae Spiderman, pierdes. En cada ronda actúas tú, vuelves a robar y luego actúa Rino.",
      },
    },
  },
  "the-table": {
    steps: {
      "table-villain": {
        title: "Este es Rino",
        body:
          "Lo maneja el juego, no otra persona. El número grande es su Vida: ganas si la dejas a 0 dos veces, porque " +
          "vuelve una vez como etapa II, más duro. ATQ es lo fuerte que pega. PLA es lo rápido que avanza su plan.",
      },
      "table-scheme": {
        title: "Su plan",
        body:
          "¡Allanamiento! es el [[mainScheme|Plan principal]]. La [[threat|Amenaza]] se acumula en él cada ronda y, si " +
          "llega a 7, pierdes. Así que siempre tienes dos tareas: hacer daño a Rino y mantener bajo este número.",
      },
      "table-identity": {
        title: "Este eres tú",
        body:
          "Tienes una carta con dos caras: Peter Parker y Spiderman. Empiezas como Peter, con 10 de Vida. Si te quedas " +
          "sin ella, pierdes. Las cartas que juegas van a la mesa, a tu lado, y casi todas se quedan ahí.",
      },
      "table-hand": {
        title: "Tu mano",
        body:
          "Has robado estas cartas de tu propio mazo. El número de la esquina superior es lo que cuesta jugarlas. En " +
          "otras partidas podrás [[mulligan|renovar la mano]] una vez al empezar y cambiar las que no te gusten. Esta " +
          "mano es buena, así que nos la hemos quedado.",
      },
      "table-encounter": {
        title: "El mazo de Rino",
        body:
          "El [[encounterCard|mazo de Encuentros]] es el de su bando: esbirros, trampas y jugarretas. Muestras una " +
          "carta cada ronda, después de que él actúe. Esa es toda la mesa. Ahora, tu primer turno.",
      },
    },
  },
  "paying-for-cards": {
    steps: {
      "play-aunt-may": {
        title: "Juega a la Tía May, como Peter Parker",
        body:
          "El [[cost|coste]] de una carta es solo un número. Págalo con [[resource|recursos]] de donde quieras: descarta " +
          "una carta de tu mano por su icono impreso, o usa una capacidad como Científico, en la carta de identidad de " +
          "Peter. Científico no agota a Peter, así que aún puede actuar. La Tía May te curará más adelante y se queda " +
          "en juego.",
        tip: "Cualquier tipo de recurso paga cualquier coste.",
        doThis: "Toca a la Tía May para jugarla",
        doThisSmallScreen: "Toca a la Tía May y luego Jugar",
        payWith: ["Toca Científico para generar un recurso"],
      },
      "play-black-cat": {
        title: "Juega a la Gata Negra",
        body:
          "Científico solo funciona una vez por ronda, así que esta la pagas con tu mano. Energía tiene dos " +
          "[[resource|recursos]] impresos y paga ella sola el coste de 2 de la Gata Negra. El tipo solo importa cuando " +
          "una carta lo dice, como la Gata Negra con los [[mentalResource|mentales]].",
        tip: "Gastar una carta de tu mano la descarta.",
        doThis: "Toca a la Gata Negra para jugarla",
        doThisSmallScreen: "Toca a la Gata Negra y luego Jugar",
        payWith: ["Toca Energía y luego Pagar"],
      },
      "play-interrogation-room": {
        title: "Juega Sala de interrogatorios",
        body:
          "Casi cualquier carta puede pagar, no solo las de recurso. ¡Por la justicia! tiene un [[resource|recurso]] " +
          "impreso, así que al descartarla pagas la sala, pero renuncias a lo que hace ¡Por la justicia! Elegir qué " +
          "gastas es la verdadera decisión de este juego.",
        tip: "Usa tu mano cada turno: al acabarlo vuelves a robar.",
        doThis: "Toca Sala de interrogatorios para jugarla",
        doThisSmallScreen: "Toca Sala de interrogatorios y luego Jugar",
        payWith: ["Toca ¡Por la justicia! y luego Pagar"],
      },
    },
  },
  "hero-and-alter-ego": {
    steps: {
      flip: {
        title: "Eres Peter Parker",
        body:
          "Científico es una capacidad de [[heroAlterEgoForm|alter ego]], así que solo funciona mientras eres Peter. " +
          "Mientras eres Peter, Rino hace avanzar su plan en vez de atacarte, pero tú tampoco puedes atacar ni " +
          "intervenir. Una vez en cada uno de tus turnos puedes [[flip|cambiar de identidad]]. Pasa a ser Spiderman " +
          "para luchar.",
        doThis: "Cambia a Spiderman",
      },
      "attack-with-black-cat": {
        title: "Ataca a Rino",
        body:
          "Como Spiderman puedes [[attack|atacar]], y la Gata Negra también. Cada ataque inflige tanto daño como el ATQ " +
          "de ese personaje y lo [[exhaustCost|agota]]. Con dos preparados, Atacar pregunta quién va primero, y el " +
          "orden es cosa tuya: importa cuando uno pega mucho más fuerte que el otro, o tiene algo como Penetrante, que " +
          "se salta el estado «Duro» de un villano. Empieza con la Gata Negra: su ataque no tiene " +
          "[[consequentialDamage|daño derivado]].",
        tip: "Siempre eliges tú quién ataca primero.",
        doThis: "Pulsa Atacar y elige a la Gata Negra",
        pickSource: "Elige a la Gata Negra para atacar primero",
      },
      "attack-with-spidey": {
        title: "Ahora, Spiderman",
        body:
          "Tu héroe también ataca. Si solo queda un personaje preparado, Atacar va directo a él. Todo se prepara al " +
          "acabar tu turno, así que atacar ahora no impide que nadie defienda en el suyo.",
        doThis: "Ataca con Spiderman",
        pickSource: "Elige a Spiderman",
      },
    },
  },
  "end-your-turn": {
    steps: {
      "end-turn": {
        title: "No queda nada por hacer",
        body:
          "Cuando tus personajes están [[exhaustCost|agotados]] y no queda nada que quieras jugar, el turno está " +
          "hecho. Tú decides cuándo acaba: nunca acaba solo. Al terminarlo vuelves a llenar la mano y preparas todas " +
          "tus cartas.",
        doThis: "Pulsa Terminar turno",
      },
      "keep-your-cards": {
        title: "Quédate tus cartas",
        body:
          "Antes de robar puedes descartar las cartas que no quieras. Todas las tuyas te serán útiles pronto, " +
          "así que no descartes nada. Luego robas hasta tu [[handSize|tamaño de la mano]]: 5 como Spiderman, 6 como " +
          "Peter.",
        short: "No descartes nada: todas tus cartas son útiles. Luego vuelves a robar.",
        doThis: "No descartes nada y sigue",
      },
    },
  },
  "villain-phase": {
    waitingCopy: "Empieza cuando terminas tu turno.",
    steps: {
      "villain-phase-order": {
        title: "Ahora le toca a él",
        body:
          "La [[villainPhase|fase del villano]] siempre va en el mismo orden. Su plan gana Amenaza, luego actúan Rino y " +
          "sus esbirros, y luego muestras una carta de Encuentro. A un héroe lo ataca. Con un alter ego, " +
          "como Peter, añade Amenaza.",
        short: "Amenaza, ataque y carta de Encuentro.",
      },
      "spider-sense": {
        title: "El Sentido arácnido te avisa",
        body:
          "Algunas cartas funcionan en su turno. Una interrupción te deja actuar justo antes de que pase algo. Sentido " +
          "arácnido te hace robar una carta cuando Rino te ataca, y es gratis.",
        short: "Sentido arácnido es gratis: úsalo para robar una carta.",
        doThis: "Usa Sentido arácnido",
      },
      "declare-defender": {
        title: "¿Quién se lleva el golpe?",
        body:
          "[[defend|Defiende]] con la Gata Negra y se lleva todo el daño en tu lugar. Quedará fuera de combate, pero tú " +
          "no pierdes Vida. Spiderman también podría defender y sufrir 3 menos, pero seguiría " +
          "[[exhaustCost|agotado]] todo tu próximo turno.",
        short: "Elige a la Gata Negra: se lleva todo el golpe y tú sigues preparado para tu turno.",
        doThis: "Elige quién se lleva el golpe",
      },
      "defend-yourself": {
        title: "¿Quién se lleva el golpe?",
        body:
          "[[defend|Defiende]] con Spiderman y sufrirá 3 menos, pero seguirá [[exhaustCost|agotado]] todo tu próximo " +
          "turno. Sin defensa lo sufre todo y sigue preparado. Un aliado, si tienes, puede sufrirlo todo por ti.",
        short:
          "Un aliado puede sufrirlo todo. O Spiderman sufre 3 menos y queda agotado, o lo sufre todo y sigue preparado.",
        doThis: "Elige quién se lleva el golpe",
      },
    },
  },
  "threat-and-thwarting": {
    waitingCopy: "Empieza al principio de la ronda 2, después de la fase del villano.",
    steps: {
      "spotlight-scheme": {
        title: "El Plan principal tiene {threat} de Amenaza",
        body:
          "¿De dónde ha salido? El plan gana 1 de [[threat|Amenaza]] por sí solo cada ronda, y Rino añade más " +
          "cuando lo hace avanzar. La carta de Encuentro, Mover ficha, le hizo hacerlo. Con 7 pierdes, y algunas " +
          "rondas sube de golpe.",
        secondaryLabel: "¿Cómo lo paro?",
      },
      "flip-first": {
        title: "Sigues siendo Peter",
        body:
          "Peter no puede atacar ni intervenir, y mientras seas él el plan de Rino avanza más deprisa. [[flip|Cambia]] " +
          "primero a Spiderman. Puedes hacerlo una vez cada ronda.",
        doThis: "Cambia a Spiderman",
      },
      thwart: {
        title: "Intervén",
        body:
          "[[thwart|Intervenir]] quita tanta Amenaza como tu INT, igual que atacar usa tu ATQ. [[exhaustCost|Agota]] a " +
          "Spiderman, así que cada turno hace una cosa o la otra. El plan va avanzando, así que en esta ronda " +
          "ocúpate de él.",
        doThis: "Pulsa Intervenir",
      },
    },
  },
  events: {
    steps: {
      "play-web-kick": {
        title: "Una carta más que jugar",
        body:
          "Un héroe agotado no puede usar su propio ataque, pero sí jugar cartas, incluso una que ataque. Balanceo " +
          "con patada es un evento: hace lo suyo una vez y va a tu pila de descartes. 8 de daño por 3 " +
          "[[resource|recursos]] es lo mejor que tienes en la mano.",
        tip: "Los eventos no agotan a tu héroe. Atacar, intervenir y defender, sí.",
        doThis: "Toca Balanceo con patada para jugarla",
        doThisSmallScreen: "Toca Balanceo con patada y luego Jugar",
        payWith: ["Toca Genio: da 2", "Toca Equipo de vigilancia para el que falta"],
        confirmTarget: "Confirma a Rino como objetivo",
      },
      "why-keep-cards": {
        title: "¿Y por qué no pagar con Voltereta?",
        body:
          "Podrías: casi todas las cartas pueden pagar. Pero Voltereta hacia atrás evita todo el daño de un ataque, y " +
          "Rino está a punto de atacar. El poder de la justicia paga el doble para las cartas amarillas de Justicia, " +
          "así que valdrá más el próximo turno. Antes de pagar, piensa qué cartas echarás de menos.",
      },
      "end-turn-again": {
        title: "Guárdate algo para su turno",
        body:
          "No queda nada que merezca la pena jugar, así que termina el turno y quédate tus cartas. Algunas son " +
          "para su turno, no para el tuyo: Voltereta hacia atrás puede evitar un ataque entero.",
        short: "No descartes nada: te harán falta.",
        doThis: "Termina el turno y quédate tus cartas",
      },
    },
  },
  "acting-on-his-turn": {
    waitingCopy: "Empieza cuando terminas tu turno.",
    steps: {
      "boost-cards": {
        title: "Cartas de Aumento",
        body:
          "Cada vez que Rino ataca o ejecuta su plan recibe una [[boost|carta de Aumento]] boca abajo. Cuando ataca, " +
          "eliges quién defiende antes de que se ponga boca arriba. Cada icono de Aumento que tenga suma 1. Así que su " +
          "ATQ de 2 es una pista, no una promesa.",
        short: "Su carta de Aumento suma 1 al golpe por cada icono. Antes, otra vez Sentido arácnido.",
        doThis: "Usa otra vez Sentido arácnido",
      },
      "take-the-hit": {
        title: "Deja que venga",
        body:
          "Defender restaría 3 al golpe, pero Spiderman estaría [[exhaustCost|agotado]] todo tu próximo turno. " +
          "Voltereta hacia atrás puede evitar el golpe entero y dejarlo preparado, así que no hace falta que se " +
          "agote nadie.",
        short: "Elige Sin defensa: Voltereta parará el golpe y tú sigues preparado.",
        doThis: "Elige Sin defensa",
      },
      "defend-yourself": {
        title: "¿Quién se lleva el golpe?",
        body:
          "[[defend|Defiende]] con Spiderman y sufrirá 3 menos, pero seguirá [[exhaustCost|agotado]] todo tu próximo " +
          "turno. Sin defensa lo sufre todo y sigue preparado. Un aliado, si tienes, puede sufrirlo todo por ti.",
        short:
          "Un aliado puede sufrirlo todo. O Spiderman sufre 3 menos y queda agotado, o lo sufre todo y sigue preparado.",
        doThis: "Elige quién se lleva el golpe",
      },
      "play-backflip": {
        title: "¡Ahora, Voltereta!",
        body:
          "Voltereta hacia atrás cuesta 0 y evita el golpe entero, con carta de Aumento y todo. Las cartas que " +
          "dicen Interrupción o Respuesta esperan en tu mano a su momento, y el juego te pregunta cuando llega.",
        short: "Usa Voltereta hacia atrás: cuesta 0 y evita el golpe entero, con Aumento y todo.",
        doThis: "Usa Voltereta hacia atrás",
      },
      "encounter-choice": {
        title: "Elige tu veneno",
        body:
          "Muestra la carta de Encuentro de esta ronda. Esta te hace elegir al llegar: 2 de daño " +
          "para ti o 1 de Amenaza más. Tienes Vida de sobra y una forma de curarte, así que sufre el daño. Con menos " +
          "Vida, o con más margen en el plan, elige lo otro.",
        short: "Tienes Vida de sobra y puedes curarte. Sufre los 2 de daño.",
        doThis: "Muestra la carta y sufre 2 de daño",
      },
      "encounter-choice-hurt": {
        title: "Elige tu veneno",
        body:
          "Muestra la carta de Encuentro de esta ronda. Esta te hace elegir al llegar: 2 de daño " +
          "para ti o 1 de Amenaza más. Estás herido, así que mira los dos números. Elige lo que te deje más lejos de " +
          "perder.",
        short: "Estás herido. Elige lo que te deje más lejos de perder.",
        doThis: "Muestra la carta y elige",
      },
    },
  },
  "minions-and-allies": {
    waitingCopy: "Empieza al principio de la ronda 3.",
    steps: {
      "spotlight-minion": {
        title: "Tienes compañía",
        body:
          "Terrorista de Hydra está enfrentado a ti. Actúa después de Rino en cada fase del villano hasta que lo " +
          "derrotes, así que te cuesta algo cada ronda. Solo tiene 2 de Vida, y el ataque de Spiderman hace 2.",
      },
      "play-jessica": {
        title: "Llama a Jessica Jones",
        body:
          "Juégala primero. Un [[ally|aliado]] puede actuar el mismo turno en que llega, así que ahora mismo es un " +
          "ataque más. El poder de la justicia paga 2 por ella, porque también es una carta de Justicia.",
        tip: "Juega a tus aliados antes de atacar.",
        doThis: "Toca a Jessica Jones para jugarla",
        doThisSmallScreen: "Toca a Jessica Jones y luego Jugar",
        payWith: ["Toca El poder de la justicia: da 2", "Toca Primeros auxilios para el que falta"],
      },
      "flip-first": {
        title: "Sigues siendo Peter",
        body:
          "Peter no puede atacar ni intervenir, y mientras seas él el plan de Rino avanza más deprisa. [[flip|Cambia]] " +
          "primero a Spiderman. Puedes hacerlo una vez cada ronda.",
        doThis: "Cambia a Spiderman",
      },
      "attack-bomber": {
        title: "Acaba con el Terrorista",
        body:
          "Ahora hay dos enemigos, así que Atacar pregunta a quién le pegas. Usa a Spiderman contra el Terrorista: sus 2 " +
          "de daño son justo lo que hace falta, y Sala de interrogatorios solo funciona si derrotas tú al esbirro, no " +
          "si lo hace un aliado.",
        doThis: "Pulsa Atacar y elige a Spiderman",
        pickSource: "Elige a Spiderman",
        pickTarget: "Elige a Terrorista de Hydra",
      },
      "interrogation-room": {
        title: "La sala da sus frutos",
        body:
          "¿Te acuerdas de Sala de interrogatorios, de tu primer turno? Has derrotado a un esbirro, así que puede quitar " +
          "1 de [[threat|Amenaza]] del plan. Una respuesta es como una interrupción, solo que justo después de que pase " +
          "algo.",
        short: "Usa Sala de interrogatorios: quita 1 de Amenaza del plan, gratis.",
        doThis: "Usa Sala de interrogatorios",
        confirmTarget: "Confirma su plan como objetivo",
      },
      "attack-with-jessica": {
        title: "Ahora, Jessica",
        body:
          "Jessica tiene su propio ataque. Primero los esbirros y, si no queda ninguno, pega a Rino. Sufre 1 de " +
          "[[consequentialDamage|daño derivado]] cada vez que ataca o interviene: es la pequeña marca bajo su ATQ. Los " +
          "aliados se desgastan, así que úsalos mientras los tengas.",
        doThis: "Ataca con Jessica Jones",
        pickSource: "Elige a Jessica Jones",
        pickTarget: "Elige a Terrorista de Hydra",
      },
    },
  },
  "back-to-peter": {
    steps: {
      "flip-back": {
        title: "Hora de volver a ser Peter",
        body:
          "Cuando Spiderman ya haya actuado, [[flip|cambia]] otra vez. Como Peter puedes curarte, robas hasta 6 y " +
          "Rino hace avanzar su plan en vez de pegarte. El precio es más Amenaza, así que hazlo cuando el plan tenga " +
          "margen.",
        doThis: "Cambia a Peter Parker",
      },
      "stay-spider-man": {
        title: "De momento, sigue siendo Spiderman",
        body:
          "Peter puede curarse y roba hasta 6, así que de vez en cuando conviene [[flip|cambiar]] a él. Pero si Rino no " +
          "encuentra a un héroe hace avanzar su plan, y está demasiado cerca de completarse. Intervén primero y cambia " +
          "cuando tenga margen.",
      },
      "aunt-may-heals": {
        title: "Deja que ayude la Tía May",
        body:
          "La Tía May espera desde tu primer turno. Se [[exhaustCost|agota]] para curar a Peter hasta 4. Su carta dice " +
          "Acción de Alter ego, así que solo te ayuda mientras eres Peter.",
        tip: "Peter también puede Recuperar para curarse 3, pero eso lo agota. La Tía May no.",
        doThis: "Toca a la Tía May y pulsa su botón rojo",
      },
      "play-web-shooter": {
        title: "Prepara el próximo turno",
        body:
          "Científico está disponible otra vez: funciona una vez cada ronda. Úsalo para jugar Lanzarredes, una mejora que " +
          "ayuda a Spiderman a pagar cartas tres veces. Jugar pronto lo que se queda mejora todos tus turnos " +
          "siguientes.",
        doThis: "Toca Lanzarredes para jugarla",
        doThisSmallScreen: "Toca Lanzarredes y luego Jugar",
        payWith: ["Toca Científico para pagarla"],
      },
      "turn-in-short": {
        title: "Tu turno, en breve",
        body:
          "1. Mira la Amenaza. Si una mala ronda puede completar su plan, intervén primero.\n" +
          "2. Juega lo que se queda: aliados, mejoras, apoyos.\n" +
          "3. Quita de en medio a los esbirros y luego pega a Rino.\n" +
          "4. ¿Herido? Cambia a Peter y cúrate si el plan da margen.\n" +
          "5. Guárdate una carta para su turno.",
        tip: "En cualquier orden, y juega cuantas cartas puedas pagar.",
      },
    },
  },
};
