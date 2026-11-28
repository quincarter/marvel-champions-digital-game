/**
 * Concede in a Civil War Competitive game (issue #883, plan N12 A): "Concede for the team" and, in a 2v2, "Leave alone",
 * each with what it does in words, and Cancel. Opened by Pause in place of the single confirm. The choices and the
 * command each sends are `view/competitive-concede.ts`; the engine decides what a concession means.
 *
 * The box is `mc-competitive-concede` mounted as an overlay (`scenes/overlay/overlay-scene.ts`); the scene keeps the
 * commands.
 */
import "../components/competitive-concede/mc-competitive-concede/mc-competitive-concede.js";
import { t } from "../i18n/translate.js";
import { appSession } from "../session.js";
import { concedeChoicesOf, type ConcedeChoice } from "../view/competitive-concede.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";

export class CompetitiveConcedeOverlay extends OverlayScene<"mc-competitive-concede"> {
  constructor() {
    super(SCENES.competitiveConcede);
  }

  create(): void {
    this.openOverlay({
      tag: "mc-competitive-concede",
      motion: true,
      redraw: () => this.#draw(),
      onPress: (key) => {
        if (key === "cancel") this.close();
        else {
          const choice = this.#choices().find((candidate) => candidate.id === key);
          if (choice) void this.#send(choice);
        }
      },
      route: { primary: () => "cancel" },
    });
    this.#draw();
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
      this.close();
    }
  }

  #draw(): void {
    const choices = this.#choices();
    this.present(
      (element) => {
        element.model = {
          choices: choices.map((choice) => ({ id: choice.id, label: t(choice.labelKey), detail: t(choice.detailKey) })),
          cancelLabel: t("comp.over.cancel"),
          label: t("comp.concede.title"),
        };
      },
      { order: [...choices.map((choice) => choice.id), "cancel"] },
    );
  }
}
