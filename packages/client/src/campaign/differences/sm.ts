/**
 * Sinister Motives' "What's different in this mission" points (#1681): MC27 pp. 5, 6, 9, 11, 13, 15, 17 and 22, and the
 * scenarios' own cards.
 */
import { SM_HEAL_CARDS, smAsksAgainAfter } from "../sm-heal-cards.js";
import type { DifferenceSentence, MissionDifference, MissionDifferences } from "./difference.js";

const COMMUNITY_SERVICE: DifferenceSentence = {
  campaign: true,
  en: "So is a random Community Service side scheme, worth 1 more if you defeat it.",
  es: "También un plan secundario de Servicios comunitarios al azar, que vale 1 más si lo derrotáis.",
};

const COMMUNITY_SERVICE_CARDS = ["27176", "27177", "27178", "27179", "27180"];
/** The Six as issue #5's minions (Sinister Assault). */
const SIX_AS_MINIONS = ["27158", "27159", "27160", "27161", "27162", "27163"];

const OSBORN_TECH_CARDS = ["27147", "27148", "27149", "27150", "27151", "27152"];

/** Every issue's Public Outcry and Smear Campaign, and issues #1 to #4's Community Service (the setup lists). */
const extraCards = (
  id: string,
  page: string,
  add: readonly DifferenceSentence[] = [COMMUNITY_SERVICE],
): MissionDifference => ({
  id,
  from: "campaign",
  title: { en: "The city is watching", es: "La ciudad os observa" },
  text: {
    en: "Public Outcry starts in play. Defeating minions and side schemes can take its notoriety counters off, and removing the last one is worth 1 reputation if you win. Smear Campaign, which can put 2 back, is shuffled into the encounter deck.",
    es: "Clamor popular empieza en juego. Derrotar esbirros y planes secundarios puede quitarle contadores de mala fama, y quitar el último vale 1 de reputación si ganáis. Campaña de difamación, que puede devolverle 2, se baraja en el mazo de encuentros.",
  },
  page,
  cards: ["27174a", "27175", ...(add.includes(COMMUNITY_SERVICE) ? COMMUNITY_SERVICE_CARDS : [])],
  add,
});

/** Issues #3 and #4: Venom (190) fights beside you, and Snitches Get Stitches comes with him. */
const venomAlly = (id: string, page: string): MissionDifference => ({
  id,
  from: "campaign",
  title: { en: "Venom is on your side", es: "Veneno está de vuestro lado" },
  text: {
    en: "Venom starts in play as an ally of the first player. Snitches Get Stitches is in the encounter deck: while it is attached to him, every villain attack hits Venom instead, and if one defeats him, you lose 1 victory point when reputation is counted.",
    es: "Veneno empieza en juego como aliado del jugador inicial. No hay traición sin castigo está en el mazo de encuentros: mientras esté vinculada a él, todos los ataques de los villanos van contra Veneno, y si uno lo derrota, perdéis 1 punto de victoria al contar la reputación.",
  },
  page,
  cards: ["27190", "27181"],
});

/** What this run's log brings into issues #2 to #5; `scenario` prices the full heal (`SM_HEAL_CARDS`). */
const carried = (
  id: string,
  page: string,
  scenario: keyof typeof SM_HEAL_CARDS,
  add: readonly DifferenceSentence[] = [],
  cards: readonly string[] = [],
): MissionDifference => {
  const healCost = SM_HEAL_CARDS[scenario];
  const asksAgain = smAsksAgainAfter(scenario);
  // Rejoining starts at scenario 2, so only from 3 on can a player have sat the last one out.
  const couldHaveSatOut = scenario > 2;
  return {
    id,
    from: "campaign",
    onlyWithAdd: true,
    title: { en: "Carried in from before", es: "Lo que traéis de antes" },
    text: { en: "Your earlier issues shape this setup.", es: "Los números anteriores marcan esta preparación." },
    page,
    cards: [...OSBORN_TECH_CARDS, ...cards],
    add: [
      {
        when: { flag: "reputation", is: true },
        campaign: true,
        en: "Every Setup box you have reached on the reputation track applies, good or bad.",
        es: "Se aplican todas las casillas de Preparación que habéis alcanzado en el registro de reputación, buenas o malas.",
      },
      {
        when: { flag: "osbornTech", is: true },
        campaign: true,
        en: "That includes the Osborn Tech in your log, shuffled into the encounter deck.",
        es: "Eso incluye la Tecnología de Osborn de vuestro registro, que se baraja en el mazo de encuentros.",
      },
      {
        expertCampaign: true,
        campaign: true,
        en: `Expert campaign: you start with the hit points you had left, or at your identity's printed hit points if you take ${healCost} facedown encounter ${healCost === 1 ? "card" : "cards"}.`,
        es: `Campaña experta: empiezas con los puntos de vida que te quedaban, o con los impresos en tu identidad si te das ${healCost} ${healCost === 1 ? "carta" : "cartas"} de encuentro boca abajo.`,
      },
      {
        expertCampaign: true,
        seatsAtLeast: 2,
        campaign: true,
        en: `A player who was defeated in${couldHaveSatOut ? ", or sat out," : ""} the last issue may rejoin by taking ${healCost === 1 ? "that card" : "those cards"}, or sit this one out${asksAgain ? " and be asked again at the next" : ""}.`,
        es: `Quien fuera derrotado en el número anterior${couldHaveSatOut ? ", o no lo jugara," : ""} puede volver dándose ${healCost === 1 ? "esa carta" : "esas cartas"}, o no jugar este${asksAgain ? " y decidir de nuevo en el siguiente" : ""}.`,
      },
      ...add,
    ],
  };
};

export const SM_DIFFERENCES: MissionDifferences = {
  sandman: [
    {
      id: "sandman-sand",
      from: "scenario",
      title: { en: "Sand in the streets", es: "Arena en las calles" },
      text: {
        en: "City Streets starts in play with 4 sand counters. When Sandman's attack damages your identity, City Streets' Surging Sands ability adds 1, then discards a card from the encounter deck for each counter there. Other cards set it off too. Once per round, each player in hero form can exhaust a character to remove counters equal to its ATK.",
        es: "Calles de la ciudad empieza en juego con 4 contadores de arena. Cuando un ataque del Hombre de Arena daña a tu identidad, la capacidad Acumulación de arena de Calles de la ciudad añade 1 y luego descarta una carta del mazo de encuentros por cada contador que haya allí. Otras cartas también la activan. Una vez por ronda, cada jugador en forma de héroe puede agotar un personaje para quitar tantos contadores como su ATQ.",
      },
      page: "MC27 p. 9",
      cards: ["27061", "27064a", "27065", "27066", "27067", "27068", "27070", "27072"],
      add: [
        {
          expertCampaign: true,
          campaign: true,
          en: "Expert campaign: setup adds 2 more sand counters, then resolves Surging Sands once.",
          es: "Campaña experta: la preparación añade 2 contadores de arena más y luego resuelve Acumulación de arena una vez.",
        },
      ],
    },
    {
      id: "sandman-deck",
      from: "scenario",
      title: { en: "An empty deck hurts", es: "Agotar el mazo duele" },
      text: {
        en: "Each time the encounter deck runs out, the main scheme gets an acceleration token. Here, each token put on it also deals 3 indirect damage to the first player.",
        es: "Cada vez que se agota el mazo de encuentros, el plan principal recibe una ficha de aceleración. Aquí, cada ficha que recibe inflige además 3 de daño indirecto al jugador inicial.",
      },
      page: "MC27 p. 9",
      cards: ["27064a"],
    },
    extraCards("sandman-extras", "MC27 p. 9"),
    {
      id: "sandman-reputation",
      from: "campaign",
      title: { en: "Winning earns reputation", es: "Ganar da reputación" },
      text: {
        en: "You earn your victory points, plus 1 each for no side schemes, no minions, no threat on the main scheme, no defeated heroes, and fewer acceleration tokens than players. The track gives rewards and penalties for the rest of the campaign.",
        es: "Ganáis vuestros puntos de victoria, más 1 por cada una de estas: sin planes secundarios, sin esbirros, sin amenaza en el plan principal, sin héroes derrotados y con menos fichas de aceleración que jugadores. El registro da recompensas y castigos para el resto de la campaña.",
      },
      page: "MC27 pp. 5, 6, 9, 22",
      add: [
        {
          expertCampaign: true,
          campaign: true,
          en: "Expert campaign: the hit points you have left carry into issue #2.",
          es: "Campaña experta: los puntos de vida que os queden pasan al número 2.",
        },
        {
          expertCampaign: true,
          seatsAtLeast: 2,
          campaign: true,
          en: "In every issue, a player who is defeated while the team wins misses the cards each player is given right after that win.",
          es: "En cada número, quien sea derrotado aunque el equipo gane se pierde las cartas que recibe cada jugador justo después de esa victoria.",
        },
      ],
    },
  ],
  venom: [
    {
      id: "venom-boost",
      from: "scenario",
      title: { en: "Every hit makes him angrier", es: "Cada golpe lo enfurece más" },
      text: {
        en: "Each attack by you or your allies that damages Venom puts a facedown boost card on your identity. When he activates against you, he takes them all.",
        es: "Cada ataque tuyo o de tus aliados que dañe a Veneno pone una carta de Aumento boca abajo en tu identidad. Cuando se activa contra ti, se las lleva todas.",
      },
      page: "MC27 p. 11",
      cards: ["27073", "27076a"],
      add: [
        {
          en: "Against Venom III it is 2 for the first attack each turn.",
          es: "Contra Veneno III son 2 por el primer ataque de cada turno.",
        },
      ],
    },
    {
      id: "venom-bell",
      from: "scenario",
      title: { en: "Ring the bell", es: "Haced sonar la campana" },
      text: {
        en: "Bell Tower starts in play, quiet. When an attack would damage Venom, you may put that damage there as chime counters instead. At 3 per player it rings: Venom takes 1 extra damage each time, and the counters absorb damage his attacks would deal to identities.",
        es: "Campanario empieza en juego, en silencio. Cuando un ataque vaya a dañar a Veneno, podéis poner ese daño allí como contadores de campanada. Con 3 por jugador, suena: Veneno sufre 1 de daño adicional cada vez, y los contadores absorben el daño que sus ataques harían a las identidades.",
      },
      page: "MC27 p. 11",
      cards: ["27073", "27076a", "27077a"],
    },
    extraCards("venom-extras", "MC27 p. 11"),
    carried("venom-carried", "MC27 pp. 6, 11, 22", 2, [
      {
        expertCampaign: true,
        campaign: true,
        en: "Each identity also starts with 1 facedown boost card on it.",
        es: "Además, cada identidad empieza con 1 carta de Aumento boca abajo.",
      },
    ]),
  ],
  mysterio: [
    {
      id: "mysterio-deck",
      from: "scenario",
      title: { en: "Nightmares in your deck", es: "Pesadillas en tu mazo" },
      text: {
        en: "Encounter cards can end up in your own deck. When you would draw or discard one from it, it is dealt to you facedown and you draw a card.",
        es: "Puede haber cartas de encuentro en tu propio mazo. Cuando vayas a robar o descartar una de él, se te da boca abajo y robas una carta.",
      },
      page: "MC27 pp. 13, 15",
      cards: ["27084", "27087a", "27102a"],
      add: [
        {
          expertCampaign: true,
          campaign: true,
          en: "Expert campaign: setup shuffles 2 encounter cards into each player's deck.",
          es: "Campaña experta: en la preparación se barajan 2 cartas de encuentro en el mazo de cada jugador.",
        },
        {
          campaign: true,
          en: "Each Illusion card still in your decks when you win adds 1 threat to Light at the End in issue #4.",
          es: "Cada carta de Ilusión que siga en vuestros mazos cuando ganéis añadirá 1 de amenaza a La luz al final del túnel en el número 4.",
        },
      ],
    },
    {
      id: "mysterio-apparition",
      from: "scenario",
      title: { en: "Don't hit the phantoms too hard", es: "No golpeéis demasiado a los fantasmas" },
      text: {
        en: "Each player starts engaged with a Shifting Apparition, which has Guard. Defeat it with more damage than it needed, and an encounter card is shuffled into your deck.",
        es: "Cada jugador empieza enfrentado a una Aparición omnipresente, que tiene Guardia. Si la derrotas con más daño del necesario, se baraja una carta de encuentro en tu mazo.",
      },
      page: "MC27 p. 13",
      cards: ["27087a", "27091"],
    },
    venomAlly("mysterio-venom", "MC27 pp. 13, 22"),
    extraCards("mysterio-extras", "MC27 p. 13"),
    carried("mysterio-carried", "MC27 pp. 6, 13, 22", 3),
  ],
  "sinister-six": [
    {
      id: "six-escape",
      from: "scenario",
      title: { en: "Escape, don't defeat them", es: "Escapad, no los derrotéis" },
      text: {
        en: "You win by escaping: clear Light at the End, then clear its other side. Turning it over brings in another villain, if one is set aside, and puts new threat on it.",
        es: "Ganáis escapando: quitad toda la amenaza de La luz al final del túnel y luego la de su otra cara. Al darle la vuelta entra otro villano, si queda alguno apartado, y se le pone amenaza nueva.",
      },
      page: "MC27 p. 15",
      cards: ["27100a", "27102a", "27102b"],
    },
    {
      id: "six-active",
      from: "scenario",
      title: { en: "Several villains, one active", es: "Varios villanos, uno activo" },
      text: {
        en: "One more villain than players starts in play. Each villain phase only the one with the active counter takes the usual activation, and their card says when it moves on. Defeating a villain removes threat from a side scheme, but they can come back.",
        es: "Empieza en juego un villano más que jugadores. En cada fase del villano, solo el que tiene el contador de villano activo hace la activación habitual, y su carta indica cuándo pasa al siguiente. Derrotar a un villano quita amenaza de un plan secundario, pero puede volver.",
      },
      page: "MC27 pp. 15, 17",
      cards: ["27094", "27095", "27096", "27097", "27098", "27099", "27100a", ...SIX_AS_MINIONS],
      add: [
        {
          campaign: true,
          en: "Each villain in play when you win is shuffled into issue #5's encounter deck as a minion.",
          es: "Cada villano en juego cuando ganéis se baraja como esbirro en el mazo de encuentros del número 5.",
        },
      ],
    },
    venomAlly("six-venom", "MC27 pp. 15, 22"),
    extraCards("six-extras", "MC27 p. 15"),
    carried(
      "six-carried",
      "MC27 pp. 6, 15, 22",
      4,
      [
        {
          when: { flag: "wakingNightmare", is: true },
          campaign: true,
          en: "Light at the End starts with 1 extra threat for each Illusion card left in your decks in issue #3.",
          es: "La luz al final del túnel empieza con 1 de amenaza adicional por cada carta de Ilusión que quedó en vuestros mazos en el número 3.",
        },
      ],
      ["27102a"],
    ),
  ],
  "venom-goblin": [
    {
      id: "goblin-schemes",
      from: "scenario",
      title: { en: "Three main schemes", es: "Tres planes principales" },
      text: {
        en: "Lower, Midtown and Upper Manhattan are all in play, and each gains its own threat every villain phase. A filled one becomes a symbiote environment. With two of those in play, you lose.",
        es: "Lower, Midtown y Upper Manhattan están en juego a la vez, y cada uno acumula su propia amenaza en cada fase del villano. El que se complete se convierte en un entorno simbionte. Con dos en juego, perdéis.",
      },
      page: "MC27 p. 17",
      cards: ["27116a", "27117b", "27118b", "27119b"],
    },
    {
      id: "goblin-glider",
      from: "scenario",
      title: { en: "Follow the glider", es: "Seguid el planeador" },
      text: {
        en: 'Encounter cards that say "the main scheme" mean the one with the glider counter. After Venom Goblin activates, it moves to the main scheme with the least threat and adds threat there, sets off its Special ability, or both. Your own cards can choose any of the three.',
        es: 'Las cartas de encuentro que dicen "el plan principal" se refieren al que tiene el contador de planeador. Después de que el Duende Veneno se active, pasa al plan principal con menos amenaza y allí añade amenaza, activa su capacidad Especial o ambas cosas. Vuestras cartas pueden elegir cualquiera de los tres.',
      },
      page: "MC27 p. 17",
      cards: ["27113", "27116a", "27116b"],
    },
    extraCards("goblin-extras", "MC27 p. 17", []),
    carried(
      "goblin-carried",
      "MC27 pp. 6, 17, 22",
      5,
      [
        {
          when: { flag: "lastOnesStanding", is: true },
          campaign: true,
          en: "The villains in play when you won issue #4 are minions in the encounter deck.",
          es: "Los villanos en juego cuando ganasteis el número 4 son esbirros en el mazo de encuentros.",
        },
      ],
      SIX_AS_MINIONS,
    ),
    {
      id: "goblin-last-chance",
      from: "campaign",
      expertCampaign: true,
      title: { en: "Expert campaign: one chance", es: "Campaña experta: una sola oportunidad" },
      text: {
        en: "Each main scheme starts with 1 more threat per player. Lose this issue and the campaign is lost.",
        es: "Cada plan principal empieza con 1 de amenaza más por jugador. Si perdéis este número, perdéis la campaña.",
      },
      page: "MC27 p. 17",
    },
  ],
};
