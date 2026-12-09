/**
 * "Remove from history" (#1159), the pure side: what the removal sheet says from the state it is in, and which saved games
 * it would delete. The listed games are the only candidates (a game Past games does not show is never removed here).
 */
import type {
  PastGamesRemoveChip,
  PastGamesRemoveModel,
} from "../../components/past-games/mc-past-games-remove/mc-past-games-remove.types.js";
import { isUnfoldedCampaignGame } from "../../campaign/unfolded-game.js";
import type { SaveMeta } from "../../engine/game-storage.js";
import { t, tPlural, type MessageKey } from "../../i18n/translate.js";
import {
  removalHasFilter,
  removalMatchesOf,
  removalOptionsOf,
  removalPreviewOf,
  UNKNOWN_PLATFORM,
  type PastGameRow,
} from "../../view/past-games-model.js";

/** The sheet's own state: one game, or the filters of several. Kept in `PastGamesState.removal`. */
export interface PastGamesRemoval {
  readonly mode: "one" | "many";
  /** The game asked about (`mode: "one"`). */
  readonly id: string | null;
  readonly platforms: Set<string>;
  readonly devices: Set<string>;
  /** "2026-12-09" or "". */
  from: string;
  to: string;
  /** The "older than" preset in force (its days), or null once a day was typed. */
  older: number | null;
  /** The delete is running. */
  busy: boolean;
  /** Why the last try failed, or "". */
  error: string;
}

export const REMOVAL_OLDER_DAYS = [30, 365] as const;

export const newRemoval = (mode: "one" | "many", id: string | null = null): PastGamesRemoval => ({
  mode,
  id,
  platforms: new Set(),
  devices: new Set(),
  from: "",
  to: "",
  older: null,
  busy: false,
  error: "",
});

/**
 * The listed games "Remove from history" may delete: a campaign game whose result no campaign log holds yet is kept (the
 * save is all that carries it, `campaign/unfolded-game.ts`). `folded` is every game id the campaign logs hold; null
 * while they are unread, when no campaign game is offered.
 */
export function removableRowsOf(
  rows: readonly PastGameRow[],
  folded: ReadonlySet<string> | null,
): readonly PastGameRow[] {
  const held = folded ?? new Set<string>();
  return rows.filter((row) => !isUnfoldedCampaignGame(row.save, held));
}

/** A local day as "2026-12-09". */
export function dayOf(at: number): string {
  const date = new Date(at);
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The day `days` days before `now`, for an "older than" preset's "to". */
export const dayBefore = (now: number, days: number): string => {
  const date = new Date(now);
  date.setDate(date.getDate() - days);
  return dayOf(date.getTime());
};

/** The saved games the sheet would delete now: the one asked about, or those its filters pick among the listed games. */
export function removalSavesOf(removal: PastGamesRemoval, rows: readonly PastGameRow[]): readonly SaveMeta[] {
  const saves = rows.map((row) => row.save);
  if (removal.mode === "one") return saves.filter((save) => save.id === removal.id);
  return removalMatchesOf(saves, removal);
}

const platformLabel = (platform: string): string =>
  platform === UNKNOWN_PLATFORM
    ? t("pastGames.removeMany.platformUnknown")
    : t(`room.device.${platform}` as MessageKey);

/** What the sheet says: the one-game question, or the filters with their live preview. */
export function removalModelOf(removal: PastGamesRemoval, rows: readonly PastGameRow[]): PastGamesRemoveModel {
  const matches = removalSavesOf(removal, rows);
  const many = removal.mode === "many";
  const common = {
    cancelLabel: t(many ? "pastGames.remove.cancel" : "pastGames.remove.cancelOne"),
    busy: removal.busy,
    error: removal.error,
  };
  if (!many) {
    return {
      ...common,
      mode: "one",
      heading: t("pastGames.remove.heading"),
      body: t("pastGames.remove.body"),
      groups: [],
      dates: null,
      preview: "",
      confirmLabel: t("pastGames.remove.confirm"),
      confirmDisabled: removal.busy || matches.length === 0,
    };
  }
  const options = removalOptionsOf(rows.map((row) => row.save));
  const chips = (
    values: readonly { value: string; count: number }[],
    chosen: ReadonlySet<string>,
    label: (v: string) => string,
  ) =>
    values.map((option): PastGamesRemoveChip => ({
      value: option.value,
      label: label(option.value),
      count: option.count,
      selected: chosen.has(option.value),
    }));
  const filtered = removalHasFilter(removal);
  const { games, wins } = removalPreviewOf(matches);
  const preview = !filtered
    ? t("pastGames.removeMany.pick")
    : games === 0
      ? t("pastGames.removeMany.none")
      : `${tPlural("pastGames.removeMany.games", games)}, ${tPlural("pastGames.removeMany.wins", wins)}`;
  return {
    ...common,
    mode: "many",
    heading: t("pastGames.removeMany.heading"),
    body: t("pastGames.removeMany.body"),
    groups: [
      // One platform (or none) is nothing to choose between; the chips are for a history that mixes several.
      ...(options.platforms.length > 1
        ? [
            {
              id: "platform" as const,
              label: t("pastGames.removeMany.platform"),
              chips: chips(options.platforms, removal.platforms, platformLabel),
            },
          ]
        : []),
      ...(options.devices.length > 0
        ? [
            {
              id: "device" as const,
              label: t("pastGames.removeMany.device"),
              chips: chips(options.devices, removal.devices, (device) => device),
            },
          ]
        : []),
    ],
    dates: {
      label: t("pastGames.removeMany.dates"),
      fromLabel: t("pastGames.removeMany.from"),
      toLabel: t("pastGames.removeMany.to"),
      from: removal.from,
      to: removal.to,
      presets: REMOVAL_OLDER_DAYS.map((days) => ({
        days,
        label: t(days === 30 ? "pastGames.removeMany.older30" : "pastGames.removeMany.older365"),
        selected: removal.older === days,
      })),
    },
    preview,
    confirmLabel: tPlural("pastGames.removeMany.confirm", games),
    confirmDisabled: removal.busy || games === 0,
  };
}
