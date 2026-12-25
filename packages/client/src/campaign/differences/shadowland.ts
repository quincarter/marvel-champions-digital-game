/**
 * Shadowland's "What's different in this mission" points (#1681): MC65 pp. 6, 8, 9, 10, 12-15 and 17, and the scenarios'
 * own cards. The box's cards have no Spanish printing, so its card names stay in English.
 */
import type { DifferenceSentence, MissionDifference, MissionDifferences } from "./difference.js";

const VILLAINS = ["65012a", "65013a", "65014a", "65015a", "65016a", "65017a"] as const;

/** Expert Campaign, missions 2 and 3 (MC65 pp. 14 and 17). */
const CARRIED_HP: DifferenceSentence = {
  expertCampaign: true,
  campaign: true,
  en: "Expert campaign: you start with the hit points you had left, and may take a facedown encounter card to heal in full.",
  es: "Campaña experta: empiezas con los puntos de vida que te quedaban y puedes quedarte una carta de encuentro boca abajo para curarte del todo.",
};

/** What a win writes in the log (MC65 pp. 9, 10 and 15). */
function record(
  id: string,
  page: string,
  lead: { readonly en: string; readonly es: string },
  cards: readonly string[] = [],
): MissionDifference {
  return {
    id,
    from: "campaign",
    title: { en: "What the log keeps", es: "Lo que guarda el registro" },
    text: {
      en: `${lead.en}The log marks each player whose Creeping Corruption is OVERPOWERING. Each player may also record a support or upgrade they control that costs 2 or less, to start with it in play later for 1 corruption counter.`,
      es: `${lead.es}El registro marca a cada jugador cuya Creeping Corruption esté en OVERPOWERING. Además, cada jugador puede anotar un Apoyo o una Mejora que controle y cueste 2 o menos, para empezar más adelante con esa carta en juego a cambio de 1 contador de corrupción.`,
    },
    page,
    cards: ["65072a", ...cards],
    add: [
      {
        expertCampaign: true,
        campaign: true,
        en: "Expert campaign: the hit points you have left carry over too.",
        es: "Campaña experta: también se conservan los puntos de vida que te queden.",
      },
    ],
  };
}

export const SHADOWLAND_DIFFERENCES: MissionDifferences = {
  "shadows-in-the-night": [
    {
      id: "night-positions",
      from: "scenario",
      title: { en: "Street or rooftop", es: "Calle o azotea" },
      text: {
        en: "The heroes and the villain each have a position: The Streets Below or Atop the Tenshu. While they match, every character gets +1 ATK. While they differ, each attack does 1 less damage to each character, and no threat can be removed from the main scheme. The first player can pay to move the heroes.",
        es: "Los héroes y el villano tienen cada uno una posición: The Streets Below o Atop the Tenshu. Mientras coincidan, cada personaje recibe +1 ATQ. Mientras no coincidan, cada ataque inflige 1 de daño menos a cada personaje y no puede quitarse amenaza del plan principal. El jugador inicial puede pagar para mover a los héroes.",
      },
      page: "MC65 p. 8",
      cards: ["65003a", "65004a"],
    },
    {
      id: "night-two-sides",
      from: "scenario",
      title: { en: "Beat the villain twice", es: "Vence al villano dos veces" },
      text: {
        en: "The first time the villain would be defeated, it flips to a second side with full hit points and changes position, and each player is dealt a facedown encounter card. Defeat that side to win.",
        es: "La primera vez que el villano vaya a ser derrotado, se da la vuelta a una segunda cara con toda su vida y cambia de posición, y cada jugador recibe una carta de encuentro boca abajo. Derrota esa cara para ganar.",
      },
      cards: ["65001a", ...VILLAINS],
      add: [
        {
          expert: true,
          en: "Expert: the villain gets +1 SCH and 3 more hit points per player.",
          es: "Experto: el villano recibe +1 PLN y 3 puntos de vida más por jugador.",
        },
      ],
    },
    {
      id: "night-lockdown",
      from: "scenario",
      title: { en: "The fortress locks down", es: "La fortaleza se cierra" },
      text: {
        en: "When the main scheme reaches stage 2, the villain changes position and each player finds a minion and reveals it. If stage 2 fills, you lose.",
        es: "Cuando el plan principal llega a la etapa 2, el villano cambia de posición y cada jugador busca un Esbirro y lo muestra. Si se completa la etapa 2, pierdes.",
      },
      cards: ["65001a"],
    },
    {
      id: "night-corruption",
      from: "campaign",
      title: { en: "The corruption takes root", es: "La corrupción echa raíces" },
      text: {
        en: "Each player starts with Creeping Corruption: exhaust it and add a corruption counter to draw a card. At 5 it flips to its OVERPOWERING side, and at 5 more there, you are defeated. The other Black Flower cards are in the encounter deck, and the main scheme starts with 1 extra threat per player.",
        es: "Cada jugador empieza con Creeping Corruption: agótala y añádele un contador de corrupción para robar una carta. Con 5 se da la vuelta a su cara OVERPOWERING y, con otros 5 en ella, quedas fuera de combate. Las demás cartas de Black Flower están en el mazo de encuentros, y el plan principal empieza con 1 de amenaza adicional por jugador.",
      },
      page: "MC65 p. 9",
      cards: ["65072a"],
    },
    record(
      "night-log",
      "MC65 pp. 9, 10",
      {
        en: "If a player is Daredevil or Elektra, the villain of that name is never drawn. If you win, the villain you beat won't be drawn again either, though some of them return later as minions. ",
        es: "Si alguien juega con Daredevil o Elektra, el villano de ese nombre nunca sale. Si ganas, el villano al que venciste tampoco volverá a salir, aunque algunos regresan más tarde como Esbirros. ",
      },
      ["65013a", "65014a"],
    ),
  ],
  "shadow-labyrinth": [
    {
      id: "maze-corridors",
      from: "scenario",
      title: { en: "The maze is the villain", es: "El villano es el laberinto" },
      text: {
        en: "Shifting Corridors can't be defeated: damage to it removes that much threat from the main scheme instead. When it would activate, it loses 1 passage counter and reveals a trap instead. If it runs out of them, you lose.",
        es: "No se puede derrotar a Shifting Corridors: el daño que sufra quita en su lugar esa misma cantidad de amenaza del plan principal. Cuando vaya a activarse, en vez de eso pierde 1 contador de pasadizo y muestra una trampa. Si se queda sin contadores, pierdes.",
      },
      page: "MC65 p. 13",
      cards: ["65037", "65038a"],
      add: [
        {
          expert: false,
          en: "It starts with 10 per player.",
          es: "Empieza con 10 por jugador.",
        },
        {
          expert: true,
          en: "Expert: it starts with 7 per player, not 10.",
          es: "Experto: empieza con 7 por jugador en vez de 10.",
        },
      ],
    },
    {
      id: "maze-last-room",
      from: "scenario",
      title: { en: "Someone waits in the last room", es: "Alguien espera en la última sala" },
      text: {
        en: "Remove the last threat from the main scheme to reach stage 2, where a Dark Protégé villain takes over. Defeat them to win. If stage 2 fills, you lose. Thwarting it reveals a trap, once per round for each player.",
        es: "Quita la última amenaza del plan principal para llegar a la etapa 2, donde un villano Dark Protégé toma el relevo. Derrótalo para ganar. Si se completa la etapa 2, pierdes. Intervenir contra ella muestra una trampa, una vez por ronda para cada jugador.",
      },
      cards: ["65038a", ...VILLAINS],
      add: [
        {
          expert: true,
          en: "Expert: they arrive on side B and activate against each player.",
          es: "Experto: llega con la cara B y se activa contra cada jugador.",
        },
      ],
    },
    {
      id: "maze-traps",
      from: "scenario",
      title: { en: "The trap deck", es: "El mazo de trampas" },
      text: {
        en: "Traps have a deck of their own. Most let you choose: Avoid costs you a card or resources, Disarm costs more but gives something back, and Trip sets the trap off. Whisper in the Dark brings your villain in early instead, as a minion.",
        es: "Las trampas tienen su propio mazo. La mayoría te deja elegir: Avoid te cuesta una carta o recursos, Disarm cuesta más pero da algo a cambio y Trip activa la trampa. Whisper in the Dark, en cambio, adelanta la llegada de tu villano como Esbirro.",
      },
      page: "MC65 p. 12",
      cards: ["65040", "65050", "65051", "65052", "65053", "65054", "65055", "65056"],
    },
    {
      id: "maze-corruption",
      from: "campaign",
      title: { en: "The corruption came with you", es: "La corrupción viene contigo" },
      text: {
        en: "Each player starts with Creeping Corruption, with 1 counter if theirs was OVERPOWERING when you won issue #1. You may start with the card you recorded in play for 1 more counter. The other Black Flower cards are in the encounter deck, and the main scheme has 3 extra threat per player to clear.",
        es: "Cada jugador empieza con Creeping Corruption, con 1 contador si la suya estaba en OVERPOWERING al ganar el número 1. Puedes empezar con la carta que anotaste en juego por 1 contador más. Las demás cartas de Black Flower están en el mazo de encuentros, y hay que quitar 3 de amenaza adicional por jugador del plan principal.",
      },
      page: "MC65 p. 14",
      cards: ["65072a"],
      add: [CARRIED_HP],
    },
    record("maze-log", "MC65 p. 15", { en: "", es: "" }),
  ],
  "heart-of-shadow": [
    {
      id: "heart-corruption",
      from: "scenario",
      title: { en: "He wants you corrupted", es: "Quiere corromperte" },
      text: {
        en: "Each player has a Creeping Corruption. Krahllak and many of his cards let you add a corruption counter to avoid something worse. At 5 it flips to its OVERPOWERING side, and at 5 more there, you are defeated.",
        es: "Cada jugador tiene una Creeping Corruption. Krahllak y muchas de sus cartas te dejan añadir un contador de corrupción para evitar algo peor. Con 5 se da la vuelta a su cara OVERPOWERING y, con otros 5 en ella, quedas fuera de combate.",
      },
      cards: ["65057", "65060a", "65072a"],
    },
    {
      id: "heart-ritual",
      from: "scenario",
      title: { en: "The ritual has two halves", es: "El ritual tiene dos mitades" },
      text: {
        en: "When stage 1 of the main scheme would fill, it empties instead, and each player chooses 2 corruption counters, or 3 damage and a facedown encounter card. Defeating Krahllak's first stage starts stage 2. Each player then discards a random card from hand if their Creeping Corruption is OVERPOWERING, or else a card they control (in expert mode, each is also dealt a facedown encounter card). From then on, each villain phase, each player adds 1 corruption counter or puts 3 threat there. If stage 2 fills, you lose.",
        es: "Cuando vaya a completarse la etapa 1 del plan principal, en vez de eso se vacía y cada jugador elige entre 2 contadores de corrupción, o 3 de daño y una carta de encuentro boca abajo. Al derrotar la primera etapa de Krahllak empieza la etapa 2. Cada jugador descarta entonces una carta al azar de su mano si su Creeping Corruption está en OVERPOWERING o, si no, una carta que controle (en modo experto, además recibe una carta de encuentro boca abajo). Desde entonces, en cada fase del villano, cada jugador añade 1 contador de corrupción o pone allí 3 de amenaza. Si se completa la etapa 2, pierdes.",
      },
      cards: ["65057", "65060a", "65072a"],
    },
    {
      id: "heart-carried",
      from: "campaign",
      title: { en: "What you carried here", es: "Lo que has traído hasta aquí" },
      text: {
        en: "Your Creeping Corruption starts with 1 counter for each earlier issue you won with it OVERPOWERING. You may start with the cards you recorded in play, for 1 more counter each.",
        es: "Tu Creeping Corruption empieza con 1 contador por cada número anterior que ganaste con ella en OVERPOWERING. Puedes empezar con las cartas que anotaste en juego, por 1 contador más cada una.",
      },
      page: "MC65 p. 17",
      cards: ["65072a"],
      add: [CARRIED_HP],
    },
    {
      id: "heart-proteges",
      from: "campaign",
      title: { en: "The other protégés", es: "Los otros protegidos" },
      text: {
        en: "Archpriestess, Gorgon, Lady Bullseye and White Tiger are here as minions. Each player is dealt one at random as a facedown encounter card, and any left over are shuffled into the encounter deck.",
        es: "Archpriestess, Gorgon, Lady Bullseye y White Tiger están aquí como Esbirros. Cada jugador recibe uno al azar como carta de encuentro boca abajo, y los que sobren se barajan en el mazo de encuentros.",
      },
      page: "MC65 p. 17",
      cards: ["65020", "65021", "65022", "65023"],
    },
  ],
};
