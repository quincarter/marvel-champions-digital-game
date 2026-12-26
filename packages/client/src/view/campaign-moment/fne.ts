/**
 * Fear No Evil's moment (#1682): the Daily Bugle's front page on the case just closed, with the run's earlier cases as
 * side stories. Read from `completed.<node>`, `villain.<node>`, `position.resolved` and the history (MC60 pp. 8, 28). A
 * case the history shows won may since have been turned to Failed (Expert, lost to Kingpin, MC60 p. 23), so a win is
 * claimed only from where the case stands now.
 */
import type { CampaignRecord } from "../../engine/campaign-storage.js";
import { issueTitleIn, villainIn } from "../../campaign/campaign-text.js";
import { t, tPlural } from "../../i18n/translate.js";
import { idWords } from "../campaign-option-labels.js";
import { formatCount } from "../number-format.js";
import type { CampaignMomentModel, FrontPageStory } from "./moment.types.js";
import type { MomentInput } from "./moment.js";

const FINALE = "kingpin";

type Log = MomentInput["record"] & Partial<Pick<CampaignRecord, "id">>;

function villainOf(record: Log, node: string): string | null {
  if (node === FINALE) return villainIn("Kingpin");
  const value = record.shared[`villain.${node}`];
  return value?.kind === "choice" && value.option !== ""
    ? villainIn(value.option.split("_").map(idWords).join(" "))
    : null;
}

function storyOf(input: MomentInput, node: string, title: string): FrontPageStory | null {
  const { record } = input;
  const resolved = record.position.resolved[node];
  const games = record.history.filter((entry) => entry.nodeId === node);
  const won = games.some((entry) => entry.outcome === "won");
  const lost = games.some((entry) => entry.outcome !== "won");
  const villain = villainOf(record, node);
  const values = { case: title, villain: villain ?? "" };
  if (resolved === "completed")
    return {
      mark: { label: t("moment.front.mark.solved"), tone: "help" },
      title,
      text: villain ? t("moment.front.story.solved", values) : t("moment.front.story.solvedPlain"),
    };
  if (resolved === "failed")
    return {
      mark: { label: t("moment.front.mark.failed"), tone: "harm" },
      title,
      text: won
        ? t("moment.front.story.reopened")
        : lost
          ? t("moment.front.story.beatenFailed")
          : t("moment.front.story.missed"),
    };
  if (!lost) return null;
  return {
    mark: { label: t("moment.front.mark.open"), tone: "plain" },
    title,
    text: villain ? t("moment.front.story.open", values) : t("moment.front.story.openPlain"),
  };
}

export function fneMomentOf(input: MomentInput): CampaignMomentModel | null {
  const { record, definition, nodeId, hero } = input;
  const at = record.history.map((entry) => entry.nodeId).lastIndexOf(nodeId);
  const latest = record.history[at];
  if (!latest) return null;
  const titleOf = (node: string): string =>
    issueTitleIn("fne", node, definition.graph.nodes.find((each) => each.id === node)?.label ?? node);
  const title = titleOf(nodeId);
  const won = latest.outcome === "won";
  const villain = villainOf(record, nodeId) ?? title;
  const values = { case: title, villain, hero: hero.name };
  const finale = nodeId === FINALE;
  const lostBefore = record.history.slice(0, at).filter((e) => e.nodeId === nodeId && e.outcome !== "won").length;

  const headline = !won
    ? t("moment.front.headline.lost", values)
    : finale
      ? t("moment.front.headline.kingpin")
      : t("moment.front.headline.won", values);
  const team = record.seats.length;
  const deck = !won
    ? t("moment.front.deck.lost", values)
    : [
        tPlural(finale ? "moment.front.deck.kingpin" : "moment.front.deck.won", team, values),
        ...(lostBefore > 0 ? [tPlural("moment.front.retries", lostBefore)] : []),
      ].join(" ");

  /** The other cases, the latest played first; one that Failed unplayed comes last. */
  const playedAt = (node: string): number => record.history.map((entry) => entry.nodeId).lastIndexOf(node);
  const stories = definition.graph.nodes
    .map((node) => node.id)
    .filter((node) => node !== nodeId)
    .sort((a, b) => playedAt(b) - playedAt(a))
    .flatMap((node) => storyOf(input, node, titleOf(node)) ?? []);

  const cases = definition.graph.nodes.filter((node) => node.id !== FINALE);
  const allSettled = cases.every((node) => record.position.resolved[node.id]);
  const note =
    record.status !== "active"
      ? null
      : allSettled
        ? t("moment.front.next.kingpin")
        : record.position.resolved[nodeId]
          ? t("moment.front.next.environment")
          : null;

  return {
    kind: "front-page",
    key: `moment:${record.id}:${at}`,
    covers: `completed.${nodeId}`,
    reducedMotion: input.reducedMotion,
    heading: t("moment.front.heading"),
    masthead: t("moment.front.masthead"),
    edition: t("moment.front.edition", { number: formatCount(record.history.length) }),
    flash: won ? t("moment.front.flash.won") : t("moment.front.flash.lost"),
    headline,
    deck,
    hero,
    photoLabel: t("moment.front.photo", { hero: hero.name }),
    caption: t("moment.front.caption", { hero: hero.name }),
    storiesTitle: t("moment.front.stories"),
    stories,
    note,
  };
}
