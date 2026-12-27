/**
 * Table view: pick the table's layout with the game still live beside the panel, smaller, changing as you pick. Opened from
 * the table's own button, its shortcut or the Pause menu, and closed back to where it was opened from.
 *
 * The page is one Lit element (`mc-table-view-page`); this scene mounts it, holds the table smaller beside it
 * (`scenes/table-view/table-stage.ts`) and saves what is picked. The Board sees the setting change and plays the switch
 * itself (`scenes/board/table-swap.ts`), as it does when the pick is made in Settings.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../views/table-view/mc-table-view-page/mc-table-view-page.js";
import { TABLE_VIEW_EVENT, type TableViewEventDetail } from "../components/table-view/table-view.types.js";
import { ControlGlyphs } from "../dom/control-glyphs.js";
import { domFocusRing } from "../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../dom/element-region.js";
import { bindStopFocus, focusStopsOf } from "../dom/element-stops.js";
import { sceneOpen } from "../dom/scene-open.js";
import { SceneRender } from "../dom/scene-render.js";
import { t } from "../i18n/translate.js";
import { overlays } from "../services/overlays.js";
import { appSession } from "../session.js";
import { addPressShield } from "../ui/press-shield.js";
import { tableViewFit } from "../view/table-view-fit.js";
import { layoutChoicesOf, nextSettingsAfterTableLayout } from "../view/table-view-model.js";
import { FocusRoute } from "./focus-route.js";
import { SCENES } from "./keys.js";
import { TableStage } from "./table-view/table-stage.js";

export interface TableViewData {
  /** Opened from Pause, which has closed for it: closing goes back there. */
  readonly fromPause?: boolean;
}

export class TableViewOverlay extends Phaser.Scene {
  readonly #render = new SceneRender(() => sceneOpen(this));
  #page: MountedElement<HTMLElementTagNameMap["mc-table-view-page"]> | null = null;
  #route: FocusRoute | null = null;
  #glyphs!: ControlGlyphs;
  #stage!: TableStage;
  #fromPause = false;
  #leaving = false;

  constructor() {
    super(SCENES.tableView);
  }

  create(data: TableViewData = {}): void {
    this.#render.reopen();
    this.#fromPause = data.fromPause ?? false;
    this.#leaving = false;
    // Phaser hands a later launch with no data this same object again.
    this.sys.settings.data = {};
    const { width, height } = this.scale.gameSize;
    addPressShield(this, { x: 0, y: 0, width, height });
    this.#stage = new TableStage(this.game, this.scene.key, () => appSession().settings.reducedMotion);
    this.#page = mountElement(this, "mc-table-view-page", { x: 0, y: 0, width, height }, { overlay: true });
    const { element } = this.#page;
    element.addEventListener(TABLE_VIEW_EVENT, (event) => this.#heard(event.detail));
    const unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
    this.#glyphs = new ControlGlyphs(this, () => this.#draw());
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      blocked: () => this.#leaving,
      onCancel: () => void this.#close(),
    });
    const onResize = (): void => this.#draw();
    this.scale.on("resize", onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#render.close();
      this.scale.off("resize", onResize, this);
      unbind();
      this.#glyphs.dispose();
      this.#stage.drop();
      this.#page = null;
    });
    this.#draw();
  }

  /** Panels over the table come and go, and move with the layout, while it is held. */
  override update(): void {
    if (!this.#leaving) this.#stage.follow();
  }

  #heard(detail: TableViewEventDetail): void {
    if (this.#leaving) return;
    switch (detail.type) {
      case "layout":
        appSession().settings = nextSettingsAfterTableLayout(appSession().settings, detail.id);
        return this.#draw();
      case "all-settings":
        return void this.#close(() => overlays.openSettings({ focus: { item: "table-layout", tab: "display" } }));
      case "done":
        return void this.#close();
    }
  }

  /** The panel leaves as the table comes back to the whole screen; then Pause again if it was opened there, then `next`. */
  async #close(next?: () => void): Promise<void> {
    if (this.#leaving) return;
    this.#leaving = true;
    await Promise.all([this.#page?.element.leave(), this.#stage.release()]);
    // The table closed meanwhile (a room game ended): there is nothing to go back to.
    if (!this.sys.isActive()) return;
    if (this.#fromPause) this.scene.launch(SCENES.pause);
    this.scene.stop();
    next?.();
  }

  #draw(): void {
    if (this.#leaving || !this.#page) return;
    const { width, height } = this.scale.gameSize;
    const fit = tableViewFit(width, height);
    this.#stage.hold(fit);
    this.#glyphs.reset();
    const { element, region } = this.#page;
    region.setRect({ x: 0, y: 0, width, height });
    element.reducedMotion = appSession().settings.reducedMotion;
    element.model = {
      fit,
      title: t("tableView.title"),
      layoutTitle: t("tableView.layout"),
      choices: layoutChoicesOf(appSession().settings),
      doneLabel: !this.#fromPause
        ? t("tableView.done")
        : t(fit.panel === "side" ? "tableView.backToMenu" : "tableView.back"),
      doneGlyph: this.#glyphs.glyph("cancel", ["cancel"], "ink", 44) ?? null,
      allSettingsLabel: t("tableView.allSettings"),
      live: t("tableView.live"),
    };
    this.#glyphs.settled();
    this.#render.render(element, () => {
      const page = this.#page;
      if (!page) return;
      this.#route?.set(
        [...layoutChoicesOf(appSession().settings).map(({ id }) => `layout:${id}`), "all-settings", "done"],
        focusStopsOf(page.element, (target) => page.region.rectOf(target)),
      );
    });
  }
}
