/**
 * The question about players drawn over the table (#659, `view/player-pick.ts`): the candidates' hero cards, flown out
 * from their places, their captions and View table, and the held hand's own panel of words and answers under them. The
 * decision scene keeps the picks and sends them; this draws what it is told and says where everything stands.
 */

import type Phaser from "phaser";
import type { InstanceId } from "@mc/engine";
import type { CardArt } from "../../art/card-art.js";
import type { ArtSource, CardFace } from "../../art/art-source.js";
import { drawArt } from "../../art/card-art.js";
import { surface, typeRole } from "../../tokens.js";
import { noteHoverCard, noteHoverCardId } from "../../ui/card-hover-preview.js";
import { bindHoldTarget } from "../../ui/hold-target.js";
import { textStyle } from "../../ui/theme.js";
import { fitText, McButton } from "../../ui/widgets.js";
import type { Rect } from "../../view/layout.js";
import {
  cardWithin,
  flightOutMs,
  flightOutProgress,
  playerPickCaptionSpot,
  flightPose,
  PICK_LIFT,
  type PlayerPickLayout,
} from "../../view/player-pick.js";
import { drawHeldPanel } from "../setup-table/held-card.js";
import { drawHeldAnswers, type HandLift } from "../setup-table/held-hand.js";
import { drawPlayerCard, type DrawnPlayerCard } from "./card.js";
import { isPhoneSetup } from "../../view/setup-table-places.js";
import { popAt } from "../../view/story-bubble-model.js";
import { narrationBox, SHADOW } from "../../ui/story-bubble.js";

export interface PlayerOnStage {
  readonly optionId: string;
  readonly identityId: InstanceId;
  readonly art: ArtSource | null;
  readonly name: string;
  readonly nameLine: string;
  readonly health: string;
  /** The engaged minions' pictures, and their count in words; empty with none. */
  readonly minions: readonly { readonly id: InstanceId; readonly art: ArtSource | null }[];
  readonly minionWords: string;
  /** What else the answer says of this player (a prevention, a note), after the health. */
  readonly note: string | null;
  readonly stamp: string | null;
  /** Picked since the last draw: its stamp comes down. */
  readonly stamped: boolean;
  /** Where the player is on the table now; null where they are not drawn. */
  readonly from: Rect | null;
  readonly tap: () => void;
  readonly inspect: () => void;
}

export interface PlayerStageDraw {
  readonly layout: PlayerPickLayout;
  readonly viewport: Rect;
  readonly players: readonly PlayerOnStage[];
  readonly title: string;
  readonly lead: string;
  readonly words: string;
  readonly refused: string | null;
  /** The narration caption over the cards: its lead (none outside the villain phase) and what to do. */
  readonly caption: { readonly lead: string | null; readonly words: string };
  /** The title bar's foot: the caption stands under it. */
  readonly top: number;
  /** Where Back is drawn, when it is. */
  readonly backRect: (rect: Rect) => void;
  readonly answers: Pick<HandLift, "source" | "confirm" | "decline" | "back" | "peek" | "placed">;
  readonly view: { readonly label: string; readonly onClick: (index: number) => void };
  readonly still: boolean;
  readonly art: CardArt;
  readonly push: (button: McButton) => void;
  readonly hint: (button: McButton, ids: Parameters<McHint>[1]) => void;
}

type McHint = Parameters<typeof drawHeldAnswers>[0]["hint"];

export interface PlayerStage {
  /** Where the narration caption stands, null where nothing has room for it. */
  readonly caption: Rect | null;
  /** Each card's resting rect (lifted where picked), and its View button's. */
  readonly cards: readonly Rect[];
  readonly views: readonly Rect[];
  /** Poses the flight `elapsedMs` after it began; true once every card is in its place. */
  pose(elapsedMs: number, placeNow: (identityId: InstanceId) => Rect | null): boolean;
  /** Whether every card's picture is in, or known to have none: a card set flying earlier would fly blank. */
  artReady(): boolean;
  /** Nothing of the cards yet: they wait for their pictures. */
  wait(): void;
  /** The cards give way to the copies that fly home. */
  hideCards(): void;
}

export function drawPlayerStage(scene: Phaser.Scene, input: PlayerStageDraw): PlayerStage {
  const { layout, players, art } = input;
  const drawn: { card: DrawnPlayerCard; to: Rect; from: Rect | null; identityId: InstanceId }[] = [];
  const captions: Phaser.GameObjects.Container[] = [];
  const cards: Rect[] = [];
  const views: Rect[] = [];
  const buttons: McButton[] = [];
  const zones: Phaser.GameObjects.Zone[] = [];
  // The popover finds cards by where they were noted: only once they lie there.
  const hovers: { readonly id: InstanceId; readonly rect: Rect }[] = [];
  let noted = false;

  // Before the cards, so a stamp coming down is drawn over it.
  const caption = drawCaption(scene, input);
  players.forEach((player, index) => {
    const place = layout.places[index]!;
    const rect = player.stamp === null ? place.card : { ...place.card, y: place.card.y - PICK_LIFT };
    cards.push(rect);
    const card = drawPlayerCard(scene, art, rect, { art: player.art, name: player.name, stamp: player.stamp });
    drawn.push({ card, to: rect, from: player.from, identityId: player.identityId });
    if (card.stamp && player.stamped && !input.still) {
      card.stamp.setScale(1.7);
      scene.tweens.add({ targets: card.stamp, scale: 1, duration: 200, ease: "Back.easeOut" });
    }

    const start = scene.children.list.length;
    captionLines(scene, player, place);
    if (place.minions && player.minions.length > 0) minionLine(scene, art, player, place.minions, hovers);
    captions.push(scene.add.container(0, 0, scene.children.list.slice(start)));

    const zone = scene.add.zone(rect.x, rect.y, rect.width, rect.height).setOrigin(0, 0);
    bindHoldTarget(scene, zone.setInteractive({ useHandCursor: true }), {
      key: `playerPick:${player.optionId}`,
      onTap: player.tap,
      onInspect: player.inspect,
    });
    zones.push(zone);
    hovers.push({ id: player.identityId, rect });

    const view = new McButton(scene, {
      kind: "onInk",
      label: input.view.label,
      type: typeRole.label,
      rect: place.view,
      hit: place.viewPress,
      onClick: () => input.view.onClick(index),
    });
    input.push(view);
    buttons.push(view);
    views.push(place.view);
  });

  drawHeldPanel(scene, layout.panel);
  drawHeldAnswers(
    {
      scene,
      art,
      button: input.push,
      hint: input.hint,
      hover: (cardId, rect) => noteHoverCardId(scene, cardId, rect, false, rect.face as CardFace | undefined),
      backRect: input.backRect,
    },
    layout.panel,
    {
      title: input.title,
      lead: input.lead,
      words: input.words,
      refused: input.refused,
      lift: { tag: "", blocked: new Map(), ...input.answers },
      viewport: input.viewport,
    },
  );

  const total = flightOutMs(players.length);
  const keys = players.map((player) => art.request(scene, player.art));
  return {
    cards,
    views,
    caption: caption?.rect ?? null,
    artReady: () => keys.every((key) => key === null || scene.textures.exists(key) || art.isMissing(key)),
    wait() {
      caption?.box.setVisible(false);
      for (const { card } of drawn) if (card.box.active) card.box.setVisible(false);
      for (const caption of captions) caption.setAlpha(0);
      for (const button of buttons) button.container.setAlpha(0);
      for (const zone of zones) zone.setVisible(false);
    },
    pose(elapsedMs, placeNow) {
      const done = input.still || elapsedMs >= total;
      for (const zone of zones) zone.setVisible(true);
      // It pops once the last card lands, and then stands still through the picking.
      if (caption) {
        const pop = input.still ? { scale: 1, alpha: 1 } : popAt(elapsedMs - total);
        caption.box.setVisible(done).setScale(pop.scale).setAlpha(pop.alpha);
      }
      if (done && !noted) {
        noted = true;
        for (const { id, rect } of hovers) noteHoverCard(scene, id, rect);
      }
      drawn.forEach(({ card, to, from, identityId }, index) => {
        if (!card.box.active) return;
        card.box.setVisible(true);
        const progress = done ? 1 : flightOutProgress(index, elapsedMs);
        if (!from) {
          card.box.setAlpha(progress);
          return;
        }
        // Aimed from where the player is drawn now: the table may still be making room beside a docked panel.
        const pose = flightPose(cardWithin(placeNow(identityId) ?? from), to, progress);
        // One not yet on its way is still where the table drew it.
        card.box.setScale(pose.scale).setPosition(pose.x, pose.y);
      });
      const shown = done ? 1 : Math.max(0, Math.min(1, (elapsedMs - (total - 160)) / 160));
      for (const caption of captions) caption.setAlpha(shown);
      // View table arrives with the card it belongs to.
      for (const button of buttons) button.container.setAlpha(shown);
      return done;
    },
    hideCards() {
      caption?.box.setVisible(false);
      for (const { card } of drawn) if (card.box.active) card.box.setVisible(false);
    },
  };
}

/** The narration caption: the table's comic narration box, on two lines where they fit, else on one. */
function drawCaption(
  scene: Phaser.Scene,
  input: PlayerStageDraw,
): { readonly box: Phaser.GameObjects.Container; readonly rect: Rect } | null {
  const { lead, words } = input.caption;
  const phone = isPhoneSetup(input.viewport);
  const full = { textSize: phone ? 13 : 16, lead: phone ? 19 : 26, padX: phone ? 8 : 12, padY: phone ? 4 : 7 };
  const small = { textSize: 12, lead: 16, padX: 6, padY: 3 };
  // Two lines, else one; on a narrow screen one in smaller type, and last of all only what to do.
  const sets = [
    ...(lead === null
      ? []
      : [
          { ...full, lead: { words: lead, size: full.lead, inline: false } },
          { ...full, lead: { words: lead, size: full.lead, inline: true } },
          { ...small, lead: { words: lead, size: small.lead, inline: true } },
        ]),
    { ...full, lead: undefined },
    { ...small, lead: undefined },
  ];
  for (const { textSize, padX, padY, lead: title } of sets) {
    const sizes = { textSize, bubbleWidth: input.viewport.width - 16 };
    const drawn = narrationBox(scene, words, sizes, {
      ...(title ? { lead: title } : {}),
      padX,
      padY,
      closeRoom: 0,
    });
    const spot = playerPickCaptionSpot({
      area: input.viewport,
      top: input.top,
      layout: input.layout,
      size: { width: drawn.rect.width + SHADOW, height: drawn.rect.height + SHADOW },
    });
    if (spot === null) {
      for (const object of drawn.objects) object.destroy();
      continue;
    }
    // About its own middle, so the pop grows from it.
    for (const object of drawn.objects as unknown as Phaser.GameObjects.Components.Transform[]) {
      object.x -= spot.width / 2;
      object.y -= spot.height / 2;
    }
    const box = scene.add.container(spot.x + spot.width / 2, spot.y + spot.height / 2, drawn.objects);
    return { box, rect: spot };
  }
  return null;
}

function captionLines(scene: Phaser.Scene, player: PlayerOnStage, place: PlayerPickLayout["places"][number]): void {
  const line = (rect: Rect, words: string, type: typeof typeRole.body | typeof typeRole.rowTitle): void => {
    const text = scene.add
      .text(rect.x + rect.width / 2, rect.y + rect.height / 2, words, textStyle(type, surface.paper.hex))
      .setOrigin(0.5)
      .setStroke("#000000", 4);
    fitText(text, rect.width, type.size);
  };
  line(place.name, player.nameLine, typeRole.rowTitle);
  // A card with no room for the minions' own line says their count with the health.
  const health = [player.health, place.minions ? null : player.minionWords || null, player.note];
  line(place.health, health.filter(Boolean).join(" · "), typeRole.body);
}

/** The engaged minions: each one's picture, small, and how many there are. */
function minionLine(
  scene: Phaser.Scene,
  art: CardArt,
  player: PlayerOnStage,
  rect: Rect,
  hovers: { readonly id: InstanceId; readonly rect: Rect }[],
): void {
  const height = rect.height - 2;
  const width = Math.round(height * 0.72);
  const shown = player.minions.slice(0, 3);
  const words = scene.add
    .text(0, rect.y + rect.height / 2, player.minionWords, textStyle(typeRole.body, surface.paper.hex))
    .setOrigin(0, 0.5)
    .setStroke("#000000", 4);
  fitText(words, rect.width - shown.length * (width + 3), typeRole.body.size);
  let x = Math.round(rect.x + (rect.width - (shown.length * (width + 3) + words.width)) / 2);
  for (const minion of shown) {
    const thumb = { x, y: rect.y + 1, width, height };
    drawArt(scene, art.request(scene, minion.art), thumb, { fit: "cover" });
    hovers.push({ id: minion.id, rect: thumb });
    x += width + 3;
  }
  words.setX(x);
}
