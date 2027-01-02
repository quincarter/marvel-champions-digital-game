/**
 * What the step panel of a docked villain phase (#659) says and offers, from what the phase waits on: a plain model,
 * with each answer named by what it does. `scenes/villain-phase.ts` gathers the facts and carries the actions out.
 */
import type { StepPanelNeeds } from "./loose-villain-panel-layout.js";
import type { InstanceId } from "@mc/engine";
import { t } from "../i18n/translate.js";
import { preventedAmountLine, type PreventionPreview } from "./interrupt-prevention.js";
import { effectFirst } from "./loose-villain-words.js";
import type { VillainSum } from "./villain-sum.js";

export type StepAction =
  | { readonly kind: "start" | "nevermind" | "answer" | "flip" | "next" | "confirmDefend" | "confirmPick" | "details" }
  | { readonly kind: "pickDefender" | "tapPick" | "togglePick"; readonly optionId: string }
  | { readonly kind: "resolve"; readonly optionIds: readonly string[] };

/** An answer told with its card: what it is, what it costs, what it comes to. */
export interface StepTile {
  readonly card: InstanceId;
  /** What it is called here, where that is not the card's own name: the ability on offer ("Spider-Sense"). */
  readonly title?: string;
  /** "Prevents 3 damage", on a plate across the top of the answer: the first thing read, never cut. */
  readonly stamp?: string;
  /** "Hero ability", "In play": the first is what it is, the rest where it comes from. */
  readonly tags?: readonly string[];
  /** The number it all comes to ("2–5"), large, and what it counts. */
  readonly figure?: { readonly value: string; readonly unit: string } | null;
  /** Short facts, the most telling first: a tile cut short loses the last. */
  readonly facts?: readonly string[];
  /** The card's own words. */
  readonly text?: string;
  /** Those words from what the card does on, for where they do not all fit. */
  readonly brief?: string;
}

/** Who attacks or schemes, at whom or what, and how hard, for a picture of it. */
export interface StepAttack {
  readonly kind: "attack" | "scheme";
  readonly attacker: { readonly instanceId: InstanceId; readonly name: string };
  readonly target: { readonly instanceId: InstanceId; readonly name: string } | null;
  /** The attack's strength, or what it came to; null while nothing says. */
  readonly figure: string | null;
  /** "+1 boost". */
  readonly boost: string | null;
}

export interface StepAnswer {
  /** The focus stop a press goes to. */
  readonly key: string;
  readonly label: string;
  readonly sub?: string;
  /** What the press comes to ("Take 3 damage"), under a label that keeps its size. */
  readonly note?: readonly string[];
  /** Shown as its card with what it does, rather than as a plain button. */
  readonly tile?: StepTile;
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
    readonly tags: readonly string[];
    readonly rulesText: string;
    /** The ability's printed name, or the card's in hand. */
    readonly title?: string;
    /** The damage and health with and without it, as the engine previews them; null or absent: no prevention. */
    readonly saves?: Pick<PreventionPreview, "hp" | "taken"> | null;
    /** What it prevents of the damage the target would take, as the engine measures it; null: nothing to say. */
    readonly prevents?: Pick<PreventionPreview, "incoming" | "prevented"> | null;
  }[];
  readonly picks: readonly string[];
  /** What the window is about, in its own words. */
  readonly headline: string;
  /** Whose window it is. */
  readonly windowTitle: string;
  /** Whose window it is, where one player could be any of several; else null. */
  readonly seat: string | null;
  readonly costWarning: string | null;
  readonly hp: {
    readonly targetName: string;
    readonly now: number;
    readonly ifResolves: number;
    readonly withInterrupt: number;
  } | null;
  /** The first card on offer, which `hp.withInterrupt` counts. */
  readonly cardName: string;
}

export interface StepDefend {
  readonly headline: string;
  readonly card: InstanceId;
  readonly picked: string | null;
  readonly options: readonly {
    readonly optionId: string;
    readonly label: string;
    /** The defender's picture, or for no defense the character left to take the hit. */
    readonly card: InstanceId;
    /** The damage as a number or a range; null when nothing says. */
    readonly amount: string | null;
    /** What it costs, the health it leaves, the defeat and the keywords. */
    readonly facts: readonly string[];
    /** Everything else the pick comes to. */
    readonly lines: readonly string[];
  }[];
  /** What bears on every answer: a forced interrupt, the card whose effect attacks. */
  readonly lines: readonly string[];
  /** Worth reading and not needed to answer: behind "All details" where room is short. */
  readonly more: readonly string[];
}

export interface StepOrder {
  readonly options: readonly {
    readonly optionId: string;
    readonly instanceId: InstanceId;
    readonly name: string;
    readonly rulesText: string;
  }[];
  readonly picked: readonly string[];
  readonly min: number;
  readonly max: number;
  /** What is ordered and which card asks, in the sheet's own words. */
  readonly headline: string;
  /** Whether it is the order they attack or scheme in. */
  readonly line: string;
  /** Which hero decides, when one player could be any of several; else null. */
  readonly decider: string | null;
}

/** A card's "choose one", its options in the card's own words. */
export interface StepChooseOne {
  readonly headline: string;
  readonly card: InstanceId | null;
  readonly rulesText: string;
  readonly decider: string | null;
  /** Those that can be picked, then those that cannot (`why`: the reason), each in the card's order. */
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
  /** The attack or scheme on show, to picture; null when the step is about something else. */
  readonly attack: StepAttack | null;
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
        /** Who decides, by which rule, and what is asked. Without it the first line of `text` is the question. */
        readonly ask?: { readonly decider: string | null; readonly question: string };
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
  readonly lines: readonly string[];
  /** Said after `lines` where there is room; else behind "All details". */
  readonly more: readonly string[];
  /** Drawn in boxes where there is room, in place of its own line among `lines`. */
  readonly sum: VillainSum | null;
  /** The first line under the boxes must be read with them: with no room for both, the words are said instead. */
  readonly sumNeedsLine: boolean;
  /** Characters of the warning that must be read before anything is pressed (#1655). */
  readonly warning: number;
  readonly card: InstanceId | null;
  /** Pictured in place of `card`. */
  readonly attack: StepAttack | null;
  /** The one card the named button would use, shown as a choice is. */
  readonly offer: StepTile | null;
  /** Whose question it is, for a dock, which has no box to title; null where that is plain. */
  readonly seat: string | null;
  readonly boxTitle: string;
  readonly waiting: boolean;
  readonly choices: readonly StepAnswer[];
  readonly primary: StepAnswer | null;
  readonly second: StepAnswer | null;
  /** The choices are sentences: a dock gives each a row of its own. */
  readonly sentences: boolean;
}

/** What the layout needs to know of a step's buttons. It must not change as choices are picked. */
export const stepPanelNeedsOf = (
  content: Pick<
    StepContent,
    "choices" | "second" | "offer" | "attack" | "card" | "sum" | "sentences" | "warning" | "seat"
  >,
): StepPanelNeeds => ({
  choices: content.choices.length,
  second: content.second !== null,
  offer: content.offer !== null,
  attack: content.attack !== null,
  card: content.attack === null && content.card !== null && content.warning === 0,
  named: content.seat !== null,
  sum: content.sum !== null,
  rows: content.sentences,
  worded: content.offer !== null || content.choices.some((choice) => choice.tile?.text !== undefined),
  warning: content.warning,
  stamped: content.offer?.stamp !== undefined || content.choices.some((choice) => choice.tile?.stamp !== undefined),
});

const said = (lines: readonly (string | null | undefined)[]): string[] => lines.filter((line) => !!line) as string[];

/** The plain Confirm, dimmed until something is picked: the pick itself says what it is. */
const confirm = (enabled: boolean, action: StepAction): StepAnswer => ({
  key: "confirm",
  label: t("villain.steps.confirm"),
  enabled,
  action,
});

/** Confirm says what is missing, then the picked answer's own words where a button holds them. */
const picking = (picked: string | null, action: StepAction): StepAnswer => ({
  ...confirm(picked !== null, action),
  label: picked === null ? t("villain.steps.pickOne") : picked.length <= 26 ? picked : t("villain.steps.confirm"),
});

export function stepPanelContent(facts: StepFacts): StepContent {
  let body: StepContent["body"] = "happening";
  let { headline, card } = facts.happening;
  // The log's own line is often the headline with a full stop ("Shocker attacks you."): said once.
  const bare = (words: string): string => words.replace(/[.!]$/, "").toLocaleLowerCase();
  let lines: readonly string[] = said(facts.happening.lines).filter((line) => bare(line) !== bare(headline));
  let more: readonly string[] = [];
  const told = lines;
  let sum: VillainSum | null = null;
  let attack = facts.attack;
  let offer: StepTile | null = null;
  let boxTitle = t("villain.steps.ready");
  let waiting = false;
  let choices: readonly StepAnswer[] = [];
  let primary: StepAnswer | null = null;
  let second: StepAnswer | null = null;

  if (facts.heldBoost) {
    body = "reveal";
    attack = null;
    card = facts.heldBoost.instanceId;
    headline = t("villain.boostHold.tag");
    lines = said([facts.heldBoost.note, facts.heldBoost.rulesText]);
  } else if (facts.revealed) {
    const { revealed } = facts;
    body = "reveal";
    attack = null;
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
    ({ headline, card, more } = defend);
    attack = facts.attack;
    lines = [...defend.lines, ...(option?.lines ?? [])];
    choices = defend.options.map((entry) => ({
      key: `option:${entry.optionId}`,
      label: entry.label,
      tile: {
        card: entry.card,
        facts: entry.facts,
        figure: entry.amount === null ? null : { value: entry.amount, unit: t("villain.steps.damageUnit") },
      },
      selected: entry.optionId === defend.picked,
      primary: false,
      action: { kind: "pickDefender", optionId: entry.optionId },
    }));
    primary = picking(option?.label ?? null, { kind: "confirmDefend" });
  } else if (interrupt) {
    // What the window is about stays in view: the attack, or the card being revealed. The answers show their own cards.
    body = "happening";
    const [only] = interrupt.options;
    const { hp } = interrupt;
    boxTitle = interrupt.windowTitle;
    waiting = true;
    // The attack stays the headline, with its sum; what the window says of itself then follows as a line.
    headline = attack !== null && facts.happening.headline !== "" ? facts.happening.headline : interrupt.headline;
    const offered = interrupt.options.length === 1 ? (only?.saves ?? null) : null;
    const hpLine = hp
      ? said([
          t("villain.steps.hpNow", { name: hp.targetName, now: hp.now, after: hp.ifResolves }),
          offered?.hp && offered.hp.withInterrupt !== hp.now
            ? t("villain.steps.hpWith", { hp: offered.hp.withInterrupt, name: interrupt.cardName })
            : null,
        ]).join(" · ")
      : null;
    // The damage an answer is weighed against, unless what it costs must be read first (#1655).
    if (interrupt.costWarning === null && hp && facts.happening.landing) sum = facts.happening.sum ?? null;
    // A warning first, then the health at stake, then what the attack has so far (its boost card, facedown or turned).
    // The window's own "about to take 2 damage" is what the sum already comes to.
    lines = said([
      interrupt.costWarning,
      hpLine,
      ...(attack !== null ? facts.happening.lines : []),
      sum !== null || bare(interrupt.headline) === bare(headline) ? null : interrupt.headline,
    ]);
    // A cost left unpaid is a sentence to read before anything is pressed: it takes the picture's room.
    if (interrupt.costWarning !== null) attack = null;
    const tileOf = (entry: StepInterrupt["options"][number]): StepTile => {
      const saves = entry.saves ?? null;
      const withIt =
        entry === only && offered
          ? null
          : saves?.hp && saves.hp.withInterrupt !== saves.hp.now
            ? t("villain.steps.hpWith", { hp: saves.hp.withInterrupt, name: entry.title ?? interrupt.cardName })
            : null;
      return {
        card: entry.instanceId,
        ...(entry.title ? { title: entry.title } : {}),
        ...(entry.prevents && entry.prevents.prevented > 0
          ? { stamp: t("villain.steps.prevents", { what: preventedAmountLine(entry.prevents) }) }
          : {}),
        tags: entry.tags,
        facts: said([withIt]),
        text: entry.rulesText,
        brief: effectFirst(entry.rulesText),
      };
    };
    // What each press comes to, where a prevention is on offer: the damage left with it, and without it.
    // The engine's own two results; with neither known, no number.
    const taken = interrupt.options.find((entry) => entry.saves)?.saves?.taken ?? null;
    const taking = (left: boolean): readonly string[] | null => {
      if (!taken) return null;
      const n = left ? taken.withInterrupt : taken.ifResolves;
      const long = taken.ownHero
        ? t("villain.steps.take", { n })
        : t("villain.steps.takeOther", { name: taken.targetName, n });
      return [long, t("villain.steps.takeShort", { n })];
    };
    if (interrupt.options.length === 1 && only) {
      offer = tileOf(only);
      const note = taking(true);
      primary = {
        key: `interrupt:${only.optionId}`,
        label: only.action,
        ...(note !== null ? { note } : {}),
        // Never the one-press default when it would leave a cost unpaid (#1655).
        ...(interrupt.costWarning !== null ? { primary: false as const } : {}),
        action: { kind: "resolve", optionIds: [only.optionId] },
      };
    } else {
      choices = interrupt.options.map((entry) => ({
        key: `interrupt:${entry.optionId}`,
        label: entry.action,
        tile: tileOf(entry),
        selected: interrupt.picks.includes(entry.optionId),
        primary: false,
        action: { kind: "togglePick", optionId: entry.optionId },
      }));
      primary = {
        ...confirm(interrupt.picks.length > 0, { kind: "resolve", optionIds: interrupt.picks }),
        ...(interrupt.picks.length > 1 ? { label: t("villain.steps.useCount", { n: interrupt.picks.length }) } : {}),
      };
    }
    const declined = taking(false);
    second = {
      key: "resolve",
      label: t("villain.steps.letResolve"),
      ...(declined !== null ? { note: declined } : {}),
      quiet: true,
      primary: false,
      action: { kind: "resolve", optionIds: [] },
    };
  } else if (gate?.kind === "start") {
    waiting = true;
    attack = null;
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
    // The question first; ANSWER shows the answers with their cards.
    attack = null;
    const question = gate.ask?.question ?? said(gate.text.split("\n"))[0];
    headline = question ?? gate.title;
    lines = question === undefined ? lines : [...new Set(said([gate.ask?.decider, gate.title]))];
    card = gate.cardInstanceId ?? card;
    // Which enemy goes next is not about the attack before it, which the title and the picture would still tell.
    if (order) {
      lines = said([order.decider]);
      card = null;
    }
    if (!gate.waiting) primary = { key: "answer", label: t("villain.steps.answer"), action: { kind: "answer" } };
  } else if (order) {
    body = "happening";
    boxTitle = t("villain.steps.choice");
    waiting = true;
    headline = order.headline;
    lines = said([order.decider, order.line]);
    // The enemies stand in the answers, each with its card.
    attack = null;
    card = null;
    choices = order.options.map((option) => {
      const at = order.picked.indexOf(option.optionId);
      return {
        key: `option:${option.optionId}`,
        label: option.name,
        tile: {
          card: option.instanceId,
          facts: at >= 0 && order.max > 1 ? [t("villain.steps.numbered", { n: at + 1 })] : [],
          text: option.rulesText,
        },
        selected: at >= 0,
        primary: false,
        action: { kind: "tapPick", optionId: option.optionId },
      };
    });
    const ready = order.picked.length >= order.min;
    const chosen = order.options.find((option) => option.optionId === order.picked[0]);
    primary =
      order.max > 1
        ? { ...confirm(ready, { kind: "confirmPick" }), label: t("villain.steps.confirmOrder") }
        : picking(chosen && ready ? t("choice.words.choose", { name: chosen.name }) : null, { kind: "confirmPick" });
  } else if (chooseOne) {
    body = "happening";
    attack = null;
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
    const row = chooseOne.rows.find((entry) => entry.optionId === chooseOne.picked);
    primary = picking(row?.label ?? null, { kind: "confirmPick" });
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
  return {
    body,
    headline,
    lines,
    more,
    sum,
    sumNeedsLine: sum !== null && (interrupt !== null || sum.note !== undefined),
    warning: interrupt?.costWarning?.length ?? 0,
    card,
    attack,
    offer,
    boxTitle,
    seat: interrupt?.seat ?? null,
    waiting,
    choices,
    primary,
    second,
    sentences: choices.length > 0 && chooseOne !== null && !defend && !interrupt && !gate && !order,
  };
}
