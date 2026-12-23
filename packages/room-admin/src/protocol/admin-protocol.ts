/**
 * What the page and its worker say to each other. The page sends what someone did; the worker answers with finished
 * views, every word in the page's language, so an element only draws what it is given.
 */
import type { RoomBlockScope } from "@mc/sync-worker/room-access-protocol";
import type { RoomBranding, RoomPicture } from "@mc/sync-worker/room-branding";
import type { DataColumn, DataRow } from "@mc/ui/panel";
import type {
  AdminAddressResult,
  AdminChatLineRef,
  AdminModRule,
  AdminRoomChange,
  AdminRole,
  AdminRoomLimit,
  AdminSettings,
  AdminSettingsChange,
} from "../api/admin-api.types.js";
import type { AdminFormField } from "../components/mc-admin-form/mc-admin-form.types.js";
import type { Language } from "../i18n/index.js";
import type { Route } from "../shared/route.js";

export type PeopleFilter = "all" | "seated" | "watching";

/** What the open dialog asks about. */
export type Question =
  | { readonly kind: "remove"; readonly room: string; readonly person: string; readonly block: RoomBlockScope | null }
  | { readonly kind: "close"; readonly room: string }
  /** The admins page: a form for a new admin or your own password, or a yes before someone loses their way in. */
  | { readonly kind: "add-user" }
  | { readonly kind: "own-password" }
  | { readonly kind: "reset-user"; readonly name: string }
  | { readonly kind: "remove-user"; readonly name: string }
  | { readonly kind: "turn-off-user"; readonly name: string };

/** The numbers in the rules for new rooms, in the order the card shows them. */
export const ROOM_LIMIT_KEYS: readonly AdminRoomLimit[] = [
  "maxRoomParticipants",
  "roomsPerIpPerDay",
  "roomLookupsPerIpPerHour",
];

/** What the rules card sends: the switch, and the typed text of each number that changed (the worker reads and checks it). */
export interface RoomRulesSave {
  readonly roomsNeedPassword: boolean;
  readonly limits: Readonly<Partial<Record<AdminRoomLimit, string>>>;
}

export type AdminCommand =
  | { readonly type: "start"; readonly language: Language; readonly route: Route; readonly visible: boolean }
  | { readonly type: "route"; readonly route: Route }
  /** The page went to the background or came back: nothing is fetched for a page nobody sees. */
  | { readonly type: "visible"; readonly visible: boolean }
  | { readonly type: "find-people"; readonly query: string; readonly filter: PeopleFilter }
  /** Opens the dialog on this, or closes it (null). */
  | { readonly type: "ask"; readonly question: Question | null }
  /** Yes to the dialog. `block`: what to keep the person it removes out of. `values`: what its form holds. */
  | {
      readonly type: "confirm";
      /** The dialog's `key`: a yes to a question that has given way to another is not a yes to that one. */
      readonly about?: string;
      readonly block: RoomBlockScope | null;
      readonly values?: Readonly<Record<string, string>>;
    }
  /** Turns an admin on again, or gives them another role. Turning one off is asked first (`ask`). */
  | {
      readonly type: "change-user";
      readonly name: string;
      readonly change: { readonly role?: AdminRole; readonly disabled?: false };
    }
  | { readonly type: "remove-line"; readonly room: string; readonly line: AdminChatLineRef }
  | { readonly type: "unblock"; readonly id: number }
  /** A new name or password for a room with a code (#1454); null in a field takes it away. */
  | { readonly type: "change-room"; readonly room: string; readonly change: AdminRoomChange }
  | { readonly type: "sign-in"; readonly name: string; readonly password: string }
  | { readonly type: "choose-password"; readonly next: string; readonly again: string }
  /** On the settings page, or a step of the setup, which then goes on to the next. */
  | { readonly type: "save-settings"; readonly change: AdminSettingsChange }
  /** The rules for new rooms (#1454): the switch, and the text of each number that was edited. */
  | { readonly type: "save-room-rules"; readonly rules: RoomRulesSave }
  /** The welcome message as typed; "" takes it away. */
  | { readonly type: "save-welcome"; readonly text: string }
  /** What an owner looks for among the mods they could add. */
  | { readonly type: "find-mods"; readonly query: string }
  /** Adds a mod to the ones rooms may use, or takes it out. */
  | { readonly type: "choose-mod"; readonly id: string; readonly on: boolean }
  /** On the network page: tries the saved address from the server. Does nothing while a test runs. */
  | { readonly type: "test-address" }
  /** The logo or the background, as picked: the worker checks it, shrinks it and sends it. */
  | { readonly type: "set-picture"; readonly picture: RoomPicture; readonly file: Blob }
  | { readonly type: "remove-picture"; readonly picture: RoomPicture }
  /** Backups: made now, every day or not, how many are kept (as typed), or put back from a file, which asks first. */
  | { readonly type: "back-up" }
  | { readonly type: "daily-backup"; readonly on: boolean }
  | { readonly type: "keep-backups"; readonly keep: string }
  | { readonly type: "restore-file"; readonly file: Blob }
  | { readonly type: "setup-back" }
  /** Done with the setup, or skipping the rest of it. */
  | { readonly type: "finish-setup" }
  | { readonly type: "sign-out" };

/** Which door is shown: the panel, or what stands in front of it. */
export type Gate = "loading" | "sign-in" | "choose-password" | "setup" | "open";

export interface SignedIn {
  readonly name: string;
  readonly role: string;
  readonly owner: boolean;
  /** They are setting up a new server, of which choosing their password is the first step. */
  readonly toSetUp: boolean;
}

/** The setup after the owner's own password, in order. */
export const SETUP_STEPS = ["name", "network", "password", "join", "branding", "invite"] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];

/** What an owner sends their players. */
export interface InvitationView {
  readonly message: string;
  /** What is still missing from it, or "". */
  readonly note: string;
}

export interface SetupView {
  readonly step: SetupStep;
  readonly settings: AdminSettings;
  readonly invitation: InvitationView;
}

/** A form's state while it is being sent, and what came of it. */
export interface FormState {
  readonly busy: boolean;
  /** Which field was refused, or which switch was just saved; null for the form as a whole. */
  readonly field:
    | "name"
    | "password"
    | "again"
    | "roomName"
    | "userName"
    | "userRole"
    | "current"
    | "roomPassword"
    | "reach"
    | "address"
    | "join"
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
    | AdminRoomLimit
    | null;
  readonly error: string;
  /** Said once it was taken, for a form that stays where it is. */
  readonly done: string;
  /** Goes up with every answer, so the same words twice are still news. */
  readonly attempt: number;
}

export interface TableView {
  readonly caption: string;
  readonly empty: string;
  readonly columns: readonly DataColumn[];
  readonly rows: readonly DataRow[];
}

export interface TileView {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly detail: string;
}

interface PageHead {
  readonly title: string;
  readonly subtitle: string;
}

/** A newer release than the server runs, and how to get it. */
export interface UpdateView {
  readonly heading: string;
  readonly detail: string;
  /** To copy and run on the server's machine; "" where the server can't tell how it was started. */
  readonly command: string;
  readonly commandLabel: string;
  readonly help: string;
  readonly notes: { readonly label: string; readonly url: string };
}

export interface OverviewView extends PageHead {
  readonly page: "overview";
  /** Owners only, while a newer release is out. */
  readonly update: UpdateView | null;
  readonly tiles: readonly TileView[];
  readonly rooms: TableView;
  /** Owners only. */
  readonly activity: TableView | null;
}

/** One line of a room's chat. `line` takes it out; null when an admin already did. */
export interface ChatLineView {
  readonly key: string;
  readonly name: string;
  readonly text: string;
  readonly time: string;
  /** What a screen reader calls the button that takes it out. */
  readonly remove: string;
  readonly line: AdminChatLineRef | null;
}

/** A question to answer before something that can't be undone. */
export interface DialogView {
  /** Which question it is, for the yes to say. */
  readonly key?: string;
  readonly title: string;
  readonly body: string;
  readonly button: string;
  /** Removing someone who can be kept out: what is ticked at first, and who else each choice keeps out. */
  readonly blocks: {
    /** Set when the official service confirmed them: the block covers that too, so they stay out from another address. */
    readonly via: string;
    readonly first: RoomBlockScope | null;
    /** Null where only the server is left to keep them out of: the room closes with them. */
    readonly room: BlockChoiceView | null;
    readonly server: BlockChoiceView;
  } | null;
  /** Asks with a form, whose own button is the yes. `button` is its words. */
  readonly form?: { readonly fields: readonly AdminFormField[] };
  /** Text to copy that is shown only here: the yes and no are one button, `button`. */
  readonly secret?: { readonly label: string; readonly text: string };
}

export interface BlockChoiceView {
  readonly label: string;
  /** Who else it keeps out, or "". */
  readonly others: string;
}

export interface PeopleView extends PageHead {
  readonly page: "people";
  readonly query: string;
  readonly filter: PeopleFilter;
  readonly filters: readonly { readonly key: PeopleFilter; readonly label: string }[];
  readonly people: TableView;
  /** Null until the server has said. */
  readonly blocked: TableView | null;
}

/** One of the numbers in the rules for new rooms, as the card draws it. */
export interface RoomLimitView {
  readonly key: AdminRoomLimit;
  readonly label: string;
  /** The default and the range, and what a change applies to. */
  readonly detail: string;
  /** What applies now, as text for the field. */
  readonly value: string;
  /** What says the environment sets it ("Set by <VARIABLE> ..."): the field is then shown, but not changed here; else "". */
  readonly locked: string;
}

/** The rules for new rooms (#1454) as the Rooms page draws it. */
export interface RoomRulesView {
  readonly heading: string;
  readonly note: string;
  readonly label: string;
  readonly detail: string;
  readonly on: boolean;
  readonly limits: readonly RoomLimitView[];
  /** The save button's words. */
  readonly save: string;
}

export interface RoomsView extends PageHead {
  readonly page: "rooms";
  readonly rooms: TableView;
  /** Owners only: the rules for new rooms. */
  readonly rules: RoomRulesView | null;
}

export interface RoomView extends PageHead {
  readonly page: "room";
  readonly id: string;
  /** Absent once the room is gone. */
  readonly people: TableView | null;
  readonly peopleNote: string;
  readonly facts: readonly { readonly label: string; readonly value: string }[];
  /** Null until the server has said. */
  readonly chat: readonly ChatLineView[] | null;
  /** What an admin can set on the room: null for a watch room, which has no code to name or lock. */
  readonly access: {
    readonly name: string;
    readonly locked: boolean;
    /** What an unnamed room shows as its name ("<host>'s room"), or "" when nobody hosts it. */
    readonly fallback: string;
  } | null;
}

/** Owners only. */
export interface SettingsView extends PageHead {
  readonly page: "settings";
  readonly settings: AdminSettings;
  readonly updates: {
    readonly heading: string;
    readonly facts: readonly { readonly label: string; readonly value: string }[];
    /** Null for a server that isn't a release, which never looks: `note` says so. */
    readonly check: SwitchView | null;
    readonly note: string;
  };
  readonly invitation: InvitationView;
}

/** One line of the address test's results. */
export interface AddressCheckView {
  readonly key: string;
  readonly result: AdminAddressResult;
  /** The word for the result, shown with its mark: the result is never told by colour alone. */
  readonly mark: string;
  readonly title: string;
  /** "" when there is nothing to add. */
  readonly detail: string;
}

export interface AddressTestView {
  /** A test is on its way. */
  readonly running: boolean;
  /** There is a saved address to test. */
  readonly canTest: boolean;
  readonly button: string;
  /** Why the button is off, or "". */
  readonly reason: string;
  /** What a screen reader is told while the test runs, or "". */
  readonly status: string;
  /** Why the test could not be done, or "". */
  readonly error: string;
  readonly checks: readonly AddressCheckView[];
  /** When the results are from, or "". */
  readonly tested: string;
  /** What a failure from inside proves, and doesn't: only with a failed check. */
  readonly note: string;
}

export type OutsideWay = "caddy" | "tunnel" | "home";

/** Text to copy, with what it is. */
export interface CopyBlockView {
  readonly label: string;
  readonly code: string;
  readonly help: string;
}

export interface OutsideWayView {
  readonly key: OutsideWay;
  readonly label: string;
  readonly detail: string;
  /** One or two plain sentences. */
  readonly intro: string;
  readonly blocks: readonly CopyBlockView[];
  /** What to do once it works, after the blocks; "" for none. */
  readonly outro: string;
}

/** A setting that is on or off. */
export interface SwitchView {
  readonly key: "liveList" | "proxy" | "findable" | "checkUpdates" | "dailyBackup";
  readonly label: string;
  readonly on: boolean;
  readonly detail: string;
  /** A line that is true in either state, under the detail; "" for none. */
  readonly note: string;
  /** Why it can't be changed here (what it needs, or the variable that sets it), or "" when it can. */
  readonly locked: string;
}

/** Owners only. */
export interface NetworkView extends PageHead {
  readonly page: "network";
  readonly settings: AdminSettings;
  readonly test: AddressTestView;
  /** Which way to set up is shown at first. */
  readonly firstWay: OutsideWay;
  readonly ways: readonly OutsideWayView[];
  readonly liveList: SwitchView;
  readonly findable: SwitchView;
  readonly proxy: SwitchView;
  /** What can't be changed here. */
  readonly facts: readonly { readonly label: string; readonly value: string }[];
}

/** A mod in one of the lists on the Content page. */
export interface ModRowView {
  readonly id: string;
  readonly name: string;
  readonly detail: string;
}

/** Adding to the mods an owner chose. */
export interface ModSearchView {
  readonly query: string;
  readonly found: readonly ModRowView[];
  /** What the list leaves out, or why there is none. */
  readonly note: string;
}

/** What players see when they join, and which mods they may bring: the Content page's second column. */
export interface ContentPlayersView {
  readonly welcome: string;
  readonly rule: AdminModRule;
  /** Only while rooms may use just the mods an owner chose. */
  readonly mods: { readonly chosen: readonly ModRowView[]; readonly search: ModSearchView } | null;
}

/** Owners only. */
export interface ContentView extends PageHead {
  readonly page: "content";
  readonly players: ContentPlayersView;
  /** Null until it could be read once. */
  readonly storage: StorageView | null;
  /** That it can't be read just now, or "". The rest of the page works without it. */
  readonly storageError: string;
}

/** What each role can do, as a small table that keeps its columns on any screen. */
export interface RolesView {
  readonly heading: string;
  readonly columns: readonly [action: string, owner: string, moderator: string];
  readonly rows: readonly {
    readonly key: string;
    readonly action: string;
    readonly owner: string;
    readonly moderator: string;
  }[];
}

/** Owners only. */
export interface AdminsView extends PageHead {
  readonly page: "admins";
  /** The words of the button that adds one. */
  readonly add: string;
  readonly users: TableView;
  readonly roles: RolesView;
  /** Null until the server has said. */
  readonly log: { readonly heading: string; readonly note: string; readonly table: TableView } | null;
}

export interface BackupsView {
  readonly daily: SwitchView;
  readonly keep: { readonly label: string; readonly detail: string; readonly value: string };
  /** That the last daily backup failed, or "". */
  readonly failed: string;
  /** Which rooms the last backup is without, or "". */
  readonly leftOut: string;
  /** Rows are keyed by the backup's id. */
  readonly table: TableView;
}

/** What the server stores, and its backups: a column of the content page. */
export interface StorageView {
  readonly rooms: TableView;
  /** All of them together ("4.8 MB"), or "" for none. */
  readonly total: string;
  /** Null when the server can't make any. */
  readonly backups: BackupsView | null;
}

export type PageView =
  | OverviewView
  | PeopleView
  | RoomsView
  | RoomView
  | SettingsView
  | NetworkView
  | ContentView
  | AdminsView;

/** A backup being made, or a file being read to restore from. */
export type StorageWork = "back-up" | "read";
/** What became of the last one, or of a restore: one of the two is "". */
export interface StorageResult {
  readonly done: string;
  readonly error: string;
}

/** The picture being prepared, sent or taken off. */
export interface PictureWork {
  readonly picture: RoomPicture;
  readonly remove: boolean;
}

/** What became of the last picture change: `error` is "" when it went through, and `done` then says so. */
export interface PictureResult {
  readonly picture: RoomPicture;
  readonly done: string;
  readonly error: string;
}

export interface AdminSnapshot {
  readonly gate: Gate;
  /** The server's name, once it has answered. */
  readonly serverName: string;
  /** Which pictures the server has; also known before signing in. */
  readonly branding: RoomBranding;
  /** Set while a picture is on its way, which the form's own `busy` doesn't say. */
  readonly picturing: PictureWork | null;
  /** Cleared when a picture change starts, when the page or setup step that says it is left, and on signing out. */
  readonly pictured: PictureResult | null;
  /** The same two for backups: set while one is made or read, and what it came to, until the page is left. */
  readonly storing: StorageWork | null;
  readonly stored: StorageResult | null;
  readonly user: SignedIn | null;
  readonly form: FormState;
  /** The step of the setup shown, or null while its first answer is on the way. */
  readonly setup: SetupView | null;
  /** The newest view of the page asked for, or null while its first answer is on the way. */
  readonly view: PageView | null;
  readonly dialog: DialogView | null;
  /** The server stopped answering: what is shown is the last it said. */
  readonly offline: boolean;
}

/** Only what changed. */
export interface AdminUpdate {
  readonly type: "update";
  readonly patch: Partial<AdminSnapshot>;
}

export const NO_FORM: FormState = { busy: false, field: null, error: "", done: "", attempt: 0 };

export const FIRST_SNAPSHOT: AdminSnapshot = {
  gate: "loading",
  serverName: "",
  branding: {},
  picturing: null,
  pictured: null,
  storing: null,
  stored: null,
  user: null,
  form: NO_FORM,
  setup: null,
  view: null,
  dialog: null,
  offline: false,
};
