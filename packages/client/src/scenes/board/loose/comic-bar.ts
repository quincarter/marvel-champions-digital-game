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
  shieldInBar,
  shieldShape,
  shieldWordsScale,
  wordsThatFit,
} from "../../../view/comic-bar.js";
import type { Rect } from "../../../view/layout.js";
import { tagPlate } from "./card-parts.js";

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

/** The mark of a character nothing can hurt: a light shield at `rect`, edged dark so it reads on any fill. */
export function drawShield(g: Phaser.GameObjects.Graphics, rect: Rect, alpha: number): void {
  polygonPath(g.fillStyle(surface.paperOnInk.hex, alpha), shieldShape(rect));
  g.fillPath();
  polygonPath(g.lineStyle(1.5, surface.inkOnHue.hex, alpha), shieldShape(rect));
  g.strokePath();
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
  /** "Can't be hurt": said after a shield where the bar has room, and by the shield alone where it has not. */
  readonly shield?: string;
}

/** One bar at `rect`: `show` draws a reading, as often as a count moves. */
export class ComicBar {
  readonly graphics: Phaser.GameObjects.Graphics;
  readonly #rect: Rect;
  readonly #look: ComicBarLook;
  readonly #number: Phaser.GameObjects.Text;
  readonly #rest: Phaser.GameObjects.Text;
  readonly #word: Phaser.GameObjects.Text;
  /** The words after the shield, made for the first reading that has one: few bars ever do. */
  #shield: Phaser.GameObjects.Text | null = null;
  readonly #shieldText: () => Phaser.GameObjects.Text;
  readonly #type: ReturnType<typeof barType>;

  /** `words` is where the reading stands, when not across the bar. */
  constructor(scene: Phaser.Scene, rect: Rect, look: ComicBarLook, words: Rect = rect) {
    this.#rect = rect;
    this.#words = words;
    this.#look = look;
    this.#type = barType(words.height);
    const { big, rest, word, comic } = this.#type;
    this.graphics = scene.add.graphics();
    tagPlate([this.graphics], "bar", rect);
    // A reading beside its bar is a plate of its own, and the one a strip's reading becomes.
    const read = <T extends object>(made: T): T => {
      tagPlate([made], "bar", words);
      return made;
    };
    const face = comic ? typeRole.stat : typeRole.rowTitle;
    const text = (size: number, type = face): Phaser.GameObjects.Text =>
      read(
        scene.add
          .text(0, 0, "", { ...textStyle({ ...type, size, letterSpacing: 0.5 }, surface.paperOnInk.hex, look.alpha) })
          .setOrigin(0, 0)
          .setStroke(cssOf(surface.inkOnHue.hex, look.alpha), 3),
      );
    this.#number = text(big);
    this.#rest = text(comic ? rest : big);
    this.#word = text(word, typeRole.rowTitle);
    this.#shieldText = () => text(word, typeRole.rowTitle);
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

  #write({ number, rest = "", word = "", keepWord = false, shield }: ComicBarReading): void {
    const high = Math.round(this.#words.height * 0.62);
    const mark = shield ? { width: Math.round(high * 0.86), height: high } : null;
    const whole = this.#words.width - 8;
    const taken = mark ? SHIELD_GAP + mark.width : 0;
    const texts = [this.#number, this.#rest, this.#word];
    const gap = (): number => (this.#word.text ? 4 : 0);
    const width = (): number => texts.reduce((sum, text) => sum + (text.text ? drawnWidth(text) : 0), 0) + gap();
    const put = (words: BarWords): number => {
      this.#number.setText(words.number);
      this.#rest.setText(words.rest);
      this.#word.setText(words.word);
      return width();
    };
    put(wordsThatFit({ number, rest, word }, keepWord, whole - taken, put));
    const after = mark !== null && shieldInBar(whole, taken, width());
    const room = after ? whole - taken : whole;
    if (shield) this.#shield ??= this.#shieldText();
    const words = this.#shield?.setText(shield?.toLocaleUpperCase() ?? "") ?? null;
    const fits = Math.min(1, room / Math.max(1, width()));
    const saidAt = (size: number): number | null =>
      after && words ? shieldWordsScale(room - width() * size - SHIELD_GAP, drawnWidth(words), this.#type.word) : null;
    // The numbers give up a little of their size where that lets the words in.
    const scale = [1, 0.9, 0.8].map((less) => fits * less).find((size) => saidAt(size) !== null) ?? fits;
    const said = saidAt(scale);
    // They stand on one baseline, low enough that the big digits sit in the middle of the bar.
    const line = this.#words.y + this.#words.height / 2 + this.#type.big * scale * 0.36;
    if (!said) words?.setText("");
    const follows = after ? taken + (said && words ? SHIELD_GAP + drawnWidth(words) * said : 0) : 0;
    let x = this.#words.x + (this.#words.width - width() * scale - follows) / 2;
    for (const text of texts) {
      if (!text.text) continue;
      if (text === this.#word) x += gap() * scale;
      const ascent = text.getTextMetrics().ascent + Number(text.style.strokeThickness) / 2;
      text.setScale(scale).setPosition(x, line - ascent * scale);
      x += drawnWidth(text) * scale;
    }
    if (!mark) return;
    const middle = this.#words.y + this.#words.height / 2;
    if (!after) {
      const corner = this.#words.x + this.#words.width - mark.width;
      drawShield(this.graphics, { x: corner, y: this.#words.y - mark.height * 0.7, ...mark }, this.#look.alpha);
      return;
    }
    x += SHIELD_GAP;
    drawShield(this.graphics, { x, y: middle - mark.height / 2, ...mark }, this.#look.alpha);
    if (said && words)
      words.setScale(said).setPosition(x + mark.width + SHIELD_GAP, middle - (words.height * said) / 2);
  }
}

/** The space each side of a bar's shield. */
const SHIELD_GAP = 5;

/** A text's width without the room comic letters keep at their right. */
const drawnWidth = (text: Phaser.GameObjects.Text): number => text.width - (text.padding as { right?: number }).right!;
