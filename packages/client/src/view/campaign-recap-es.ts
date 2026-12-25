/**
 * The game's own words in the Aftermath's recap, in Spanish (#1680): the log's headlines and the short sentences that say what
 * a line does later, which the log models write in English (`campaign-dossier-model.ts`, `campaign-write-words.ts`,
 * `campaign-mission-model.ts`, the boxes' pool copy). The client swaps them at display time and falls back to the English.
 * The rulebook's own sentences are quoted as printed, so they are not here. `campaign-recap-es.test.ts` checks every line of
 * a played run of each box has its Spanish.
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
  "Recorded: starts in play each later issue.": "Anotada: empieza en juego en cada número siguiente.",
  "Recorded: each may be shuffled into a deck later.": "Anotados: cada uno puede barajarse en un mazo más adelante.",
  "Held under Find the Prisoners or Rescue Captives; out for good.":
    "Retenidos bajo Find the Prisoners o Rescue Captives; fuera para siempre.",
  "Rises after every scenario; each node it crosses adds a reward or a penalty to every scenario after.":
    "Sube después de cada escenario; cada casilla que supera añade una recompensa o una penalización a los escenarios siguientes.",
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
  "Locks taken off the Holding Cell in scenario #3.": "Cierres que se quitan de la Holding Cell en el escenario 3.",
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
  "In play, on his King side.": "En juego, por su cara de Rey.",
  "Shuffled into the encounter deck.": "Se baraja en el mazo de encuentros.",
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
  [/^(.+) → (.+)$/, (what, who) => `${recapWordsEs(what)} → ${who}`],
  [/^([+-]?\d+) units?$/, (n) => many(n, "unidad", "unidades")],
  [/^(\d+) HP left$/, (n) => `Quedan ${n} PV`],
  [/^([+-]?\d+) reputation$/, (n) => `${n} de reputación`],
  [/^([+-]?\d+) evasion counters?$/, (n) => many(n, "contador de Evasión", "contadores de Evasión")],
  [/^power stone control: (.+)$/i, (who) => `Control de la Gema del Poder: ${who}`],
  [/^(.+) removed from the campaign$/, (what) => `${what}: fuera de la campaña`],
  [/^(.+) added to campaign pool$/, (what) => `${what}: a la reserva de la campaña`],
  [/^(.+) added$/, (what) => `${what}: carta añadida`],
  [/^(.+) recorded (.+)$/, (who, what) => `${who} anotó ${what}`],
  [/^(.+) took the (.+) role\.$/, (who, what) => `${who} tomó el rol ${what}.`],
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
  [/^longshot in play$/i, () => "Longshot en juego"],
];

/** The Spanish for one line, or the line itself when it has none. */
export function recapWordsEs(text: string): string {
  const whole = SENTENCES[text];
  if (whole) return whole;
  for (const [pattern, say] of TEMPLATES) {
    const match = pattern.exec(text);
    if (match) return say(...match.slice(1));
  }
  return text;
}

export const recapWords = (text: string): string => (languageNow() === "es" ? recapWordsEs(text) : text);
