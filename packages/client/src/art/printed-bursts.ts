/** Reads a card's scan for the bursts it prints (`view/printed-burst.ts`), once for each texture. */
import type Phaser from "phaser";
import {
  findPrintedBursts,
  READ_BOX,
  READ_HEIGHT,
  READ_WIDTH,
  type BurstStat,
  type PrintedBurst,
  type ReadPixels,
  type StatCardKind,
} from "../view/printed-burst.js";

/** Each stat's burst on one scan. */
type Found = Partial<Record<BurstStat, PrintedBurst | null>>;

/** By texture, so a scan that is dropped and decoded again (new corners, another language) is read again. */
const known = new WeakMap<Phaser.Textures.Texture, Map<StatCardKind, Found | null>>();

/** The last answer for a scan by its name, whichever copy it came from: a sharper copy prints them in the same places. */
const lastRead = new Map<string, Found>();
const nameOf = (texture: Phaser.Textures.Texture, kind: StatCardKind): string =>
  `${kind} ${texture.key.replace(/#full$/, "")}`;

let reader: CanvasRenderingContext2D | null = null;

function readPixels(source: CanvasImageSource & { width: number; height: number }): ReadPixels | null {
  if (!reader) {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = READ_BOX.width;
    canvas.height = READ_BOX.height;
    reader = canvas.getContext("2d", { willReadFrequently: true });
  }
  if (!reader || source.width === 0 || source.height === 0) return null;
  const acrossPx = source.width / READ_WIDTH;
  const downPx = source.height / READ_HEIGHT;
  reader.imageSmoothingQuality = "high";
  reader.clearRect(0, 0, READ_BOX.width, READ_BOX.height);
  reader.drawImage(
    source,
    READ_BOX.x * acrossPx,
    READ_BOX.y * downPx,
    READ_BOX.width * acrossPx,
    READ_BOX.height * downPx,
    0,
    0,
    READ_BOX.width,
    READ_BOX.height,
  );
  try {
    return reader.getImageData(0, 0, READ_BOX.width, READ_BOX.height).data;
  } catch {
    // A picture from another site may be drawn but not read.
    reader = null;
    return null;
  }
}

interface Asked {
  readonly kind: StatCardKind;
  readonly pixels: ReadPixels;
  readonly kinds: Map<StatCardKind, Found | null>;
  readonly name: string;
}

/** Sent to the worker: `id` comes back with what was found. */
export interface BurstRequest {
  readonly id: number;
  readonly kind: StatCardKind;
  readonly pixels: ReadPixels;
}
export interface BurstReply {
  readonly id: number;
  readonly found: Found;
}

/** The search is a few milliseconds a card, so it is done off the main thread, or here where there is no worker. */
let worker: Worker | null | undefined;
let nextId = 1;
const asked = new Map<number, Asked>();
/** Called once when every scan asked about is answered, so a table of new cards is drawn again once. */
let whenRead: (() => void) | null = null;

function answer(id: number, found: Found | null): void {
  const ask = asked.get(id);
  if (!ask) return;
  asked.delete(id);
  const read = found ?? findPrintedBursts(ask.pixels, ask.kind);
  ask.kinds.set(ask.kind, read);
  lastRead.set(ask.name, read);
  if (asked.size > 0) return;
  const ready = whenRead;
  whenRead = null;
  ready?.();
}

function burstWorker(): Worker | null {
  if (worker !== undefined) return worker;
  worker = null;
  if (typeof Worker === "undefined") return null;
  try {
    const made = new Worker(new URL("../workers/printed-bursts.worker.ts", import.meta.url), {
      type: "module",
      name: "mc-printed-bursts",
    });
    made.onmessage = (event: MessageEvent<BurstReply>) => answer(event.data.id, event.data.found);
    // It did not start, or broke: what it was asked is read here, and so is every later scan.
    made.onerror = () => {
      worker = null;
      made.terminate();
      for (const id of [...asked.keys()]) answer(id, null);
    };
    worker = made;
  } catch {
    worker = null;
  }
  return worker;
}

/**
 * Where the card in `texture` prints each of its kind's stats; null for one it does not print in a place we know.
 * Null altogether while the scan is being read, and `onRead` is called once it has been.
 */
export function printedBurstsOf(
  texture: Phaser.Textures.Texture,
  kind: StatCardKind,
  onRead: () => void,
): Found | null {
  const kinds = known.get(texture) ?? new Map<StatCardKind, Found | null>();
  known.set(texture, kinds);
  const before = kinds.get(kind);
  if (before !== undefined) {
    if (before === null) whenRead = onRead;
    return before ?? lastRead.get(nameOf(texture, kind)) ?? null;
  }
  const pixels = readPixels(texture.getSourceImage() as HTMLCanvasElement);
  const reader = pixels && burstWorker();
  if (!pixels || !reader) {
    const found = pixels ? findPrintedBursts(pixels, kind) : {};
    kinds.set(kind, found);
    return found;
  }
  kinds.set(kind, null);
  whenRead = onRead;
  const id = nextId++;
  const name = nameOf(texture, kind);
  asked.set(id, { kind, pixels, kinds, name });
  reader.postMessage({ id, kind, pixels } satisfies BurstRequest);
  return lastRead.get(name) ?? null;
}
