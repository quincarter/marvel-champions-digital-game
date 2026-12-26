/**
 * The Balanced house rule's prompt (issue #609): what `scenes/campaign/balanced.ts` shows when a Galaxy's Most Wanted
 * campaign is started, and the choice it carries to the Roster. Pure and Vitest-tested.
 *
 * Normal plays the cards exactly as printed and is the default. Rebalance is a fan-made house rule (not an official
 * ruling) that eases the Museum, Nebula and Ronan scenarios, with optional toggles that put some challenge back.
 * The choice is made once, at signing, and stored on the run (`CampaignModeRef.balanced`, plus the toggles as hidden
 * log fields): this screen is never reached from a Resume.
 */
import type { PlayModes } from "@mc/content";
import { GMW_BALANCED_TOGGLES, type GmwBalancedToggleId } from "@mc/cards";
import { t, type MessageKey } from "../i18n/translate.js";

/** The one campaign with a Balanced version. */
export const BALANCED_CAMPAIGN_ID = "gmw";

/** The source of the fixes, credited on the prompt and linked for more detail. */
export const BALANCED_CREDIT = {
  line: "Based on fixes by Gideon's Gaming",
  linkLabel: "Read the full write-up",
  url: "https://gideonsgaming.com/marvel-champions-fixing-galaxys-most-wanted/",
} as const;

/**
 * True when starting `campaignId` asks Normal or Rebalance first: Galaxy's Most Wanted, with the GMW Fixes house-rule
 * pack installed (`modInstalled`, the owner's decision of 2026-11-13: the mod is what offers the option;
 * docs/custom-content-packs.md §11.11). Without it the run starts as printed. A run already signed Balanced keeps its
 * `modes.campaign.balanced` flag and its rules whatever is installed: this gate is only asked when a run starts.
 */
export const hasBalancedPrompt = (campaignId: string, modInstalled: boolean): boolean =>
  modInstalled && campaignId === BALANCED_CAMPAIGN_ID;

/** What the prompt is holding: the mode, and the toggles chosen (kept while Normal is picked, but not carried). */
export interface BalancedChoice {
  readonly balanced: boolean;
  readonly toggles: readonly GmwBalancedToggleId[];
}

/** The default: the cards as printed. */
export const NORMAL_CHOICE: BalancedChoice = { balanced: false, toggles: [] };

/**
 * What the prompt opens on: the cards as printed (Normal), with the toggles the player's GMW Fixes checklist has switched
 * on already ticked (issue #1443, `scope.changes`). Ids the build does not know are ignored; the player can still change
 * every toggle on the screen, and the run locks what it was started with.
 */
export function startingChoice(defaults: readonly string[] = []): BalancedChoice {
  const on = new Set(defaults);
  return { balanced: false, toggles: GMW_BALANCED_TOGGLES.map((toggle) => toggle.id).filter((id) => on.has(id)) };
}

export const withBalanced = (choice: BalancedChoice, balanced: boolean): BalancedChoice => ({ ...choice, balanced });

export const isToggleOn = (choice: BalancedChoice, id: GmwBalancedToggleId): boolean => choice.toggles.includes(id);

/** Flips one toggle; the order of `toggles` follows the screen's list, so equal choices compare equal. */
export function withToggle(choice: BalancedChoice, id: GmwBalancedToggleId): BalancedChoice {
  const on = new Set(choice.toggles);
  if (on.has(id)) on.delete(id);
  else on.add(id);
  return { ...choice, toggles: GMW_BALANCED_TOGGLES.map((toggle) => toggle.id).filter((each) => on.has(each)) };
}

/** What the Roster is started with and what `StartCampaignInput.balanced` is: undefined for Normal. */
export const balancedStartOf = (
  choice: BalancedChoice,
): { readonly toggles: readonly GmwBalancedToggleId[] } | undefined =>
  choice.balanced ? { toggles: choice.toggles } : undefined;

/** The small marker a run wears where Expert is shown, or null for a run that is not Balanced. */
export const balancedTagOf = (modes: PlayModes | undefined): string | null =>
  modes?.campaign?.balanced === true ? t("campaign.balancedTag") : null;

export interface BalancedToggleRow {
  readonly id: GmwBalancedToggleId;
  readonly label: string;
  /** One line on the extra challenge it puts back. */
  readonly detail: string;
  readonly on: boolean;
}

export interface BalancedChangeGroup {
  readonly heading: string;
  readonly lines: readonly string[];
}

export interface BalancedScreen {
  readonly title: string;
  readonly heading: string;
  readonly why: string;
  readonly unofficial: string;
  readonly cost: string;
  readonly normal: { readonly title: string; readonly detail: string; readonly selected: boolean };
  readonly rebalance: { readonly title: string; readonly detail: string; readonly selected: boolean };
  readonly togglesHeading: string;
  readonly togglesNote: string;
  readonly toggles: readonly BalancedToggleRow[];
  readonly credit: typeof BALANCED_CREDIT;
  readonly cta: string;
}

/** What Rebalance always changes, by scenario, in the order played: the prompt and the Mission guide both read it. */
export const BALANCED_CHANGES: Readonly<
  Record<string, { readonly heading: MessageKey; readonly lines: readonly MessageKey[] }>
> = {
  "infiltrate-the-museum": { heading: "balanced.museum", lines: ["balanced.change.museum1"] },
  nebula: { heading: "balanced.nebula", lines: ["balanced.change.nebula1", "balanced.change.nebula2"] },
  "ronan-the-accuser": {
    heading: "balanced.ronan",
    lines: ["balanced.change.ronan1", "balanced.change.ronan2", "balanced.change.ronan3"],
  },
};

/** The same for the prompt, where the Museum also points at the toggles under it. */
const changes = (): readonly BalancedChangeGroup[] =>
  Object.values(BALANCED_CHANGES).map(({ heading, lines }) => ({
    heading: t(heading),
    lines: [...lines, ...(heading === "balanced.museum" ? (["balanced.change.museum2"] as const) : [])].map((key) =>
      t(key),
    ),
  }));

/** The hard scenarios as printed, for the pane beside Play as normal. */
const hardSpots = (): readonly BalancedChangeGroup[] => [
  { heading: t("balanced.museum"), lines: [t("balanced.hard.museum")] },
  { heading: t("balanced.nebula"), lines: [t("balanced.hard.nebula")] },
  { heading: t("balanced.ronan"), lines: [t("balanced.hard.ronan")] },
];

/** What the side pane says for the option picked; it follows the selection. */
export interface BalancedPane {
  readonly heading: string;
  readonly intro: string;
  readonly groupsHeading: string;
  readonly groups: readonly BalancedChangeGroup[];
  readonly footnote: string;
  /** Rebalance only: the optional challenge toggles sit under the changes. */
  readonly showToggles: boolean;
}

export function balancedPaneOf(choice: BalancedChoice): BalancedPane {
  if (choice.balanced) {
    return {
      heading: t("balanced.rebalance"),
      intro: t("balanced.pane.rebalanceIntro"),
      groupsHeading: t("balanced.pane.whatChanges"),
      groups: changes(),
      footnote: t("balanced.pane.rebalanceFoot"),
      showToggles: true,
    };
  }
  return {
    heading: t("balanced.normal"),
    intro: t("balanced.pane.normalIntro"),
    groupsHeading: t("balanced.pane.threeBite"),
    groups: hardSpots(),
    footnote: t("balanced.pane.normalFoot"),
    showToggles: false,
  };
}

/** A toggle's name and its one line, in the current language (the cards package only carries the English). */
const toggleWords = (toggle: (typeof GMW_BALANCED_TOGGLES)[number]): { label: string; detail: string } => ({
  label: t(`balanced.toggle.${toggle.id}.label` as MessageKey),
  detail: t(`balanced.toggle.${toggle.id}.detail` as MessageKey),
});

export function balancedScreenOf(choice: BalancedChoice, expert: boolean): BalancedScreen {
  return {
    title: expert ? t("balanced.titleExpert") : t("balanced.title"),
    heading: t("balanced.heading"),
    why: t("balanced.why"),
    unofficial: t("balanced.unofficial"),
    cost: t("balanced.cost"),
    normal: { title: t("balanced.normal"), detail: t("balanced.normalDetail"), selected: !choice.balanced },
    rebalance: { title: t("balanced.rebalance"), detail: t("balanced.rebalanceDetail"), selected: choice.balanced },
    togglesHeading: t("balanced.togglesHeading"),
    togglesNote: t("balanced.togglesNote"),
    toggles: GMW_BALANCED_TOGGLES.map((toggle) => ({
      id: toggle.id,
      ...toggleWords(toggle),
      on: isToggleOn(choice, toggle.id),
    })),
    credit: BALANCED_CREDIT,
    cta: expert ? t("balanced.ctaExpert") : t("balanced.cta"),
  };
}

/** Focus order for the screen: Back, the two modes, the credit, each toggle (Rebalance only), then Continue. */
export function balancedStopOrder(choice: BalancedChoice): readonly string[] {
  return [
    "back",
    "mode-normal",
    "mode-rebalance",
    "credit",
    ...(choice.balanced ? GMW_BALANCED_TOGGLES.map((toggle) => `toggle-${toggle.id}`) : []),
    "cta",
  ];
}
