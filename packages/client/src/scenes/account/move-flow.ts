/**
 * "Move to another account" (issue #1159), off `AccountFlow`: reads the parcel's state when the page's account changes,
 * keeps what is picked and makes one service call per press. The service is loaded when first needed.
 */
import type {
  AccountMoveController,
  MoveFailure,
  MoveSelection,
  UnsyncedSave,
} from "../../account-move/account-move.types.js";
import type { AccountEventDetail } from "../../components/account/shared/account-events.types.js";
import { accountController, type AccountStore } from "../../shared/stores/account.store.js";
import type { AccountStatus } from "../../shared/stores/account.store.types.js";
import { noMoveFilters } from "../../shared/stores/account-move.state.js";
import { exportStatusOf } from "../../view/save-data-model.js";
import { dayBefore } from "../past-games/past-games-removal.js";
import { writeBackupFile } from "./backup-file.js";
import { itemKey, mayBeLastCopy, moveFailureText, pickedItems, shownItems } from "./move-model.js";

export type MoveEvent = Extract<AccountEventDetail, { type: "move" | `move-${string}` }>;

export interface AccountMoveFlowDeps {
  readonly service: () => Promise<AccountMoveController>;
  /** A game's name from its setup; tests pass none. */
  readonly nameOf?: (meta: unknown) => Promise<string | null>;
}

/** What to call a save that isn't in the cloud copy, when there is a name for it. */
const nameOf = (move: AccountStore["st"]["data"]["move"], save: UnsyncedSave | undefined): string | undefined =>
  save?.name ?? (save ? move.names.get(save.id) : undefined);

const STEP_FOCUS = {
  pick: ["move:select-all", "move:back"],
  review: ["move:back"],
  closed: ["move:open", "move:deliver", "move:remove", "move:keep", "move:cancel"],
} as const;

export class AccountMoveFlow {
  readonly #store: AccountStore;
  readonly #deps: AccountMoveFlowDeps | undefined;
  /** The read whose answer counts. */
  #read = 0;

  /** How the page runs what ends the account's session here (`AccountFlow.#end`). */
  readonly #end: (action: () => Promise<void>) => Promise<void>;

  constructor(store: AccountStore, end: (action: () => Promise<void>) => Promise<void>, deps?: AccountMoveFlowDeps) {
    this.#end = end;
    this.#store = store;
    this.#deps = deps;
  }

  get #st() {
    return this.#store.st.data.move;
  }

  /** Called after every draw: reads the state again when the page's status or account changed. */
  follow(status: AccountStatus): void {
    if (!this.#deps) return;
    const key = status.kind === "signed-in" ? `signed-in:${status.accountId}` : status.kind;
    const st = this.#st;
    if (st.readFor === key) return;
    const swapped = st.readFor !== null;
    st.readFor = key;
    if (swapped) {
      st.step = null;
      st.items = null;
      st.picked = new Set();
      st.status = null;
      st.confirmRemove = false;
      st.confirmDrop = null;
      st.state = null;
    }
    void this.#refresh().then(() => {
      // The page changed account under a move: its panel is drawn anew, so the focus goes back to it.
      if (!swapped || st.readFor !== key || !st.state || st.state.phase === "none") return;
      this.#land("closed");
      this.#store.changed();
    });
  }

  async #refresh(): Promise<void> {
    const read = ++this.#read;
    const st = this.#st;
    try {
      const service = await this.#deps!.service();
      const state = await service.state();
      if (read !== this.#read) return;
      // Names for the report's games, which the state gives only by id.
      if (state.phase !== "none" && (state.report?.kept.length ?? 0) > 0) await this.#load(service);
      if (read !== this.#read) return;
      st.state = state;
    } catch {
      // Unknown: nothing of the feature is drawn.
      if (read !== this.#read) return;
      st.state = null;
    }
    this.#store.changed();
  }

  async #load(service: AccountMoveController): Promise<void> {
    const items = await service.movableItems();
    const names = new Map<string, string>();
    for (const item of items) {
      if (item.kind !== "game") continue;
      const name = await this.#deps?.nameOf?.(item.save);
      if (name) names.set(item.id, name);
    }
    this.#st.items = items;
    this.#st.names = names;
  }

  #land(step: keyof typeof STEP_FOCUS): void {
    this.#store.st.data.landing = { focus: STEP_FOCUS[step], reveal: "move" };
  }

  /** Back, B or Escape: the review goes to the checklist, the checklist closes. */
  stepBack(): boolean {
    const st = this.#st;
    if (st.confirmRemove || st.confirmDrop) {
      st.confirmRemove = false;
      st.confirmDrop = null;
    } else if (st.step === null) return false;
    // Once the saves are being set aside, it can't be left.
    else if (st.busy === "start") return true;
    else {
      st.step = st.step === "review" ? "pick" : null;
      st.status = null;
      this.#land(st.step ?? "closed");
    }
    this.#store.changed();
    return true;
  }

  /** The answer to "Remove the moved games?". */
  answerRemove(ok: boolean): void {
    // The backup is still being written: the question waits for it.
    if (ok && this.#st.busy) return;
    this.#st.confirmRemove = false;
    this.#store.changed();
    if (ok) void this.#act("remove", (service) => service.removeMoved());
  }

  /** The answer to "Drop what was set aside?". */
  answerDrop(ok: boolean): void {
    const action = this.#st.confirmDrop;
    // As above.
    if (ok && this.#st.busy) return;
    this.#st.confirmDrop = null;
    this.#store.changed();
    if (ok && action) this.#drop(action);
  }

  #drop(action: "cancel" | "keep"): void {
    void this.#act(action, (service) => (action === "keep" ? service.keepBoth() : service.cancel()));
  }

  heard(detail: MoveEvent): void {
    const st = this.#st;
    const changed = (): void => this.#store.changed();
    switch (detail.type) {
      case "move-toggle": {
        const picked = new Set(st.picked);
        if (!picked.delete(detail.key)) picked.add(detail.key);
        st.picked = picked;
        return changed();
      }
      case "move-filter": {
        const group = detail.group === "platform" ? "platforms" : "devices";
        const chosen = new Set(st.filters[group]);
        if (!chosen.delete(detail.value)) chosen.add(detail.value);
        st.filters = { ...st.filters, [group]: chosen };
        return changed();
      }
      case "move-older": {
        const on = st.filters.older !== detail.days;
        st.filters = {
          ...st.filters,
          older: on ? detail.days : null,
          from: "",
          to: on ? dayBefore(Date.now(), detail.days) : "",
        };
        return changed();
      }
      case "move-day":
        st.filters = { ...st.filters, [detail.edge]: detail.day, older: null };
        return changed();
    }
    switch (detail.action) {
      case "back":
        return void this.stepBack();
      case "open":
        return void this.#open();
      case "select-all": {
        st.picked = new Set([...st.picked, ...shownItems(st).map(itemKey)]);
        return changed();
      }
      case "select-none":
        st.picked = new Set();
        return changed();
      case "next":
        if (pickedItems(st).length === 0) return;
        st.step = "review";
        st.status = null;
        this.#land("review");
        return changed();
      case "backup":
        return void this.#backup();
      case "start":
        return void this.#start();
      case "deliver":
        return void this.#act("deliver", (service) => service.deliver());
      case "remove":
        st.confirmRemove = true;
        // An earlier step's words are not this question's.
        st.status = null;
        return changed();
      case "keep":
      case "cancel":
        // Never dropped on one press when the parcel may hold the last copy of something.
        if (mayBeLastCopy(st.state)) {
          st.confirmDrop = detail.action;
          st.status = null;
          return changed();
        }
        return this.#drop(detail.action);
    }
  }

  async #open(): Promise<void> {
    const st = this.#st;
    if (st.busy || !this.#deps) return;
    st.step = "pick";
    st.items = null;
    st.picked = new Set();
    st.filters = noMoveFilters();
    st.status = null;
    st.busy = "load";
    this.#store.changed();
    try {
      await this.#load(await this.#deps.service());
    } catch {
      st.status = { tone: "error", text: moveFailureText("storage") };
    }
    st.busy = null;
    if (st.step === "pick") this.#land("pick");
    this.#store.changed();
  }

  async #backup(): Promise<void> {
    const st = this.#st;
    if (st.busy) return;
    st.busy = "backup";
    st.status = null;
    this.#store.changed();
    const { file, error } = await writeBackupFile();
    st.busy = null;
    st.status = exportStatusOf(error, file);
    this.#store.changed();
  }

  /** Sets the picked saves aside, then signs out keeping this device's saves. */
  async #start(): Promise<void> {
    const st = this.#st;
    const picked = pickedItems(st);
    const ids = (kind: "game" | "campaign" | "deck") =>
      picked.filter((item) => item.kind === kind).map((item) => item.id);
    const selection: MoveSelection = { games: ids("game"), campaigns: ids("campaign"), decks: ids("deck") };
    const done = await this.#act("start", (service) => service.start(selection));
    if (!done) return;
    st.step = null;
    this.#land("closed");
    this.#store.changed();
    const controller = accountController();
    if (controller) await this.#end(() => controller.signOut(true));
  }

  /** One service call: busy while it runs, its failure in words, and the state read again. True when it worked. */
  async #act(
    busy: NonNullable<AccountStore["st"]["data"]["move"]["busy"]>,
    call: (
      service: AccountMoveController,
    ) => Promise<
      { readonly ok: true } | { readonly ok: false; readonly reason: MoveFailure; readonly unsynced?: UnsyncedSave }
    >,
  ): Promise<boolean> {
    const st = this.#st;
    if (st.busy || !this.#deps) return false;
    st.busy = busy;
    st.status = null;
    this.#store.changed();
    let ok = false;
    try {
      const result = await call(await this.#deps.service());
      ok = result.ok;
      if (!result.ok) st.status = { tone: "error", text: moveFailureText(result.reason, nameOf(st, result.unsynced)) };
    } catch {
      st.status = { tone: "error", text: moveFailureText("sync-failed") };
    }
    await this.#refresh();
    st.busy = null;
    if (busy !== "start") this.#land("closed");
    this.#store.changed();
    return ok;
  }
}
