/**
 * Draws Rock, Paper, Scissors' versus scene (`view/rps-versus.ts`): the two cards come in from their sides, "VS" lands
 * between them, and the winner is ringed as the other dims. A press on a card opens its Inspect sheet; a press anywhere
 * else goes on.
 */
import type Phaser from "phaser";
import { cardOf, type InstanceId, type PlayerId, type ResourcePool } from "@mc/engine";
import type { ResourceIconType } from "@mc/content";
import { artFor } from "../art/art-source.js";
import { t } from "../i18n/translate.js";
import { signal, surface, typeRole } from "../tokens.js";
import type { Rect } from "../view/layout.js";
import { iconFontReady, resourceFill, resourceGlyph, resourceGlyphSpec, resourceInk } from "../view/resource-glyphs.js";
import { versusLayout, versusWords, VERSUS_PIPS, type VersusLayout, type VersusSpotlight } from "../view/rps-versus.js";
import { LOOSE_TURNED_MS, LOOSE_VERSUS_MS, looseVersusAt } from "../view/rps-versus-motion.js";
import { sceneCardName } from "../view/table-scene.js";
import { bangers } from "./campaign-chrome.js";
import { fillCardShape, strokeCardShape } from "./card-frame.js";
import { noteHoverCardId } from "./card-hover-preview.js";
import { drawSpotlightCardSide } from "./spotlight-card.js";
import { playTableScene, sceneWords, sceneZones, type TableSceneDraw } from "./table-scene.js";
import { textStyle } from "./theme.js";

export interface RpsVersusDraw extends TableSceneDraw {
  readonly spot: VersusSpotlight;
  readonly viewer: PlayerId | null;
  /** On a table of loose cards it plays as drawn there (`view/rps-versus-motion.ts`). */
  readonly loose?: boolean;
  /** The facedown card has turned: its picture may be under a mouse that has not moved. */
  readonly onTurned?: () => void;
}

/** How long the table behind takes to come back once the card has turned. */
const SHUT_FADE_MS = 250;

const TYPES: readonly ResourceIconType[] = ["energy", "mental", "physical", "wild"];

/** One card (its back when `id` is null) with its caption over it and its resources under it, about its own centre. */
function drawSide(
  scene: Phaser.Scene,
  draw: RpsVersusDraw,
  id: InstanceId | null,
  pool: ResourcePool | null,
  rect: Rect,
  caption: string,
) {
  const card = id && cardOf(draw.game, id);
  const local: Rect = { x: -rect.width / 2, y: -rect.height / 2, width: rect.width, height: rect.height };
  const face = drawSpotlightCardSide(
    scene,
    local,
    card ? artFor(card, { kind: "front" }) : id ? null : artFor(undefined, { kind: "back", back: "player" }),
    id ? sceneCardName(draw.game, id) : "",
  );
  const title = scene.add
    .text(0, local.y - 12, caption, textStyle(typeRole.label, surface.paper.hex))
    .setOrigin(0.5, 1)
    .setAlign("center");
  if (title.width > rect.width + 24) title.setScale((rect.width + 24) / title.width);

  const pips = pool ? TYPES.flatMap((type) => Array<ResourceIconType>(pool[type]).fill(type)) : [];
  const icons = iconFontReady();
  const step = 30;
  const y = local.y + local.height + VERSUS_PIPS / 2 + 2;
  const row = pips.flatMap((type, index) => {
    const x = (index - (pips.length - 1) / 2) * step;
    const disc = scene.add.graphics().fillStyle(resourceFill(type), 1).fillCircle(x, y, 13);
    disc.lineStyle(2, surface.paper.hex, 1).strokeCircle(x, y, 13);
    const spec = resourceGlyphSpec({ ...typeRole.barTitle, size: 16 }, icons);
    return [disc, scene.add.text(x, y, resourceGlyph(type, icons), textStyle(spec, resourceInk(type))).setOrigin(0.5)];
  });
  const ring = strokeCardShape(scene.add.graphics().lineStyle(6, signal.caution.hex, 1), local, 5).setVisible(false);
  // What dims the card of the one who lost, and what turns over with it.
  const shade = fillCardShape(scene.add.graphics().fillStyle(surface.ink.hex, 1), local).setAlpha(0);
  const root = scene.add.container(rect.x + rect.width / 2, rect.y + rect.height / 2, [
    face,
    shade,
    title,
    ...row,
    ring,
  ]);
  const back = (): Phaser.GameObjects.GameObject & {
    setVisible(on: boolean): unknown;
    setScale(x: number, y: number): unknown;
  } => {
    const art = drawSpotlightCardSide(scene, local, artFor(undefined, { kind: "back", back: "player" }), "");
    root.addAt(art, 1);
    return art;
  };
  return { root, ring, face, shade, pips: row, back };
}

export function drawRpsVersus(scene: Phaser.Scene, draw: RpsVersusDraw): VersusLayout {
  const { spot, view, game } = draw;
  const layout = versusLayout(view);
  // The table behind already says where the deck's card went (its log, the hand, the discard), so it is shut out
  // until that card has turned.
  const shut =
    draw.loose && !draw.still
      ? scene.add.graphics().fillStyle(surface.ink.hex, 1).fillRect(view.x, view.y, view.width, view.height)
      : null;
  const root = scene.add.container(0, 0);
  const heading = scene.add
    .text(layout.title.x, layout.title.y, sceneCardName(game, spot.source), textStyle(bangers(30), surface.paper.hex))
    .setOrigin(0.5);
  if (heading.width > view.width - 24) heading.setScale((view.width - 24) / heading.width);
  const chosen = drawSide(scene, draw, spot.chosen, spot.pools.chosen, layout.chosen, t("rps.fromHand"));
  const discarded = drawSide(scene, draw, spot.discarded, spot.pools.discarded, layout.discarded, t("rps.fromDeck"));
  const vs = scene.add
    .text(layout.vs.x, layout.vs.y, "VS", textStyle(bangers(layout.vs.size), signal.caution.hex))
    .setOrigin(0.5)
    .setStroke(surface.ink.css, 6);

  const words = sceneWords(scene, layout.words, versusWords(spot, game, draw.viewer), true);
  root.add([heading, chosen.root, discarded.root, vs, ...words.objects]);

  const winner = spot.result === "win" ? chosen : spot.result === "lose" ? discarded : null;
  const loser = spot.result === "win" ? discarded : spot.result === "lose" ? chosen : null;
  const home = { chosen: chosen.root.x, discarded: discarded.root.x };
  const facedown = draw.loose && !draw.still ? discarded.back() : null;
  const line = words.objects.slice(0, 2).map((text) => ({ text, y: text.y }));
  // On a loose table the discarded card is nobody's to read until it has turned over: no hover, no tap, no Inspect.
  let faceUp = !draw.loose;
  let noted = false;
  const noteDiscarded = (): void => {
    faceUp = true;
    const card = cardOf(game, spot.discarded);
    if (noted) return;
    noted = true;
    if (card) noteHoverCardId(scene, card.id, layout.discarded);
    draw.onTurned?.();
  };
  playTableScene(
    scene,
    draw,
    root,
    (f, elapsed) => {
      if (draw.loose) {
        const pose = looseVersusAt(elapsed);
        chosen.root.x = home.chosen - (1 - f.arrive) * view.width * 0.6;
        discarded.root.x = home.discarded + (1 - f.arrive) * view.width * 0.6;
        facedown?.setVisible(!pose.faceUp);
        facedown?.setScale(pose.across, 1);
        discarded.face.setVisible(pose.faceUp).setScale(pose.across, 1);
        faceUp = pose.faceUp;
        if (faceUp) noteDiscarded();
        shut?.setAlpha(faceUp ? 1 - Math.min(1, (elapsed - LOOSE_TURNED_MS) / SHUT_FADE_MS) : 1);
        for (const pip of discarded.pips) (pip as unknown as Phaser.GameObjects.Text).setVisible(pose.faceUp);
        // With less motion it stands where the stamp would have been, and stays.
        vs.setScale(draw.still ? 1 : pose.vs.scale)
          .setAlpha(draw.still ? 1 : pose.vs.alpha)
          .setAngle(pose.vs.angle);
        winner?.ring.setVisible(pose.dim > 0);
        winner?.root.setScale(pose.winner);
        loser?.shade.setAlpha(0.5 * pose.dim);
        for (const { text, y } of line) text.setAlpha(pose.words.alpha).setY(y + pose.words.dy);
        return;
      }
      chosen.root.x = home.chosen - (1 - f.arrive) * view.width * 0.6;
      discarded.root.x = home.discarded + (1 - f.arrive) * view.width * 0.6;
      vs.setScale(Math.max(0.001, f.land));
      winner?.ring.setVisible(f.verdict > 0);
      loser?.root.setAlpha(1 - 0.5 * f.verdict);
      words.pose(f);
    },
    draw.loose ? LOOSE_VERSUS_MS : 0,
  );
  sceneZones(scene, draw, `versus:${spot.key}`, [
    ...(spot.chosen ? [{ id: spot.chosen, rect: layout.chosen }] : []),
    { id: spot.discarded, rect: layout.discarded, ...(draw.loose ? { ready: () => faceUp } : {}) },
  ]);
  return layout;
}
