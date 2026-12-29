/**
 * What the lost issue over a new table says (`mc-lost-issue`), from what the log kept and struck (`rewindViewOf`): the
 * Rewind page's facts in the table's shorter words. The one big button plays the issue again, goes back to Campaign
 * Setup for a box that keeps its log, or leaves for the saga once the whole campaign is lost.
 */
import type { ControlGlyph, PictureSource } from "@mc/ui";
import type { LostIssueButton, LostIssueModel } from "../components/lost-issue/lost-issue.types.js";
import { t } from "../i18n/translate.js";
import { rewindActionLabelOf, rewindHeadlineOf, type RewindView } from "./campaign-rewind-model.js";

export interface LostIssueInput {
  readonly view: RewindView;
  readonly picture: PictureSource;
  readonly speaker: string;
  readonly taunt: string;
  /** What the box says when its whole campaign is lost; null for its general words. */
  readonly campaignLost: { readonly headline: string; readonly line: string } | null;
  readonly seats: number;
  /** The campaign has a map to go back to. */
  readonly hasMap: boolean;
  readonly glyph: ControlGlyph | undefined;
}

/** Labels shared with the pages end in an arrow that a button here does not have. */
const plain = (label: string): string => label.replace(/\s*▸$/, "");

function keptOf(view: RewindView): string {
  if (view.keepLog) return t("lostIssue.kept.log");
  const kept =
    view.issueNumber <= 1
      ? t("lostIssue.kept.nothing")
      : view.issueNumber === 2
        ? t("lostIssue.kept.one")
        : t("lostIssue.kept.many", { last: view.issueNumber - 1 });
  if (!view.logChanged) return kept;
  return view.issueNumber <= 1 ? t("lostIssue.kept.changed") : `${kept} ${t("lostIssue.kept.changed")}`;
}

export function lostIssueModelOf(input: LostIssueInput): LostIssueModel {
  const { view, picture, speaker, taunt, glyph } = input;
  const shown = { picture, speaker, taunt, glyph };
  const one = input.seats === 1;
  const gone = view.gone.map((card) => t("rewind.goneLine", { name: card.name }));
  const result: LostIssueButton = { type: "result", label: t("lostIssue.result") };
  if (view.campaignLost) {
    const lost = input.campaignLost ?? { headline: t("rewind.lostHeadline"), line: t("rewind.lostLine") };
    return {
      ...shown,
      headline: lost.headline,
      kept: lost.line,
      next: "",
      gone,
      primary: { type: "saga", label: plain(t("rewind.toSaga")) },
      pair: [],
      more: [result],
    };
  }
  return {
    ...shown,
    headline: rewindHeadlineOf(view),
    kept: keptOf(view),
    next: t(
      view.keepLog
        ? one
          ? "lostIssue.next.setup"
          : "lostIssue.next.setupMany"
        : one
          ? "lostIssue.next.again"
          : "lostIssue.next.againMany",
    ),
    gone,
    primary: { type: "again", label: view.keepLog ? plain(rewindActionLabelOf(view)) : t("lostIssue.again") },
    pair: [
      { type: "edit-decks", label: one ? t("lostIssue.editDeck") : t("rewind.editDecks") },
      { type: "map", label: input.hasMap ? t("lostIssue.map") : t("lostIssue.run") },
    ],
    more: [
      ...(view.replaySeed === null ? [] : [{ type: "same-hands", label: t("lostIssue.sameHands") } as const]),
      result,
    ],
  };
}
