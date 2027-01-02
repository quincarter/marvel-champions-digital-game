/**
 * "Manual adjust" (issue #791): what the Pause menu's screen offers, read off the live game. A player fixes the table by
 * hand after a bug or a misclick, so the screen lists the things on it (your hero, the villain, schemes, allies, cards
 * in hand) and, for each, the corrections that make sense for that kind of card.
 *
 * It decides nothing about legality. Every pick is a `Command adjust` the engine judges (`engine/src/adjust.ts` has the
 * policy and the refusals); the only state read here is what a card visibly has (damage on it, a status card, counters),
 * so the screen does not offer to remove what is not there. A refusal comes back as the engine's own text.
 */
import { shownCounterName } from "./grid-space-name.js";
import { gameDeps } from "../content/game-deps.js";
import {
  cardOf,
  categoriesOf,
  cardsInPlay,
  getInstance,
  getPlayer,
  heldStatusCapacity,
  heroFacesOf,
  playerOrder,
  STATUS_NAMES,
  STATUS_RULES,
  statusesHeld,
  type EngineDeps,
  type Adjustment,
  type AdjustableStatus,
  type Command,
  type GameState,
  type InstanceId,
  type PlayerId,
} from "@mc/engine";
import { cardName } from "./names-shown.js";
import { localHeroName } from "./deck-names.js";
import { identityNameOf, playerName } from "./names.js";
import { faceVisible } from "./visibility.js";
import { languageNow, t, tPlural } from "../i18n/translate.js";

/** One button on a target's page: what it says and the command it sends. */
export interface AdjustChoice {
  readonly id: string;
  readonly label: string;
  readonly command: Command;
}

/** One thing on the table that can be corrected, with the corrections for it. */
export interface AdjustTarget {
  readonly id: string;
  readonly name: string;
  /** What is on it now, worded for a row: "3 damage · Stunned · Exhausted". Empty when nothing is. */
  readonly detail: string;
  /** The card's id for the hover popover, or null for a card whose face this table cannot see. */
  readonly cardId: string | null;
  readonly instanceId: InstanceId;
  readonly choices: readonly AdjustChoice[];
}

export interface AdjustGroup {
  readonly id: string;
  readonly title: string;
  readonly targets: readonly AdjustTarget[];
}

export interface AdjustModel {
  /** Why nothing can be adjusted right now, or null. */
  readonly unavailable: string | null;
  readonly groups: readonly AdjustGroup[];
}

const STATUSES: readonly AdjustableStatus[] = STATUS_NAMES;

/**
 * What each card's abilities, and each game's scenario rules, can give, per registry: by card, so a card that joins the
 * game later is read too.
 */
const givenBySource = new WeakMap<object, WeakMap<object, readonly AdjustableStatus[]>>();

/** The preview statuses these rules, effects and costs give: by an effect, a cost or a division of status cards. */
function previewGivesOf(parts: readonly unknown[]): readonly AdjustableStatus[] {
  const found = new Set<AdjustableStatus>();
  const preview = (status: unknown): void => {
    const name = STATUS_NAMES.find((each) => each === status);
    if (name && STATUS_RULES[name].preview) found.add(name);
  };
  const readGives = (value: unknown): void => {
    if (typeof value !== "object" || value === null) return;
    const node = value as Record<string, unknown>;
    if (node.kind === "giveStatus" || node.kind === "keepsGivingStatus") preview(node.status);
    // "Deal 2 status cards, divided as you choose" names the status as what is divided.
    if (node.kind === "divide") preview(node.what);
    const costs = [node.giveStatus, node.giveStatuses].flat();
    for (const cost of costs) preview((cost as { status?: unknown } | undefined)?.status);
    Object.values(node).forEach(readGives);
  };
  parts.forEach(readGives);
  return [...found];
}

/** The abilities a card names, on any of its faces or stages. */
function abilitiesOf(card: unknown, deps: EngineDeps): readonly unknown[] {
  if (typeof card !== "object" || card === null) return [];
  return Object.entries(card).flatMap(([key, child]) =>
    key === "abilities" && Array.isArray(child)
      ? child.map((ref) => deps.abilities[(ref as { id: string }).id])
      : abilitiesOf(child, deps),
  );
}

/**
 * The preview statuses (#1827) a card of this game, or its scenario, can give: only a pack's can, so a game without one
 * is not offered them. The official cards that name them only count or discard them, so this looks for a give.
 */
export function previewStatusesOf(game: GameState, deps: EngineDeps): ReadonlySet<AdjustableStatus> {
  let bySource = givenBySource.get(deps.abilities);
  if (!bySource) givenBySource.set(deps.abilities, (bySource = new WeakMap()));
  const found = new Set<AdjustableStatus>();
  const read = (source: object, parts: () => readonly unknown[]): void => {
    let gives = bySource.get(source);
    if (!gives) bySource.set(source, (gives = previewGivesOf(parts())));
    for (const status of gives) found.add(status);
  };
  const { rules, setupInstructions, setupOptions } = game.scenarioRules;
  read(game.scenarioRules, () => [rules, setupInstructions, setupOptions]);
  for (const cardId of new Set(Object.values(game.instances).map((instance) => instance.cardId))) {
    const card = game.cardPool[cardId];
    if (card) read(card, () => abilitiesOf(card, deps));
  }
  return found;
}

/** Why a manual adjustment cannot be made now, or null: a game that is over, a choice still open, a seat that is out. */
export function adjustUnavailableReason(game: GameState, seat: PlayerId | null): string | null {
  if (game.outcome) return t("adjust.gameOver");
  if (game.pendingChoice) return t("adjust.finishChoice");
  const player = seat ? getPlayer(game, seat) : undefined;
  if (!player || player.eliminated) return t("adjust.noSeat");
  return null;
}

const signed = (amount: number): string => (amount > 0 ? `+${amount}` : `${amount}`);

/**
 * The correction in words for the game log and the screen's own confirmation ("+1 damage on Rhino"). `name` words a
 * card, as the log's own card names do.
 */
export function adjustmentText(
  adjustment: Adjustment,
  name: (id: InstanceId) => string,
  seatName: (id: PlayerId) => string,
): string {
  switch (adjustment.kind) {
    case "draw":
      return tPlural("adjust.log.draw", adjustment.count, { name: seatName(adjustment.playerId) });
    case "discardFromHand":
      return t("adjust.log.discardFromHand", { card: name(adjustment.instanceId) });
    case "discardFromPlay":
      return t("adjust.log.discardFromPlay", { card: name(adjustment.instanceId) });
    case "damage":
      return t("adjust.log.damage", { amount: signed(adjustment.amount), card: name(adjustment.instanceId) });
    case "threat":
      return t("adjust.log.threat", { amount: signed(adjustment.amount), card: name(adjustment.instanceId) });
    case "counters":
      return t("adjust.log.counter", {
        amount: signed(adjustment.amount),
        type: shownCounterName(adjustment.counterType),
        card: name(adjustment.instanceId),
      });
    case "status":
      return t(`adjust.log.${adjustment.present ? "give" : "remove"}.${adjustment.status}`, {
        card: name(adjustment.instanceId),
      });
    case "exhaust":
      return t("adjust.log.exhaust", { card: name(adjustment.instanceId) });
    case "ready":
      return t("adjust.log.ready", { card: name(adjustment.instanceId) });
    case "changeForm":
      return t("adjust.log.changeForm", { name: seatName(adjustment.playerId) });
  }
}

/** The button label for an adjustment on the screen: short, the target is already named above it. */
function shortLabel(adjustment: Adjustment): string {
  switch (adjustment.kind) {
    case "damage":
      return t("adjust.damage", { amount: signed(adjustment.amount) });
    case "threat":
      return t("adjust.threat", { amount: signed(adjustment.amount) });
    case "counters":
      return t("adjust.counter", {
        amount: signed(adjustment.amount),
        type: shownCounterName(adjustment.counterType),
      });
    case "status":
      return t(`adjust.${adjustment.present ? "give" : "remove"}.${adjustment.status}`);
    case "exhaust":
      return t("adjust.exhaust");
    case "ready":
      return t("adjust.ready");
    case "discardFromHand":
      return t("adjust.discardFromHand");
    case "discardFromPlay":
      return t("adjust.discardFromPlay");
    case "draw":
      return t("adjust.draw", { count: adjustment.count });
    case "changeForm":
      return t("adjust.changeForm");
  }
}

const choice = (seat: PlayerId, adjustment: Adjustment, label = shortLabel(adjustment)): AdjustChoice => ({
  id: JSON.stringify(adjustment),
  label,
  command: { type: "adjust", playerId: seat, adjustment },
});

/** The counter kinds a card holds or defines, the ones a player might correct. */
function counterKinds(game: GameState, id: InstanceId): readonly string[] {
  const held = getInstance(game, id)?.counters ?? {};
  return [...new Set([...(cardOf(game, id)?.definedCounterTypes ?? []), ...Object.keys(held)])];
}

/** What is on a card now, for its row. */
function detailOf(game: GameState, id: InstanceId): string {
  const instance = getInstance(game, id);
  if (!instance) return "";
  const categories = categoriesOf(game, id);
  const parts: string[] = [];
  if (categories.includes("character") && instance.damage > 0)
    parts.push(t("adjust.damage", { amount: instance.damage }));
  if (categories.includes("scheme")) parts.push(t("adjust.threat", { amount: instance.threat }));
  for (const status of STATUSES) if (statusesHeld(instance.statuses, status) > 0) parts.push(t(`log.status.${status}`));
  for (const kind of Object.keys(instance.counters).sort())
    if (instance.counters[kind]! > 0)
      parts.push(t("adjust.counter", { amount: instance.counters[kind]!, type: shownCounterName(kind) }));
  if (instance.exhausted) parts.push(t("adjust.exhausted"));
  return parts.join(" · ");
}

/** The corrections for one card in play. */
function playChoices(
  game: GameState,
  seat: PlayerId,
  id: InstanceId,
  previews: ReadonlySet<AdjustableStatus>,
): readonly AdjustChoice[] {
  const instance = getInstance(game, id)!;
  const categories = categoriesOf(game, id);
  const out: AdjustChoice[] = [];
  if (categories.includes("character")) {
    out.push(choice(seat, { kind: "damage", instanceId: id, amount: 1 }));
    if (instance.damage > 0) out.push(choice(seat, { kind: "damage", instanceId: id, amount: -1 }));
  }
  if (categories.includes("scheme")) {
    out.push(choice(seat, { kind: "threat", instanceId: id, amount: 1 }));
    if (instance.threat > 0) out.push(choice(seat, { kind: "threat", instanceId: id, amount: -1 }));
  }
  if (categories.includes("character")) {
    // Give while the character has room for another (Steady holds two stunned and two confused), remove while it
    // holds one: both can show at once.
    for (const status of STATUSES) {
      const held = statusesHeld(instance.statuses, status);
      const offered = !STATUS_RULES[status].preview || previews.has(status);
      if (offered && held < heldStatusCapacity(game, id, status)) {
        out.push(choice(seat, { kind: "status", instanceId: id, status, present: true }));
      }
      if (held > 0) out.push(choice(seat, { kind: "status", instanceId: id, status, present: false }));
    }
  }
  for (const counterType of counterKinds(game, id)) {
    out.push(choice(seat, { kind: "counters", instanceId: id, counterType, amount: 1 }));
    if ((instance.counters[counterType] ?? 0) > 0)
      out.push(choice(seat, { kind: "counters", instanceId: id, counterType, amount: -1 }));
  }
  const exhaustable =
    categories.includes("identity") ||
    categories.includes("ally") ||
    categories.includes("support") ||
    categories.includes("upgrade");
  if (exhaustable) out.push(choice(seat, { kind: instance.exhausted ? "ready" : "exhaust", instanceId: id }));
  return out;
}

/** A seat's own corrections: it draws a card, its identity changes form. */
function seatChoices(game: GameState, seat: PlayerId, playerId: PlayerId): readonly AdjustChoice[] {
  const player = getPlayer(game, playerId)!;
  const card = cardOf(game, player.identity.instanceId);
  const out: AdjustChoice[] = [choice(seat, { kind: "draw", playerId, count: 1 })];
  if (card?.type !== "hero_identity") return out;
  if (player.identity.form === "hero") {
    out.push(choice(seat, { kind: "changeForm", playerId, to: "alterEgo" }, t("adjust.toAlterEgo")));
    return out;
  }
  const faces = heroFacesOf(card);
  // A three-sided identity names the hero form to change to; any other has just the one.
  if (faces.length > 1)
    faces.forEach((face, heroForm) =>
      out.push(
        choice(seat, { kind: "changeForm", playerId, to: { heroForm } }, t("adjust.toFace", { name: face.faceName })),
      ),
    );
  else out.push(choice(seat, { kind: "changeForm", playerId }, t("adjust.toHero")));
  return out;
}

/**
 * Everything on the table that can be corrected, grouped, with `seat`'s own hero first. `seat` issues every command: the
 * one who acts now.
 */
export function manualAdjustModel(game: GameState, seat: PlayerId | null, deps: EngineDeps = gameDeps()): AdjustModel {
  const unavailable = adjustUnavailableReason(game, seat);
  if (unavailable || !seat) return { unavailable: unavailable ?? t("adjust.noSeat"), groups: [] };

  const cardTarget = (id: InstanceId, choices: readonly AdjustChoice[], name = cardName(game, id)): AdjustTarget => ({
    id,
    name,
    detail: detailOf(game, id),
    cardId: faceVisible(game, id) ? (getInstance(game, id)?.cardId ?? null) : null,
    instanceId: id,
    choices,
  });
  const previews = previewStatusesOf(game, deps);
  const discardFromPlay = (id: InstanceId): AdjustChoice => choice(seat, { kind: "discardFromPlay", instanceId: id });

  // A seat's hero, for a heading: the printed hero name in the app language.
  const heroName = (playerId: PlayerId): string => {
    const identity = getInstance(game, getPlayer(game, playerId)!.identity.instanceId)!;
    return localHeroName(identity.cardId as string, playerName(game, playerId), languageNow());
  };

  const groups: AdjustGroup[] = [];
  const add = (id: string, title: string, targets: readonly AdjustTarget[]): void => {
    if (targets.length > 0) groups.push({ id, title, targets });
  };

  const players = [...playerOrder(game)].sort(
    (a, b) => Number(b.playerId === seat) - Number(a.playerId === seat) || a.seatIndex - b.seatIndex,
  );
  const identities = new Set(players.map((player) => player.identity.instanceId));
  const seats = players.filter((player) => !player.eliminated);

  add(
    "heroes",
    t("adjust.group.heroes"),
    seats.map((player) => {
      const id = player.identity.instanceId;
      const name = identityNameOf(game, id) === null ? heroName(player.playerId) : cardName(game, id);
      return cardTarget(
        id,
        [...playChoices(game, seat, id, previews), ...seatChoices(game, seat, player.playerId)],
        player.playerId === seat ? t("adjust.you", { name }) : name,
      );
    }),
  );

  const buckets = new Map<string, AdjustTarget[]>();
  const put = (bucket: string, target: AdjustTarget): void => {
    const list = buckets.get(bucket) ?? [];
    list.push(target);
    buckets.set(bucket, list);
  };
  for (const id of cardsInPlay(game)) {
    if (identities.has(id)) continue;
    const instance = getInstance(game, id);
    if (!instance) continue;
    const categories = categoriesOf(game, id);
    const removable = !categories.includes("villain") && !categories.includes("mainScheme");
    const choices = [...playChoices(game, seat, id, previews), ...(removable ? [discardFromPlay(id)] : [])];
    const target = cardTarget(id, choices);
    if (categories.includes("villain")) put("villain", target);
    else if (categories.includes("minion")) put("minions", target);
    else if (categories.includes("mainScheme")) put("mainScheme", target);
    else if (categories.includes("sideScheme")) put("sideSchemes", target);
    else if (instance.attachedTo !== null) put("attachments", target);
    else if (instance.controllerId !== null && getPlayer(game, instance.controllerId))
      put(`seat:${instance.controllerId}`, target);
    else put("other", target);
  }
  const take = (bucket: string): readonly AdjustTarget[] => buckets.get(bucket) ?? [];
  add("villain", t("adjust.group.villain"), take("villain"));
  add("minions", t("adjust.group.minions"), take("minions"));
  add("mainScheme", t("adjust.group.mainScheme"), take("mainScheme"));
  add("sideSchemes", t("adjust.group.sideSchemes"), take("sideSchemes"));
  for (const player of players)
    add(
      `seat:${player.playerId}`,
      t("adjust.group.inPlay", { name: heroName(player.playerId) }),
      take(`seat:${player.playerId}`),
    );
  add("attachments", t("adjust.group.attachments"), take("attachments"));
  add("other", t("adjust.group.other"), take("other"));

  for (const player of seats) {
    add(
      `hand:${player.playerId}`,
      t("adjust.group.hand", { name: heroName(player.playerId) }),
      player.hand.map((id) => ({
        ...cardTarget(id, [choice(seat, { kind: "discardFromHand", instanceId: id })]),
        detail: "",
      })),
    );
  }
  return { unavailable: null, groups };
}

/** The target `id` names in a model, or null once it is gone (a card that was discarded). */
export function adjustTargetOf(model: AdjustModel, id: string | null): AdjustTarget | null {
  if (id === null) return null;
  for (const group of model.groups) for (const target of group.targets) if (target.id === id) return target;
  return null;
}
