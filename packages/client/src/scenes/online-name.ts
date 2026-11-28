/**
 * "Your name" for online play (issue #880): a small dialog with one text field and Continue, over the screen that needs
 * a name (Play online the first time a room is hosted or joined; Settings' "Online name" row to change it). The name
 * is saved through `setOnlineName` (trimmed, at most 24 characters) and handed back through `onDone`; Cancel leaves it
 * as it was. Modeled on the Title's pop-ups (`scenes/language-popup.ts`): the screen underneath takes no input.
 *
 * The dialog is one element, `mc-online-name-dialog` (`views/online/`), mounted as an overlay by `OverlayScene`
 * (`scenes/overlay/overlay-scene.ts`: the press shield, the focus route, the pad's way out of the field). This scene sets
 * its model, handles its one `mc-online-name` event and keeps the accepted text.
 */
import "@mc/ui";
import "../views/online/mc-online-name-dialog/mc-online-name-dialog.js";
import { collectStops } from "../dom/element-stops.js";
import { t } from "../i18n/translate.js";
import { onlineName, setOnlineName } from "../platform/room.js";
import { MAX_ONLINE_NAME_LENGTH, cleanOnlineName } from "../settings.js";
import type { OnlineNameEventDetail } from "../views/online/mc-online-name-dialog/mc-online-name-dialog.types.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";

export interface OnlineNameData {
  /** Called with the saved name once the player continues. */
  readonly onDone: (name: string) => void;
  readonly onCancel?: () => void;
}

const ORDER = ["field", "cancel", "continue"];
/** The height a pop-up button's glyph is drawn for. */
const BUTTON_HEIGHT = 48;

export class OnlineNameOverlay extends OverlayScene<"mc-online-name-dialog"> {
  #data: OnlineNameData | null = null;
  /** The name as typed and taken (the field is put back to it, never to a draft). */
  #value = "";
  #problem = false;
  #done = false;

  constructor() {
    super(SCENES.onlineName);
  }

  init(data: OnlineNameData): void {
    this.#data = data;
    this.#value = onlineName();
    this.#problem = false;
    this.#done = false;
  }

  create(): void {
    const { element } = this.openOverlay({
      tag: "mc-online-name-dialog",
      glyphs: true,
      redraw: () => this.#draw(),
      // A pad that put the caret in the field can take it out again (B, A or Start).
      field: () => this.#field(),
      route: { onCancel: () => this.#cancel(), primary: () => "continue" },
    })!;
    element.addEventListener("mc-online-name", (event) => {
      // Typing is not a press: it never uses up the frame's one activation.
      if (event.detail.type !== "input" && !this.takePress()) return;
      this.#heard(event.detail);
    });
    this.#draw(true);
  }

  /** The name field, through the collected stops. */
  #field(): { blurInput(): void; focusInput(): void } | null {
    const element = this.overlay?.element;
    const found = element ? collectStops(element).find((stop) => stop.key === "field")?.element : undefined;
    return (found as { blurInput(): void; focusInput(): void } | undefined) ?? null;
  }

  #heard(detail: OnlineNameEventDetail): void {
    if (detail.type === "input") this.#value = detail.text;
    else if (detail.type === "continue") this.#continue();
    else this.#cancel();
  }

  #cancel(): void {
    if (this.#done) return;
    this.#done = true;
    const data = this.#data;
    this.scene.stop();
    data?.onCancel?.();
  }

  #continue(): void {
    if (this.#done) return;
    const name = cleanOnlineName(this.#value);
    if (name === "") {
      this.#problem = true;
      this.#draw();
      return;
    }
    this.#done = true;
    const kept = setOnlineName(name);
    const data = this.#data;
    this.scene.stop();
    data?.onDone(kept);
  }

  /** Sets the dialog's model and gives the route its stops once it has drawn; the first draw puts the caret in the field. */
  #draw(first = false): void {
    const glyphs = this.glyphs;
    if (!glyphs) return;
    glyphs.reset();
    this.present(
      (element) => {
        element.model = {
          title: t("online.nameTitle"),
          body: t("online.nameBody"),
          placeholder: t("online.namePlaceholder"),
          value: this.#value,
          maxLength: MAX_ONLINE_NAME_LENGTH,
          problem: this.#problem ? t("online.nameEmpty") : null,
          cancelLabel: t("online.nameCancel"),
          continueLabel: t("online.nameContinue"),
          cancelGlyph: glyphs.glyph("cancel", ["cancel"], "paper", BUTTON_HEIGHT) ?? null,
        };
        glyphs.settled();
      },
      {
        order: ORDER,
        then: () => {
          if (first) this.#field()?.focusInput();
        },
      },
    );
  }
}
