/**
 * Table view: pick the table's layout with the game still live beside the panel, smaller, changing as you pick. Opened
 * from the table's own button, its shortcut or the Pause menu, and closed back to where it was opened from.
 *
 * The page is one Lit element (`mc-table-view-page`); this scene mounts it, holds the table smaller beside it
 * (`scenes/table-view/table-stage.ts`) and saves what is picked. The Board sees the setting change and plays the switch
 * itself (`scenes/board/table-swap.ts`), as it does when the pick is made in Settings.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../views/table-view/mc-table-view-page/mc-table-view-page.js";
import { prefersLessMotion } from "../components/campaign/shared/entrance.controller.js";
import { onSyncApplied } from "../sync/sync-events.js";
import { watchTableLayout } from "../table-layouts/index.js";
import { LAYOUT_OPTIONS_CHANGE, type LayoutOptionsChange } from "../table-layouts/table-layout.js";
import {
  TABLE_VIEW_EVENT,
  type TableViewEventDetail,
  type TableViewPageModel,
} from "../components/table-view/table-view.types.js";
import { ControlGlyphs } from "../dom/control-glyphs.js";
import { domFocusRing } from "../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../dom/element-region.js";
import { bindStopFocus, focusStopsOf } from "../dom/element-stops.js";
import { sceneInputCovered } from "../dom/dom-region.js";
import { sceneOpen } from "../dom/scene-open.js";
import { SceneRender } from "../dom/scene-render.js";
import { languageNow, t } from "../i18n/translate.js";
import { overlays } from "../services/overlays.js";
import { roomState } from "../platform/room.js";
import { appSession } from "../session.js";
import { addPressShield } from "../ui/press-shield.js";
import { tableViewFit } from "../view/table-view-fit.js";
import type { MinionLayout } from "../view/minion-layout.js";
import { minionLayoutRowInfoOf, nextSettingsAfterMinionLayout } from "../view/settings-rows.js";
import { classicTableOnly, layoutChoicesOf, minionLayoutOffered } from "../view/table-view-model.js";
import { FocusRoute } from "./focus-route.js";
import { SCENES } from "./keys.js";
import { LayoutPick } from "./table-view/layout-pick.js";
import { TableStage } from "./table-view/table-stage.js";

export interface TableViewData {
  /** Opened from Pause, which has closed for it: closing goes back there. */
  readonly fromPause?: boolean;
}

/** The Minions setting's cells, where the chosen layout has a use for it. */
function minionChoice(): TableViewPageModel["minions"] {
  const settings = appSession().settings;
  if (!minionLayoutOffered(settings.tableLayout)) return null;
  const { title, detail, options, selected } = minionLayoutRowInfoOf(settings);
  return {
    title,
    detail,
    cells: options.map(({ value, label }) => ({
      stop: `option:minions-${value}`,
      label,
      selected: value === selected,
      action: { type: "minions", value },
    })),
  };
}

export class TableViewOverlay extends Phaser.Scene {
  readonly #render = new SceneRender(() => sceneOpen(this));
  #page: MountedElement<HTMLElementTagNameMap["mc-table-view-page"]> | null = null;
  #route: FocusRoute | null = null;
  /** A stop asked for, held until a draw has read it. */
  #wanted: string | null = null;
  #glyphs!: ControlGlyphs;
  #stage!: TableStage;
  #pick!: LayoutPick;
  #fromPause = false;
  #leaving = false;

  constructor() {
    super(SCENES.tableView);
  }

  create(data: TableViewData = {}): void {
    this.#render.reopen();
    this.#fromPause = data.fromPause ?? false;
    this.#leaving = false;
    this.#wanted = null;
    // Phaser hands a later launch with no data this same object again.
    this.sys.settings.data = {};
    const { width, height } = this.scale.gameSize;
    addPressShield(this, { x: 0, y: 0, width, height });
    this.#pick = new LayoutPick(() => this.#draw());
    this.#stage = new TableStage(this.game, this.scene.key, () =>
      prefersLessMotion(appSession().settings.reducedMotion),
    );
    this.#page = mountElement(this, "mc-table-view-page", { x: 0, y: 0, width, height }, { overlay: true });
    const { element } = this.#page;
    element.addEventListener(TABLE_VIEW_EVENT, (event) => this.#heard(event.detail));
    // The layout's own options came in or changed: their stops are read again.
    element.addEventListener(LAYOUT_OPTIONS_CHANGE, (event) => {
      this.#wanted = (event as CustomEvent<LayoutOptionsChange | null>).detail?.focus ?? this.#wanted;
      this.#draw();
    });
    const unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
    this.#glyphs = new ControlGlyphs(this, () => this.#draw());
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      blocked: () => this.#leaving,
      onCancel: () => void this.#close(),
      // The panel's body scrolls: Up and Down go line by line through the tiles and options before leaving them.
      page: { has: (key) => /^(layout|option):/.test(key), above: () => null },
      onScroll: (_dx, dy) => this.#page?.element.scroller?.scrollBy({ top: dy }),
      onPage: (direction) => {
        const body = this.#page?.element.scroller;
        body?.scrollBy({ top: direction * body.clientHeight * 0.85 });
      },
    });
    // The layout changed by another way than a press here: on another device, or as its code arrived.
    const unwatch = [onSyncApplied(() => this.#draw()), watchTableLayout(() => this.#draw())];
    const onResize = (): void => this.#draw();
    this.scale.on("resize", onResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#render.close();
      this.scale.off("resize", onResize, this);
      unbind();
      for (const stop of unwatch) stop();
      this.#glyphs.dispose();
      this.#stage.drop();
      this.#page = null;
    });
    this.#draw();
  }

  /**
   * Panels over the table come and go, and move with the layout, while it is held. One that opens by itself above this
   * one (a notice in a room, a sync question) needs an answer, and the table under it: this closes at once for it, to
   * the table and not to Pause.
   */
  override update(): void {
    if (this.#leaving) return;
    if (sceneInputCovered(this)) {
      this.#leaving = true;
      this.scene.stop();
    } else this.#stage.follow();
  }

  #heard(detail: TableViewEventDetail): void {
    if (this.#leaving) return;
    switch (detail.type) {
      case "layout":
        return void this.#pick.pick(detail.id);
      case "minions": {
        const settings = appSession().settings;
        appSession().settings = nextSettingsAfterMinionLayout(settings, detail.value as MinionLayout);
        return void this.#draw();
      }
      case "all-settings":
        return void this.#close(() => overlays.openSettings({ focus: { item: "table-layout", tab: "display" } }));
      case "done":
        return void this.#close();
    }
  }

  /**
   * The panel leaves as the table comes back to the whole screen; then Pause again if it was opened there, then `next`.
   */
  async #close(next?: () => void): Promise<void> {
    if (this.#leaving) return;
    this.#leaving = true;
    await Promise.all([this.#page?.element.leave(), this.#stage.release()]);
    // The table closed meanwhile (a room game ended): there is nothing to go back to.
    if (!this.sys.isActive()) return;
    // Something opened above this one on the way out: it is answered at the table, as in `update`.
    if (sceneInputCovered(this)) return void this.scene.stop();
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
    const classicOnly = classicTableOnly(appSession().store.state.game, roomState());
    region.setRect({ x: 0, y: 0, width, height });
    element.reducedMotion = appSession().settings.reducedMotion;
    element.model = {
      fit,
      title: t("tableView.title"),
      layoutTitle: t("tableView.layout"),
      choices: layoutChoicesOf(appSession().settings),
      language: languageNow(),
      note: this.#pick.note ?? (classicOnly ? t("tableView.classicOnly") : null),
      minions: minionChoice(),
      doneLabel: !this.#fromPause
        ? t("tableView.done")
        : t(fit.panel === "side" ? "tableView.backToMenu" : "tableView.back"),
      doneGlyph: this.#glyphs.glyph("cancel", ["cancel"], "ink", 44) ?? null,
      allSettingsLabel: t("tableView.allSettings"),
      live: t(classicOnly ? "tableView.liveClassicOnly" : "tableView.live"),
    };
    this.#glyphs.settled();
    this.#render.render(element, () => {
      const page = this.#page;
      if (!page) return;
      const stops = focusStopsOf(page.element, (target) => page.region.rectOf(target));
      this.#route?.set(
        [
          ...layoutChoicesOf(appSession().settings).map(({ id }) => `layout:${id}`),
          ...[...stops.keys()].filter((key) => key.startsWith("option:")),
          "all-settings",
          "done",
        ],
        stops,
      );
      if (this.#wanted && stops.has(this.#wanted)) {
        this.#route?.focusKey(this.#wanted);
        this.#wanted = null;
      }
    });
  }
}
