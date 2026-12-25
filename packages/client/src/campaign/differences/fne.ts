/**
 * Fear No Evil's "What's different in this mission" points (#1681): MC60 pp. 5, 8, 9 and 13-24, the scenarios' own cards
 * and the five campaign environments (60205-60209). Any of the five scenarios can have any of the five underlings, so
 * the villain's point is gated on the one picked (`DifferenceGate.villain`).
 */
import type { Bilingual, DifferenceSentence, MissionDifference, MissionDifferences } from "./difference.js";

/** How the chosen underling fights (MC60 p. 5). */
const underlings = (node: string): readonly MissionDifference[] => {
  const point = (
    villain: string,
    title: Bilingual,
    text: Bilingual,
    cards: readonly string[],
    add?: readonly DifferenceSentence[],
  ): MissionDifference => ({
    id: `${node}-${villain}`,
    from: "scenario",
    villain,
    title,
    text,
    page: "MC60 p. 5",
    cards,
    ...(add ? { add } : {}),
  });
  return [
    point(
      "hammerhead",
      { en: "Hammerhead leaves you seeing stars", es: "Cabeza de Martillo te hará ver las estrellas" },
      {
        en: "When Hammerhead attacks and damages a character, he stuns them. If they were already stunned, he deals more damage. From stage II he also starts with a tough status card and has retaliate.",
        es: "Cuando Cabeza de Martillo ataca e inflige daño a un personaje, lo aturde. Si ya estaba bajo ese estado, inflige más daño. Desde la etapa II, además, empieza con una carta de estado Duro y tiene Represalia.",
      },
      ["60086"],
    ),
    point(
      "bullseye",
      { en: "Bullseye never misses", es: "Bullseye nunca falla" },
      {
        en: "Each of Bullseye's boost cards gets an extra boost icon. From stage II, Adamantium-Laced Spine prevents all but 3 of any damage he takes. Once it has prevented 6, it breaks and stops nothing until he repairs it by scheming.",
        es: "Cada carta de aumento de Bullseye gana un icono de aumento más. Desde la etapa II, su Columna vertebral de adamántium evita todo el daño que sufra menos 3. Cuando ha evitado 6, se rompe y no detiene nada hasta que la repare ejecutando el Plan.",
      },
      ["60065", "60068a", "60069", "60071", "60074", "60075"],
      [
        {
          campaign: true,
          en: "If one of his cards removes a unique ally or support from the game and you win, it is gone for the rest of the campaign.",
          es: "Si una de sus cartas retira de la partida un Aliado o un Apoyo único y ganas, lo pierdes para el resto de la campaña.",
        },
      ],
    ),
    point(
      "electro",
      { en: "Electro runs on charge counters", es: "Electro funciona con contadores de Carga" },
      {
        en: "When Electro attacks, she spends 1 charge counter from Electric Charge for an extra boost card and overkill. Scheming gives her more. In hero form, you can spend 1 energy resource, or any 2, to remove one.",
        es: "Cuando Electro ataca, gasta 1 contador de Carga de Carga eléctrica para obtener una carta de aumento más y Brutalidad. Ejecutar el Plan le da más contadores. En forma de héroe, puedes gastar 1 recurso de energía, o 2 cualesquiera, para quitar uno.",
      },
      ["60076", "60079"],
    ),
    point(
      "purple_man",
      { en: "Purple Man hides behind the crowd", es: "El Hombre Púrpura se esconde tras la multitud" },
      {
        en: "His Influenced minions have guard, and each one does something bad when defeated. They are vulnerable: stun or confuse one and it is discarded without that. Boost cards from his own set are dealt to you afterwards as facedown encounter cards.",
        es: "Sus Esbirros Sometidos tienen Guardia, y cada uno provoca algo malo al ser derrotado. Son vulnerables: si aturdes o confundes a uno, se descarta sin ese efecto. Las cartas de aumento de su propio conjunto se te reparten después como cartas de encuentro boca abajo.",
      },
      ["60097", "60101", "60102", "60103", "60104"],
    ),
    point(
      "typhoid_mary",
      { en: "Two ways to end the fight", es: "Dos formas de acabar el combate" },
      {
        en: "Typhoid Mary flips to Bloody Mary, or back, at the end of every villain phase. You win with 3 tokens on Disturbed Psyche: 1 each time her hit points run out, and 1 each time you clear Establish Trust, which also stops her for a while.",
        es: "María Tifoidea se convierte en Bloody Mary, o al revés, al final de cada fase del villano. Ganas con 3 fichas en Mente perturbada: 1 cada vez que se quede sin vida y 1 cada vez que despejes Ganarse su confianza, que además la detiene un rato.",
      },
      ["60110b", "60112", "60113a", "60113b", "60210a"],
      [
        {
          campaign: true,
          en: "Win with at least 2 of them from Establish Trust, and she can join you as an ally in later games.",
          es: "Si ganas con al menos 2 de Ganarse su confianza, podrá acompañarte como Aliada en partidas posteriores.",
        },
      ],
    ),
  ];
};

/** What the marks beside this scenario cost its setup (each scenario's Setup bullet): only once it has one. */
const late = (
  node: string,
  page: string,
  text: Bilingual,
  add: readonly DifferenceSentence[],
  cards: readonly string[] = [],
): MissionDifference => ({
  id: `${node}-late`,
  from: "campaign",
  when: { flag: "checks", is: true },
  title: { en: "You got here late", es: "Has llegado tarde" },
  text,
  page,
  cards,
  add,
});

/**
 * What each scenario leaves for every later game, by how it ended: its campaign environment's two sides (60205-60209,
 * MC60 p. 9 step 12).
 */
const OUTCOMES: Readonly<
  Record<string, { readonly name: Bilingual; readonly completed: Bilingual; readonly failed: Bilingual }>
> = {
  "art-museum-heist": {
    name: { en: "Art Museum Heist", es: "Robo al Museo de Arte" },
    completed: {
      en: "each hero starts with a tough status card",
      es: "cada héroe empieza con una carta de estado Duro",
    },
    failed: {
      en: "each player starts stunned or confused (both in expert mode)",
      es: "cada jugador empieza bajo los efectos de Aturdir o de Confundir (de ambos en modo experto)",
    },
  },
  "the-getaway": {
    name: { en: "The Getaway", es: "La huida" },
    completed: {
      en: "each player may add an upgrade from their deck or discard pile to their starting hand (in expert mode, whoever does then discards 1 card)",
      es: "cada jugador puede añadir a su mano inicial una Mejora de su mazo o su pila de descartes (en modo experto, quien lo haga descarta después 1 carta)",
    },
    failed: {
      en: "each player starts by finding an attachment in the encounter deck and revealing it (in expert mode, attachments can't be discarded in the first round)",
      es: "cada jugador empieza buscando un Accesorio en el mazo de encuentros y mostrándolo (en modo experto, no se pueden descartar Accesorios en la primera ronda)",
    },
  },
  "protection-racket": {
    name: { en: "Protection Racket", es: "Red de extorsión" },
    completed: {
      en: "each player may add a support from their deck or discard pile to their starting hand (in expert mode, whoever does then discards 1 card)",
      es: "cada jugador puede añadir a su mano inicial un Apoyo de su mazo o su pila de descartes (en modo experto, quien lo haga descarta después 1 carta)",
    },
    failed: {
      en: "each player starts by discarding 1 card from their hand (2 in expert mode)",
      es: "cada jugador empieza descartando 1 carta de su mano (2 en modo experto)",
    },
  },
  "the-raft-breakout": {
    name: { en: "The Raft Breakout", es: "Fuga de La Balsa" },
    completed: {
      en: "each player may add an ally from their deck or discard pile to their starting hand (in expert mode, whoever does then discards 1 card)",
      es: "cada jugador puede añadir a su mano inicial un Aliado de su mazo o su pila de descartes (en modo experto, quien lo haga descarta después 1 carta)",
    },
    failed: {
      en: "the Raft's six prisoners join the encounter deck (in expert mode, each player is dealt one of them facedown first)",
      es: "los seis prisioneros de La Balsa se unen al mazo de encuentros (en modo experto, antes se reparte uno boca abajo a cada jugador)",
    },
  },
  "stop-the-presses": {
    name: { en: "Stop the Presses!", es: "¡Paren las rotativas!" },
    completed: {
      en: "each player starts with a Daily Bugle support in play",
      es: "cada jugador empieza con un Apoyo del Daily Bugle en juego",
    },
    failed: {
      en: "each player starts with 1 facedown encounter card (2 in expert mode)",
      es: "cada jugador empieza con 1 carta de encuentro boca abajo (2 en modo experto)",
    },
  },
};
const OUTCOME_CARDS = ["60152", "60205a", "60206a", "60207a", "60208a", "60209a", "60210a"];

/** What the scenarios already settled do to this game, and what the group itself brings to it. */
const carried: readonly DifferenceSentence[] = [
  ...Object.entries(OUTCOMES).flatMap(([node, { name, completed, failed }]): DifferenceSentence[] => [
    {
      instruction: `mc60.setup.environment.${node}.completed`,
      campaign: true,
      en: `${name.en}, completed: ${completed.en}.`,
      es: `${name.es}, completado: ${completed.es}.`,
    },
    {
      instruction: `mc60.setup.environment.${node}.failed`,
      campaign: true,
      en: `${name.en}, failed: ${failed.en}.`,
      es: `${name.es}, fracasado: ${failed.es}.`,
    },
  ]),
  {
    instruction: "mc60.setup.heal",
    campaign: true,
    en: "Expert campaign: you start with the hit points you had left, and may take a facedown encounter card to heal damage equal to your REC.",
    es: "Campaña experta: empiezas con los puntos de vida que te quedaban y puedes quedarte una carta de encuentro boca abajo para curarte tanto daño como tu REC.",
  },
];

/** What winning or failing this scenario is worth, then what the earlier ones do here. */
const stakes = (node: string, scenario: string, page: number): MissionDifference => {
  const { completed, failed } = OUTCOMES[scenario]!;
  return {
    id: `${node}-stakes`,
    from: "campaign",
    title: { en: "What carries over", es: "Lo que se arrastra" },
    text: {
      en: `Win, and in every later game ${completed.en}. If this scenario gets 3 marks in the log it fails: you can't play it any more, and in every later game ${failed.en}.`,
      es: `Si ganas, en cada partida posterior ${completed.es}. Si este escenario llega a 3 marcas en el registro, fracasa: ya no podrás jugarlo y en cada partida posterior ${failed.es}.`,
    },
    page: `MC60 pp. 8, 9, ${page}`,
    cards: OUTCOME_CARDS,
    list: true,
    add: [
      {
        campaign: true,
        en: "Before you choose each scenario, two of those left get a mark at random. If only one is left, it gets both.",
        es: "Antes de elegir cada escenario se marcan al azar dos de los que queden. Si solo queda uno, recibe las dos marcas.",
      },
      {
        expertCampaign: false,
        campaign: true,
        en: "Losing doesn't add a mark, so you may be able to try again.",
        es: "Perder no añade una marca, así que quizá puedas volver a intentarlo.",
      },
      {
        expertCampaign: true,
        campaign: true,
        en: "Expert campaign: losing adds a mark here too, and your hit points carry over, win or lose.",
        es: "Campaña experta: perder también añade una marca aquí, y conservas tus puntos de vida, ganes o pierdas.",
      },
      ...carried,
      {
        when: [
          { flag: "trustEstablished", is: true },
          { flag: "maryDefeated", is: false },
        ],
        campaign: true,
        en: "Typhoid Mary starts in play as your ally. If she is in the victory display when you win, she won't come back.",
        es: "María Tifoidea empieza en juego como Aliada tuya. Si está en la zona de victoria cuando ganes, no volverá.",
      },
    ],
  };
};

export const FNE_DIFFERENCES: MissionDifferences = {
  "art-museum-heist": [
    {
      id: "art-pieces",
      from: "scenario",
      title: { en: "Take the art back", es: "Recupera las obras" },
      text: {
        en: "The villain starts with 1 of 4 Art pieces, and the rest are in the encounter deck. Each one on the villain speeds up the main scheme by 1 per player. In hero form, spend the resource it asks for or exhaust your hero to take one. An undefended attack against you gives one back.",
        es: "El villano empieza con 1 de las 4 obras de Arte, y las demás están en el mazo de encuentros. Cada una que tenga el villano acelera el plan principal en 1 por jugador. En forma de héroe, gasta el recurso que pide o agota a tu héroe para quitarle una. Un ataque sin defender contra ti le devuelve una.",
      },
      page: "MC60 p. 17",
      cards: ["60121a", "60122", "60123", "60124", "60125"],
    },
    ...underlings("art"),
    late(
      "art",
      "MC60 p. 17",
      {
        en: "For each mark beside this scenario in the log, the main scheme starts with extra threat:",
        es: "Por cada marca junto a este escenario en el registro, el plan principal empieza con amenaza adicional:",
      },
      [
        { expert: false, campaign: true, en: "1 per player.", es: "1 por jugador." },
        { expert: true, campaign: true, en: "2 per player in expert mode.", es: "2 por jugador en modo experto." },
      ],
    ),
    stakes("art", "art-museum-heist", 17),
  ],
  "the-getaway": [
    {
      id: "getaway-chase",
      from: "scenario",
      title: { en: "Catch them first", es: "Primero, alcánzalos" },
      text: {
        en: "While the villain is Out Front, damage to them removes that much threat from the main scheme instead. Remove it all to pull Alongside: each player takes 1 indirect damage, the villain takes 2 damage per player, and you can hurt them. If any threat is there when the round ends, they pull out front again.",
        es: "Mientras el villano vaya Por delante, el daño que reciba quita en su lugar esa misma cantidad de amenaza del plan principal. Quítala toda para ponerte A un lado: cada jugador sufre 1 de daño indirecto, el villano sufre 2 de daño por jugador y ya puedes herirlo. Si queda amenaza allí al terminar la ronda, vuelve a adelantarse.",
      },
      page: "MC60 p. 19",
      cards: ["60128a", "60129a"],
    },
    {
      id: "getaway-speed",
      from: "scenario",
      title: { en: "The chase speeds up", es: "La persecución se acelera" },
      text: {
        en: "Each round that ends with threat on the main scheme adds speed counters. The more there are, the worse Escort Vehicle, Burning Rubber and Pedestrians get.",
        es: "Cada ronda que termina con amenaza en el plan principal añade contadores de velocidad. Cuantos más haya, peores son Vehículo de escolta, A toda pastilla y Peatones.",
      },
      page: "MC60 p. 19",
      cards: ["60128a", "60130", "60132", "60133"],
    },
    ...underlings("getaway"),
    late(
      "getaway",
      "MC60 p. 19",
      {
        en: "This scenario is marked in the log, so Jackknifed Tanker Truck is revealed at the start. While it is in play, the villain can't be dealt damage, and its crisis icon keeps you from removing threat from the main scheme. Clear it first.",
        es: "Este escenario tiene una marca en el registro, así que se muestra Camión cisterna atravesado al empezar. Mientras esté en juego, no se puede infligir daño al villano, y su icono de Crisis te impide quitar amenaza del plan principal. Supéralo primero.",
      },
      [
        {
          when: { flag: "checks", is: true, atLeast: 2 },
          campaign: true,
          en: "With 2 marks, it also gets more threat.",
          es: "Con 2 marcas, además recibe más amenaza.",
        },
      ],
      ["60131"],
    ),
    stakes("getaway", "the-getaway", 19),
  ],
  "protection-racket": [
    {
      id: "racket-shops",
      from: "scenario",
      title: { en: "A shop each to protect", es: "Un local para cada uno" },
      text: {
        en: "Each player has a main scheme of their own, and each one works differently. If any of them reaches 10 threat, or any player is eliminated, everybody loses.",
        es: "Cada jugador tiene su propio plan principal, y cada uno funciona de forma distinta. Si alguno llega a 10 de amenaza, o si se elimina a algún jugador, todos pierden.",
      },
      page: "MC60 p. 13",
      cards: ["60134a", "60135a", "60136a", "60137a", "60138a"],
      add: [
        {
          expert: true,
          en: "Expert: the schemes are dealt at random.",
          es: "Experto: los planes se reparten al azar.",
        },
      ],
    },
    ...underlings("racket"),
    late(
      "racket",
      "MC60 p. 13",
      {
        en: "For each mark beside this scenario in the log, every main scheme starts with extra threat:",
        es: "Por cada marca junto a este escenario en el registro, cada plan principal empieza con amenaza adicional:",
      },
      [
        { expert: false, campaign: true, en: "1 each.", es: "1 cada uno." },
        { expert: true, campaign: true, en: "2 each in expert mode.", es: "2 cada uno en modo experto." },
      ],
    ),
    stakes("racket", "protection-racket", 13),
  ],
  "the-raft-breakout": [
    {
      id: "raft-prisoners",
      from: "scenario",
      title: { en: "Every minion you stop counts", es: "Cada Esbirro que detienes cuenta" },
      text: {
        en: "Each player starts by finding a Prisoner minion in the encounter deck and revealing it. When a minion is defeated, remove 1 threat from the main scheme, or 2 if it is Elite. If the main scheme fills, you lose.",
        es: "Cada jugador empieza buscando un Esbirro Prisionero en el mazo de encuentros y mostrándolo. Cuando se derrote a un Esbirro, quita 1 de amenaza del plan principal, o 2 si es de Élite. Si se completa el plan principal, pierdes.",
      },
      cards: ["60142a"],
    },
    {
      id: "raft-key",
      from: "scenario",
      title: { en: "The villain has the key", es: "El villano tiene la llave" },
      text: {
        en: "Master Key stays on the villain. When the villain schemes against you, any minion among that activation's boost cards is dealt to you as a facedown encounter card.",
        es: "La Llave maestra no se separa del villano. Cuando ejecuta el Plan contra ti, cada Esbirro que haya entre las cartas de aumento de esa activación se te reparte como carta de encuentro boca abajo.",
      },
      page: "MC60 p. 15",
      cards: ["60143"],
    },
    ...underlings("raft"),
    late(
      "raft",
      "MC60 p. 15",
      {
        en: "This scenario is marked in the log, so each Prisoner in play starts with a tough status card.",
        es: "Este escenario tiene una marca en el registro, así que cada Prisionero en juego empieza con una carta de estado Duro.",
      },
      [
        {
          when: { flag: "checks", is: true, atLeast: 2 },
          campaign: true,
          en: "With 2 marks, each also gets a facedown boost card.",
          es: "Con 2 marcas, cada uno recibe además una carta de aumento boca abajo.",
        },
      ],
    ),
    stakes("raft", "the-raft-breakout", 15),
  ],
  "stop-the-presses": [
    {
      id: "presses-staff",
      from: "scenario",
      title: { en: "Keep the newsroom standing", es: "Protege la redacción" },
      text: {
        en: "Each player starts with a random Daily Bugle support holding 3 stamina counters. If any of them leaves play, or the main scheme fills, you lose. You can spend stamina to use them, and in alter-ego form exhaust one to put 1 back.",
        es: "Cada jugador empieza con un Apoyo aleatorio del Daily Bugle con 3 contadores de Aguante. Si alguno abandona el juego, o si se completa el plan principal, pierdes. Puedes gastar Aguante para usarlos y, en forma de alter ego, agotar uno para devolverle 1.",
      },
      page: "MC60 p. 21",
      cards: ["60151a", "60152", "60153", "60154", "60155", "60156"],
    },
    {
      id: "presses-undefended",
      from: "scenario",
      title: { en: "Undefended attacks cost more", es: "No defender sale más caro" },
      text: {
        en: "After an enemy makes an undefended attack against you, remove 1 stamina counter from a Daily Bugle support you control or add threat to the main scheme:",
        es: "Después de que un enemigo realice contra ti un ataque sin defender, quita 1 contador de Aguante de un Apoyo del Daily Bugle que controles o añade amenaza al plan principal:",
      },
      page: "MC60 p. 21",
      cards: ["60151a", "60152"],
      add: [
        { expert: false, en: "2 threat.", es: "2 de amenaza." },
        { expert: true, en: "3 threat in expert mode.", es: "3 de amenaza en modo experto." },
      ],
    },
    ...underlings("presses"),
    late(
      "presses",
      "MC60 p. 21",
      {
        en: "Each Daily Bugle support starts with 1 fewer stamina counter for each mark beside this scenario in the log.",
        es: "Cada Apoyo del Daily Bugle empieza con 1 contador de Aguante menos por cada marca junto a este escenario en el registro.",
      },
      [],
      ["60152"],
    ),
    stakes("presses", "stop-the-presses", 21),
  ],
  kingpin: [
    {
      id: "kingpin-support",
      from: "scenario",
      title: { en: "Win over the city first", es: "Gánate primero a la ciudad" },
      text: {
        en: "Kingpin can't be dealt damage at first, and he schemes instead of attacking. Each minion defeated puts 1 counter on Public Support. When a villain phase begins with 2 per player plus 2 there, he flips to fight you himself: defeat him to win.",
        es: "Al principio no se puede infligir daño a Kingpin, y ejecuta el Plan en vez de atacar. Cada Esbirro derrotado pone 1 contador en Apoyo ciudadano. Cuando una fase del villano empiece con 2 por jugador más 2, se da la vuelta para luchar en persona: derrótalo para ganar.",
      },
      page: "MC60 p. 23",
      cards: ["60159a", "60160a", "60161a", "60163a"],
    },
    {
      id: "kingpin-nemesis",
      from: "scenario",
      title: { en: "He brought your nemesis", es: "Ha traído a tu Archienemigo" },
      text: {
        en: "Each player reveals their own nemesis minion at the start, and again when Kingpin flips. If yours is already in play, you reveal an Underling minion instead. On stage 2 of the main scheme, every minion has guard. If either stage fills, you lose.",
        es: "Cada jugador muestra su propio Esbirro Archienemigo al empezar, y otra vez cuando Kingpin se da la vuelta. Si el tuyo ya está en juego, muestras en su lugar un Esbirro Secuaz. En la etapa 2 del plan principal, cada Esbirro tiene Guardia. Si se completa cualquiera de las dos etapas, pierdes.",
      },
      page: "MC60 p. 23",
      cards: ["60159a", "60161a", "60174"],
      add: [
        {
          expert: true,
          en: "Expert: stage 2 also brings in Organized Crime, which gives each minion 2 more hit points.",
          es: "Experto: la etapa 2 trae además Crimen organizado, que da 2 puntos de vida más a cada Esbirro.",
        },
      ],
    },
    {
      id: "kingpin-carried",
      from: "campaign",
      title: { en: "Everything you did comes back", es: "Todo lo que hiciste vuelve" },
      text: {
        en: "All five earlier scenarios count here, each as it ended. With 3 or more completed, each minion in play starts with a tough status card, and with 4 or more, James Wesley starts in play.",
        es: "Aquí cuentan los cinco escenarios anteriores, cada uno según terminó. Con 3 o más completados, cada Esbirro en juego empieza con una carta de estado Duro, y con 4 o más, James Wesley empieza en juego.",
      },
      page: "MC60 pp. 9, 23",
      cards: ["60165", ...OUTCOME_CARDS],
      list: true,
      add: [
        ...carried,
        {
          when: [
            { flag: "trustEstablished", is: true },
            { flag: "maryDefeated", is: false },
          ],
          campaign: true,
          en: "Typhoid Mary starts in play as your ally.",
          es: "María Tifoidea empieza en juego como Aliada tuya.",
        },
      ],
    },
    {
      id: "kingpin-last-chance",
      from: "campaign",
      expertCampaign: true,
      title: { en: "Losing here costs you", es: "Perder aquí se paga" },
      text: {
        en: "Expert campaign: if you lose, one scenario you completed turns to failed and you play again. With none left to turn, the campaign is lost.",
        es: "Campaña experta: si pierdes, un escenario que completaste pasa a fracasado y vuelves a jugar. Si no queda ninguno, pierdes la campaña.",
      },
      page: "MC60 p. 23",
    },
  ],
};
