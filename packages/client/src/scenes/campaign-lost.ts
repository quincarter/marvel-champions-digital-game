/**
 * A campaign issue lost on a new table (#659): in place of Game over, the table goes grey and tears open and the
 * villain looks through (`mc-lost-issue`). The loss is logged at once, as the Aftermath would, so the ways on are the
 * Rewind page's and lead straight to where they say. The Board stays under it until one is taken.
 *
 * Whatever goes wrong before the loss is logged (no run for this game, a box whose loss asks a question), the result
 * goes to Game over as on the Classic table.
 */
import Phaser from "phaser";
import "@mc/ui";
import "../components/lost-issue/mc-lost-issue/mc-lost-issue.js";
import { foldLoss, saveResult } from "../campaign/fold-result.js";
import { campaignMapOf } from "../campaign/maps/index.js";
import { villainIn } from "../campaign/campaign-text.js";
import { issueNumberOf, issueStoryFor, storyFor } from "../campaign/story.js";
import { isAttemptGame } from "../campaign/unfolded-game.js";
import { LOST_ISSUE_EVENT, type LostIssueEvent } from "../components/lost-issue/lost-issue.types.js";
import { campaignCardsById } from "../content/campaign-pool.js";
import { ControlGlyphs } from "../dom/control-glyphs.js";
import { domFocusRing } from "../dom/dom-ring.js";
import { mountElement, type MountedElement } from "../dom/element-region.js";
import { bindStopFocus, focusStopsOf } from "../dom/element-stops.js";
import { PictureLeases } from "../dom/picture-leases.js";
import { pictureReady } from "../dom/picture-ready.js";
import { sceneOpen } from "../dom/scene-open.js";
import { SceneRender } from "../dom/scene-render.js";
import type { CampaignRecord } from "../engine/campaign-storage.js";
import { onLanguageChange } from "../language-change.js";
import { appSession, campaignService } from "../session.js";
import { villainPicture } from "../ui/campaign-chrome.js";
import { addPressShield } from "../ui/press-shield.js";
import { goToScreen, requestScreenAsync } from "../ui/transitions.js";
import { rewindViewOf, type RewindView } from "../view/campaign-rewind-model.js";
import { lostIssueModelOf } from "../view/lost-issue-model.js";
import { mediaSetupGlyphsOf } from "../views/media-setup/mc-media-setup-route/media-setup-glyphs.js";
import { sourcePicture } from "./campaign/briefing/pictures.js";
import { printedPagePicture } from "./campaign/rewind/page-model.js";
import { countEndedGame, playResultMusic, rememberLoggedLoss } from "./ended-game.js";
import { FocusRoute } from "./focus-route.js";
import { SCENES } from "./keys.js";
import { PressGuard } from "./press-guard.js";

interface Lost {
  readonly record: CampaignRecord;
  readonly nodeId: string;
  readonly view: RewindView;
}

export class CampaignLostOverlay extends Phaser.Scene {
  #render = new SceneRender(() => sceneOpen(this));
  #page: MountedElement<HTMLElementTagNameMap["mc-lost-issue"]> | null = null;
  #route: FocusRoute | null = null;
  #glyphs!: ControlGlyphs;
  #leases = new PictureLeases();
  #lost: Lost | null = null;

  constructor() {
    super(SCENES.campaignLost);
  }

  create(): void {
    this.#render.reopen();
    this.#lost = null;
    this.#leases = new PictureLeases();
    const { width, height } = this.scale.gameSize;
    addPressShield(this, { x: 0, y: 0, width, height });
    this.#page = mountElement(this, "mc-lost-issue", { x: 0, y: 0, width, height }, { overlay: true });
    const { element } = this.#page;
    element.still = appSession().settings.reducedMotion;
    this.#leases.watch(element);
    element.addEventListener(LOST_ISSUE_EVENT, (event) => void this.#take(event.detail.type));
    element.addEventListener("mc-lost-issue-bubble", () => appSession().music?.playAnimationSound("bubble-pop"));
    // The stops were read where they were rising from.
    element.addEventListener("mc-lost-issue-rendered", () => this.#draw());
    const unbind = bindStopFocus(element, (key) => this.#route?.focusKey(key));
    this.#glyphs = new ControlGlyphs(this, () => this.#draw());
    // The press that ended the game, or skipped the villain phase that did, must not answer this.
    const guard = new PressGuard(this);
    this.#route = new FocusRoute(this, {
      ring: domFocusRing,
      blocked: () => !guard.armed || element.covered || element.leaving,
      // As Game over: the first press only shows where it leads, so one too many does not leave unread.
      onCancel: () => {
        const back = this.#lost?.view.campaignLost ? "saga" : "map";
        if (this.#route?.focused === back) void this.#take(back);
        else this.#route?.focusKey(back);
      },
      onScroll: (_dx, dy) => element.scrollByPx(dy),
      primary: () => (this.#lost?.view.campaignLost ? "saga" : "again"),
    });
    const offLanguage = onLanguageChange(() => this.#draw());
    const onResize = (): void => this.#draw();
    this.scale.on("resize", onResize, this);
    // The table goes when the next screen starts, and this with it.
    const board = this.#board();
    const boardGone = (): void => void this.scene.stop();
    board.events.once(Phaser.Scenes.Events.SHUTDOWN, boardGone);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.#render.close();
      this.scale.off("resize", onResize, this);
      board.events.off(Phaser.Scenes.Events.SHUTDOWN, boardGone);
      unbind();
      offLanguage();
      this.#glyphs.dispose();
      this.#leases.dispose();
      this.#page = null;
    });
    countEndedGame(this);
    playResultMusic();
    this.#draw();
    void this.#open();
  }

  #board(): Phaser.Scene {
    return this.scene.get(SCENES.board);
  }

  /** Logs the loss while the table goes grey, then opens the tear. */
  async #open(): Promise<void> {
    const page = this.#page;
    const here = (): boolean => this.#page === page;
    // Reading a long game back takes a moment: the table starts to go grey first.
    await new Promise((painted) => requestAnimationFrame(() => setTimeout(painted, 0)));
    if (!here()) return;
    try {
      const lost = await this.#log(() => {
        if (!here()) throw new Error("the table was left");
      });
      if (!here()) return;
      if (lost) {
        await pictureReady(this.#pictureOf(lost)?.src ?? null);
        if (!here()) return;
        this.#lost = lost;
        return this.#draw();
      }
    } catch (cause) {
      if (!here()) return;
      console.error("The lost issue could not be logged on the table:", cause);
    }
    if (here()) goToScreen(this.#board(), SCENES.gameOver);
  }

  /** The loss in the log, or null when this game is no run's to log or there is no villain to look through. `check` throws once the table is left. */
  async #log(check: () => void): Promise<Lost | null> {
    const { store } = appSession();
    const service = campaignService();
    const { config, game } = store.state;
    if (!config?.campaign || !game) return null;
    const record = await service.recordForGame(config.campaign);
    if (!record?.attempt || !isAttemptGame(record, config)) return null;
    const { nodeId } = record.attempt;
    if (!this.#sourceOf(record, nodeId)) return null;
    const adjusted = store.state.adjusted === true;
    const folded = await foldLoss(service, record, await saveResult(store, record, check), adjusted);
    rememberLoggedLoss(game, { runId: folded.id, nodeId });
    const definition = service.definitionFor(folded);
    const nodeIds = definition.graph.nodes.map((node) => node.id);
    const view = rewindViewOf(folded, nodeId, (id) => issueNumberOf(nodeIds, id), campaignCardsById(), definition);
    return { record: folded, nodeId, view };
  }

  /** The villain's own picture, else the page the issue was last read from, else the box's cover. */
  #sourceOf(record: CampaignRecord, nodeId: string) {
    return villainPicture(nodeId) ?? printedPagePicture(record.campaignId as string, nodeId);
  }

  #pictureOf({ record, nodeId }: Lost) {
    return sourcePicture(this.#leases, this.#sourceOf(record, nodeId), { x: 0.5, y: 0.2, centered: true });
  }

  async #take(type: LostIssueEvent["type"]): Promise<void> {
    const lost = this.#lost;
    if (!lost) return;
    const runId = lost.record.id;
    switch (type) {
      case "again":
        return this.#leave(SCENES.campaignBriefing, { runId });
      case "same-hands": {
        const { replaySeed } = lost.view;
        return this.#leave(SCENES.campaignBriefing, { runId, ...(replaySeed === null ? {} : { replaySeed }) });
      }
      case "edit-decks":
        return this.#leave(SCENES.campaignDeckEdit, {
          runId,
          seatNumber: lost.record.seats[0]!.seatNumber,
          returnTo: { key: SCENES.campaignRewind, data: { runId, nodeId: lost.nodeId } },
        });
      case "map":
        return this.#leave(SCENES.campaignRun, { runId });
      case "saga":
        return this.#leave(SCENES.campaignSaga);
      case "result":
        return this.#leave(SCENES.gameOver);
    }
  }

  /** The Board is the screen being left; this fades with it. A refused hand-over gives the choices back. */
  async #leave(key: string, data: object = {}): Promise<void> {
    const element = this.#page?.element;
    if (!element || element.leaving) return;
    element.leaving = true;
    if (!(await requestScreenAsync(this.#board(), key, data))) element.leaving = false;
  }

  #draw(): void {
    if (!this.#page) return;
    const { width, height } = this.scale.gameSize;
    const { element, region } = this.#page;
    region.setRect({ x: 0, y: 0, width, height });
    this.#leases.begin();
    const glyph = mediaSetupGlyphsOf(this.#glyphs).confirm;
    const lost = this.#lost;
    if (lost) {
      const campaignId = lost.record.campaignId as string;
      const story = issueStoryFor(campaignId, lost.nodeId);
      element.model = lostIssueModelOf({
        view: lost.view,
        picture: this.#pictureOf(lost) ?? { src: null },
        speaker: villainIn(story?.villain ?? ""),
        taunt: story?.rewindTaunt ?? "",
        campaignLost: storyFor(campaignId)?.campaignLost ?? null,
        seats: lost.record.seats.length,
        hasMap: campaignMapOf(campaignId) !== null,
        glyph,
      });
    }
    this.#glyphs.settled();
    this.#render.render(element, () => {
      const page = this.#page;
      if (!page) return;
      this.#leases.end();
      const stops = focusStopsOf(page.element, (target) => page.region.rectOf(target));
      this.#route?.set([...stops.keys()], stops);
    });
  }
}
