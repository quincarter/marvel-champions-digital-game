/**
 * "Room server" (issue #1395): a dialog over Play online or Settings > More that points online rooms (host, join, watch, Live now) at
 * the official server or at a self-hosted `@mc/room-server`. Choosing Official saves at once and closes (one tap back);
 * Custom takes an address that has to pass Check (`/health`: the server's name and version) before Save keeps it. Saved
 * through `setRoomServer`, which refuses while this device is in a room: the dialog then says to leave the room first
 * and stays open. Cancel leaves the setting as it was. With `ask` (#1456) it is a step on the way into a room or a live
 * game, or a server found on the network (#1454): it opens on that address, checked at once, and its Save is "Join", "Watch" or "Use". Modeled on the online name prompt (`scenes/online-name.ts`).
 *
 * A server that asks for a recovery code or an account (#1454) has the player get one first, where this device has none:
 * Cloud sync opens over the dialog, which checks again once it closes; Account is a screen of its own.
 *
 * The dialog is one element, `mc-room-server-dialog` (`views/online/`), mounted by `OverlayScene`. This scene holds
 * the dialog state (`view/room-server-dialog-model.ts`, where the rules are) and sets the element's model.
 */
import "@mc/ui";
import "../views/online/mc-room-server-dialog/mc-room-server-dialog.js";
import { t, type MessageKey } from "../i18n/translate.js";
import { MAX_ROOM_SERVER_LENGTH } from "@mc/sync-worker/room-server-address";
import { MAX_SERVER_PASSWORD_UNITS } from "@mc/sync-worker/room-access-protocol";
import { checkRoomServerAddress, enterRoomServer, roomServerSetting, setRoomServer } from "../platform/room-server.js";
import { announceRoomAccess } from "../live/room-access.js";
import { oncePasswordSettled } from "../platform/room-password.js";
import { CLIENT_VERSION } from "../version.js";
import {
  answerRoomServerCheck,
  answerRoomServerEntry,
  chooseRoomServerMode,
  lanServerOf,
  OFFICIAL_ADDRESS,
  openRoomServerDialog,
  openRoomServerJoin,
  refuseRoomServerSave,
  roomServerDialogViewOf,
  roomServerSaveOf,
  roomServerWantsPassword,
  startRoomServerCheck,
  startRoomServerEntry,
  typeRoomServerPassword,
  typeRoomServerText,
  type RoomServerDialogState,
} from "../view/room-server-dialog-model.js";
import type {
  RoomServerDialogModel,
  RoomServerEventDetail,
} from "../views/online/mc-room-server-dialog/mc-room-server-dialog.types.js";
import type { PasswordFor } from "./room-password.js";
import { canOpenAccount, openAccountFrom } from "./account/open-account.js";
import type { SyncDataSceneData } from "./sync-data.js";
import { CHROME_SCENES, SCENES } from "./keys.js";
import type { OnlineData } from "./online.js";
import { OverlayScene } from "./overlay/overlay-scene.js";
import { lockInput, releaseInput } from "./overlay/silenced-input.js";

/** Why the dialog came up by itself, rather than from the setting. */
export type RoomServerAsk =
  /** On the way into a room. `address`: the server its link named; without one, the code was not found and the player may know another server. `room`: what is being joined, to come back to from Account. */
  | { readonly kind: "join"; readonly address?: string; readonly room: string }
  /** The player picked it from the servers on their network (#1454): saved like one they typed. */
  | { readonly kind: "use"; readonly address: string }
  /** On the way into a live game from its watch link. */
  | { readonly kind: "watch"; readonly address: string }
  /**
   * The server wants its password, and for what: the room this device is in, the game on the board, the people who watch
   * that game, or a game being watched (`scenes/room-password.ts`). The dialog closes by itself once nothing waits for it.
   */
  | { readonly kind: "locked"; readonly address: string; readonly waiting: PasswordFor };

export interface RoomServerData {
  /**
   * Called once the setting is saved, or the password it asked for was right. `lan`: on the way into a room or a live
   * game, the player chose a LAN game's server (#956). It is there for that game alone, so it was not saved.
   */
  readonly onDone: (lan?: string) => void;
  readonly onCancel?: () => void;
  readonly ask?: RoomServerAsk;
}

/** The height a pop-up button's glyph is drawn for. */
const BUTTON_HEIGHT = 48;

const LOCKED_BODY = {
  room: "online.roomServerJoinLocked",
  game: "online.roomServerGameLocked",
  stream: "online.roomServerStreamLocked",
  watch: "online.roomServerWatchLocked",
} as const;

/** What the dialog says it is for. */
function bodyKeyOf(ask: RoomServerAsk | undefined): MessageKey {
  switch (ask?.kind) {
    case undefined:
      return "online.roomServerBody";
    case "locked":
      return LOCKED_BODY[ask.waiting];
    case "join":
      return ask.address ? "online.roomServerJoinLink" : "online.roomServerJoinAsk";
    case "use":
      return "online.roomServerUseBody";
    case "watch":
      // The server in use already: only its password is missing.
      return ask.address === roomServerSetting() ? "online.roomServerJoinLocked" : "online.roomServerWatchLink";
  }
}

const SAVE_LABEL = {
  join: "online.joinGo",
  watch: "online.liveWatch",
  use: "online.homeServerUse",
  locked: "online.roomServerSave",
} as const;

const SAVE_BLOCKED = {
  check: "online.roomServerNeedsCheck",
  password: "online.roomServerNeedsPassword",
  asking: "online.roomServerChecking",
} as const;

export class RoomServerOverlay extends OverlayScene<"mc-room-server-dialog"> {
  #data: RoomServerData | null = null;
  #state: RoomServerDialogState = openRoomServerDialog("");
  #done = false;

  constructor() {
    super(SCENES.roomServer);
  }

  init(data: RoomServerData): void {
    this.#data = data;
    // The check id keeps counting across opens, so a late answer to an earlier open is dropped.
    const opened = data.ask
      ? openRoomServerJoin(roomServerSetting(), data.ask.address)
      : openRoomServerDialog(roomServerSetting());
    this.#state = { ...opened, checkId: this.#state.checkId + 1 };
    this.#done = false;
  }

  create(): void {
    const ask = this.#data?.ask;
    const { element } = this.openOverlay({
      tag: "mc-room-server-dialog",
      glyphs: true,
      redraw: () => this.#draw(),
      // A pad that put the caret in the field can take it out again (B, A or Start).
      field: () => this.overlay?.element.field ?? null,
      route: {
        onCancel: () => this.#cancel(),
        primary: () => "save",
        blocked: () => this.scene.isActive(SCENES.syncData),
      },
      // It comes up by itself over a game or a link's loading screen, where nothing under it may be pressed meanwhile.
      ...(ask && ask.kind !== "join" && ask.kind !== "use"
        ? { silence: { where: (scene) => !CHROME_SCENES.has(scene.scene.key) } }
        : {}),
    })!;
    if (ask?.kind === "locked") this.scene.bringToTop();
    element.addEventListener("mc-room-server", (event) => {
      // Typing is not a press: it never uses up the frame's one activation.
      if (event.detail.type !== "input" && event.detail.type !== "password" && !this.takePress()) return;
      this.#heard(event.detail);
    });
    this.#draw();
    if (ask?.kind === "locked") {
      // Also when it was entered elsewhere while this screen was still coming up.
      this.events.once(
        "shutdown",
        oncePasswordSettled(ask.address, () => this.#close()),
      );
      if (this.#done) return;
    }
    // An address that is already there is checked at once: its name (and whether it wants a password) shows without
    // another press, and nothing is saved or joined until Save or Join.
    if (this.#state.mode === "custom") this.#check();
  }

  #heard(detail: RoomServerEventDetail): void {
    if (this.#done) return;
    switch (detail.type) {
      case "choose":
        // Official is one tap back to the official server: it saves and closes.
        if (detail.mode === "official") this.#save(OFFICIAL_ADDRESS);
        else this.#set(chooseRoomServerMode(this.#state, detail.mode));
        return;
      case "input":
        this.#set(typeRoomServerText(this.#state, detail.text));
        return;
      case "password":
        this.#set(typeRoomServerPassword(this.#state, detail.text));
        return;
      case "check":
        this.#check();
        return;
      case "open":
        if (detail.where === "account") openAccountFrom(this, this.#joinAgain());
        else this.#openSync();
        return;
      case "save": {
        if (roomServerWantsPassword(this.#state)) {
          this.#enter();
          return;
        }
        const address = roomServerSaveOf(this.#state);
        if (address !== null) this.#save(address);
        return;
      }
      case "cancel":
        this.#cancel();
        return;
    }
  }

  /** Takes a new state and draws it unless only the typed text moved (a redraw would reset the caret). */
  #set(state: RoomServerDialogState): void {
    const before = this.#state;
    if (state === before) return;
    this.#state = state;
    // Check and Save switch on and off with the text (empty or not), so a typed change that flips either redraws too.
    const was = roomServerDialogViewOf(before, CLIENT_VERSION, "");
    const now = roomServerDialogViewOf(state, CLIENT_VERSION, "");
    if (
      state.mode !== before.mode ||
      state.checked !== before.checked ||
      state.leaveFirst !== before.leaveFirst ||
      state.entry !== before.entry ||
      was.checkBlocked !== now.checkBlocked ||
      was.saveBlocked !== now.saveBlocked
    ) {
      this.#draw();
    }
  }

  #check(): void {
    const started = startRoomServerCheck(this.#state);
    if (!started) return;
    this.#state = started.state;
    this.#draw();
    void checkRoomServerAddress(started.text).then((result) => {
      if (!this.#done) this.#set(answerRoomServerCheck(this.#state, started.id, result));
    });
  }

  /** What Account's Back opens Play online with: the room on its way, on this server, so the dialog comes up for it again. */
  #joinAgain(): OnlineData | undefined {
    const ask = this.#data?.ask;
    const checked = this.#state.checked?.result;
    return ask?.kind === "join" && checked?.ok ? { join: ask.room, joinServer: checked.url } : undefined;
  }

  /** Cloud sync draws its own full-screen panel: this one steps aside until it closes, then asks the server again. */
  #openSync(): void {
    const lease = lockInput(this);
    let closed = false;
    // Closed under it (the password was entered in another tab): the next dialog starts with its input on.
    this.events.once("shutdown", () => {
      closed = true;
      releaseInput([lease]);
    });
    this.sys.setVisible(false);
    this.scene.launch(SCENES.syncData, { accountBack: this.#joinAgain() } satisfies SyncDataSceneData);
    this.scene.get(SCENES.syncData)?.events.once("shutdown", () => {
      releaseInput([lease], true);
      if (closed || this.#done) return;
      this.sys.setVisible(true);
      this.#draw();
      this.#check();
    });
  }

  /** What this player can do about a code or an account they don't have, from here. */
  #need(lacks: "code" | "account"): NonNullable<RoomServerDialogModel["need"]> {
    const account = canOpenAccount(this) ? [{ key: "account" as const, label: t("online.roomServerNeed.signIn") }] : [];
    const code = lacks === "code" ? [{ key: "code" as const, label: t("online.roomServerNeed.useCode") }] : [];
    const actions = [...account, ...code];
    const text = t(`online.roomServerNeed.${lacks}`);
    return {
      title: t("online.roomServerNeed.title"),
      text: actions.length > 0 ? text : `${text} ${t("online.roomServerNeed.later")}`,
      actions,
    };
  }

  /** Gives the server the typed password; let in, the dialog goes on to what Save was pressed for. */
  #enter(): void {
    const started = startRoomServerEntry(this.#state);
    if (!started) return;
    const { password } = this.#state;
    this.#state = started.state;
    this.#draw();
    void enterRoomServer(started.url, password, started.server).then((failure) => {
      if (this.#done) return;
      const before = this.#state;
      this.#set(answerRoomServerEntry(before, started.id, failure));
      if (failure || this.#state === before) return;
      const address = roomServerSaveOf(this.#state);
      if (address !== null) this.#save(address);
    });
  }

  #save(address: string): void {
    const kind = this.#data?.ask?.kind;
    const lan = kind === "join" || kind === "watch" ? lanServerOf(this.#state) : null;
    if (lan !== null && address !== OFFICIAL_ADDRESS) {
      if (this.#close()) this.#data?.onDone(lan);
      return;
    }
    // A room's own server may not be the one in use (a reload after another tab changed it), and stays the room's alone.
    // Entered in another tab since: what waits for it is told all the same.
    if (kind === "locked") announceRoomAccess(address);
    else if (!setRoomServer(address)) {
      this.#set(refuseRoomServerSave(this.#state));
      return;
    }
    if (this.#close()) this.#data?.onDone();
  }

  #cancel(): void {
    if (this.#close()) this.#data?.onCancel?.();
  }

  /** False when it was closed already. */
  #close(): boolean {
    if (this.#done) return false;
    this.#done = true;
    this.scene.stop();
    return true;
  }

  /** Sets the dialog's model and gives the route its stops once it has drawn. */
  #draw(): void {
    const glyphs = this.glyphs;
    if (!glyphs) return;
    glyphs.reset();
    const state = this.#state;
    const view = roomServerDialogViewOf(state, CLIENT_VERSION, t("online.roomServerLeaveFirst"));
    const ask = this.#data?.ask;
    this.present((element) => {
      element.model = {
        title: t("online.roomServerTitle"),
        body: t(bodyKeyOf(ask)),
        mode: state.mode,
        fixed: ask?.address !== undefined,
        locked: ask?.kind === "locked",
        officialLabel: t("online.roomServerOfficial"),
        customLabel: t("online.roomServerCustom"),
        placeholder: t("online.roomServerPlaceholder"),
        value: state.value,
        maxLength: MAX_ROOM_SERVER_LENGTH,
        checkLabel: t("online.roomServerCheck"),
        ...(view.checkBlocked === "address"
          ? { checkDisabled: t("online.roomServerNeedsAddress") }
          : view.checkBlocked === "checking"
            ? { checkDisabled: t("online.roomServerChecking") }
            : {}),
        ...(view.password
          ? {
              password: {
                label: t("online.roomServerPassword"),
                value: state.password,
                maxLength: MAX_SERVER_PASSWORD_UNITS,
                invalid: state.entry === "wrong",
                disabled: state.entry === "asking",
              },
            }
          : {}),
        notes: view.notes,
        ...(view.lacks ? { need: this.#need(view.lacks) } : {}),
        ...(view.privacy ? { privacy: t("online.roomServerPrivacy") } : {}),
        cancelLabel: t("online.roomServerCancel"),
        saveLabel: t(ask ? SAVE_LABEL[ask.kind] : "online.roomServerSave"),
        ...(view.saveBlocked === "join"
          ? { saveDisabled: t(`online.roomServerNeedsJoin.${view.lacks ?? "code"}`) }
          : view.saveBlocked
            ? { saveDisabled: t(SAVE_BLOCKED[view.saveBlocked]) }
            : {}),
        cancelGlyph: glyphs.glyph("cancel", ["cancel"], "paper", BUTTON_HEIGHT) ?? null,
      };
      glyphs.settled();
    });
  }
}
