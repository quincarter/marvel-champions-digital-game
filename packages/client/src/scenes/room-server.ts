/**
 * "Room server" (issue #1395): a dialog over Play online or Settings > More that points online rooms (host, join, watch, Live now) at
 * the official server or at a self-hosted `@mc/room-server`. Choosing Official saves at once and closes (one tap back);
 * Custom takes an address that has to pass Check (`/health`: the server's name and version) before Save keeps it. Saved
 * through `setRoomServer`, which refuses while this device is in a room: the dialog then says to leave the room first
 * and stays open. Cancel leaves the setting as it was. With `join` (#1456) it is a step on the way into a room: it opens on
 * the address the link named, checked at once, and its Save is "Join". Modeled on the online name prompt (`scenes/online-name.ts`).
 *
 * The dialog is one element, `mc-room-server-dialog` (`views/online/`), mounted by `OverlayScene`. This scene holds
 * the dialog state (`view/room-server-dialog-model.ts`, where the rules are) and sets the element's model.
 */
import "@mc/ui";
import "../views/online/mc-room-server-dialog/mc-room-server-dialog.js";
import { t } from "../i18n/translate.js";
import { MAX_ROOM_SERVER_LENGTH } from "../live/room-server.js";
import { checkRoomServerAddress, roomServerSetting, setRoomServer } from "../platform/room-server.js";
import { CLIENT_VERSION } from "../version.js";
import {
  answerRoomServerCheck,
  chooseRoomServerMode,
  OFFICIAL_ADDRESS,
  openRoomServerDialog,
  openRoomServerJoin,
  refuseRoomServerSave,
  roomServerDialogViewOf,
  roomServerSaveOf,
  startRoomServerCheck,
  typeRoomServerText,
  type RoomServerDialogState,
} from "../view/room-server-dialog-model.js";
import type { RoomServerEventDetail } from "../views/online/mc-room-server-dialog/mc-room-server-dialog.types.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";

export interface RoomServerData {
  /** Called once the setting is saved. */
  readonly onDone: () => void;
  readonly onCancel?: () => void;
  /**
   * Asked on the way into a room. `address`: the server the join link named; without one, the code was not found and the
   * player may know another server.
   */
  readonly join?: { readonly address?: string };
}

/** The height a pop-up button's glyph is drawn for. */
const BUTTON_HEIGHT = 48;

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
    const opened = data.join
      ? openRoomServerJoin(roomServerSetting(), data.join.address)
      : openRoomServerDialog(roomServerSetting());
    this.#state = { ...opened, checkId: this.#state.checkId + 1 };
    this.#done = false;
  }

  create(): void {
    const { element } = this.openOverlay({
      tag: "mc-room-server-dialog",
      glyphs: true,
      redraw: () => this.#draw(),
      // A pad that put the caret in the field can take it out again (B, A or Start).
      field: () => this.overlay?.element.field ?? null,
      route: { onCancel: () => this.#cancel(), primary: () => "save" },
    })!;
    element.addEventListener("mc-room-server", (event) => {
      // Typing is not a press: it never uses up the frame's one activation.
      if (event.detail.type !== "input" && !this.takePress()) return;
      this.#heard(event.detail);
    });
    this.#draw();
    // The link named the server: its name shows without another press, and nothing joins until Join.
    if (this.#data?.join?.address) this.#check();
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
      case "check":
        this.#check();
        return;
      case "save": {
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

  #save(address: string): void {
    if (!setRoomServer(address)) {
      this.#set(refuseRoomServerSave(this.#state));
      return;
    }
    this.#done = true;
    const data = this.#data;
    this.scene.stop();
    data?.onDone();
  }

  #cancel(): void {
    if (this.#done) return;
    this.#done = true;
    const data = this.#data;
    this.scene.stop();
    data?.onCancel?.();
  }

  /** Sets the dialog's model and gives the route its stops once it has drawn. */
  #draw(): void {
    const glyphs = this.glyphs;
    if (!glyphs) return;
    glyphs.reset();
    const state = this.#state;
    const view = roomServerDialogViewOf(state, CLIENT_VERSION, t("online.roomServerLeaveFirst"));
    const join = this.#data?.join;
    this.present((element) => {
      element.model = {
        title: t("online.roomServerTitle"),
        body: t(
          !join ? "online.roomServerBody" : join.address ? "online.roomServerJoinLink" : "online.roomServerJoinAsk",
        ),
        mode: state.mode,
        fixed: join?.address !== undefined,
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
        notes: view.notes,
        cancelLabel: t("online.roomServerCancel"),
        saveLabel: t(join ? "online.joinGo" : "online.roomServerSave"),
        ...(view.saveBlocked ? { saveDisabled: t("online.roomServerNeedsCheck") } : {}),
        cancelGlyph: glyphs.glyph("cancel", ["cancel"], "paper", BUTTON_HEIGHT) ?? null,
      };
      glyphs.settled();
    });
  }
}
