/** The new tables' leaning number bar, for a character's health and a scheme's threat, drawn into a Graphics and texts. */

import type Phaser from "phaser";
import { surface, typeRole } from "../../../tokens.js";
import { cssOf, textStyle } from "../../../ui/theme.js";
import {
  barType,
  type BarWords,
  comingPart,
  comingStripes,
  leaning,
  type Point,
  wordsThatFit,
} from "../../../view/comic-bar.js";
import type { Rect } from "../../../view/layout.js";

/** A skewed comic bar: `rect` leaning about its middle line `middle`. */
export function skewPath(g: Phaser.GameObjects.Graphics, rect: Rect, middle: number): Phaser.GameObjects.Graphics {
  polygonPath(g, leaning(rect, middle));
  return g;
}

function polygonPath(g: Phaser.GameObjects.Graphics, points: readonly Point[]): void {
  g.beginPath();
  points.forEach(({ x, y }, index) => (index === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
  g.closePath();
}

export interface ComicBarLook {
  readonly fill: number;
  readonly alpha: number;
  readonly edge: { readonly color: number; readonly width: number };
}

export interface ComicBarReading {
  /** What fills the bar out of `max`: null for a count with no limit, whose bar is full. */
  readonly now: number;
  readonly max: number | null;
  /** What will be added to it next, striped after the fill. */
  readonly coming?: number;
  /** "7", big. */
  readonly number: string;
  /** " / 10", smaller. */
  readonly rest?: string;
  /** "threat": it goes first where the bar is short. */
  readonly word?: string;
  /** The word is a fact of its own (a raised maximum), which a short bar keeps. */
  readonly keepWord?: boolean;
}

/** One bar at `rect`: `show` draws a reading, as often as a count moves. */
export class ComicBar {
  readonly graphics: Phaser.GameObjects.Graphics;
  readonly #rect: Rect;
  readonly #look: ComicBarLook;
  readonly #number: Phaser.GameObjects.Text;
  readonly #rest: Phaser.GameObjects.Text;
  readonly #word: Phaser.GameObjects.Text;
  readonly #type: ReturnType<typeof barType>;

  /** `words` is where the reading stands, when not across the bar. */
  constructor(scene: Phaser.Scene, rect: Rect, look: ComicBarLook, words: Rect = rect) {
    this.#rect = rect;
    this.#words = words;
    this.#look = look;
    this.#type = barType(words.height);
    const { big, rest, word, comic } = this.#type;
    this.graphics = scene.add.graphics();
    const face = comic ? typeRole.stat : typeRole.rowTitle;
    const text = (size: number, type = face): Phaser.GameObjects.Text =>
      scene.add
        .text(0, 0, "", { ...textStyle({ ...type, size, letterSpacing: 0.5 }, surface.paperOnInk.hex, look.alpha) })
        .setOrigin(0, 0)
        .setStroke(cssOf(surface.inkOnHue.hex, look.alpha), 3);
    this.#number = text(big);
    this.#rest = text(comic ? rest : big);
    this.#word = text(word, typeRole.rowTitle);
  }

  readonly #words: Rect;

  show(reading: ComicBarReading): void {
    const { fill, alpha, edge } = this.#look;
    const at = this.#rect;
    const middle = at.y + at.height / 2;
    const g = this.graphics.clear();
    skewPath(g.fillStyle(surface.inkOnHue.hex, alpha), at, middle).fillPath();
    const { now, max } = reading;
    const share = max === null ? 1 : max > 0 ? Math.min(1, Math.max(0, now) / max) : 0;
    if (share > 0) skewPath(g.fillStyle(fill, alpha), { ...at, width: at.width * share }, middle).fillPath();
    const part = comingPart(at, now, reading.coming ?? 0, max);
    if (part) {
      skewPath(g.fillStyle(fill, alpha), part, middle).fillPath();
      g.fillStyle(surface.inkOnHue.hex, alpha);
      for (const stripe of comingStripes(part)) {
        polygonPath(g, stripe);
        g.fillPath();
      }
    }
    skewPath(g.lineStyle(edge.width, edge.color, alpha), at, middle).strokePath();
    this.#write(reading);
  }

  #write({ number, rest = "", word = "", keepWord = false }: ComicBarReading): void {
    const room = this.#words.width - 8;
    const texts = [this.#number, this.#rest, this.#word];
    const gap = (): number => (this.#word.text ? 4 : 0);
    const width = (): number => texts.reduce((sum, text) => sum + (text.text ? drawnWidth(text) : 0), 0) + gap();
    const put = (words: BarWords): number => {
      this.#number.setText(words.number);
      this.#rest.setText(words.rest);
      this.#word.setText(words.word);
      return width();
    };
    put(wordsThatFit({ number, rest, word }, keepWord, room, put));
    const scale = Math.min(1, room / Math.max(1, width()));
    // They stand on one baseline, low enough that the big digits sit in the middle of the bar.
    const line = this.#words.y + this.#words.height / 2 + this.#type.big * scale * 0.36;
    let x = this.#words.x + (this.#words.width - width() * scale) / 2;
    for (const text of texts) {
      if (!text.text) continue;
      if (text === this.#word) x += gap() * scale;
      const ascent = text.getTextMetrics().ascent + Number(text.style.strokeThickness) / 2;
      text.setScale(scale).setPosition(x, line - ascent * scale);
      x += drawnWidth(text) * scale;
    }
  }
}

/** A text's width without the room comic letters keep at their right. */
const drawnWidth = (text: Phaser.GameObjects.Text): number => text.width - (text.padding as { right?: number }).right!;
