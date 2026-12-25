/**
 * Mutant Genesis's "What's different in this mission" points (#1681): MC32 pp. 5, 7, 9, 10, 12, 15, 16, 18 and 19 and
 * the scenarios' own cards; the log fields are `@mc/cards`' `campaigns/mut_gen.ts`.
 */
import type { Bilingual, DifferenceSentence, MissionDifference, MissionDifferences } from "./difference.js";

const flag = (name: string, is = true) => ({ flag: name, is });

/** Expert Campaign, issues #2 to #5 (MC32 p. 5 "Persistent Damage"; each issue's setup list). */
const PERSISTENT_HP: DifferenceSentence = {
  expertCampaign: true,
  campaign: true,
  en: "Expert campaign: you start with the hit points you had left, and may place an acceleration token on the main scheme to heal in full. A player defeated in the last issue has to.",
  es: "Campaña experta: empiezas con los puntos de vida que te quedaban y puedes poner una ficha de aceleración en el plan principal para curarte del todo. Quien fue derrotado en el número anterior está obligado a hacerlo.",
};

/** Rictor, Boom Boom, Cannonball and Wolfsbane. */
const CAPTIVE_IDS = ["32089", "32090", "32091", "32092"];

const JUBILEE: DifferenceSentence = {
  when: flag("jubilee"),
  campaign: true,
  en: "Jubilee starts in play under the first player's control, unless she is one of your heroes. If she is not in play when you win, you lose her.",
  es: "Júbilo empieza en juego bajo el control del jugador inicial, salvo que sea una de vuestros héroes. Si no está en juego cuando ganéis, la perdéis.",
};

const CAPTIVES: DifferenceSentence = {
  when: flag("captives"),
  campaign: true,
  en: "You may shuffle each Captive ally recorded in issue #2 into a player's deck.",
  es: "Podéis barajar cada aliado Cautivo anotado en el número 2 en el mazo de un jugador.",
};

/** The ones held in issue #3 are out for good (MC32 p. 12), so issues #4 and #5 say so. */
const CAPTIVES_LEFT: readonly DifferenceSentence[] = [
  {
    ...CAPTIVES,
    en: "You may shuffle each Captive ally recorded in issue #2, except any still held when you won issue #3, into a player's deck.",
    es: "Podéis barajar en el mazo de un jugador cada aliado Cautivo anotado en el número 2, salvo los que seguían retenidos cuando ganasteis el número 3.",
  },
  {
    when: flag("heldAllies"),
    campaign: true,
    en: "The allies still held when you won issue #3 can't be used.",
    es: "Los aliados que seguían retenidos cuando ganasteis el número 3 no pueden usarse.",
  },
];

const FUTURE_PAST = ["32166", "32167", "32168", "32169", "32170"];

/** What the log puts into issues #2 to #5 (their setup lists): Future Past cards, role upgrades, allies, hit points. */
function carried(
  id: string,
  page: string,
  last: { readonly flag: string; readonly scheme: Bilingual & { readonly card: string }; readonly issue: number },
  add: readonly DifferenceSentence[],
  allies: readonly string[] = ["32088b", ...CAPTIVE_IDS],
): MissionDifference {
  return {
    id,
    from: "campaign",
    title: { en: "What you bring with you", es: "Lo que traéis con vosotros" },
    list: true,
    text: {
      en: "Each Future Past card that joined an earlier issue and hasn't left the campaign is shuffled into the encounter deck.",
      es: "Cada carta de Futuro pasado que entró en un número anterior y no ha salido de la campaña se baraja en el mazo de Encuentros.",
    },
    page,
    cards: [last.scheme.card, ...FUTURE_PAST, ...allies],
    add: [
      {
        when: flag(last.flag),
        campaign: true,
        en: `Each player starts with a random upgrade from their role, because ${last.scheme.en} was defeated in issue #${last.issue}.`,
        es: `Cada jugador empieza con una mejora de su rol al azar, porque ${last.scheme.es} fue derrotado en el número ${last.issue}.`,
      },
      {
        when: flag(last.flag, false),
        campaign: true,
        en: `Nobody starts with a role upgrade, because ${last.scheme.en} was not defeated in issue #${last.issue}.`,
        es: `Nadie empieza con una mejora de rol, porque ${last.scheme.es} no fue derrotado en el número ${last.issue}.`,
      },
      ...add,
      PERSISTENT_HP,
    ],
  };
}

const POLICE = { en: "Frightened Police", es: "Policías asustados", card: "32171a" };
const ENEMY = { en: "Enemy of My Enemy", es: "El enemigo de mi enemigo", card: "32172a" };
const PRISONERS = { en: "Find the Prisoners", es: "Localizar a los prisioneros", card: "32173a" };
const SURPRISE = { en: "Surprise Attack", es: "Ataque sorpresa", card: "32174a" };

/** Issues #1 to #4: the campaign's own side scheme, revealed at setup, and what defeating it brings. */
function sideScheme(
  id: string,
  page: string,
  scheme: Bilingual,
  next: number,
  starts: Bilingual,
  gives: Bilingual,
  cards: readonly string[],
): MissionDifference {
  return {
    id,
    from: "campaign",
    title: { en: "An extra side scheme", es: "Un plan secundario más" },
    text: {
      en: `${scheme.en} starts in play. ${starts.en}Defeat it and win, and each player starts issue #${next} with a role upgrade. ${gives.en} The price: a Future Past card joins the encounter deck.`,
      es: `${scheme.es} empieza en juego. ${starts.es}Si lo derrotáis y ganáis, cada jugador empieza el número ${next} con una mejora de rol. ${gives.es} El precio: una carta de Futuro pasado entra en el mazo de Encuentros.`,
    },
    page,
    cards,
  };
}

const NOTHING = { en: "", es: "" };

export const MUT_GEN_DIFFERENCES: MissionDifferences = {
  sabretooth: [
    {
      id: "sabretooth-kelly",
      from: "scenario",
      title: { en: "Keep Robert Kelly alive", es: "Mantened vivo a Robert Kelly" },
      text: {
        en: "If Robert Kelly leaves play, you lose. He takes 2 damage each villain phase, or 3 once the main scheme holds 6 threat per hero, until you clear Find the Senator. Then the first player controls him, and undefended attacks against that player hurt him instead. From there, you also lose if the main scheme fills.",
        es: "Si Robert Kelly deja el juego, perdéis. Recibe 2 de daño en cada fase del villano, o 3 cuando el plan principal tiene 6 de amenaza por héroe, hasta que superéis Busca al Senador. Entonces lo controla el jugador inicial, y los ataques sin defender contra ese jugador le hacen daño a Kelly en su lugar. A partir de ahí también perdéis si se llena el plan principal.",
      },
      page: "MC32 p. 7",
      cards: ["32063a", "32065a", "32065b", "32066"],
    },
    {
      id: "sabretooth-roles",
      from: "campaign",
      title: { en: "Everyone has a role", es: "Cada uno tiene su rol" },
      text: {
        en: "Each player picks a different role and starts with a random upgrade from it in play. If you win, that upgrade leaves the campaign, used or not. In every issue you may also add up to 1 event and 1 upgrade from your role's aspects to your deck, for that game only.",
        es: "Cada jugador elige un rol distinto y empieza con una de sus mejoras al azar en juego. Si ganáis, esa mejora sale de la campaña, la hayáis usado o no. En cada número también puedes añadir a tu mazo hasta 1 evento y 1 mejora de los aspectos de tu rol, solo para esa partida.",
      },
      page: "MC32 pp. 5, 7",
    },
    sideScheme(
      "sabretooth-police",
      "MC32 pp. 7, 10",
      POLICE,
      2,
      NOTHING,
      {
        en: "Metro P.D. also joins your side for this game.",
        es: "Además, la Policía local se pone de vuestro lado en esta partida.",
      },
      ["32171a", "32171b"],
    ),
    {
      id: "sabretooth-future",
      from: "campaign",
      title: { en: "The future keeps coming", es: "El futuro no se rinde" },
      text: {
        en: "A Future Past card in the encounter deck, in its discard pile or in play when you win comes back in the next issues, until you win with it in the victory display: then it leaves the campaign.",
        es: "Una carta de Futuro pasado que esté en el mazo de Encuentros, en su pila de descartes o en juego cuando ganéis vuelve en los números siguientes, hasta que ganéis con ella en la zona de victoria: entonces sale de la campaña.",
      },
      page: "MC32 pp. 5, 7",
      cards: FUTURE_PAST,
    },
    {
      id: "sabretooth-hit-points",
      from: "campaign",
      expertCampaign: true,
      title: { en: "Your wounds stay", es: "Las heridas se quedan" },
      text: {
        en: "Expert campaign: the hit points you have left when you win carry into the next issue.",
        es: "Campaña experta: los puntos de vida que os queden al ganar pasan al número siguiente.",
      },
      page: "MC32 pp. 5, 7",
    },
  ],
  "project-wideawake": [
    {
      id: "wideawake-tolerance",
      from: "scenario",
      title: { en: "Don't let them take people", es: "Que no se lleven a nadie" },
      text: {
        en: "You lose once Operation Zero Tolerance has 3 more facedown cards than there are players, and it can't leave play. An ally defeated by an enemy's attack goes there, and so does the top card of the first player's deck each time the main scheme reaches 5 threat per hero.",
        es: "Perdéis cuando Operación Tolerancia Cero tiene 3 cartas boca abajo más que jugadores hay, y no puede dejar el juego. Allí va cada aliado derrotado por el ataque de un enemigo, y también la primera carta del mazo del jugador inicial cada vez que el plan principal llega a 5 de amenaza por héroe.",
      },
      page: "MC32 p. 9",
      cards: ["32104", "32087a"],
    },
    {
      id: "wideawake-rescue",
      from: "scenario",
      title: { en: "Allies to rescue", es: "Aliados por rescatar" },
      text: {
        en: "Clear Mutants at the Mall and the first player gets the Jubilee ally, unless she is one of your heroes, but a Sentinel minion is revealed too. Clear an Abduction Protocols and you get a random Captive ally, unless a card with their name is already in play.",
        es: "Si superáis Mutantes en el centro comercial, el jugador inicial recibe a la aliada Júbilo, salvo que sea una de vuestros héroes, pero también se muestra un esbirro Centinela. Si superas un Protocolos de captura, recibes un aliado Cautivo al azar, salvo que ya haya en juego una carta con su mismo nombre.",
      },
      page: "MC32 pp. 9, 10",
      cards: ["32088a", "32088b", "32100", ...CAPTIVE_IDS],
      add: [
        {
          campaign: true,
          en: "If the Jubilee ally is in play when you win, she starts issue #3 with you, unless she is one of your heroes. Every Captive ally that entered play is recorded for the later issues.",
          es: "Si la aliada Júbilo está en juego cuando ganéis, empieza el número 3 con vosotros, salvo que sea una de vuestros héroes. Cada aliado Cautivo que haya entrado en juego se anota para los números siguientes.",
        },
      ],
    },
    sideScheme(
      "wideawake-enemy",
      "MC32 pp. 10, 12",
      ENEMY,
      3,
      NOTHING,
      {
        en: "Magneto also joins the first player as an ally, unless he is one of your heroes.",
        es: "Además, Magneto se une al jugador inicial como aliado, salvo que sea uno de vuestros héroes.",
      },
      ["32172a", "32172b"],
    ),
    carried("wideawake-carried", "MC32 p. 10", { flag: "frightenedPolice", scheme: POLICE, issue: 1 }, [], []),
  ],
  "master-mold": [
    {
      id: "mold-sentinels",
      from: "scenario",
      title: { en: "It builds its own guards", es: "Fabrica a sus guardias" },
      text: {
        en: "Each player starts with a Sentinel minion engaged with them, and every Sentinel minion has guard. When Master Mold schemes against you, it gets no boost card, but another Sentinel minion enters play engaged with you.",
        es: "Cada jugador empieza enfrentado a un esbirro Centinela, y todos los esbirros Centinela tienen Guardia. Cuando el Molde Maestro planea contra ti, no recibe carta de aumento, pero otro esbirro Centinela entra en juego enfrentado a ti.",
      },
      page: "MC32 p. 12",
      cards: ["32109", "32112a"],
    },
    {
      id: "mold-magneto",
      from: "scenario",
      title: { en: "Magneto is on your side", es: "Magneto está de vuestro lado" },
      text: {
        en: "The first player starts with the Magneto ally in play, unless he is one of your heroes. He doesn't count against the ally limit.",
        es: "El jugador inicial empieza con el aliado Magneto en juego, salvo que sea uno de vuestros héroes. No cuenta para el límite de aliados.",
      },
      page: "MC32 p. 12",
      cards: ["32112a", "32172b"],
    },
    sideScheme(
      "mold-prisoners",
      "MC32 pp. 12, 16",
      PRISONERS,
      4,
      {
        en: "Each player puts an ally from their deck facedown under it. Once it is defeated, you can spend 1 resource after you defeat a Sentinel minion to free one. Any still held when you win can't be used for the rest of the campaign. ",
        es: "Cada jugador coloca debajo, boca abajo, un aliado de su mazo. Cuando esté derrotado, después de derrotar a un esbirro Centinela puedes gastar 1 recurso para liberar a uno. Los que sigan retenidos cuando ganéis no pueden usarse durante el resto de la campaña. ",
      },
      NOTHING,
      ["32173a", "32173b"],
    ),
    carried("mold-carried", "MC32 p. 12", { flag: "enemyOfMyEnemy", scheme: ENEMY, issue: 2 }, [JUBILEE, CAPTIVES]),
  ],
  "mansion-attack": [
    {
      id: "mansion-raiders",
      from: "scenario",
      title: { en: "Four raiders", es: "Cuatro asaltantes" },
      text: {
        en: "Avalanche, Blob, Pyro and Toad come one at a time, in random order. Raiders you must defeat to win: {victoryCount}. Each time one falls and you haven't won yet, each player is dealt an encounter card and the next raider takes over.",
        es: "Avalancha, Mole, Piros y Sapo vienen de uno en uno, en orden al azar. Asaltantes que hay que derrotar para ganar: {victoryCount}. Cada vez que cae uno y aún no habéis ganado, a cada jugador se le reparte una carta de Encuentro y el siguiente asaltante toma el relevo.",
      },
      page: "MC32 p. 15",
      cards: ["32125a", "32130", "32121a", "32122a", "32123a", "32124a"],
    },
    {
      id: "mansion-school",
      from: "scenario",
      title: { en: "Hold the school", es: "Defended el instituto" },
      text: {
        en: "The four parts of the school are main schemes, in random order. If two of them fill, you lose. Each has its own rule, for your side and theirs: steady, retaliate 1 or +1 ATK for every character, or toughness for every ally and minion.",
        es: "Las cuatro partes del instituto son planes principales, en orden al azar. Si se llenan dos, perdéis. Cada una tiene su propia regla, para los vuestros y los suyos: Tesón, Represalia 1 o +1 ATQ para todos los personajes, o Dureza para todos los aliados y esbirros.",
      },
      page: "MC32 p. 15",
      cards: ["32125a"],
    },
    sideScheme(
      "mansion-surprise",
      "MC32 pp. 16, 19",
      SURPRISE,
      5,
      NOTHING,
      {
        en: "Whoever defeats it also gets Reactivate Defenses: once, in alter-ego form, spend an energy, a mental and a physical resource to deal 5 damage to each enemy.",
        es: "Quien lo derrote recibe además Restablecer las defensas: una sola vez, en forma de alter ego, gasta un recurso de energía, uno mental y uno físico para infligir 5 de daño a cada enemigo.",
      },
      ["32174a", "32174b"],
    ),
    carried("mansion-carried", "MC32 pp. 12, 16", { flag: "findThePrisoners", scheme: PRISONERS, issue: 3 }, [
      JUBILEE,
      ...CAPTIVES_LEFT,
    ]),
  ],
  magneto: [
    {
      id: "magneto-last-chance",
      from: "campaign",
      expertCampaign: true,
      title: { en: "No retry", es: "Sin reintento" },
      text: {
        en: "Expert campaign: if you lose this game, you lose the campaign.",
        es: "Campaña experta: si perdéis esta partida, perdéis la campaña.",
      },
      page: "MC32 p. 19",
    },
    {
      id: "magneto-limit",
      from: "scenario",
      title: { en: "He can't fall yet", es: "Aún no puede caer" },
      text: {
        en: "Magneto can't have more than 6 damage per hero until you clear Boarding Party, 12 until you clear Sabotage Master Mold and 18 until you clear Orbital Decay. They come one after another, and after the last he loses steady too.",
        es: "Magneto no puede tener más de 6 de daño por héroe hasta que superéis Misión de abordaje, 12 hasta que superéis Sabotear el Molde Maestro y 18 hasta que superéis Caída de Órbita. Llegan uno tras otro, y tras el último Magneto también pierde Tesón.",
      },
      page: "MC32 p. 18",
      cards: ["32138", "32144a", "32144b", "32145a", "32145b"],
    },
    {
      id: "magneto-magnetism",
      from: "scenario",
      title: { en: "Magnet counters", es: "Contadores de Magnetismo" },
      text: {
        en: "After Magneto attacks a player, the main scheme gets a magnet counter. At 3, they come off and a Magnetic card from the encounter deck is revealed.",
        es: "Después de que Magneto ataque a un jugador, el plan principal recibe un contador de Magnetismo. Con 3, se retiran y se muestra una carta Magnética del mazo de Encuentros.",
      },
      page: "MC32 p. 18",
      cards: ["32138", "32141a"],
    },
    {
      id: "magneto-fortress",
      from: "campaign",
      title: { en: "An extra side scheme", es: "Un plan secundario más" },
      text: {
        en: "Magneto's Fortress starts in play, and its crisis icon keeps you from removing threat from the main scheme. Defeat it and Magneto gets +1 SCH and +1 ATK, and a Future Past card joins the encounter deck.",
        es: "La fortaleza de Magneto empieza en juego, y su icono de Crisis os impide quitar amenaza del plan principal. Si la derrotáis, Magneto recibe +1 PLA y +1 ATQ, y una carta de Futuro pasado entra en el mazo de Encuentros.",
      },
      page: "MC32 p. 19",
      cards: ["32175a", "32175b", "32138"],
    },
    carried("magneto-carried", "MC32 p. 19", { flag: "surpriseAttack", scheme: SURPRISE, issue: 4 }, [
      {
        ...JUBILEE,
        en: "Jubilee starts in play under the first player's control, unless she is one of your heroes.",
        es: "Júbilo empieza en juego bajo el control del jugador inicial, salvo que sea una de vuestros héroes.",
      },
      ...CAPTIVES_LEFT,
    ]),
  ],
};
