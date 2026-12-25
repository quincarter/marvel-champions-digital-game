/**
 * The Galaxy's Most Wanted's "What's different in this mission" points (#1681): MC16 pp. 5, 8, 10, 12, 14, 15 and 18,
 * the scenarios' own cards, and the Balanced house rule (`@mc/cards`' `campaigns/gmw-balanced.ts`, issue #609).
 */
import type { DifferenceSentence, MissionDifference, MissionDifferences } from "./difference.js";

const marks = (atLeast: number, is: boolean) => ({ flag: "headhunterDefeated", is, atLeast });

/** The Headhunter ladder (MC16 pp. 8-18): the cards this run's marks add, up to as far as this issue's list goes. */
function headhunterCards(upTo: 0 | 1 | 2 | 3 | 4): readonly DifferenceSentence[] {
  const names = [
    { en: "On the Hunt", es: "De cacería" },
    { en: "Dead to Rights", es: "Culpable de un delito" },
    { en: "Headhunter's Henchman", es: "Secuaz de cazador de cabezas" },
    { en: "Fugitive Recovery", es: "Captura de fugitivos" },
  ];
  return Array.from({ length: upTo }, (_, index) => {
    const count = index + 1;
    const listed = (lang: "en" | "es", and: string) => {
      const all = names.slice(0, count).map((name) => name[lang]);
      return all.length === 1 ? all[0]! : `${all.slice(0, -1).join(", ")} ${and} ${all.at(-1)}`;
    };
    return {
      when: count < upTo ? [marks(count, true), marks(count + 1, false)] : marks(count, true),
      campaign: true as const,
      en: `Your log's Headhunter marks also shuffle in ${listed("en", "and")}.`,
      es: `Las marcas de cazador de tu registro también barajan en él ${listed("es", "y")}.`,
    };
  });
}

/** Expert Campaign, issues #2 to #5 (MC16 p. 5 "Persistent Damage"; each issue's setup list). */
const PERSISTENT_HP: DifferenceSentence = {
  expertCampaign: true,
  campaign: true,
  en: "Expert campaign: you start with the hit points you had left, and may spend 1 unit to heal in full.",
  es: "Campaña experta: empiezas con los puntos de vida que te quedaban y puedes gastar 1 unidad para curarte del todo.",
};

/** Every issue's challenge side scheme and Headhunter (the setup lists on MC16 pp. 8-18). */
function extraCards(
  id: string,
  page: string,
  scheme: { readonly en: string; readonly es: string },
  upTo: 0 | 1 | 2 | 3,
  add: readonly DifferenceSentence[],
  cards: readonly string[],
): MissionDifference {
  return {
    id,
    from: "campaign",
    title: { en: "At the start", es: "Al empezar" },
    list: true,
    text: {
      en: `The campaign starts ${scheme.en} in play and shuffles the Badoon Headhunter minion into the encounter deck.`,
      es: `La campaña pone en juego ${scheme.es} desde el principio y baraja al Esbirro Cazador de cabezas badoon en el mazo de Encuentros.`,
    },
    page,
    cards: [...cards, "16183", ...["16184", "16185", "16186", "16187"].slice(0, upTo)],
    add: [...headhunterCards(upTo), ...add],
  };
}

const UNITS_TITLE = { en: "What winning pays", es: "Lo que paga la victoria" };

export const GMW_DIFFERENCES: MissionDifferences = {
  "brotherhood-of-badoon": [
    {
      id: "badoon-ship",
      from: "scenario",
      title: { en: "The Badoon Ship fires back", es: "La Nave badoon responde" },
      text: {
        en: "The Badoon Ship gathers barrage counters from the main scheme each villain phase and from Drang. At 4 it deals 2 indirect damage to each player. The first player can exhaust the Milano to remove 3 threat from the main scheme.",
        es: "La Nave badoon acumula contadores de Andanada por el plan principal en cada fase del villano y por Drang. Con 4 inflige 2 de daño indirecto a cada jugador. El jugador inicial puede agotar la Milano para quitar 3 de amenaza del plan principal.",
      },
      page: "MC16 p. 8",
      cards: ["16058", "16061a", "16063", "16142"],
    },
    extraCards(
      "badoon-extras",
      "MC16 p. 8",
      { en: "the Badoon Blitz side scheme", es: "el Plan secundario Incursión badoon" },
      0,
      [
        {
          expertCampaign: true,
          campaign: true,
          en: "Expert campaign: each player also starts with a minion from the encounter deck engaged with them.",
          es: "Campaña experta: además, cada jugador empieza enfrentado a un Esbirro del mazo de Encuentros.",
        },
      ],
      ["16178a", "16178b"],
    ),
    {
      id: "badoon-units",
      from: "campaign",
      title: UNITS_TITLE,
      text: {
        en: "Each player earns units for The Market: 1 for winning, up to 3 from victory cards, 1 if no minions are left in play, and 1 if the main scheme is still on stage 1.",
        es: "Cada jugador gana unidades para el Mercado: 1 por ganar, hasta 3 por cartas de victoria, 1 si no quedan Esbirros en juego y 1 si el plan principal sigue en la etapa 1.",
      },
      page: "MC16 p. 8",
    },
    {
      id: "badoon-headhunter-log",
      from: "campaign",
      title: { en: "The Headhunter remembers", es: "El cazador no olvida" },
      text: {
        en: "Defeat the Badoon Headhunter and win, and the log marks it. Each mark adds one more Headhunter card to later issues.",
        es: "Si derrotas al Cazador de cabezas badoon y ganas, se marca en el registro. Cada marca añade una carta más del cazador a los números siguientes.",
      },
      page: "MC16 p. 8",
      cards: ["16183"],
    },
  ],
  "infiltrate-the-museum": [
    {
      id: "museum-collection",
      from: "scenario",
      balanced: false,
      title: { en: "Watch The Collection", es: "Vigila la Colección" },
      text: {
        en: "Each player's top card starts there. Cards leaving play for a discard pile go to The Collection instead (not events you play or cards from hand). At 5 per hero, you lose. Once per round each, exhaust your hero or spend 2 resources to discard 1 from it.",
        es: "La primera carta del mazo de cada jugador empieza allí. Las cartas que salgan del juego hacia una pila de descartes van a la Colección (no los Eventos que juegues ni las cartas de la mano). Con 5 por héroe, pierdes. Una vez por ronda cada jugador, agota a tu héroe o gasta 2 recursos para descartar 1 de ella.",
      },
      page: "MC16 p. 10",
      cards: ["16070", "16073a"],
    },
    {
      id: "museum-collection-balanced",
      from: "scenario",
      balanced: true,
      title: { en: "Watch The Collection", es: "Vigila la Colección" },
      text: {
        en: "Each player's top card starts there. Your allies, upgrades and supports that would be discarded from play go there; encounter cards don't. At 5 per hero, you lose. Once per round each, exhaust your hero or spend 2 resources to discard 1 from it.",
        es: "La primera carta del mazo de cada jugador empieza allí. Tus Aliados, Mejoras y Apoyos que fueran a descartarse desde el juego van allí; las cartas de Encuentro no. Con 5 por héroe, pierdes. Una vez por ronda cada jugador, agota a tu héroe o gasta 2 recursos para descartar 1 de ella.",
      },
      page: "MC16 p. 10",
      cards: ["16070", "16073a"],
      add: [
        {
          toggle: "spacePirates",
          campaign: true,
          en: "Space Pirates are added, and what they would remove goes to The Collection.",
          es: "Se añaden los Piratas espaciales, y lo que retirarían va a la Colección.",
        },
      ],
    },
    extraCards(
      "museum-extras",
      "MC16 p. 10",
      { en: "the Gallery of Splendor side scheme", es: "el Plan secundario Galería del Esplendor" },
      1,
      [
        {
          expert: false,
          campaign: true,
          en: "Defeating Gallery of Splendor puts the top card of each player's deck into The Collection.",
          es: "Derrotar la Galería del Esplendor pone en la Colección la primera carta del mazo de cada jugador.",
        },
        {
          expert: true,
          campaign: true,
          en: "Defeating Gallery of Splendor puts a random card from each player's hand into The Collection.",
          es: "Derrotar la Galería del Esplendor pone en la Colección una carta al azar de la mano de cada jugador.",
        },
        {
          balanced: true,
          toggle: "expertGallery",
          expert: false,
          seatsAtLeast: 3,
          campaign: true,
          en: "The expert side of Gallery of Splendor is also in the encounter deck.",
          es: "La cara experta de la Galería del Esplendor también está en el mazo de Encuentros.",
        },
        {
          balanced: true,
          toggle: "trimStandard",
          campaign: true,
          en: "Of the Standard set, only Shadow of the Past stays in the deck.",
          es: "Del conjunto Normal solo queda en el mazo Una sombra del pasado.",
        },
        PERSISTENT_HP,
        {
          expertCampaign: true,
          campaign: true,
          en: "Expert campaign: after mulligans, each player puts a card from their hand into The Collection.",
          es: "Campaña experta: tras los mulligan, cada jugador pone en la Colección una carta de su mano.",
        },
      ],
      ["16179a", "16179b", "01190"],
    ),
    {
      id: "museum-kept",
      from: "campaign",
      title: { en: "Left behind", es: "Lo que se queda" },
      text: {
        en: "Your cards still in The Collection when you win are written in the log and removed from the game in issue #3.",
        es: "Tus cartas que sigan en la Colección al ganar se anotan en el registro y se retiran de la partida en el número 3.",
      },
      page: "MC16 pp. 10, 12",
      cards: ["16070", "16073a"],
    },
    {
      id: "museum-units",
      from: "campaign",
      title: UNITS_TITLE,
      text: {
        en: "Each player earns 1 unit for winning, up to 3 from victory cards, 1 if The Collection holds no more than 1 card per hero, and 1 if the main scheme has no threat.",
        es: "Cada jugador gana 1 unidad por ganar, hasta 3 por cartas de victoria, 1 si la Colección no tiene más de 1 carta por héroe y 1 si el plan principal no tiene amenaza.",
      },
      page: "MC16 p. 10",
    },
  ],
  "escape-the-museum": [
    {
      id: "escape-goal",
      from: "scenario",
      title: { en: "Escape, don't defeat", es: "Escapa, no lo derrotes" },
      text: {
        en: "You win by clearing the threat from the main scheme through its three stages, not by beating the Collector. Knocking him down removes 3 threat per hero, and he gets up when the round ends. If a stage fills, you lose.",
        es: "Ganas quitando la amenaza del plan principal en sus tres etapas, no derrotando al Coleccionista. Tumbarlo quita 3 de amenaza por héroe, y se levanta al acabar la ronda. Si una etapa se llena, pierdes.",
      },
      page: "MC16 p. 12",
      cards: ["16080a", "16081a", "16082a"],
    },
    {
      id: "escape-removed",
      from: "campaign",
      when: { flag: "collection", is: true },
      title: { en: "Missing cards", es: "Cartas que faltan" },
      text: {
        en: "The cards you left in The Collection in issue #2 are removed from this game.",
        es: "Las cartas que dejaste en la Colección en el número 2 se retiran de esta partida.",
      },
      page: "MC16 p. 12",
    },
    extraCards(
      "escape-extras",
      "MC16 p. 12",
      { en: 'the "There Is No Escape" side scheme', es: 'el Plan secundario "No hay escapatoria"' },
      2,
      [
        PERSISTENT_HP,
        {
          expertCampaign: true,
          campaign: true,
          en: "Expert campaign: each player also reveals an attachment from the encounter deck.",
          es: "Campaña experta: además, cada jugador muestra un Accesorio del mazo de Encuentros.",
        },
      ],
      ["16180a", "16180b"],
    ),
    {
      id: "escape-units",
      from: "campaign",
      title: UNITS_TITLE,
      text: {
        en: "Each player earns 1 unit for winning, up to 3 from victory cards, and 1 for every 2 Galactic Artifacts side schemes in the victory display. Those artifacts are recorded and come back to help Nebula in issue #4.",
        es: "Cada jugador gana 1 unidad por ganar, hasta 3 por cartas de victoria y 1 por cada 2 Planes secundarios Artefactos galácticos en la zona de victoria. Esos artefactos se anotan y vuelven para ayudar a Nébula en el número 4.",
      },
      page: "MC16 pp. 12, 14",
      cards: ["16088", "16127", "16128", "16129", "16130"],
    },
  ],
  nebula: [
    {
      id: "nebula-evasion",
      from: "scenario",
      title: { en: "Catch her ship", es: "Alcanza su nave" },
      text: {
        en: "Nebula's Ship gains an evasion counter each villain phase, and the main scheme grows by the number of counters. The first player can exhaust the Milano and spend up to 2 resources to remove 1 counter for each.",
        es: "La Nave de Nébula gana un contador de Evasión en cada fase del villano, y el plan principal crece según cuántos tenga. El jugador inicial puede agotar la Milano y gastar hasta 2 recursos para quitar 1 contador por cada uno.",
      },
      page: "MC16 p. 14",
      cards: ["16088", "16091a", "16093", "16142"],
      add: [
        {
          balanced: true,
          campaign: true,
          en: "Balanced: 3 or more damage to Nebula from one attack also removes 1 counter, once per round.",
          es: "Equilibrado: 3 o más de daño a Nébula en un solo ataque también quita 1 contador, una vez por ronda.",
        },
      ],
    },
    {
      id: "nebula-stone",
      from: "scenario",
      title: { en: "The Power Stone changes hands", es: "La Gema del Poder cambia de manos" },
      text: {
        en: "Nebula starts with the Power Stone. A hero or villain who deals 3 or more damage in one attack to whoever holds it takes it.",
        es: "Nébula empieza con la Gema del Poder. El héroe o villano que inflija 3 o más de daño en un solo ataque a quien la tenga, se la queda.",
      },
      page: "MC16 p. 14",
      cards: ["16088", "16091a", "16149"],
    },
    extraCards(
      "nebula-extras",
      "MC16 p. 14",
      { en: "the Guerrilla Tactics side scheme", es: "el Plan secundario Tácticas de guerrilla" },
      3,
      [
        {
          when: { flag: "galacticArtifacts", is: true },
          campaign: true,
          en: "The artifacts recorded in issue #3 are shuffled in too, and each gives her side an edge at setup.",
          es: "Los artefactos anotados en el número 3 también se barajan, y cada uno da ventaja a su bando al preparar la partida.",
        },
        PERSISTENT_HP,
        {
          expertCampaign: true,
          campaign: true,
          en: "Expert campaign: Nebula also starts with one more Technique attached.",
          es: "Campaña experta: además, Nébula empieza con una Técnica más vinculada.",
        },
      ],
      ["16088", "16181a", "16181b"],
    ),
    {
      id: "nebula-carry",
      from: "campaign",
      title: { en: "How you win matters", es: "Importa cómo ganes" },
      text: {
        en: "A hero holding the Power Stone is recorded and is dealt You Stand Accused! in issue #5. The evasion counters left are recorded too: under 3, issue #5 adds threat to Pincer Maneuver.",
        es: "El héroe que tenga la Gema del Poder se anota y recibirá ¡Se os acusa! en el número 5. También se anotan los contadores de Evasión que queden: con menos de 3, el número 5 añade amenaza a Maniobra de pinza.",
      },
      page: "MC16 pp. 15, 18",
      cards: ["16112", "16116", "16149"],
    },
    {
      id: "nebula-units",
      from: "campaign",
      title: UNITS_TITLE,
      text: {
        en: "Each player earns 1 unit for winning, up to 3 from victory cards, 1 if Nebula's Ship has 1 or fewer evasion counters, and 1 if the main scheme is still on stage 1.",
        es: "Cada jugador gana 1 unidad por ganar, hasta 3 por cartas de victoria, 1 si la Nave de Nébula tiene 1 contador de Evasión o menos y 1 si el plan principal sigue en la etapa 1.",
      },
      page: "MC16 pp. 14, 15",
      cards: ["16093"],
    },
  ],
  "ronan-the-accuser": [
    {
      id: "ronan-last-chance",
      from: "campaign",
      expertCampaign: true,
      title: { en: "No retry", es: "Sin reintento" },
      text: {
        en: "Expert campaign: if you lose this game, you lose the campaign.",
        es: "Campaña experta: si pierdes esta partida, pierdes la campaña.",
      },
      page: "MC16 p. 18",
    },
    {
      id: "ronan-stone",
      from: "scenario",
      title: { en: "Keep the Power Stone", es: "No sueltes la Gema del Poder" },
      text: {
        en: "The first player starts with the Power Stone. Ronan gets an extra boost card against whoever holds it. One attack dealing 3 or more damage moves it: Ronan's to him, a hero's to that hero. He also takes it at stage 2, and while he has it no threat can be removed from that stage. While Superior Tactics is in play, he can't lose it.",
        es: "El jugador inicial empieza con la Gema del Poder. Ronan recibe una carta de aumento adicional contra quien la tenga. Un solo ataque de 3 o más de daño la mueve: el de Ronan se la da a él, el de un héroe a ese héroe. También la toma en la etapa 2, y mientras la tenga no se puede quitar amenaza de esa etapa. Mientras Superioridad táctica esté en juego, no puede perderla.",
      },
      page: "MC16 p. 18",
      cards: ["16103", "16106a", "16113", "16149"],
    },
    {
      id: "ronan-extras",
      from: "campaign",
      title: { en: "At the start", es: "Al empezar" },
      list: true,
      text: {
        en: "Pincer Maneuver is revealed at setup, and the Badoon Headhunter minion is shuffled into the encounter deck.",
        es: "Maniobra de pinza se muestra al preparar la partida, y el Esbirro Cazador de cabezas badoon se baraja en el mazo de Encuentros.",
      },
      page: "MC16 p. 18",
      cards: ["16112", "16116", "16149", "16182a", "16183", "16184", "16185", "16186", "16187"],
      add: [
        {
          when: { flag: "evasionCounters", atLeast: 3, is: false },
          campaign: true,
          en: "Pincer Maneuver gets extra threat, because fewer than 3 evasion counters were left in issue #4.",
          es: "Maniobra de pinza recibe amenaza extra, porque en el número 4 quedaron menos de 3 contadores de Evasión.",
        },
        {
          when: { flag: "powerStoneControl", is: true },
          campaign: true,
          en: "The hero who held the Power Stone in issue #4 is dealt You Stand Accused!",
          es: "El héroe que tenía la Gema del Poder en el número 4 recibe ¡Se os acusa!",
        },
        ...headhunterCards(4),
        {
          withoutToggle: "kreeSupremacy",
          campaign: true,
          en: "You may also start Kree Supremacy in play.",
          es: "También puedes empezar con Supremacía kree en juego.",
        },
        {
          balanced: true,
          toggle: "kreeSupremacy",
          seatsAtLeast: 2,
          campaign: true,
          en: "Kree Supremacy is shuffled into the encounter deck.",
          es: "Supremacía kree se baraja en el mazo de Encuentros.",
        },
        PERSISTENT_HP,
        {
          expertCampaign: true,
          balanced: false,
          campaign: true,
          en: "Expert campaign: the main scheme also starts with 1 more threat per player.",
          es: "Campaña experta: además, el plan principal empieza con 1 de amenaza más por jugador.",
        },
      ],
    },
    {
      id: "ronan-balanced",
      from: "campaign",
      balanced: true,
      title: { en: "Balanced setup", es: "Preparación equilibrada" },
      text: {
        en: "No Kree Command Ship, no Universal Weapon attached at setup, a slower main scheme, and free Milano Mods.",
        es: "Sin Nave de mando kree, sin Arma universal vinculada al empezar, un plan principal más lento y mejoras de la Milano gratis.",
      },
      page: "MC16 p. 18",
      cards: ["16106a", "16108", "16109", "16142", "16170", "16171", "16172", "16173"],
      add: [
        {
          expertCampaign: false,
          campaign: true,
          en: "The main scheme has no starting threat.",
          es: "El plan principal no tiene amenaza inicial.",
        },
        {
          expertCampaign: true,
          campaign: true,
          en: "The main scheme starts with only 1 threat per player.",
          es: "El plan principal empieza con solo 1 de amenaza por jugador.",
        },
        {
          toggle: "milanoExhausted",
          campaign: true,
          en: "The Mods cannot be used while the Milano is exhausted.",
          es: "Las mejoras no se pueden usar mientras la Milano esté agotada.",
        },
      ],
    },
  ],
};
