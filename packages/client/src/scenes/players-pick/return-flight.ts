/**
 * The hero cards going home once the players are picked: the picked ones pop in order, then all fly back to their
 * places. A scene of its own, over the table and whatever the answer brings up, so the game never waits for it. A press
 * ends it and still does what it was pressed for.
 */

import Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import { cardArt } from "../../art/card-art.js";
import type { Rect } from "../../view/layout.js";
import { cardWithin, homePose, PICK_FLIGHT_MS, PICK_STAGGER_MS, popScale, popsMs } from "../../view/player-pick.js";
import { SCENES } from "../keys.js";
import { AwayCards, type DrawnOnTable } from "./away.js";
import { drawPlayerCard, type DrawnPlayerCard, type PlayerCardFace } from "./card.js";

export const PLAYER_RETURN_SCENE = "PlayersPickReturn";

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

export class PlayerReturnScene extends Phaser.Scene {
  #cards: readonly ReturningCard[] = [];
  #flying: readonly Flying[] = [];
  #away = new AwayCards();
  #inAir: readonly InstanceId[] = [];
  #started: number | null = null;

  constructor() {
    super(PLAYER_RETURN_SCENE);
  }

  init(data: { cards: readonly ReturningCard[] }): void {
    this.#cards = data.cards;
  }

  create(): void {
    const art = cardArt(this);
    this.#away = new AwayCards();
    this.#flying = this.#cards.map((of) => ({ card: drawPlayerCard(this, art, of.at, of), of }));
    this.#started = null;
    const finish = (): void => this.#end();
    this.#inAir = this.#cards.map((each) => each.identityId);
    const keep = (): void => this.#keepAway();
    this.game.events.on(Phaser.Core.Events.PRE_RENDER, keep);
    this.input.on("pointerdown", finish);
    window.addEventListener("keydown", finish);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.PRE_RENDER, keep);
      this.input.off("pointerdown", finish);
      window.removeEventListener("keydown", finish);
      this.#away.release();
      this.#flying = [];
    });
    this.#pose(0);
  }

  override update(time: number): void {
    // Counted from the first frame: a scene added a moment ago has no clock of its own yet when it is created.
    this.#started ??= time;
    this.#pose(time - this.#started);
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
