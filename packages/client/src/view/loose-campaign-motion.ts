/**
 * The motion of what a campaign box's cards did (`loose-campaign-changes.ts` reads it): plain data with times, after
 * the drawings. `scenes/board/loose/motion-campaign.ts` draws it, inside the plan of `loose-motion.ts`.
 */
import type { AnimationSound } from "./animation-sounds.js";
import { cueFor, type MotionCue } from "./motion-sounds.js";
import type { InstanceId, PlayerId } from "@mc/engine";
import type { CampaignChange } from "./loose-campaign-changes.js";
import type { CampaignWord } from "./loose-campaign-table.js";

export type CampaignAct =
  /** A card comes from the encounter deck, a player's deck, a hand or from under a scheme, is held up and lands. */
  | {
      readonly kind: "arrive";
      readonly card: InstanceId;
      readonly from:
        | "encounterDeck"
        | "scenarioDeck"
        /** It turns up out of the wheel, in the middle of the table. */
        | "wheel"
        | "deck"
        | "hand"
        | { readonly under: InstanceId }
        | { readonly dealtTo: PlayerId };
      readonly start: number;
      readonly land: number;
      readonly end: number;
    }
  /** A card the new one replaces goes from where it lay to the encounter discard. */
  | { readonly kind: "leave"; readonly card: InstanceId; readonly start: number; readonly end: number }
  /** The wheel that picks a show, spinning down; `card` is the wheel's own. */
  | { readonly kind: "wheel"; readonly card: InstanceId; readonly start: number; readonly end: number }
  /** The next villain grows out of its place into the active one's, and `old` settles into a place of its own. */
  | {
      readonly kind: "activate";
      readonly card: InstanceId;
      readonly old: InstanceId;
      readonly start: number;
      readonly end: number;
    }
  /** A captured ally is held up large and flies to what holds it, turning facedown, and `on` takes it with a kick. */
  | {
      readonly kind: "capture";
      readonly card: InstanceId;
      readonly on: InstanceId;
      /** It is turned over on the way, as it will lie. */
      readonly facedown: boolean;
      readonly start: number;
      readonly land: number;
      readonly end: number;
    }
  /** A ship's card lifts off and flies past what it shoots. */
  | {
      readonly kind: "shot";
      readonly card: InstanceId;
      readonly target: InstanceId;
      readonly start: number;
      readonly end: number;
    }
  /** A card glows gold as something comes to it. */
  | { readonly kind: "glow"; readonly card: InstanceId; readonly start: number; readonly end: number }
  /** A counter comes off: the card gives a small kick. `bare` rings nothing round it. */
  | {
      readonly kind: "tick";
      readonly card: InstanceId;
      readonly start: number;
      readonly end: number;
      readonly bare?: true;
    }
  /** A card whose last counter came off is held up large and goes off. */
  | { readonly kind: "goesOff"; readonly card: InstanceId; readonly start: number; readonly end: number }
  | {
      readonly kind: "stamp";
      readonly card: InstanceId;
      readonly word: CampaignWord;
      readonly start: number;
      readonly end: number;
      /** Across the middle of the table: a word that comes with a wash over it. */
      readonly across?: true;
      /** Said between `card` and this one. */
      readonly with?: InstanceId;
      /** A color of this moment's own, over the word's. */
      readonly tint?: number;
    }
  /** A card turns over where it lies, and glows as its new face comes up. */
  | {
      readonly kind: "reface";
      readonly card: InstanceId;
      readonly start: number;
      readonly turn: number;
      readonly end: number;
      /** A place card going over on its middle line, with no glow. */
      readonly flat?: true;
    }
  /** A marker flies in an arc from one scheme to the next. */
  | {
      readonly kind: "glide";
      readonly card: InstanceId;
      readonly bearer: InstanceId;
      readonly from: InstanceId;
      readonly start: number;
      readonly land: number;
      readonly end: number;
    }
  | {
      readonly kind: "wash";
      readonly tint: number;
      readonly start: number;
      readonly flash: number | null;
      readonly end: number;
    };

export interface CampaignPlan {
  readonly acts: readonly CampaignAct[];
  readonly cues: readonly MotionCue[];
  /** Numbers to burst over a card. */
  readonly bursts: readonly {
    readonly target: InstanceId;
    readonly text: string;
    readonly at: number;
    /** The color of its burst: damage's, unless it takes something else away. */
    readonly tone?: "threat";
  }[];
  /** Cards whose floating words these acts already say. */
  readonly said: ReadonlySet<InstanceId>;
  /** Cards flown here, whose ordinary travel chip is not drawn too. */
  readonly flown: ReadonlySet<InstanceId>;
}

export const WORD_MS = 1000;
/** What a spell that goes off stamps, whatever status it puts on. */
export const SPELL_TINT = 0x7a1f8a;
/** How long each kind of change takes, from the drawings. */
const LENGTH: Record<CampaignChange["kind"], number> = {
  place: 2000,
  countdown: 2420,
  freed: 2440,
  lock: 1000,
  cell: 2440,
  flip: 1420,
  activated: 1300,
  captured: 2420,
  stone: 1800,
  shot: 1720,
  fills: 1650,
  marker: 1820,
  called: 1800,
  mission: 1800,
};
const ROOFTOP = { total: 1260, turn: 210, card: 420, stamp: 260 };
const WHEEL_MS = 1300;

/**
 * `startAt`: when what came before lets these begin; `cap`: nothing runs past it; `quiet`: no word is said before it.
 */
export function planCampaignMotion(
  changes: readonly CampaignChange[],
  startAt: number,
  cap: number,
  quiet = 0,
): CampaignPlan {
  const acts: CampaignAct[] = [];
  const cues: MotionCue[] = [];
  const bursts: CampaignPlan["bursts"][number][] = [];
  const said = new Set<InstanceId>();
  const flown = new Set<InstanceId>();
  let start = startAt;
  for (const change of changes) {
    const climbs = change.kind === "flip" && (change.word === "up" || change.word === "down");
    const length = change.kind === "place" && change.wheel ? 2850 : climbs ? ROOFTOP.total : LENGTH[change.kind];
    // What would run past the cap starts sooner, over what came before, rather than be dropped.
    const at = Math.max(0, Math.min(start, cap - length));
    const cue = (name: AnimationSound, after: number): void => void cues.push(cueFor(name, at + after));
    const stamp = (
      card: InstanceId,
      word: CampaignWord,
      after: number,
      more: Partial<Extract<CampaignAct, { kind: "stamp" }>> = {},
    ): void => void acts.push({ kind: "stamp", card, word, start: at + after, end: at + after + WORD_MS, ...more });
    const arrive = (card: InstanceId, from: Extract<CampaignAct, { kind: "arrive" }>["from"], a = 0, land = 1500) => {
      acts.push({ kind: "arrive", card, from, start: at + a, land: at + land, end: at + land + 300 });
      flown.add(card);
    };
    let next = at + length;
    switch (change.kind) {
      case "place": {
        const spin = change.wheel ? 850 : 0;
        if (change.wheel) {
          acts.push({ kind: "wheel", card: change.wheel, start: at, end: at + WHEEL_MS });
          cue("wheel-spin", 0);
        } else cue("card-held-up", 0);
        for (const card of change.gone) {
          acts.push({ kind: "leave", card, start: at, end: at + 720 });
          flown.add(card);
        }
        const from = change.wheel
          ? ("wheel" as const)
          : change.dealtTo
            ? { dealtTo: change.dealtTo }
            : ("encounterDeck" as const);
        arrive(change.card, from, change.wheel ? 1050 : 200, 1700 + spin);
        cue("card-lands", 1700 + spin);
        break;
      }
      case "countdown": {
        for (const card of change.ticked) acts.push({ kind: "tick", card, start: at + 200, end: at + 500 });
        cue("spell-tick", 200);
        for (const card of change.off) {
          acts.push({ kind: "goesOff", card, start: at, end: at + 1500 });
          flown.add(card);
          // Its place is empty as it goes: no number of it is floated there.
          said.add(card);
        }
        if (change.off.length > 0) cue("spell-goes-off", 1490);
        else next = at + 500;
        change.stamps.forEach((each, index) => {
          stamp(each.on, each.word, 1420 + index * 200, { tint: SPELL_TINT });
          said.add(each.on);
        });
        break;
      }
      case "freed":
        arrive(change.card, { under: change.from });
        stamp(change.card, "free", 1440);
        cue("card-lands", 1500);
        cue("triumph", 1600);
        break;
      case "activated": {
        acts.push({ kind: "activate", card: change.card, old: change.old, start: at, end: at + 480 });
        const word = Math.max(300, quiet - at);
        stamp(change.card, "myTurn", word);
        cue("word-stamp", word + 160);
        break;
      }
      case "captured":
        acts.push({
          kind: "capture",
          card: change.card,
          on: change.on,
          facedown: change.facedown,
          start: at,
          land: at + 1500,
          end: at + 1800,
        });
        flown.add(change.card);
        stamp(change.on, "captured", 1420);
        cue("card-lands", 1500);
        cue("ally-captured", 1580);
        break;
      case "shot":
        acts.push({ kind: "shot", card: change.card, target: change.target, start: at, end: at + 1000 });
        acts.push({ kind: "tick", card: change.target, start: at + 720, end: at + 1020, bare: true });
        bursts.push({ target: change.target, text: `-${change.amount}`, at: at + 720, tone: "threat" });
        said.add(change.target);
        cue("ship-swoop", 0);
        cue("ship-blast", 720);
        break;
      case "stone":
        arrive(change.card, "scenarioDeck");
        if (change.gauntlet) acts.push({ kind: "glow", card: change.gauntlet, start: at + 300, end: at + 1100 });
        cue("stone-glow", 0);
        cue("stone-set", 1500);
        break;
      case "lock":
        stamp(change.card, "click", 0);
        cue("lock-off", 160);
        break;
      case "cell":
        cue("lock-off", 160);
        cue("cell-opens", 700);
        arrive(change.card, { under: change.cell }, 0, 1600);
        stamp(change.card, "free", 1440);
        cue("card-lands", 1600);
        break;
      case "flip": {
        if (climbs) {
          acts.push({
            kind: "reface",
            card: change.card,
            start: at,
            turn: at + ROOFTOP.turn,
            end: at + ROOFTOP.card,
            flat: true,
          });
          if (change.word) stamp(change.card, change.word, ROOFTOP.stamp);
          cue("rooftop-climb", 0);
          break;
        }
        acts.push({ kind: "reface", card: change.card, start: at + 200, turn: at + 410, end: at + 1220 });
        if (change.wash !== null) {
          acts.push({ kind: "wash", tint: change.wash, start: at, flash: null, end: at + 1200 });
        }
        if (change.word) {
          stamp(
            change.card,
            change.word,
            change.wash !== null ? 250 : 420,
            change.wash !== null ? { across: true } : {},
          );
        }
        cue(
          change.word === "dong" ? "bell-rings" : change.word === "enthralled" ? "enthralled" : "card-flipped",
          change.word === "dong" ? 580 : 410,
        );
        break;
      }
      case "fills":
        bursts.push({ target: change.card, text: `+${change.amount}`, at: at + 650 });
        said.add(change.card);
        cue("word-stamp", 810);
        break;
      case "marker":
        acts.push({
          kind: "glide",
          card: change.to,
          from: change.from,
          bearer: change.bearer,
          start: at,
          land: at + 900,
          end: at + 1000,
        });
        cue("glider-flight", 0);
        if (change.threat > 0) {
          bursts.push({ target: change.to, text: `+${change.threat}`, at: at + 820 });
          said.add(change.to);
          cue("threat-added", 980);
        }
        break;
      case "called":
        stamp(change.hero, "teamUp", 0, { with: change.card });
        arrive(change.card, "deck");
        cue("word-stamp", 160);
        cue("card-lands", 1500);
        break;
      case "mission":
        arrive(change.card, "hand");
        cue("card-lands", 1500);
        break;
    }
    // The next begins once this one's moment has shown, not once its last word has faded.
    start = Math.max(start, Math.min(next, at + 1500));
  }
  return { acts, cues, bursts, said, flown };
}

/** Reduced motion: a card only fades where it ends up, a word only fades, and nothing travels or washes. */
export function stillCampaign(act: CampaignAct, length: number): CampaignAct[] {
  switch (act.kind) {
    case "arrive":
      return [{ ...act, start: 0, land: 0, end: length }];
    case "leave":
      return [{ ...act, start: 0, end: length }];
    case "stamp":
      return [{ ...act, start: 0, end: length }];
    case "reface":
      return [{ ...act, start: 0, turn: 0, end: length }];
    default:
      return [];
  }
}
