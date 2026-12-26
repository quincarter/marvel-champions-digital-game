/**
 * Mutant Genesis's moment (#1682): the mutants the campaign log tracks as posters on a wall, the run's heroes among them.
 * Nothing until Project Wideawake is won, the first mission that writes about them (MC32 p. 10). Read from the log and the
 * history; nothing here records or removes anything.
 */
import type { CampaignLog } from "@mc/engine";
import { CARDS_BY_ID } from "../../content/pool.js";
import { listAnd, t, tPlural } from "../../i18n/translate.js";
import { formatCount } from "../number-format.js";
import type { BriefingMomentInput } from "./briefing-moment.js";
import type { BriefingMomentModel, WantedPoster, WantedState } from "./briefing-moment.types.js";

/** Jubilee's ally side (32088b) and the four CAPTIVE allies of Project Wideawake (32089-32092). */
const JUBILEE = "32088b";
const CAPTIVES = ["32089", "32090", "32091", "32092"];
const FIRST_TOLD = "project-wideawake";
/** The page of each later mission's Campaign Instructions. */
const PAGES: Readonly<Record<string, number>> = { "master-mold": 12, "mansion-attack": 16, magneto: 19 };

const listOf = (shared: CampaignLog["shared"], field: string): readonly string[] => {
  const value = shared[field];
  return value?.kind === "cardList" ? value.cardIds.map(String) : [];
};

const STATES: readonly WantedState[] = ["large", "taken", "missing"];

/** The five mutants and anyone held, as the log has them: absent is only missing (freed and later defeated, or never freed). */
function standing(shared: CampaignLog["shared"]): ReadonlyMap<string, WantedState> {
  const held = new Set(listOf(shared, "heldAllies"));
  const captives = new Set(listOf(shared, "captives"));
  const jubilee = shared.jubilee?.kind === "flag" && shared.jubilee.value;
  const stateOf = (id: string): WantedState =>
    held.has(id) ? "taken" : (id === JUBILEE ? jubilee : captives.has(id)) ? "large" : "missing";
  return new Map([JUBILEE, ...CAPTIVES, ...held].map((id) => [id, stateOf(id)]));
}

export function mutGenMomentOf(input: BriefingMomentInput): BriefingMomentModel | null {
  const { record, nodeId, heroes, cardName } = input;
  const won = record.history.filter((entry) => entry.outcome === "won");
  const last = won.at(-1);
  const page = PAGES[nodeId];
  // Only the missions after Project Wideawake have a page: before them the log has no mutant to show.
  if (!last || page === undefined) return null;
  const now = standing(record.shared);
  // At the first telling every stamp is news; later, only what the last mission changed.
  const before = last.nodeId === FIRST_TOLD ? null : standing(last.logBefore.shared);

  // A mutant who is one of the heroes is in the middle of the wall already, not on a poster.
  const team = new Set(heroes.map((hero) => hero.identity));
  const isHero = (id: string): boolean => team.has(CARDS_BY_ID.get(id)?.name ?? "");

  const posters: WantedPoster[] = [...now]
    .filter(([id]) => !isHero(id))
    .map(([id, state]) => {
      const changed = before === null || before.get(id) !== state;
      return {
        id,
        name: cardName(id),
        picture: input.cardPicture(id),
        state,
        stamp: t(`moment.wanted.stamp.${state}`),
        news: changed ? (state === "large" ? "torn" : "stamp") : null,
      };
    });

  const free = posters.filter((poster) => poster.state === "large");
  const freeCaptives = free.filter((poster) => poster.id !== JUBILEE).map((poster) => poster.name);
  // Each name once: two players can have had the same ally held.
  const held = [...new Set(posters.filter((poster) => poster.state === "taken").map((poster) => poster.name))];
  const notes: string[] = [];
  const values = { page: formatCount(page) };
  if (free.some((poster) => poster.id === JUBILEE))
    notes.push(t("moment.wanted.note.jubilee", { ...values, name: cardName(JUBILEE) }));
  if (freeCaptives.length > 0)
    notes.push(
      tPlural("moment.wanted.note.captives", freeCaptives.length, { ...values, names: listAnd(freeCaptives) }),
    );
  // Recorded at the end of Master Mold, whatever mission comes next (MC32 p. 12).
  if (held.length > 0) notes.push(t("moment.wanted.note.held", { names: listAnd(held) }));
  if (free.length === 0) notes.push(t("moment.wanted.note.none", values));

  // Only the states somebody is in.
  const summary = STATES.map((state) => [state, posters.filter((poster) => poster.state === state).length] as const)
    .filter(([, count]) => count > 0)
    .map(([state, count]) => t(`moment.wanted.count.${state}`, { count: formatCount(count) }))
    .join(" ");
  return {
    kind: "wanted",
    key: `briefing-moment:${record.id}:${nodeId}`,
    reducedMotion: input.reducedMotion,
    heading: t("moment.wanted.heading"),
    summary,
    pictureLabel: t("moment.wanted.picture", {
      heroes: listAnd(heroes.map((hero) => hero.name)),
      posters: listAnd(posters.map((poster) => t(`moment.wanted.poster.${poster.state}`, { name: poster.name }))),
    }),
    notes,
    posters,
    heroesLabel: t("moment.wanted.heroes"),
    heroes: heroes.map(({ name, cardId, face }) => ({ name, cardId, face })),
  };
}
