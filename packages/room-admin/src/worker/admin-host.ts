/**
 * Everything the panel does that isn't drawing: who is signed in, what the server says, how often it is asked, the
 * search, the checks on a form and every word of each page. `admin.worker.ts` runs one off the main thread; the tests
 * (and `@mc/room-server`'s, against a real admin port) run one directly.
 *
 * It keeps the last answers, so going to another page (or opening the panel again: `kept-answers.ts`) draws at once and
 * is then brought up to date. Only the parts of the snapshot that changed are posted, so a poll that brings nothing new
 * redraws nothing.
 */
import type { AdminLogEntry, AdminOverview, AdminRoom, AdminUser } from "../api/admin-api.types.js";
import { type Language, textOf } from "../i18n/index.js";
import {
  type AdminCommand,
  type AdminSnapshot,
  type AdminUpdate,
  FIRST_SNAPSHOT,
  type FormState,
  type PageView,
  type PeopleFilter,
} from "../protocol/admin-protocol.js";
import type { Route } from "../shared/route.js";
import { AdminApi, type Fetch, NoAnswer, Refusal } from "./admin-api.js";
import { type Format, formatOf } from "./format.js";
import type { AnswerKeeper, KeptAnswers } from "./kept-answers.js";
import { overviewView, peopleView, roomsView, roomView } from "./views/page-views.js";

export const POLL_MS = 5_000;
/** The longest wait between tries while the server isn't answering. */
export const SLOWEST_POLL_MS = 60_000;
/** The server's own limits (`@mc/room-server`'s `passwords.ts`), checked here first to save a round trip. */
const PASSWORD_LENGTH = { min: 12, max: 128 };

export interface AdminHostDeps {
  readonly fetch: Fetch;
  readonly post: (update: AdminUpdate) => void;
  /** Where the last answers wait for the next visit; without one, nothing is kept. */
  readonly keeper?: AnswerKeeper;
  readonly now?: () => number;
}

export class AdminHost {
  readonly #api: AdminApi;
  readonly #post: (update: AdminUpdate) => void;
  readonly #keeper: AnswerKeeper | undefined;
  #kept: Promise<KeptAnswers | null> | undefined;
  #shown: AdminSnapshot = FIRST_SNAPSHOT;
  #format: Format = formatOf("en", textOf("en"));
  #route: Route = { page: "overview" };
  #visible = true;
  #query = "";
  #filter: PeopleFilter = "all";
  #user: AdminUser | null = null;
  #overview: AdminOverview | null = null;
  #rooms: readonly AdminRoom[] | null = null;
  #log: readonly AdminLogEntry[] | null = null;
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

  constructor({ fetch, post, keeper, now = Date.now }: AdminHostDeps) {
    this.#keeper = keeper;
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
        this.#route = command.route;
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
      case "sign-in":
        return this.#signIn(command.name, command.password);
      case "choose-password":
        return this.#choosePassword(command.next, command.again);
      case "sign-out":
        return this.#signOut();
    }
  }

  /** Stops asking the server anything. */
  dispose(): void {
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
        const { name } = await this.#api.server(signal);
        if (signal.aborted) return;
        this.#show({ serverName: name });
      }
      // Asked every time: another tab, or another owner, may have changed who this is or what they may see.
      const user = await this.#api.me(signal);
      if (signal.aborted) return;
      this.#used = false;
      this.#admit(user);
      if (!user.mustChange) {
        void this.#recall(user);
        await this.#load(user, signal);
      }
      if (signal.aborted) return;
      this.#failures = 0;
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
    if (!this.#visible || this.#shown.gate === "sign-in" || this.#shown.gate === "choose-password") return;
    this.#timer = setTimeout(() => void this.#refresh(), Math.min(POLL_MS * 2 ** this.#failures, SLOWEST_POLL_MS));
  }

  /** Asks only for what the page shows. */
  async #load({ name, role }: AdminUser, signal: AbortSignal): Promise<void> {
    const { page } = this.#route;
    if (page === "more" || page === "missing") return;
    const [rooms, overview, log] = await Promise.all([
      this.#api.rooms(signal),
      page === "overview" ? this.#api.overview(signal) : null,
      page === "overview" && role === "owner" ? this.#api.log(signal) : null,
    ]);
    if (signal.aborted) return;
    this.#rooms = rooms;
    this.#recalled = false;
    if (overview) {
      this.#overview = overview;
      this.#log = log;
    }
    void this.#keeper?.write({ user: { name, role }, rooms, overview: this.#overview, log: this.#log });
  }

  /** Draws what was kept from the last visit, unless the server was quicker or someone else has signed in since. */
  async #recall({ name, role }: AdminUser): Promise<void> {
    const kept = await this.#kept;
    this.#kept = undefined;
    if (!kept || this.#rooms || this.#user?.name !== name || this.#user.role !== role) return;
    if (kept.user.name !== name || kept.user.role !== role) return;
    this.#rooms = kept.rooms;
    this.#recalled = true;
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
  }

  // --- the door ---------------------------------------------------------------------------------------------------

  #admit(user: AdminUser): void {
    if (this.#user && this.#user.name !== user.name) this.#forget();
    this.#user = user;
    this.#show({
      ...this.#gate(user.mustChange ? "choose-password" : "open"),
      user: { name: user.name, role: this.#format.text.role[user.role] },
    });
    // The log is an owner's alone, so it leaves the page now and not with the next answer, which may never come.
    if (user.role !== "owner" && this.#log) {
      this.#log = null;
      this.#draw();
    }
  }

  /** Signed out, whatever was still being asked. */
  #turnAway(): void {
    this.#rest();
    this.#forget();
    this.#show({ ...this.#gate("sign-in"), offline: false });
  }

  /** A new gate starts with nothing refused. `busy` stays: a form still being sent lets itself go. */
  #gate(gate: AdminSnapshot["gate"]): Partial<AdminSnapshot> {
    return gate === this.#shown.gate ? {} : { gate, form: { ...this.#shown.form, field: null, error: "" } };
  }

  /** Nothing the last person could see stays, in memory or in the browser's storage. */
  #forget(): void {
    this.#kept = undefined;
    void this.#keeper?.clear();
    this.#user = null;
    this.#overview = null;
    this.#rooms = null;
    this.#log = null;
    this.#query = "";
    this.#filter = "all";
    this.#show({ user: null, view: null });
  }

  #refuse(field: FormState["field"], error: string): void {
    this.#show({ form: { busy: false, field, error, attempt: this.#shown.form.attempt + 1 } });
  }

  /** Sends a form once; a second press while the first is on its way does nothing. */
  async #send(work: () => Promise<AdminUser>): Promise<void> {
    if (this.#shown.form.busy) return;
    this.#show({ form: { ...this.#shown.form, busy: true, field: null, error: "" } });
    // A refresh that was asked before this must not speak for the session that comes after it.
    this.#rest();
    try {
      this.#admit(await work());
      this.#show({ form: { ...this.#shown.form, busy: false } });
    } catch (error) {
      this.#formFailed(error);
      return;
    }
    await this.#refresh();
  }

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
      case "same-password":
        return this.#refuse("password", t.same);
      case "signed-out":
        this.#refuse(null, "");
        return this.#turnAway();
      case "bad-request":
        if (this.#shown.gate === "sign-in") return this.#refuse("password", t.wrong);
        // The first password was already chosen, in another tab: asking who they are again opens the panel.
        this.#refuse(null, t.server);
        return void this.#refresh();
      default:
        return this.#refuse(null, t.server);
    }
  }

  async #signIn(name: string, password: string): Promise<void> {
    const { error } = this.#format.text;
    if (name.trim() === "") return this.#refuse("name", error.empty);
    if (password === "") return this.#refuse("password", error.empty);
    return this.#send(() => this.#api.signIn(name, password));
  }

  async #choosePassword(next: string, again: string): Promise<void> {
    const { error } = this.#format.text;
    const length = [...next].length;
    if (length < PASSWORD_LENGTH.min) return this.#refuse("password", error.tooShort);
    if (length > PASSWORD_LENGTH.max) return this.#refuse("password", error.tooLong);
    if (next !== again) return this.#refuse("again", error.differ);
    return this.#send(() => this.#api.choosePassword(next));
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
    if (this.#shown.gate === "open") this.#show({ view: this.#viewOf(this.#route) });
  }

  #viewOf(route: Route): PageView | null {
    const rooms = this.#rooms;
    if (!rooms) return null;
    const now = this.#api.serverNow();
    switch (route.page) {
      case "overview":
        return this.#overview && overviewView(this.#overview, rooms, this.#log, this.#format, now);
      case "people":
        return peopleView(rooms, this.#query, this.#filter, this.#format);
      case "rooms":
        return roomsView(rooms, this.#format, now);
      case "room": {
        const room = rooms.find(({ id }) => id === route.id);
        return !room && this.#recalled ? null : roomView(room, this.#format, now);
      }
      default:
        return null;
    }
  }
}
