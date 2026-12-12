/**
 * "Move to another device" and "Your seat" (#886, docs/seat-moves.md): the sheet over the board, in two forms.
 *
 * - `code`: the device that has the seat shows a claim code, a link and a QR code (`requestSeatCode`), with a countdown
 *   the element ticks itself. If the seat moves while it is open it turns into the notice, or closes when there is none.
 * - `notice`: what became of the player's seat on another device (moved, playing elsewhere, a refused claim, moving), with
 *   the claim button when the room allows it (`claimSeats`). It closes by itself when there is nothing left to say.
 *
 * The scene reads the live room (`roomState`, `onRoomState`) and redraws on every change; `scenes/seat-move-page-model.ts`
 * decides what shows. One element, `mc-seat-move-dialog` (`views/online/`), mounted as an overlay (`OverlayScene`).
 */
import "@mc/ui";
import "../views/online/mc-seat-move-dialog/mc-seat-move-dialog.js";
import { claimSeats, dismissSeatMove, onRoomState, requestSeatCode, roomState } from "../platform/room.js";
import { hasSyncIdentity } from "../platform/seat-identity.js";
import { syncServiceUrl } from "../save-data/transfer-config.js";
import { type SeatMoveSheetData } from "../view/seat-move-model.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";
import { seatMoveLinkOf, seatMovePageOf, type CopyState } from "./seat-move-page-model.js";

/** The height a dialog button's glyph is drawn for. */
const BUTTON_HEIGHT = 44;

export class SeatMoveOverlay extends OverlayScene<"mc-seat-move-dialog"> {
  #sheet: SeatMoveSheetData["sheet"] = "code";
  #copy: CopyState = "idle";
  #hadCode = false;
  #asked = false;
  #dismissOnLeave = false;
  #alive = false;

  constructor() {
    super(SCENES.seatMove);
  }

  init(data?: SeatMoveSheetData): void {
    this.#sheet = data?.sheet ?? "code";
    this.#copy = "idle";
    this.#hadCode = false;
    this.#asked = false;
    this.#dismissOnLeave = false;
  }

  create(): void {
    this.#alive = true;
    this.openOverlay({
      tag: "mc-seat-move-dialog",
      glyphs: true,
      redraw: () => this.#draw(),
      route: { onCancel: () => this.#leave(), primary: () => null },
      onDismiss: () => this.#leave(),
    });
    this.overlay?.element.addEventListener("mc-seat-move", (event) => {
      const detail = event.detail;
      if (detail.type === "dismiss") return;
      if (this.takePress()) this.#press(detail.key);
    });
    const off = onRoomState(() => this.#draw());
    this.events.once("shutdown", () => {
      this.#alive = false;
      off();
    });
    this.#draw();
  }

  #press(key: string): void {
    if (key === "copy") this.#copyLink();
    else if (key === "again") {
      this.#asked = true;
      requestSeatCode();
    } else if (key === "claim") void claimSeats();
    else this.#leave();
  }

  #leave(): void {
    if (this.#dismissOnLeave) dismissSeatMove();
    this.close();
  }

  #copyLink(): void {
    const link = seatMoveLinkOf(roomState(), syncServiceUrl());
    const clipboard = typeof navigator !== "undefined" ? navigator.clipboard : undefined;
    const done = (state: CopyState): void => {
      if (!this.#alive) return;
      this.#copy = state;
      this.#draw();
    };
    if (!link || !clipboard?.writeText) {
      done("failed");
      return;
    }
    clipboard.writeText(link).then(
      () => done("copied"),
      () => done("failed"),
    );
  }

  #draw(): void {
    const glyphs = this.glyphs;
    if (!glyphs || !this.#alive || this.leaving) return;
    const room = roomState();
    const page = seatMovePageOf({
      sheet: this.#sheet,
      room,
      now: Date.now(),
      synced: hasSyncIdentity() && room.server === syncServiceUrl(),
      official: syncServiceUrl(),
      copy: this.#copy,
      hadCode: this.#hadCode,
    });
    if (page.kind === "close") {
      this.close();
      return;
    }
    this.#sheet = page.sheet;
    this.#dismissOnLeave = page.dismissOnLeave;
    if (room.seatMove.code) this.#hadCode = true;
    // A live code is kept; none, and none on its way, is asked for (once a draw's worth: the answer redraws).
    if (page.needsCode && !this.#asked) {
      this.#asked = true;
      requestSeatCode();
    }
    glyphs.reset();
    // Only the button that leaves has a key of its own (B); the others are pressed.
    const leaver = page.model.buttons.find((button) => button.key === "close" || button.key === "watch")?.key;
    const cancel = leaver ? glyphs.glyph("cancel", ["cancel"], "paper", BUTTON_HEIGHT) : undefined;
    const model = { ...page.model, glyphs: cancel && leaver ? { [leaver]: cancel } : {} };
    this.present((element) => {
      element.model = model;
    });
    glyphs.settled();
  }
}
