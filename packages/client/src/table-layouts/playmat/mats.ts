/**
 * The mats themselves, drawn over the felt and under every card. A mat is one picture printed for its size in a worker
 * (`mat-bake.ts`) and cached, so a redraw of the table costs two images. Until it lands the mat is its bare ground, in
 * the same spot of the display list, so the print drops in under the cards without the table being drawn again.
 */

import type Phaser from "phaser";
import { reusableCanvasOf } from "../../art/bitmap-canvas.js";
import { onIos, onWebKit } from "../../art/memory-budget.js";
import { currentPackArt, leasePackUrl, type PackUrlLease } from "../../art/pack-art.js";
import { BAKE_WORKER_TIMEOUT_MS } from "../../art/picture-bake-client.js";
import { currentRenderScale } from "../../ui/render-scale.js";
import type { Rect } from "../../view/layout.js";
import { fromSiteRoot } from "../../view/site-root.js";
import { CORNER, makePlate, printMat, type MakeCanvas, type MatPicture, type MatPrint } from "./mat-bake.js";
import type { MatColours, MatMood } from "./mat-palette.js";
import type { MatMotif } from "./mat-patterns.js";
import type { MatReply, MatRequest } from "./mat.worker.js";

/** What a mat shows, with nothing left to look up. */
export interface MatDescription {
  /** The character being played, a mat picked by name, the player's own picture, or bare ground and dots. */
  readonly kind: "character" | "named" | "own" | "quiet";
  /** One per look: what the print is cached under, beside its size. */
  readonly id: string;
  readonly picture: MatPicture | null;
  /** The picture's pack key, for a custom pack's: its URL is leased while a print reads it. */
  readonly pack?: string;
  /** Null: taken from the picture. */
  readonly colours: MatColours | null;
  readonly mood: MatMood;
  readonly motif: MatMotif;
  /** How strongly the picture prints, 0 to 1. */
  readonly strength: number;
}

export const DEFAULT_STRENGTH = 0.72;

/** The bare ground while a print is on its way and its inks are not yet known. */
const BLANK = 0x262d3a;
/** Prints are no sharper than this many pixels a unit, nor wider: the picture is a soft ground, not text. */
const MAX_SCALE = 1.5;
const MAX_SIDE = 2560;
/** A size still changing (a window dragged, a band sliding) is printed once it holds this long. */
const SETTLE_MS = 140;
const FADE_MS = 220;
/** A print that failed is tried again by a redraw this long after, the last delay for every later failure. */
const RETRY_MS = [2_000, 10_000, 60_000] as const;

interface Print {
  readonly key: string;
  readonly look: string;
  readonly texture: string;
  state: "waiting" | "ready" | "failed";
  failures: number;
  retryAt: number;
  bytes: number;
  used: number;
  /** Images on the table drawn from it: never evicted while there are any. */
  holds: number;
  readonly waiters: Set<() => void>;
}

/** One print on its way: what was asked for, and the hold on a pack picture's URL while it is read. */
interface Task {
  readonly slot: string;
  readonly print: Print;
  readonly job: MatPrint;
  readonly lease: PackUrlLease | null;
  timeout?: ReturnType<typeof setTimeout>;
}

const printers = new Map<Phaser.Game, MatPrinter>();
/** Across printers: a retired one's held textures must not share a name with a new one's. */
let textureNumber = 0;

/** The table no longer uses these mats: textures, timers and the worker go (textures on screen go when their image does). */
export function freeMats(): void {
  for (const printer of printers.values()) printer.retire();
  printers.clear();
}

class MatPrinter {
  readonly #prints = new Map<string, Print>();
  /** The inks each look came out in, for its bare ground while another size prints. */
  readonly colours = new Map<string, MatColours>();
  /** The most lately wanted print of each slot that has landed. */
  readonly last = new Map<string, Print>();
  readonly #timers = new Map<string, { readonly key: string; readonly timer: ReturnType<typeof setTimeout> }>();
  readonly #budget = (onIos() || onWebKit() ? 12 : 24) * 1024 * 1024;
  #worker: Worker | null | undefined;
  /** How many answers the worker has sent: one still answering is slow, not stuck. */
  #answers = 0;
  readonly #asked = new Map<number, Task>();
  #next = 1;
  #tick = 0;
  #retired = false;

  constructor(private readonly game: Phaser.Game) {}

  /** The print of `key`, asked for if this is the first anyone wants it, or if it failed a while ago. */
  want(slot: string, key: string, look: string, job: MatPrint, pack?: string): Print {
    // A size waiting to settle that is no longer the wanted one is never printed.
    const waiting = this.#timers.get(slot);
    if (waiting && waiting.key !== key) {
      clearTimeout(waiting.timer);
      this.#timers.delete(slot);
      this.#prints.delete(waiting.key);
    }
    let print = this.#prints.get(key);
    if (!print) {
      print = {
        key,
        look,
        texture: `table-mat:${++textureNumber}`,
        state: "waiting",
        failures: 0,
        retryAt: 0,
        bytes: 0,
        used: 0,
        holds: 0,
        waiters: new Set(),
      };
      this.#prints.set(key, print);
      const made = print;
      if (this.last.get(slot)?.look !== look) this.#send(slot, made, job, pack);
      else {
        const timer = setTimeout(() => {
          this.#timers.delete(slot);
          this.#send(slot, made, job, pack);
        }, SETTLE_MS);
        this.#timers.set(slot, { key, timer });
      }
    } else if (print.state === "failed" && Date.now() >= print.retryAt) {
      print.state = "waiting";
      this.#send(slot, print, job, pack);
    }
    print.used = ++this.#tick;
    if (print.state === "ready") this.last.set(slot, print);
    return print;
  }

  /** Lets go of `print` for one image that drew it. */
  release(print: Print): void {
    print.holds--;
    if (this.#retired && print.holds <= 0) this.#drop(print);
  }

  retire(): void {
    this.#retired = true;
    for (const { timer } of this.#timers.values()) clearTimeout(timer);
    this.#timers.clear();
    for (const task of this.#asked.values()) {
      clearTimeout(task.timeout);
      task.lease?.release();
    }
    this.#asked.clear();
    this.#worker?.terminate();
    this.#worker = null;
    for (const print of [...this.#prints.values()]) {
      print.waiters.clear();
      if (print.holds <= 0) this.#drop(print);
    }
    this.last.clear();
  }

  #drop(print: Print): void {
    this.#prints.delete(print.key);
    // Null once the game itself has been destroyed.
    const textures = this.game.textures;
    if (print.state !== "ready" || !textures?.exists(print.texture)) return;
    const source = textures.get(print.texture).getSourceImage() as HTMLCanvasElement;
    textures.remove(print.texture);
    // Frees the canvas's backing store now rather than whenever it is collected.
    source.width = 0;
    source.height = 0;
  }

  #bakeWorker(): Worker | null {
    if (this.#worker !== undefined) return this.#worker;
    this.#worker = null;
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return null;
    try {
      const worker = new Worker(new URL("./mat.worker.ts", import.meta.url), { type: "module", name: "mc-mats" });
      worker.onmessage = ({ data }: MessageEvent<MatReply>) => {
        this.#answers++;
        const task = this.#asked.get(data.id);
        this.#asked.delete(data.id);
        // Answered after it timed out, or after the mats were freed: nobody is waiting for it.
        if (!task) return data.bitmap?.close();
        clearTimeout(task.timeout);
        if (data.bitmap === null) void this.#printHere(task);
        // A plain 2D canvas, which uploads again after a lost context and always has a context to give.
        else this.#accept(task, reusableCanvasOf(data.bitmap), data.colours);
      };
      worker.onerror = () => this.#retireWorker();
      this.#worker = worker;
    } catch {
      this.#worker = null;
    }
    return this.#worker;
  }

  /** The worker failed to start or stopped answering: what it was asked for, and every later print, is made here. */
  #retireWorker(): void {
    this.#worker?.terminate();
    this.#worker = null;
    const orphans = [...this.#asked.values()];
    this.#asked.clear();
    for (const task of orphans) {
      clearTimeout(task.timeout);
      void this.#printHere(task);
    }
  }

  #send(slot: string, print: Print, job: MatPrint, pack: string | undefined): void {
    let lease: PackUrlLease | null = null;
    if (pack && job.picture) {
      // The URL may have been revoked since the table was described: ask again, and hold it while it is read.
      const live = currentPackArt({ key: pack, url: job.picture.url });
      lease = live && leasePackUrl(pack, { decode: true });
      if (!lease) {
        // Being read from the store: the art change announced then redraws the table, which asks again.
        this.#prints.delete(print.key);
        return;
      }
      job = { ...job, picture: { ...job.picture, url: lease.url } };
    }
    const task: Task = { slot, print, job, lease };
    const worker = this.#bakeWorker();
    if (!worker) {
      void this.#printHere(task);
      return;
    }
    const id = this.#next++;
    this.#asked.set(id, task);
    let heard = this.#answers;
    const expire = (): void => {
      if (this.#worker === worker && this.#answers !== heard) {
        heard = this.#answers;
        task.timeout = setTimeout(expire, BAKE_WORKER_TIMEOUT_MS);
      } else this.#retireWorker();
    };
    task.timeout = setTimeout(expire, BAKE_WORKER_TIMEOUT_MS);
    worker.postMessage({ id, print: job } satisfies MatRequest);
  }

  async #printHere(task: Task): Promise<void> {
    const { job } = task;
    const make: MakeCanvas = (width, height) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("no 2D canvas context");
      return { canvas, context };
    };
    try {
      const image = job.picture ? await loadImage(job.picture.url) : null;
      if (this.#retired) return task.lease?.release();
      if (job.picture && !image) return this.#fail(task);
      const plate = image && job.picture ? makePlate(image, job.picture, make) : null;
      const target = make(Math.round(job.width * job.scale), Math.round(job.height * job.scale));
      const colours = printMat(job, plate, target, make);
      this.#accept(task, target.canvas as HTMLCanvasElement, colours);
    } catch {
      this.#fail(task);
    }
  }

  /** Nothing is cached as printed: a redraw after the next delay tries again. */
  #fail({ print, lease }: Task): void {
    lease?.release();
    print.state = "failed";
    print.retryAt = Date.now() + RETRY_MS[Math.min(print.failures++, RETRY_MS.length - 1)]!;
    // Told, so the images waiting on it can take the bare ground instead.
    const waiters = [...print.waiters];
    print.waiters.clear();
    for (const then of waiters) then();
  }

  #accept({ slot, print, lease }: Task, canvas: HTMLCanvasElement, colours: MatColours): void {
    lease?.release();
    const textures = this.game.textures;
    if (this.#retired || !textures) return;
    // Not `addCanvas`, which would keep a second copy of the pixels in the page's memory to read them from.
    textures.addImage(print.texture, canvas as unknown as HTMLImageElement);
    print.state = "ready";
    print.failures = 0;
    print.bytes = canvas.width * canvas.height * 4;
    this.colours.set(print.look, colours);
    // An older size landing late does not take the place of a later one.
    const last = this.last.get(slot);
    if (!last || print.used > last.used) this.last.set(slot, print);
    for (const show of [...print.waiters]) show();
    print.waiters.clear();
    this.#evict();
  }

  #evict(): void {
    let total = 0;
    for (const print of this.#prints.values()) total += print.bytes;
    const newest = new Set(this.last.values());
    const cold = [...this.#prints.values()]
      .filter((print) => print.state === "ready" && print.holds <= 0 && !newest.has(print))
      .sort((a, b) => a.used - b.used);
    for (const print of cold) {
      if (total <= this.#budget) break;
      total -= print.bytes;
      this.#drop(print);
    }
  }
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

/** Holds `print`'s texture while `image` lives, and draws the part of it that covers `rect` and lies in `shown`. */
function show(printer: MatPrinter, image: Phaser.GameObjects.Image, print: Print, rect: Rect, shown: Rect): void {
  image.setTexture(print.texture).setOrigin(0, 0);
  const { width, height } = image.frame;
  // Covers the mat without stretching; only a print of an older size is cut by it, evenly on both sides.
  const scale = Math.max(rect.width / width, rect.height / height);
  const cutX = (width - rect.width / scale) / 2;
  const cutY = (height - rect.height / scale) / 2;
  image
    .setScale(scale)
    .setPosition(rect.x - cutX * scale, rect.y - cutY * scale)
    .setCrop(
      cutX + (shown.x - rect.x) / scale,
      cutY + (shown.y - rect.y) / scale,
      shown.width / scale,
      shown.height / scale,
    )
    .setVisible(true);
  print.holds++;
  image.once("destroy", () => printer.release(print));
}

/**
 * One mat on `rect`, clipped to `area`: a table that scrolls redraws the bands over what scrolled under them. `slot`
 * names which mat of the table it is. `still` drops the fade a late print comes in with (reduced motion).
 */
export function drawMat(
  scene: Phaser.Scene,
  rect: Rect,
  area: Rect,
  slot: "hero" | "villain",
  mat: MatDescription,
  still: boolean,
): void {
  const top = Math.max(rect.y, area.y);
  const bottom = Math.min(rect.y + rect.height, area.y + area.height);
  if (bottom <= top || rect.width < 8 || rect.height < 8) return;
  const shown: Rect = { x: rect.x, y: top, width: rect.width, height: bottom - top };
  let printer = printers.get(scene.game);
  if (!printer) printers.set(scene.game, (printer = new MatPrinter(scene.game)));

  const width = Math.round(rect.width);
  const height = Math.round(rect.height);
  const scale = Math.min(MAX_SCALE, currentRenderScale(), MAX_SIDE / Math.max(width, height));
  const strength = Math.min(1, Math.max(0, mat.strength));
  const picture = mat.picture ? { ...mat.picture, url: fromSiteRoot(mat.picture.url, document.baseURI) } : null;
  const look = `${mat.id}|${strength}`;
  const job: MatPrint = {
    width,
    height,
    scale,
    picture,
    colours: mat.colours,
    mood: mat.mood,
    motif: mat.motif,
    strength,
    seed: mat.id,
  };
  const print = printer.want(slot, `${look}|${width}x${height}@${scale}`, look, job, mat.pack);

  // A round corner only where the mat really ends, not where a band cuts it.
  const upper = top === rect.y ? CORNER : 0;
  const lower = bottom === rect.y + rect.height ? CORNER : 0;
  const radii = { tl: upper, tr: upper, bl: lower, br: lower };
  const under = scene.add.graphics();
  // Clipped like the mat: the bands of a scrolling table are drawn over the cards, which a spill would darken.
  for (let spread = 1; spread <= 5; spread++) {
    const grown = spread * 3;
    const left = Math.max(area.x, rect.x - grown);
    const right = Math.min(area.x + area.width, rect.x + rect.width + grown);
    const high = rect.y - grown + 8;
    const low = rect.y + rect.height + grown + 2;
    const from = Math.max(area.y, high);
    const to = Math.min(area.y + area.height, low);
    if (right <= left || to <= from) continue;
    const radius = Math.min(CORNER + grown, (right - left) / 2, (to - from) / 2);
    const head = from === high ? radius : 0;
    const foot = to === low ? radius : 0;
    under
      .fillStyle(0x000000, 0.11)
      .fillRoundedRect(left, from, right - left, to - from, { tl: head, tr: head, bl: foot, br: foot });
  }

  if (print.state === "ready") {
    show(printer, scene.add.image(0, 0, print.texture), print, rect, shown);
    return;
  }
  const stale = printer.last.get(slot);
  if (stale?.look === look) show(printer, scene.add.image(0, 0, stale.texture), stale, rect, shown);
  else {
    under
      .fillStyle(printer.colours.get(look)?.ground ?? mat.colours?.ground ?? BLANK, 1)
      .fillRoundedRect(shown.x, shown.y, shown.width, shown.height, radii);
    if (upper && lower)
      under
        .lineStyle(1, 0xffffff, 0.3)
        .strokeRoundedRect(shown.x + 6, top + 6, shown.width - 12, shown.height - 12, 12);
  }
  const late = scene.add.image(0, 0, "__DEFAULT").setVisible(false);
  const arrive = (arrived: Print): void => {
    show(printer, late, arrived, rect, shown);
    if (!still) {
      late.setAlpha(0);
      scene.tweens.add({ targets: late, alpha: 1, duration: FADE_MS });
    }
  };
  const waitFor = (wanted: Print, then: () => void): void => {
    wanted.waiters.add(then);
    late.once("destroy", () => wanted.waiters.delete(then));
  };
  // A picture that would not print leaves the ground and its dots: a print of its own, so the picture is not final.
  const bare = (): void => {
    const plain: MatPrint = { ...job, picture: null, colours: mat.colours ?? printer.colours.get(look) ?? null };
    const under = printer.want(`${slot}:bare`, `${look}|bare|${width}x${height}@${scale}`, `${look}|bare`, plain);
    if (under.state === "ready") show(printer, late, under, rect, shown);
    else if (under.state === "waiting") waitFor(under, () => print.state !== "ready" && arrive(under));
  };
  if (print.failures > 0 && stale?.look !== look) bare();
  if (print.state === "waiting") waitFor(print, () => (print.state === "failed" ? bare() : arrive(print)));
}
