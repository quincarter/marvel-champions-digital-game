/**
 * Dragging a hero or an ally onto an enemy to attack it, or onto a scheme to thwart it (issue #1341): who can be
 * dragged, what each card under the arrow would mean, and the arrow's shape. One more way to make a basic attack or
 * thwart beside the buttons, on a table of loose cards. Pure; which targets are legal, why one is not, and every
 * number and word about the outcome come from the engine through the targeting panel (`view/targeting-panel.ts`).
 */

import type { EngineDeps, GameState, IllegalAction, InstanceId, LegalAction, LegalActions } from "@mc/engine";
import { getInstance } from "@mc/engine";
import type { AbilityId } from "@mc/content";
import { t } from "../i18n/translate.js";
import type { PowerKind } from "./attacker-choice.js";
import type { AimAxis } from "./hold-gesture.js";
import type { Rect } from "./layout.js";
import { cardName } from "./names-shown.js";
import type { Point } from "./side-panel-layout.js";
import { basicRefusals, type TargetingPanel } from "./targeting-panel.js";

/** What the arrow is for: an attack, a thwart, or an ability used on a card of the player's own side. */
export type AimTone = PowerKind | "play";

/** What the label by the arrow says of one target. */
export interface AimWords {
  readonly power: AimTone;
  /** False: it cannot be chosen, and `lines` say why. */
  readonly allowed: boolean;
  readonly title: string;
  readonly lines: readonly string[];
  /** The card's own abilities a drop here could use (`view/ability-aim.ts`); absent for a basic attack or thwart. */
  readonly use?: readonly AbilityId[];
}

export interface DragAim {
  readonly source: InstanceId;
  /** Every card the arrow has something to say about. */
  readonly targets: ReadonlyMap<InstanceId, AimWords>;
}

export type DragStart =
  | { readonly kind: "aim"; readonly aim: DragAim }
  /** `id`: the card that is exhausted, the one pulled or the hero its ability would exhaust with it. */
  | { readonly kind: "exhausted"; readonly id: InstanceId };

type BasicEntry<Entry> = Entry & { readonly action: { readonly instanceId: InstanceId } };

/** Which basic power an action is; null for any other. */
export const basicPowerOf = (entry: { readonly action: LegalAction["action"] }): PowerKind | null =>
  entry.action.kind === "basicAttack" ? "attack" : entry.action.kind === "basicThwart" ? "thwart" : null;

const isFor =
  <Entry extends LegalAction | IllegalAction>(source: InstanceId) =>
  (entry: Entry): entry is BasicEntry<Entry> =>
    basicPowerOf(entry) !== null && "instanceId" in entry.action && entry.action.instanceId === source;

/** Whether the engine lists this card among the characters with a basic attack or thwart this turn, able to or not. */
export function hasBasicPower(actions: LegalActions | null | undefined, id: InstanceId): boolean {
  return actions?.kind === "turn" && (actions.legal.some(isFor(id)) || actions.illegal.some(isFor(id)));
}

/** What `panel` says of `id`, for a basic power; null for a card it does not name. */
export function aimWordsOf(panel: TargetingPanel, power: PowerKind, id: InstanceId): AimWords | null {
  const option = panel.options.find((each) => each.instanceId === id);
  if (option) {
    const title = t(power === "attack" ? "drag.attack" : "drag.thwart", { name: option.name });
    const lines = [...option.lines, ...(option.warning ? [`! ${option.warning}`] : [])];
    return { power, allowed: true, title, lines };
  }
  const refusal = panel.refusals?.find((each) => each.instanceId === id);
  return refusal ? refusedWords(power, refusal.name, refusal.label) : null;
}

const refusedWords = (power: PowerKind, name: string, why: string): AimWords => ({
  power,
  allowed: false,
  title: t(power === "attack" ? "drag.cantAttack" : "drag.cantThwart", { name }),
  lines: [why],
});

/**
 * What dragging `source` starts: an arrow, the news that it is exhausted, or null when it has nothing to do with a
 * drag (an alter-ego, a teammate's card, another player's turn). `powers` are the ones it may use now. A power whose
 * targets are still being worked out (`LegalAction.targetsPending`) is left out until they are in.
 */
export function dragStartOf(
  state: GameState,
  deps: EngineDeps,
  actions: LegalActions | null | undefined,
  source: InstanceId,
  powers: readonly PowerKind[],
  panelOf: (entry: LegalAction) => TargetingPanel,
): DragStart | null {
  if (actions?.kind !== "turn") return null;
  const legal = actions.legal.filter(isFor<LegalAction>(source));
  const illegal = actions.illegal.filter(isFor<IllegalAction>(source));
  if (legal.length === 0 && illegal.some((entry) => entry.reason === "already_exhausted"))
    return { kind: "exhausted", id: source };
  const targets = new Map<InstanceId, AimWords>();
  const add = (id: InstanceId, words: AimWords | null): void => {
    // A card one power can go for is that power's, whatever bars the other from it.
    if (words && (words.allowed ? !targets.get(id)?.allowed : !targets.has(id))) targets.set(id, words);
  };
  for (const entry of legal) {
    const power = basicPowerOf(entry)!;
    if (entry.targetsPending || !powers.includes(power)) continue;
    const panel = panelOf(entry);
    for (const { instanceId } of [...panel.options, ...(panel.refusals ?? [])])
      add(instanceId, aimWordsOf(panel, power, instanceId));
  }
  for (const entry of illegal) {
    const power = basicPowerOf(entry)!;
    if (entry.reason === "wrong_form" || !powers.includes(power)) continue;
    for (const { instanceId, name, label } of basicRefusals(state, deps, entry))
      add(instanceId, refusedWords(power, name, label));
  }
  const waiting = legal.some((entry) => entry.targetsPending && powers.includes(basicPowerOf(entry)!));
  return targets.size > 0 || waiting ? { kind: "aim", aim: { source, targets } } : null;
}

/** "Black Cat is exhausted". */
export const exhaustedWords = (state: GameState, id: InstanceId): string =>
  t("drag.exhausted", { name: cardName(state, id) });

/** Which way pulls the arrow out of a card, leaving a row's and the table's own scrolling alone; null for no way. */
export function dragAxisOf(place: { readonly inRow: boolean; readonly tableScrolls: boolean }): AimAxis | null {
  if (place.inRow) return place.tableScrolls ? null : "upDown";
  return place.tableScrolls ? "across" : "any";
}

/** The target a card under the pointer stands for: itself, else the card it is attached to (an attachment of the villain). */
export function aimedAt(
  state: GameState,
  aim: { readonly targets: ReadonlyMap<InstanceId, unknown> },
  id: InstanceId,
): InstanceId | null {
  let at: InstanceId | null = id;
  for (let hops = 0; at !== null && hops < 4; hops += 1) {
    if (aim.targets.has(at)) return at;
    at = getInstance(state, at)?.attachedTo ?? null;
  }
  return null;
}

const HEAD_LENGTH = 38;
const HEAD_HALF = 20;
const STEPS = 28;

export interface AimCurve {
  /** The shaft, from the card to where the head begins. */
  readonly shaft: readonly Point[];
  /** The head: its tip first, exactly on the point aimed at. */
  readonly head: readonly [Point, Point, Point];
}

/** An arrow from `from` to `to`, bowed upward. `scale` thins it on a small table. */
export function aimCurve(from: Point, to: Point, scale = 1): AimCurve {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const bow = Math.min(130, length * 0.24);
  const middle = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - bow };
  const reach = Math.hypot(to.x - middle.x, to.y - middle.y) || 1;
  const along = { x: (to.x - middle.x) / reach, y: (to.y - middle.y) / reach };
  const long = Math.min(HEAD_LENGTH * scale, length * 0.6);
  const half = (HEAD_HALF * long) / HEAD_LENGTH;
  const neck = { x: to.x - along.x * long, y: to.y - along.y * long };
  const shaft = Array.from({ length: STEPS + 1 }, (_, index) => {
    const at = index / STEPS;
    const a = (1 - at) * (1 - at);
    const b = 2 * at * (1 - at);
    const c = at * at;
    return { x: a * from.x + b * middle.x + c * neck.x, y: a * from.y + b * middle.y + c * neck.y };
  });
  return {
    shaft,
    head: [
      to,
      { x: neck.x - along.y * half, y: neck.y + along.x * half },
      { x: neck.x + along.y * half, y: neck.y - along.x * half },
    ],
  };
}

/**
 * Where a label may stand: anywhere in `view`, but over the top strip (down to `under`) only left of `buttons`, since
 * the menu's buttons there lie over the canvas.
 */
export interface LabelRoom {
  readonly view: Rect;
  readonly under: number;
  readonly buttons: number;
}

/** Where a label of `size` stands: above `target`, where a finger does not cover it, and wholly in its room. */
export function aimLabelPlace(
  target: Rect,
  size: { readonly width: number; readonly height: number },
  { view, under, buttons }: LabelRoom,
  gap = 6,
): Point {
  const inside = (at: number, low: number, high: number): number => Math.max(low, Math.min(at, high));
  const x = inside(target.x + target.width / 2 - size.width / 2, view.x + gap, view.x + view.width - size.width - gap);
  const top = x + size.width + gap <= buttons ? view.y : under;
  return { x, y: inside(target.y - size.height - gap, top + gap, view.y + view.height - size.height - gap) };
}
