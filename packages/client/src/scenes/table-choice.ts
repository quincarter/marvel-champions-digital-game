/**
 * "Choose your table" as a popup over Title (#659): `mc-table-choice` over the whole screen, asked once of a player who
 * did not meet it in the first-launch media flow (`table-choice-launch.ts` decides). Any way of closing it answers it;
 * Escape or B leaves the player the table they have.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../components/table-view/mc-table-choice/mc-table-choice.js";
import {
  TABLE_CHOICE_EVENT,
  type TableChoiceDetail,
} from "../components/table-view/mc-table-choice/mc-table-choice.types.js";
import { ControlGlyphs } from "../dom/control-glyphs.js";
import { domFocusRing } from "../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../dom/element-region.js";
import { bindStopFocus, focusStopsOf } from "../dom/element-stops.js";
import { sceneOpen } from "../dom/scene-open.js";
import { SceneRender } from "../dom/scene-render.js";
import { languageNow } from "../i18n/translate.js";
import { onLanguageChange } from "../language-change.js";
import { appSession } from "../session.js";
import { addPressShield } from "../ui/press-shield.js";
import { mediaSetupGlyphsOf } from "../views/media-setup/mc-media-setup-route/media-setup-glyphs.js";
import { markTableChoiceAnswered, settingsAfterTableChoice, tableChoiceWords } from "../view/table-choice.js";
import { layoutChoicesOf } from "../view/table-view-model.js";
import { FocusRoute } from "./focus-route.js";
import { SCENES } from "./keys.js";

export class TableChoiceOverlay extends Phaser.Scene {
  readonly #render = new SceneRender(() => sceneOpen(this));
  #page: MountedElement<HTMLElementTagNameMap["mc-table-choice"]> | null = null;
  #route: FocusRoute | null = null;
  #glyphs!: ControlGlyphs;

  constructor() {
    super(SCENES.tableChoice);
  }

  create(): void {
    this.#render.reopen();
    const { width, height } = this.scale.gameSize;
    addPressShield(this, { x: 0, y: 0, width, height });
    this.#page = mountElement(this, "mc-table-choice", { x: 0, y: 0, width, height }, { overlay: true });
    const { element } = this.#page;
    element.addEventListener(TABLE_CHOICE_EVENT, (event) => this.#heard(event.detail));
    const unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
    this.#glyphs = new ControlGlyphs(this, () => this.#draw());
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      onCancel: () => this.scene.stop(),
      primary: () => "next",
    });
    const unwatch = onLanguageChange(() => this.#draw());
    const onResize = (): void => this.#draw();
    this.scale.on("resize", onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      markTableChoiceAnswered();
      this.#render.close();
      this.scale.off("resize", onResize, this);
      unbind();
      unwatch();
      this.#glyphs.dispose();
      this.#page = null;
    });
    this.#draw();
  }

  #heard(detail: TableChoiceDetail): void {
    if (detail.type !== "use") return;
    appSession().settings = settingsAfterTableChoice(appSession().settings, detail.id);
    this.scene.stop();
  }

  #draw(): void {
    if (!this.#page) return;
    const { width, height } = this.scale.gameSize;
    const { element, region } = this.#page;
    region.setRect({ x: 0, y: 0, width, height });
    element.reducedMotion = appSession().settings.reducedMotion;
    element.words = tableChoiceWords(languageNow());
    element.choices = layoutChoicesOf(appSession().settings);
    // A controller's glyph only: a keyboard's "Esc" would name the key that closes without picking.
    element.confirmGlyph = mediaSetupGlyphsOf(this.#glyphs).confirm;
    this.#glyphs.settled();
    this.#render.render(element, () => {
      const page = this.#page;
      if (!page) return;
      const stops = focusStopsOf(page.element, (target) => page.region.rectOf(target));
      this.#route?.set([...stops.keys()], stops);
    });
  }
}
