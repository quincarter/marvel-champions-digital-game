/** Reads a card's scan for the bursts it prints (`view/printed-burst.ts`), once for each texture. */
import type Phaser from "phaser";
import {
  findPrintedBursts,
  readBurstPixels,
  type BurstStat,
  type PrintedBurst,
  type StatCardKind,
} from "../view/printed-burst.js";

/** Each stat's burst on one scan. */
export type FoundBursts = Partial<Record<BurstStat, PrintedBurst | null>>;

/** By texture, so a scan that is dropped and decoded again (new corners, another language) is read again. */
const known = new WeakMap<Phaser.Textures.Texture, Map<StatCardKind, FoundBursts | null>>();

/** The last answer for a scan by its name, whichever copy it came from: a sharper copy prints them in the same places. */
const lastRead = new Map<string, FoundBursts>();
const nameOf = (texture: Phaser.Textures.Texture, kind: StatCardKind): string =>
  `${kind} ${texture.key.replace(/#full$/, "")}`;

let reader: CanvasRenderingContext2D | null = null;

/** Reads a scan here, where no worker can. */
function readHere(source: HTMLCanvasElement, kind: StatCardKind): FoundBursts {
  reader ??=
    typeof document === "undefined"
      ? null
      : document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const pixels = reader && readBurstPixels(reader, source);
  // A picture from another site may be drawn but not read, and its canvas is of no more use.
  if (!pixels) reader = null;
  return pixels ? findPrintedBursts(pixels, kind) : {};
}

interface Asked {
  readonly kind: StatCardKind;
  readonly source: HTMLCanvasElement;
  readonly kinds: Map<StatCardKind, FoundBursts | null>;
  readonly name: string;
}

/** Sent to the worker: `id` comes back with what was found, or null when it could not read the picture. */
export interface BurstRequest {
  readonly id: number;
  readonly kind: StatCardKind;
  readonly scan: ImageBitmap;
}
export interface BurstReply {
  readonly id: number;
  readonly found: FoundBursts | null;
}

/** Reading a scan's pixels back and searching them both take milliseconds, so a worker does it where there is one. */
let worker: Worker | null | undefined;
/** How long the worker may say nothing while asked before its scans are read here instead (`picture-bake-client.ts`). */
export const BURST_WORKER_TIMEOUT_MS = 4000;
let silence: ReturnType<typeof setTimeout> | undefined;
let nextId = 1;
const asked = new Map<number, Asked>();
/** Called once when every scan asked about is answered, and only if one reads differently from what was drawn. */
let whenRead: (() => void) | null = null;
let differs = false;

function answer(id: number, found: FoundBursts | null): void {
  const ask = asked.get(id);
  if (!ask) return;
  asked.delete(id);
  // A scan dropped while it waited has an empty canvas by now, and says nothing about the next copy of it.
  if (!found && !ask.source.width) ask.kinds.set(ask.kind, {});
  else {
    const read = found ?? readHere(ask.source, ask.kind);
    ask.kinds.set(ask.kind, read);
    differs ||= JSON.stringify(lastRead.get(ask.name)) !== JSON.stringify(read);
    lastRead.set(ask.name, read);
  }
  if (asked.size > 0) return;
  const ready = differs ? whenRead : null;
  whenRead = null;
  differs = false;
  ready?.();
}

/** Test/diagnostic hook: no scan is being read, so none is about to draw the table again. */
export const burstsSettled = (): boolean => asked.size === 0;

/** Starts the wait for the worker's next answer again, or ends it when nothing is asked. */
function awaitWorker(): void {
  clearTimeout(silence);
  silence = asked.size > 0 ? setTimeout(retireWorker, BURST_WORKER_TIMEOUT_MS) : undefined;
}

/** The worker did not start, broke or went silent: what it was asked is read here, and so is every later scan. */
function retireWorker(): void {
  worker?.terminate();
  worker = null;
  for (const id of [...asked.keys()]) answer(id, null);
  awaitWorker();
}

function burstWorker(): Worker | null {
  if (worker !== undefined) return worker;
  worker = null;
  if (
    typeof Worker === "undefined" ||
    typeof OffscreenCanvas === "undefined" ||
    typeof createImageBitmap === "undefined"
  )
    return null;
  try {
    const made = new Worker(new URL("../workers/printed-bursts.worker.ts", import.meta.url), {
      type: "module",
      name: "mc-printed-bursts",
    });
    made.onmessage = (event: MessageEvent<BurstReply>) => {
      answer(event.data.id, event.data.found);
      awaitWorker();
    };
    made.onerror = retireWorker;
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
): FoundBursts | null {
  const kinds = known.get(texture) ?? new Map<StatCardKind, FoundBursts | null>();
  known.set(texture, kinds);
  const before = kinds.get(kind);
  if (before !== undefined) {
    if (before === null) whenRead = onRead;
    return before ?? lastRead.get(nameOf(texture, kind)) ?? null;
  }
  const source = texture.getSourceImage() as HTMLCanvasElement;
  const reading = burstWorker();
  if (!reading || !source.width) {
    const found = source.width ? readHere(source, kind) : {};
    kinds.set(kind, found);
    return found;
  }
  kinds.set(kind, null);
  whenRead = onRead;
  const id = nextId++;
  const name = nameOf(texture, kind);
  asked.set(id, { kind, source, kinds, name });
  if (asked.size === 1) awaitWorker();
  createImageBitmap(source).then(
    // The worker may have broken meanwhile: then this one has been answered already.
    (scan) => (asked.has(id) ? reading.postMessage({ id, kind, scan } satisfies BurstRequest, [scan]) : scan.close()),
    () => {
      answer(id, null);
      if (asked.size === 0) awaitWorker();
    },
  );
  return lastRead.get(name) ?? null;
}
