/**
 * The board's mount for the mission card (#1681, `components/mission-card`): as a campaign battle opens, what the
 * mission does that a normal game does not, under the battle's first story line. It stands where the open log does
 * (`view/log-dock.ts`): beside the table, which is laid out in what is left, or in the tab area of a small-screen layout, so
 * it never lies over a card. The words are the Mission guide's own points; it only reads the game.
 *
 * It opens once a game, by itself, on the first clear sight of a fresh table, and closes for good: Pause's Mission guide
 * has the same points from then on. Whether it is open is kept outside the scene, so leaving the Board and coming back
 * neither closes it nor opens it again.
 */
import type { GameState, PlayerId } from "@mc/engine";
import type Phaser from "phaser";
import "../../components/mission-card/mc-mission-card/mc-mission-card.js";
import type { MissionCardModel } from "../../components/mission-card/mc-mission-card/mc-mission-card.types.js";
import { artLanguageNow } from "../../art/art-source.js";
import { ControlGlyphs } from "../../dom/control-glyphs.js";
import { type DomRegion, renderNow } from "../../dom/dom-region.js";
import { domFocusRing } from "../../dom/dom-ring.js";
import { mountElement } from "../../dom/element-region.js";
import { collectStops } from "../../dom/element-stops.js";
import { onLanguageChange } from "../../language-change.js";
import { appSession } from "../../session.js";
import { addPressShield } from "../../ui/press-shield.js";
import { paintPanel } from "../../ui/widgets.js";
import type { MissionCardButton } from "../../view/focus.js";
import type { Rect } from "../../view/layout.js";
import { missionCardModelOf, playedHere, playedSinceSetup } from "../../view/mission-card-model.js";
import type { FocusRing } from "../focus-route.js";
import { missionDifferencesIn, missionTitleOf, type MissionGuideData } from "../mission-guide/page-model.js";
import { missionGuideNow, runningScenario } from "../mission-guide/running-game.js";
import { gameKeyOf, BoardStoryMount, type OpeningLine } from "./story-mount.js";

const BUTTON_HEIGHT = 44;
const BUTTONS: readonly MissionCardButton[] = ["guide", "close"];

interface OpenCard {
  readonly game: string;
  /** The command count it opened at: the story's next line waits for the first command, or for the card to close. */
  readonly version: number;
  /** A command has been played since, and stays played for this when it is undone. */
  released: boolean;
  readonly line: OpeningLine | null;
}

/** The card that is up, for the game it belongs to. */
let card: OpenCard | null = null;
/**
 * Whether each game this app has shown is still owed its card. Settled on the first sight of the game, as the story
 * queue does: a command played while the round's band is still crossing does not cost the player the card.
 */
const owed = new Map<string, boolean>();

export interface MissionCardHost {
  readonly story: () => BoardStoryMount | null;
  readonly redraw: () => void;
  /** The card hover popover's box while one is up. */
  readonly hoverRect: () => Rect | null;
  readonly openGuide: (guide: MissionGuideData) => void;
  /** Just before it is drawn for the first time. */
  readonly onOpen: () => void;
  /** The players this device holds. */
  readonly seats: (game: GameState) => readonly PlayerId[];
}

export class BoardMissionCard {
  readonly #scene: Phaser.Scene;
  readonly #host: MissionCardHost;
  #region: DomRegion<HTMLElementTagNameMap["mc-mission-card"]> | null = null;
  #glyphs: ControlGlyphs | null = null;
  #ring: FocusRing | null = null;
  #offLanguage: (() => void) | null = null;
  #shown = false;
  #drawing = false;
  #modelKey = "";

  constructor(scene: Phaser.Scene, host: MissionCardHost) {
    this.#scene = scene;
    this.#host = host;
    const gone = (): void => this.#teardown();
    scene.events.once("shutdown", gone);
  }

  get open(): boolean {
    const { state } = appSession().store;
    return card !== null && card.game === gameKeyOf(state) && !!state.game && !state.game.outcome;
  }

  /** Whether the next story line waits: nothing has been played since the card came up. */
  get holdsStory(): boolean {
    return this.open && !card!.released && card!.version === appSession().store.state.version;
  }

  /**
   * Whether a fresh campaign battle's card has still to open. The battle's story waits for it, so its first line is
   * never up for a moment before the card takes it.
   */
  get pending(): boolean {
    const { store, settings, guidedRun } = appSession();
    const { state } = store;
    const game = gameKeyOf(state);
    if (game === null || owed.get(game) === false || guidedRun || !state.config?.campaign || !state.game) return false;
    const setup = state.game.step.phase === "setup";
    if (!owed.has(game)) {
      // A guest's story is told again on a reload in round 1; the card is not, once they have played.
      const played = playedSinceSetup(state.commandTrail, this.#host.seats(state.game));
      owed.set(game, setup || (!played && BoardStoryMount.unread(state)));
    }
    if (setup) return settings.missionCard;
    if (owed.get(game) && settings.missionCard && !state.game.outcome) {
      const guide = missionGuideNow();
      if (guide && missionDifferencesIn(guide).length > 0) return true;
    }
    owed.set(game, false);
    return false;
  }

  /** Asked every frame until the card has opened; `clear`: the table is in plain sight and waits for the player. */
  tryOpen(clear: () => boolean): void {
    if (!this.pending) return;
    const { state } = appSession().store;
    if (state.game?.step.phase === "setup" || !clear()) return;
    const game = gameKeyOf(state)!;
    owed.set(game, false);
    card = { game, version: state.version, released: false, line: this.#host.story()?.takeOpening() ?? null };
    this.#host.onOpen();
    this.#host.redraw();
  }

  /**
   * Commands played on from version `from`: the story's next line may come. Where the card has the tab area, one played
   * here puts the table back; another device's does not.
   */
  played(from: number, smallScreen: boolean): void {
    const { state } = appSession().store;
    if (!this.open || !state.game) return;
    card!.released = true;
    if (smallScreen && playedHere(state, from, this.#host.seats(state.game))) card = null;
  }

  /** Closes it for this game; false when it was not open. */
  close(redraw = true): boolean {
    if (!this.open) return false;
    card = null;
    if (redraw) this.#host.redraw();
    return true;
  }

  /** `glyphs`: whether this layout has room for button hints. */
  draw(rect: Rect, hints: boolean): void {
    this.#drawing = true;
    const ground = this.#scene.add.graphics();
    paintPanel(ground, rect, "rail", "rest");
    addPressShield(this.#scene, rect);
    const region = (this.#region ??= this.#mount(rect));
    region.setRect(rect);
    region.setHidden(false);
    this.#shown = true;
    const glyphs = this.#glyphs!;
    glyphs.reset();
    const closeGlyph = (hints && glyphs.glyph("close", ["cancel"], "paper", BUTTON_HEIGHT)) || null;
    glyphs.settled();
    const model = this.#model(closeGlyph);
    const key = JSON.stringify(model);
    if (key !== this.#modelKey) {
      this.#modelKey = key;
      region.element.reducedMotion = appSession().settings.reducedMotion;
      region.element.model = model;
    }
    renderNow(region.element);
    this.#drawing = false;
  }

  hide(): void {
    this.#shown = false;
    this.#glyphs?.reset();
    this.#ring?.hide();
    this.#region?.setHidden(true);
  }

  /** Whether it is drawn: a sheet over the whole table takes its place. */
  get shown(): boolean {
    return this.#shown;
  }

  /** The buttons on screen and where they are, in game coordinates. */
  stops(): ReadonlyMap<MissionCardButton, Rect> {
    const region = this.#region;
    const found = new Map<MissionCardButton, Rect>();
    if (!region || !this.#shown) return found;
    for (const { key, element } of collectStops(region.element.shadowRoot ?? region.element)) {
      const button = BUTTONS.find((each) => each === key);
      const rect = button && region.rectOf(element);
      if (rect && rect.width > 0) found.set(button, rect);
    }
    return found;
  }

  press(button: MissionCardButton): void {
    if (!this.open) return;
    if (button === "close") this.close();
    else {
      const guide = missionGuideNow();
      if (guide) this.#host.openGuide(guide);
    }
  }

  /** The focus ring round one of its buttons, drawn in the DOM as the buttons are; null takes it away. */
  showRing(rect: Rect | null): void {
    if (!rect) return this.#ring?.hide();
    this.#ring ??= domFocusRing(this.#scene, undefined);
    this.#ring.show(rect, "static", true);
  }

  /** The right stick while it is open. */
  onPadScroll(dy: number): void {
    this.#region?.element.scroller?.scrollBy({ top: dy });
  }

  /** Page Up and Page Down: most of what is in view, so a line or two carries over. */
  page(step: 1 | -1): void {
    const scroller = this.#region?.element.scroller;
    scroller?.scrollBy({ top: step * scroller.clientHeight * 0.85 });
  }

  #model(closeGlyph: MissionCardModel["closeGlyph"]): MissionCardModel | null {
    const guide = missionGuideNow();
    if (!guide || !card) return null;
    return missionCardModelOf({
      id: guide.scenarioId,
      mission: missionTitleOf(runningScenario(), artLanguageNow()),
      points: missionDifferencesIn(guide),
      line: card.line?.() ?? null,
      closeGlyph,
    });
  }

  #mount(rect: Rect): DomRegion<HTMLElementTagNameMap["mc-mission-card"]> {
    const { region, element } = mountElement(this.#scene, "mc-mission-card", rect);
    element.addEventListener("mc-mission-card", (event) => this.press(event.detail.type));
    // The table under the mouse still hears it (the hover popover closes as the mouse leaves a card).
    region.forwardMouseMoves();
    // A Phaser popover cannot be drawn over the panel: its box is cut out of it, as the log's is.
    region.setHoles(() => {
      const hover = this.#host.hoverRect();
      return hover ? [hover] : [];
    });
    // A draw while something covered the Board found no buttons to stop on.
    region.onShown = () => {
      if (!this.#drawing) this.#host.redraw();
    };
    this.#glyphs = new ControlGlyphs(this.#scene, () => this.#host.redraw());
    this.#offLanguage = onLanguageChange(() => this.#host.redraw());
    return region;
  }

  #teardown(): void {
    this.#offLanguage?.();
    this.#offLanguage = null;
    this.#glyphs?.dispose();
    this.#glyphs = null;
    this.#ring?.destroy();
    this.#ring = null;
    this.#region?.destroy();
    this.#region = null;
    this.#shown = false;
    this.#modelKey = "";
  }
}
