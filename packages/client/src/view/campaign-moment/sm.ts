/**
 * Sinister Motives' moment (#1682): the reputation before this win and after it, and every node with a reward or a
 * penalty it crossed, in plain words after the printed boxes (MC27 p. 22; `@mc/cards` `campaigns/sm.ts` scripts them).
 * Read from the finished history entry and the log; nothing here scores or marks anything.
 */
import type { CampaignLog } from "@mc/engine";
import { t, tPlural, type MessageKey } from "../../i18n/translate.js";
import { reputationNodesOf } from "../campaign-dossier-model.js";
import { crossedNodesOf } from "../campaign-recap-nodes.js";
import { formatCount } from "../number-format.js";
import { standingHero, winningEntryOf } from "./history.js";
import type { CampaignMomentModel, WebMomentNode } from "./moment.types.js";
import type { MomentInput } from "./moment.js";

const EFFECTS: Readonly<Record<number, { readonly help: MessageKey; readonly harm: MessageKey }>> = {
  1: { help: "moment.web.node1.help", harm: "moment.web.node1.harm" },
  5: { help: "moment.web.node5.help", harm: "moment.web.node5.harm" },
  9: { help: "moment.web.node9.help", harm: "moment.web.node9.harm" },
  13: { help: "moment.web.node13.help", harm: "moment.web.node13.harm" },
  17: { help: "moment.web.node17.help", harm: "moment.web.node17.harm" },
  21: { help: "moment.web.node21.help", harm: "moment.web.node21.harm" },
  25: { help: "moment.web.node25.help", harm: "moment.web.node25.harm" },
};

const valueOf = (shared: CampaignLog["shared"], field: string): number => {
  const value = shared[field];
  return value?.kind === "number" ? value.value : 0;
};

function summaryOf(before: number, after: number, first: boolean): string {
  const values = { before: formatCount(before), after: formatCount(after) };
  if (first) return after === 0 ? t("moment.web.firstNone") : t("moment.web.first", values);
  if (after > before) return t("moment.web.rose", values);
  if (after < before) return t("moment.web.fell", values);
  return t("moment.web.held", values);
}

export function smMomentOf(input: MomentInput): CampaignMomentModel | null {
  const { record, definition, heroes } = input;
  const won = winningEntryOf(input);
  const nodes = reputationNodesOf(definition);
  if (!won || nodes.length === 0) return null;
  const { at, entry: winning } = won;
  const hero = standingHero(heroes, winning);
  if (!hero) return null;
  const field = nodes[0]!.field;
  const before = valueOf(winning.logBefore.shared, field);
  const after = valueOf(record.shared, field);
  const first = before === 0 && !record.history.slice(0, at).some((entry) => entry.outcome === "won");
  const thresholds = nodes.map((node) => node.threshold);
  const max = Math.max(...thresholds, before, after);
  const over = record.status !== "active";

  // The cards nodes 21 and 25 name: Helicarrier and Symbiote Suit.
  const cards = (threshold: number): { card: string } | undefined => {
    const id = threshold === 21 ? "01092" : threshold === 25 ? "27191" : null;
    return id ? { card: input.cardName(id) } : undefined;
  };

  const crossed: WebMomentNode[] = crossedNodesOf(definition, winning).map(({ threshold }) => {
    const effects = EFFECTS[threshold];
    return {
      at: threshold,
      title: t("moment.web.node", { number: formatCount(threshold) }),
      effects: effects
        ? [
            { mark: { label: t("campaign.mark.helps"), tone: "help" }, text: t(effects.help, cards(threshold)) },
            { mark: { label: t("campaign.mark.harms"), tone: "harm" }, text: t(effects.harm) },
          ]
        : [],
    };
  });

  const next = thresholds.find((threshold) => threshold > after);
  // The last issue's reputation is marked once the campaign is won (MC27 p. 17): no later game is left to give a reward.
  const lastLeft = definition.graph.nodes.at(-2)?.id === input.nodeId;
  const note = over
    ? crossed.length > 0
      ? t("moment.web.over")
      : null
    : lastLeft
      ? t("moment.web.finalScore")
      : next === undefined
        ? null
        : tPlural("moment.web.next", next - after, { number: formatCount(next) });

  const summary = summaryOf(before, after, first);
  return {
    kind: "web",
    key: `moment:${record.id}:${at}`,
    covers: field,
    reducedMotion: input.reducedMotion,
    heading: t("moment.web.heading"),
    summary,
    pictureLabel: t("moment.web.picture", {
      hero: hero.name,
      before: formatCount(before),
      after: formatCount(after),
      max: formatCount(max),
    }),
    before,
    after,
    max,
    rewards: thresholds.map((threshold) => ({ at: threshold, label: formatCount(threshold) })),
    crossed,
    note,
    why: t("moment.web.why"),
    hero,
  };
}
