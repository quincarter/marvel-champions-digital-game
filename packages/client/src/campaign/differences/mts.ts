/**
 * The Mad Titan's Shadow's "What's different in this mission" points (#1681): MC21 pp. 6, 7, 10, 11, 13, 16, 17, 20, 21,
 * 24 and 25 and the scenarios' own cards; the log fields are `@mc/cards`' `campaigns/mts.ts`.
 */
import type { DifferenceSentence, MissionDifferences } from "./difference.js";

/** Expert Campaign, issues #2 to #5 (MC21 p. 25 "Persistent Damage"; each issue's setup list). */
const PERSISTENT_HP: DifferenceSentence = {
  expertCampaign: true,
  campaign: true,
  en: "Expert campaign: you start with the hit points you had left, and may place an acceleration token on a main scheme to heal in full.",
  es: "Campaña experta: empiezas con los puntos de vida que te quedaban y puedes poner una ficha de aceleración en un plan principal para curarte del todo.",
};

const flag = (name: string, is = true) => ({ flag: name, is });

/** Carried into issues #4 and #5 alike (MC21 pp. 21, 25). */
const LATE_CARRIED: readonly DifferenceSentence[] = [
  {
    when: flag("shawarmaInPool"),
    campaign: true,
    en: "A Shawarma is in each player's deck.",
    es: "Cada jugador tiene un Shawarma en su mazo.",
  },
  {
    when: flag("systemShockInPool"),
    campaign: true,
    en: "A System Shock is in each player's deck.",
    es: "Cada jugador tiene un Calambrazo en su mazo.",
  },
  {
    when: flag("infinityStones1BCompleted"),
    campaign: true,
    en: "Each player discards the top half of their deck, because The Infinity Stones was completed in issue #3.",
    es: "Cada jugador descarta la mitad superior de su mazo, porque en el número 3 se completó Las Gemas del Infinito.",
  },
];

export const MTS_DIFFERENCES: MissionDifferences = {
  "ebony-maw": [
    {
      id: "maw-spells",
      from: "scenario",
      title: { en: "Spells count down", es: "Los hechizos se agotan" },
      text: {
        en: "Spell cards sit in your play area with invocation counters. Each time Ebony Maw activates against you, each loses 1, and a Spell that loses its last one goes off.",
        es: "Las cartas de Hechizo se quedan en tu zona de juego con contadores de Invocación. Cada vez que Fauces Negras se activa contra ti, cada una pierde 1, y el Hechizo que pierde el último se desata.",
      },
      page: "MC21 p. 6",
      cards: ["21071", "21076", "21077", "21078", "21079"],
    },
    {
      id: "maw-cosmo",
      from: "campaign",
      title: { en: "Cosmo needs a hand", es: "Cosmo necesita ayuda" },
      text: {
        en: "Secure the Landing Pad starts in play. Defeat it and Cosmo joins the first player; win too, and he is back in issue #3.",
        es: "Asegurar la plataforma de aterrizaje empieza en juego. Si lo derrotas, Cosmo se une al jugador inicial; si además ganas, volverá en el número 3.",
      },
      page: "MC21 p. 7",
      cards: ["21180a", "21180b"],
    },
    {
      id: "maw-breach",
      from: "campaign",
      title: { en: "A breach follows you", es: "La brecha os sigue" },
      text: {
        en: "Security Breach is in the encounter deck. If the main scheme reaches stage 2 and you still win, it follows you into issues #2 and #3.",
        es: "Violación de seguridad está en el mazo de Encuentros. Si el plan principal llega a la etapa 2 y aun así ganas, os seguirá a los números 2 y 3.",
      },
      page: "MC21 pp. 7, 13, 17",
      cards: ["21181", "21074a"],
      add: [
        {
          expertCampaign: true,
          campaign: true,
          en: "Expert campaign: the hit points you have left carry into the next issue.",
          es: "Campaña experta: los puntos de vida que os queden pasan al número siguiente.",
        },
      ],
    },
  ],
  "tower-defense": [
    {
      id: "tower-two",
      from: "scenario",
      title: { en: "Two villains at once", es: "Dos villanos a la vez" },
      text: {
        en: "Two villains and two main schemes. Only the villain matching Focused Defense activates, and it moves after each player phase. Neither villain can be defeated while the other has hit points left.",
        es: "Dos villanos y dos planes principales. Solo se activa el villano que corresponda a Defensa tenaz, que cambia de plan tras cada fase de jugadores. Ninguno puede ser derrotado mientras al otro le queden puntos de vida.",
      },
      page: "MC21 pp. 10, 11",
      cards: ["21092", "21095", "21101"],
    },
    {
      id: "tower-tower",
      from: "scenario",
      title: { en: "Guard the Tower", es: "Protege la Torre" },
      text: {
        en: "Avengers Tower can take damage. At 9 per player it turns to its Damaged side; fill that side the same way and you lose.",
        es: "La Torre de los Vengadores puede recibir daño. Con 9 por jugador pasa a su cara Dañada; si esa cara se llena igual, perdéis.",
      },
      page: "MC21 p. 11",
      cards: ["21100a"],
    },
    {
      id: "tower-shawarma",
      from: "campaign",
      title: { en: "Shawarma, then a hunter", es: "Shawarma y una cazadora" },
      text: {
        en: "Save the Shawarma Place starts in play. Defeating it shuffles Shawarma into your decks and brings out Black Swan. If she is not in the victory display when you win, even because she never came out, she returns in issue #3.",
        es: "Salvar el local de shawarmas empieza en juego. Derrotarlo mezcla Shawarma en vuestros mazos y hace salir a Cisne Negro. Si al ganar no está en la zona de victoria, aunque nunca haya salido, volverá en el número 3.",
      },
      page: "MC21 p. 13",
      cards: ["21182a", "21182b"],
      add: [
        {
          campaign: true,
          en: "Win after defeating the shop's scheme, and Shawarma is in your decks again from issue #3.",
          es: "Si ganas tras derrotar ese plan, Shawarma volverá a estar en vuestros mazos desde el número 3.",
        },
      ],
    },
    {
      id: "tower-carry",
      from: "campaign",
      title: { en: "Damage carries over", es: "Los daños se arrastran" },
      text: {
        en: "If the Tower is on its Damaged side when you win, each hero takes 3 damage at the start of issue #3.",
        es: "Si la Torre está en su cara Dañada cuando ganéis, cada héroe recibe 3 de daño al empezar el número 3.",
      },
      page: "MC21 pp. 13, 17",
      add: [PERSISTENT_HP],
    },
    {
      id: "tower-breach",
      from: "campaign",
      when: flag("securityBreachInPool"),
      title: { en: "The breach followed you", es: "La brecha os ha seguido" },
      text: {
        en: "Security Breach is in the encounter deck because Knowhere was breached in issue #1.",
        es: "Violación de seguridad está en el mazo de Encuentros porque Sapiencial fue asaltada en el número 1.",
      },
      page: "MC21 p. 13",
      cards: ["21181"],
    },
  ],
  thanos: [
    {
      id: "thanos-gauntlet",
      from: "scenario",
      title: { en: "The Infinity Gauntlet", es: "El Guantelete del Infinito" },
      text: {
        en: "One Stone starts in play. When Thanos activates against you, each Stone in play uses its Special ability and is discarded; with none in play, a new one comes out instead.",
        es: "Una Gema empieza en juego. Cuando Thanos se activa contra ti, cada Gema en juego usa su capacidad Especial y se descarta; si no hay ninguna, sale una nueva.",
      },
      page: "MC21 p. 16",
      cards: ["21129", "21114a"],
    },
    {
      id: "thanos-sanctuary",
      from: "scenario",
      title: { en: "Sanctuary protects him", es: "Santuario lo protege" },
      text: {
        en: "The Sanctuary side scheme starts in play. While it is there, your cards cannot damage Thanos.",
        es: "El Plan secundario Santuario empieza en juego. Mientras siga ahí, vuestras cartas no pueden dañar a Thanos.",
      },
      page: "MC21 p. 16",
      cards: ["21116", "21114a"],
    },
    {
      id: "thanos-half",
      from: "scenario",
      title: { en: "Half of everything", es: "La mitad de todo" },
      text: {
        en: "If the main scheme reaches stage 2, each player removes the top half of their deck from the game.",
        es: "Si el plan principal llega a la etapa 2, cada jugador retira del juego la mitad superior de su mazo.",
      },
      page: "MC21 p. 16",
      cards: ["21114a"],
      add: [
        {
          campaign: true,
          en: "Win from there and you also discard half your deck at the start of issues #4 and #5.",
          es: "Si ganáis desde ahí, además descartaréis medio mazo al empezar los números 4 y 5.",
        },
      ],
    },
    {
      id: "thanos-hack",
      from: "campaign",
      title: { en: "Hack the ship", es: "Piratead la nave" },
      text: {
        en: "Hack Sanctuary's Computer starts in play. Defeating it brings out Defensive Protocols, which must be beaten before 2 player phases end, or each player gets a System Shock in hand. Win without it in the victory display, and System Shock goes into your decks in issues #4 and #5.",
        es: "Piratear los sistemas de Santuario empieza en juego. Derrotarlo saca Protocolos de defensa, que hay que vencer antes de que acaben 2 fases de jugadores o cada jugador recibe un Calambrazo en la mano. Si ganáis sin él en la zona de victoria, Calambrazo entrará en vuestros mazos en los números 4 y 5.",
      },
      page: "MC21 p. 17",
      cards: ["21184a", "21184b", "21185"],
    },
    {
      id: "thanos-carried",
      from: "campaign",
      onlyWithAdd: true,
      title: { en: "Carried in from before", es: "Lo que traéis de antes" },
      text: {
        en: "Your earlier issues shape this setup.",
        es: "Los números anteriores marcan esta preparación.",
      },
      page: "MC21 p. 17",
      add: [
        {
          when: flag("cosmoInPool"),
          campaign: true,
          en: "Cosmo starts in play with the first player.",
          es: "Cosmo empieza en juego con el jugador inicial.",
        },
        {
          when: flag("blackSwanInPool"),
          campaign: true,
          en: "Black Swan starts engaged with the first player.",
          es: "Cisne Negro empieza enfrentada al jugador inicial.",
        },
        {
          when: flag("securityBreachInPool"),
          campaign: true,
          en: "Security Breach is in the encounter deck.",
          es: "Violación de seguridad está en el mazo de Encuentros.",
        },
        {
          when: flag("shawarmaInPool"),
          campaign: true,
          en: "A Shawarma is in each player's deck.",
          es: "Cada jugador tiene un Shawarma en su mazo.",
        },
        {
          when: flag("avengersTowerDamaged"),
          campaign: true,
          en: "Each hero takes 3 damage for the damaged Tower.",
          es: "Cada héroe recibe 3 de daño por la Torre dañada.",
        },
        PERSISTENT_HP,
      ],
    },
  ],
  hela: [
    {
      id: "hela-goal",
      from: "scenario",
      title: { en: "Free Odin first", es: "Primero, liberad a Odín" },
      text: {
        en: "While Odin is captive on the main scheme, defeating Hela only flips her to Wounded, where she cannot be defeated; defeating a side scheme flips her back. Free him, then defeat her to win. If Odin leaves play while on his Captive side, you lose.",
        es: "Mientras Odín esté cautivo en el plan principal, derrotar a Hela solo la pasa a Herida, donde no puede ser derrotada; derrotar un plan secundario la devuelve. Liberadlo y derrotadla para ganar. Si Odín sale del juego por su cara de Cautivo, perdéis.",
      },
      page: "MC21 p. 20",
      cards: ["21136a", "21138a", "21139a"],
    },
    {
      id: "hela-chain",
      from: "scenario",
      title: { en: "A chain of side schemes", es: "Una cadena de planes" },
      text: {
        en: "Odin is freed by defeating Gnipahellir, then Gjallerbru, then Hall of Nastrond, each guarded by a minion that stops its threat being removed. Each side scheme in the victory display makes Hela stronger.",
        es: "Odín se libera derrotando Gnipahellir, luego Gjallerbru y luego Salón de Nastrond, cada uno vigilado por un Esbirro que impide quitarle amenaza. Cada plan secundario en la zona de victoria hace más fuerte a Hela.",
      },
      page: "MC21 p. 20",
      cards: ["21140", "21141", "21142", "21143", "21144", "21145"],
    },
    {
      id: "hela-gifts",
      from: "campaign",
      title: { en: "Help for Asgard", es: "Ayuda para Asgard" },
      text: {
        en: "Find the Norn Stones starts in play; threat comes off it only while Hela is Wounded. Win after defeating it and the Norn Stones go with you to issue #5. Odin goes too if Retrieve Odin's Armor, which needs Odin freed, is in the victory display.",
        es: "En busca de las piedras de las nornas empieza en juego; solo se le quita amenaza con Hela Herida. Si ganáis tras derrotarlo, las piedras van al número 5. Odín también irá si Recuperar la armadura de Odín, que exige haberlo liberado, está en la zona de victoria.",
      },
      page: "MC21 p. 21",
      cards: ["21186a", "21186b"],
    },
    {
      id: "hela-extras",
      from: "campaign",
      title: { en: "Extra cards", es: "Cartas extra" },
      text: {
        en: "Summoned Back is in the encounter deck: it brings your nemesis minion.",
        es: "Convocado de entre los muertos está en el mazo de Encuentros: trae a vuestro Esbirro Némesis.",
      },
      page: "MC21 p. 21",
      cards: ["21188"],
      add: [...LATE_CARRIED, PERSISTENT_HP],
    },
  ],
  loki: [
    {
      id: "loki-many",
      from: "scenario",
      title: { en: "More than one Loki", es: "Más de un Loki" },
      text: {
        en: "A Loki picked at random starts. Defeat him and another takes his place, keeping attachments, status cards and counters. Lokis you must have in the victory display to win: {lokis}.",
        es: "Empieza un Loki al azar. Si lo derrotáis, otro ocupa su lugar y conserva Vínculos, cartas de estado y contadores. Lokis que debe haber en la zona de victoria para ganar: {lokis}.",
      },
      page: "MC21 p. 24",
      cards: ["21160", "21165a"],
    },
    {
      id: "loki-gauntlet",
      from: "scenario",
      title: { en: "He holds the Gauntlet", es: "Él tiene el Guantelete" },
      text: {
        en: "Loki wears the Infinity Gauntlet, so Infinity Stones act against you when he activates. War in Asgard starts in play; defeating it reveals a Stone and swaps in another Loki.",
        es: "Loki lleva el Guantelete del Infinito, así que las Gemas actúan contra vosotros cuando se activa. Guerra en Asgard empieza en juego; derrotarlo revela una Gema y cambia de Loki.",
      },
      page: "MC21 p. 24",
      cards: ["21129", "21167", "21165a"],
    },
    {
      id: "loki-allies",
      from: "campaign",
      title: { en: "Open the dungeons", es: "Abrid las mazmorras" },
      text: {
        en: "Open the Dungeons starts in play. Defeating it gives each player a captive ally, and then Jormungand attaches to Loki and gives him more hit points.",
        es: "Abrir las mazmorras empieza en juego. Derrotarlo da a cada jugador un Aliado cautivo, y después Jormungand se vincula a Loki y le da más puntos de vida.",
      },
      page: "MC21 p. 25",
      cards: ["21189a", "21189b"],
    },
    {
      id: "loki-carried",
      from: "campaign",
      title: { en: "Carried in from before", es: "Lo que traéis de antes" },
      text: {
        en: "Summoned Back is in the encounter deck: it brings your nemesis minion.",
        es: "Convocado de entre los muertos está en el mazo de Encuentros: trae a vuestro Esbirro Némesis.",
      },
      page: "MC21 p. 25",
      cards: ["21188"],
      add: [
        {
          when: flag("odinInPool"),
          campaign: true,
          en: "Odin starts in play on his King side.",
          es: "Odín empieza en juego por su cara de Rey.",
        },
        {
          when: flag("nornStoneInPool"),
          campaign: true,
          en: "Each player starts with a Norn Stone in play.",
          es: "Cada jugador empieza con una Piedra de las nornas en juego.",
        },
        ...LATE_CARRIED,
        PERSISTENT_HP,
      ],
    },
    {
      id: "loki-last-chance",
      from: "campaign",
      expertCampaign: true,
      title: { en: "No retry", es: "Sin reintento" },
      text: {
        en: "Expert campaign: if you lose this game, you lose the campaign.",
        es: "Campaña experta: si perdéis esta partida, perdéis la campaña.",
      },
      page: "MC21 p. 25",
    },
  ],
};
