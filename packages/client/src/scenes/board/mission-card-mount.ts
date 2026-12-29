/**
 * The board's mount for the mission card (#1681, `components/mission-card`): as a campaign battle opens, what the
 * mission does that a normal game does not, under the battle's first story line. It stands where the open log does
 * (`view/log-dock.ts`): beside the table, which is laid out in what is left, or in the table's place on a small screen,
 * so it never lies over a card. On a table that keeps its cards loose it is the designed sheet: the issue's number, and
 * the schemes and environments in play as pictures with the hover card. The words are the Mission guide's own points; it only reads the game.
 *
 * It opens once a game, by itself, on the first clear sight of a fresh table, and closes for good: Pause's Mission guide
 * has the same points from then on. Whether it is open is kept outside the scene, so leaving the Board and coming back
 * neither closes it nor opens it again.
 */
import type { GameState, PlayerId } from "@mc/engine";
import type Phaser from "phaser";
import "../../components/mission-card/mc-mission-card/mc-mission-card.js";
import type { MissionCardModel } from "../../components/mission-card/mc-mission-card/mc-mission-card.types.js";
import { artFor, artLanguageNow, type CardFace } from "../../art/art-source.js";
import { faceOf, isLandscapeType } from "../../view/board-model.js";
import { isSetupCardType } from "../../view/setup-cards.js";
import { campaignDefinitionIn, packRefOf } from "../../campaign/pack-campaigns.js";
import { issueNumberOf } from "../../campaign/story.js";
import { campaignCardsById } from "../../content/campaign-pool.js";
import { PictureLeases } from "../../dom/picture-leases.js";
import { ControlGlyphs } from "../../dom/control-glyphs.js";
import { type DomRegion, renderNow } from "../../dom/dom-region.js";
import { domFocusRing } from "../../dom/dom-ring.js";
import { mountElement } from "../../dom/element-region.js";
import { collectStops } from "../../dom/element-stops.js";
import { onLanguageChange } from "../../language-change.js";
import { appSession } from "../../session.js";
import { addPressShield } from "../../ui/press-shield.js";
import { paintPanel } from "../../ui/widgets.js";
import { clipHoverRect, hoverSlotOf, type HoverCardIdRect } from "../../view/card-hover.js";
import type { MissionCardButton } from "../../view/focus.js";
import type { Rect } from "../../view/layout.js";
import { missionCardModelOf, playedHere, playedSinceSetup } from "../../view/mission-card-model.js";
import type { FocusRing } from "../focus-route.js";
import { missionDifferencesIn, missionTitleOf, type MissionGuideData } from "../mission-guide/page-model.js";
import { missionGuideNow, runningScenario } from "../mission-guide/running-game.js";
import { gameKeyOf, BoardStoryMount, type OpeningLine } from "./story-mount.js";

const BUTTON_HEIGHT = 44;
const CARDS_SHOWN = 3;
const CARD_STOP = "card:";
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
  /** Opens one of the pictured cards in Inspect. */
  readonly inspect: (cardId: string, face: unknown) => void;
  /** Just before it is drawn for the first time. */
  readonly onOpen: () => void;
  /** The players this device holds. */
  readonly seats: (game: GameState) => readonly PlayerId[];
}

/** The number of the issue being played; null for a box that numbers its issues only as they are picked. */
function issueNumberNow(): number | null {
  const config = appSession().store.state.config;
  const campaign = config?.campaign;
  if (!campaign) return null;
  // The game carries its run's own pack content, so a pack updated or removed since changes nothing here.
  const pack = packRefOf(config.packs ?? [], campaign.campaignId);
  const graph = campaignDefinitionIn(campaign.campaignId, pack ? { pack } : undefined)?.graph;
  if (!graph || graph.kind === "choice") return null;
  const nodes = graph.nodes.map((node) => node.id);
  return issueNumberOf(nodes, campaign.nodeId) || null;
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
  readonly #leases = new PictureLeases();
  /** The face each pictured card shows, for Inspect and the hover popover. */
  readonly #faces = new Map<string, CardFace>();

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

  /** The pictures under the mouse, for the Board's card hover popover. */
  hoverCards(): ReadonlyMap<string, HoverCardIdRect> {
    const found = new Map<string, HoverCardIdRect>();
    const region = this.#region;
    const scroller = region?.element.scroller;
    if (!region || !this.#shown || !scroller) return found;
    const view = region.rectOf(scroller);
    for (const element of region.element.shadowRoot?.querySelectorAll<HTMLElement>("[data-card-id]") ?? []) {
      const rect = region.rectOf(element);
      const seen = rect && view && rect.width > 0 ? clipHoverRect(rect, view) : null;
      const cardId = element.dataset.cardId!;
      const face = this.#faces.get(cardId);
      if (seen)
        found.set(hoverSlotOf(cardId, "mission"), { ...seen, cardId, ...(face ? { face } : {}), through: true });
    }
    return found;
  }

  /** `glyphs`: whether this layout has room for button hints. `sheet`: draw it as the designed panel. */
  draw(rect: Rect, hints: boolean, sheet = false): void {
    this.#drawing = true;
    // The sheet paints itself and slides in over the table, so nothing is painted under it.
    if (!sheet) paintPanel(this.#scene.add.graphics(), rect, "rail", "rest");
    addPressShield(this.#scene, rect);
    const region = (this.#region ??= this.#mount(rect));
    region.setRect(rect);
    region.setHidden(false);
    this.#shown = true;
    const glyphs = this.#glyphs!;
    glyphs.reset();
    const closeGlyph = (hints && glyphs.glyph("close", ["cancel"], "paper", BUTTON_HEIGHT)) || null;
    glyphs.settled();
    region.element.look = sheet ? "sheet" : "";
    // A sheet as wide as the screen comes up from its foot; a column beside the table comes in from the side.
    region.element.edge = sheet && rect.width > this.#scene.scale.gameSize.width * 0.8 ? "bottom" : "";
    this.#leases.begin();
    const model = this.#model(closeGlyph, sheet);
    const key = JSON.stringify(model);
    if (key !== this.#modelKey) {
      this.#modelKey = key;
      region.element.reducedMotion = appSession().settings.reducedMotion;
      region.element.model = model;
    }
    renderNow(region.element);
    // Only now that the new pictures are up are the old ones let go.
    this.#leases.end();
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
      const button =
        BUTTONS.find((each) => each === key) ?? (key.startsWith(CARD_STOP) ? (key as `card:${string}`) : null);
      const rect = button && region.rectOf(element);
      if (rect && rect.width > 0) found.set(button, rect);
    }
    return found;
  }

  press(button: MissionCardButton): void {
    if (!this.open) return;
    if (button === "close") this.close();
    else if (button.startsWith(CARD_STOP)) this.#inspect(button.slice(CARD_STOP.length));
    else {
      const guide = missionGuideNow();
      if (guide) this.#host.openGuide(guide);
    }
  }

  #inspect(cardId: string): void {
    this.#host.inspect(cardId, this.#faces.get(cardId));
  }

  /** The focus ring round one of its buttons, drawn in the DOM as the buttons are; null takes it away. */
  showRing(rect: Rect | null): void {
    if (!rect) return this.#ring?.hide();
    rect = this.#scrolledTo(rect);
    this.#ring ??= domFocusRing(this.#scene, undefined);
    this.#ring.show(rect, "static", true);
  }

  /** A picture stop under the foot of what is in view is scrolled into it; answers where it then stands. */
  #scrolledTo(rect: Rect): Rect {
    const region = this.#region;
    if (!region) return rect;
    for (const [button, at] of this.stops()) {
      if (!button.startsWith(CARD_STOP) || at.x !== rect.x || at.y !== rect.y) continue;
      const cardId = button.slice(CARD_STOP.length);
      const element = region.element.shadowRoot?.querySelector<HTMLElement>(`[data-card-id="${cardId}"]`);
      element?.scrollIntoView({ block: "nearest" });
      return (element && region.rectOf(element)) || rect;
    }
    return rect;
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

  #model(closeGlyph: MissionCardModel["closeGlyph"], sheet: boolean): MissionCardModel | null {
    const guide = missionGuideNow();
    if (!guide || !card) return null;
    return missionCardModelOf({
      id: guide.scenarioId,
      mission: missionTitleOf(runningScenario(), artLanguageNow()),
      points: missionDifferencesIn(guide),
      line: card.line?.() ?? null,
      closeGlyph,
      ...(sheet ? { issueNumber: issueNumberNow(), cards: this.#cards() } : {}),
    });
  }

  /** The first few schemes and environments in play; the main scheme is in sight on the table. */
  #cards(): NonNullable<MissionCardModel["cards"]> {
    const game = appSession().store.state.game;
    if (!game) return [];
    const found = new Map<string, NonNullable<MissionCardModel["cards"]>[number]>();
    for (const id of game.villainArea) {
      const cardId = game.instances[id]?.cardId;
      const def = cardId ? campaignCardsById().get(cardId) : undefined;
      // The main scheme is in sight on the table.
      if (!cardId || !def || def.type === "main_scheme" || !isSetupCardType(def.type) || found.size >= CARDS_SHOWN)
        continue;
      const face = faceOf(game, id);
      this.#faces.set(cardId, face);
      const held = this.#leases.image(artFor(def, face));
      if (held.src)
        found.set(cardId, {
          cardId,
          name: def.name,
          wide: isLandscapeType(def.type),
          face,
          picture: { src: held.src, ...(held.retry !== undefined ? { retry: held.retry } : {}) },
        });
    }
    return [...found.values()];
  }

  #mount(rect: Rect): DomRegion<HTMLElementTagNameMap["mc-mission-card"]> {
    const { region, element } = mountElement(this.#scene, "mc-mission-card", rect);
    element.addEventListener("mc-mission-card", (event) => this.press(event.detail.type));
    element.addEventListener("mc-pressed", (event) => {
      const { action } = (event as CustomEvent<{ action?: { cardId?: string } }>).detail;
      if (action?.cardId) this.#inspect(action.cardId);
    });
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
    this.#leases.watch(element);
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
    this.#leases.dispose();
    this.#shown = false;
    this.#modelKey = "";
  }
}
