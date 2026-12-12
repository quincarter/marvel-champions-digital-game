/**
 * What the page and its worker say to each other. The page sends what someone did; the worker answers with finished
 * views, every word in the page's language, so an element only draws what it is given.
 */
import type { DataColumn, DataRow } from "@mc/ui/panel";
import type { Language } from "../i18n/index.js";
import type { Route } from "../shared/route.js";

export type PeopleFilter = "all" | "seated" | "watching";

export type AdminCommand =
  | { readonly type: "start"; readonly language: Language; readonly route: Route; readonly visible: boolean }
  | { readonly type: "route"; readonly route: Route }
  /** The page went to the background or came back: nothing is fetched for a page nobody sees. */
  | { readonly type: "visible"; readonly visible: boolean }
  | { readonly type: "find-people"; readonly query: string; readonly filter: PeopleFilter }
  | { readonly type: "sign-in"; readonly name: string; readonly password: string }
  | { readonly type: "choose-password"; readonly next: string; readonly again: string }
  | { readonly type: "sign-out" };

/** Which door is shown: the panel, or what stands in front of it. */
export type Gate = "loading" | "sign-in" | "choose-password" | "open";

export interface SignedIn {
  readonly name: string;
  readonly role: string;
}

/** A form's state while it is being sent, and why it was refused. */
export interface FormState {
  readonly busy: boolean;
  readonly field: "name" | "password" | "again" | null;
  readonly error: string;
  /** Goes up with every refusal, so the same words twice are still news. */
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

export interface OverviewView extends PageHead {
  readonly page: "overview";
  readonly tiles: readonly TileView[];
  readonly rooms: TableView;
  /** Owners only. */
  readonly activity: TableView | null;
}

export interface PeopleView extends PageHead {
  readonly page: "people";
  readonly query: string;
  readonly filter: PeopleFilter;
  readonly filters: readonly { readonly key: PeopleFilter; readonly label: string }[];
  readonly people: TableView;
}

export interface RoomsView extends PageHead {
  readonly page: "rooms";
  readonly rooms: TableView;
}

export interface RoomView extends PageHead {
  readonly page: "room";
  /** Absent once the room is gone. */
  readonly people: TableView | null;
  readonly peopleNote: string;
  readonly facts: readonly { readonly label: string; readonly value: string }[];
}

export type PageView = OverviewView | PeopleView | RoomsView | RoomView;

export interface AdminSnapshot {
  readonly gate: Gate;
  /** The server's name, once it has answered. */
  readonly serverName: string;
  readonly user: SignedIn | null;
  readonly form: FormState;
  /** The newest view of the page asked for, or null while its first answer is on the way. */
  readonly view: PageView | null;
  /** The server stopped answering: what is shown is the last it said. */
  readonly offline: boolean;
}

/** Only what changed. */
export interface AdminUpdate {
  readonly type: "update";
  readonly patch: Partial<AdminSnapshot>;
}

export const NO_FORM: FormState = { busy: false, field: null, error: "", attempt: 0 };

export const FIRST_SNAPSHOT: AdminSnapshot = {
  gate: "loading",
  serverName: "",
  user: null,
  form: NO_FORM,
  view: null,
  offline: false,
};
