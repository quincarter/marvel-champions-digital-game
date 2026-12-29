import { emit, updateInstance, type Ctx } from "./ctx.js";
import type { InstanceId } from "./ids.js";
import { getInstance, mainSchemeStateOf, mainSchemeValue } from "./query.js";

/** Puts threat on a scheme and tells it, with what the scheme then holds and, for a main scheme, its target threat. */
export function putThreat(
  ctx: Ctx,
  id: InstanceId,
  amount: number,
  sourceInstanceId: InstanceId | null,
  entering = false,
): void {
  updateInstance(ctx, id, (i) => ({ ...i, threat: i.threat + amount }));
  const main = mainSchemeStateOf(ctx.state, id);
  emit(ctx, {
    type: "threatPlaced",
    schemeInstanceId: id,
    amount,
    sourceInstanceId,
    ...(entering ? { entering: true as const } : {}),
    total: getInstance(ctx.state, id)!.threat,
    ...(main ? { target: mainSchemeValue(ctx.state, "targetThreat", ctx.deps, main) } : {}),
  });
}
