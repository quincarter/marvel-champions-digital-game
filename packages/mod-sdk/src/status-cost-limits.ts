/**
 * What a pack may not do with a status card given as a cost yet (issue #1235). `giveStatusCost` and `giveStatusesCost`
 * (#1217) settle properly where a frame the cost pays for honours an unpaid card: the cost of an action, interrupt or
 * response ability, any card's additional cost to play (unpaid, the card is not played and is discarded), a
 * form-change cost (unpaid, the form does not change) and a basic power's additional cost (unpaid, the power is not
 * made). Packs may not use them yet on a play cost reduction (several status costs in one payment, a reduction's and
 * the card's own, are each checked for room on their own, so a payment offered as legal could fail and lose the card),
 * nor on a resource ability or an additional attack cost: the cards go through their "would be given" windows, but one
 * an interrupt replaces does not leave unpaid the card paid for, nor stop the damage an "(attack)" ability's
 * instruction deals the enemy (an `attack` event not yet made is stopped).
 * The base game's own cards that give one status card as a cost (Gilgamesh, Neocarbon Scales, Hercules, Osborn Tech)
 * are not held to this: it is a limit on the published pack contract, not on the DSL, so it lives here and not in
 * `@mc/cards`' validator.
 *
 * The same three paths and a play cost reduction refuse `eachPlayer.discardFromHand` / `heroesOnly` (#1218). A cost
 * that combines `eachPlayer.discardFromHand` with `discardRandomFromHand` is refused anywhere: the engine's planner
 * holds the asked share back from the random discard's filtered count and can overlap it with named picks, so it can
 * refuse a cost that is payable.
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

/**
 * Whether one paid cost can hold both an each-player discard and a discard at random: each branch of an either/or or
 * conditional is merged with its parent, while separate branches (only one is paid) are not merged with each other.
 * The engine resolves a conditional first, keeping the rest of the cost (`{...common, ...branch}`), then merges one
 * either branch, so a conditional branch is also combined with each of the parent's either branches. Deliberately
 * over-cautious: the flags are sticky, while the engine's merge is a shallow key override (a branch's own `either`
 * replaces the parent's), so a few payable costs may be refused too.
 */
function holdsBoth(cost: unknown, each: boolean, random: boolean, eithers: readonly unknown[] = []): boolean {
  if (!isObj(cost)) return false;
  each ||= isObj(cost.eachPlayer) && cost.eachPlayer.discardFromHand !== undefined;
  random ||= cost.discardRandomFromHand !== undefined;
  if (each && random) return true;
  const options = [...eithers, ...(Array.isArray(cost.either) ? cost.either : [])];
  if (options.some((branch) => holdsBoth(branch, each, random))) return true;
  const conditional = cost.conditional;
  return (
    isObj(conditional) &&
    (holdsBoth(conditional.then, each, random, options) || holdsBoth(conditional.else, each, random, options))
  );
}

const refusal = (what: string, where: string): string =>
  `${what} is not supported ${where} yet (#1235): it is supported as the cost of an action, interrupt or response ` +
  `ability and a card's additional cost to play` +
  (what === PARTS[0]!.what ? ", a form-change cost and a basic power's additional cost" : "");

/**
 * Where an ability of a pack gives a status card as a cost on a path the engine does not settle yet (#1235).
 */
export function statusCostLimitProblems(definition: unknown): readonly string[] {
  if (!isObj(definition)) return [];
  const problems: string[] = [];
  const trigger = isObj(definition.trigger) ? definition.trigger : {};
  const reduction = definition.playCostReduction !== undefined || trigger.playCostReduction !== undefined;
  // A status card on a resource ability's or a play cost reduction's cost: the engine settles one, but not several in
  // one payment checked for room together (#1235). A resource ability's each-player cost is refused by `@mc/cards`'
  // validator; a reduction's is refused here, since its players are asked against the card played.
  if (trigger.kind === "resource" && costHas(PARTS[0]!, definition.cost))
    problems.push(refusal(PARTS[0]!.what, "on a resource ability's cost"));
  for (const part of PARTS)
    if (reduction && costHas(part, definition.cost))
      problems.push(refusal(part.what, "on a play cost reduction's cost"));
  let combined = false;
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) {
      for (const item of node) walk(item);
      return;
    }
    if (!isObj(node)) return;
    if (!combined && holdsBoth(node, false, false)) {
      combined = true;
      problems.push(
        "each player's discard from hand combined with a discard at random from hand in one cost is not supported " +
          "yet (#1235): the engine can refuse such a cost when it is payable",
      );
    }
    // A status card in a form-change cost or a basic power's cost is settled (#1235); in an additional attack cost
    // it is not yet, nor is an each-player discard on any of the three.
    for (const part of PARTS) {
      const status = part === PARTS[0];
      if (!status && node.kind === "formChangeCost" && costHas(part, node.cost))
        problems.push(refusal(part.what, "in a form-change cost"));
      if (node.kind === "additionalAttackCost" && costHas(part, node.cost))
        problems.push(refusal(part.what, "in an additional attack cost"));
      if (
        !status &&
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
