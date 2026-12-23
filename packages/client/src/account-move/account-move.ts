/**
 * The "Move to another account" service (issue #1159; the flow and rules are in `account-move.types.ts`). Every step
 * that reads or writes saves runs holding the sync service's link lock (`SyncService.holdingLink`), so no other sync run,
 * sign-in or sign-out falls between its writes, and each is safe to run again after a crash:
 *  - `start` writes the parcel in one transaction;
 *  - `deliver` binds the target first, adds only what B lacks, never over a different save, and marks an item delivered
 *    only once B's space, read back, holds its records with the same hashes;
 *  - `removeMoved` deletes a game only while every record of it still holds the parcel's value, after keeping what it
 *    earned; a game already gone counts as removed.
 */
import {
  activeAttemptGamesOf,
  isUnfoldedCampaignGame,
  settledGameIdsOf,
  unfoldedGameOf,
} from "../campaign/unfolded-game.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { isLessonSave, writtenByNewerApp, type SaveMeta } from "../engine/game-storage.js";
import { ACHIEVEMENTS_SEEN_KEY, achievementsSeen, rememberAchievementsSeen } from "../platform/achievements-seen.js";
import { rememberUnlockSplashSeen } from "../platform/unlock-splash-seen.js";
import { retainProgressOf, type RetainResult } from "../progression/retained-progress.js";
import { modsNotedHere } from "../save-data/synced-mods.js";
import { countDeviceSaves, hasDeviceSaves } from "../sync/join-preview.js";
import { lastSpaceOf, rememberSpace } from "../sync/last-space.js";
import type { CodeStorage } from "../sync/sync-credentials.js";
import type { SyncRunResult } from "../sync/sync-engine.js";
import type { HeldLink, SyncService } from "../sync/sync-service.js";
import type { LogicalRecord, ReplaceableLocalSaveData } from "../sync/sync-types.js";
import { loadAccountSession } from "../sync/account/account-session.js";
import { CLIENT_VERSION } from "../version.js";
import type {
  AccountMoveController,
  KeptReason,
  MovableCampaign,
  MovableDeck,
  MovableGame,
  MovableItem,
  MoveFailure,
  MoveHere,
  MoveResult,
  MoveSelection,
  MoveState,
  RemovalReport,
  UnsyncedSave,
} from "./account-move.types.js";
import { holdsItem, provenOf, unprovenIn } from "./move-guard.js";
import type { MoveAccount, Parcel, ParcelItem, ParcelRecord, ParcelStore } from "./parcel-store.js";

export interface AccountMoveDeps {
  readonly sync: Pick<SyncService, "holdingLink">;
  readonly local: ReplaceableLocalSaveData;
  readonly parcels: ParcelStore;
  /** `localStorage`: the account session, and the announced achievements and unlock splashes. */
  readonly storage: CodeStorage;
  /** Saves were written or removed past the app's in-memory copies (`rereadSavedData`). */
  readonly changed?: () => void;
  /** Keeps what removed games earned (`retainProgressOf`). */
  readonly retain?: (metas: readonly SaveMeta[]) => RetainResult;
  readonly now?: () => number;
}

const CAMPAIGN_PREFIX = "db:mc-campaigns:campaigns:";
const DECK_PREFIX = "db:mc-decks:decks:";
const GAME = /^game:(.+):(meta|baseline|log:\d+)$/;

const fail = (reason: MoveFailure): { readonly ok: false; readonly reason: MoveFailure } => ({ ok: false, reason });

/** What a finished sync run says went wrong, or null. */
function runFailure(run: SyncRunResult | null): MoveFailure | null {
  if (run === null) return "busy";
  if (run.ok) return null;
  const { kind } = run.failure;
  if (kind === "unavailable") return "offline";
  if (kind === "space-full") return "space-full";
  if (kind === "retry-later" || kind === "rate-limited") return "busy";
  return "sync-failed";
}

const unfinishedRun = (run: SyncRunResult): boolean =>
  run.waiting > 0 || (run.incomplete ?? 0) > 0 || (run.heldNewer ?? 0) > 0 || (run.unreadable ?? 0) > 0;

const isStorageFull = (error: unknown): boolean =>
  (error as { name?: unknown } | null)?.name === "QuotaExceededError" || /quota|full/i.test(String(error));

interface Saves {
  readonly records: readonly LogicalRecord[];
  /** Each game's records, by id. */
  readonly games: ReadonlyMap<string, readonly LogicalRecord[]>;
  readonly metas: ReadonlyMap<string, SaveMeta>;
  readonly campaigns: ReadonlyMap<string, { readonly record: LogicalRecord; readonly row: CampaignRecord }>;
  readonly decks: ReadonlyMap<string, LogicalRecord>;
}

function savesOf(records: readonly LogicalRecord[]): Saves {
  const games = new Map<string, LogicalRecord[]>();
  const metas = new Map<string, SaveMeta>();
  const campaigns = new Map<string, { record: LogicalRecord; row: CampaignRecord }>();
  const decks = new Map<string, LogicalRecord>();
  for (const record of records) {
    const game = GAME.exec(record.key);
    if (game) {
      const list = games.get(game[1]!) ?? [];
      list.push(record);
      games.set(game[1]!, list);
      if (game[2] === "meta") {
        const { logHash: _logHash, ...meta } = record.value as SaveMeta & { logHash?: string };
        metas.set(game[1]!, meta as SaveMeta);
      }
    } else if (record.key.startsWith(CAMPAIGN_PREFIX)) {
      const row = record.value as CampaignRecord;
      campaigns.set(row.id as string, { record, row });
    } else if (record.key.startsWith(DECK_PREFIX)) {
      decks.set((record.value as { id: string }).id, record);
    }
  }
  return { records, games, metas, campaigns, decks };
}

/** The games a campaign run brings: those its log folded and those dealt for the issue it is on. */
function gamesOfCampaign(row: CampaignRecord, metas: ReadonlyMap<string, SaveMeta>): string[] {
  const saves = [...metas.values()];
  const ids = new Set<string>();
  for (const entry of row.history ?? []) if (entry.gameId) ids.add(entry.gameId);
  for (const save of activeAttemptGamesOf(row, saves)) ids.add(save.id);
  const unfolded = unfoldedGameOf(row, saves);
  if (unfolded) ids.add(unfolded.id);
  return [...ids].filter((id) => metas.has(id));
}

const FINISHED = new Set(["won", "lost", "tie", "abandoned"]);

/** A campaign mission still being played: removed from A, the run that stays there deals it again. */
function isUnfinishedMission(records: readonly ParcelRecord[]): boolean {
  const meta = records.find((record) => record.key.endsWith(":meta"))?.value as
    | { campaignId?: unknown; status?: unknown }
    | undefined;
  return typeof meta?.campaignId === "string" && !(typeof meta.status === "string" && FINISHED.has(meta.status));
}

/** The save a record key belongs to, to name it to the player. */
function saveOf(key: string, saves: Saves): UnsyncedSave {
  const game = GAME.exec(key)?.[1];
  if (game !== undefined) return { kind: "game", id: game };
  for (const [id, { record, row }] of saves.campaigns) {
    if (record.key === key) return { kind: "campaign", id, name: row.name };
  }
  for (const [id, record] of saves.decks) {
    if (record.key === key) return { kind: "deck", id, name: (record.value as { name: string }).name };
  }
  return { kind: "other", id: key };
}

type Outcome =
  | { readonly kind: "gone" }
  | { readonly kind: "kept"; readonly reason: KeptReason }
  | { readonly kind: "remove"; readonly meta: SaveMeta };

/** What "Remove the moved games" would do with each game of the parcel, in A's saves as they are. */
function removalOf(
  items: readonly ParcelItem[],
  saves: Saves,
  open: string | null,
): { readonly item: ParcelItem; readonly outcome: Outcome }[] {
  const settled = settledGameIdsOf(
    [...saves.campaigns.values()].map((c) => c.row),
    [...saves.metas.values()],
  );
  const outcomeOf = (item: ParcelItem): Outcome => {
    if (item.delivery !== "delivered") {
      return { kind: "kept", reason: item.delivery === "conflict" ? "not-delivered" : "not-proven" };
    }
    const now = saves.games.get(item.id);
    const meta = saves.metas.get(item.id);
    if (!now) return { kind: "gone" };
    const was = new Map(item.records.map((r) => [r.key, r.hash]));
    const same = now.length === was.size && now.every((r) => was.get(r.key) === r.hash);
    if (!same || !meta) return { kind: "kept", reason: "changed" };
    if (item.id === open) return { kind: "kept", reason: "game-open" };
    if (isUnfoldedCampaignGame(meta, settled)) return { kind: "kept", reason: "unfolded-campaign" };
    return { kind: "remove", meta };
  };
  return items.filter((item) => item.kind === "game").map((item) => ({ item, outcome: outcomeOf(item) }));
}

const movable = (meta: SaveMeta, openId: string | null): boolean =>
  meta.id !== openId && !isLessonSave(meta) && !writtenByNewerApp(meta, CLIENT_VERSION);

const timeOf = (value: unknown): number => {
  const at = typeof value === "string" ? Date.parse(value) : typeof value === "number" ? value : 0;
  return Number.isFinite(at) ? at : 0;
};

export class AccountMoveService implements AccountMoveController {
  readonly #d: AccountMoveDeps;

  constructor(deps: AccountMoveDeps) {
    this.#d = deps;
  }

  async state(): Promise<MoveState> {
    const parcel = await this.#d.parcels.parcel();
    if (!parcel) return { phase: "none" };
    if (parcel.phase === "finished") return { phase: "finished", report: parcel.report };
    const account = this.#account();
    const here: MoveHere = !account
      ? "signed-out"
      : account.spaceId === parcel.source.spaceId
        ? "source"
        : parcel.target === null || parcel.target.spaceId === account.spaceId
          ? "target"
          : "other";
    const records = await this.#d.local.snapshot();
    const onDevice = new Map(records.map((record) => [record.key, record.hash]));
    const removable =
      here === "source" && parcel.phase === "delivered"
        ? removalOf(parcel.items, savesOf(records), this.#d.local.openGameId()).filter((r) => r.outcome.kind !== "kept")
            .length
        : null;
    const onlyInParcel = parcel.items.filter(
      (item) => item.delivery !== "delivered" && !holdsItem(onDevice, item),
    ).length;
    return {
      ...(removable === null ? {} : { removable }),
      ...(parcel.report ? { report: parcel.report } : {}),
      ...(onlyInParcel > 0 ? { onlyInParcel } : {}),
      ...(parcel.gone?.includes(parcel.source.spaceId) ? { sourceDeleted: true as const } : {}),
      phase: parcel.phase,
      madeAt: parcel.madeAt,
      here,
      bound: parcel.target !== null,
      ...(parcel.confirmedAt === undefined ? {} : { confirmedAt: parcel.confirmedAt }),
      items: parcel.items.map(({ kind, id, broughtBy, delivery, records }) => ({
        kind,
        id,
        broughtBy,
        delivery,
        ...(kind === "game" && isUnfinishedMission(records) ? { unfinishedMission: true as const } : {}),
      })),
    };
  }

  async movableItems(): Promise<readonly MovableItem[]> {
    const saves = savesOf(await this.#d.local.snapshot());
    const open = this.#d.local.openGameId();
    const games: MovableGame[] = [...saves.metas.values()]
      .filter((meta) => movable(meta, open))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((save) => ({ kind: "game", id: save.id, save }));
    const campaigns: MovableCampaign[] = [...saves.campaigns.values()]
      .map(({ row }) => ({
        kind: "campaign" as const,
        id: row.id as string,
        campaignId: row.campaignId as string,
        name: row.name,
        status: row.status,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        gameIds: gamesOfCampaign(row, saves.metas),
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
    const decks: MovableDeck[] = [...saves.decks]
      .map(([id, record]) => {
        const deck = record.value as { name: string; identityCardId: string; updatedAt?: unknown };
        return {
          kind: "deck" as const,
          id,
          name: deck.name,
          identityCardId: deck.identityCardId,
          updatedAt: timeOf(deck.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
    return [...games, ...campaigns, ...decks];
  }

  start(selection: MoveSelection): Promise<MoveResult> {
    return this.#held<object>(async (held) => {
      const account = this.#signedIn(held);
      if (!account) return fail("not-signed-in");
      const existing = await this.#d.parcels.parcel();
      if (existing && existing.phase !== "finished") return fail("parcel-exists");
      if (selection.games.length + selection.campaigns.length + selection.decks.length === 0) {
        return fail("nothing-selected");
      }
      const run = await held.sync();
      const failed = runFailure(run);
      if (failed) return fail(failed);
      // Without this record the sign-in to B would be taken for a first one, and these saves uploaded to it.
      rememberSpace(this.#d.storage, account.spaceId);
      if (lastSpaceOf(this.#d.storage) !== account.spaceId) return fail("storage");
      const saves = savesOf(await this.#d.local.snapshot());
      const entries = await held.entries();
      const open = this.#d.local.openGameId();

      const items: ParcelItem[] = [];
      const taken = new Set<string>();
      const add = (
        kind: ParcelItem["kind"],
        id: string,
        broughtBy: string | null,
        records: readonly LogicalRecord[],
      ) => {
        if (taken.has(`${kind}:${id}`)) return;
        taken.add(`${kind}:${id}`);
        items.push({
          kind,
          id,
          broughtBy,
          delivery: "waiting",
          records: records.map(({ key, value, hash }) => ({ key, value, hash })),
        });
      };
      for (const id of selection.campaigns) {
        const campaign = saves.campaigns.get(id);
        if (!campaign) return fail("gone");
        add("campaign", id, null, [campaign.record]);
        for (const gameId of gamesOfCampaign(campaign.row, saves.metas)) {
          if (movable(saves.metas.get(gameId)!, open)) add("game", gameId, id, saves.games.get(gameId)!);
        }
      }
      for (const id of selection.games) {
        const meta = saves.metas.get(id);
        if (!meta || !movable(meta, open)) return fail("gone");
        add("game", id, null, saves.games.get(id)!);
      }
      for (const id of selection.decks) {
        const deck = saves.decks.get(id);
        if (!deck) return fail("gone");
        add("deck", id, null, [deck]);
      }
      // Everything a replace would delete, picked or not: B's sign-in asks the same, and would refuse every time.
      const proven = provenOf(entries);
      const [stuck] = unprovenIn(saves.records, proven, modsNotedHere(this.#d.storage));
      // What is picked too, so removing it from A later is removing a copy.
      const key = stuck ?? items.flatMap((item) => item.records).find((r) => proven.get(r.key) !== r.hash)?.key;
      if (key !== undefined) return { ok: false, reason: "not-synced", unsynced: saveOf(key, saves) };

      const seen = achievementsSeen(this.#d.storage);
      await this.#d.parcels.putParcel({
        phase: "waiting",
        madeAt: (this.#d.now ?? Date.now)(),
        source: account,
        target: null,
        items,
        achievementsSeen: seen ? [...seen] : [],
      });
      return { ok: true };
    });
  }

  deliver(): Promise<MoveResult<{ readonly conflicts: number }>> {
    return this.#held<{ readonly conflicts: number }>(async (held) => {
      const parcel = await this.#d.parcels.parcel();
      if (!parcel || parcel.phase === "finished") return fail("no-parcel");
      const account = this.#signedIn(held);
      if (!account) return fail("not-signed-in");
      if (account.spaceId === parcel.source.spaceId || account.accountId === parcel.source.accountId) {
        return fail("source-account");
      }
      if (parcel.target && parcel.target.spaceId !== account.spaceId) return fail("wrong-account");
      const conflictsOf = (items: readonly ParcelItem[]) => items.filter((i) => i.delivery === "conflict").length;
      if (parcel.phase === "delivered" && !parcel.items.some((item) => item.delivery === "waiting")) {
        return { ok: true, conflicts: conflictsOf(parcel.items) };
      }
      // Bound before anything is added: a crash from here on can only be finished into this account.
      const bound = { ...parcel, target: account };
      await this.#d.parcels.putParcel(bound);

      // B's own saves first, so nothing of B's is taken for missing.
      const before = runFailure(await held.sync());
      if (before) return fail(before);
      const saves = savesOf(await this.#d.local.snapshot());
      const here = new Map(saves.records.map((record) => [record.key, record.hash]));
      const write: ParcelRecord[] = [];
      const items = bound.items.map((item): ParcelItem => {
        // Already proven: what B's owner did with it since is theirs.
        if (item.delivery === "delivered") return item;
        const keys =
          item.kind === "game" ? (saves.games.get(item.id) ?? []).map((r) => r.key) : item.records.map((r) => r.key);
        const theirs = new Map(item.records.map((r) => [r.key, r.hash]));
        const differs = keys.some((key) => here.has(key) && here.get(key) !== theirs.get(key));
        if (differs) return { ...item, delivery: "conflict" };
        write.push(...item.records.filter((r) => !here.has(r.key)));
        return { ...item, delivery: "waiting" };
      });
      if (write.length > 0) {
        this.#quiet(bound, saves);
        try {
          await this.#d.local.apply(
            write.map(({ key, value }) => ({ key, value })),
            [],
          );
        } finally {
          this.#d.changed?.();
        }
      }
      const failed = runFailure(await held.sync());
      if (failed) return fail(failed);

      // A successful run is not proof: B's space is read back.
      const space = await held.spaceHashes();
      if (!space.ok) return fail(space.failure.kind === "unavailable" ? "offline" : "sync-failed");
      const proven = items.map((item): ParcelItem => {
        if (item.delivery !== "waiting") return item;
        const all = item.records.every((r) => space.hashes.get(r.key) === r.hash);
        return all ? { ...item, delivery: "delivered" } : item;
      });
      const waiting = proven.some((item) => item.delivery === "waiting");
      // One item that is never proven must not hold the proven rest: it stays in A, and can be tried again meanwhile.
      const some = proven.some((item) => item.delivery === "delivered");
      const phase = waiting && !some ? "waiting" : "delivered";
      const confirmed = some ? { confirmedAt: bound.confirmedAt ?? (this.#d.now ?? Date.now)() } : {};
      await this.#d.parcels.putParcel({ ...bound, ...confirmed, items: proven, phase });
      return waiting ? fail("not-proven") : { ok: true, conflicts: conflictsOf(proven) };
    });
  }

  removeMoved(): Promise<MoveResult<{ readonly report: RemovalReport }>> {
    return this.#held<{ readonly report: RemovalReport }>(async (held) => {
      const parcel = await this.#d.parcels.parcel();
      if (!parcel) return fail("no-parcel");
      if (parcel.phase === "finished") return { ok: true, report: parcel.report };
      if (parcel.phase !== "delivered") return fail("not-delivered");
      const account = this.#signedIn(held);
      if (!account) return fail("not-signed-in");
      if (account.spaceId !== parcel.source.spaceId) return fail("wrong-account");
      // A's other devices' play is pulled first, so a game changed there reads as changed here.
      const run = await held.sync();
      const failed = runFailure(run);
      if (failed) return fail(failed);
      if (run && run.ok && unfinishedRun(run)) return fail("sync-incomplete");

      const saves = savesOf(await this.#d.local.snapshot());
      const removed: string[] = [];
      const kept: { id: string; reason: KeptReason }[] = [];
      const doomed: { item: ParcelItem; meta: SaveMeta }[] = [];
      for (const { item, outcome } of removalOf(parcel.items, saves, this.#d.local.openGameId())) {
        if (outcome.kind === "gone") removed.push(item.id);
        else if (outcome.kind === "kept") kept.push({ id: item.id, reason: outcome.reason });
        else doomed.push({ item, meta: outcome.meta });
      }
      if (doomed.length > 0) {
        // Kept before anything is deleted. A game in progress earned nothing, so nothing is recorded for it.
        const retain = this.#d.retain ?? retainProgressOf;
        if (retain(doomed.map((d) => d.meta)) !== "kept") return fail("storage");
        try {
          const changed = new Set(
            await this.#d.local.deleteUnchanged(
              doomed.flatMap((d) => d.item.records.map(({ key, value }) => ({ key, value }))),
            ),
          );
          for (const { item } of doomed) {
            if (item.records.some((r) => changed.has(r.key))) kept.push({ id: item.id, reason: "changed" });
            else removed.push(item.id);
          }
        } finally {
          this.#d.changed?.();
        }
      }
      const report: RemovalReport = {
        // With what an earlier removal that kept the parcel had taken.
        removed: [...new Set([...(parcel.report?.removed ?? []), ...removed])],
        kept,
        copied: {
          campaigns: parcel.items.filter((i) => i.kind === "campaign" && i.delivery === "delivered").length,
          decks: parcel.items.filter((i) => i.kind === "deck" && i.delivery === "delivered").length,
        },
      };
      // An item neither here nor proven there is in the parcel alone: the parcel is kept, without the games now gone.
      const here = new Map(saves.records.map((record) => [record.key, record.hash]));
      const stranded = parcel.items.some((item) => item.delivery !== "delivered" && !holdsItem(here, item));
      if (stranded) {
        const gone = new Set(removed);
        const items = parcel.items.filter((item) => item.kind !== "game" || !gone.has(item.id));
        const phase = items.some((item) => item.delivery === "delivered") ? "delivered" : "waiting";
        await this.#d.parcels.putParcel({ ...parcel, items, phase, report });
      } else await this.#d.parcels.putParcel({ phase: "finished", report });
      await this.#d.parcels.putNote(null);
      // The deletes go out now; one that does not get through goes with a later run.
      await held.sync();
      return { ok: true, report };
    });
  }

  keepBoth(): Promise<MoveResult> {
    return this.#held<object>(async () => {
      const parcel = await this.#d.parcels.parcel();
      if (!parcel) return { ok: true };
      if (parcel.phase === "waiting") return fail("not-delivered");
      await this.#d.parcels.clear();
      return { ok: true };
    });
  }

  cancel(): Promise<MoveResult> {
    return this.#held<object>(async () => {
      await this.#d.parcels.clear();
      return { ok: true };
    });
  }

  /** Marks what A already announced, and A's won campaigns' splashes, as seen in B before they arrive. */
  #quiet(parcel: Extract<Parcel, { phase: "waiting" | "delivered" }>, saves: Saves): void {
    const storage = this.#d.storage;
    const mine = achievementsSeen(storage);
    // A device with saves and no record records everything silently by itself.
    const silent = storage.getItem(ACHIEVEMENTS_SEEN_KEY) === null && hasDeviceSaves(countDeviceSaves(saves.records));
    if (!silent && parcel.achievementsSeen.length > 0) {
      rememberAchievementsSeen(new Set([...(mine ?? []), ...parcel.achievementsSeen]), storage);
    }
    for (const item of parcel.items) {
      if (item.kind !== "campaign") continue;
      const row = item.records[0]?.value as CampaignRecord | undefined;
      if (row?.status === "won")
        rememberUnlockSplashSeen(row.campaignId as string, (this.#d.now ?? Date.now)(), storage);
    }
  }

  #account(): MoveAccount | null {
    const session = loadAccountSession(this.#d.storage);
    return session ? { accountId: session.accountId, spaceId: session.spaceId } : null;
  }

  /** The account both stored and synced here, or null. */
  #signedIn(held: HeldLink): MoveAccount | null {
    const account = this.#account();
    return account && held.spaceId === account.spaceId ? account : null;
  }

  /** Runs a step under the link lock; a storage error anywhere in it is a plain failure, and the step can be run again. */
  async #held<T extends object>(work: (held: HeldLink) => Promise<MoveResult<T>>): Promise<MoveResult<T>> {
    try {
      const ran = await this.#d.sync.holdingLink(work);
      return ran.ok ? ran.value : fail(ran.reason);
    } catch (error) {
      return fail(isStorageFull(error) ? "storage" : "sync-failed");
    }
  }
}
