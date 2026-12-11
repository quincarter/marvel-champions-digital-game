import type { HintGlyph, PictureSource } from "@mc/ui";

/**
 * What every Between scenarios element says to the screen: one `mc-campaign-between` event whose `detail` is a
 * `CampaignBetweenEvent` (a feature's own events share one name, `packages/ui/ARCHITECTURE.md`; it is in `GUARDED_EVENTS`,
 * `dom/dom-region.ts`).
 *
 * - `pick`: a card or answer of an open prompt of my seat is toggled (kept on the screen until Confirm).
 * - `confirm` / `decline`: send the picks of that prompt; `decline` sends none (an optional question).
 * - `mark`: my advisory Fine or Wait on a group proposal.
 * - `reward`: put an optional reward in the deck of my seat `seat` (`included`) or leave it out.
 * - `edit`: for my seat `seat`, open the deck picker (`deck`), switch to an offered hero (`switch`, `hero`) or freeze its deck (`freeze`).
 *   A participant may hold several seats, so every edit names the seat it is for (a room seat id, `CampaignBetweenSeat.seat`).
 * - `inspect`: a hold on a card. `back`: Back to the room's lobby.
 */
export const CAMPAIGN_BETWEEN_EVENT = "mc-campaign-between";

export type CampaignBetweenEvent =
  | { readonly type: "pick"; readonly key: string; readonly id: string }
  | { readonly type: "confirm"; readonly key: string }
  | { readonly type: "decline"; readonly key: string }
  | { readonly type: "mark"; readonly key: string; readonly mark: "fine" | "wait" }
  | { readonly type: "reward"; readonly seat: string; readonly cardId: string; readonly included: boolean }
  | { readonly type: "edit"; readonly seat: string; readonly kind: "deck" | "switch" | "freeze"; readonly hero: string }
  | { readonly type: "inspect"; readonly cardId: string }
  | { readonly type: "back" };

declare global {
  interface FeatureEvents {
    [CAMPAIGN_BETWEEN_EVENT]: CampaignBetweenEvent;
  }
}

/** One answer a prompt or proposal offers: a card (with its picture) or a plain word. */
export interface BetweenOptionModel {
  /** What an answer names (the option string of the engine's question). */
  readonly id: string;
  /** The prompt or proposal key, for the press. */
  readonly key: string;
  readonly stop: string;
  readonly name: string;
  readonly cardId: string | null;
  readonly picture: PictureSource | null;
  /** In the picks (mine, still local), the seat's answer, or the host's proposal. */
  readonly chosen: boolean;
  /** The word on a chosen option ("Yours", "Proposed", "In your deck"), already translated. */
  readonly tag: string | null;
  /** A press toggles it (my open prompt only). */
  readonly pickable: boolean;
  /** What the press does, for the event: `pick` (a prompt), `reward` (an optional reward). */
  readonly action: "pick" | "reward" | "none";
  /** For a reward: whether the copy is in the deck now. */
  readonly included?: boolean;
  /** For a reward: the room seat whose deck it is (every press names it). */
  readonly seat?: string;
}

/** A seat's row in the status strip. */
export interface BetweenSeatModel {
  readonly seatNumber: number;
  readonly heroName: string;
  /** Who holds it ("Ava", "You"), or a word for nobody. */
  readonly holder: string;
  readonly status: "done" | "deciding" | "waiting" | "away";
  /** The status in words (the words carry the meaning, the colour only the look). */
  readonly statusLabel: string;
  readonly mine: boolean;
}

export interface BetweenPromptModel {
  readonly key: string;
  readonly heroName: string;
  readonly text: string;
  readonly citation: string;
  /** "Your pick", "Ava is choosing", "Picked", "Waits for the heroes before". */
  readonly line: string;
  readonly mine: boolean;
  readonly answered: boolean;
  readonly options: readonly BetweenOptionModel[];
  /** "Keep none" for an optional question I may answer. */
  readonly decline: { readonly stop: string; readonly label: string; readonly chosen: boolean } | null;
  /** The Confirm button of my open prompt. */
  readonly confirm: {
    readonly stop: string;
    readonly label: string;
    readonly enabled: boolean;
    readonly reason: string | null;
    readonly glyph: HintGlyph | null;
  } | null;
}

export interface BetweenProposalModel {
  readonly key: string;
  readonly text: string;
  readonly citation: string;
  readonly options: readonly BetweenOptionModel[];
  /** "The host proposes: ..." or "The host has not chosen yet." */
  readonly line: string;
  readonly locked: string | null;
  readonly marks: readonly { readonly hero: string; readonly words: string; readonly mark: "fine" | "wait" | null }[];
  /** My Fine and Wait; null when I hold no seat or it is locked. */
  readonly mine: {
    readonly mark: "fine" | "wait" | null;
    readonly fine: { readonly stop: string; readonly label: string };
    readonly wait: { readonly stop: string; readonly label: string };
  } | null;
}

/** One seat of mine: its optional rewards and its deck, switch and freeze entries. A participant with several seats gets one each. */
export interface BetweenMineModel {
  /** The room seat id every edit of this panel is for. */
  readonly seat: string;
  /** The panel's heading, already translated: "Your hero", or "Your hero: <hero>" when I hold several seats. */
  readonly heading: string;
  readonly heroName: string;
  readonly hero: string;
  readonly rewards: readonly BetweenOptionModel[];
  readonly rewardsHeading: string;
  readonly deck: { readonly stop: string; readonly label: string } | null;
  readonly switches: readonly { readonly stop: string; readonly label: string; readonly hero: string }[];
  readonly freeze: { readonly stop: string; readonly label: string } | null;
  readonly frozen: string | null;
}

export interface BetweenPageModel {
  readonly phone: boolean;
  readonly wide: boolean;
  readonly bar: {
    readonly backLabel: string;
    readonly backName: string;
    readonly title: string;
    readonly right: string;
    readonly backGlyph: HintGlyph | null;
  };
  readonly art: PictureSource | null;
  /** Nothing to show yet (the host has sent no state) or a failure. */
  readonly status: { readonly message: string; readonly busy: boolean } | null;
  /** "Waiting for Ava" / "Waiting for the host": when I have nothing to answer. */
  readonly waiting: string | null;
  /** The last request's refusal or outcome, in words. */
  readonly note: string | null;
  /** A request is on its way: every control is inert until the host answers. */
  readonly busy: boolean;
  readonly seatsHeading: string;
  readonly seats: readonly BetweenSeatModel[];
  readonly promptsHeading: string;
  readonly prompts: readonly BetweenPromptModel[];
  readonly proposalsHeading: string;
  readonly proposals: readonly BetweenProposalModel[];
  /** One panel per seat I hold, in seat order; empty when I hold none. */
  readonly mine: readonly BetweenMineModel[];
}
