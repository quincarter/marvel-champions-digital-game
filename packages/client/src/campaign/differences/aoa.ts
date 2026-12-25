/**
 * Age of Apocalypse's "What's different in this mission" points (#1681): MC45 pp. 5, 6, 8, 11, 12, 14, 16, 19, 20 and
 * 24 and the scenarios' own cards; the log fields are `@mc/cards`' `campaigns/aoa.ts`. The mission drawn is not known on
 * the Briefing (setup draws it), so no point reads `currentMission`.
 */
import type { DifferenceSentence, MissionDifference, MissionDifferences } from "./difference.js";

/** Expert Campaign, issues #2 to #5 (MC45 p. 20 and each issue's setup list). */
const PERSISTENT_HP: DifferenceSentence = {
  expertCampaign: true,
  campaign: true,
  en: "Expert campaign: you start with the hit points you had left, and may put 3 threat on the mission to heal in full.",
  es: "Campaña experta: empiezas con los puntos de vida que te quedaban y puedes poner 3 de amenaza en la misión para curarte del todo.",
};

/** The four missions drawn in issues #1 to #4, Mission Team, and the cards their rewards and prices are paid in. */
const MISSION_CARDS = ["45166a", "45167a", "45168a", "45169a", "45171a"];
const REWARD_CARDS = ["45172", "45173", "45174", "45175", "45176", "45177", "45178"];

/** Issues #1 to #4 each draw one of the four missions (MC45 pp. 5, 6). */
const mission = (node: string, issuePage: string): MissionDifference => ({
  id: `${node}-mission`,
  from: "campaign",
  title: { en: "Your allies have a mission", es: "Tus aliados tienen una misión" },
  text: {
    en: "A mission is drawn from those no issue you've won has used, with an Overseer guarding it. Only allies you play there can work on it: Mission Team sends them, 4 attempts at most. Defeat it for a reward; fail, or win without it, and the campaign pays.",
    es: "Se elige al azar una misión que no haya salido en ningún número que hayas ganado, vigilada por un Capataz. Solo pueden trabajar en ella los aliados que juegues allí: los envía Equipo para la misión, con 4 intentos como mucho. Si la derrotas, hay recompensa; si fracasa, o ganas sin ella, la campaña lo paga.",
  },
  page: `MC45 pp. 5, 6, ${issuePage}, 24`,
  cards: MISSION_CARDS,
});

/** Every issue: an ally in each opening hand (MC45 pp. 8, 12, 14, 16, 20). */
const ally = (node: string, page: string): MissionDifference => ({
  id: `${node}-ally`,
  from: "campaign",
  title: { en: "You start with an ally", es: "Empiezas con un aliado" },
  text: {
    en: "Each player searches their deck for an ally and adds it to their hand. It counts toward your hand size.",
    es: "Cada jugador busca un aliado en su mazo y lo añade a su mano. Cuenta para el tamaño de tu mano.",
  },
  page: `MC45 ${page}`,
  add: [
    {
      expertCampaign: true,
      campaign: true,
      en: "Expert campaign: that ally must share a trait with your hero.",
      es: "Campaña experta: ese aliado debe compartir un rasgo con tu héroe.",
    },
  ],
});

const went = (field: string, how: "defeated" | "notDefeated") => ({ flag: field, is: true, equals: how });

/** What the earlier missions left (MC45 p. 24), with the hit points an expert campaign keeps. */
const carried = (node: string, page: string): MissionDifference => ({
  id: `${node}-carried`,
  from: "campaign",
  onlyWithAdd: true,
  list: true,
  title: { en: "Carried in from before", es: "Lo que traes de antes" },
  text: { en: "Your earlier issues shape this one.", es: "Los números anteriores marcan este." },
  page: `MC45 ${page}`,
  cards: REWARD_CARDS,
  add: [
    {
      when: went("resultLiberate", "defeated"),
      campaign: true,
      en: "Each player may shuffle a Desperate Measures into their deck.",
      es: "Cada jugador puede barajar una copia de Medidas desesperadas en su mazo.",
    },
    {
      when: went("resultEvacuate", "defeated"),
      campaign: true,
      en: "Each player may play with the extra upgrade they chose for evacuating the survivors.",
      es: "Cada jugador puede usar la mejora extra que eligió por evacuar a los supervivientes.",
    },
    {
      when: went("resultEvacuate", "notDefeated"),
      campaign: true,
      en: "Each player shuffles a Panicked Refugees into their deck.",
      es: "Cada jugador baraja una carta de Refugiados Asustados en su mazo.",
    },
    {
      when: went("resultSabotage", "defeated"),
      campaign: true,
      en: "Each player may play with the extra support they chose for sabotaging the wall.",
      es: "Cada jugador puede usar el apoyo extra que eligió por sabotear la muralla.",
    },
    {
      when: went("resultSabotage", "notDefeated"),
      campaign: true,
      en: "North American Sea Wall is in the encounter deck: while it is in play, the villain cannot take damage.",
      es: "La Muralla Marina de Norteamérica está en el mazo de Encuentros: mientras esté en juego, el villano no puede sufrir daño.",
    },
    {
      when: went("resultFind", "defeated"),
      campaign: true,
      en: "Each player may play with the ally they chose: Destiny, Blink, Morph or X-Man.",
      es: "Cada jugador puede usar al aliado que eligió: Destino, Destello, Morfo u Hombre-X.",
    },
    PERSISTENT_HP,
  ],
});

export const AOA_DIFFERENCES: MissionDifferences = {
  unus: [
    {
      id: "unus-pool",
      from: "scenario",
      title: { en: "Gene Pool makes them stronger", es: "Acervo genético los fortalece" },
      text: {
        en: "Gene Pool starts in play and never leaves. At 3, 6 and 9 threat, Unus and every Infinite Soldier gain more abilities; bring it back down and they lose them.",
        es: "Acervo genético empieza en juego y nunca sale. Con 3, 6 y 9 de amenaza, Unus y cada Soldado Infinito ganan más capacidades; si la bajas, las pierden.",
      },
      page: "MC45 p. 8",
      cards: ["45059", "45069", "45071"],
    },
    {
      id: "unus-grows",
      from: "scenario",
      title: { en: "Every fallen ally feeds it", es: "Cada aliado caído lo alimenta" },
      text: {
        en: "Gene Pool gains 1 threat each villain phase, 3 when an ally is defeated by anything but consequential damage, and 3 when you defeat Endless Ranks.",
        es: "Acervo genético gana 1 de amenaza en cada fase del villano, 3 cuando un aliado es derrotado por cualquier cosa que no sea daño derivado, y 3 cuando derrotas Huestes interminables.",
      },
      page: "MC45 p. 8",
      cards: ["45062a", "45068", "45071"],
    },
    mission("unus", "8"),
    ally("unus", "p. 8"),
    {
      id: "unus-hp",
      from: "campaign",
      expertCampaign: true,
      title: { en: "Hit points carry over", es: "Los puntos de vida se arrastran" },
      text: {
        en: "Expert campaign: the hit points you have left carry into the next issue.",
        es: "Campaña experta: los puntos de vida que te queden pasan al número siguiente.",
      },
      page: "MC45 pp. 8, 20",
    },
  ],
  "four-horsemen": [
    {
      id: "horsemen-four",
      from: "scenario",
      title: { en: "Four villains, one at a time", es: "Cuatro villanos, de uno en uno" },
      text: {
        en: "In the villain phase only the Horseman with the active counter activates, then it moves to the next. Some encounter cards activate the others. None can be defeated while another has hit points left, so bring all four to 0. Each still standing makes you pay after attacking you.",
        es: "En la fase del villano solo se activa el Jinete que tiene el contador activo, que luego pasa al siguiente. Algunas cartas de encuentro activan a los demás. Ninguno puede ser derrotado mientras a otro le queden puntos de vida, así que deja a los cuatro a 0. Los que sigan en pie te hacen pagar algo después de atacarte.",
      },
      page: "MC45 p. 11",
      cards: ["45081a", "45081b", "45082a", "45082b", "45083a", "45083b", "45084a", "45084b", "45085a"],
    },
    {
      id: "horsemen-schemes",
      from: "scenario",
      title: { en: "Their schemes bite back", es: "Sus planes se defienden" },
      text: {
        en: "Each player starts by revealing one of the Horsemen's four side schemes. Whoever defeats one suffers that Horseman's effect.",
        es: "Cada jugador empieza mostrando uno de los cuatro planes secundarios de los Jinetes. Quien derrota uno sufre el efecto de ese Jinete.",
      },
      page: "MC45 p. 11",
      cards: ["45085a", "45086", "45087", "45088", "45089"],
    },
    mission("horsemen", "12"),
    ally("horsemen", "p. 12"),
    carried("horsemen", "pp. 12, 24"),
  ],
  apocalypse: [
    {
      id: "apocalypse-schemes",
      from: "scenario",
      title: { en: "Three schemes keep him alive", es: "Tres planes lo mantienen vivo" },
      text: {
        en: "At 0 hit points Apocalypse heals in full and the main scheme loses some threat. Defeat Heart of the Empire, its other side and The Tyrant's Throne, in that order. Only then can you defeat him and win. If the main scheme fills, it empties and he moves up a stage; at stage IV, you lose.",
        es: "Con 0 puntos de vida Apocalipsis se cura del todo y el plan principal pierde algo de amenaza. Derrota El corazón del imperio, su otra cara y El trono del tirano, en ese orden. Solo entonces puedes derrotarlo y ganar. Si el plan principal se llena, se vacía y él pasa a su siguiente etapa; en la etapa IV, pierdes.",
      },
      page: "MC45 p. 14",
      cards: ["45101a", "45103a", "45104a", "45104b", "45105a", "45105b"],
    },
    {
      id: "apocalypse-prelates",
      from: "scenario",
      title: { en: "Prelates guard the way", es: "Los Prelados cortan el paso" },
      text: {
        en: "The first player starts by revealing a random Prelate. While any Prelate is in play, those three schemes lose no threat. Defeating each scheme brings out another.",
        es: "El jugador inicial empieza mostrando un Prelado al azar. Mientras haya un Prelado en juego, esos tres planes no pierden amenaza. Al derrotar cada plan sale otro.",
      },
      page: "MC45 p. 14",
      cards: ["45103a", "45104a", "45104b", "45105a"],
      add: [
        {
          campaign: true,
          en: "The one drawn as the mission's Overseer won't show up as a Prelate.",
          es: "El que salga como Capataz de la misión no aparecerá como Prelado.",
        },
      ],
    },
    mission("apocalypse", "14"),
    ally("apocalypse", "p. 14"),
    carried("apocalypse", "pp. 14, 24"),
  ],
  "dark-beast": [
    {
      id: "beast-places",
      from: "scenario",
      title: { en: "The place fights you too", es: "El lugar también lucha" },
      text: {
        en: "You fight in The Savage Land, Genosha or Blue Area of the Moon, at random. The place changes the rules, and does something more to you each time Dark Beast attacks you.",
        es: "Luchas en La Tierra Salvaje, Genosha o la Zona Azul de la Luna, al azar. El lugar cambia las reglas y te hace algo más cada vez que Bestia Oscura te ataca.",
      },
      page: "MC45 p. 16",
      cards: ["45118", "45127", "45133", "45139"],
    },
    {
      id: "beast-jump",
      from: "scenario",
      title: { en: "A new stage, a new place", es: "Nueva etapa, nuevo lugar" },
      text: {
        en: "Defeat his first stage and you jump somewhere else: a new place replaces the old one, its cards join the encounter deck, and each player is dealt an encounter card.",
        es: "Al derrotar su primera etapa saltas a otro sitio: un lugar nuevo sustituye al anterior, sus cartas entran en el mazo de Encuentros y cada jugador recibe una carta de encuentro.",
      },
      page: "MC45 p. 16",
      cards: ["45118", "45127", "45133", "45139"],
    },
    mission("beast", "16"),
    ally("beast", "p. 16"),
    carried("beast", "pp. 16, 24"),
  ],
  "en-sabah-nur": [
    {
      id: "nur-professor",
      from: "campaign",
      title: { en: "Save the Professor or lose it all", es: "Salva al Profesor o piérdelo todo" },
      text: {
        en: "Protect the Professor is the mission, with an Overseer guarding it. Fail its 4 attempts and you lose this game. Beat Apocalypse without defeating it and you lose the campaign. Professor X can't enter play in this issue.",
        es: "La misión es Proteger al Profesor, vigilada por un Capataz. Si fallan sus 4 intentos, pierdes esta partida. Si vences a Apocalipsis sin haberla derrotado, pierdes la campaña. El Profesor X no puede entrar en juego en este número.",
      },
      page: "MC45 pp. 5, 6, 20, 24",
      cards: ["32019", "37017", "45170a", "45170b", "45171a", "45184a"],
    },
    {
      id: "nur-forms",
      from: "scenario",
      title: { en: "He changes form", es: "Cambia de forma" },
      text: {
        en: "Apocalypse has three forms and starts as Biomorph, whose attacks have overkill. Cyberpath has retaliate 1; Giant is stalwart. Each does something as he changes into it.",
        es: "Apocalipsis tiene tres formas y empieza como Biomorfo, cuyos ataques tienen Brutalidad. Ciberpático tiene Represalia 1; Gigante tiene Firmeza. Cada una hace algo cuando la adopta.",
      },
      page: "MC45 p. 19",
      cards: ["45147a", "45184a"],
    },
    {
      id: "nur-power",
      from: "scenario",
      title: { en: "His power builds", es: "Su poder crece" },
      text: {
        en: "Each player is dealt a facedown encounter card at setup. The main scheme gains 1 power counter each villain phase; at 4 they are spent and the first player reveals a Superpower card.",
        es: "Cada jugador recibe una carta de encuentro boca abajo en la preparación. El plan principal gana 1 contador de Poder en cada fase del villano; con 4 se gastan y el jugador inicial muestra una carta de Superpoder.",
      },
      page: "MC45 p. 19",
      cards: ["45147a"],
    },
    ally("nur", "p. 20"),
    carried("nur", "pp. 20, 24"),
  ],
};
