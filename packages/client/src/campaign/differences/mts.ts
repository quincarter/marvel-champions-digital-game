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
      title: { en: "A breach follows you", es: "La brecha te sigue" },
      text: {
        en: "Security Breach is in the encounter deck. If the main scheme reaches stage 2 and you still win, it follows you into issues #2 and #3.",
        es: "Violación de seguridad está en el mazo de Encuentros. Si el plan principal llega a la etapa 2 y aun así ganas, te seguirá a los números 2 y 3.",
      },
      page: "MC21 pp. 7, 13, 17",
      cards: ["21181", "21074a"],
    },
    {
      id: "maw-hp",
      from: "campaign",
      expertCampaign: true,
      title: { en: "Hit points carry over", es: "Los puntos de vida se arrastran" },
      text: {
        en: "Expert campaign: the hit points you have left carry into the next issue.",
        es: "Campaña experta: los puntos de vida que te queden pasan al número siguiente.",
      },
      page: "MC21 p. 7",
    },
  ],
  "tower-defense": [
    {
      id: "tower-two",
      from: "scenario",
      title: { en: "Two villains at once", es: "Dos villanos a la vez" },
      text: {
        en: "Two villains, two main schemes. Each villain phase, only the villain whose scheme has Focused Defense activates; it switches after each player phase. Neither can be defeated while the other has hit points.",
        es: "Dos villanos, dos planes principales. En cada fase del villano solo se activa el villano cuyo plan tenga Defensa tenaz, que cambia tras cada fase de jugadores. Ninguno puede ser derrotado mientras al otro le queden puntos de vida.",
      },
      page: "MC21 pp. 10, 11",
      cards: ["21092", "21095", "21098a", "21101"],
    },
    {
      id: "tower-tower",
      from: "scenario",
      title: { en: "Guard the Tower", es: "Protege la Torre" },
      text: {
        en: "Avengers Tower can take damage. At 9 per player it turns to its Damaged side; fill that side the same way and you lose.",
        es: "La Torre de los Vengadores puede recibir daño. Con 9 por jugador pasa a su cara Dañada; si esa cara se llena igual, pierdes.",
      },
      page: "MC21 p. 11",
      cards: ["21100a"],
    },
    {
      id: "tower-shawarma",
      from: "campaign",
      title: { en: "Shawarma, then a hunter", es: "Shawarma y una cazadora" },
      text: {
        en: "Defeat Save the Shawarma Place: Shawarma joins your decks and Black Swan appears. Win without defeating her and she is back in issue #3.",
        es: "Derrota Salvar el local de shawarmas: Shawarma entra en tus mazos y aparece Cisne Negro. Si ganas sin derrotarla, volverá en el número 3.",
      },
      page: "MC21 p. 13",
      cards: ["21182a", "21182b", "21183"],
    },
    {
      id: "tower-carry",
      from: "campaign",
      title: { en: "Damage carries over", es: "Los daños se arrastran" },
      text: {
        en: "If the Tower is on its Damaged side when you win, each hero takes 3 damage at the start of issue #3.",
        es: "Si la Torre está en su cara Dañada cuando ganes, cada héroe recibe 3 de daño al empezar el número 3.",
      },
      page: "MC21 pp. 13, 17",
      cards: ["21100a"],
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
      cards: ["17022", "21181"],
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
      cards: ["21111", "21114a", "21129", "21130", "21131", "21132", "21133", "21134", "21135"],
    },
    {
      id: "thanos-sanctuary",
      from: "scenario",
      title: { en: "Sanctuary protects him", es: "Santuario lo protege" },
      text: {
        en: "The Sanctuary side scheme starts in play. While it is there, your cards cannot damage Thanos.",
        es: "El Plan secundario Santuario empieza en juego. Mientras siga ahí, tus cartas no pueden dañar a Thanos.",
      },
      page: "MC21 p. 16",
      cards: ["21111", "21114a", "21116"],
    },
    {
      id: "thanos-half",
      from: "scenario",
      title: { en: "Half of everything", es: "La mitad de todo" },
      text: {
        en: "If the main scheme reaches stage 2, each player shuffles their discard pile into their deck, then removes the top half from the game.",
        es: "Si el plan principal llega a la etapa 2, cada jugador baraja su pila de descartes con su mazo y luego retira del juego la mitad superior.",
      },
      page: "MC21 p. 16",
      cards: ["21114a"],
      add: [
        {
          campaign: true,
          en: "Win from there and you also discard half your deck at the start of issues #4 and #5.",
          es: "Si ganas desde ahí, además descartarás medio mazo al empezar los números 4 y 5.",
        },
      ],
    },
    {
      id: "thanos-hack",
      from: "campaign",
      title: { en: "Hack the ship", es: "Piratea la nave" },
      text: {
        en: "Defeat Hack Sanctuary's Computer to bring out Defensive Protocols. Beat that within 2 player phases or each player gets a System Shock. Win without beating it, and System Shock joins your decks in issues #4 and #5.",
        es: "Derrota Piratear los sistemas de Santuario para que salgan los Protocolos de defensa. Véncelos en 2 fases de jugadores o cada jugador recibe un Calambrazo. Si ganas sin vencerlos, Calambrazo entra en tus mazos en los números 4 y 5.",
      },
      page: "MC21 p. 17",
      cards: ["21184a", "21184b", "21185"],
    },
    {
      id: "thanos-carried",
      from: "campaign",
      onlyWithAdd: true,
      list: true,
      title: { en: "Carried in from before", es: "Lo que traes de antes" },
      text: {
        en: "Your earlier issues shape this setup.",
        es: "Los números anteriores marcan esta preparación.",
      },
      page: "MC21 p. 17",
      cards: ["21100a", "21180b", "21181", "21182b", "21183"],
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
      title: { en: "Free Odin first", es: "Primero, libera a Odín" },
      text: {
        en: "Hela can't be beaten while Odin is captive: she only flips to Wounded, until a side scheme is defeated. Free him, then defeat her. If captive Odin leaves play, you lose.",
        es: "No puedes vencer a Hela mientras Odín esté cautivo: solo pasa a Herida, hasta que se derrote un Plan secundario. Libéralo y después derrótala. Si Odín sale del juego estando cautivo, pierdes.",
      },
      page: "MC21 p. 20",
      cards: ["21136a", "21137a", "21138a", "21139a"],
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
      cards: ["21136a", "21139a", "21140", "21141", "21142", "21143", "21144", "21145"],
    },
    {
      id: "hela-gifts",
      from: "campaign",
      title: { en: "Help for Asgard", es: "Ayuda para Asgard" },
      text: {
        en: "Find the Norn Stones starts in play; threat comes off it only while Hela is Wounded. Win after defeating it and the Norn Stones go with you to issue #5. Odin goes too if Retrieve Odin's Armor, which needs Odin freed, is in the victory display.",
        es: "En busca de las piedras de las nornas empieza en juego; solo se le quita amenaza con Hela Herida. Si ganas tras derrotarlo, las piedras van al número 5. Odín también irá si Recuperar la armadura de Odín, que exige haberlo liberado, está en la zona de victoria.",
      },
      page: "MC21 p. 21",
      cards: ["21136a", "21139a", "21186a", "21186b", "21187a"],
    },
    {
      id: "hela-extras",
      from: "campaign",
      title: { en: "At the start", es: "Al empezar" },
      list: true,
      text: {
        en: "Summoned Back is in the encounter deck: it brings your nemesis minion.",
        es: "Convocado de entre los muertos está en el mazo de Encuentros: trae a tu Esbirro Archienemigo.",
      },
      page: "MC21 p. 21",
      cards: ["21114a", "21183", "21185", "21188"],
      add: [...LATE_CARRIED, PERSISTENT_HP],
    },
  ],
  loki: [
    {
      id: "loki-last-chance",
      from: "campaign",
      expertCampaign: true,
      title: { en: "No retry", es: "Sin reintento" },
      text: {
        en: "Expert campaign: if you lose this game, you lose the campaign.",
        es: "Campaña experta: si pierdes esta partida, pierdes la campaña.",
      },
      page: "MC21 p. 25",
    },
    {
      id: "loki-many",
      from: "scenario",
      title: { en: "More than one Loki", es: "Más de un Loki" },
      text: {
        en: "A Loki picked at random starts. Defeat him and another takes his place, keeping attachments, status cards and counters (a Stalwart Loki drops stunned and confused cards). Lokis you must have in the victory display to win: {victoryCount}.",
        es: "Empieza un Loki al azar. Si lo derrotas, otro ocupa su lugar y conserva Accesorios, cartas de estado y contadores (un Loki con Firmeza pierde las de Aturdido y Confundido). Lokis que debe haber en la zona de victoria para ganar: {victoryCount}.",
      },
      page: "MC21 p. 24",
      cards: ["21160", "21161", "21162", "21163", "21164", "21165a"],
    },
    {
      id: "loki-gauntlet",
      from: "scenario",
      title: { en: "He holds the Gauntlet", es: "Él tiene el Guantelete" },
      text: {
        en: "Loki wears the Infinity Gauntlet, so Infinity Stones act against you when he activates. War in Asgard starts in play; defeating it reveals a Stone and swaps in another Loki.",
        es: "Loki lleva el Guantelete del Infinito, así que las Gemas actúan contra ti cuando se activa. Guerra en Asgard empieza en juego; derrotarlo muestra una Gema y cambia de Loki.",
      },
      page: "MC21 p. 24",
      cards: ["21129", "21130", "21131", "21132", "21133", "21134", "21135", "21160", "21165a", "21167"],
    },
    {
      id: "loki-allies",
      from: "campaign",
      title: { en: "Open the dungeons", es: "Abre las mazmorras" },
      text: {
        en: "Open the Dungeons starts in play. Defeating it gives each player a captive ally, and then Jormungand attaches to Loki and gives him more hit points.",
        es: "Abrir las mazmorras empieza en juego. Derrotarlo da a cada jugador un Aliado cautivo, y después Jormungand se vincula a Loki y le da más puntos de vida.",
      },
      page: "MC21 p. 25",
      cards: ["21160", "21189a", "21189b"],
    },
    {
      id: "loki-carried",
      from: "campaign",
      list: true,
      title: { en: "Carried in from before", es: "Lo que traes de antes" },
      text: {
        en: "Summoned Back is in the encounter deck: it brings your nemesis minion.",
        es: "Convocado de entre los muertos está en el mazo de Encuentros: trae a tu Esbirro Archienemigo.",
      },
      page: "MC21 p. 25",
      cards: ["21114a", "21139a", "21183", "21185", "21187a", "21188"],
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
  ],
};
