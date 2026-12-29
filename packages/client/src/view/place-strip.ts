/**
 * What a place, show or ship lying as a wide picture strip says, and where on it: its name at the foot, what is true of
 * it now (the table's marks and its counts) as plates at its top right, and its usable ability over the name. Pure:
 * `scenes/board/loose/place-strip.ts` draws it.
 */
import { t } from "../i18n/translate.js";
import type { EnvironmentPanel } from "./board-model.js";
import { shownCounterName } from "./grid-space-name.js";
import type { Rect } from "./layout.js";
import type { CardMark } from "./loose-marks.js";

export type StripTone = "danger" | "good" | "keyword" | "ability" | "note";

export interface StripPlate {
  readonly words: string;
  readonly tone: StripTone;
}

const MARK_TONE: Readonly<Record<CardMark["tone"], StripTone>> = { danger: "danger", good: "good", info: "keyword" };

/** Where it stands first ("YOU ARE HERE"), then what its own face says it waits for, then what it holds. */
export function stripPlates(environment: EnvironmentPanel, marks: readonly CardMark[]): readonly StripPlate[] {
  const { subtitle, counters } = environment;
  return [
    ...marks.map((mark): StripPlate => ({ words: mark.words, tone: MARK_TONE[mark.tone] })),
    ...(subtitle === t("board.subtitle.environment") ? [] : [{ words: subtitle, tone: "danger" as const }]),
    ...counters.map((counter): StripPlate => {
      const count = counter.limit === undefined ? `${counter.count}` : `${counter.count}/${counter.limit}`;
      return { words: `${count} ${shownCounterName(counter.name)}`, tone: counter.danger ? "danger" : "ability" };
    }),
  ];
}

/** The one that matters now is framed: something on it can be used, you are in it, or it is the one in play. */
export const stripFramed = (usable: boolean, marks: readonly CardMark[]): boolean =>
  usable || marks.some((mark) => mark.kind === "yourSpot" || mark.kind === "current");

export const STRIP_PLATE_HEIGHT = 15;
const GAP = 2;
const PAD = 3;
const NAME_LINE = 17;
/** A strip from this tall gives a long name two lines. */
const TWO_LINES_FROM = 84;

/** About how wide a plate of `words` is. */
const plateWidth = (words: string): number => Math.ceil(words.length * 6.4) + 14;

export interface PlacedStrip {
  readonly name: { readonly rect: Rect; readonly lines: 1 | 2 };
  readonly ability: Rect | null;
  /** Top right, top down; more than there is height for are said together on the last one. */
  readonly plates: readonly (StripPlate & { readonly rect: Rect })[];
}

const together = (plates: readonly StripPlate[]): StripPlate => ({
  words: plates.map((plate) => plate.words).join(" · "),
  tone: (plates.find((plate) => plate.tone === "danger") ?? plates[0]!).tone,
});

export function placeStripParts(
  rect: Rect,
  plates: readonly StripPlate[],
  ability: string | null,
  /** The name is about this long, in characters. */
  nameLength: number,
): PlacedStrip {
  const width = rect.width - PAD * 2;
  const narrow = nameLength * 7.5 > width - 6;
  const lines = narrow && rect.height >= TWO_LINES_FROM ? 2 : 1;
  const name = {
    x: rect.x + PAD,
    y: rect.y + rect.height - PAD - NAME_LINE * lines,
    width,
    height: NAME_LINE * lines,
  };
  const rows = Math.max(1, Math.floor((name.y - rect.y - PAD + GAP) / (STRIP_PLATE_HEIGHT + GAP)));
  // With one row only, the ability and the plates share it: the ability at the left.
  const shared = ability !== null && plates.length > 0 && rows === 1;
  const above = Math.max(1, ability !== null && !shared ? rows - 1 : rows);
  const said = plates.length > above ? [...plates.slice(0, above - 1), together(plates.slice(above - 1))] : [...plates];
  const half = Math.floor((width - GAP) / 2);
  const abilityRect =
    ability === null
      ? null
      : {
          x: rect.x + PAD,
          y: shared || rows === 1 ? rect.y + PAD : name.y - GAP - STRIP_PLATE_HEIGHT,
          width: shared ? half : width,
          height: STRIP_PLATE_HEIGHT,
        };
  return {
    name: { rect: name, lines },
    ability: abilityRect,
    plates: said.map((plate, index) => {
      const own = Math.min(shared ? width - half - GAP : width, plateWidth(plate.words));
      return {
        ...plate,
        rect: {
          x: rect.x + rect.width - PAD - own,
          y: rect.y + PAD + index * (STRIP_PLATE_HEIGHT + GAP),
          width: own,
          height: STRIP_PLATE_HEIGHT,
        },
      };
    }),
  };
}
