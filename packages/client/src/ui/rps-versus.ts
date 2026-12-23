/**
 * Draws Rock, Paper, Scissors' versus scene (`view/rps-versus.ts`): the two cards come in from their sides, "VS" lands
 * between them, and the winner is ringed as the other dims. A press on a card opens its Inspect sheet; a press anywhere
 * else goes on.
 */
import type Phaser from "phaser";
import { cardOf, type GameState, type InstanceId, type PlayerId, type ResourcePool } from "@mc/engine";
import type { ResourceIconType } from "@mc/content";
import { artFor } from "../art/art-source.js";
import { t } from "../i18n/translate.js";
import { ink, signal, surface, typeRole } from "../tokens.js";
import type { Rect } from "../view/layout.js";
import { iconFontReady, resourceFill, resourceGlyph, resourceGlyphSpec, resourceInk } from "../view/resource-glyphs.js";
import {
  shownCardName,
  versusFrameAt,
  versusLayout,
  versusPlaysUntil,
  versusWords,
  VERSUS_PIPS,
  type VersusLayout,
  type VersusSpotlight,
  type VersusTiming,
} from "../view/rps-versus.js";
import { bangers } from "./campaign-chrome.js";
import { strokeCardShape } from "./card-frame.js";
import { noteHoverCardId } from "./card-hover-preview.js";
import { drawSpotlightCardSide } from "./spotlight-card.js";
import { onTap } from "./tap.js";
import { textStyle } from "./theme.js";

export interface RpsVersusDraw {
  readonly spot: VersusSpotlight;
  readonly game: GameState;
  readonly viewer: PlayerId | null;
  readonly view: Rect;
  readonly elapsedMs: number;
  readonly timing: VersusTiming;
  readonly still: boolean;
  readonly onPress: () => void;
  readonly onInspect: (id: InstanceId) => void;
}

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
    id ? shownCardName(draw.game, id) : "",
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
  const root = scene.add.container(rect.x + rect.width / 2, rect.y + rect.height / 2, [face, title, ...row, ring]);
  return { root, ring };
}

export function drawRpsVersus(scene: Phaser.Scene, draw: RpsVersusDraw): VersusLayout {
  const { spot, view, timing, game } = draw;
  const layout = versusLayout(view);
  const root = scene.add.container(0, 0);
  const heading = scene.add
    .text(layout.title.x, layout.title.y, shownCardName(game, spot.source), textStyle(bangers(30), surface.paper.hex))
    .setOrigin(0.5);
  if (heading.width > view.width - 24) heading.setScale((view.width - 24) / heading.width);
  const chosen = drawSide(scene, draw, spot.chosen, spot.pools.chosen, layout.chosen, t("rps.fromHand"));
  const discarded = drawSide(scene, draw, spot.discarded, spot.pools.discarded, layout.discarded, t("rps.fromDeck"));
  const vs = scene.add
    .text(layout.vs.x, layout.vs.y, "VS", textStyle(bangers(layout.vs.size), signal.caution.hex))
    .setOrigin(0.5)
    .setStroke(surface.ink.css, 6);

  const words = versusWords(spot, game, draw.viewer);
  const line = (y: number, text: string, style: Phaser.Types.GameObjects.Text.TextStyle): Phaser.GameObjects.Text =>
    scene.add
      .text(layout.words.x, y, text, style)
      .setOrigin(0.5, 0)
      .setAlign("center")
      .setWordWrapWidth(layout.words.width);
  const verdict = line(layout.words.y, words.verdict, textStyle(bangers(24), signal.caution.hex));
  const outcome = line(verdict.y + verdict.height + 4, words.outcome, textStyle(typeRole.body, surface.paper.hex));
  const prompt = line(
    outcome.y + outcome.height + 4,
    t("villain.boostSpotlight.continue"),
    textStyle(typeRole.label, surface.paper.hex, ink.meta),
  );
  root.add([heading, chosen.root, discarded.root, vs, verdict, outcome, prompt]);

  const winner = spot.result === "win" ? chosen : spot.result === "lose" ? discarded : null;
  const loser = spot.result === "win" ? discarded : spot.result === "lose" ? chosen : null;
  const home = { chosen: chosen.root.x, discarded: discarded.root.x };
  const pose = (elapsed: number): void => {
    if (!root.scene) return;
    const f = versusFrameAt(elapsed, timing, draw.still);
    root.setAlpha(f.alpha);
    chosen.root.x = home.chosen - (1 - f.arrive) * view.width * 0.6;
    discarded.root.x = home.discarded + (1 - f.arrive) * view.width * 0.6;
    vs.setScale(Math.max(0.001, f.vsScale));
    winner?.ring.setVisible(f.verdict > 0);
    loser?.root.setAlpha(1 - 0.5 * f.verdict);
    verdict.setAlpha(f.verdict);
    outcome.setAlpha(f.verdict);
  };
  pose(draw.elapsedMs);

  // Any press goes on, but one on a card reads that card: a phone has no hover to read it with.
  const all = scene.add
    .zone(view.x, view.y, view.width, view.height)
    .setOrigin(0)
    .setInteractive({ useHandCursor: true });
  onTap(all, draw.onPress, `versus:${spot.key}`);
  for (const [id, rect] of [
    [spot.chosen, layout.chosen],
    [spot.discarded, layout.discarded],
  ] as const) {
    if (!id) continue;
    const zone = scene.add
      .zone(rect.x, rect.y, rect.width, rect.height)
      .setOrigin(0)
      .setInteractive({ useHandCursor: true });
    onTap(zone, () => draw.onInspect(id), `versus:${spot.key}:${id}`);
    const card = cardOf(game, id);
    if (card) noteHoverCardId(scene, card.id, rect);
  }

  const until = versusPlaysUntil(timing);
  if (!draw.still && until > draw.elapsedMs)
    scene.tweens.addCounter({
      from: draw.elapsedMs,
      to: until,
      duration: until - draw.elapsedMs,
      onUpdate: (tween) => {
        if (!root.scene) tween.stop();
        else pose(tween.getValue() ?? until);
      },
    });
  return layout;
}
