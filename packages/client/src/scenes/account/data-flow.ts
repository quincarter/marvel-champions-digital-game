/**
 * "Your data" on the Account page (issue #1159): export, and import a save file beside what is here or in place of it.
 * Adding never replaces or removes a save (`save-data/add-save-data.ts`); replacing is asked about first and is the
 * injected `replaceSaveData`'s. Sync and the adding code are imported on first use.
 */
import { pickSaveFile } from "../../save-data/file-transfer.js";
import type { AddChoice } from "../../save-data/add-save-data.js";
import { saveFileSummaryOf, type SaveFile } from "../../save-data/save-file.js";
import { parseSavedPacks, type SavedPack } from "../../save-data/saved-packs.js";
import { notifySaveDataChanged } from "../../sync/save-data-changed.js";
import { t } from "../../i18n/translate.js";
import type { AccountImportState } from "../../shared/stores/account-data.state.js";
import type { AccountStore } from "../../shared/stores/account.store.js";
import { badFileStatusOf, exportStatusOf, isCancelledShare } from "../../view/save-data-model.js";
import { resultOf } from "../../view/past-games-model.js";
import type { ImportChoiceKey } from "../../components/account/shared/account-models.types.js";
import { writeBackupFile } from "./backup-file.js";
import { addedLine, replacedLine } from "./data-model.js";
import type { ReplaceSaveDataFailure } from "../../save-data/replace-save-data.js";

const errorNamed = (error: unknown, name: string): boolean =>
  typeof error === "object" && error !== null && (error as { name?: unknown }).name === name;

const detailOf = (error: unknown): string => (error instanceof Error && error.message ? error.message : String(error));

/** The file's mods this device lacks; none when the installed list can't be read. */
async function missingModsOf(file: SaveFile): Promise<readonly SavedPack[]> {
  const listed = parseSavedPacks(file.packs) ?? [];
  if (listed.length === 0) return [];
  try {
    const [{ installedIn }, { sharedPackStore }] = await Promise.all([
      import("../save-data/missing-mods.js"),
      import("../../packs/active-packs.js"),
    ]);
    const installed = await installedIn(sharedPackStore());
    return installed ? listed.filter((pack) => !installed.has(pack.id)) : [];
  } catch {
    return [];
  }
}

/** Why a replace did not go through; each is worded by the page. */
export type ReplaceFailure = ReplaceSaveDataFailure;

/** Syncs and counts what a replace would delete (`save-data/replace-save-data.ts`). */
export type ReplaceWouldDelete = (file: SaveFile) => Promise<
  | {
      readonly ok: true;
      readonly games: number;
      readonly campaigns: number;
      readonly decks: number;
      readonly shown: string;
    }
  | { readonly ok: false; readonly reason: ReplaceFailure }
>;

/** Puts the file's saves in place of the account's, which must still be what was `shown`. */
export type ReplaceSaveData = (
  file: SaveFile,
  shown: string,
) => Promise<
  | {
      readonly ok: true;
      readonly games: number;
      readonly campaigns: number;
      readonly decks: number;
      readonly copiesSkipped: number;
      readonly uploaded: boolean;
    }
  | { readonly ok: false; readonly reason: ReplaceFailure }
>;

const REPLACE_FAILURES = {
  offline: "account.data.replace.offline",
  busy: "account.data.replace.busy",
  "game-open": "account.data.replace.gameOpen",
  "unknown-pages": "account.data.replace.unknownPages",
  "saves-changed": "account.data.replace.savesChanged",
  "too-large": "account.data.replace.tooLarge",
  storage: "account.data.replace.storage",
  "recovery-pending": "account.data.replace.recoveryPending",
  empty: "account.data.replace.empty",
  failed: "account.data.replace.failed",
  newer: "account.data.replace.newer",
} as const;

export interface AccountReplacing {
  readonly replaceWouldDelete?: ReplaceWouldDelete;
  readonly replaceSaveData?: ReplaceSaveData;
}

export class AccountDataFlow {
  readonly #store: AccountStore;
  readonly #replacing: AccountReplacing;
  /** One more for each add or count begun or left: a left one writes and shows nothing when its turn comes. */
  #attempt = 0;

  constructor(store: AccountStore, replacing: AccountReplacing = {}) {
    this.#store = store;
    this.#replacing = replacing;
  }

  get #data() {
    return this.#store.st.data;
  }

  #changed(): void {
    this.#store.changed();
  }

  /** Once writing, an add or a replace can't be left or cancelled: some of it may be written already. */
  get locked(): boolean {
    return this.#data.writing;
  }

  /** Focus moves with the step: each one draws other controls. */
  #land(focus: readonly string[], reveal = false): void {
    this.#data.landing = { focus, reveal };
  }

  /** Back or Escape: the checklist or the question, then the preview, closes. False when none is up. */
  stepBack(): boolean {
    const importing = this.#data.importing;
    if (!importing) return false;
    if (this.locked) return true;
    // Still waiting for sync to let go, or counting: nothing was written, and nothing will be.
    if (this.#data.busy === "add" || this.#data.busy === "replace") {
      this.#attempt++;
      this.#data.busy = null;
    }
    this.#data.status = null;
    if (importing.step !== "preview") {
      importing.step = "preview";
      this.#land(["import-all"]);
    } else {
      this.#data.importing = null;
      this.#land(["data-import"]);
    }
    this.#changed();
    return true;
  }

  /** Syncs first when a link is on, so the file holds the other devices' saves too; a failed sync still exports. */
  async export(): Promise<void> {
    const data = this.#data;
    if (data.busy) return;
    data.busy = "export";
    data.missingMods = [];
    const held = data.held;
    data.held = null;
    data.status = { tone: "info", text: t(held ? "account.existing.backingUp" : "account.data.syncing") };
    this.#changed();
    let unsynced = held?.unsynced ?? false;
    if (!held) {
      try {
        const { syncService } = await import("../../sync/sync-wiring.js");
        const sync = syncService();
        // Null: the run was skipped (another tab holds the lock), so nothing was brought in.
        if (sync.isOn()) unsynced = !(await sync.syncNow())?.ok;
      } catch {
        unsynced = true;
      }
      data.status = { tone: "info", text: t("account.existing.backingUp") };
      this.#changed();
    }
    const { file, error } = await writeBackupFile(held?.file ?? null);
    data.busy = null;
    if (file && errorNamed(error, "NotAllowedError")) {
      // The share sheet wants a fresh press, and the sync used this one up.
      data.held = { file, unsynced };
      data.status = { tone: "info", text: t("account.data.exportReady") };
    } else if (isCancelledShare(error)) data.status = null;
    else {
      const said = exportStatusOf(error, file);
      data.status =
        unsynced && error === undefined
          ? { tone: said.tone, text: `${said.text} ${t("account.data.notSynced")}` }
          : said;
    }
    this.#changed();
    // The backup's sync may have brought saves in: the question says what is there now.
    if (data.importing?.step === "replace") await this.#count(data.importing);
  }

  /** The picker opens on this very press (no await before it), as browsers require. */
  async pick(): Promise<void> {
    const data = this.#data;
    if (data.busy) return;
    data.busy = "pick";
    data.status = null;
    data.missingMods = [];
    const picking = pickSaveFile();
    this.#changed();
    try {
      const picked = await picking;
      if (picked?.ok) {
        data.importing = await this.#read(picked.file);
        this.#land(["import-all"]);
      } else if (picked) data.status = badFileStatusOf(picked.error);
    } catch (error) {
      data.status = { tone: "error", text: t("account.data.readFailed", { detail: detailOf(error) }) };
    }
    data.busy = null;
    this.#changed();
  }

  async #read(file: SaveFile): Promise<AccountImportState> {
    const [{ gamesToAdd, savesHere }, { describeGameMeta }] = await Promise.all([
      import("../../save-data/add-save-data.js"),
      import("../../sync/sync-wiring.js"),
    ]);
    const listed = await gamesToAdd(file);
    const games = listed.map(({ game, here }) => ({
      id: game.id as string,
      name: describeGameMeta(game),
      result:
        game.status === "incompatible"
          ? ("unfinished" as const)
          : resultOf(game as unknown as Parameters<typeof resultOf>[0]),
      updatedAt: Number(game.updatedAt ?? 0),
      here,
    }));
    const { games: count, campaigns, decks } = saveFileSummaryOf(file);
    return {
      file,
      inFile: { games: count, campaigns, decks },
      here: await savesHere(),
      games,
      step: "preview",
      asked: null,
      picked: new Set(games.filter((game) => !game.here).map((game) => game.id)),
    };
  }

  choose(choice: ImportChoiceKey): void {
    const importing = this.#data.importing;
    if (!importing || this.#data.busy) return;
    switch (choice) {
      case "all":
        return void this.#add(async () => (await import("../../save-data/add-save-data.js")).ADD_ALL);
      case "games": {
        importing.step = "pick";
        this.#data.status = null;
        const first = importing.games.find((game) => !game.here);
        this.#land([...(first ? [`pick:${first.id}`] : []), "pick-add"]);
        return this.#changed();
      }
      case "replace": {
        const { games, campaigns, decks } = importing.inFile;
        // An empty file would only delete.
        if (games + campaigns + decks === 0) return;
        return void this.#askReplace();
      }
      case "cancel":
        this.#data.importing = null;
        this.#data.status = null;
        this.#land(["data-import"]);
        return this.#changed();
    }
  }

  toggle(id: string): void {
    const importing = this.#data.importing;
    if (!importing || this.#data.busy) return;
    if (!importing.games.some((game) => game.id === id && !game.here)) return;
    const picked = new Set(importing.picked);
    if (!picked.delete(id)) picked.add(id);
    importing.picked = picked;
    this.#changed();
  }

  pickAll(all: boolean): void {
    const importing = this.#data.importing;
    if (!importing || this.#data.busy) return;
    importing.picked = new Set(all ? importing.games.filter((game) => !game.here).map((game) => game.id) : []);
    this.#changed();
  }

  addPicked(): void {
    const importing = this.#data.importing;
    if (!importing || this.#data.busy || importing.picked.size === 0) return;
    const games = new Set(importing.picked);
    void this.#add(async () => ({ games, rest: false }));
  }

  async #add(choiceOf: () => Promise<AddChoice>): Promise<void> {
    const data = this.#data;
    const importing = data.importing;
    if (!importing || data.busy) return;
    const attempt = ++this.#attempt;
    const left = (): boolean => attempt !== this.#attempt;
    data.busy = "add";
    data.status = { tone: "info", text: t("account.data.adding") };
    this.#changed();
    try {
      const [{ addSaveData }, { syncService, rereadSavedData }, choice] = await Promise.all([
        import("../../save-data/add-save-data.js"),
        import("../../sync/sync-wiring.js"),
        choiceOf(),
      ]);
      try {
        const outcome = await syncService().whileSyncPaused(async () => {
          if (left()) return null;
          data.writing = true;
          return addSaveData(importing.file, choice);
        });
        if (!outcome) return;
        data.missingMods = await missingModsOf(importing.file);
        data.importing = null;
        data.status = { tone: "ok", text: addedLine(outcome) };
        this.#land(["data-import"], true);
      } finally {
        // Also after a failure half way: what did go in is read again and pushed.
        if (!left() && data.writing) {
          rereadSavedData();
          notifySaveDataChanged("game");
        }
      }
    } catch (error) {
      if (left()) return;
      const { SyncLockRefused } = await import("../../sync/sync-service.js");
      const text =
        error instanceof SyncLockRefused
          ? t("account.data.syncBusy")
          : errorNamed(error, "QuotaExceededError")
            ? t("account.data.storageFull")
            : t("account.data.addFailed", { detail: detailOf(error) });
      data.status = { tone: "error", text };
    }
    data.writing = false;
    data.busy = null;
    this.#changed();
  }

  /** The question is asked only about what the account holds after a sync, so the counts are what goes. */
  async #askReplace(): Promise<void> {
    const data = this.#data;
    const importing = data.importing;
    if (!importing || data.busy) return;
    data.status = { tone: "info", text: t("account.data.replace.checking") };
    const failure = await this.#count(importing);
    if (failure === undefined) return;
    if (failure === null) {
      importing.step = "replace";
      data.status = null;
      this.#land(["replace-cancel"]);
    } else this.#refused(failure);
    this.#changed();
  }

  /**
   * Counts what a replace would delete into `importing.asked`. Null when it did, why not otherwise; undefined when the
   * player left meanwhile.
   */
  async #count(importing: AccountImportState): Promise<ReplaceFailure | null | undefined> {
    const data = this.#data;
    const attempt = ++this.#attempt;
    data.busy = "replace";
    this.#changed();
    let failure: ReplaceFailure | null = "failed";
    try {
      const counted = await this.#replacing.replaceWouldDelete?.(importing.file);
      if (attempt !== this.#attempt) return undefined;
      if (counted?.ok) {
        const { games, campaigns, decks, shown } = counted;
        importing.asked = { deletes: { games, campaigns, decks }, shown };
        failure = null;
      } else if (counted) failure = counted.reason;
    } catch {
      if (attempt !== this.#attempt) return undefined;
    }
    data.busy = null;
    this.#changed();
    return failure;
  }

  /** Words a refusal. After one that left saves to restore there is nothing more to choose: the file is let go. */
  #refused(failure: ReplaceFailure): void {
    this.#data.status = { tone: "error", text: t(REPLACE_FAILURES[failure]) };
    if (failure !== "recovery-pending") return;
    this.#data.importing = null;
    this.#land(["data-import"], true);
  }

  /** The question's "Replace everything". A failure leaves the question up, asked again if the saves moved on. */
  async replace(): Promise<void> {
    const data = this.#data;
    const importing = data.importing;
    if (!importing || importing.step !== "replace" || !importing.asked || data.busy) return;
    data.busy = "replace";
    data.writing = true;
    data.status = { tone: "info", text: t("account.data.replace.working") };
    this.#changed();
    let failure: ReplaceFailure = "failed";
    try {
      const outcome = await this.#replacing.replaceSaveData?.(importing.file, importing.asked.shown);
      if (outcome?.ok) {
        data.missingMods = await missingModsOf(importing.file);
        data.importing = null;
        data.status = { tone: "ok", text: replacedLine(outcome) };
        this.#land(["data-import"], true);
      } else if (outcome) failure = outcome.reason;
    } catch {
      // Worded as "failed".
    }
    data.writing = false;
    data.busy = null;
    if (data.importing) {
      // New numbers before the player presses again.
      if (failure === "saves-changed") {
        const again = await this.#count(importing);
        // The player left while it counted: the screen they are on says nothing of it.
        if (again === undefined) return;
        failure = again ?? failure;
      }
      this.#refused(failure);
    }
    this.#changed();
  }
}
