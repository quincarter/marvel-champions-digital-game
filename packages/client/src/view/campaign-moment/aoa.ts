/**
 * Age of Apocalypse's moment (#1682): a crystal of one shard a mission row of the log sheet (MC45 p. 24), gold where the
 * mission was defeated, dark where it was not, this scenario's one lighting. The Overseers are named from the log's
 * strike list and this game's own draw (MC45 pp. 5, 8).
 */
import { AOA_DEFEATED, AOA_MISSIONS, AOA_NOT_DEFEATED, AOA_OVERSEERS } from "@mc/cards";
import type { CampaignHistoryEntry, CampaignLog } from "@mc/engine";
import { t, type MessageKey } from "../../i18n/translate.js";
import { winningEntryOf } from "./history.js";
import type { CampaignMomentModel, ShardMomentShard } from "./moment.types.js";
import type { MomentInput } from "./moment.js";

/**
 * The cells whose effect lasts into every later game (MC45 p. 24). The others remove or give cards at once, which the
 * recap under the moment lists by name.
 */
const LASTING: Readonly<Record<string, { readonly key: MessageKey; readonly card: string }>> = {
  // Desperate Measures, Panicked Refugees, North American Sea Wall.
  "liberate.won": { key: "moment.shards.next.liberate", card: "45176" },
  "evacuate.lost": { key: "moment.shards.next.evacuate", card: "45178" },
  "sabotage.lost": { key: "moment.shards.next.sabotage", card: "45177" },
};

const resultOf = (shared: CampaignLog["shared"], field: string): "won" | "lost" | null => {
  const value = shared[field];
  if (value?.kind !== "choice") return null;
  return value.option === AOA_DEFEATED ? "won" : value.option === AOA_NOT_DEFEATED ? "lost" : null;
};

const struckOverseers = (shared: CampaignLog["shared"]): readonly string[] => {
  const value = shared.overseers;
  return value?.kind === "strikeList" ? value.struck : [];
};

const drawnOverseer = (entry: CampaignHistoryEntry): string | null =>
  entry.steps
    .flatMap((step) => (step.skipped ? [] : step.choices))
    .find((choice) => choice.slot === "overseer" && choice.random)?.picked[0] ?? null;

export function aoaMomentOf(input: MomentInput): CampaignMomentModel | null {
  const { record } = input;
  const won = winningEntryOf(input);
  if (!won) return null;
  const overseerName = (name: string): string => {
    const card = AOA_OVERSEERS.find((each) => each.name === name);
    return card ? input.cardName(card.cardId as string) : name;
  };
  const newest = AOA_MISSIONS.find(
    (row) => resultOf(record.shared, row.resultField) && !resultOf(won.entry.logBefore.shared, row.resultField),
  );
  // Scenario #5 plays Protect the Professor, which no row of the sheet records (MC45 p. 20).
  if (!newest) return null;

  // The order the missions were played; those still to come keep the sheet's order after them.
  const playedAt = (field: string): number => {
    const at = record.history.findIndex(
      (entry, index) =>
        !resultOf(entry.logBefore.shared, field) &&
        resultOf(record.history[index + 1]?.logBefore.shared ?? record.shared, field) !== null,
    );
    return at < 0 ? record.history.length : at;
  };
  const shards: ShardMomentShard[] = [...AOA_MISSIONS]
    .sort((a, b) => playedAt(a.resultField) - playedAt(b.resultField))
    .map((row) => {
      const state = resultOf(record.shared, row.resultField) ?? "unplayed";
      return {
        id: row.id,
        name: input.cardName(row.cardId as string),
        state,
        stateText: t(`moment.shards.state.${state}`),
        newest: row === newest,
      };
    });

  const result = resultOf(record.shared, newest.resultField)!;
  const summary = t(`moment.shards.summary.${result}`, { mission: input.cardName(newest.cardId as string) });

  const lasting = LASTING[`${newest.id}.${result}`];

  const beaten = struckOverseers(record.shared);
  const drawn = drawnOverseer(won.entry);
  const overseer = drawn
    ? t(beaten.includes(drawn) ? "moment.shards.overseer.beaten" : "moment.shards.overseer.escaped", {
        name: overseerName(drawn),
      })
    : null;
  const others = beaten.filter((name) => name !== drawn);

  return {
    kind: "shards",
    key: `moment:${record.id}:${won.at}`,
    covers: newest.resultField,
    reducedMotion: input.reducedMotion,
    heading: t("moment.shards.heading"),
    summary,
    pictureLabel: t("moment.shards.picture", {
      shards: shards
        .map((shard) => t("moment.shards.shard", { mission: shard.name, state: shard.stateText }))
        .join(" "),
    }),
    shards,
    overseer,
    earlierOverseers:
      others.length > 0 ? t("moment.shards.overseer.earlier", { names: others.map(overseerName).join(", ") }) : null,
    note: record.status === "active" && lasting ? t(lasting.key, { card: input.cardName(lasting.card) }) : null,
  };
}
