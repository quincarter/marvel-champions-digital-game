/** "Move to another account" (issue #1159), pure: the service's state and what is picked in, words and models out. */
import type {
  MovableItem,
  MoveFailure,
  MoveState,
  KeptReason,
  RemovalReport,
} from "../../account-move/account-move.types.js";
import type {
  AccountMovePanelModel,
  AccountMovePickModel,
  AccountMoveRow,
  AccountMoveStatus,
} from "../../components/account/shared/account-move.types.js";
import { artLanguageNow } from "../../art/art-source.js";
import type { SaveMeta } from "../../engine/game-storage.js";
import { listAnd, t, tPlural, type MessageKey } from "../../i18n/translate.js";
import type { AccountMoveState } from "../../shared/stores/account-move.state.js";
import {
  removalHasFilter,
  removalMatchesOf,
  removalOptionsOf,
  resultOf,
  UNKNOWN_PLATFORM,
} from "../../view/past-games-model.js";
import { REMOVAL_OLDER_DAYS } from "../past-games/past-games-removal.js";

type Items = readonly MovableItem[];
type Kind = MovableItem["kind"];

export const itemKey = (item: { readonly kind: Kind; readonly id: string }): string => `${item.kind}:${item.id}`;

const FAILURES: Readonly<Record<MoveFailure, MessageKey>> = {
  "not-signed-in": "account.move.fail.notSignedIn",
  offline: "account.move.fail.offline",
  "sync-incomplete": "account.move.fail.syncIncomplete",
  "sync-failed": "account.move.fail.syncFailed",
  "space-full": "account.move.fail.spaceFull",
  storage: "account.move.fail.storage",
  busy: "account.move.fail.busy",
  "no-locks": "account.move.fail.noLocks",
  "parcel-exists": "account.move.fail.parcelExists",
  "no-parcel": "account.move.fail.noParcel",
  "nothing-selected": "account.move.fail.nothingSelected",
  gone: "account.move.fail.gone",
  "not-synced": "account.move.fail.notSynced",
  "source-account": "account.move.fail.sourceAccount",
  "wrong-account": "account.move.fail.wrongAccount",
  "not-delivered": "account.move.fail.notDelivered",
  "not-proven": "account.move.fail.notProven",
};

const KEPT: Readonly<Record<KeptReason, MessageKey>> = {
  changed: "account.move.kept.changed",
  "not-delivered": "account.move.kept.notDelivered",
  "not-proven": "account.move.kept.notProven",
  "unfolded-campaign": "account.move.kept.campaign",
  "game-open": "account.move.kept.open",
};

export const moveFailureText = (reason: MoveFailure, name?: string): string =>
  reason === "not-synced" && name ? t("account.move.fail.notSyncedNamed", { name }) : t(FAILURES[reason]);

/** Whether dropping the parcel could lose a save: something is only in it, or its first account is gone. */
export const mayBeLastCopy = (state: MoveState | null): boolean =>
  state !== null &&
  (state.phase === "waiting" || state.phase === "delivered") &&
  ((state.onlyInParcel ?? 0) > 0 || (state.phase === "waiting" && state.sourceDeleted === true));

/** "Drop what was set aside?": what may be lost, and what a backup file holds. */
export function dropAskBody(move: AccountMoveState): string {
  const state = move.state?.phase === "waiting" || move.state?.phase === "delivered" ? move.state : null;
  const count = state?.onlyInParcel ?? 0;
  return [
    ...(count ? [tPlural("account.move.dropAsk.only", count)] : []),
    t(state?.sourceDeleted ? "account.move.dropAsk.deleted" : "account.move.dropAsk.unlessDeleted"),
    t("account.move.dropAsk.backup"),
    ...(move.status && move.status.tone !== "none" ? [move.status.text] : []),
  ].join(" ");
}

/** "2 games and 1 deck": the kinds there are none of are left out. */
function countsOf(items: readonly { readonly kind: Kind }[]): string {
  const of = (kind: Kind): number => items.filter((item) => item.kind === kind).length;
  return listAnd(
    (
      [
        ["sync.joinExisting.games", of("game")],
        ["sync.joinExisting.campaigns", of("campaign")],
        ["sync.joinExisting.decks", of("deck")],
      ] as const
    )
      .filter(([, count]) => count > 0)
      .map(([key, count]) => tPlural(key, count)),
  );
}

const dayOfMoment = (at: number): string =>
  at > 0 ? new Intl.DateTimeFormat(artLanguageNow(), { dateStyle: "medium" }).format(at) : "";

const platformLabel = (platform: string): string =>
  platform === UNKNOWN_PLATFORM
    ? t("pastGames.removeMany.platformUnknown")
    : t(`room.device.${platform}` as MessageKey);

/** The games the filters leave, and every campaign and deck. */
export function shownItems(move: AccountMoveState): Items {
  const items = move.items ?? [];
  if (!removalHasFilter(move.filters)) return items;
  const saves = items.flatMap((item) => (item.kind === "game" ? [item.save] : []));
  const matching = new Set(removalMatchesOf(saves, move.filters).map((save) => save.id as string));
  return items.filter((item) => item.kind !== "game" || matching.has(item.id));
}

/** The games a picked campaign brings, with that campaign's name. */
function broughtGames(move: AccountMoveState): ReadonlyMap<string, string> {
  const brought = new Map<string, string>();
  for (const item of move.items ?? []) {
    if (item.kind !== "campaign" || !move.picked.has(itemKey(item))) continue;
    for (const id of item.gameIds) brought.set(id, item.name);
  }
  return brought;
}

/** What is picked, with the games the picked campaigns bring. */
export function pickedItems(move: AccountMoveState): Items {
  const brought = broughtGames(move);
  return (move.items ?? []).filter(
    (item) => move.picked.has(itemKey(item)) || (item.kind === "game" && brought.has(item.id)),
  );
}

function gameName(move: AccountMoveState, save: SaveMeta): string {
  return move.names.get(save.id) ?? t("account.data.game.unnamed");
}

function rowOf(move: AccountMoveState, item: MovableItem, brought: ReadonlyMap<string, string>): AccountMoveRow {
  const key = itemKey(item);
  const locked = item.kind === "game" && brought.has(item.id);
  const base = { key, checked: locked || move.picked.has(key), locked };
  if (item.kind === "game") {
    const result = resultOf(item.save);
    const from = item.save.lastPlayedOn?.platform;
    return {
      ...base,
      name: gameName(move, item.save),
      meta: [
        result ? t(`pastGames.result.${result}`) : t("account.data.game.inProgress"),
        dayOfMoment(item.save.updatedAt),
        from ? platformLabel(from) : "",
        locked ? t("account.move.comesWith", { name: brought.get(item.id)! }) : "",
      ]
        .filter(Boolean)
        .join(" · "),
    };
  }
  if (item.kind === "campaign") {
    return {
      ...base,
      name: item.name,
      meta: [
        dayOfMoment(item.updatedAt),
        item.gameIds.length ? tPlural("account.move.brings", item.gameIds.length) : "",
      ]
        .filter(Boolean)
        .join(" · "),
    };
  }
  return { ...base, name: item.name, meta: dayOfMoment(item.updatedAt) };
}

export function movePickModel(move: AccountMoveState): AccountMovePickModel {
  const shown = shownItems(move);
  const brought = broughtGames(move);
  const saves = (move.items ?? []).flatMap((item) => (item.kind === "game" ? [item.save] : []));
  const options = removalOptionsOf(saves);
  const chips = (
    values: readonly { value: string; count: number }[],
    chosen: ReadonlySet<string>,
    label: (value: string) => string,
  ) => values.map(({ value, count }) => ({ value, count, label: label(value), selected: chosen.has(value) }));
  const picked = pickedItems(move);
  const section = (kind: Kind, heading: MessageKey) => ({
    heading: t(heading),
    rows: shown.filter((item) => item.kind === kind).map((item) => rowOf(move, item, brought)),
    empty: t("account.move.pick.empty"),
  });
  return {
    heading: t("account.move.pick.heading"),
    note: t("account.move.pick.note"),
    loading: move.items === null && move.busy === "load" ? t("account.move.pick.loading") : null,
    groups: [
      // One platform (or none) is nothing to choose between, as in Past games.
      ...(options.platforms.length > 1
        ? [
            {
              id: "platform" as const,
              label: t("pastGames.removeMany.platform"),
              chips: chips(options.platforms, move.filters.platforms, platformLabel),
            },
          ]
        : []),
      ...(options.devices.length > 1
        ? [
            {
              id: "device" as const,
              label: t("pastGames.removeMany.device"),
              chips: chips(options.devices, move.filters.devices, (device) => device),
            },
          ]
        : []),
    ],
    dates: saves.length
      ? {
          label: t("pastGames.removeMany.dates"),
          fromLabel: t("pastGames.removeMany.from"),
          toLabel: t("pastGames.removeMany.to"),
          from: move.filters.from,
          to: move.filters.to,
          presets: REMOVAL_OLDER_DAYS.map((days) => ({
            days,
            label: t(days === 30 ? "pastGames.removeMany.older30" : "pastGames.removeMany.older365"),
            selected: move.filters.older === days,
          })),
        }
      : null,
    sections: [
      section("game", "account.move.pick.games"),
      section("campaign", "account.move.pick.campaigns"),
      section("deck", "account.move.pick.decks"),
    ],
    count: picked.length ? t("account.move.pick.count", { what: countsOf(picked) }) : t("account.move.pick.countNone"),
    selectAll: t("account.move.pick.all"),
    selectNone: t("account.data.pick.none"),
    next: { action: "next", label: t("account.move.pick.next"), primary: true, disabled: picked.length === 0 },
    cancel: t("account.cancel"),
    status: statusOf(move),
  };
}

function statusOf(move: AccountMoveState): AccountMoveStatus | null {
  const said = move.status;
  if (!said || said.tone === "none") return null;
  return { tone: said.tone, text: said.text };
}

export function moveReviewModel(move: AccountMoveState): AccountMovePanelModel {
  const off = move.busy !== null;
  return {
    heading: t("account.move.review.heading"),
    lines: [
      t("account.move.review.goes", { what: countsOf(pickedItems(move)) }),
      t("account.move.review.kept"),
      t("account.move.review.next"),
    ],
    buttons: [
      { action: "backup", label: t("account.data.replace.backup"), disabled: off },
      { action: "start", label: t("account.move.review.start"), primary: true, disabled: off },
      { action: "back", label: t("account.cancel"), disabled: move.busy === "start" },
    ],
    status: move.busy === "start" ? { tone: "info", text: t("account.move.review.working") } : statusOf(move),
  };
}

/** "Move to another account" under "Your data": only when no move is under way. */
export function moveEntryModel(move: AccountMoveState, off: boolean): AccountMovePanelModel | null {
  if (move.state?.phase !== "none") return null;
  return {
    heading: null,
    lines: [t("account.move.hint")],
    buttons: [{ action: "open", label: t("account.move.open"), disabled: off }],
    status: statusOf(move),
  };
}

/** What a removal did: how many games went, each that stayed and why, and what was only copied. */
function reportLines(move: AccountMoveState, report: RemovalReport): string[] {
  const names = new Map(
    (move.items ?? []).flatMap((item) => (item.kind === "game" ? [[item.id, gameName(move, item.save)]] : [])),
  );
  const copied = [
    ...(report.copied.campaigns ? [tPlural("sync.joinExisting.campaigns", report.copied.campaigns)] : []),
    ...(report.copied.decks ? [tPlural("sync.joinExisting.decks", report.copied.decks)] : []),
  ];
  return [
    tPlural("account.move.done.removed", report.removed.length),
    ...report.kept.map(({ id, reason }) =>
      t("account.move.done.kept", {
        name: names.get(id) ?? t("account.data.game.unnamed"),
        reason: t(KEPT[reason]),
      }),
    ),
    ...(copied.length ? [t("account.move.done.copied", { what: listAnd(copied) })] : []),
  ];
}

type ParcelState = Extract<MoveState, { phase: "waiting" | "delivered" }>;

/** An earlier removal's report beside a parcel still held: about the first account, so only shown there. */
function earlierReport(move: AccountMoveState, state: ParcelState): string[] {
  if (state.here !== "source" || !state.report) return [];
  const arrived = new Set(state.items.filter((item) => item.delivery === "delivered").map(itemKey));
  // Not one that stayed only for want of a delivery it has had since.
  const kept = state.report.kept.filter(
    ({ id, reason }) => !((reason === "not-proven" || reason === "not-delivered") && arrived.has(`game:${id}`)),
  );
  return reportLines(move, { ...state.report, kept });
}

function reportModel(move: AccountMoveState, report: RemovalReport): AccountMovePanelModel {
  return {
    heading: t("account.move.done.heading"),
    lines: reportLines(move, report),
    buttons: [{ action: "cancel", label: t("account.move.done.close"), disabled: move.busy !== null }],
    status: statusOf(move),
  };
}

/** The panel for a move under way, or null. `name`: what to call the account signed in here, if it is known. */
export function movePanelModel(move: AccountMoveState, name: string | null): AccountMovePanelModel | null {
  const state = move.state;
  if (!state || state.phase === "none") return null;
  if (state.phase === "finished") return reportModel(move, state.report);
  const off = move.busy !== null;
  const cancel = { action: "cancel" as const, label: t("account.move.cancel"), disabled: off };
  if (state.phase === "waiting") {
    const what = countsOf(state.items);
    const lines = [...earlierReport(move, state), t("account.move.waiting", { what })];
    const buttons: AccountMovePanelModel["buttons"][number][] = [cancel];
    if (state.here === "target") {
      lines.push(
        t("account.move.add.ask", {
          count: tPlural("account.move.items", state.items.length),
          account: name ?? t("account.move.thisAccount"),
        }),
      );
      buttons.unshift({ action: "deliver", label: t("account.move.add.confirm"), primary: true, disabled: off });
    } else if (state.here === "source") lines.push(t("account.move.waiting.source"));
    else if (state.here === "other") lines.push(t("account.move.waiting.other"));
    else lines.push(t("account.move.waiting.signIn"));
    // "Cancelling changes no save" only when nothing could be lost by it.
    if (!mayBeLastCopy(state)) lines.push(t("account.move.cancelNote"));
    return {
      heading: t("account.move.heading"),
      lines,
      buttons,
      status: move.busy === "deliver" ? { tone: "info", text: t("account.move.add.working") } : statusOf(move),
    };
  }
  const arrived = state.items.filter((item) => item.delivery === "delivered");
  const conflicts = state.items.filter((item) => item.delivery === "conflict").length;
  const unproven = state.items.filter((item) => item.delivery === "waiting").length;
  // Only games are ever removed from the first account.
  const games = arrived.filter((item) => item.kind === "game").length;
  // Not offered when it would do nothing: every game left has a reason to stay.
  const removable = state.removable ?? games;
  const removed = new Set(state.report?.removed);
  // Said of games still here only: after a removal that took every one that arrived, the report has said it all.
  const stay = arrived.some((item) => item.kind === "game" && !removed.has(item.id));
  const nextStep: MessageKey | null =
    state.here !== "source"
      ? "account.move.delivered.elsewhere"
      : removable
        ? "account.move.delivered.here"
        : stay
          ? "account.move.delivered.stay"
          : null;
  const lines = [
    ...earlierReport(move, state),
    ...(arrived.length ? [t("account.move.arrived", { what: countsOf(arrived) })] : []),
    ...(conflicts ? [tPlural("account.move.conflicts", conflicts)] : []),
    // "It stays in the first account" only of one that is there: else it is set aside and nowhere else for certain.
    ...(state.onlyInParcel
      ? [tPlural("account.move.stranded", state.onlyInParcel)]
      : unproven
        ? [tPlural("account.move.unproven", unproven)]
        : []),
    ...(nextStep ? [t(nextStep)] : []),
  ];
  const buttons: AccountMovePanelModel["buttons"][number][] = [
    { action: "keep", label: t(games ? "account.move.keep" : "account.move.done.close"), disabled: off },
  ];
  if (state.here === "source" && games && removable) {
    buttons.unshift({ action: "remove", label: t("account.move.remove"), primary: true, disabled: off });
  }
  if (state.here === "target" && unproven) {
    buttons.unshift({ action: "deliver", label: t("account.move.add.again"), primary: true, disabled: off });
  }
  return {
    heading: t("account.move.heading"),
    lines,
    buttons,
    status: move.busy === "remove" ? { tone: "info", text: t("account.move.removing") } : statusOf(move),
  };
}

/** "Remove the moved games?": what happens, when they were last seen in the other account, and how the backup went. */
export function removeAskBody(move: AccountMoveState): string {
  const at = move.state?.phase === "delivered" ? move.state.confirmedAt : undefined;
  return [
    t("account.move.removeAsk.body"),
    ...(at === undefined ? [] : [t("account.move.removeAsk.confirmed", { date: dayOfMoment(at) })]),
    ...(movedMissionAmong(move.state) ? [t("account.move.removeAsk.mission")] : []),
    ...(move.status && move.status.tone !== "none" ? [move.status.text] : []),
  ].join(" ");
}

/** Whether an unfinished campaign mission is among the games "Remove the moved games" would take. */
export const movedMissionAmong = (state: MoveState | null): boolean =>
  state?.phase === "delivered" &&
  state.items.some((item) => item.delivery === "delivered" && item.unfinishedMission === true);

/** The games "Remove the moved games" would take. */
export const movedGameCount = (state: MoveState | null): number =>
  state?.phase === "delivered"
    ? (state.removable ?? state.items.filter((item) => item.kind === "game" && item.delivery === "delivered").length)
    : 0;
