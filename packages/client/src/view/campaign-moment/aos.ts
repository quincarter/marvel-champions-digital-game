/**
 * Agents of S.H.I.E.L.D.'s moment (#1682): the Executive Board as the log records it after this scenario, one chair a
 * Board Member with its secret counters, turned away once it has flipped to its attachment (MC50 pp. 6, 9, 24).
 *
 * **The box hides who the mole is.** Only `shared.secretsN` and the history's snapshot of it are read: never
 * `aimEnvelope`, never anything under `hidden`, and no word here says or implies who is guilty.
 */
import { AOS_BOARD_MEMBER_LOG } from "@mc/content";
import type { CampaignLog } from "@mc/engine";
import { t, tPlural } from "../../i18n/translate.js";
import { formatCount } from "../number-format.js";
import { winningEntryOf } from "./history.js";
import type { BoardMomentMember, CampaignMomentModel } from "./moment.types.js";
import type { MomentInput } from "./moment.js";

/** MC50 p. 9: scenario #1 puts two secret counters on each Board Member. */
const STARTING_SECRETS = 2;

const boardOf = (shared: CampaignLog["shared"], scenario: number) => {
  const value = shared[`secrets${scenario}`];
  return value?.kind === "cardState" && Object.keys(value.cards).length > 0 ? value.cards : null;
};

export function aosMomentOf(input: MomentInput): CampaignMomentModel | null {
  const { record, definition, nodeId } = input;
  const won = winningEntryOf(input);
  const scenario = definition.graph.nodes.findIndex((node) => node.id === nodeId) + 1;
  // Scenario #5 records no board (MC50 p. 19).
  const board = won && scenario > 0 ? boardOf(record.shared, scenario) : null;
  if (!won || !board) return null;
  const earlier = scenario > 1 ? boardOf(won.entry.logBefore.shared, scenario - 1) : null;
  const counter = AOS_BOARD_MEMBER_LOG.counter;

  const members: BoardMomentMember[] = AOS_BOARD_MEMBER_LOG.boardMemberIds.flatMap((front) => {
    const state = board[front as string];
    if (!state) return [];
    const secrets = state.counters[counter] ?? 0;
    const before = scenario === 1 ? STARTING_SECRETS : (earlier?.[front as string]?.counters[counter] ?? null);
    const turned = state.face !== undefined;
    return [
      {
        id: front as string,
        name: input.cardName(front as string),
        secrets,
        turned,
        secretsText: secrets === 0 ? t("moment.board.clean") : tPlural("moment.board.secrets", secrets),
        change: before === null || before === secrets ? null : t("moment.board.was", { number: formatCount(before) }),
        turnedText: turned ? t("moment.board.turned") : null,
      },
    ];
  });

  const total = members.reduce((sum, member) => sum + member.secrets, 0);
  const turned = members.filter((member) => member.turned);
  const summary =
    turned.length > 0
      ? tPlural("moment.board.summary.turned", turned.length)
      : total === 0
        ? t("moment.board.summary.clean")
        : tPlural("moment.board.summary.held", total);
  const flip = AOS_BOARD_MEMBER_LOG.flipAtSecrets;
  const flipsAt = won.entry.modes.expert ? flip.expert : flip.standard;

  return {
    kind: "board",
    key: `moment:${record.id}:${won.at}`,
    covers: `secrets${scenario}`,
    reducedMotion: input.reducedMotion,
    heading: t("moment.board.heading"),
    summary,
    pictureLabel: t("moment.board.picture", {
      chairs: members
        .map((member) =>
          t(member.turned ? "moment.board.chair.turned" : "moment.board.chair", {
            name: member.name,
            secrets: member.secretsText,
          }),
        )
        .join(" "),
    }),
    // The lamp is full with nothing held and low once every chair is at the flip.
    light: Math.max(0, 1 - total / (flipsAt * members.length)),
    members,
    note:
      record.status !== "active"
        ? null
        : t("moment.board.next", { standard: formatCount(flip.standard), expert: formatCount(flip.expert) }),
  };
}
