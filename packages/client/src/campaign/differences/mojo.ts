/**
 * MojoMania's "What's different in this mission" points (#1681): the insert's pp. 5, 7, 9, 11, 13, 14, 16 and 17 (cited
 * as "Insert", as the battle lines do), and the scenarios' own cards.
 */
import type { DifferenceSentence, MissionDifference, MissionDifferences } from "./difference.js";

/** Expert Campaign, issues #2 and #3 (insert pp. 13 and 17). */
const CARRIED_HP: DifferenceSentence = {
  expertCampaign: true,
  campaign: true,
  en: "Expert campaign: you start with the hit points you had left, and may take a facedown encounter card to heal in full.",
  es: "Campaña experta: empiezas con los puntos de vida que te quedaban y puedes quedarte una carta de encuentro boca abajo para curarte del todo.",
};

const KEPT_HP: DifferenceSentence = {
  expertCampaign: true,
  campaign: true,
  en: "Expert campaign: the hit points you have left carry over too.",
  es: "Campaña experta: también se conservan los puntos de vida que te queden.",
};

/** What comes back from the issue before: the recorded cards and Longshot (insert pp. 13 and 17). */
const carried = (id: string, page: string, cards: { readonly en: string; readonly es: string }): MissionDifference => ({
  id,
  from: "campaign",
  title: { en: "From your last show", es: "De tu última serie" },
  text: {
    en: `Each player may start with ${cards.en} already in play, taken from any player's deck. The main scheme gains threat equal to the total cost.`,
    es: `Cada jugador puede empezar con ${cards.es} ya en juego, del mazo de cualquier jugador. El plan principal recibe tanta amenaza como el coste total.`,
  },
  page,
  cards: ["39071"],
  add: [
    {
      when: { flag: "longshotInPlay", is: true },
      campaign: true,
      en: "Longshot was in play when you won the last issue, so one player may reveal him now; otherwise he is shuffled into the encounter deck.",
      es: "Longshot estaba en juego cuando ganaste el número anterior, así que un jugador puede mostrarlo ahora; si no, se baraja en el mazo de encuentros.",
    },
    {
      when: { flag: "longshotInPlay", is: false },
      campaign: true,
      en: "Longshot wasn't in play when you won the last issue, so he is shuffled into the encounter deck.",
      es: "Longshot no estaba en juego cuando ganaste el número anterior, así que se baraja en el mazo de encuentros.",
    },
    CARRIED_HP,
  ],
});

export const MOJO_DIFFERENCES: MissionDifferences = {
  magog: [
    {
      id: "magog-ratings",
      from: "scenario",
      title: { en: "Win over the crowd", es: "Gánate al público" },
      text: {
        en: "You win when The Challengers has 10 ratings counters per player, and lose when The Champion does. When the main scheme would fill, it empties instead and The Champion gains 2 per player.",
        es: "Ganas cuando Los aspirantes tiene 10 contadores de Audiencia por jugador, y pierdes cuando los tiene El campeón. Cuando el plan principal vaya a completarse, en vez de eso se vacía y El campeón recibe 2 por jugador.",
      },
      page: "Insert p. 7",
      cards: ["39001a", "39001b", "39002a", "39003a", "39004a"],
      add: [
        {
          expert: false,
          en: "Each time MaGog attacks and damages a character, The Champion gains 1.",
          es: "Cada vez que MaGog ataque e inflija daño a un personaje, El campeón recibe 1.",
        },
        {
          expert: true,
          en: "Expert: each time MaGog attacks and damages a character, The Champion gains 2.",
          es: "Experto: cada vez que MaGog ataque e inflija daño a un personaje, El campeón recibe 2.",
        },
      ],
    },
    {
      id: "magog-gets-up",
      from: "scenario",
      title: { en: "MaGog always gets back up", es: "MaGog siempre se levanta" },
      text: {
        en: "Defeating MaGog doesn't win. His hit points reset instead, and each player is dealt a facedown encounter card.",
        es: "Derrotar a MaGog no te da la victoria. En vez de eso se restablece su vida y cada jugador recibe una carta de encuentro boca abajo.",
      },
      page: "Insert p. 7",
      cards: ["39001a", "39001b", "39004a"],
      add: [
        {
          expert: false,
          en: "The Challengers gains 3 ratings counters per player each time.",
          es: "Los aspirantes recibe 3 contadores de Audiencia por jugador cada vez.",
        },
        {
          expert: true,
          en: "Expert: The Challengers gains 2 ratings counters per player each time.",
          es: "Experto: Los aspirantes recibe 2 contadores de Audiencia por jugador cada vez.",
        },
      ],
    },
    {
      id: "magog-longshot",
      from: "campaign",
      title: { en: "Look out for Longshot", es: "Busca a Longshot" },
      text: {
        en: "Longshot is shuffled into the encounter deck. If he is in play when you win, one player may reveal him at the start of issue #2.",
        es: "Longshot se baraja en el mazo de encuentros. Si está en juego cuando ganes, un jugador puede mostrarlo al empezar el número 2.",
      },
      page: "Insert pp. 9, 13",
      cards: ["39071"],
    },
    {
      id: "magog-log",
      from: "campaign",
      title: { en: "What the log keeps", es: "Lo que guarda el registro" },
      text: {
        en: "If you win, this issue's genre set is checked off, so you can't pick it in issue #2. Each player may record a support or upgrade they control costing 2 or less (3 or less while The Champion is on its Booing Crowd side), to start with it in play later.",
        es: "Si ganas, se marca el conjunto de género de este número, así que no podrás elegirlo en el número 2. Cada jugador puede anotar un Apoyo o una Mejora que controle y cueste 2 o menos (3 o menos mientras El campeón tenga boca arriba su cara Abucheos), para empezar más adelante con esa carta en juego.",
      },
      page: "Insert p. 9",
      cards: ["39003a"],
      add: [KEPT_HP],
    },
  ],
  spiral: [
    {
      id: "spiral-escaped",
      from: "scenario",
      title: { en: "You have to catch her first", es: "Primero hay que atraparla" },
      text: {
        en: "While Spiral is on her Escaped side, she can't take damage, no threat can be removed from the main scheme, and she schemes instead of attacking. If the main scheme fills, you lose.",
        es: "Mientras Espiral tenga boca arriba su cara Fugada, no puede sufrir daño, no puede quitarse amenaza del plan principal y ejecuta el Plan en vez de atacar. Si se completa el plan principal, pierdes.",
      },
      page: "Insert p. 11",
      cards: ["39012a", "39015a"],
    },
    {
      id: "spiral-shows",
      from: "scenario",
      title: { en: "Keep changing the channel", es: "Sigue cambiando de canal" },
      text: {
        en: "Each time The Search for Spiral is cleared, the top card of the show deck is revealed: a new show, or Cornered!, which flips Spiral so you can hurt her. In hero form you can take 2 damage to remove 3 threat from The Search for Spiral. Enough teleport counters on Spiral and she escapes again.",
        es: "Cada vez que se despeja La búsqueda de Espiral, se muestra la primera carta del mazo de Series: una serie nueva o ¡Acorralada!, que da la vuelta a Espiral para que puedas herirla. En forma de héroe puedes sufrir 2 de daño para quitar 3 de amenaza de La búsqueda de Espiral. Con suficientes contadores de Teleportarse sobre Espiral, vuelve a fugarse.",
      },
      page: "Insert p. 11",
      cards: ["39012a", "39016", "39017"],
    },
    {
      id: "spiral-sets",
      from: "campaign",
      title: { en: "Three fresh genres", es: "Tres géneros nuevos" },
      text: {
        en: "You pick three genre sets that aren't checked off in the campaign log. If you win, those are checked off too.",
        es: "Eliges tres conjuntos de género que no estén marcados en el registro de campaña. Si ganas, también se marcan.",
      },
      page: "Insert pp. 13, 14",
    },
    carried("spiral-carried", "Insert p. 13", { en: "the card they recorded", es: "la carta que anotó" }),
    {
      id: "spiral-log",
      from: "campaign",
      title: { en: "What the log keeps", es: "Lo que guarda el registro" },
      text: {
        en: "Win, and the log keeps whether Longshot is in play. Each player may also record another support or upgrade they control costing 2 or less, or 3 or less if the main scheme has under 10 threat per player.",
        es: "Si ganas, el registro guarda si Longshot está en juego. Además, cada jugador puede anotar otro Apoyo u otra Mejora que controle y cueste 2 o menos, o 3 o menos si el plan principal tiene menos de 10 de amenaza por jugador.",
      },
      page: "Insert p. 14",
      cards: ["39071"],
      add: [KEPT_HP],
    },
  ],
  mojo: [
    {
      id: "mojo-cameras",
      from: "scenario",
      title: { en: "Fame weighs on you", es: "La fama pesa" },
      text: {
        en: "The main scheme starts with 10 threat per player, and you lose at 25 per player. After each of your turns in hero form, Mojo discards cards from the encounter deck and puts 1 threat on your hero for each one that isn't from his own set. When a character flips or leaves play, its threat moves to the main scheme.",
        es: "El plan principal empieza con 10 de amenaza por jugador, y pierdes con 25 por jugador. Después de cada turno tuyo en forma de héroe, Mojo descarta cartas del mazo de encuentros y pone 1 de amenaza sobre tu héroe por cada una que no sea de su propio conjunto. Cuando un personaje se da la vuelta o abandona el juego, su amenaza pasa al plan principal.",
      },
      page: "Insert p. 16",
      cards: ["39022", "39025a"],
    },
    {
      id: "mojo-wheel",
      from: "scenario",
      title: { en: "The wheel keeps turning", es: "La ruleta no para" },
      text: {
        en: "One genre set starts in play, and one more per player is set aside. Each time the encounter deck resets, the Wheel of Genres brings one in and the first player is dealt 2 more facedown encounter cards. If the deck resets with none left, you lose.",
        es: "Un conjunto de género empieza en juego y se aparta uno más por jugador. Cada vez que se restablece el mazo de encuentros, la Ruleta de géneros trae uno y el jugador inicial recibe 2 cartas de encuentro boca abajo más. Si el mazo se restablece y no queda ninguno, pierdes.",
      },
      page: "Insert p. 16",
      cards: ["39025a", "39026a"],
    },
    {
      id: "mojo-sets",
      from: "campaign",
      title: { en: "Fresh genres first", es: "Primero, géneros nuevos" },
      text: {
        en: "You pick the genre sets that aren't checked off in the campaign log. Only when those run out may you pick checked-off ones.",
        es: "Eliges los conjuntos de género que no estén marcados en el registro de campaña. Solo cuando se acaben puedes elegir los marcados.",
      },
      page: "Insert p. 17",
    },
    carried("mojo-carried", "Insert p. 17", { en: "each card they recorded", es: "cada carta que anotó" }),
  ],
};
