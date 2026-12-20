/**
 * The online room lobby's contract: the one `mc-room-lobby` event every section raises, the model each section takes, and
 * the focus-stop names. The page (`views/room-lobby/mc-room-lobby-page`) composes the sections; the scene
 * (`scenes/room-lobby.ts`, `scenes/room-lobby/*`) builds `LobbyPageModel` from the room's state and handles the events.
 * Every word arrives translated and every picture arrives as a `PictureSource` the scene leased; a section knows nothing of
 * the room, the engine or the settings. Sections are built to this file alone, in parallel: add to it (never reshape it) and say so.
 *
 * Every press in the lobby is a `LobbyEvent`. A pressable part is an `<mc-lobby-button>` carrying its `command` (the event it
 * raises); the section's `FeatureRelay<LobbyEvent>(this, LOBBY_EVENT)` turns the button's `mc-pressed` into `mc-room-lobby`.
 * Which focus stop a part is: `room-lobby.stops.ts`. Stop keys keep the names the specs and the pad route use.
 *
 * Panels that scroll expose `scroller` (their `list:<key>` element, which the pad's stick scrolls and the scene keeps the
 * position of): `mc-lobby-seats`, `mc-lobby-epic`, `mc-lobby-competitive` (all `list:seats`), `mc-lobby-settings`
 * (`list:settings`) and the chat's `mc-chat-lines` (`list:chat`).
 */
import type { CampaignStamp } from "../../campaign/campaign-stamp.js";
import type { ControlGlyph, PictureSource, TabRailTab } from "@mc/ui";
import type { ChatLinesModel } from "../room-chat/mc-chat-lines/mc-chat-lines.types.js";
import type { LobbyLayoutMode, LobbyPanelId } from "../../view/room-lobby-layout.js";

export type { ChatLinesModel, ControlGlyph, LobbyLayoutMode, LobbyPanelId, PictureSource, TabRailTab };

/** The one event the lobby's elements raise (composed, bubbling), `detail` discriminated by `type`. It is in `GUARDED_EVENTS`. */
export const LOBBY_EVENT = "mc-room-lobby";

export type LobbySeatActionKind = "ask" | "take" | "leave" | "withdraw" | "remove";

export type LobbyEvent =
  /** A disabled button that has a reason was pressed: the footer says why. */
  | { readonly type: "blocked"; readonly reason: string }
  /** The top bar's Leave (the host confirms first). */
  | { readonly type: "leave" }
  /** The header's Copy link. */
  | { readonly type: "copy-link" }
  /** A tab (or the stepped tab). */
  | { readonly type: "tab"; readonly tab: LobbyPanelId }
  /** The host's "Set up the table" / "Set up again". */
  | { readonly type: "setup" }
  /** The seat-count stepper: the count it would make (clamped by the scene). */
  | { readonly type: "seat-count"; readonly to: number }
  /** The start result's Dismiss. */
  | { readonly type: "dismiss-result" }
  /** A seat's own action (Ask, Take, Leave, Withdraw, Remove); `participant` is whose seat Remove takes it from. */
  | {
      readonly type: "seat";
      readonly seat: string;
      readonly action: LobbySeatActionKind;
      readonly participant?: string;
    }
  /** The host takes over an away seat, or gives a taken-over one back. */
  | { readonly type: "seat-play"; readonly seat: string; readonly kind: "takeOver" | "giveBack" }
  /** "Give to...": without `participant` it opens or shuts the seat's list; with one it gives the seat to them. */
  | { readonly type: "seat-give"; readonly seat: string; readonly participant?: string }
  /** The host's answer to a request for the seat. */
  | {
      readonly type: "seat-answer";
      readonly seat: string;
      readonly participant: string;
      readonly answer: "approve" | "deny";
    }
  /** Choose your deck / Change deck (mine), Set deck (the host on another's seat, `preset`). */
  | { readonly type: "seat-deck"; readonly seat: string; readonly kind: "choose" | "preset" }
  /** The Mod Store opened on a pack; from a seat (`seat`) or from the mods list. */
  | { readonly type: "mod-store"; readonly mod: string; readonly seat?: string }
  /** A settings row (toggle, choice, the mode card's Change, the header's Live now): `key` is its stop key. */
  | { readonly type: "setting"; readonly key: string }
  /** A plain button of the Epic panel, by stop key (`epic:fewer`, `rename:<table>`, `drop:<table>`). */
  | { readonly type: "epic"; readonly key: string }
  /** A plain button of the Competitive panel, by stop key (`comp:size1`, `team:<seat>`, `ready:<team>`). */
  | { readonly type: "competitive"; readonly key: string }
  /** The chat's window buttons: open the floating chat, shut it, pop it out, bring it back. */
  | { readonly type: "chat"; readonly what: "open" | "close" | "popout" | "bring-back" }
  /** The footer's buttons. */
  | {
      readonly type: "footer";
      readonly action: "start" | "ready-check" | "stay" | "close-room" | "back-title" | "enter-password";
    }
  /**
   * A campaign room's banner: the host stops the campaign, anyone reads the campaign log; a guest whose copy is another line
   * than the table's replaces it with the table's or keeps it and leaves (the conflict prompt). Replace carries the stamp
   * of the copy the prompt was computed from (this device's own `campaign-have`), the copy the player agreed to discard.
   */
  | { readonly type: "campaign"; readonly what: "stop" | "log" | "replace" | "keep"; readonly stamp?: CampaignStamp };

export const lobbyEvent = (detail: LobbyEvent): CustomEvent<LobbyEvent> =>
  new CustomEvent(LOBBY_EVENT, { detail, bubbles: true, composed: true });

declare global {
  interface HTMLElementEventMap {
    "mc-room-lobby": CustomEvent<LobbyEvent>;
  }
}

// ---- Shared parts -----------------------------------------------------------------------------------------------------

export type LobbyButtonKind = "primary" | "secondary" | "quiet" | "onInk";

/** A button's face and what it does: `<mc-lobby-button .model=${button}>`. */
export interface LobbyButtonModel {
  /** Its `data-stop` key. */
  readonly stop: string;
  readonly label: string;
  readonly kind: LobbyButtonKind;
  /** The event a press raises. */
  readonly command: LobbyEvent;
  /** On / chosen. */
  readonly selected?: boolean;
  /** False: dimmed; a press raises `{ type: "blocked", reason }` when there is a reason, else nothing. */
  readonly enabled?: boolean;
  readonly reason?: string;
  /** Its accessible name when the label is a symbol ("−"). */
  readonly aria?: string;
  /** A Bangers label (Start). */
  readonly display?: boolean;
}

/** One to three buttons across a row (a plus and a minus, a pair of choices). */
export type LobbyButtonRow = readonly LobbyButtonModel[];

// ---- Header, tabs, footer --------------------------------------------------------------------------------------------

/**
 * A self-hosted room server's own mark in the header (#1454): its logo and name, and the button that hides them (or, with the
 * branding turned off, brings it back: then `name` is empty and `logo` null). On a short screen (a phone held sideways) the
 * mark is a small logo and a one-line name and takes no row of its own, and where the strip has no room for the button it
 * lives in the settings panel instead (`toggle` null).
 */
export interface LobbyBrandingModel {
  /** The server's name, already clipped; empty when there is none to show. */
  readonly name: string;
  /** An object URL of the logo, or null. A decorative picture next to the name: it has no words of its own. */
  readonly logo: string | null;
  /** "Hide branding" / "Show server branding"; null where the settings panel has it instead. */
  readonly toggle: LobbyButtonModel | null;
  /** Reduced motion: the logo appears with no fade. */
  readonly still: boolean;
  /** A short screen: a small logo and a one-line name, no button. */
  readonly short: boolean;
}

/** The top bar (Leave, the title, the role) and the code strip under it. */
export interface LobbyHeaderModel {
  readonly title: string;
  /** "Leave" with its capitals, or "◂" on a phone (`backName` names it). */
  readonly backLabel: string;
  readonly backName: string;
  readonly backGlyph: ControlGlyph | null;
  /** The caption at the bar's right: the player's role. */
  readonly role: string;
  /** "ROOM", the strip's small heading, and the code as shown. */
  readonly eyebrow: string;
  readonly code: string;
  /** The name an admin of a self-hosted server gave the room (#1454), shown after "ROOM"; absent or null: none. */
  readonly roomName?: string | null;
  /** The room has a password (#1454): the label of the small lock mark ("Password"); absent or null: it has none. */
  readonly lock?: string | null;
  readonly copy: LobbyButtonModel;
  /** The host's Live now toggle, when the strip has room for it (else it leads the settings). */
  readonly listed: LobbyButtonModel | null;
  /** A LAN room's "QR code" button, beside Copy link (#956), else null. */
  readonly lanQr: LobbyButtonModel | null;
  /** The connection line ("Reconnecting..."), or null. */
  readonly connection: string | null;
  /** This device's ping ("Ping 42 ms · Good", or "Last ping 42 ms" while reconnecting), or null (#1419). */
  readonly ping: string | null;
  /** The server's own logo and name, and the button that hides them; null on the official server and wherever there is none. */
  readonly branding?: LobbyBrandingModel | null;
  /** The keyboard is up over the Chat tab: the strip gives way. */
  readonly hidden: boolean;
}

export interface LobbyTabsModel {
  readonly tabs: readonly TabRailTab[];
  readonly selected: LobbyPanelId;
}

export interface LobbyFooterModel {
  /** The footer's line of words. */
  readonly words: string;
  readonly bold: boolean;
  /** The host's Start, a Stay / Close pair, or Back to title; empty for a guest. */
  readonly buttons: LobbyButtonRow;
  readonly hidden: boolean;
}

// ---- The seats panel (standard) --------------------------------------------------------------------------------------

export interface LobbySeatCountModel {
  /** "Seats: 3". */
  readonly label: string;
  readonly less: LobbyButtonModel;
  readonly more: LobbyButtonModel;
  readonly hint: string;
}

export interface LobbyPlanItemModel {
  readonly key: string;
  /** "VILLAIN · Rhino" or a set's name. */
  readonly name: string;
  readonly picture: PictureSource;
  /** The card the hover popover and Inspect open on (`watchCard`); absent: none. */
  readonly cardId?: string;
  /** Which face (a `CardFace`, opaque here): handed to `watchCard` as it is. */
  readonly face?: unknown;
}

/** "The table": what the host picked. */
export interface LobbyPlanModel {
  readonly heading: string;
  /** "Expert difficulty · Heroic 2". */
  readonly facts: string;
  readonly items: readonly LobbyPlanItemModel[];
  /** What it says when no modular set was chosen. */
  readonly noSets: string | null;
}

export interface LobbyStartResultModel {
  readonly headline: string;
  readonly lines: readonly string[];
  readonly dismiss: LobbyButtonModel;
}

export interface LobbySeatDeckModel {
  readonly cardId: string;
  /** The identity printing the picture shows (issue #1186), for its hover. */
  readonly identityPrinting?: string;
  readonly hero: string;
  /** "Justice · Spidey's deck · 40 cards". */
  readonly detail: string;
  readonly mods: string | null;
  readonly picture: PictureSource;
}

export interface LobbySeatRowModel {
  readonly id: string;
  readonly mine: boolean;
  /** "SEAT 2 · PRESET", already joined. */
  readonly tag: string;
  readonly deck: LobbySeatDeckModel | null;
  /** What it says with no deck ("No deck yet"). */
  readonly noDeck: string;
  /** Who holds it: the words, a filled dot while connected, hollow otherwise. */
  readonly holder: { readonly text: string; readonly held: boolean; readonly connected: boolean };
  readonly requestedByMe: string | null;
  /** "Holding up the between-scenarios step" on a campaign seat whose holder is away at a question; null otherwise. */
  readonly holdingUp?: string | null;
  /** "Different build", boxed. */
  readonly mismatch: string | null;
  /** Their answer to the host's ready check in words ("Ready", "Not yet", "Waiting"...), while one runs or just ended (#1490). */
  readonly ready?: string | null;
  readonly action: LobbyButtonModel | null;
  readonly play: LobbyButtonModel | null;
  /** The host's "Give to..." with its open list. */
  readonly give: {
    readonly toggle: LobbyButtonModel;
    readonly open: boolean;
    readonly candidates: LobbyButtonRow;
    readonly nobody: string;
  } | null;
  /** The deck the host turned down: boxed and headed, never colour alone. */
  readonly problem: { readonly heading: string; readonly title: string; readonly reason: string } | null;
  readonly missingMods: readonly { readonly text: string; readonly store: LobbyButtonModel }[];
  readonly deckButton: LobbyButtonModel | null;
  readonly requests: readonly {
    readonly text: string;
    readonly approve: LobbyButtonModel;
    readonly deny: LobbyButtonModel;
  }[];
}

export interface LobbyPersonModel {
  readonly id: string;
  /** "Ana (you)". */
  readonly name: string;
  /** "HOST", "PLAYER", "WATCHER" (the words, in capitals as shown). */
  readonly role: string;
  readonly device: string | null;
  /** Which small icon the device line carries (`view/play-platform-mark.ts`); null: none. */
  readonly platform: string | null;
  /** "Seat 1, Seat 2 · Different build". */
  readonly more: string | null;
  /** Their ping in words, "42 ms · Good" (#1419), or null until they report one. */
  readonly ping: string | null;
  /** The ping's band, for a styling hook only: `ping` already says it in words. */
  readonly pingQuality: "good" | "fair" | "poor" | null;
  /** The one-line form the Epic and Competitive panels show: "Ana (you) · Host · Seat 1". */
  readonly line: string;
  /** Their answer to the host's ready check in words, while one runs or just ended (#1490); `line` already carries it. */
  readonly ready?: string | null;
  /** The host's Remove button for this person (a room that offers `remove`; never for the host or yourself), or null. */
  readonly remove?: LobbyButtonModel | null;
}

export interface LobbyPeopleModel {
  readonly heading: string;
  readonly rows: readonly LobbyPersonModel[];
  /** The Epic and Competitive panels list people as one line each. */
  readonly compact: boolean;
}

/** A campaign room's banner (`mc-lobby-campaign`): the run the room plays and the buttons it offers. */
export interface LobbyCampaignModel {
  /** "CAMPAIGN". */
  readonly heading: string;
  /** The run's name. */
  readonly name: string;
  /** "Next: Rise of the Mutants", or null while no issue is composed. */
  readonly issue: string | null;
  /** "Heroes: Storm, Cyclops". */
  readonly heroes: string;
  /** A line under the buttons (the log is too large to share), or null. */
  readonly note?: string | null;
  /** "Waiting on Storm between scenarios." while a hero's player is away at a between-scenarios question; null otherwise. */
  readonly holdingUp?: string | null;
  /** The campaign log (when the room holds a copy) and, for the host, Stop the campaign. */
  readonly buttons: readonly LobbyButtonModel[];
  /** Whose copy of the run is where (`mc-lobby-resume`): the host's Resume panel, or a guest's status line and prompt. */
  readonly resume?: LobbyResumeModel | null;
}

/** How a copy stands, as a styling hook only: each standing also says it in words. */
export type LobbyResumeTone = "ok" | "wait" | "warn" | "none";

/** One seat of the host's Resume panel: the hero, who holds it, and how their copy stands against the table's. */
export interface LobbyResumeRowModel {
  readonly seat: string;
  /** The hero ("Storm"). */
  readonly hero: string;
  /** Who holds the seat. */
  readonly holder: string;
  /** "Up to date", "Catching up", "Newer than yours", "Different from yours", "No copy". */
  readonly standing: string;
  readonly tone: LobbyResumeTone;
  /** "Last played Captain Marvel" when the holder's device held another seat last time; else null. */
  readonly hint: string | null;
}

/** A guest's own line: what this device's copy is doing. */
export interface LobbyResumeOwnModel {
  readonly text: string;
  readonly tone: LobbyResumeTone;
  /** "No copy is kept on this device: ..." with its way out; null while a copy is kept. */
  readonly notKept: string | null;
}

/** The conflict prompt of a guest whose copy differs from the table's. */
export interface LobbyResumePromptModel {
  readonly title: string;
  readonly body: string;
  /** "Replace with the table's copy". */
  readonly replace: LobbyButtonModel;
  /** "Keep mine and leave". */
  readonly keep: LobbyButtonModel;
}

/** The Resume section of a campaign room's banner (`mc-lobby-resume`). Host: `rows` and the notes; guest: `own` and `prompt`. */
export interface LobbyResumeModel {
  /** "RESUME". */
  readonly heading: string;
  readonly rows: readonly LobbyResumeRowModel[];
  /** Why Start is off and how to clear it; null while nothing blocks it. */
  readonly blocked: {
    readonly heading: string;
    readonly reasons: readonly string[];
    readonly how: readonly string[];
  } | null;
  /** "Your copy is older than Ava's." */
  readonly hostBehind: string | null;
  /** The newest holder should host instead: who, and what happens. */
  readonly handTo: string | null;
  readonly own: LobbyResumeOwnModel | null;
  readonly prompt: LobbyResumePromptModel | null;
}

/** The standard seats panel (`mc-lobby-seats`). */
export interface LobbySeatsModel {
  readonly kind: "seats";
  /** The panel's heading; null on a tabbed layout (the tab says it). */
  readonly title: string | null;
  readonly host: boolean;
  /** The host's hint line. */
  readonly hint: string | null;
  /** "Set up the table" / "Set up again"; host only. */
  readonly setup: LobbyButtonModel | null;
  readonly seatCount: LobbySeatCountModel | null;
  /** The table plan; null while nothing is chosen. */
  readonly plan: LobbyPlanModel | null;
  /** A guest's line while the host has not chosen ("The host has not set the table up yet"), or the build mismatch note. */
  readonly note: string | null;
  readonly result: LobbyStartResultModel | null;
  /** What it says when there are no seats at all. */
  readonly noSeats: string | null;
  readonly rows: readonly LobbySeatRowModel[];
  readonly people: LobbyPeopleModel;
  /** The run this room plays; absent in a room that plays no campaign. */
  readonly campaign?: LobbyCampaignModel | null;
}

// ---- Epic ------------------------------------------------------------------------------------------------------------

export interface LobbyEpicTableModel {
  readonly id: string;
  readonly mine: boolean;
  readonly name: string;
  /** "Pod: Bomb Scare · Standard · Waiting". */
  readonly facts: string;
  readonly hostLine: string;
  /** The organizer's rows (rename + pod, difficulty + host, fewer + more seats) and the single buttons (watch, retry, drop). */
  readonly controls: readonly LobbyButtonRow[];
  readonly seats: readonly LobbySeatRowModel[];
}

/** The Epic seats panel (`mc-lobby-epic`) and its tables (`mc-lobby-epic-table`). */
export interface LobbyEpicModel {
  readonly kind: "epic";
  readonly title: string | null;
  readonly hint: string;
  /** The organizer's fewer / more tables, and the time limit with its note; null for everyone else. */
  readonly organizer: {
    readonly tables: LobbyButtonRow;
    readonly limit: LobbyButtonModel;
    readonly note: string;
  } | null;
  /** The time limit as a line, for everyone else. */
  readonly limitLine: string | null;
  readonly tables: readonly LobbyEpicTableModel[];
  readonly people: LobbyPeopleModel;
}

// ---- Competitive -----------------------------------------------------------------------------------------------------

export interface LobbyTeamModel {
  readonly team: string;
  readonly mine: boolean;
  /** "Registration (you)". */
  readonly title: string;
  /** "Sealed · Not ready". */
  readonly status: string;
  readonly seats: readonly { readonly row: LobbySeatRowModel; readonly move: LobbyButtonModel | null }[];
  /** The host with no seat speaks for this side. */
  readonly speak: LobbyButtonModel | null;
  readonly seal: LobbyButtonModel;
  readonly ready: LobbyButtonModel;
}

/** The Competitive seats panel (`mc-lobby-competitive`) and its team card (`mc-lobby-team`). */
export interface LobbyCompetitiveModel {
  readonly kind: "competitive";
  readonly title: string | null;
  readonly detail: string;
  readonly result: LobbyStartResultModel | null;
  /** 1v1 / 2v2 (the host before the start). */
  readonly sizes: LobbyButtonRow | null;
  readonly teams: readonly LobbyTeamModel[];
  readonly people: LobbyPeopleModel;
}

export type LobbySeatsPanelModel = LobbySeatsModel | LobbyEpicModel | LobbyCompetitiveModel;

// ---- Settings --------------------------------------------------------------------------------------------------------

/** A row of the settings. */
export type LobbySettingsItem =
  /** On / Off: the host's button, or (not `pressable`, or a guest) a read-only mark. */
  | {
      readonly kind: "toggle";
      readonly stop: string;
      readonly title: string;
      readonly detail: string;
      readonly on: boolean;
      readonly onLabel: string;
      readonly offLabel: string;
      readonly pressable: boolean;
      readonly command: LobbyEvent;
    }
  /** One choice of a few: the host's button with its detail under it, everyone else just the chosen one. */
  | {
      readonly kind: "choice";
      readonly stop: string;
      readonly title: string;
      readonly detail: string;
      readonly selected: boolean;
      readonly pressable: boolean;
      readonly command: LobbyEvent;
    }
  /** The current game mode: its small box of pictures, name and tagline, and the host's Change. */
  | {
      readonly kind: "mode";
      readonly pictures: readonly PictureSource[];
      readonly title: string;
      readonly tagline: string;
      readonly change: LobbyButtonModel | null;
    }
  /** A guest's line for a mod: "id v1" with Have / Missing, and the Mod Store when missing. */
  | {
      readonly kind: "mod";
      readonly name: string;
      readonly state: string;
      readonly store: LobbyButtonModel | null;
    }
  /** A button on a row of its own (Move to another device). */
  | { readonly kind: "action"; readonly button: LobbyButtonModel }
  /** A plain line of words. */
  | { readonly kind: "text"; readonly text: string; readonly bold?: boolean };

export interface LobbySettingsGroup {
  readonly id: string;
  /** The rule-headed title; null for the group that leads the list. */
  readonly heading: string | null;
  readonly items: readonly LobbySettingsItem[];
}

export interface LobbySettingsModel {
  readonly title: string | null;
  /** "Connecting..." while the room has sent no settings: nothing else shows. */
  readonly loading: string | null;
  /** "Only the host changes these." */
  readonly readOnly: string | null;
  /** What is this player's alone to choose, above the note that the rest is the host's. */
  readonly own?: LobbySettingsItem | null;
  readonly groups: readonly LobbySettingsGroup[];
}

// ---- Chat ------------------------------------------------------------------------------------------------------------

export interface LobbyChatModel {
  readonly title: string | null;
  /** The floating panel: opaque, a heavier border, with Close (and Pop out). */
  readonly floating: boolean;
  /** Chat is turned off in the settings: only `off` shows. */
  readonly enabled: boolean;
  readonly off: string;
  /** The chat is in its own window: only `poppedText` and Bring back show. */
  readonly popped: boolean;
  readonly poppedText: string;
  readonly bringBack: LobbyButtonModel;
  readonly popBlocked: string | null;
  /** Who else can read the chat, on a server whose owner can; null elsewhere. */
  readonly notice: string | null;
  readonly popout: LobbyButtonModel | null;
  readonly close: LobbyButtonModel | null;
  readonly lines: ChatLinesModel;
  readonly compose: {
    readonly value: string;
    readonly placeholder: string;
    readonly sendLabel: string;
    readonly disabled: boolean;
  };
}

/** The closed floating chat's pill (or, while the chat is in its own window, a small card in its place). */
export interface LobbyChatPillModel {
  readonly open: LobbyButtonModel;
  readonly unread: number;
  readonly popped: boolean;
  readonly poppedText: string;
  readonly bringBack: LobbyButtonModel;
}

// ---- Host hand-over (#884) ---------------------------------------------------------------------------------------------

/**
 * The line every device reads while the host changes (`mc-lobby-host-banner`): the host left (a countdown to when claims open,
 * then Host this game), a planned hand-over in flight, the offer aimed at this device (it claims on its own once the game is
 * ready, so the prompt informs and lets the player Decline), or the notice after a change.
 */
export interface LobbyHostBannerModel {
  readonly kind: "vacant" | "finding" | "handing-over" | "offer" | "changed";
  readonly heading: string;
  readonly detail: string | null;
  /** Who was tried and why they could not, already in words ("Ana: is missing a pack"). */
  readonly reasons: readonly string[];
  /** Vacant: when claims open, on this device's clock (`Date.now()` ms); null otherwise. */
  readonly claimsFrom: number | null;
  /** The countdown's words with `{seconds}` in them. */
  readonly countdown: string;
  /** Host this game: shown once `claimsFrom` has passed, and only when this device may claim. */
  readonly claim: LobbyButtonModel | null;
  /** The offer's Decline. */
  readonly decline: LobbyButtonModel | null;
}

/**
 * What the player's own seat is doing between their devices (#886, `mc-lobby-seat-banner`): a claim under way, why a move
 * did not happen (with Close), "your seat is on your other device" or "you're playing on another device" (with the claim).
 */
export interface LobbySeatBannerModel {
  readonly kind: "moving" | "problem" | "moved" | "elsewhere";
  readonly heading: string;
  readonly detail: string | null;
  /** "Continue here" / "Take it back" (`claimSeats()`); null when nothing on this device can claim. */
  readonly claim: LobbyButtonModel | null;
  /** Close, for a problem the player has read. */
  readonly close: LobbyButtonModel | null;
}

// ---- The page --------------------------------------------------------------------------------------------------------

export interface LobbyPageModel {
  /** The session's title picture, faded under the page (`ui/art-backdrop.ts`), or null for the plain page. */
  readonly backdrop?: string | null;
  /** A room server's own background picture (#1454, an object URL): shown in place of `backdrop` once decoded. */
  readonly background?: string | null;
  /** Reduced motion: the background appears with no fade. */
  readonly still?: boolean;
  readonly mode: LobbyLayoutMode;
  readonly phone: boolean;
  /** The panel the tabs show (the stacked layout's "seats" is already "settings"). */
  readonly active: LobbyPanelId;
  readonly header: LobbyHeaderModel;
  /** The host hand-over line, under the header; null when the room is not changing hands (or has no `succession`). */
  readonly hostBanner?: LobbyHostBannerModel | null;
  /** The line about the player's seat on another device (#886), beside the host's; null when there is nothing to say. */
  readonly seatBanner?: LobbySeatBannerModel | null;
  readonly tabs: LobbyTabsModel | null;
  readonly seats: LobbySeatsPanelModel;
  readonly settings: LobbySettingsModel;
  /** Null when the room has no chat panel on this layout. */
  readonly chat: LobbyChatModel | null;
  readonly pill: LobbyChatPillModel | null;
  readonly footer: LobbyFooterModel;
  /** The soft keyboard is up over the Chat tab: the chat takes every pixel, the header and footer give way. */
  readonly compact: boolean;
  /** Whether the floating chat is open (float mode). */
  readonly chatOpen: boolean;
}

declare global {
  interface FeatureEvents {
    [LOBBY_EVENT]: LobbyEvent;
  }
}
