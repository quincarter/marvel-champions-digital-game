/**
 * For hand-made event streams: the frames the engine logs around an activation and a reveal, which say what belongs to
 * what (`villain-walkthrough.ts`).
 */
import type { InstanceId, PlayerId } from "@mc/engine";

type Events = readonly object[];

const push = (frameId: string, frame: string, description = ""): object => ({
  type: "framePushed",
  frameId,
  frame,
  description,
});

/** `inner` inside a frame of its own. */
export const framed = (frameId: string, inner: Events, frame = "event", description = ""): Events => [
  push(frameId, frame, description),
  ...inner,
  { type: "framePopped", frameId, frame },
];

/** A card's reveal, with everything it does. */
export const revealing = (frameId: string, inner: Events): Events => framed(frameId, inner, "reveal");

interface Activating {
  readonly frameId: string;
  readonly kind: "attack" | "scheme";
  readonly enemy: InstanceId;
  readonly player: PlayerId;
  readonly ends?: "resolved" | "cancelled";
  /** The interrupts to it: before anything of the activation itself. */
  readonly first?: Events;
  /** The responses to it. */
  readonly last?: Events;
}

const triggerOf = ({ kind, enemy, player }: Activating, phase: string): object => ({
  type: "triggerEvent",
  phase,
  event:
    kind === "attack"
      ? { kind: "enemyAttack", enemyInstanceId: enemy, attackedPlayerId: player }
      : { kind: "enemyScheme", enemyInstanceId: enemy, playerId: player },
});

const stepsOf = (of: Activating, inner: Events): Events => [
  ...framed(
    `${of.frameId}-steps`,
    inner,
    of.kind === "attack" ? "enemyAttack" : "enemyScheme",
    `enemy ${of.kind} by ${of.enemy} (giveBoost)`,
  ),
  triggerOf(of, of.ends ?? "resolved"),
  ...(of.last ?? []),
];

/** An enemy's attack or scheme, from its initiation to the end of the responses to it. */
export const activating = (of: Activating, inner: Events): Events =>
  framed(of.frameId, [triggerOf(of, "initiated"), ...(of.first ?? []), ...stepsOf(of, inner)]);

/**
 * The same activation initiated inside an ability (`abilityFrameId`), and its steps, taken once the ability is done.
 * Where what holds the ability goes on after it, the activation is `suspended` until that is done, then `resumed`.
 */
export const parked = (
  of: Activating,
  abilityFrameId: string,
  inner: Events,
): { readonly initiated: Events; readonly suspended: object; readonly resumed: object; readonly steps: Events } => ({
  suspended: { type: "framePopped", frameId: of.frameId, frame: "event" },
  resumed: push(of.frameId, "event"),
  initiated: [
    push(of.frameId, "event"),
    triggerOf(of, "initiated"),
    ...(of.first ?? []),
    {
      type: "activationAwaitsAbility",
      activationFrameId: of.frameId,
      abilityFrameId,
      enemyInstanceId: of.enemy,
      activation: of.kind,
    },
  ],
  steps: [...stepsOf(of, inner), { type: "framePopped", frameId: of.frameId, frame: "event" }],
});
