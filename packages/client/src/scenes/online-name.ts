/**
 * "Your name" for online play (issue #880): a small dialog with one text field and Continue, over the screen that needs
 * a name (Play online the first time a room is hosted or joined; Settings' "Online name" row to change it). The name
 * is saved through `setOnlineName` (trimmed, at most 24 characters) and handed back through `onDone`; Cancel leaves it
 * as it was. Modeled on the Title's pop-ups (`scenes/language-popup.ts`): the screen underneath takes no input.
 *
 * The dialog is one element, `mc-online-name-dialog` (`views/online/`), mounted as an overlay. This scene sets its model,
 * handles its one `mc-online-name` event, keeps the accepted text, the press shield, the focus route (ring drawn in the
 * DOM) and the pad's way out of the field.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../views/online/mc-online-name-dialog/mc-online-name-dialog.js";
import { ActivationGate } from "../dom/activation-gate.js";
import { ControlGlyphs } from "../dom/control-glyphs.js";
import { domFocusRing } from "../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../dom/element-region.js";
import { renderDeep } from "../dom/element-render.js";
import { bindStopFocus, collectStops, focusStopsOf } from "../dom/element-stops.js";
import { t } from "../i18n/translate.js";
import { onlineName, setOnlineName } from "../platform/room.js";
import { MAX_ONLINE_NAME_LENGTH, cleanOnlineName } from "../settings.js";
import type { OnlineNameEventDetail } from "../views/online/mc-online-name-dialog/mc-online-name-dialog.types.js";
import { FocusRoute } from "./focus-route.js";
import { SCENES } from "./keys.js";
import { bindTextFieldEscape } from "./text-field-escape.js";

export interface OnlineNameData {
  /** Called with the saved name once the player continues. */
  readonly onDone: (name: string) => void;
  readonly onCancel?: () => void;
}

const ORDER = ["field", "cancel", "continue"];
/** The height a pop-up button's glyph is drawn for. */
const BUTTON_HEIGHT = 48;

export class OnlineNameOverlay extends Phaser.Scene {
  #data: OnlineNameData | null = null;
  /** The name as typed and taken (the field is put back to it, never to a draft). */
  #value = "";
  #problem = false;
  #typing = false;
  #done = false;
  #route: FocusRoute | null = null;
  #glyphs!: ControlGlyphs;
  #mounted: MountedElement<HTMLElementTagNameMap["mc-online-name-dialog"]> | null = null;

  constructor() {
    super(SCENES.onlineName);
  }

  init(data: OnlineNameData): void {
    this.#data = data;
    this.#value = onlineName();
    this.#problem = false;
    this.#done = false;
    this.#typing = false;
  }

  create(): void {
    const { width, height } = this.scale.gameSize;
    // Under the dialog Phaser still hit-tests a press: this zone keeps it from reaching the screen under.
    this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
    const mounted = mountElement(this, "mc-online-name-dialog", { x: 0, y: 0, width, height }, { overlay: true });
    this.#mounted = mounted;
    const { element } = mounted;
    const gate = new ActivationGate(this);
    element.addEventListener("mc-online-name", (event) => {
      // Typing is not a press: it never uses up the frame's one activation.
      if (event.detail.type !== "input" && !gate.take()) return;
      this.#heard(event.detail);
    });
    element.addEventListener("mc-field-focus", (event) => {
      this.#typing = (event as CustomEvent<{ focused: boolean }>).detail.focused;
    });
    this.#glyphs = new ControlGlyphs(this, () => this.#draw());
    // A pad that put the caret in the field can take it out again (B, A or Start), bound before the route.
    bindTextFieldEscape(this, () => {
      const field = this.#field();
      return field ? { focused: this.#typing, blur: () => field.blurInput() } : null;
    });
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      blocked: () => this.#typing,
      onCancel: () => this.#cancel(),
      primary: () => "continue",
    });
    const unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
    const onResize = (): void => this.#draw();
    this.scale.on("resize", onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      gate.destroy();
      unbind();
      this.#glyphs.dispose();
      this.scale.off("resize", onResize, this);
      this.#mounted = null;
    });
    this.#draw(true);
  }

  /** The name field, through the collected stops. */
  #field(): { blurInput(): void; focusInput(): void } | null {
    const element = this.#mounted?.element;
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
    const mounted = this.#mounted;
    if (!mounted) return;
    const { region, element } = mounted;
    const { width, height } = this.scale.gameSize;
    region.setRect({ x: 0, y: 0, width, height });
    this.#glyphs.reset();
    element.model = {
      title: t("online.nameTitle"),
      body: t("online.nameBody"),
      placeholder: t("online.namePlaceholder"),
      value: this.#value,
      maxLength: MAX_ONLINE_NAME_LENGTH,
      problem: this.#problem ? t("online.nameEmpty") : null,
      cancelLabel: t("online.nameCancel"),
      continueLabel: t("online.nameContinue"),
      cancelGlyph: this.#glyphs.glyph("cancel", ["cancel"], "paper", BUTTON_HEIGHT) ?? null,
    };
    this.#glyphs.settled();
    void renderDeep(element).then(() => {
      if (this.#mounted !== mounted) return;
      this.#route?.set(
        ORDER,
        focusStopsOf(element, (target) => region.rectOf(target)),
      );
      if (first) this.#field()?.focusInput();
    });
  }
}
