/**
 * The game's own words in the Aftermath's recap and the Dossier's log, in Spanish (#1680): the log's headlines and the
 * short sentences that say what a line does later, which the log models write in English (`campaign-dossier-model.ts`,
 * `campaign-write-words.ts`, `campaign-mission-model.ts`, the boxes' pool copy). The client swaps them at display time
 * and falls back to the English. The rulebook's own sentences are quoted as printed, so they are not here.
 * `campaign-recap-es.test.ts` checks every line of a played run of each box has its Spanish.
 */
import { languageNow } from "../i18n/translate.js";

const SENTENCES: Readonly<Record<string, string>> = {
  "Shuffled into every remaining issue.": "Se baraja en todos los números que quedan.",
  "Issue #5: added to Red Skull's starting threat.": "Número 5: se suma a la Amenaza inicial de Cráneo Rojo.",
  "Decided in #4.": "Se decide en el número 4.",
  "Each mark adds one more Headhunter card to every later encounter deck.":
    "Cada marca añade una carta de Cazarrecompensas más a todos los mazos de encuentros siguientes.",
  "Issue #5: its holder is dealt You Stand Accused! facedown.":
    "Número 5: quien la tenga recibe You Stand Accused! bocabajo.",
  "Issue #5: fewer counters put more threat on Pincer Maneuver.":
    "Número 5: cuantos menos contadores, más Amenaza en Pincer Maneuver.",
  "Defeated: role upgrades start #2.": "Derrotado: las Mejoras de rol empiezan el número 2.",
  "Defeated: role upgrades start #3.": "Derrotado: las Mejoras de rol empiezan el número 3.",
  "Defeated: role upgrades start #4.": "Derrotado: las Mejoras de rol empiezan el número 4.",
  "Defeated: role upgrades start #5.": "Derrotado: las Mejoras de rol empiezan el número 5.",
  "Joins later encounter decks.": "Se une a los mazos de encuentros siguientes.",
  "Recorded; shuffled into later encounter decks.": "Anotadas; se barajan en los mazos de encuentros siguientes.",
  "In play at a win: starts the next issue with you.": "En juego al ganar: empieza el próximo número con vosotros.",
  "Recorded: each may be shuffled into a deck later.": "Anotados: cada uno puede barajarse en un mazo más adelante.",
  "Held under Find the Prisoners or Rescue Captives; out for good.":
    "Retenidos bajo Find the Prisoners o Rescue Captives; fuera para siempre.",
  "Can rise with each win. Some of the nodes it crosses bring a reward and a penalty.":
    "Puede subir con cada victoria. Algunas de las casillas que supera traen una recompensa y una penalización.",
  "Not picked again while others remain.": "No se vuelve a elegir mientras queden otros.",
  "Its encounter card joins the deck.": "Su carta de encuentro se une al mazo.",
  "In play every later scenario.": "En juego en todos los escenarios siguientes.",
  "Shuffled into the deck from now on.": "Se baraja en el mazo de ahora en adelante.",
  "Removed from the next scenario.": "Fuera del próximo escenario.",
  "Each lets a player search next scenario.": "Cada uno permite a un jugador buscar en el próximo escenario.",
  "Placed on her, or as threat, next.": "Se le pone a ella, o como Amenaza, en el próximo.",
  "Each player takes a different role.": "Cada jugador toma un rol distinto.",
  "Removed from the campaign; never drawn again.": "Retirado de la campaña; no vuelve a salir.",
  "Threat placed on Alert Level in scenario #2.": "Amenaza que se pone en Alert Level en el escenario 2.",
  "Each takes 1 lock per hero off the first Holding Cell in scenario #3.":
    "Cada uno quita 1 cierre por héroe de la primera Holding Cell en el escenario 3.",
  "Come back into play in scenario #5.": "Vuelven a entrar en juego en el escenario 5.",
  "Shuffled into scenario #5's encounter deck.": "Se barajan en el mazo de encuentros del escenario 5.",
  "Each card has a Setup in every later scenario.":
    "Cada carta tiene una Preparación en todos los escenarios siguientes.",
  "Each member starts the next scenario with these counters.":
    "Cada miembro empieza el próximo escenario con estos contadores.",
  "Each game, a player may add Desperate Measures.": "En cada partida, un jugador puede añadir Desperate Measures.",
  "Desperate Measures is gone.": "Desperate Measures queda fuera.",
  "Panicked Refugees gone · each player takes an upgrade.": "Panicked Refugees fuera · cada jugador toma una Mejora.",
  "Panicked Refugees in every deck.": "Panicked Refugees en todos los mazos.",
  "North American Sea Wall gone · each player takes a support.":
    "North American Sea Wall fuera · cada jugador toma un Apoyo.",
  "Sea Wall in every encounter deck.": "Sea Wall en todos los mazos de encuentros.",
  "Each player takes a campaign ally.": "Cada jugador toma un Aliado de campaña.",
  "The campaign allies are gone.": "Los Aliados de campaña quedan fuera.",
  "Gone for the rest of the campaign.": "Fuera durante el resto de la campaña.",
  "One copy shuffled into each deck.": "Se baraja una copia en cada mazo.",
  "One copy for each player, in play from the start.": "Una copia para cada jugador, en juego desde el principio.",
  "Won in #1 · Secure the Landing Pad defeated": "Ganado en el número 1 · Secure the Landing Pad derrotado",
  "#1 · defeat Secure the Landing Pad": "Número 1 · derrotad Secure the Landing Pad",
  "Let slip in #1 · Knowhere 1B completed": "Se escapó en el número 1 · Knowhere 1B completado",
  "#1 · if Knowhere 1B is completed": "Número 1 · si se completa Knowhere 1B",
  "Won in #2 · Save the Shawarma Place defeated": "Ganado en el número 2 · Save the Shawarma Place derrotado",
  "#2 · defeat Save the Shawarma Place": "Número 2 · derrotad Save the Shawarma Place",
  "Not defeated in #2": "Sin derrotar en el número 2",
  "#2 · joins Thanos unless you defeat her, even if she never appeared":
    "Número 2 · se une a Thanos si no la derrotáis, aunque no llegue a aparecer",
  "Let slip in #3 · Defensive Protocols wasn't beaten":
    "Se escapó en el número 3 · Defensive Protocols quedó sin derrotar",
  "#3: goes into the pool if Defensive Protocols isn't beaten.":
    "Número 3: entra en la reserva si no derrotáis Defensive Protocols.",
  "Won in #4 · Find the Norn Stones defeated": "Ganado en el número 4 · Find the Norn Stones derrotado",
  "#4: win Find the Norn Stones.": "Número 4: derrotad Find the Norn Stones.",
  "Won in #4 · Odin recovered": "Ganado en el número 4 · Odín recuperado",
  "#4: put Retrieve Odin's Armor in the victory display. You'll want him for Loki.":
    "Número 4: poned Retrieve Odin's Armor en la zona de victoria. Os vendrá bien contra Loki.",
  "In play, on his King side.": "En juego, por su cara de Rey.",
  "Shuffled into the encounter deck.": "Se baraja en el mazo de encuentros.",
  "Issue #3: the players' own cards among them are removed from the game.":
    "Número 3: las cartas de los jugadores que haya entre ellas se retiran del juego.",
  "Was in play when the last issue ended.": "Estaba en juego al terminar el último número.",
  "in every encounter deck": "en todos los mazos de encuentros",
  "starting threat, issue #5": "Amenaza inicial, número 5",
  "nodes crossed so far": "casillas superadas hasta ahora",
  "Log restored to issue start; nothing kept from that game.":
    "El registro vuelve al inicio del número; no se conserva nada de esa partida.",
  "Can be put into play next issue, at a price.": "Puede ponerse en juego en el próximo número, a un precio.",
  "nothing lost yet": "nada perdido todavía",
  "removed from the campaign": "fuera de la campaña",
  "no penalty": "sin penalización",
  "no penalty, any difficulty": "sin penalización, en cualquier dificultad",
  "free, except issue #5 in an Expert campaign": "gratis, salvo el número 5 en una campaña Experta",
  "no penalty before issue #5": "sin penalización antes del número 5",
  "Shuffled into every later encounter deck.": "Se baraja en todos los mazos de encuentros siguientes.",
  "Recorded side schemes are not drawn again.": "Los Planes secundarios anotados no vuelven a salir.",
  "Issue #4: added to Light at the End's threat.": "Número 4: se suma a la Amenaza de Light at the End.",
  "Issue #5: each joins the encounter deck as a minion.":
    "Número 5: cada uno se une al mazo de encuentros como Esbirro.",
  "Each villain is picked for one scenario only.": "Cada Villano se elige para un solo escenario.",
  "Removed from a game you won: out for the rest of the campaign.":
    "Retirados de una partida ganada: fuera durante el resto de la campaña.",
  "Earned: Typhoid Mary starts each later game as an ally, until she is defeated.":
    "Ganada: Typhoid Mary empieza cada partida siguiente como Aliada, hasta que sea derrotada.",
  "Defeated: Typhoid Mary doesn't come back as an ally.": "Derrotada: Typhoid Mary no vuelve como Aliada.",
  LOST: "PERDIDO",
  // The names of the Dossier's running totals.
  Weapons: "Armas",
  "Stolen weapons": "Armas robadas",
  Delay: "Demora",
  "Delay counters": "Contadores de Demora",
  "Lost allies": "Aliados perdidos",
  "Headhunter marks": "Marcas de Cazarrecompensas",
  "Cards in The Collection": "Cartas en La Colección",
  "Power Stone control": "Control de la Gema del Poder",
  "Evasion counters on Nebula's Ship": "Contadores de Evasión en Nebula's Ship",
  "Future Past cards": "Cartas de Futuro pasado",
  Captives: "Cautivos",
  "Allies struck": "Aliados tachados",
  Reputation: "Reputación",
  "Genre sets checked off": "Géneros tachados",
  "Dark Protégé removed": "Dark Protégé retirado",
  "Alert Level start": "Inicio de Alert Level",
  "Rescued Captives": "Cautivos rescatados",
  "Adaptoid environments": "Entornos Adaptoid",
  "Surviving Thunderbolts": "Thunderbolts supervivientes",
  "Evidence gained": "Pruebas conseguidas",
  "Villains already used": "Villanos ya usados",
  "Allies and supports lost": "Aliados y Apoyos perdidos",
  "Mary's trust": "La confianza de Mary",
  "Mary defeated": "Mary derrotada",
  Struck: "Tachadas",
  Rewinds: "Rebobinados",
};

/** The log sheets' own field names, as the headlines write them. `campaign-recap-es.test.ts` checks every box's. */
export const FIELD_LABELS_ES: Readonly<Record<string, string>> = {
  HP: "PV",
  prototypes: "prototipos",
  delay: "de Demora",
  rescued: "rescatados",
  tech: "tecnología",
  condition: "condición",
  unit: "unidad",
  "players engaged with minions": "jugadores enfrentados a Esbirros",
  "hydra prison still in play": "Hydra Prison sigue en juego",
  "in hero form": "con la identidad de Héroe",
  "headhunter defeated?": "Cazarrecompensas derrotado",
  "galactic artifacts side schemes in the victory display":
    "Planes secundarios Galactic Artifacts en la zona de victoria",
  "cards in the collection": "cartas en La Colección",
  "cards in the collection (count)": "cartas en La Colección",
  "power stone control": "Control de la Gema del Poder",
  "evasion counters": "contadores de Evasión",
  "avengers tower has the damaged trait": "La Torre de los Vengadores está dañada",
  "the infinity stones 1b was completed": "Se completó The Infinity Stones 1B",
  "secure the landing pad not defeated": "Secure the Landing Pad: no derrotado",
  "save the shawarma place not defeated": "Save the Shawarma Place: no derrotado",
  "black swan in the victory display": "Black Swan en la zona de victoria",
  "defensive protocols in the victory display": "Defensive Protocols en la zona de victoria",
  "find the norn stones not defeated": "Find the Norn Stones: no derrotado",
  reputation: "de reputación",
  "reputation track setup": "preparación de la reputación",
  "osborn tech": "Tecnología Osborn",
  "community service": "Servicio a la comunidad",
  "waking nightmare": "Pesadilla despierta",
  "last ones standing": "Los últimos en pie",
  "final reputation score": "de reputación final",
  "s.h.i.e.l.d. tech": "Tecnología de S.H.I.E.L.D.",
  "aspect advantage": "Ventaja de aspecto",
  "planning ahead": "Planificación",
  "frightened police defeated": "Frightened Police: derrotado",
  "enemy of my enemy defeated": "Enemy of My Enemy: derrotado",
  "find the prisoners defeated": "Find the Prisoners: derrotado",
  "surprise attack defeated": "Surprise Attack: derrotado",
  "future past cards in the encounter deck": "cartas de Futuro pasado en el mazo de encuentros",
  jubilee: "Júbilo",
  "allies from abduction protocols": "Aliados de Abduction Protocols",
  "longshot in play": "Longshot en juego",
  "recorded support or upgrade": "Apoyo o Mejora anotado",
  "scenario 1: minions and side schemes in play": "Esbirros y Planes secundarios en juego (escenario 1)",
  "scenario 2: rescued captives": "cautivos rescatados (escenario 2)",
  "scenario 3: adaptoid environments": "Entornos Adaptoid (escenario 3)",
  "scenario 4: surviving thunderbolts": "Thunderbolts supervivientes (escenario 4)",
  "evidence gained": "pruebas conseguidas",
  "completed: art museum heist": "Completado: Art Museum Heist",
  "completed: the getaway": "Completado: The Getaway",
  "completed: protection racket": "Completado: Protection Racket",
  "completed: the raft breakout": "Completado: The Raft Breakout",
  "completed: stop the presses!": "Completado: Stop the Presses!",
  "allies and persona supports removed from the campaign": "Aliados y Apoyos Persona retirados de la campaña",
  "trust established?": "Confianza establecida",
  "mary defeated?": "Mary derrotada",
  "OVERPOWERING in #1": "Tu Creeping Corruption era abrumadora (escenario 1)",
  "OVERPOWERING in #2": "Tu Creeping Corruption era abrumadora (escenario 2)",
};

const many = (count: string, one: string, other: string): string => `${count} ${/^\D?1$/.test(count) ? one : other}`;

/** In order: the first that fits says the line. Names stay as the log has them. */
const TEMPLATES: readonly (readonly [RegExp, (...parts: string[]) => string])[] = [
  [/^Added to the deck · for the rest of the campaign\.$/, () => "Añadida al mazo · durante el resto de la campaña."],
  [/^Added to the deck · for this game only\.$/, () => "Añadida al mazo · solo en esta partida."],
  [
    /^Added to (.+)'s deck · for the rest of the campaign\.$/,
    (who) => `Añadida al mazo de ${who} · durante el resto de la campaña.`,
  ],
  [/^Added to (.+)'s deck · for this game only\.$/, (who) => `Añadida al mazo de ${who} · solo en esta partida.`],
  [/^In play, engaged with (.+)\.$/, (who) => `En juego, enfrentado a ${who}.`],
  [/^In play, under (.+)'s control\.$/, (who) => `En juego, bajo el control de ${who}.`],
  [/^Attempt (\d+) lost · rewound$/, (n) => `Intento ${n} perdido · rebobinado`],
  [/^WON · (\d+)\w\w try$/, (n) => `GANADO · intento ${n}`],
  [/^(.+) · NEXT$/, (what) => `${what} · SIGUIENTE`],
  [/^(.+) → (.+)$/, (what, who) => `${recapWordsEs(what)} → ${who}`],
  [/^([+-]?\d+) units?$/, (n) => many(n, "unidad", "unidades")],
  [/^(\d+) HP left$/, (n) => `Quedan ${n} PV`],
  [/^([+-]?\d+) evasion counters?$/, (n) => many(n, "contador de Evasión", "contadores de Evasión")],
  [/^(.+) removed from the campaign$/, (what) => `${what}: fuera de la campaña`],
  [/^(.+) added to campaign pool$/, (what) => `${what}: a la reserva de la campaña`],
  [/^(.+) added$/, (what) => `${what}: carta añadida`],
  [/^(.+) recorded (.+[^.])$/, (who, what) => `${who} anotó ${what}`],
  [/^(.+) took the (.+) role\.$/, (who, what) => `${who} tomó el rol ${what}.`],
  [/^Struck: (.+) (?:list of villains|mission side schemes)$/, (what) => `Tachado: ${what}`],
  [/^(\S+) villain: (.+)$/, (who, where) => `Villano ${who}: ${where}`],
  [/^Checked off: (.+)\. ([^.]+\.)$/, (what, then) => `Tachado: ${what}. ${recapWordsEs(then)}`],
  [/^Lost: (.+)\. ([^.]+\.)$/, (what, then) => `Perdidos: ${what}. ${recapWordsEs(then)}`],
  [/^Checked off: (.+)$/, (what) => `Tachado: ${what}`],
  [/^Recorded: (.+)$/, (what) => `Anotado: ${what}`],
  [/^Earned: (.+)$/, (what) => `Ganado: ${what}`],
  [/^Added: (.+)$/, (what) => `Añadido: ${what}`],
  [/^Scheme: (.+)$/, (what) => `Plan: ${what}`],
  [/^Secrets: (.+)$/, (what) => `Secretos: ${what}`],
  [/^Marauders out: (.+)$/, (what) => `Merodeadores fuera: ${what}`],
  [/^(\d+) Morlocks? saved$/, (n) => many(n, "Morlock salvado", "Morlocks salvados")],
  [/^Hope Summers: (\d+) damage$/, (n) => `Hope Summers: ${n} de Daño`],
  [/^(.+): not defeated$/, (what) => `${what}: no derrotado`],
  [/^(.+): defeated$/, (what) => `${what}: derrotado`],
];

/** The Spanish for one line, or the line itself when it has none. */
export function recapWordsEs(text: string): string {
  const whole = SENTENCES[text];
  if (whole) return whole;
  for (const [pattern, say] of TEMPLATES) {
    const match = pattern.exec(text);
    if (match) return say(...match.slice(1));
  }
  const label = FIELD_LABELS_ES[text];
  if (label) return label;
  const counted = /^([+-]?\d+) (.+)$/.exec(text);
  if (counted && FIELD_LABELS_ES[counted[2]!]) return `${counted[1]} ${FIELD_LABELS_ES[counted[2]!]}`;
  // A picked option before its field's name ("defeated trust established?"), or a card after it.
  for (const [field, spanish] of Object.entries(FIELD_LABELS_ES)) {
    if (text.startsWith(`${field}: `)) return `${spanish}: ${text.slice(field.length + 2)}`;
    if (text.endsWith(` ${field}`)) return `${spanish}: ${text.slice(0, -field.length - 1)}`;
  }
  return text;
}

export const recapWords = (text: string): string => (languageNow() === "es" ? recapWordsEs(text) : text);
