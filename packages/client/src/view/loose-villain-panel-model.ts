/**
 * What the step panel of a docked villain phase (#659) says and offers, from what the phase waits on: a plain model,
 * with each answer named by what it does. `scenes/villain-phase.ts` gathers the facts and carries the actions out.
 */
import type { StepPanelNeeds } from "./loose-villain-panel-layout.js";
import type { InstanceId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import type { VillainSum } from "./villain-sum.js";

export type StepAction =
  | { readonly kind: "start" | "nevermind" | "answer" | "flip" | "next" | "confirmDefend" | "confirmPick" | "details" }
  | { readonly kind: "pickDefender" | "tapPick" | "togglePick"; readonly optionId: string }
  | { readonly kind: "resolve"; readonly optionIds: readonly string[] };

export interface StepAnswer {
  /** The focus stop a press goes to. */
  readonly key: string;
  readonly label: string;
  readonly sub?: string;
  readonly action: StepAction;
  readonly enabled?: boolean;
  readonly selected?: boolean;
  readonly quiet?: boolean;
  /** False: never the press Enter or A make with nothing focused. */
  readonly primary?: false;
  readonly cancels?: boolean;
}

export interface StepInterrupt {
  readonly options: readonly {
    readonly optionId: string;
    readonly instanceId: InstanceId;
    /** "Play Backflip", "Use Spider-Sense". */
    readonly action: string;
    readonly counter: string | null;
  }[];
  readonly picks: readonly string[];
  /** A single answer's card name, or the window's own words with several. */
  readonly headline: string;
  readonly windowTitle: string;
  readonly costWarning: string | null;
  readonly hp: {
    readonly targetName: string;
    readonly now: number;
    readonly ifResolves: number;
    readonly withInterrupt: number;
  } | null;
  readonly cardName: string;
  readonly rulesText: string;
  readonly confirmLabel: string;
}

export interface StepDefend {
  readonly headline: string;
  readonly card: InstanceId;
  readonly picked: string | null;
  readonly options: readonly {
    readonly optionId: string;
    /** The defender's name, for the button that confirms; null for no defense. */
    readonly name: string | null;
    /** "take 2 to 5", or first that it defeats them. */
    readonly takes: string;
    /** Keywords and the defeat threshold in short, "" when none. */
    readonly short: string;
    /** Everything the pick comes to, the outcome first. */
    readonly lines: readonly string[];
  }[];
  /** What is said before anything is picked. */
  readonly lines: readonly string[];
  /** The attack, its number and the question on one line, where the lines above have no room. */
  readonly brief: string;
}

export interface StepOrder {
  readonly options: readonly { readonly optionId: string; readonly instanceId: InstanceId; readonly name: string }[];
  readonly picked: readonly string[];
  readonly min: number;
  readonly max: number;
  /** What is ordered and which card asks, in the sheet's own words. */
  readonly headline: string;
  /** Whether it is the order they attack or scheme in. */
  readonly line: string;
  /** Which hero decides, when one player could be any of several; else null. */
  readonly decider: string | null;
  /** One of them has already gone, so this pick is for who goes next. */
  readonly later: boolean;
}

/** A card's "choose one", its options in the card's own words. */
export interface StepChooseOne {
  readonly headline: string;
  readonly card: InstanceId | null;
  readonly rulesText: string;
  readonly decider: string | null;
  /** In the card's order; `why`: it cannot be picked now, and the reason. */
  readonly rows: readonly { readonly optionId: string; readonly label: string; readonly why: string | null }[];
  readonly picked: string | null;
}

export interface StepFacts {
  /** The activation, the active villain moving or the last beat, worded. */
  readonly happening: {
    readonly headline: string;
    readonly lines: readonly string[];
    readonly card: InstanceId | null;
    /** What the attack or scheme comes to, once it is worked out. */
    readonly sum?: VillainSum | null;
    /** That attack's own damage is on its way: what an answer to damage is weighed against. */
    readonly landing?: boolean;
  };
  /** The newest beat's text when the words above would not say it (#1342), else null. */
  readonly unsaid: string | null;
  readonly heldBoost: { readonly instanceId: InstanceId; readonly note: string; readonly rulesText: string } | null;
  readonly revealed: {
    readonly instanceId: InstanceId;
    /** Still facedown or turning: neither its name nor its text is said. */
    readonly hidden: boolean;
    readonly name: string;
    /** "Dealt to you · 2 of 3 · SURGE". */
    readonly notes: readonly string[];
    readonly said: string;
    readonly rulesText: string;
  } | null;
  readonly defend: StepDefend | null;
  readonly order: StepOrder | null;
  readonly chooseOne: StepChooseOne | null;
  readonly interrupt: StepInterrupt | null;
  readonly gate:
    | { readonly kind: "start"; readonly lead: string; readonly canNevermind: boolean }
    | {
        readonly kind: "decision";
        readonly title: string;
        readonly text: string;
        readonly cardInstanceId: InstanceId | null;
        readonly waiting: boolean;
      }
    | null;
  readonly flipWaits: boolean;
  readonly cardHeld: boolean;
  readonly following: boolean;
  /** Whose answer the phase waits on when it is not this screen's to give, else null. */
  readonly waitingOn: string | null;
}

export interface StepContent {
  /** "reveal" shows an encounter or boost card as today's panel does, "happening" an activation or a choice. */
  readonly body: "reveal" | "happening";
  readonly headline: string;
  /** Said in the headline's place where none of the lines fits under it. */
  readonly headlineAlone: string;
  readonly lines: readonly string[];
  /** Drawn in boxes where there is room, in place of its own line among `lines`. */
  readonly sum: VillainSum | null;
  /** The first line under the boxes must be read with them: with no room for both, the words are said instead. */
  readonly sumNeedsLine: boolean;
  readonly card: InstanceId | null;
  readonly boxTitle: string;
  readonly waiting: boolean;
  readonly choices: readonly StepAnswer[];
  readonly primary: StepAnswer | null;
  readonly second: StepAnswer | null;
  /** The choices are sentences: a dock gives each a row of its own. */
  readonly sentences: boolean;
}

/** What the layout needs to know of a step's buttons. It must not change as choices are picked. */
export const stepPanelNeedsOf = (content: Pick<StepContent, "choices" | "second" | "sentences">): StepPanelNeeds => ({
  choices: content.choices.length,
  second: content.second !== null,
  rows: content.sentences,
});

const said = (lines: readonly (string | null | undefined)[]): string[] => lines.filter((line) => !!line) as string[];

export function stepPanelContent(facts: StepFacts): StepContent {
  let body: StepContent["body"] = "happening";
  let { headline, card } = facts.happening;
  // The log's own line is often the headline with a full stop ("Shocker attacks you."): said once.
  const bare = (words: string): string => words.replace(/[.!]$/, "").toLocaleLowerCase();
  let lines: readonly string[] = said(facts.happening.lines).filter((line) => bare(line) !== bare(headline));
  const told = lines;
  let sum: VillainSum | null = null;
  let boxTitle = t("villain.steps.ready");
  let waiting = false;
  let choices: readonly StepAnswer[] = [];
  let primary: StepAnswer | null = null;
  let second: StepAnswer | null = null;

  if (facts.heldBoost) {
    body = "reveal";
    card = facts.heldBoost.instanceId;
    headline = t("villain.boostHold.tag");
    lines = said([facts.heldBoost.note, facts.heldBoost.rulesText]);
  } else if (facts.revealed) {
    const { revealed } = facts;
    body = "reveal";
    card = revealed.instanceId;
    headline = revealed.hidden ? t("villain.steps.facedown") : revealed.name;
    lines = said([
      revealed.notes.join(" · "),
      revealed.hidden ? null : revealed.said,
      revealed.hidden ? null : revealed.rulesText,
    ]);
  }

  const { defend, order, chooseOne, interrupt, gate } = facts;
  if (defend) {
    body = "happening";
    const option = defend.options.find((entry) => entry.optionId === defend.picked) ?? null;
    boxTitle = t("villain.steps.pickDefender");
    waiting = true;
    ({ headline, card } = defend);
    lines = option ? option.lines : defend.lines;
    choices = defend.options.map((entry) => ({
      key: `option:${entry.optionId}`,
      label: entry.name ?? t("villain.steps.noOne"),
      sub: said([entry.takes, entry.short]).join(" · "),
      selected: entry.optionId === defend.picked,
      primary: false,
      action: { kind: "pickDefender", optionId: entry.optionId },
    }));
    if (option)
      primary = {
        key: "confirm",
        label: option.name === null ? t("villain.steps.noDefense") : t("villain.steps.defend", { name: option.name }),
        action: { kind: "confirmDefend" },
      };
  } else if (interrupt) {
    body = "happening";
    const [only] = interrupt.options;
    const { hp } = interrupt;
    boxTitle = interrupt.windowTitle;
    waiting = true;
    headline = interrupt.headline;
    card = only?.instanceId ?? card;
    lines = said([
      // First: in the short dock the last lines are the ones cut.
      interrupt.costWarning,
      hp ? t("villain.steps.hpNow", { name: hp.targetName, now: hp.now, after: hp.ifResolves }) : null,
      hp && hp.withInterrupt !== hp.now
        ? t("villain.steps.hpWith", { hp: hp.withInterrupt, name: interrupt.cardName })
        : null,
      interrupt.rulesText,
    ]);
    // The damage an answer is weighed against, unless what it costs must be read first (#1655).
    if (hp && interrupt.costWarning === null && facts.happening.landing) sum = facts.happening.sum ?? null;
    if (interrupt.options.length === 1 && only)
      primary = {
        key: `interrupt:${only.optionId}`,
        label: only.action,
        ...(only.counter ? { sub: only.counter } : {}),
        // Never the one-press default when it would leave a cost unpaid (#1655).
        ...(interrupt.costWarning !== null ? { primary: false as const } : {}),
        action: { kind: "resolve", optionIds: [only.optionId] },
      };
    else {
      choices = interrupt.options.map((entry) => ({
        key: `interrupt:${entry.optionId}`,
        label: entry.action,
        ...(entry.counter ? { sub: entry.counter } : {}),
        selected: interrupt.picks.includes(entry.optionId),
        primary: false,
        action: { kind: "togglePick", optionId: entry.optionId },
      }));
      primary = {
        key: "confirm",
        label: interrupt.confirmLabel,
        enabled: interrupt.picks.length > 0,
        action: { kind: "resolve", optionIds: interrupt.picks },
      };
    }
    second = {
      key: "resolve",
      label: t("villain.steps.letResolve"),
      quiet: true,
      primary: false,
      action: { kind: "resolve", optionIds: [] },
    };
  } else if (gate?.kind === "start") {
    waiting = true;
    headline = t("board.villainBanner");
    lines = said([gate.lead ? t("villain.steps.endOfTurn", { what: gate.lead }) : null, t("villain.steps.gateText")]);
    primary = { key: "start", label: t("villain.steps.start"), action: { kind: "start" } };
    if (gate.canNevermind)
      second = {
        key: "nevermind",
        label: t("villain.steps.nevermind"),
        quiet: true,
        primary: false,
        cancels: true,
        action: { kind: "nevermind" },
      };
  } else if (gate) {
    waiting = !gate.waiting;
    boxTitle = t("villain.steps.choice");
    headline = gate.title;
    if (gate.text) lines = said(gate.text.split("\n"));
    card = gate.cardInstanceId ?? card;
    if (!gate.waiting) primary = { key: "answer", label: t("villain.steps.answer"), action: { kind: "answer" } };
  } else if (order) {
    body = "happening";
    boxTitle = t("villain.steps.choice");
    waiting = true;
    headline = order.headline;
    lines = said([order.decider, order.line]);
    const first = order.options.find((o) => o.optionId === order.picked[0]) ?? order.options[0];
    card = first?.instanceId ?? null;
    choices = order.options.map((option) => {
      const at = order.picked.indexOf(option.optionId);
      return {
        key: `option:${option.optionId}`,
        label: option.name,
        ...(at >= 0 && order.max > 1 ? { sub: t("villain.steps.numbered", { n: at + 1 }) } : {}),
        selected: at >= 0,
        primary: false,
        action: { kind: "tapPick", optionId: option.optionId },
      };
    });
    if (order.picked.length >= order.min)
      primary = {
        key: "confirm",
        label:
          order.max === 1
            ? t(order.later ? "villain.steps.goesNext" : "villain.steps.goesFirst", { name: first!.name })
            : t("villain.steps.confirmOrder"),
        action: { kind: "confirmPick" },
      };
  } else if (chooseOne) {
    body = "happening";
    boxTitle = t("villain.steps.choice");
    waiting = true;
    ({ headline } = chooseOne);
    card = chooseOne.card ?? card;
    lines = said([chooseOne.decider, chooseOne.rulesText]);
    choices = chooseOne.rows.map((row) => ({
      key: `option:${row.optionId}`,
      label: row.label,
      ...(row.why === null ? {} : { sub: t("choice.notAvailable", { why: row.why }), enabled: false }),
      selected: row.optionId === chooseOne.picked,
      primary: false,
      action: { kind: "tapPick", optionId: row.optionId },
    }));
    primary = {
      key: "confirm",
      label: t(chooseOne.picked === null ? "villain.steps.pickOne" : "choice.confirm"),
      enabled: chooseOne.picked !== null,
      action: { kind: "confirmPick" },
    };
  } else if (facts.flipWaits) {
    waiting = true;
    primary = { key: "flip", label: t("villain.steps.flip"), action: { kind: "flip" } };
  } else if (facts.cardHeld) {
    waiting = true;
    primary = { key: "next", label: t("villain.steps.next"), action: { kind: "next" } };
  }
  if (lines === told) sum = facts.happening.sum ?? null;
  // Said in the words themselves: a screen with nothing to press has no box to title.
  if (facts.waitingOn && !gate) lines = [facts.waitingOn, ...lines];
  if (facts.following && !primary)
    lines = [...lines, `${t("villain.follow.footerTitle")}: ${t("villain.follow.footerLine")}`];
  // What just happened, after the outcome of the choice in hand, when nothing above says it.
  if (facts.unsaid && !lines.includes(facts.unsaid) && facts.unsaid !== headline) lines = [...lines, facts.unsaid];
  const sentences = choices.length > 0 && chooseOne !== null && !defend && !interrupt && !gate && !order;
  const sumNeedsLine = sum !== null && (interrupt !== null || sum.note !== undefined);
  const headlineAlone = defend && !defend.picked ? defend.brief : headline;
  return {
    body,
    headline,
    headlineAlone,
    lines,
    sum,
    sumNeedsLine,
    card,
    boxTitle,
    waiting,
    choices,
    primary,
    second,
    sentences,
  };
}
