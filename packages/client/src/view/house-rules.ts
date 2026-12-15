/**
 * The house rules a table starts with, as plain data (the owner, 2026-12-02): the "House rules on by default" setting
 * seeds every new game's setup draft and a new campaign's picker; a campaign then keeps its own pick for the whole run
 * (`CampaignRecord.houseRules`). Pure: the installed rules come in as arguments, so nothing here reads packs or
 * settings.
 */
import { t } from "../i18n/translate.js";

/** An installed house rule, as far as these helpers need to know it. */
export interface HouseRuleRef {
  readonly id: string;
  readonly name: string;
}

/**
 * The rules a new game or campaign starts with on: the `defaults` still installed, in the order the setting holds them,
 * each once. A default whose rule was removed is left out here (the setting keeps it, so reinstalling the rule brings
 * it back).
 */
export function seedHouseRules(
  defaults: readonly string[],
  installed: readonly Pick<HouseRuleRef, "id">[],
): readonly string[] {
  const have = new Set(installed.map((rule) => rule.id));
  return [...new Set(defaults)].filter((id) => have.has(id));
}

/**
 * `chosen` with `id` switched on or off. Only an installed rule can be switched on (a stale tap after a removal changes
 * nothing); one no longer installed can always be switched off. The order follows the order switched on.
 */
export function toggledHouseRules(
  chosen: readonly string[],
  id: string,
  installed: readonly Pick<HouseRuleRef, "id">[],
): readonly string[] {
  if (chosen.includes(id)) return chosen.filter((one) => one !== id);
  return installed.some((rule) => rule.id === id) ? [...chosen, id] : chosen;
}

/**
 * The setting's list after one rule is switched on or off in Settings. Unlike a game's pick, a rule that is not
 * installed right now keeps its place, so removing a mod and installing it again does not lose the choice.
 */
export function toggledDefaultHouseRules(
  defaults: readonly string[],
  id: string,
  installed: readonly Pick<HouseRuleRef, "id">[],
): readonly string[] {
  if (defaults.includes(id)) return defaults.filter((one) => one !== id);
  return installed.some((rule) => rule.id === id) ? [...defaults, id] : defaults;
}

/**
 * The names of a run's house rules, from the pack copies it carries (`CampaignRecord.houseRulePacks`); an id with no
 * copy shows as itself.
 */
export function houseRuleNamesOf(run: {
  readonly houseRules?: readonly string[] | undefined;
  readonly houseRulePacks?: readonly { readonly id: string; readonly name: string }[] | undefined;
}): readonly string[] {
  const names = new Map((run.houseRulePacks ?? []).map((pack) => [pack.id, pack.name] as const));
  return (run.houseRules ?? []).map((id) => names.get(id) ?? id);
}

/** "House rule" / "House rules" with no names, for a bar that never wraps. Null for none. */
export function houseRulesShortTagOf(names: readonly string[]): string | null {
  if (names.length === 0) return null;
  return t(names.length === 1 ? "houseRules.short.one" : "houseRules.short.many");
}

/** "House rule: Lost Traits" / "House rules: A, B" for a run that has any; null for none. */
export function houseRulesTagOf(names: readonly string[]): string | null {
  if (names.length === 0) return null;
  return t(names.length === 1 ? "houseRules.tag.one" : "houseRules.tag.many", { names: names.join(", ") });
}

/**
 * The identity printing a NEW deck of `identity` starts on (issue #1443): the first default-on house rule, in the
 * setting's order, that has a printing for this identity (`rules`: each installed rule's pack id and the printings it
 * derived, `PackRuntime.printings`). Undefined when none does. Only a deck being created asks: a saved, imported or
 * duplicated deck keeps whatever it has.
 */
export function defaultPrintingFor(
  identity: { readonly id: string },
  defaults: readonly string[],
  rules: readonly {
    readonly id: string;
    readonly printings?: readonly { readonly id: string; readonly identityCardId: string }[] | undefined;
  }[],
): string | undefined {
  for (const id of new Set(defaults)) {
    const rule = rules.find((one) => one.id === id);
    // Only the printing the rule's own additions derived (`x.<rule id>.<code>`), not an authored one.
    const printing = rule?.printings?.find(
      (one) => one.identityCardId === identity.id && one.id.startsWith(`x.${id}.`),
    );
    if (printing) return printing.id;
  }
  return undefined;
}
