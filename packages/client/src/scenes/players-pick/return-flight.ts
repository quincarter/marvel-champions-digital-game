/**
 * The hero cards going home once the players are picked: the picked ones pop in order, then all fly back to their
 * places. A scene of its own, over the table and whatever the answer brings up, so the game never waits for it. A press
 * ends it and still does what it was pressed for.
 */

import Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { cardArt } from "../../art/card-art.js";
import { appSession } from "../../session.js";
import type { Rect } from "../../view/layout.js";
import { cardWithin, homePose, PICK_FLIGHT_MS, PICK_STAGGER_MS, popScale, popsMs } from "../../view/player-pick.js";
import type { BoardScene } from "../board.js";
import { SCENES } from "../keys.js";
import type { VillainPhaseOverlay } from "../villain-phase.js";
import { AwayCards, type DrawnOnTable } from "./away.js";
import { drawPlayerCard, type DrawnPlayerCard, type PlayerCardFace } from "./card.js";

/** One card to send home, listed in the order they leave. */
export interface ReturningCard extends PlayerCardFace {
  readonly identityId: InstanceId;
  /** Where it lies now. */
  readonly at: Rect;
  /** Where the table drew the player; null to fade where it lies. */
  readonly home: Rect | null;
  /** Its place among the picked, for the pop; null for one not picked. */
  readonly picked: number | null;
}

interface Flying {
  readonly card: DrawnPlayerCard;
  readonly of: ReturningCard;
}

export interface PlayerReturnData {
  readonly cards: readonly ReturningCard[];
  /** Whether the engine took the answer: they pop while it says, and go nowhere if it refuses. */
  readonly accepted: Promise<boolean>;
  /** Called once the copies are drawn: the question takes its own cards away. */
  readonly takeOver: () => void;
}

export class PlayerReturnScene extends Phaser.Scene {
  #data!: PlayerReturnData;
  /** The command trail's length once the answer is taken; a shorter one is an Undo. Null until then. */
  #trail: number | null = null;
  #flying: readonly Flying[] = [];
  #away = new AwayCards();
  #inAir: readonly InstanceId[] = [];
  #started: number | null = null;

  constructor() {
    super(SCENES.playersPickReturn);
  }

  init(data: PlayerReturnData): void {
    this.#data = data;
  }

  create(): void {
    const art = cardArt(this);
    this.#away = new AwayCards();
    const data = this.#data;
    this.#flying = data.cards.map((of) => ({ card: drawPlayerCard(this, art, of.at, of), of }));
    this.#started = null;
    this.#trail = null;
    void data.accepted.then((accepted) => {
      // A later flight owns the scene by now.
      if (this.#data !== data || this.#flying.length === 0) return;
      if (accepted) this.#trail = appSession().store.state.commandTrail.length;
      else this.#end();
    });
    const finish = (): void => this.#end();
    this.#inAir = data.cards.map((each) => each.identityId);
    const keep = (): void => this.#keepAway();
    this.game.events.on(Phaser.Core.Events.PRE_RENDER, keep);
    this.input.on("pointerdown", finish);
    window.addEventListener("keydown", finish);
    // A pad press too. A button still down from the answer itself is not one: this scene's pads are new to it.
    const down = (): number[] =>
      [...(navigator.getGamepads?.() ?? [])].flatMap((pad) =>
        (pad?.buttons ?? []).flatMap((button, index) => (button.pressed ? [index] : [])),
      );
    const carried = new Set(down());
    const release = (): void => {
      const now = down();
      for (const index of carried) if (!now.includes(index)) carried.delete(index);
    };
    const pad = (_pad: unknown, button: Phaser.Input.Gamepad.Button): void => {
      if (!carried.has(button.index)) this.#end();
    };
    this.events.on(Phaser.Scenes.Events.UPDATE, release);
    this.input.gamepad?.on("down", pad);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.PRE_RENDER, keep);
      this.input.off("pointerdown", finish);
      window.removeEventListener("keydown", finish);
      this.events.off(Phaser.Scenes.Events.UPDATE, release);
      this.input.gamepad?.off("down", pad);
      this.#away.release();
      this.#flying = [];
      // The table may move again: the cards are home, and a log the player keeps open comes back.
      (this.#table() as unknown as BoardScene | null)?.setLogUnderPick("flying", false);
      if (this.scene.isActive(SCENES.villainPhase))
        (this.scene.get(SCENES.villainPhase) as VillainPhaseOverlay).setPickFlying(false);
    });
    this.#stayOnTop();
    this.#pose(0);
    data.takeOver();
    this.#keepAway();
  }

  override update(time: number): void {
    // Counted from the first frame: a scene added a moment ago has no clock of its own yet when it is created.
    this.#started ??= time;
    this.#stayOnTop();
    // The table is gone, or what was answered has been taken back: there is nowhere to fly.
    const trail = this.#trail;
    if (!this.#table() || (trail !== null && appSession().store.state.commandTrail.length < trail)) return this.#end();
    const pops = popsMs(this.#flying.filter(({ of }) => of.picked !== null).length);
    // Held popped until the answer is taken.
    if (trail === null && time - this.#started > pops) this.#started = time - pops;
    this.#pose(time - this.#started);
  }

  /** The cards stay whole until they are home: over the phase's panel and whatever sheet the answer brings up. */
  #stayOnTop(): void {
    const manager = this.scene.manager;
    for (const key of [SCENES.choice, SCENES.villainPhase])
      if (this.scene.isActive(key) && manager.getIndex(key) > manager.getIndex(SCENES.playersPickReturn))
        this.scene.moveAbove(key, SCENES.playersPickReturn);
  }

  #pose(elapsed: number): void {
    if (this.#flying.length === 0) return;
    const board = this.#table();
    const pops = popsMs(this.#flying.filter(({ of }) => of.picked !== null).length);
    // Still in the air: a landed card is the table's again at once.
    const away: InstanceId[] = [];
    let done = true;
    this.#flying.forEach(({ card, of }, index) => {
      const progress = Math.max(0, Math.min(1, (elapsed - pops - index * PICK_STAGGER_MS) / PICK_FLIGHT_MS));
      if (progress < 1) {
        done = false;
        away.push(of.identityId);
      }
      if (progress === 0) {
        const scale = of.picked === null ? 1 : popScale(of.picked, elapsed);
        const cx = of.at.x + of.at.width / 2;
        const cy = of.at.y + of.at.height / 2;
        card.box.setScale(scale).setPosition(cx - scale * cx, cy - scale * cy);
        return;
      }
      // Home is where the table draws the player now: it may have turned to another seat with the answer.
      const now = board?.drawnCard(of.identityId).rect ?? of.home;
      if (!now) {
        card.box.setAlpha(1 - progress);
        return;
      }
      const pose = homePose(of.at, cardWithin(now), progress);
      card.box.setScale(pose.scale).setPosition(pose.x, pose.y);
      // Landed, it is the table's card again.
      if (progress === 1) card.box.setVisible(false);
    });
    this.#inAir = away;
    if (done) this.#end();
  }

  #table(): DrawnOnTable | null {
    return this.scene.isActive(SCENES.board) ? (this.scene.get(SCENES.board) as unknown as DrawnOnTable) : null;
  }

  /** After the table has drawn and before the screen is painted, so a table drawn again never shows a card twice. */
  #keepAway(): void {
    const board = this.#table();
    if (board) this.#away.keep(board, this.#inAir);
  }

  #end(): void {
    this.#flying = [];
    this.#away.release();
    this.scene.stop();
  }
}
