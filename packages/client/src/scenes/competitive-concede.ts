/**
 * Concede in a Civil War Competitive game (issue #883, plan N12 A): "Concede for the team" and, in a 2v2, "Leave alone",
 * each with what it does in words, and Cancel. Opened by Pause in place of the single confirm. The choices and the
 * command each sends are `view/competitive-concede.ts`; the engine decides what a concession means.
 *
 * The box is `mc-competitive-concede` mounted as an overlay (`dom/element-popup.ts`); the scene keeps the press shield,
 * the focus route and the commands.
 */
import Phaser from "phaser";
import "../components/competitive-concede/mc-competitive-concede/mc-competitive-concede.js";
import { domFocusRing } from "../dom/dom-ring.js";
import { ElementPopup } from "../dom/element-popup.js";
import { settleElements } from "../dom/element-settle.js";
import { bindStopFocus, focusStopsOf } from "../dom/element-stops.js";
import { t } from "../i18n/translate.js";
import { appSession } from "../session.js";
import { concedeChoicesOf, type ConcedeChoice } from "../view/competitive-concede.js";
import { FocusRoute } from "./focus-route.js";
import { SCENES } from "./keys.js";

export class CompetitiveConcedeOverlay extends Phaser.Scene {
  #route: FocusRoute | null = null;
  #popup!: ElementPopup<"mc-competitive-concede">;
  #unbind: (() => void) | null = null;
  #drawn = 0;

  constructor() {
    super(SCENES.competitiveConcede);
  }

  create(): void {
    const { width, height } = this.scale.gameSize;
    this.add.zone(0, 0, width, height).setOrigin(0, 0).setInteractive();
    this.#popup = new ElementPopup(this, "mc-competitive-concede", {
      onActivate: (key) => {
        if (key === "cancel") this.#close();
        else {
          const choice = this.#choices().find((candidate) => candidate.id === key);
          if (choice) void this.#send(choice);
        }
      },
      onDismiss: () => this.#close(),
    });
    this.#unbind = bindStopFocus(this.#popup.element, (key) => this.#route?.focusKey(key));
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      blocked: () => this.#popup.leaving,
      onCancel: () => this.#close(),
      primary: () => "cancel",
    });
    const redraw = (): void => this.#draw();
    this.scale.on("resize", redraw, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off("resize", redraw, this);
      this.#unbind?.();
    });
    this.#draw();
  }

  #close(): void {
    this.#popup.close();
  }

  #choices(): readonly ConcedeChoice[] {
    const { game, perspectiveId } = appSession().store.state;
    return game && perspectiveId ? concedeChoicesOf(game, perspectiveId) : [];
  }

  async #send(choice: ConcedeChoice): Promise<void> {
    const ok = await appSession().store.dispatch(choice.command);
    if (ok) {
      // The pause sheet underneath goes too: the game is over (the team) or this seat is out (alone). Whether or not
      // this sheet was already leaving when the dispatch came back (Escape while it was awaited).
      if (this.scene.isActive(SCENES.pause)) this.scene.stop(SCENES.pause);
      this.#close();
    }
  }

  #draw(): void {
    const choices = this.#choices();
    const element = this.#popup.element;
    element.model = {
      choices: choices.map((choice) => ({ id: choice.id, label: t(choice.labelKey), detail: t(choice.detailKey) })),
      cancelLabel: t("comp.over.cancel"),
    };
    this.#popup.fit();
    const draw = ++this.#drawn;
    void settleElements(element).then(() => {
      if (draw !== this.#drawn || !this.sys.isActive()) return;
      const stops = focusStopsOf(element, (target) => this.#popup.region.rectOf(target));
      this.#route?.set([...choices.map((choice) => choice.id), "cancel"], stops);
    });
  }
}
