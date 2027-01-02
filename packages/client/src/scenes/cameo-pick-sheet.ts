/**
 * The deck builder's picker for the ally a deck plans to bring with Cameo (issue #1655). A press on an ally notes it and
 * closes; Close, B, Escape or a tap on the scrim closes without changing anything. Like the other sheets it switches off
 * the launching screen's input while up.
 *
 * The sheet is one element, `mc-cameo-picker` (`components/deck-builder/`), mounted as an overlay region: the grid scrolls
 * natively and every ally is a tap, so a swipe that lifts over one chooses nothing. This scene sets its model, has the
 * search worker rank what is typed, opens Inspect over itself for a hold, and answers the `mc-deck-builder` events.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../components/deck-builder/mc-cameo-picker/mc-cameo-picker.js";
import type { CardId, Deck } from "@mc/content";
import type { DeckLiftSettings } from "@mc/engine";
import { artLanguageNow } from "../art/art-source.js";
import { PictureLeases } from "../dom/picture-leases.js";
import { currentPoolKey } from "../content/pool.js";
import { DeckSearchClient } from "../view/deck-search-client.js";
import { onArtChange, onLanguageChange } from "../language-change.js";
import { SCENES } from "./keys.js";
import { OverlayScene } from "./overlay/overlay-scene.js";
import { cameoPickerModel, cameoSearchDocuments, type CameoNames } from "./deck-builder/model-cameo.js";
import { cardById } from "./deck-builder/pool-data.js";
import { allyNeedEnvNow } from "./deck-builder/ally-need-env.js";
import { allyNeedMark } from "../view/ally-need-words.js";
import { cardTextReady } from "../view/card-text.js";

export interface CameoPickSheetData {
  /** The scene that asked: its pointer input is off while this is up. */
  readonly from: string;
  readonly deck: Deck;
  /** The pack settings the builder judges the deck under. */
  readonly lifts: DeckLiftSettings | undefined;
  /** An ally was chosen; the sheet is closing. */
  readonly onPick: (ally: CardId) => void;
  /** The sheet closed, by any route. */
  readonly onClose: () => void;
}

export class CameoPickSheet extends OverlayScene<"mc-cameo-picker"> {
  #data!: CameoPickSheetData;
  #query = "";
  /** The typed text's matches; the last ones stay up until the worker answers a newer text. */
  #ranked: readonly string[] | null = null;
  #search: DeckSearchClient | null = null;
  #searching = false;
  #leases = new PictureLeases();

  constructor() {
    super(SCENES.cameoPick);
  }

  create(data: CameoPickSheetData): void {
    this.#data = data;
    this.#query = "";
    this.#ranked = null;
    const search = new DeckSearchClient();
    this.#search = search;
    this.#searching = false;
    this.#leases = new PictureLeases();
    const mounted = this.openOverlay({
      tag: "mc-cameo-picker",
      silence: data.from,
      redraw: () => this.#draw(),
      field: () => this.overlay?.element.field ?? null,
      // The route stands aside while the caret is in the search box, or Inspect is up.
      route: { blocked: () => this.#searching || this.scene.isActive(SCENES.inspect) },
    });
    if (mounted) this.#leases.watch(mounted.element);
    mounted?.element.addEventListener("mc-search-focus", (event) => {
      this.#searching = event.detail.focused;
    });
    mounted?.element.addEventListener("mc-deck-builder", (event) => {
      const detail = event.detail;
      // Typing is not a press: it never uses up the frame's one activation.
      if (detail.type === "cameo-search") {
        this.#find(detail.text);
        return;
      }
      if (!this.takePress()) return;
      if (detail.type === "cameo-pick") this.close(() => data.onPick(detail.cardId as CardId));
      else if (detail.type === "cameo-inspect") this.#inspect(detail.cardId);
      else if (detail.type === "sheet-close") this.close();
    });
    // The card language's text can arrive after the sheet is up: its names are shown and searched from then on.
    const again = (): void => void (this.sys.isActive() && this.#find(this.#query));
    const offArt = onArtChange(again);
    const offLanguage = onLanguageChange(again);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      offArt();
      offLanguage();
      this.#leases.dispose();
      search.destroy();
      this.#search = null;
      data.onClose();
    });
    this.#draw();
  }

  #env(): CameoNames {
    return { cardsById: cardById(), lang: artLanguageNow() };
  }

  /** Ranks `text` in the worker; an emptied box lists every ally again at once. */
  #find(text: string): void {
    this.#query = text;
    const search = this.#search;
    if (!search) return;
    if (text.trim() === "") {
      search.cancel();
      this.#ranked = null;
      return this.#draw();
    }
    const env = this.#env();
    const names = cardTextReady(env.lang) ? "names" : "bare";
    search.setDocuments(cameoSearchDocuments(this.#data.deck, env), `${currentPoolKey()}:${env.lang}:${names}`);
    search.search(text, (ranked) => {
      if (this.#search !== search) return;
      this.#ranked = ranked.map((match) => match.id);
      this.#draw();
    });
  }

  #inspect(cardId: string): void {
    if (this.scene.isActive(SCENES.inspect)) return;
    this.scene.launch(SCENES.inspect, { card: { cardId, face: { kind: "front" } } });
    // Inspect is registered before this sheet, so a plain launch would draw it underneath.
    this.scene.bringToTop(SCENES.inspect);
  }

  #draw(): void {
    this.#leases.begin();
    const model = cameoPickerModel(
      this.#data.deck,
      { text: this.#query, ranked: this.#ranked },
      {
        ...this.#env(),
        need: (ally, deck) => allyNeedMark(ally, deck, allyNeedEnvNow(this.#data.lifts)),
        scan: (source, missing) => {
          const held = this.#leases.image(source);
          return { src: held.src, missing, ...(held.retry !== undefined ? { retry: held.retry } : {}) };
        },
      },
    );
    this.present(
      (element) => {
        element.model = model;
      },
      { before: () => this.#leases.end() },
    );
  }
}
