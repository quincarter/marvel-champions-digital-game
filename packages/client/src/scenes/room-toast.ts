/**
 * The room's "joined" / "left" toasts (issue #880): ink panels with a paper border that slide in at the top right (a
 * phone's come down across the top, full width less the gutters) on any screen while the player is in a room, stack up
 * to three, hold about four seconds and fade. Each has a close button; X on the keyboard and a press of the right
 * stick on a pad dismiss the newest. The scene runs only while a toast shows and stops itself after;
 * `scenes/room-notice-watch.ts` starts it and fills `roomToasts` (`view/room-toast.ts`). It draws nothing: it times
 * the toasts and publishes them (`ui/toast-state.ts`) for `mc-toast` in the chrome layer.
 */
import Phaser from "phaser";
import type { RoomToast as RoomToastModel } from "@mc/ui";
import { t } from "../i18n/translate.js";
import { appSession } from "../session.js";
import { setToasts } from "../ui/toast-state.js";
import { deviceText } from "../view/room-lobby-model.js";
import { ROOM_TOAST_HEIGHT, roomToastFrameAt, roomToastRects, roomToasts, type RoomToast } from "../view/room-toast.js";
import { bindExtraInput } from "./extra-input.js";
import { SCENES } from "./keys.js";

const SOURCE = "room-toast";

/** The toast's words: "quin joined", with their device on the second line. */
export function roomToastWords(toast: RoomToast): { readonly line: string; readonly detail: string | null } {
  const { change } = toast;
  if (change.kind === "unmatched") return { line: t("room.toast.unmatched"), detail: null };
  const name = change.name.trim() || t("room.toast.someone");
  return {
    line: t(change.kind === "joined" ? "room.toast.joined" : "room.toast.left", { name }),
    detail: deviceText(change.device),
  };
}

export class RoomToastScene extends Phaser.Scene {
  #alive = false;

  constructor() {
    super(SCENES.roomToast);
  }

  create(): void {
    this.#alive = true;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#alive = false;
      setToasts(SOURCE, []);
    });
    // Typing in a text field never dismisses (`bindExtraInput` skips it); the pad's R3 is Expand elsewhere, free here.
    bindExtraInput(this, {
      keys: { x: () => roomToasts.dismissTop() },
      intents: { expand: () => roomToasts.dismissTop() },
    });
  }

  override update(): void {
    if (!this.#alive) return;
    const now = performance.now();
    if (roomToasts.expire(now)) return;
    const toasts = roomToasts.toasts;
    if (toasts.length === 0) {
      this.scene.stop();
      return;
    }
    const reduced = appSession().settings.reducedMotion;
    const { width } = this.scale.gameSize;
    const phone = width < 600;
    const rects = roomToastRects(width, toasts.length);
    const models = toasts.map((toast, i): RoomToastModel => {
      const box = rects[i]!;
      const frame = roomToastFrameAt(now - toast.shownAt, reduced);
      const words = roomToastWords(toast);
      return {
        key: `room-toast:${toast.id}`,
        variant: "room",
        box,
        alpha: frame.alpha,
        // From the right edge on a desktop or tablet, down from above on a phone.
        dx: phone ? 0 : frame.slide * (box.width + 24),
        dy: phone ? -frame.slide * (box.y + ROOM_TOAST_HEIGHT) : 0,
        line: words.line,
        detail: words.detail,
        joined: toast.change.kind === "joined",
        closeName: t("trophies.close"),
      };
    });
    setToasts(SOURCE, models, (key, action) => {
      if (action !== "dismiss") return;
      const id = toasts.find((toast) => `room-toast:${toast.id}` === key)?.id;
      if (id !== undefined) roomToasts.dismiss(id);
    });
  }

  debugState(): Record<string, unknown> {
    const rects = roomToastRects(this.scale.gameSize.width, roomToasts.toasts.length);
    return {
      toasts: roomToasts.toasts.map((toast, i) => ({ ...roomToastWords(toast), rect: rects[i] })),
    };
  }
}
