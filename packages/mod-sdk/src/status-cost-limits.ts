/**
 * What a pack may not do with a status card given as a cost yet (issue #1235). `giveStatusCost` and `giveStatusesCost`
 * (#1217) settle properly only when paid with an ability's or an event's frame on top: the cards given are announced
 * above that frame, so their responses resolve before the effects. Elsewhere the engine either has no frame to put
 * them on or would let the card enter play with the cost unpaid. The base game's own cards that give one status card
 * as a cost (Gilgamesh, Neocarbon Scales, Hercules, Osborn Tech) are not held to this: it is a limit on the published
 * pack contract, not on the DSL, so it lives here and not in `@mc/cards`' validator.
 *
 * The same frameless paths refuse `eachPlayer.discardFromHand` / `heroesOnly` (#1218); an additional cost to play is
 * left alone for that one, since the engine is being changed to ask each seat on a card's play.
 *
 * Supported: the cost of an action, interrupt or response ability, and an event's additional cost to play.
 * Refused: an additional cost to play of any other card (an ally, support or upgrade would enter play whether or not
 * the cost is paid), and the frameless payment paths: a resource ability's cost, a play cost reduction's cost, a
 * form-change cost, an additional attack cost and a basic power's additional cost.
 */

type Obj = Record<string, unknown>;
const isObj = (value: unknown): value is Obj => typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The cost parts this PR added that need a frame (or, for an additional cost to play, a per-seat ask) the frameless
 * paths lack: a status card given (#1217), and each player discarding from hand (`eachPlayer.discardFromHand`,
 * `heroesOnly`; #1218). Each is a label and a test over one cost object.
 */
const PARTS: readonly { readonly what: string; readonly in: (cost: Obj) => boolean }[] = [
  { what: "a status card given as a cost", in: (c) => c.giveStatus !== undefined || c.giveStatuses !== undefined },
  {
    what: "each player's discard from hand as a cost",
    in: (c) =>
      isObj(c.eachPlayer) && (c.eachPlayer.discardFromHand !== undefined || c.eachPlayer.heroesOnly !== undefined),
  },
];

/** Whether a cost, or any branch of an either/or or conditional cost, holds the part. */
function costHas(part: (typeof PARTS)[number], cost: unknown): boolean {
  if (!isObj(cost)) return false;
  if (part.in(cost)) return true;
  if (Array.isArray(cost.either) && cost.either.some((branch) => costHas(part, branch))) return true;
  const conditional = cost.conditional;
  return isObj(conditional) && (costHas(part, conditional.then) || costHas(part, conditional.else));
}

/** Whether a cost, or any branch of an either/or or conditional cost, gives a status card. */
export const costGivesStatus = (cost: unknown): boolean => costHas(PARTS[0]!, cost);

const refusal = (what: string, where: string): string =>
  `${what} is not supported ${where} yet (#1235): it is supported only as the cost of an action, interrupt or ` +
  `response ability and as ${what === PARTS[0]!.what ? "an event's" : "an"} additional cost to play`;

/**
 * Where an ability of a pack gives a status card as a cost on a path the engine does not settle yet (#1235). `cardTypes`
 * are the types of the pack cards naming the ability; an additional cost to play is refused when any is not an event.
 */
export function statusCostLimitProblems(definition: unknown, cardTypes: ReadonlySet<string>): readonly string[] {
  if (!isObj(definition)) return [];
  const problems: string[] = [];
  const trigger = isObj(definition.trigger) ? definition.trigger : {};
  const reduction = definition.playCostReduction !== undefined || trigger.playCostReduction !== undefined;
  for (const part of PARTS) {
    if (!costHas(part, definition.cost)) continue;
    // A resource ability's each-player cost is already refused by `@mc/cards`' validator.
    if (trigger.kind === "resource" && part === PARTS[0])
      problems.push(refusal(part.what, "on a resource ability's cost"));
    // An additional cost to play of a card that is not an event: only a status card given is refused (the engine is
    // being changed to ask each seat on a card's play for each player's discard).
    if (part === PARTS[0] && trigger.additionalCostToPlay !== undefined && [...cardTypes].some((t) => t !== "event"))
      problems.push(refusal(part.what, "as the additional cost to play of a card that is not an event"));
    if (reduction) problems.push(refusal(part.what, "on a play cost reduction's cost"));
  }
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (!isObj(node)) return;
    for (const part of PARTS) {
      if (node.kind === "formChangeCost" && costHas(part, node.cost))
        problems.push(refusal(part.what, "in a form-change cost"));
      if (node.kind === "additionalAttackCost" && costHas(part, node.cost))
        problems.push(refusal(part.what, "in an additional attack cost"));
      if (
        Array.isArray(node.basicPowerCosts) &&
        node.basicPowerCosts.some((one) => isObj(one) && costHas(part, one.cost))
      )
        problems.push(refusal(part.what, "in a basic power's additional cost"));
    }
    for (const child of Object.values(node)) walk(child);
  };
  walk(definition);
  return problems;
}
