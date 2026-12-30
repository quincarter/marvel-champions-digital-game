import type Phaser from "phaser";
import { appSession } from "../../session.js";
import { accent, ink, signal, surface, typeRole, type TypeSpec } from "../../tokens.js";
import { textStyle } from "../../ui/theme.js";
import type { LivePill } from "../../view/live-pill.js";

export const LIVE_WORD: TypeSpec = { ...typeRole.label, size: 11 };

/**
 * A live game's label (#876), in the title bar's log line or on an upright phone's replay bar: words and a glyph so
 * colour never carries it alone. A red "● LIVE" whose dot pulses (steady under reduced motion), a muted "○ HOST AWAY", a
 * caution-coloured "FEED LOST". Returns what it drew, the words last, so what follows starts after them.
 */
export function drawLiveWord(
  scene: Phaser.Scene,
  live: LivePill,
  x: number,
  middle: number,
): readonly Phaser.GameObjects.Text[] {
  const colour =
    live.tone === "live" ? accent.heroRed.hex : live.tone === "failed" ? signal.caution.hex : surface.paper.hex;
  const alpha = live.tone === "away" ? ink.meta : 1;
  const drawn: Phaser.GameObjects.Text[] = [];
  let at = x;
  if (live.glyph) {
    const dot = scene.add.text(at, middle, live.glyph, textStyle(LIVE_WORD, colour, alpha)).setOrigin(0, 0.5);
    if (live.tone === "live" && !appSession().settings.reducedMotion) {
      scene.tweens.add({ targets: dot, alpha: 0.25, duration: 700, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
    }
    at += dot.width + 4;
    drawn.push(dot);
  }
  drawn.push(scene.add.text(at, middle, live.word, textStyle(LIVE_WORD, colour, alpha)).setOrigin(0, 0.5));
  return drawn;
}
