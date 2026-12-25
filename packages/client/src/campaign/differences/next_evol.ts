/**
 * NeXt Evolution's "What's different in this mission" points (#1681): MC40 pp. 5-7, 9, 11, 14, 16 and 18 and the
 * scenarios' own cards; the log fields are `@mc/cards`' `campaigns/next_evol.ts`.
 */
import type { DifferenceSentence, MissionDifference, MissionDifferences } from "./difference.js";

const flag = (name: string, is = true) => ({ flag: name, is });

/** Expert Campaign, issues #2 to #5 (MC40 p. 7 "Persistent Damage"): each issue's setup list names its price. */
function persistentHp(id: string, page: string, price: "token" | "card"): MissionDifference {
  return {
    id,
    from: "campaign",
    expertCampaign: true,
    title: { en: "Your wounds stay", es: "Las heridas se quedan" },
    text:
      price === "token"
        ? {
            en: "Expert campaign: you start with the hit points you had left, and may place an acceleration token on the main scheme to heal in full. A player defeated in the last issue has to.",
            es: "Campaña experta: empiezas con los puntos de vida que te quedaban y puedes poner una ficha de aceleración en el plan principal para curarte del todo. Quien fue derrotado en el número anterior está obligado a hacerlo.",
          }
        : {
            en: "Expert campaign: you start with the hit points you had left, and may deal yourself a facedown encounter card to heal in full. A player defeated in the last issue has to.",
            es: "Campaña experta: empiezas con los puntos de vida que te quedaban y puedes repartirte una carta de Encuentro boca abajo para curarte del todo. Quien fue derrotado en el número anterior está obligado a hacerlo.",
          },
    page,
  };
}

/** The campaign's player side schemes with the environments on their backs, and the encounter card each one brings. */
const PICKS = [
  ...["40190a", "40191a", "40192a", "40193a", "40194a", "40195a"],
  ...["40190b", "40191b", "40192b", "40193b", "40194b", "40195b"],
  ...["40198", "40199", "40200", "40201", "40202", "40203"],
];
/** Each Marauder as a minion. */
const MARAUDER_MINIONS = ["40094", "40095", "40096", "40097", "40098", "40099", "40100"];

/** The campaign player side scheme picked at every issue's setup (MC40 p. 7), and what it leaves behind. */
function pickedScheme(id: string, page: string, issue: 1 | 2 | 3 | 4 | 5, add: readonly DifferenceSentence[] = []) {
  const first = issue === 1;
  const kept =
    issue === 5
      ? {
          en: "Defeat it and its environment helps you for the rest of this game.",
          es: "Si lo derrotáis, su entorno os ayuda durante el resto de la partida.",
        }
      : {
          en: "Defeat it and win, and you keep its environment for every later issue. Win without defeating it, and it leaves the campaign.",
          es: "Si lo derrotáis y ganáis, conserváis su entorno en todos los números siguientes. Si ganáis sin derrotarlo, sale de la campaña.",
        };
  return {
    id,
    from: "campaign",
    title: { en: "Pick a mission", es: "Elegid una misión" },
    text: {
      en: `1 campaign side scheme starts in play${first ? "" : ", one you haven't played in an earlier issue"}. You choose it the first time you play this issue, and a retry keeps the same one. ${kept.en} ${
        first
          ? "Its encounter card is shuffled into the encounter deck, in this issue and every later one."
          : "The encounter card of every one chosen so far is shuffled into the encounter deck."
      }`,
      es: `1 plan secundario de la campaña empieza en juego${first ? "" : ", uno que no hayáis jugado en un número anterior"}. Lo elegís la primera vez que jugáis este número, y si lo repetís sigue siendo el mismo. ${kept.es} ${
        first
          ? "Su carta de Encuentro se baraja en el mazo de Encuentros, en este número y en todos los siguientes."
          : "La carta de Encuentro de cada uno de los elegidos hasta ahora se baraja en el mazo de Encuentros."
      }`,
    },
    page,
    cards: PICKS,
    add,
  } satisfies MissionDifference;
}

/** Hope Summers's encounter set (MC40 p. 5), in issues #3 to #5. */
const HOPE = {
  en: "The first player controls Hope Summers, whose THW and ATK match their hero's. If she leaves play, you lose.",
  es: "El jugador inicial controla a Hope Summers, cuyas INT y ATQ son iguales a las de su héroe. Si deja el juego, perdéis.",
};

const hopeDamage = (field: string, issue: number, scheme: { en: string; es: string }): DifferenceSentence => ({
  when: flag(field),
  campaign: true,
  en: `The damage she had at the end of issue #${issue} comes back: on her, or as that much threat on ${scheme.en}, as you choose.`,
  es: `El daño que tenía al final del número ${issue} vuelve: en ella, o como esa misma cantidad de amenaza en ${scheme.es}, según elijáis.`,
});

const hopeRecorded = (next: number): DifferenceSentence => ({
  campaign: true,
  en: `Her damage when you win is recorded for issue #${next}.`,
  es: `El daño que tenga cuando ganéis se anota para el número ${next}.`,
});

const TELEPORTED = { en: "Teleported Away", es: "Teletransportado a otro lugar" };
const GRASP = { en: "Stryfe's Grasp", es: "En las garras de Dyscordia" };

export const NEXT_EVOL_DIFFERENCES: MissionDifferences = {
  "morlock-siege": [
    {
      id: "siege-marauders",
      from: "scenario",
      title: { en: "One Marauder after another", es: "Un Merodeador tras otro" },
      text: {
        en: "Seven Marauders wait in random order, one in play at a time. Put 3 of them under Routed to win. Each time one falls and you haven't won yet, the next activates against each player at once, with no damage, status cards or attachments carried over.",
        es: "Siete Merodeadores esperan en orden al azar, con uno en juego cada vez. Poned a 3 debajo de Vencidos para ganar. Cada vez que cae uno y aún no habéis ganado, el siguiente se activa enseguida contra cada jugador, sin heredar daño, cartas de estado ni accesorios.",
      },
      page: "MC40 p. 9",
      cards: ["40077a", "40081a", "40070a", "40071a", "40072a", "40073a", "40074a", "40075a", "40076a"],
      add: [
        {
          expert: true,
          en: "On Expert, the villain has retaliate 1 for each one under Routed.",
          es: "En Experto, el villano tiene Represalia 1 por cada uno que haya debajo de Vencidos.",
        },
      ],
    },
    {
      id: "siege-morlocks",
      from: "scenario",
      title: { en: "Save the Morlocks", es: "Salvad a los Morlocks" },
      text: {
        en: "By the third villain phase the Marauders get in, and each player gets a Morlock ally, or 2 if you play alone. An enemy that attacks you attacks a Morlock you control instead. If no Morlocks are left in play, or that stage fills, you lose.",
        es: "Como tarde en la tercera fase del villano, los Merodeadores entran y cada jugador recibe un aliado Morlock, o 2 si juegas en solitario. Un enemigo que te ataque atacará en su lugar a un Morlock que controles. Si no queda ningún Morlock en juego, o si esa etapa se llena, perdéis.",
      },
      page: "MC40 p. 9",
      cards: ["40077a", "40079"],
      add: [
        {
          campaign: true,
          en: "For each Morlock in play when you win, a player searches their deck for a card as issue #2 starts.",
          es: "Por cada Morlock que esté en juego cuando ganéis, un jugador busca una carta en su mazo al empezar el número 2.",
        },
        {
          expertCampaign: true,
          campaign: true,
          en: "Expert campaign: the hit points you have left when you win carry into issue #2 too.",
          es: "Campaña experta: los puntos de vida que os queden al ganar también pasan al número 2.",
        },
      ],
    },
    pickedScheme("siege-scheme", "MC40 pp. 7, 9", 1),
    {
      id: "siege-routed",
      from: "campaign",
      title: { en: "Routed for good", es: "Vencidos del todo" },
      text: {
        en: "If you win, the Marauders under Routed can't be the villain of issue #2.",
        es: "Si ganáis, los Merodeadores que estén debajo de Vencidos no pueden ser el villano del número 2.",
      },
      page: "MC40 pp. 9, 11",
      cards: ["40081a"],
    },
    {
      id: "siege-no-hope",
      from: "campaign",
      title: { en: "Hope isn't in your deck", es: "Hope no va en tu mazo" },
      text: {
        en: "In this campaign you can't include the basic Hope Summers ally in your deck.",
        es: "En esta campaña no puedes incluir en tu mazo a la aliada básica Hope Summers.",
      },
      page: "MC40 p. 6",
      cards: ["40204"],
    },
  ],
  "on-the-run": [
    {
      id: "run-twice",
      from: "scenario",
      title: { en: "Beat the same villain twice", es: "Derrotad dos veces al mismo villano" },
      text: {
        en: "One random Marauder has Hope, and you must defeat them twice. After the first time they are back at full, with 6 more hit points per hero, +1 SCH and +1 ATK, and Marauder minions gain guard. Each player also gets another Marauder minion, and every Marauder gets a tough status card.",
        es: "Un Merodeador al azar tiene a Hope, y hay que derrotarlo dos veces. Tras la primera vuelve con toda su vida y 6 puntos de vida más por héroe, +1 PLA y +1 ATQ, y los esbirros Merodeadores ganan Guardia. Además, cada jugador recibe otro esbirro Merodeador, y cada Merodeador recibe una carta de estado Duro.",
      },
      page: "MC40 p. 11",
      cards: ["40103a", "40105a", ...MARAUDER_MINIONS],
      add: [
        {
          expert: true,
          en: "On Expert, the villain gains steady then too.",
          es: "En Experto, el villano también gana entonces Tesón.",
        },
      ],
    },
    {
      id: "run-minions",
      from: "scenario",
      title: { en: "Marauders on every side", es: "Merodeadores por todas partes" },
      text: {
        en: "Each player starts with a Marauder minion engaged with them, and those minions have steady. While a Marauder minion is engaged with you, the villain schemes instead of attacking you, all game long.",
        es: "Cada jugador empieza enfrentado a un esbirro Merodeador, y esos esbirros tienen Tesón. Mientras tengas enfrentado a un esbirro Merodeador, el villano planea en vez de atacarte, durante toda la partida.",
      },
      page: "MC40 p. 11",
      cards: ["40103a", "40105a", ...MARAUDER_MINIONS],
    },
    {
      id: "run-carried",
      from: "campaign",
      title: { en: "What issue #1 left you", es: "Lo que os dejó el número 1" },
      onlyWithAdd: true,
      list: true,
      text: {
        en: "Issue #1 follows you here.",
        es: "El número 1 os sigue hasta aquí.",
      },
      page: "MC40 p. 11",
      cards: ["40079", "40081a"],
      add: [
        {
          when: flag("morlocksSaved"),
          campaign: true,
          en: "For each Morlock you saved, a player searches their deck for a card and adds it to their hand.",
          es: "Por cada Morlock que salvasteis, un jugador busca una carta en su mazo y la añade a su mano.",
        },
        {
          when: flag("maraudersDefeated"),
          campaign: true,
          en: "The Marauders you routed can't be the villain, though minions with their names can still appear.",
          es: "Los Merodeadores que vencisteis no pueden ser el villano, aunque aún pueden aparecer esbirros con sus nombres.",
        },
      ],
    },
    pickedScheme("run-scheme", "MC40 pp. 7, 11", 2, [
      {
        when: flag("environmentsEarned"),
        campaign: true,
        en: "The environment you earned in issue #1 is in play, and because of it each enemy starts with a tough status card.",
        es: "El entorno que ganasteis en el número 1 está en juego, y por eso cada enemigo empieza con una carta de estado Duro.",
      },
    ]),
    persistentHp("run-hit-points", "MC40 pp. 7, 11", "token"),
  ],
  juggernaut: [
    {
      id: "jugg-momentum",
      from: "scenario",
      title: { en: "Stop his momentum", es: "Frenad su Inercia" },
      text: {
        en: "Juggernaut gets +1 ATK for each momentum counter on him. While his Helmet is on, a hero can spend 3 resources of the same type to knock it off and remove them all. When the main scheme would fill, it empties instead: he gets another counter and attacks each player, even in alter-ego form.",
        es: "Juggernaut tiene +1 ATQ por cada contador de Inercia que lleve. Mientras lleve puesto el Casco, un héroe puede gastar 3 recursos del mismo tipo para quitárselo y retirarlos todos. Cuando el plan principal vaya a llenarse, en su lugar se vacía: Juggernaut recibe otro contador y ataca a cada jugador, incluso en forma de alter ego.",
      },
      page: "MC40 p. 14",
      cards: ["40118", "40121a", "40122a"],
    },
    {
      id: "jugg-hope",
      from: "scenario",
      title: { en: "Hope is with you", es: "Hope va con vosotros" },
      text: HOPE,
      page: "MC40 pp. 5, 14",
      cards: ["40130"],
      add: [hopeRecorded(4)],
    },
    {
      id: "jugg-black-tom",
      from: "campaign",
      title: { en: "Black Tom is here too", es: "Tom el Negro también está aquí" },
      text: {
        en: "Black Tom Cassidy and 1 Creeping Willow minion per hero are shuffled together. Each player is dealt one facedown as an encounter card, and the last goes into the encounter deck.",
        es: "Se barajan juntos Tom Cassidy el Negro y 1 esbirro Sauce animado por héroe. A cada jugador se le reparte uno boca abajo como carta de Encuentro, y el que queda va al mazo de Encuentros.",
      },
      page: "MC40 p. 14",
      cards: ["40132", "40133"],
    },
    {
      ...pickedScheme("jugg-scheme", "MC40 pp. 7, 14", 3, [
        {
          when: flag("environmentsEarned"),
          campaign: true,
          en: "The environments you have earned are in play, and Juggernaut starts with 1 more momentum counter for each.",
          es: "Los entornos que habéis ganado están en juego, y Juggernaut empieza con 1 contador de Inercia más por cada uno.",
        },
      ]),
      cards: [...PICKS, "40118"],
    },
    persistentHp("jugg-hit-points", "MC40 pp. 7, 14", "card"),
  ],
  "mister-sinister": [
    {
      id: "sinister-experiments",
      from: "scenario",
      title: { en: "He grows new powers", es: "Desarrolla poderes nuevos" },
      text: {
        en: "Two of his three experiments, picked at random, are main scheme stages. Each gives him Flight, Super Strength or Telepathy for the rest of the game and shuffles more cards into the encounter deck. In the last stage his attacks target Hope instead, but you can defend her. If that stage fills, you lose.",
        es: "Dos de sus tres experimentos, al azar, son etapas del plan principal. Cada uno le da Vuelo, Superfuerza o Telepatía durante el resto de la partida y baraja más cartas en el mazo de Encuentros. En la última etapa sus ataques van contra Hope en su lugar, pero podéis defenderla. Si esa etapa se llena, perdéis.",
      },
      page: "MC40 p. 16",
      cards: ["40139a", "40151", "40155", "40159", "40130"],
    },
    {
      id: "sinister-hope",
      from: "scenario",
      title: { en: "Hope is with you", es: "Hope va con vosotros" },
      text: HOPE,
      page: "MC40 pp. 5, 16",
      cards: ["40130", "40146"],
      add: [hopeDamage("hopeDamage3", 3, TELEPORTED), hopeRecorded(5)],
    },
    {
      id: "sinister-teleported",
      from: "campaign",
      title: { en: "First you have to find him", es: "Primero hay que encontrarlo" },
      text: {
        en: "Teleported Away starts in play. Until you clear it, Mister Sinister can't take damage, and he schemes instead of attacking. Its crisis icon also keeps you from removing threat from the main scheme.",
        es: "Teletransportado a otro lugar empieza en juego. Hasta que lo superéis, Mister Siniestro no puede recibir daño, y planea en vez de atacar. Además, su icono de Crisis os impide quitar amenaza del plan principal.",
      },
      page: "MC40 p. 16",
      cards: ["40136", "40146"],
      add: [
        {
          when: flag("environmentsEarned"),
          campaign: true,
          en: "It gets 1 more threat per hero for each environment you have earned.",
          es: "Recibe 1 más de amenaza por héroe por cada entorno que hayáis ganado.",
        },
      ],
    },
    pickedScheme("sinister-scheme", "MC40 pp. 7, 16", 4, [
      {
        when: flag("environmentsEarned"),
        campaign: true,
        en: "The environments you have earned are in play.",
        es: "Los entornos que habéis ganado están en juego.",
      },
    ]),
    persistentHp("sinister-hit-points", "MC40 pp. 7, 16", "token"),
  ],
  stryfe: [
    {
      id: "stryfe-last-chance",
      from: "campaign",
      expertCampaign: true,
      title: { en: "No retry", es: "Sin reintento" },
      text: {
        en: "Expert campaign: if you lose this game, you lose the campaign. You start with the hit points you had left, and may deal yourself a facedown encounter card to heal in full. A player defeated in the last issue has to.",
        es: "Campaña experta: si perdéis esta partida, perdéis la campaña. Empiezas con los puntos de vida que te quedaban y puedes repartirte una carta de Encuentro boca abajo para curarte del todo. Quien fue derrotado en el número anterior está obligado a hacerlo.",
      },
      page: "MC40 pp. 7, 18",
    },
    {
      id: "stryfe-hand",
      from: "scenario",
      title: { en: "He reads your hand", es: "Te lee la mano" },
      text: {
        en: "Count the cards of the most common type in your hand. Stryfe gets that much extra ATK when he attacks you, and in the first stage you add that much threat to the main scheme each villain phase, after you may discard 1 card.",
        es: "Cuenta las cartas del tipo más común en tu mano. Dyscordia recibe esa cantidad de ATQ adicional cuando te ataca, y en la primera etapa añades esa misma amenaza al plan principal en cada fase del villano, tras poder descartar 1 carta.",
      },
      page: "MC40 p. 18",
      cards: ["40163", "40166a"],
    },
    {
      id: "stryfe-hope",
      from: "scenario",
      title: { en: "Hope in his grasp", es: "Hope, en sus garras" },
      text: {
        en: `${HOPE.en} At first she can attack only Stryfe and thwart only Stryfe's Grasp. Once that scheme is cleared, or Stryfe loses a stage that isn't his last, it becomes Living Bomb. As soon as it does, each player has +2 hand size but every player card costs 1 more, and he can't be defeated until you clear it.`,
        es: `${HOPE.es} Al principio solo puede atacar a Dyscordia e intervenir en En las garras de Dyscordia. Cuando ese plan se quede sin amenaza, o Dyscordia pierda una etapa que no sea la última, se convierte en Bomba viviente. En ese momento cada jugador pasa a tener +2 al tamaño de su mano, pero cada carta de jugador cuesta 1 más, y no se le puede derrotar hasta que la superéis.`,
      },
      page: "MC40 pp. 5, 18",
      cards: ["40130", "40163", "40166a", "40168a", "40168b"],
      add: [
        {
          when: flag("environmentsEarned"),
          campaign: true,
          en: "Stryfe's Grasp starts with 1 more threat per hero for each environment you have earned.",
          es: "En las garras de Dyscordia empieza con 1 más de amenaza por héroe por cada entorno que hayáis ganado.",
        },
        hopeDamage("hopeDamage4", 4, GRASP),
      ],
    },
    {
      id: "stryfe-ambush",
      from: "campaign",
      title: { en: "He was waiting", es: "Os estaba esperando" },
      text: {
        en: "Before the first turn, each player discards from the encounter deck until a minion or a Psionic attachment turns up, and reveals it.",
        es: "Antes del primer turno, cada jugador descarta cartas del mazo de Encuentros hasta que salga un esbirro o un accesorio Psiónico, y lo muestra.",
      },
      page: "MC40 p. 18",
    },
    pickedScheme("stryfe-scheme", "MC40 pp. 7, 18", 5, [
      {
        when: flag("environmentsEarned"),
        campaign: true,
        en: "The environments you have earned are in play.",
        es: "Los entornos que habéis ganado están en juego.",
      },
    ]),
  ],
};
