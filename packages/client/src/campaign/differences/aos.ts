/**
 * Agents of S.H.I.E.L.D.'s "What's different in this mission" points (#1681): MC50 pp. 4, 5, 6, 9, 11, 13, 15, 18 and 19
 * and the scenarios' own cards; the log fields are `@mc/cards`' `campaigns/aos.ts`. Nothing here reads the A.I.M.
 * envelope.
 */
import type { DifferenceSentence, MissionDifference, MissionDifferences } from "./difference.js";

/** Expert Campaign, issues #2 to #5 (MC50 p. 6 "Persistent Damage"; each issue's setup list). */
const PERSISTENT_HP: DifferenceSentence = {
  expertCampaign: true,
  campaign: true,
  en: "Expert campaign: you start with the hit points you had left, and may put 1 secret on a Board Member to heal your REC.",
  es: "Campaña experta: empiezas con los puntos de vida que te quedaban y puedes poner 1 secreto en un Miembro de la junta para curarte tu REC.",
};

/** The three Board Members, both sides, and the encounter cards that give them secrets. */
const BOARD = ["50181a", "50181b", "50182a", "50182b", "50183a", "50183b"];
const INTERFERENCE = ["50184a", "50184b", "50184c"];
const EVIDENCE = ["50185", "50186", "50187", "50188", "50189", "50190", "50191", "50192", "50193"];

/** Issues #2 to #4: the Board as the last issue left it (MC50 pp. 6, 11, 13, 15). */
const board = (node: string, page: string): MissionDifference => ({
  id: `${node}-board`,
  from: "campaign",
  title: { en: "The Board is still in play", es: "La junta sigue en juego" },
  text: {
    en: "The Board Members keep the secrets, or the side, they had. Win with no secrets on at least one who hasn't turned and you gain an evidence card. If all three turn against you, you lose.",
    es: "Los Miembros de la junta conservan sus secretos o su bando. Si ganas con al menos uno que no haya cambiado de bando y sin secretos, consigues una carta de prueba. Si los tres se vuelven contra ti, pierdes.",
  },
  page: `MC50 pp. 6, ${page}`,
  cards: [...BOARD, ...INTERFERENCE],
  add: [
    {
      when: { flag: "evidence", is: true },
      campaign: true,
      en: "After mulligans, each evidence card you hold makes every player two offers: a secret for a card from the collection, and 1 threat for a card from their deck.",
      es: "Tras cambiar las manos iniciales, cada carta de prueba que tienes hace dos ofertas a cada jugador: un secreto por una carta de la colección y 1 de amenaza por una carta de su mazo.",
    },
    PERSISTENT_HP,
  ],
});

export const AOS_DIFFERENCES: MissionDifferences = {
  "black-widow": [
    {
      id: "widow-preparation",
      from: "scenario",
      title: { en: "She is ready for you", es: "Te estaba esperando" },
      text: {
        en: "Each time you attack Black Widow, 1 threat comes off the main scheme, then the top encounter card is discarded and its Preparation, if it has one, goes off before your attack. With no threat to remove, nothing happens.",
        es: "Cada vez que atacas a la Viuda Negra se quita 1 de amenaza del plan principal, y luego se descarta la primera carta de encuentro y su Planificación, si la tiene, se resuelve antes que tu ataque. Si no hay amenaza que quitar, no pasa nada.",
      },
      page: "MC50 p. 9",
      cards: ["50064"],
    },
    {
      id: "widow-start",
      from: "scenario",
      title: { en: "A minion each from the start", es: "Un esbirro por jugador desde el inicio" },
      text: {
        en: "Each player starts engaged with a minion from the encounter deck. Each round the main scheme gains threat equal to her stage number per hero: the higher her stage, the faster it fills.",
        es: "Cada jugador empieza enfrentado a un esbirro del mazo de Encuentros. Cada ronda, el plan principal gana tanta amenaza por héroe como el número de etapa de la villana: cuanto más alta, más rápido se llena.",
      },
      page: "MC50 p. 9",
      cards: ["50067a"],
    },
    {
      id: "widow-board",
      from: "campaign",
      title: { en: "Look into the Board", es: "Investiga a la junta" },
      text: {
        en: "Three Board Members start with 2 secrets each. Hero Actions on them remove secrets. Win with at least one at none and you gain an evidence card. At 4 secrets one turns against you for good; if all three do, you lose.",
        es: "Tres Miembros de la junta empiezan con 2 secretos cada uno. Sus Acciones de Héroe quitan secretos. Si ganas con al menos uno sin ninguno, consigues una carta de prueba. Con 4 secretos, uno se vuelve contra ti para siempre; si lo hacen los tres, pierdes.",
      },
      page: "MC50 pp. 5, 6, 9",
      cards: [...BOARD, ...INTERFERENCE],
      add: [
        {
          expert: true,
          campaign: true,
          en: "Expert: 3 secrets are enough to turn one.",
          es: "Experto: bastan 3 secretos para que uno cambie de bando.",
        },
      ],
    },
    {
      id: "widow-loose-ends",
      from: "campaign",
      title: { en: "Leave no loose ends", es: "No dejes cabos sueltos" },
      text: {
        en: "Every minion and side scheme still in play when you win puts 1 threat on Alert Level at the start of issue #2.",
        es: "Cada esbirro y plan secundario que siga en juego cuando ganes pone 1 de amenaza en Nivel de alerta al empezar el número 2.",
      },
      page: "MC50 pp. 9, 11",
      cards: ["50090a"],
    },
    {
      id: "widow-hp",
      from: "campaign",
      expertCampaign: true,
      title: { en: "Hit points carry over", es: "Los puntos de vida se arrastran" },
      text: {
        en: "Expert campaign: the hit points you have left carry into the next issue.",
        es: "Campaña experta: los puntos de vida que te queden pasan al número siguiente.",
      },
      page: "MC50 pp. 6, 9",
    },
  ],
  batroc: [
    {
      id: "batroc-goal",
      from: "scenario",
      title: { en: "You can't beat Batroc", es: "No puedes vencer a Batroc" },
      text: {
        en: "You win on the main scheme: clear each of its three stages of threat. At 0 hit points Batroc resets and 6 threat comes off it. If any stage fills, you lose.",
        es: "Se gana en el plan principal: deja sin amenaza cada una de sus tres etapas. Con 0 puntos de vida Batroc se restablece y se le quitan 6 de amenaza al plan. Si se llena cualquier etapa, pierdes.",
      },
      page: "MC50 pp. 4, 11",
      cards: ["50086a", "50087a"],
    },
    {
      id: "batroc-captives",
      from: "scenario",
      title: { en: "Free them, then get them out", es: "Libéralos y sácalos de ahí" },
      text: {
        en: "Each time you clear stage 2, a Rescued Captive joins you and you choose: go back for another, or move on. In stage 3 every enemy attack targets a Rescued Captive. With none in play there, you lose.",
        es: "Cada vez que dejas la etapa 2 sin amenaza se te une un Prisionero liberado y eliges: volver a por otro o seguir adelante. En la etapa 3 todos los ataques enemigos van contra un Prisionero liberado. Si allí no queda ninguno en juego, pierdes.",
      },
      page: "MC50 p. 11",
      cards: ["50087a", "50091"],
      add: [
        {
          campaign: true,
          en: "The captives in play when you win make issue #3 easier.",
          es: "Los prisioneros que estén en juego cuando ganes hacen más fácil el número 3.",
        },
      ],
    },
    {
      id: "batroc-alarm",
      from: "scenario",
      title: { en: "Keep it quiet", es: "No hagas ruido" },
      text: {
        en: "Alert Level gains threat after each Batroc attack, and when a character is defeated except by consequential damage. At 4 threat per hero, or when stage 3 begins, it turns High. There, 4 per hero again and you lose.",
        es: "Nivel de alerta gana amenaza después de cada ataque de Batroc y cuando un personaje es derrotado, salvo por daño derivado. Con 4 de amenaza por héroe, o al empezar la etapa 3, pasa a Alto. Ahí, si vuelve a llegar a 4 por héroe, pierdes.",
      },
      page: "MC50 p. 11",
      cards: ["50086a", "50087a", "50090a"],
      add: [
        {
          expert: true,
          en: "Expert: it starts with 2 threat per hero, and gains 2 more per hero when stage 3 begins.",
          es: "Experto: empieza con 2 de amenaza por héroe y gana otros 2 por héroe al empezar la etapa 3.",
        },
        {
          when: { flag: "minionsAndSideSchemes", is: true },
          campaign: true,
          en: "At the start, it gains 1 threat for each minion and side scheme left in play in issue #1.",
          es: "Al empezar, gana 1 de amenaza por cada esbirro y plan secundario que quedó en juego en el número 1.",
        },
      ],
    },
    board("batroc", "11"),
  ],
  modok: [
    {
      id: "modok-cells",
      from: "scenario",
      title: { en: "Open every cell first", es: "Primero abre todas las celdas" },
      text: {
        en: "M.O.D.O.K. can't be defeated while a Holding Cell is in play. Take the locks off all four, one after another: with a Hero Action, or by bringing him to 0 hit points, which removes 2. Each one frees an ally.",
        es: "M.O.D.O.K. no puede ser derrotado mientras haya una Celda de detención en juego. Quita los contadores de Cautiverio de las cuatro, una tras otra: con una Acción de Héroe o dejándolo a 0 puntos de vida, lo que quita 2. Cada una libera a un aliado.",
      },
      page: "MC50 pp. 4, 13",
      cards: ["50103a", "50105a", "50106a", "50107a", "50108a"],
      add: [
        {
          when: { flag: "rescuedCaptives", is: true },
          campaign: true,
          en: "The first cell gets 3 more locks per hero, less 1 per hero for each captive rescued in issue #2.",
          es: "La primera celda recibe 3 contadores más por héroe, menos 1 por héroe por cada prisionero rescatado en el número 2.",
        },
      ],
    },
    {
      id: "modok-adaptoids",
      from: "scenario",
      title: { en: "The Adaptoids keep improving", es: "Los Adaptoides no dejan de mejorar" },
      text: {
        en: "Four upgrades can make every Adaptoid stronger. One starts in play, and another comes out each time the main scheme fills. When the last one comes out, you lose.",
        es: "Hay cuatro mejoras que hacen más fuerte a cada Adaptoide. Una empieza en juego y sale otra cada vez que se llena el plan principal. Cuando sale la última, pierdes.",
      },
      page: "MC50 p. 13",
      cards: ["50104a", "50109", "50110", "50111", "50112", "50113"],
      add: [
        { expert: true, en: "Expert: two start in play.", es: "Experto: empiezan dos en juego." },
        {
          campaign: true,
          en: "Those in play when you win come back in issue #5.",
          es: "Las que estén en juego cuando ganes vuelven en el número 5.",
        },
      ],
    },
    board("modok", "13"),
  ],
  thunderbolts: [
    {
      id: "bolts-team",
      from: "scenario",
      title: { en: "Beat his team first", es: "Primero, su equipo" },
      text: {
        en: "Citizen V can't be defeated until there is 1 Thunderbolt minion per hero in the victory display. In the villain phase, if you are engaged with one, he heals instead of activating against you.",
        es: "Ciudadano V no puede ser derrotado hasta que haya 1 esbirro Thunderbolt por héroe en la zona de victoria. En la fase del villano, si tienes uno enfrentado a ti, se cura en vez de activarse contra ti.",
      },
      page: "MC50 p. 15",
      cards: ["50129a"],
    },
    {
      id: "bolts-backup",
      from: "scenario",
      title: { en: "They cover for each other", es: "Se cubren entre ellos" },
      text: {
        en: "Each player starts with a Thunderbolt minion and one more waits as backup. All have guard, and attacking one makes it engage you. Each round, the most damaged one swaps into the backup spot and heals.",
        es: "Cada jugador empieza con un esbirro Thunderbolt y otro espera como refuerzo. Todos tienen Guardia, y atacar a uno hace que se enfrente a ti. Cada ronda, el que tenga más daño pasa al puesto de refuerzo y se cura.",
      },
      page: "MC50 p. 15",
      cards: ["50130a", "50131a"],
    },
    {
      id: "bolts-survivors",
      from: "campaign",
      title: { en: "The ones who get away return", es: "Los que escapan vuelven" },
      text: {
        en: "Any Thunderbolt minion still in play when you win goes into the encounter deck in issue #5.",
        es: "Todo esbirro Thunderbolt que siga en juego cuando ganes entra en el mazo de Encuentros en el número 5.",
      },
      page: "MC50 pp. 15, 19",
    },
    board("bolts", "15"),
  ],
  "baron-zemo": [
    {
      id: "zemo-last-chance",
      from: "campaign",
      expertCampaign: true,
      title: { en: "Lose here and it is over", es: "Si pierdes aquí, se acabó" },
      text: {
        en: "Expert campaign: if you lose this issue, you lose the campaign.",
        es: "Campaña experta: si pierdes este número, pierdes la campaña.",
      },
      page: "MC50 p. 19",
    },
    {
      id: "zemo-mole",
      from: "scenario",
      title: { en: "Find the mole", es: "Encuentra al topo" },
      text: {
        en: "One Board Member is the mole. After each player phase, you may put 2 secrets on one who has none to gain evidence. Each card you gain rules out answers. At 0 hit points Zemo only resets, and 3 secrets come off the Board.",
        es: "Un Miembro de la junta es el topo. Tras cada fase de jugadores puedes poner 2 secretos en uno que no tenga ninguno para conseguir pruebas. Cada carta descarta respuestas. Con 0 puntos de vida Zemo solo se restablece, y se quitan 3 secretos de la junta.",
      },
      page: "MC50 pp. 4, 18",
      cards: ["50165a", "50166a", "50167a", ...EVIDENCE],
    },
    {
      id: "zemo-accuse",
      from: "scenario",
      title: { en: "Accuse, then fight", es: "Acusa y luego lucha" },
      text: {
        en: "When you are ready, name the means, motive, opportunity and mole. A wrong answer doesn't lose the game by itself, but it puts secrets on the Board, and you lose if all three turn. Then Zemo is unmasked with full hit points and a sword, and the main scheme gains 1 threat per hero for each secret on a Board Member who has turned. Defeat him to win.",
        es: "Cuando lo tengas claro, di el medio, el motivo, la oportunidad y el topo. Fallar no te hace perder por sí solo, pero pone secretos en la junta, y pierdes si los tres se unen a él. Después Zemo queda desenmascarado, con toda su vida y una espada, y el plan principal gana 1 de amenaza por héroe por cada secreto en los miembros de la junta que se hayan unido a él. Derrótalo para ganar.",
      },
      page: "MC50 p. 19",
      cards: ["50165a", "50166a", "50167a", "50170"],
    },
    {
      id: "zemo-board",
      from: "scenario",
      title: { en: "The Board can turn on you", es: "La junta puede volverse contra ti" },
      text: {
        en: "At 4 secrets, a Board Member joins Zemo for good. If all three do, you lose.",
        es: "Con 4 secretos, un Miembro de la junta se une a Zemo para siempre. Si lo hacen los tres, pierdes.",
      },
      page: "MC50 pp. 6, 18",
      cards: BOARD,
      add: [{ expert: true, en: "Expert: 3 secrets are enough.", es: "Experto: bastan 3 secretos." }],
    },
    {
      id: "zemo-carried",
      from: "campaign",
      list: true,
      title: { en: "Carried in from before", es: "Lo que traes de antes" },
      text: {
        en: "The Board Members keep the secrets, or the side, they had. All four Adaptoid minions are in the encounter deck.",
        es: "Los Miembros de la junta conservan sus secretos o su bando. Los cuatro esbirros Adaptoide están en el mazo de Encuentros.",
      },
      page: "MC50 p. 19",
      cards: ["50113", "50133"],
      add: [
        {
          when: { flag: "adaptoidEnvironments", is: true },
          campaign: true,
          en: "The Adaptoid upgrades recorded in issue #3 start in play.",
          es: "Las mejoras de Adaptoide anotadas en el número 3 empiezan en juego.",
        },
        {
          when: { flag: "survivingThunderbolts", is: true },
          campaign: true,
          en: "Thunderbolt minions recorded in issue #4 are in the encounter deck, with their sets (Jolt comes without hers).",
          es: "Los esbirros Thunderbolt anotados en el número 4 están en el mazo de Encuentros, con sus conjuntos (Jolt, sin el suyo).",
        },
        {
          when: { flag: "evidence", is: true },
          campaign: true,
          en: "The evidence you gained still counts, and each card offers every player its Setup.",
          es: "Las pruebas que conseguiste siguen contando, y cada carta ofrece a cada jugador su Preparación.",
        },
        PERSISTENT_HP,
        {
          expertCampaign: false,
          campaign: true,
          en: "If you lose, the mole and the evidence are dealt again before you retry.",
          es: "Si pierdes, el topo y las pruebas se reparten de nuevo antes de volver a intentarlo.",
        },
      ],
    },
  ],
};
