/**
 * "Your data" on the Account page (issue #1159): export, and import a save file beside what is here. Adding never
 * replaces or removes a save (`save-data/add-save-data.ts`). Sync and the adding code are imported on first use.
 */
import { pickSaveFile } from "../../save-data/file-transfer.js";
import type { AddChoice } from "../../save-data/add-save-data.js";
import { saveFileSummaryOf, type SaveFile } from "../../save-data/save-file.js";
import { notifySaveDataChanged } from "../../sync/save-data-changed.js";
import { t } from "../../i18n/translate.js";
import type { AccountImportState } from "../../shared/stores/account-data.state.js";
import type { AccountStore } from "../../shared/stores/account.store.js";
import { badFileStatusOf, exportStatusOf, isCancelledShare } from "../../view/save-data-model.js";
import { resultOf } from "../../view/past-games-model.js";
import type { ImportChoiceKey } from "../../components/account/shared/account-models.types.js";
import { writeBackupFile } from "./backup-file.js";
import { addedLine } from "./data-model.js";

const errorNamed = (error: unknown, name: string): boolean =>
  typeof error === "object" && error !== null && (error as { name?: unknown }).name === name;

const detailOf = (error: unknown): string => (error instanceof Error && error.message ? error.message : String(error));

export class AccountDataFlow {
  readonly #store: AccountStore;

  constructor(store: AccountStore) {
    this.#store = store;
  }

  get #data() {
    return this.#store.st.data;
  }

  #changed(): void {
    this.#store.changed();
  }

  /** Adding can't be left or cancelled: some of it may be written already. */
  get adding(): boolean {
    return this.#data.busy === "add";
  }

  /** Back or Escape: the checklist, then the preview, closes. False when neither is up. */
  stepBack(): boolean {
    const importing = this.#data.importing;
    if (!importing) return false;
    if (this.adding) return true;
    this.#data.status = null;
    if (importing.step === "pick") importing.step = "preview";
    else this.#data.importing = null;
    this.#changed();
    return true;
  }

  /** Syncs first when a link is on, so the file holds the other devices' saves too; a failed sync still exports. */
  async export(): Promise<void> {
    const data = this.#data;
    if (data.busy) return;
    data.busy = "export";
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
  }

  /** The picker opens on this very press (no await before it), as browsers require. */
  async pick(): Promise<void> {
    const data = this.#data;
    if (data.busy) return;
    data.busy = "pick";
    data.status = null;
    const picking = pickSaveFile();
    this.#changed();
    try {
      const picked = await picking;
      if (picked?.ok) data.importing = await this.#read(picked.file);
      else if (picked) data.status = badFileStatusOf(picked.error);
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
      picked: new Set(games.filter((game) => !game.here).map((game) => game.id)),
    };
  }

  choose(choice: ImportChoiceKey): void {
    const importing = this.#data.importing;
    if (!importing || this.#data.busy) return;
    switch (choice) {
      case "all":
        return void this.#add(async () => (await import("../../save-data/add-save-data.js")).ADD_ALL);
      case "games":
        importing.step = "pick";
        this.#data.status = null;
        return this.#changed();
      case "cancel":
        this.#data.importing = null;
        this.#data.status = null;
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
    data.busy = "add";
    data.status = { tone: "info", text: t("account.data.adding") };
    this.#changed();
    try {
      const [{ addSaveData }, { syncService, rereadSavedData }, choice] = await Promise.all([
        import("../../save-data/add-save-data.js"),
        import("../../sync/sync-wiring.js"),
        choiceOf(),
      ]);
      let started = false;
      try {
        const outcome = await syncService().whileSyncPaused(() => {
          started = true;
          return addSaveData(importing.file, choice);
        });
        data.importing = null;
        data.status = { tone: "ok", text: addedLine(outcome) };
      } finally {
        // Also after a failure half way: what did go in is read again and pushed.
        if (started) {
          rereadSavedData();
          notifySaveDataChanged("game");
        }
      }
    } catch (error) {
      const { SyncLockRefused } = await import("../../sync/sync-service.js");
      const text =
        error instanceof SyncLockRefused
          ? t("account.data.syncBusy")
          : errorNamed(error, "QuotaExceededError")
            ? t("account.data.storageFull")
            : t("account.data.addFailed", { detail: detailOf(error) });
      data.status = { tone: "error", text };
    }
    data.busy = null;
    this.#changed();
  }
}
