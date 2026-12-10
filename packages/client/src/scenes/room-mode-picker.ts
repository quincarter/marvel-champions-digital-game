/**
 * "Choose a game mode" (the room host's picker, over the lobby): four boxes of cards, Standard, Epic, Competitive and Campaign,
 * each with its own art, a comic title band and a tagline, and an info panel for the mode in focus. A tap or press
 * picks a box (on a desktop the pointer over a box shows its info first); the Play button hands the pick back to the
 * lobby, which does exactly what its old three buttons did (`scenes/room-lobby.ts`). Every press is a tap (issue #227).
 *
 * The whole dialog is one element, `mc-room-mode-picker` (`views/room-mode/`), made of the boxes and the info panel
 * (`components/room-mode/`). This scene mounts it as an overlay over the lobby, sets its model from the pick and the mode
 * in focus, and handles its one `mc-room-mode` event. It keeps the press shield, the focus route (its ring drawn in the
 * DOM, `dom/dom-ring.ts`; the ring on a box shows that box's info), the room watch and the answers. The shield, the route
 * and the way in are `OverlayScene`'s (`scenes/overlay/overlay-scene.ts`).
 */
import "@mc/ui";
import "../views/room-mode/mc-room-mode-picker/mc-room-mode-picker.js";
import { t } from "../i18n/translate.js";
import { onRoomState } from "../platform/room.js";
import { villainPicture } from "../ui/campaign-chrome.js";
import type { RoomModeEventDetail } from "../components/room-mode/shared/room-mode-events.types.js";
import type { RoomModePickerModel } from "../views/room-mode/mc-room-mode-picker/mc-room-mode-picker.types.js";
import { ROOM_MODES, ROOM_MODE_COPY, modeInFocus, type RoomModeId } from "../view/room-mode-picker.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";

export interface RoomModePickerData {
  /** The mode the room is in now. */
  readonly current: RoomModeId;
  /** The Play press: the lobby's own choose. The sheet closes after it. */
  readonly onChoose: (mode: RoomModeId) => void;
  /** Watch the live room and close when it is gone (off for the dev preview, which has no room). */
  readonly watch?: boolean;
}

const FOCUS_ORDER = [...ROOM_MODES.map((mode) => `mode:${mode}`), "play", "cancel"];

/** The mode a focus stop key names (`mode:epic`), or null. */
const modeOfKey = (key: string | null): RoomModeId | null => ROOM_MODES.find((mode) => key === `mode:${mode}`) ?? null;

export class RoomModePickerOverlay extends OverlayScene<"mc-room-mode-picker"> {
  #data: RoomModePickerData = { current: "standard", onChoose: () => undefined };
  #picked: RoomModeId = "standard";
  #over: RoomModeId | null = null;

  constructor() {
    super(SCENES.roomModePicker);
  }

  init(data: RoomModePickerData): void {
    this.#data = data;
    this.#picked = data.current;
    this.#over = null;
  }

  create(): void {
    const mounted = this.openOverlay({
      tag: "mc-room-mode-picker",
      redraw: () => this.#draw(),
      route: {
        onCancel: () => this.#stop(),
        primary: () => "play",
        onFocusChange: (key) => this.#setOver(modeOfKey(key)),
      },
    })!;
    mounted.element.addEventListener("mc-room-mode", (event) => {
      // A mouse moving over a box is not a press: it never uses up the frame's one activation.
      if (event.detail.type !== "over" && !this.takePress()) return;
      this.#heard(event.detail);
    });
    // The room ending, the connection ending, or the host losing the lobby (a game started) closes the picker: Play
    // would otherwise send a change to a room that is gone.
    const off = this.#data.watch
      ? onRoomState((state) => {
          if (state.role !== "host" || state.connection === "ended" || state.started) this.#stop();
        })
      : null;
    this.events.once("shutdown", () => off?.());
    this.#draw();
  }

  #heard(detail: RoomModeEventDetail): void {
    switch (detail.type) {
      case "pick":
        this.#picked = detail.mode;
        this.#over = null;
        return this.#draw();
      case "over":
        return this.#setOver(detail.mode);
      case "play":
        return this.#play();
      case "cancel":
        return this.#stop();
    }
  }

  /** Shows the info of the mode under the pointer or the ring (null: the pick's). */
  #setOver(mode: RoomModeId | null): void {
    const mounted = this.overlay;
    if (mode === this.#over || !this.sys.isActive() || !mounted) return;
    this.#over = mode;
    mounted.element.model = this.#model();
  }

  #play(): void {
    // Campaign is always Play: the same mode again changes the run (the lobby opens the run picker).
    if (this.#picked === this.#data.current && this.#picked !== "campaign") return;
    this.#data.onChoose(this.#picked);
    this.#stop();
  }

  #stop(): void {
    if (this.sys.isActive()) this.scene.stop();
  }

  #model(): RoomModePickerModel {
    const label = t(ROOM_MODE_COPY[this.#picked].title);
    // Campaign's Play opens the run picker, so it is never "Now: Campaign".
    const same = this.#picked === this.#data.current && this.#picked !== "campaign";
    const focus = ROOM_MODE_COPY[modeInFocus(this.#picked, this.#over)];
    return {
      title: t("room.modes.pick"),
      tiles: ROOM_MODES.map((mode) => ({
        mode,
        title: t(ROOM_MODE_COPY[mode].title),
        tagline: t(ROOM_MODE_COPY[mode].tagline),
        art: ROOM_MODE_COPY[mode].art.map((id) => villainPicture(id)?.url ?? null),
        picked: mode === this.#picked,
        flag: "✔",
      })),
      info: {
        title: t(focus.title),
        tagline: t(focus.tagline),
        facts: focus.facts.map((fact) => ({ label: t(fact.label), text: t(fact.text) })),
      },
      cancelLabel: t("epic.sheet.close"),
      playLabel: same
        ? t("room.modes.current", { mode: label })
        : this.#picked === "campaign"
          ? t("room.modes.campaign.choose")
          : t("room.modes.use", { mode: label }),
      playDisabled: same ? label : undefined,
    };
  }

  /** Sets the dialog's model and gives the route its stops once it has drawn. */
  #draw(): void {
    this.present(
      (element) => {
        element.model = this.#model();
      },
      { order: FOCUS_ORDER },
    );
  }
}
