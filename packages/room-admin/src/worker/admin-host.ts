/**
 * Everything the panel does that isn't drawing: who is signed in, what the server says, how often it is asked, the
 * search, the checks on a form and every word of each page. `admin.worker.ts` runs one off the main thread; the tests
 * (and `@mc/room-server`'s, against a real admin port) run one directly.
 *
 * It keeps the last answers, so going to another page (or opening the panel again: `kept-answers.ts`) draws at once and
 * is then brought up to date. Only the parts of the snapshot that changed are posted, so a poll that brings nothing new
 * redraws nothing.
 */
import type { RoomBlockScope } from "@mc/sync-worker/room-access-protocol";
import {
  cleanRoomName,
  MAX_ROOM_NAME_LENGTH,
  MAX_ROOM_PASSWORD_LENGTH,
  normalizeRoomPassword,
  roomPasswordUsable,
} from "@mc/sync-worker/room-protocol";
import { type RoomPicture, roomBrandingOf } from "@mc/sync-worker/room-branding";
import type {
  AdminBackupsChange,
  AdminBlock,
  AdminChatLine,
  AdminLogEntry,
  AdminMe,
  AdminOverview,
  AdminRole,
  AdminRoom,
  AdminRoomChange,
  AdminRoomLimit,
  AdminSettings,
  AdminServerName,
  AdminSettingsChange,
  AdminStorage,
  AdminStoreMod,
  AdminUser,
} from "../api/admin-api.types.js";
import { type Language, textOf } from "../i18n/index.js";
import {
  type AdminCommand,
  type AdminSnapshot,
  type AdminUpdate,
  type DialogView,
  FIRST_SNAPSHOT,
  type FormState,
  type PageView,
  type PeopleFilter,
  ROOM_LIMIT_KEYS,
  type RoomRulesSave,
  SETUP_STEPS,
  type SetupStep,
  type StorageWork,
} from "../protocol/admin-protocol.js";
import { cleanWelcome, MAX_WELCOME_LENGTH } from "@mc/sync-worker/room-content-protocol";
import type { Route } from "../shared/route.js";
import { AdminApi, type Fetch, NoAnswer, Refusal } from "./admin-api.js";
import { type Format, formatOf } from "./format.js";
import type { AnswerKeeper, KeptAnswers } from "./kept-answers.js";
import { browserDrawing, PictureRefused, type PictureDrawing, preparePicture } from "./picture-prepare.js";
import { adminsView } from "./views/admins-views.js";
import { contentView } from "./views/content-views.js";
import { type Asked, dialogView } from "./views/dialog-view.js";
import { overviewView, peopleView, roomsView, roomView } from "./views/page-views.js";
import { type AddressTestState, networkView } from "./views/network-views.js";
import { storageView } from "./views/storage-views.js";
import { settingsView, setupView } from "./views/settings-views.js";

export const POLL_MS = 5_000;
/** A question asked again with more rooms takes no yes for so long: the second click of a double click is not one. */
export const REREAD_MS = 1_000;
/** The longest wait between tries while the server isn't answering. */
export const SLOWEST_POLL_MS = 60_000;
/** The server's own limits (`@mc/room-server`'s `passwords.ts`), checked here first to save a round trip. */
const PASSWORD_LENGTH = { min: 12, max: 128 };

/** The server's own rule for an admin's name (`@mc/room-server`'s `store.ts`), once trimmed and lower cased. */
const USER_NAME_PATTERN = /^[a-z0-9][a-z0-9._-]{1,31}$/;

/** The dialogs only an owner may have open; your own password is anyone's. */
const ADMIN_QUESTIONS: ReadonlySet<Asked["kind"]> = new Set([
  "add-user",
  "reset-user",
  "remove-user",
  "turn-off-user",
  "secret",
  "restore",
]);

/** Names a question; never by a one-time password, which only the dialog shows. */
function keyOf(question: Asked): string {
  switch (question.kind) {
    case "restore":
      return `restore ${question.restore.id} ${question.again ?? 0}`;
    case "close":
      return `close ${question.room}`;
    case "remove":
      return `remove ${question.room} ${question.person}`;
    case "add-user":
    case "own-password":
      return question.kind;
    default:
      return `${question.kind} ${question.name}`;
  }
}

/** How a form is sent: what to say once it was taken, and which switch it came from. */
interface SendHow {
  readonly done?: string;
  readonly keepError?: boolean;
  readonly field?:
    | "liveList"
    | "proxy"
    | "findable"
    | "checkUpdates"
    | "roomRules"
    | "dailyBackup"
    | "keepBackups"
    | "welcome"
    | "modRule"
    | "chosenMods"
    | null;
}

export interface AdminHostDeps {
  readonly fetch: Fetch;
  readonly post: (update: AdminUpdate) => void;
  /** Where the last answers wait for the next visit; without one, nothing is kept. */
  readonly keeper?: AnswerKeeper;
  readonly now?: () => number;
  /** How a picture is read and drawn again; the browser's own where not given. */
  readonly drawing?: PictureDrawing;
}

/** The one switch a change is about, when it is only that. */
function switched(
  change: AdminSettingsChange,
): "liveList" | "proxy" | "findable" | "checkUpdates" | "modRule" | "roomRules" | undefined {
  const keys = Object.keys(change);
  if (keys.length !== 1) return undefined;
  return keys[0] === "liveList" ||
    keys[0] === "proxy" ||
    keys[0] === "findable" ||
    keys[0] === "checkUpdates" ||
    keys[0] === "modRule"
    ? keys[0]
    : keys[0] === "roomsNeedPassword"
      ? "roomRules"
      : undefined;
}

export class AdminHost {
  readonly #api: AdminApi;
  readonly #post: (update: AdminUpdate) => void;
  readonly #keeper: AnswerKeeper | undefined;
  readonly #drawing: PictureDrawing;
  #kept: Promise<KeptAnswers | null> | undefined;
  #shown: AdminSnapshot = FIRST_SNAPSHOT;
  #format: Format = formatOf("en", textOf("en"));
  #route: Route = { page: "overview" };
  #visible = true;
  #query = "";
  #filter: PeopleFilter = "all";
  #user: AdminMe | null = null;
  #overview: AdminOverview | null = null;
  #rooms: readonly AdminRoom[] | null = null;
  #log: readonly AdminLogEntry[] | null = null;
  #users: readonly AdminUser[] | null = null;
  /** What the rows' buttons asked for, one after the other, and the request on its way. */
  #queued = Promise.resolve();
  readonly #asked = new Map<string, symbol>();
  /** How many of them wait for their turn. */
  #waiting = 0;
  /** Counts the sign-outs. */
  #session = 0;
  #sending = Promise.resolve();
  /** The picture on its way, ended by whoever signs out. */
  #uploading: AbortController | null = null;
  /** What was said in the room last opened. Like the blocks, never kept for the next visit. */
  #chat: { readonly room: string; readonly lines: readonly AdminChatLine[] } | null = null;
  #blocks: readonly AdminBlock[] | null = null;
  #question: Asked | null = null;
  /** Until when a question that was just asked again takes no yes. */
  #rereadUntil = 0;
  readonly #now: () => number;
  /** A backup that was read while another question was open: it is asked about once that one is answered. */
  #heldRestore: Extract<Asked, { kind: "restore" }> | null = null;
  /** Never kept for the next visit: the players' password is in them. */
  #settings: AdminSettings | null = null;
  /** What the server stores, once the content page has asked. */
  #storage: AdminStorage | null = null;
  #storageFailed = false;
  /** The backup being made or read, ended by leaving the page. */
  #storing: AbortController | null = null;
  /** What is in the mod store: null until it was asked for, "away" while the server can't read it. */
  #mods: readonly AdminStoreMod[] | "away" | null = null;
  #askingMods = false;
  #modQuery = "";
  #step: SetupStep = SETUP_STEPS[0];
  /** What the address test came to, for the address it was started on; gone with the page, or the address. */
  #test: AddressTestState | null = null;
  /** The test under way: ended, and so its answer unwanted, by leaving the page or changing the address. */
  #testing: AbortController | null = null;
  /** `#rooms` is what was kept from the last visit: a room missing from it may be newer, not closed. */
  #recalled = false;
  #failures = 0;
  /** Somebody did something the server has not heard of: the next refresh counts as their use of the session. */
  #used = false;
  /** A sign-out is on its way. */
  #leaving = false;
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** The refresh under way; replaced, and so ended, by whatever makes its answer stale. */
  #asking: AbortController | null = null;

  constructor({ fetch, post, keeper, now = Date.now, drawing }: AdminHostDeps) {
    this.#keeper = keeper;
    this.#drawing = drawing ?? browserDrawing();
    this.#now = now;
    this.#api = new AdminApi(fetch, now);
    this.#post = post;
  }

  /** Does what the page asked. Resolves once it is done, which only the tests wait for. */
  async handle(command: AdminCommand): Promise<void> {
    if (command.type !== "visible" || command.visible) {
      this.#used = true;
      this.#api.unattended = false;
    }
    switch (command.type) {
      case "start":
        this.#speak(command.language);
        this.#route = command.route;
        this.#visible = command.visible;
        this.#kept = this.#keeper?.read();
        return this.#refresh();
      case "route":
        // What became of a picture waits for the page that says it, and goes when that page does.
        if (this.#route.page === "settings") this.#show({ pictured: null });
        this.#route = command.route;
        if (command.route.page !== "network") this.#cancelTest();
        if (command.route.page !== "content") this.#stopStoring();
        if (command.route.page !== "content") {
          this.#modQuery = "";
          this.#storageFailed = false;
        }
        // A one-time password is shown only once: only its own Done puts it away, never a step back or a nav link.
        if (this.#question?.kind !== "secret") this.#ask(null);
        this.#clearForm();
        this.#draw();
        return this.#refresh();
      case "visible":
        this.#visible = command.visible;
        if (command.visible) return this.#refresh();
        this.#rest();
        return;
      case "find-people":
        this.#query = command.query;
        this.#filter = command.filter;
        this.#draw();
        return;
      case "ask":
        // A restore on its way can't be called back, so its question stays until the server has answered.
        if (this.#question?.kind === "restore" && this.#shown.form.busy) return;
        this.#clearForm();
        this.#ask(command.question);
        return;
      case "confirm":
        if (command.about !== undefined && command.about !== this.#shown.dialog?.key) return;
        if (this.#now() < this.#rereadUntil) return;
        return this.#confirm(command.block, command.values ?? {});
      case "change-user":
        return this.#queue(`user ${command.name} ${JSON.stringify(command.change)}`, () =>
          this.#api.changeUser(command.name, command.change),
        );
      case "remove-line":
        return this.#queue(`line ${command.room} ${JSON.stringify(command.line)}`, () =>
          this.#api.removeChatLine(command.room, command.line),
        );
      case "change-room":
        return this.#changeRoom(command.room, command.change);
      case "unblock":
        return this.#queue(`unblock ${command.id}`, () => this.#api.unblock(command.id));
      case "sign-in":
        return this.#signIn(command.name, command.password);
      case "choose-password":
        return this.#choosePassword(command.next, command.again);
      case "save-settings":
        return this.#saveSettings(command.change);
      case "save-room-rules":
        return this.#saveRoomRules(command.rules);
      case "save-welcome":
        return this.#saveWelcome(command.text);
      case "find-mods":
        this.#modQuery = command.query;
        this.#draw();
        return;
      case "choose-mod":
        return this.#chooseMod(command.id, command.on);
      case "test-address":
        return this.#testAddress();
      case "set-picture":
        return this.#changePicture(command.picture, command.file);
      case "remove-picture":
        return this.#changePicture(command.picture, null);
      case "back-up":
        return this.#store("back-up", async (signal) => {
          await this.#api.backUp(signal);
          return this.#format.text.content.backedUp;
        });
      case "daily-backup":
        return this.#changeBackups({ daily: command.on }, "dailyBackup");
      case "keep-backups":
        return this.#keepBackups(command.keep);
      case "restore-file":
        return this.#readRestore(command.file);
      case "setup-back":
        this.#clearForm();
        this.#goToStep(-1);
        this.#draw();
        return;
      case "finish-setup":
        return this.#finishSetup();
      case "sign-out":
        return this.#signOut();
    }
  }

  /** Stops asking the server anything. */
  dispose(): void {
    this.#cancelTest();
    this.#rest();
  }

  #speak(language: Language): void {
    this.#format = formatOf(language, textOf(language));
  }

  /** Posts the parts of `patch` that say something new. */
  #show(patch: Partial<AdminSnapshot>): void {
    const news = Object.fromEntries(
      Object.entries(patch).filter(
        ([key, value]) => JSON.stringify(value) !== JSON.stringify(this.#shown[key as keyof AdminSnapshot]),
      ),
    ) as Partial<AdminSnapshot>;
    if (Object.keys(news).length === 0) return;
    this.#shown = { ...this.#shown, ...news };
    this.#post({ type: "update", patch: news });
  }

  #rest(): void {
    clearTimeout(this.#timer);
    this.#asking?.abort();
    this.#asking = null;
  }

  // --- the server -------------------------------------------------------------------------------------------------

  /** Asks who is signed in and what the page shows. `again`: the second try after a refusal, which is then a failure. */
  async #refresh(again = false): Promise<void> {
    this.#rest();
    // A form or a sign-out under way decides who is signed in, and refreshes when it is done.
    if (!this.#visible || this.#leaving || this.#shown.form.busy) return;
    const asking = new AbortController();
    this.#asking = asking;
    const { signal } = asking;
    this.#api.unattended = !this.#used;
    try {
      if (this.#shown.serverName === "") {
        const server = await this.#api.server(signal);
        if (signal.aborted) return;
        this.#show({ serverName: server.name, branding: roomBrandingOf(server.branding) });
      }
      // Asked every time: another tab, or another owner, may have changed who this is or what they may see.
      const user = await this.#api.me(signal);
      if (signal.aborted) return;
      this.#used = false;
      this.#admit(user);
      if (this.#shown.gate === "setup") await this.#loadSettings(signal, true);
      else if (!user.mustChange) {
        void this.#recall(user);
        await this.#load(user, signal);
      }
      if (signal.aborted) return;
      // A server that can't read what it stores is asked less and less often too.
      this.#failures = this.#route.page === "content" && this.#storageFailed ? this.#failures + 1 : 0;
      this.#show({ offline: false });
      this.#draw();
    } catch (error) {
      if (signal.aborted) return;
      // Their role changed between the two questions: ask both again.
      if (error instanceof Refusal && error.status === 403 && !again) return this.#refresh(true);
      this.#refreshFailed(error);
    }
    this.#schedule();
  }

  #schedule(): void {
    clearTimeout(this.#timer);
    const { gate } = this.#shown;
    if (!this.#visible || gate === "sign-in" || gate === "choose-password") return;
    // Nothing in the setup changes by itself, once it is there.
    if (gate === "setup" && this.#settings) return;
    this.#timer = setTimeout(() => void this.#refresh(), Math.min(POLL_MS * 2 ** this.#failures, SLOWEST_POLL_MS));
  }

  /** Asks only for what the page shows. */
  async #load({ name, role }: AdminMe, signal: AbortSignal): Promise<void> {
    const route = this.#route;
    const { page } = route;
    if (page === "more" || page === "missing") return;
    if (page === "admins") return role === "owner" ? this.#loadAdmins({ name, role }, signal) : undefined;
    if (page === "settings" || page === "network") {
      return role === "owner" ? this.#loadSettings(signal, page === "settings") : undefined;
    }
    if (page === "content") {
      if (role !== "owner") return;
      const [content, storage] = await Promise.allSettled([this.#loadContent(signal), this.#loadStorage(signal)]);
      // The server is away, or this is no longer an owner: that goes for the whole page.
      if (content.status === "rejected") throw content.reason;
      if (storage.status === "rejected") {
        const { reason } = storage;
        if (signal.aborted || (reason instanceof Refusal && reason.status < 500)) throw reason;
        // The welcome message and the mods don't need it: the page says so in its place.
        this.#storageFailed = true;
      }
      return;
    }
    const [rooms, overview, log, lines, blocks, settings] = await Promise.all([
      this.#api.rooms(signal),
      page === "overview" ? this.#api.overview(signal) : null,
      page === "overview" && role === "owner" ? this.#api.log(signal) : null,
      page === "room" ? this.#api.chat(route.id, signal) : null,
      page === "people" ? this.#api.blocks(signal) : null,
      // The rules for new rooms sit under the list, for an owner. The list does not wait on them failing.
      page === "rooms" && role === "owner" ? this.#api.settings(signal).catch(() => null) : null,
    ]);
    if (signal.aborted) return;
    if (settings) this.#take(settings);
    this.#rooms = rooms;
    this.#recalled = false;
    this.#chat = page === "room" && lines ? { room: route.id, lines } : null;
    this.#blocks = blocks ?? this.#blocks;
    if (overview) {
      this.#overview = overview;
      this.#log = log;
      this.#show({ serverName: overview.name });
    }
    this.#keep({ name, role });
  }

  async #loadStorage(signal: AbortSignal): Promise<void> {
    const storage = await this.#api.storage(signal);
    if (signal.aborted) return;
    this.#storage = storage;
    this.#storageFailed = false;
    this.#rooms = storage.rooms.filter(({ unreadable }) => !unreadable);
    this.#recalled = false;
  }

  async #loadAdmins(user: Pick<AdminMe, "name" | "role">, signal: AbortSignal): Promise<void> {
    const [users, log] = await Promise.all([this.#api.users(signal), this.#api.log(signal)]);
    if (signal.aborted) return;
    this.#users = users;
    this.#log = log;
    this.#keep(user);
  }

  /** The newest answers, for the next visit. */
  #keep({ name, role }: Pick<AdminMe, "name" | "role">): void {
    void this.#keeper?.write({
      user: { name, role },
      rooms: this.#rooms,
      overview: this.#overview,
      log: this.#log,
      users: this.#users,
    });
  }

  /** `pictures`: the page shows them, so they are asked for too: another owner may have changed them. */
  async #loadSettings(signal: AbortSignal, pictures = false): Promise<void> {
    const [settings, server] = await Promise.all([
      this.#api.settings(signal),
      pictures ? this.#api.server(signal) : null,
    ]);
    if (signal.aborted) return;
    this.#take(settings);
    if (server) this.#show({ branding: roomBrandingOf(server.branding) });
  }

  /** The settings, and the mod store's list only while there is something to choose from it. */
  async #loadContent(signal: AbortSignal): Promise<void> {
    await this.#loadSettings(signal);
    if (!signal.aborted && this.#settings?.modRule === "chosen") void this.#askMods();
  }

  /** Reads the store's list once. It can take a while, and nothing waits for it: not the page, nor the next press. */
  async #askMods(): Promise<void> {
    if (this.#askingMods || (this.#mods !== null && this.#mods !== "away")) return;
    this.#askingMods = true;
    try {
      this.#mods = await this.#api.mods(AbortSignal.timeout(15_000));
    } catch {
      // The panel's own server answered just now: this is the store, which the page says in its place.
      this.#mods = "away";
    } finally {
      this.#askingMods = false;
    }
    this.#draw();
  }

  /** What the sign-in page shows of the server, asked again as it comes up: the pictures may have changed meanwhile. */
  async #askServer(): Promise<void> {
    let server: AdminServerName;
    try {
      server = await this.#api.server(AbortSignal.timeout(15_000));
    } catch {
      return;
    }
    // Someone signed in meanwhile, and their own refreshes keep these.
    if (this.#shown.gate === "sign-in")
      this.#show({ serverName: server.name, branding: roomBrandingOf(server.branding) });
  }

  #take(settings: AdminSettings): void {
    // What was tried was another address, or the server read players' addresses the other way: those results, and a test
    // still under way, say nothing about how it is set now.
    const before = this.#settings;
    if (before && (before.address !== settings.address || before.proxy !== settings.proxy)) this.#cancelTest();
    this.#settings = settings;
    this.#show({ serverName: settings.name });
  }

  /** Draws what was kept from the last visit, unless the server was quicker or someone else has signed in since. */
  async #recall({ name, role }: AdminMe): Promise<void> {
    const kept = await this.#kept;
    this.#kept = undefined;
    if (!kept || this.#user?.name !== name || this.#user.role !== role) return;
    if (kept.user.name !== name || kept.user.role !== role) return;
    // What the server has already said stands.
    if (!this.#rooms && kept.rooms) {
      this.#rooms = kept.rooms;
      this.#recalled = true;
    }
    this.#users ??= kept.users ?? null;
    this.#overview ??= kept.overview;
    this.#log ??= kept.log;
    this.#draw();
  }

  #refreshFailed(error: unknown): void {
    if (error instanceof Refusal && error.status === 401) {
      this.#failures = 0;
      this.#turnAway();
      return;
    }
    this.#failures += 1;
    this.#show({ offline: true });
    // The page says the server is away now, and no longer that only its storage is.
    if (this.#storageFailed) this.#draw();
  }

  // --- the door ---------------------------------------------------------------------------------------------------

  #admit(user: AdminMe): void {
    if (this.#user && this.#user.name !== user.name) this.#forget();
    this.#user = user;
    this.#show({
      ...this.#gate(user.mustChange ? "choose-password" : user.toSetUp ? "setup" : "open"),
      user: {
        name: user.name,
        role: this.#format.text.role[user.role],
        owner: user.role === "owner",
        toSetUp: user.toSetUp,
      },
    });
    // These are an owner's alone, so they leave the page now and not with the next answer, which may never come.
    const owners = this.#log || this.#settings || this.#users || this.#storage || this.#overview?.newer;
    if (user.role !== "owner" && owners) {
      this.#storage = null;
      this.#storageFailed = false;
      this.#stopStoring();
      this.#users = null;
      // Nor may they wait in storage for a page that never writes over them.
      void this.#keeper?.clear();
      const kind = this.#question?.kind;
      if (kind && ADMIN_QUESTIONS.has(kind)) this.#ask(null);
      this.#log = null;
      this.#settings = null;
      if (this.#overview) {
        const { newer: _owners, ...overview } = this.#overview;
        this.#overview = overview;
      }
      this.#cancelTest();
      this.#draw();
    }
  }

  /** Signed out, whatever was still being asked. */
  #turnAway(): void {
    this.#rest();
    this.#forget();
    this.#show({ ...this.#gate("sign-in"), offline: false });
    void this.#askServer();
  }

  /** A new gate starts with nothing refused. `busy` stays: a form still being sent lets itself go. */
  #gate(gate: AdminSnapshot["gate"]): Partial<AdminSnapshot> {
    if (gate === this.#shown.gate) return {};
    return { gate, form: this.#cleared(), ...(gate === "setup" ? {} : { setup: null }) };
  }

  #cleared(): FormState {
    return { ...this.#shown.form, field: null, error: "", done: "" };
  }

  #clearForm(): void {
    this.#show({ form: this.#cleared() });
  }

  /** Nothing the last person could see stays, in memory or in the browser's storage. */
  #forget(): void {
    this.#session += 1;
    this.#kept = undefined;
    void this.#keeper?.clear();
    this.#uploading?.abort();
    this.#uploading = null;
    this.#user = null;
    this.#overview = null;
    this.#rooms = null;
    this.#log = null;
    this.#users = null;
    this.#chat = null;
    this.#blocks = null;
    this.#question = null;
    this.#settings = null;
    this.#storage = null;
    this.#storageFailed = false;
    this.#stopStoring();
    this.#cancelTest();
    this.#step = SETUP_STEPS[0];
    this.#query = "";
    this.#modQuery = "";
    this.#filter = "all";
    this.#show({ user: null, setup: null, view: null, dialog: null, picturing: null, pictured: null });
  }

  #refuse(field: FormState["field"], error: string): void {
    this.#answerForm({ field, error });
  }

  #answerForm(answer: Partial<FormState>): void {
    this.#show({
      form: { busy: false, field: null, error: "", done: "", ...answer, attempt: this.#shown.form.attempt + 1 },
    });
  }

  /**
   * Sends what a row's button asks for, after whatever is on its way: several rows are often pressed one after the other.
   * `key` names it, so a double press asks once.
   */
  #queue(key: string, work: () => Promise<void>, how: Omit<SendHow, "keepError"> = {}): Promise<void> {
    if (this.#asked.has(key)) return this.#queued;
    // What went wrong with the one before it has not been read yet, so it stays.
    const keepError = this.#waiting > 0 || this.#shown.form.busy;
    const press = Symbol(key);
    const session = this.#session;
    // Another press of it counts once this one failed, or the page no longer shows the row.
    const forget = (): void => {
      if (this.#asked.get(key) === press) this.#asked.delete(key);
    };
    const run = async (): Promise<void> => {
      while (this.#shown.form.busy) await this.#sending;
      this.#waiting -= 1;
      // Never in the name of whoever signed in since.
      if (this.#session !== session) return;
      await this.#send(() => work().catch((error: unknown) => (forget(), Promise.reject(error))), {
        ...how,
        keepError,
      });
    };
    this.#asked.set(key, press);
    this.#waiting += 1;
    this.#queued = this.#queued.then(run).finally(forget);
    return this.#queued;
  }

  /** Sends a form once; a second press while the first is on its way does nothing. `done` is said when it was taken. */
  #send(work: () => Promise<void>, how: SendHow = {}): Promise<void> {
    if (this.#shown.form.busy) return Promise.resolve();
    this.#sending = this.#sendNow(work, how);
    return this.#sending;
  }

  async #sendNow(work: () => Promise<void>, { done = "", keepError = false, field = null }: SendHow): Promise<void> {
    this.#show({ form: { ...(keepError ? this.#shown.form : this.#cleared()), busy: true } });
    // A refresh that was asked before this must not speak for the session that comes after it.
    this.#rest();
    try {
      await work();
      // Read now: another page, another question or signing out has cleared it.
      this.#answerForm({ done, field, ...(keepError ? { error: this.#shown.form.error } : {}) });
    } catch (error) {
      this.#formFailed(error);
      // A switch says for itself what went wrong with it.
      const { form } = this.#shown;
      if (field && form.field === null && form.error !== "") this.#show({ form: { ...form, field } });
      // Nobody is signed in, so there is nothing to ask until the next try.
      if (this.#shown.gate === "sign-in") return;
    }
    await this.#refresh();
  }

  /** A number for rooms was out of range: said by its own field, with the range the server holds. */
  #refuseRange(key: AdminRoomLimit): void {
    const { min, max } = this.#settings?.roomLimits[key] ?? { min: 1, max: 1 };
    this.#refuse(key, this.#format.text.error.limitRange(this.#format.number(min), this.#format.number(max)));
  }

  /** Says what was wrong. What the server knows better by now comes with the refresh after it. */
  #formFailed(error: unknown): void {
    const { error: t } = this.#format.text;
    if (error instanceof NoAnswer) return this.#refuse(null, t.offline);
    if (!(error instanceof Refusal)) return this.#refuse(null, t.server);
    switch (error.reason) {
      case "wrong-password":
        return this.#refuse("password", t.wrong);
      case "too-many-tries":
        return this.#refuse(null, t.tries(Math.max(1, Math.ceil(error.retryAfter / 60))));
      case "busy":
        return this.#refuse(null, t.busy);
      case "too-short":
        return this.#refuse("password", t.tooShort);
      case "too-long":
        return this.#refuse("password", t.tooLong);
      case "name-empty":
        return this.#refuse("name", t.empty);
      case "name-long":
        return this.#refuse("name", t.nameLong);
      case "no-reach":
        return this.#refuse(null, t.reach);
      case "bad-address":
        return this.#refuse("address", t.address);
      case "own-address":
        return this.#refuse("address", t.ownAddress);
      case "no-service":
        return this.#refuse("join", t.noService);
      case "no-port":
        return this.#refuse("address", t.noPort);
      case "password-short":
        return this.#refuse("password", t.joinShort);
      case "password-long":
        return this.#refuse("password", t.tooLong);
      case "owners-only":
        return this.#refuse(null, "");
      case "not-found":
        return this.#refuse(null, t.gone);
      case "no-address":
        return this.#refuse(null, t.noAddress);
      case "no-code":
        return this.#refuse(null, t.noCode);
      case "last-owner":
        return this.#refuse(null, t.lastOwner);
      case "bad-name":
        return this.#refuse("userName", t.badName);
      case "name-taken":
        return this.#refuse("userName", t.nameTaken);
      // Your own password: the server's words for these two are about signing in and one-time passwords.
      case "wrong-current":
        return this.#refuse("current", t.wrongCurrent);
      case "same-current":
        return this.#refuse("password", t.sameCurrent);
      case "participants-range":
        return this.#refuseRange("maxRoomParticipants");
      case "rooms-per-day-range":
        return this.#refuseRange("roomsPerIpPerDay");
      case "lookups-per-hour-range":
        return this.#refuseRange("roomLookupsPerIpPerHour");
      case "keep-range":
        return this.#refuseKeep();
      case "rooms-changed":
        return this.#refuse(null, this.#format.text.content.restore.changed);
      case "restore-over":
        return this.#refuse(null, this.#format.text.content.restore.over);
      case "no-space":
        return this.#refuse(null, this.#format.text.content.problem["no-space"]);
      case "welcome-long":
        return this.#refuse("welcome", t.welcomeLong);
      case "too-many-mods":
        return this.#refuse("chosenMods", t.tooManyMods);
      case "same-password":
        return this.#refuse("password", t.same);
      case "signed-out":
        this.#refuse(null, "");
        return this.#turnAway();
      case "locked":
        // The server was started again with that setting in its environment: the next answer shows it locked.
        return this.#refuse(null, t.server);
      case "bad-request":
        if (this.#shown.gate === "sign-in") return this.#refuse("password", t.wrong);
        // The first password was already chosen, in another tab: asking who they are again opens the panel.
        return this.#refuse(null, t.server);
      default:
        return this.#refuse(null, t.server);
    }
  }

  async #signIn(name: string, password: string): Promise<void> {
    const { error } = this.#format.text;
    if (name.trim() === "") return this.#refuse("name", error.empty);
    if (password === "") return this.#refuse("password", error.empty);
    return this.#send(async () => this.#admit(await this.#api.signIn(name, password)));
  }

  async #choosePassword(next: string, again: string): Promise<void> {
    if (this.#refusePassword(next, again)) return;
    return this.#send(async () => this.#admit(await this.#api.choosePassword(next)));
  }

  /** Checks a new password here first; true when it was refused. */
  #refusePassword(next: string, again: string): boolean {
    const { error } = this.#format.text;
    const length = [...next].length;
    if (length < PASSWORD_LENGTH.min) this.#refuse("password", error.tooShort);
    else if (length > PASSWORD_LENGTH.max) this.#refuse("password", error.tooLong);
    else if (next !== again) this.#refuse("again", error.differ);
    else return false;
    return true;
  }

  // --- the admins -------------------------------------------------------------------------------------------------

  async #addUser(typed: string, role: AdminRole): Promise<void> {
    const { error } = this.#format.text;
    const name = typed.trim().toLowerCase();
    if (name === "") return this.#refuse("userName", error.empty);
    if (!USER_NAME_PATTERN.test(name)) return this.#refuse("userName", error.badName);
    const session = this.#session;
    return this.#send(async () => {
      const { password } = await this.#api.addUser(name, role);
      // Shown even if the form was closed meanwhile: this is the only time it can be.
      if (this.#session === session) this.#ask({ kind: "secret", name, password, added: true });
    });
  }

  async #resetUser(name: string): Promise<void> {
    const session = this.#session;
    return this.#send(async () => {
      const { password } = await this.#api.resetPassword(name);
      if (this.#session === session) this.#ask({ kind: "secret", name, password, added: false });
    });
  }

  async #changeOwnPassword(current: string, next: string, again: string): Promise<void> {
    const { error, admins } = this.#format.text;
    if (current === "") return this.#refuse("current", error.empty);
    if (this.#refusePassword(next, again)) return;
    const question = this.#question;
    return this.#send(
      async () => {
        try {
          await this.#api.changePassword(current, next);
        } catch (refused) {
          if (!(refused instanceof Refusal)) throw refused;
          const own = { "wrong-password": "wrong-current", "same-password": "same-current" } as Record<string, string>;
          throw new Refusal(refused.status, own[refused.reason] ?? refused.reason, refused.retryAfter);
        }
        if (this.#question === question) this.#ask(null);
      },
      { done: admins.passwordChanged },
    );
  }

  // --- what can be done in a room ---------------------------------------------------------------------------------

  #ask(question: Asked | null): void {
    const before = this.#question;
    const dialog = this.#dialogOf(question);
    this.#question = dialog && question;
    // Not restored after all: the server need not keep it ready. It would let it go by itself in a while.
    if (before?.kind === "restore" && !(question?.kind === "restore" && question.restore.id === before.restore.id)) {
      this.#dropRestore(before.restore.id);
    }
    this.#show({ dialog });
    if (!question) this.#askHeld();
  }

  /** Null when what it is about has gone. */
  #dialogOf(question: Asked | null): DialogView | null {
    const view =
      question && dialogView(question, this.#rooms ?? [], this.#format, this.#users ?? [], this.#api.serverNow());
    return view && { ...view, key: keyOf(question) };
  }

  async #confirm(block: RoomBlockScope | null, values: Readonly<Record<string, string>>): Promise<void> {
    const question = this.#question;
    if (!question || question.kind === "secret") return;
    if (question.kind === "add-user") {
      return this.#addUser(values.userName ?? "", values.userRole === "owner" ? "owner" : "moderator");
    }
    if (question.kind === "own-password") {
      return this.#changeOwnPassword(values.current ?? "", values.password ?? "", values.again ?? "");
    }
    if (question.kind === "reset-user") return this.#resetUser(question.name);
    if (question.kind === "restore") return this.#restore(question);
    return this.#send(async () => {
      if (question.kind === "close") await this.#api.closeRoom(question.room);
      else if (question.kind === "remove-user") await this.#api.removeUser(question.name);
      else if (question.kind === "turn-off-user") await this.#api.changeUser(question.name, { disabled: true });
      else await this.#api.removePerson(question.room, { person: question.person, block });
      if (this.#question === question) this.#ask(null);
    });
  }

  /**
   * A room's name or password (#1454). The words are checked here first, as the server checks them: a name is cut to the
   * length the lobby has room for, and a password is never empty (taking it away is `null`).
   */
  async #changeRoom(room: string, change: AdminRoomChange): Promise<void> {
    const { error, room: t } = this.#format.text;
    const { name, password } = change;
    if (typeof name === "string" && [...name.trim()].length > MAX_ROOM_NAME_LENGTH) {
      return this.#refuse("roomName", error.nameLong);
    }
    if (typeof password === "string") {
      // The server's own rule, so a password this panel sends is one the room can keep.
      if (!roomPasswordUsable(password)) {
        if (normalizeRoomPassword(password) === "") return this.#refuse("roomPassword", error.roomPasswordBlank);
        if ([...password].length > MAX_ROOM_PASSWORD_LENGTH) {
          return this.#refuse("roomPassword", error.roomPasswordLong);
        }
        return this.#refuse("roomPassword", error.roomPasswordBad);
      }
    }
    // A name with nothing visible in it takes the name away, as the server reads it.
    const sent: AdminRoomChange = {
      ...(name === undefined ? {} : { name: name === null ? null : cleanRoomName(name) }),
      ...(password === undefined ? {} : { password }),
    };
    const done =
      name !== undefined
        ? sent.name === null
          ? t.nameRemoved
          : t.nameSaved
        : password === null
          ? t.passwordRemoved
          : t.passwordSaved;
    return this.#send(() => this.#api.changeRoom(room, sent), { done });
  }

  // --- the settings -----------------------------------------------------------------------------------------------

  /** Sends only what is new, so nothing another owner changed meanwhile is put back. */
  async #saveSettings(change: AdminSettingsChange): Promise<void> {
    const { gate } = this.#shown;
    const known = this.#settings;
    if (!known || this.#shown.form.busy) return;
    const news = Object.fromEntries(
      Object.entries(change).filter(([key, value]) => value !== known[key as keyof AdminSettings]),
    );
    const { settings, rooms } = this.#format.text;
    const field = switched(change) ?? null;
    const saved = gate === "setup" ? "" : field === "roomRules" ? rooms.rules.saved : settings.saved;
    return this.#send(
      async () => {
        if (Object.keys(news).length > 0) this.#take(await this.#api.changeSettings(news));
        if (gate === "setup") this.#goToStep(1);
        this.#draw();
      },
      { done: saved, field },
    );
  }

  /**
   * The rules for new rooms (#1454): the switch and the numbers in one request. A number is read here first, as the server
   * will: a whole number within its range; a locked one (the environment's) is never sent.
   */
  async #saveRoomRules({ roomsNeedPassword, limits }: RoomRulesSave): Promise<void> {
    const known = this.#settings;
    if (!known || this.#shown.form.busy) return;
    const change: { -readonly [K in keyof AdminSettingsChange]: AdminSettingsChange[K] } = {};
    if (roomsNeedPassword !== known.roomsNeedPassword) change.roomsNeedPassword = roomsNeedPassword;
    for (const key of ROOM_LIMIT_KEYS) {
      const typed = limits[key]?.trim();
      if (typed === undefined || known.locked[key] !== undefined) continue;
      const { min, max, value } = known.roomLimits[key];
      const number = /^\d{1,9}$/.test(typed) ? Number(typed) : Number.NaN;
      if (!(number >= min && number <= max)) return this.#refuseRange(key);
      if (number !== value) change[key] = number;
    }
    return this.#send(
      async () => {
        if (Object.keys(change).length > 0) this.#take(await this.#api.changeSettings(change));
        this.#draw();
      },
      { done: this.#format.text.rooms.rules.saved, field: "roomRules" },
    );
  }

  async #saveWelcome(typed: string): Promise<void> {
    const { content, error } = this.#format.text;
    const welcome = cleanWelcome(typed);
    if ([...welcome].length > MAX_WELCOME_LENGTH) return this.#refuse("welcome", error.welcomeLong);
    return this.#send(
      async () => {
        this.#take(await this.#api.changeSettings({ welcome }));
        this.#draw();
      },
      { done: welcome === "" ? content.welcome.removed : content.welcome.saved, field: "welcome" },
    );
  }

  /** One after another. A mod that needs others to be played brings them along; taking it off leaves them. */
  #chooseMod(id: string, on: boolean): Promise<void> {
    return this.#queue(
      `mod ${id} ${on}`,
      async () => {
        const chosen = this.#settings?.chosenMods ?? [];
        if (!this.#settings || chosen.includes(id) === on) return;
        const mod = this.#mods === "away" ? undefined : this.#mods?.find((one) => one.id === id);
        const chosenMods = on ? { add: [id, ...(mod?.needs ?? [])] } : { remove: [id] };
        this.#take(await this.#api.changeSettings({ chosenMods }));
        this.#draw();
      },
      { field: "chosenMods" },
    );
  }

  /**
   * Sends the picked file, shrunk, or takes the picture off (`file` null). One at a time, and it holds nothing else up:
   * the forms, the pages and signing in carry on meanwhile, and only the branding rows wait (`picturing`). Signing out, or
   * in as someone else, ends it, and then nothing it came to is said.
   */
  async #changePicture(picture: RoomPicture, file: Blob | null): Promise<void> {
    if (this.#uploading) return;
    const t = this.#format.text.branding;
    const session = this.#session;
    const control = new AbortController();
    const { signal } = control;
    this.#uploading = control;
    this.#show({ picturing: { picture, remove: file === null }, pictured: null });
    // Still this one, signed in as the same person.
    const current = (): boolean => !signal.aborted && this.#session === session;
    let result = { picture, done: file ? t.saved[picture] : t.removed[picture], error: "" };
    try {
      const prepared = file ? await preparePicture(picture, file, this.#drawing) : null;
      if (!current()) return;
      const branding = prepared
        ? await this.#api.setPicture(picture, prepared.bytes, prepared.type, signal)
        : await this.#api.removePicture(picture, signal);
      if (!current()) return;
      this.#show({ branding });
    } catch (error) {
      if (!current()) return;
      result = { picture, done: "", error: this.#pictureError(error, file !== null) };
    } finally {
      if (this.#uploading === control) {
        this.#uploading = null;
        this.#show({ picturing: null });
      }
    }
    if (!current()) return;
    // Only the picture's own row says it, so another page open by now shows nothing.
    this.#show({ pictured: result });
    await this.#refresh();
  }

  /** What went wrong with a picture, in words; a refusal of the session turns the person away. */
  #pictureError(error: unknown, upload: boolean): string {
    const { error: e, branding } = this.#format.text;
    if (error instanceof PictureRefused) return branding.problem[error.problem];
    // A server that refuses a picture may close the connection before the body is sent: not a server that is gone.
    if (error instanceof NoAnswer) return upload ? branding.problem["upload-failed"] : e.offline;
    if (!(error instanceof Refusal)) return e.server;
    switch (error.reason) {
      case "too-large":
        return branding.problem["server-too-large"];
      case "image-only":
      case "bad-picture":
        return branding.problem["not-picture"];
      case "owners-only":
        return "";
      case "signed-out":
        this.#turnAway();
        return "";
      default:
        return e.server;
    }
  }

  // --- the backups ------------------------------------------------------------------------------------------------

  /**
   * Has a backup made or read, one at a time. As with a picture it holds nothing else up; leaving the page ends it, and
   * what it came to is then not said. `work` answers what to say.
   */
  async #store(what: StorageWork, work: (signal: AbortSignal) => Promise<string>): Promise<void> {
    if (this.#storing) return;
    const control = new AbortController();
    this.#storing = control;
    this.#show({ storing: what, stored: null });
    let result = { done: "", error: "" };
    try {
      result = { done: await work(control.signal), error: "" };
    } catch (error) {
      if (!control.signal.aborted) result = { done: "", error: this.#storeError(error, what) };
    }
    if (control.signal.aborted) return;
    this.#storing = null;
    this.#show({ storing: null, stored: result });
    await this.#refresh();
  }

  #askHeld(): void {
    const held = this.#heldRestore;
    if (!held || this.#question) return;
    this.#heldRestore = null;
    this.#clearForm();
    // The rooms there are now, not when the file had been read.
    this.#ask({ ...held, rooms: this.#storage?.rooms ?? held.rooms });
  }

  #dropRestore(id: string): void {
    void this.#api.dropRestore(id).catch(() => {});
  }

  #stopStoring(): void {
    if (this.#heldRestore) this.#dropRestore(this.#heldRestore.restore.id);
    this.#heldRestore = null;
    this.#storing?.abort();
    this.#storing = null;
    this.#show({ storing: null, stored: null });
  }

  /** What went wrong with a backup, in words; a refusal of the session turns the person away. */
  #storeError(error: unknown, what: StorageWork): string {
    const { error: e, content } = this.#format.text;
    // A server that refuses a file may close the connection before all of it is sent: not a server that is gone.
    if (error instanceof NoAnswer) return what === "read" ? content.problem["upload-failed"] : e.offline;
    if (!(error instanceof Refusal)) return e.server;
    if (error.reason === "signed-out") {
      this.#turnAway();
      return "";
    }
    if (error.reason === "owners-only") return "";
    const { problem } = content;
    return Object.hasOwn(problem, error.reason) ? problem[error.reason as keyof typeof problem] : e.server;
  }

  async #keepBackups(typed: string): Promise<void> {
    const known = this.#storage?.backups;
    if (!known) return;
    const keep = /^\d{1,4}$/.test(typed.trim()) ? Number(typed) : Number.NaN;
    if (!(keep >= known.minKeep && keep <= known.maxKeep)) return this.#refuseKeep();
    return this.#changeBackups({ keep }, "keepBackups");
  }

  #changeBackups(change: AdminBackupsChange, field: "dailyBackup" | "keepBackups"): Promise<void> {
    return this.#send(
      async () => {
        const backups = await this.#api.changeBackups(change);
        // Shown before the form is answered, or what was there would come back for a moment.
        if (this.#storage) this.#storage = { ...this.#storage, backups };
        this.#draw();
      },
      { done: this.#format.text.settings.saved, field },
    );
  }

  #refuseKeep(): void {
    const { minKeep, maxKeep } = this.#storage?.backups ?? { minKeep: 1, maxKeep: 1 };
    this.#refuse(
      "keepBackups",
      this.#format.text.error.limitRange(this.#format.number(minKeep), this.#format.number(maxKeep)),
    );
  }

  /** Sends a picked file to the server, which reads it through; then asks before anything is replaced. */
  #readRestore(file: Blob): Promise<void> {
    return this.#store("read", async (signal) => {
      const restore = await this.#api.readRestore(file, signal);
      if (!signal.aborted) {
        this.#heldRestore = { kind: "restore", restore, rooms: this.#storage?.rooms ?? [] };
        this.#askHeld();
      }
      return "";
    });
  }

  /**
   * The yes: it names the rooms the question did when it was asked, so one opened since is never erased unseen. The server
   * then refuses, and the question is asked again about the rooms there are now.
   */
  async #restore(question: Extract<Asked, { kind: "restore" }>): Promise<void> {
    const { restore, rooms } = question;
    return this.#send(async () => {
      try {
        await this.#api.restore(
          restore.id,
          rooms.map(({ id }) => id),
        );
      } catch (error) {
        if (error instanceof Refusal && error.reason === "rooms-changed") {
          const storage = await this.#api.storage();
          if (this.#question === question) {
            this.#storage = storage;
            // The new ones first, so that a long list doesn't end before them.
            const known = new Set(rooms.map(({ id }) => id));
            const opened = storage.rooms.filter(({ id }) => !known.has(id));
            const others = storage.rooms.filter(({ id }) => known.has(id));
            const again = (question.again ?? 0) + 1;
            this.#rereadUntil = this.#now() + REREAD_MS;
            this.#ask({ ...question, rooms: [...opened, ...others], opened: opened.length, again });
          }
        }
        throw error;
      }
      if (this.#question === question) this.#question = null;
      // Said even when the page was left and is open again by now: every room was replaced.
      if (this.#route.page !== "content") return;
      const when = this.#format.whenExactly(restore.at, this.#api.serverNow());
      this.#show({ dialog: null, stored: { done: this.#format.text.content.restore.done(when), error: "" } });
    });
  }

  /** Tries the saved address from the server, once at a time. */
  async #testAddress(): Promise<void> {
    const address = this.#settings?.address ?? "";
    if (address === "" || this.#testing) return;
    const testing = new AbortController();
    this.#testing = testing;
    this.#test = { status: "running" };
    this.#draw();
    let test: AddressTestState | null;
    try {
      test = { status: "done", result: await this.#api.testAddress(testing.signal) };
    } catch (error) {
      if (testing.signal.aborted) return;
      test = this.#testRefused(error);
    }
    // Left, or the address changed, while it ran: it says nothing now.
    if (testing.signal.aborted) return;
    this.#testing = null;
    this.#test = test;
    this.#draw();
  }

  #testRefused(error: unknown): AddressTestState | null {
    const { error: t, network } = this.#format.text;
    if (error instanceof Refusal && error.status === 401) {
      this.#turnAway();
      return null;
    }
    if (error instanceof NoAnswer) return { status: "refused", error: t.offline };
    if (error instanceof Refusal && error.status === 409) {
      return { status: "refused", error: error.reason === "no-address" ? network.test.noAddress : network.test.busy };
    }
    return { status: "refused", error: t.server };
  }

  #cancelTest(): void {
    this.#testing?.abort();
    this.#testing = null;
    if (this.#test) this.#test = null;
  }

  async #finishSetup(): Promise<void> {
    return this.#send(async () => {
      await this.#api.changeSettings({ setUp: true });
      this.#show({ pictured: null });
      if (this.#user) this.#admit({ ...this.#user, toSetUp: false });
    });
  }

  #goToStep(by: 1 | -1): void {
    this.#show({ pictured: null });
    this.#step = SETUP_STEPS[SETUP_STEPS.indexOf(this.#step) + by] ?? this.#step;
  }

  async #signOut(): Promise<void> {
    if (this.#leaving) return;
    this.#leaving = true;
    this.#rest();
    try {
      await this.#api.signOut();
    } catch (error) {
      // The cookie is the server's to clear: without its answer they are still signed in, and the page must say so.
      if (!(error instanceof Refusal && error.status === 401)) {
        this.#refreshFailed(error);
        this.#schedule();
        return;
      }
    } finally {
      this.#leaving = false;
    }
    this.#turnAway();
  }

  // --- the page ---------------------------------------------------------------------------------------------------

  #draw(): void {
    const { gate } = this.#shown;
    if (gate === "open") {
      const view = this.#viewOf(this.#route);
      // Someone who left meanwhile keeps their dialog as it was: the server then says they are gone.
      const dialog = this.#dialogOf(this.#question) ?? (this.#question ? this.#shown.dialog : null);
      this.#show({ view, dialog });
    }
    if (gate === "setup") this.#show({ setup: this.#settings && setupView(this.#step, this.#settings, this.#format) });
  }

  #viewOf(route: Route): PageView | null {
    if (route.page === "settings") return this.#settings && settingsView(this.#settings, this.#format);
    if (route.page === "content") {
      if (!this.#settings || (!this.#storage && !this.#storageFailed)) return null;
      return {
        ...contentView(this.#settings, this.#mods, this.#modQuery, this.#format),
        storage: this.#storage && storageView(this.#storage, this.#format, this.#api.serverNow()),
        storageError: this.#storageFailed && !this.#shown.offline ? this.#format.text.content.rooms.failed : "",
      };
    }
    if (route.page === "network") {
      return this.#settings && networkView(this.#settings, this.#test, this.#format, this.#api.serverNow());
    }
    if (route.page === "admins") {
      const me = this.#user;
      if (!this.#users || me?.role !== "owner") return null;
      return adminsView(this.#users, this.#log, me.name, this.#format, this.#api.serverNow());
    }
    const rooms = this.#rooms;
    if (!rooms) return null;
    const now = this.#api.serverNow();
    switch (route.page) {
      case "overview":
        return this.#overview && overviewView(this.#overview, rooms, this.#log, this.#format, now);
      case "people":
        return peopleView(rooms, this.#query, this.#filter, this.#blocks, this.#format, now);
      case "rooms":
        return roomsView(rooms, this.#format, now, this.#user?.role === "owner" ? this.#settings : null);
      case "room": {
        const room = rooms.find(({ id }) => id === route.id);
        if (!room && this.#recalled) return null;
        const lines = this.#chat?.room === route.id ? this.#chat.lines : null;
        return roomView(route.id, room, lines, this.#format, now);
      }
      default:
        return null;
    }
  }
}
