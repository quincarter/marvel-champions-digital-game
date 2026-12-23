/**
 * The deck builder's picker for the ally a deck plans to bring with Cameo (issue #1655). A press on an ally notes it and
 * closes; Close, B, Escape or a tap on the scrim closes without changing anything. Like the other sheets it switches off
 * the launching screen's input while up.
 *
 * The sheet is one element, `mc-cameo-picker` (`components/deck-builder/`), mounted as an overlay region: the grid scrolls
 * natively and every ally is a tap, so a swipe that lifts over one chooses nothing. This scene sets its model and answers
 * its `mc-deck-builder` events.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../components/deck-builder/mc-cameo-picker/mc-cameo-picker.js";
import type { CardId, Deck } from "@mc/content";
import { artLanguageNow } from "../art/art-source.js";
import { PictureLeases } from "../dom/picture-leases.js";
import { onArtChange } from "../language-change.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";
import { cameoPickerModel } from "./deck-builder/model-cameo.js";
import { cardById } from "./deck-builder/pool-data.js";

export interface CameoPickSheetData {
  /** The scene that asked: its pointer input is off while this is up. */
  readonly from: string;
  readonly deck: Deck;
  /** An ally was chosen; the sheet is closing. */
  readonly onPick: (ally: CardId) => void;
  /** The sheet closed, by any route. */
  readonly onClose: () => void;
}

export class CameoPickSheet extends OverlayScene<"mc-cameo-picker"> {
  #data!: CameoPickSheetData;
  #query = "";
  #searching = false;
  #leases = new PictureLeases();

  constructor() {
    super(SCENES.cameoPick);
  }

  create(data: CameoPickSheetData): void {
    this.#data = data;
    this.#query = "";
    this.#searching = false;
    this.#leases = new PictureLeases();
    const mounted = this.openOverlay({
      tag: "mc-cameo-picker",
      silence: data.from,
      redraw: () => this.#draw(),
      field: () => this.overlay?.element.field ?? null,
      // The route stands aside while the caret is in the search box.
      route: { blocked: () => this.#searching },
    });
    if (mounted) this.#leases.watch(mounted.element);
    mounted?.element.addEventListener("mc-search-focus", (event) => {
      this.#searching = event.detail.focused;
    });
    mounted?.element.addEventListener("mc-deck-builder", (event) => {
      const detail = event.detail;
      // Typing is not a press: it never uses up the frame's one activation.
      if (detail.type === "cameo-search") {
        this.#query = detail.text;
        this.#draw();
        return;
      }
      if (!this.takePress()) return;
      if (detail.type === "cameo-pick") this.close(() => data.onPick(detail.cardId as CardId));
      else if (detail.type === "sheet-close") this.close();
    });
    const offArt = onArtChange(() => this.sys.isActive() && this.#draw());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      offArt();
      this.#leases.dispose();
      data.onClose();
    });
    this.#draw();
  }

  #draw(): void {
    this.#leases.begin();
    const model = cameoPickerModel(this.#data.deck, this.#query, {
      cardsById: cardById(),
      lang: artLanguageNow(),
      scan: (source, missing) => {
        const held = this.#leases.image(source);
        return { src: held.src, missing, ...(held.retry !== undefined ? { retry: held.retry } : {}) };
      },
    });
    this.present(
      (element) => {
        element.model = model;
      },
      { before: () => this.#leases.end() },
    );
  }
}
