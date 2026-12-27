/**
 * The player's own picture for their mat, kept on this device only: a database of its own that is no part of the
 * settings, sync, the save file, a room or a replay. Where the database cannot be used (private browsing), there is no
 * picture and the mat matches the hero.
 */

import { announceArtChange } from "../../language-change.js";
import { shrinkPicture, type ShrinkResult, type ShrunkPicture } from "./own-picture-shrink.js";
import type { ShrinkReply } from "./own-picture.worker.js";

export type OwnPictureError = "not-a-picture" | "too-large" | "storage-full" | "unavailable";

export class OwnPictureFailure extends Error {
  constructor(
    readonly reason: OwnPictureError,
    cause?: unknown,
  ) {
    super(`own picture: ${reason}`, { cause });
    this.name = "OwnPictureFailure";
  }
}

/** How the picture sits on the mat: kept with it, so it stays on the device as the picture does. */
export interface OwnPictureFit {
  /** The part of the picture to keep in view, 0..1 each way. */
  readonly focus: { readonly x: number; readonly y: number };
  /** 1 (the whole picture) to `MAX_ZOOM`. */
  readonly zoom: number;
  /** A shade over it, 0..1. */
  readonly darken: number;
}

export const MAX_ZOOM = 4;
export const DEFAULT_FIT: OwnPictureFit = { focus: { x: 0.5, y: 0.35 }, zoom: 1, darken: 0 };

export interface StoredOwnPicture extends ShrunkPicture {
  /** When it was chosen: a new picture is a new print. */
  readonly version: number;
  readonly fit: OwnPictureFit;
}

/** The picture as the table draws it. */
export interface OwnPicture {
  readonly url: string;
  readonly version: number;
  readonly width: number;
  readonly height: number;
  readonly fit: OwnPictureFit;
}

const DB_NAME = "mc-own-picture";
const STORE = "picture";
const KEY = "mat";

const within = (value: unknown, low: number, high: number, otherwise: number): number =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : otherwise;

const record = (value: unknown): Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};

function fitOf(value: unknown): OwnPictureFit {
  const fit = record(value);
  const focus = record(fit["focus"]);
  return {
    focus: {
      x: within(focus["x"], 0, 1, DEFAULT_FIT.focus.x),
      y: within(focus["y"], 0, 1, DEFAULT_FIT.focus.y),
    },
    zoom: within(fit["zoom"], 1, MAX_ZOOM, DEFAULT_FIT.zoom),
    darken: within(fit["darken"], 0, 1, DEFAULT_FIT.darken),
  };
}

/** A record read back, or null for one that is damaged. */
function storedOf(value: unknown): StoredOwnPicture | null {
  const { blob, width, height, version, fit } = record(value);
  const sizes = [width, height, version].every((n) => typeof n === "number" && Number.isFinite(n) && n > 0);
  if (!(blob instanceof Blob) || !sizes) return null;
  return { blob, width: width as number, height: height as number, version: version as number, fit: fitOf(fit) };
}

/** A decode that fails on this many pixels failed for their number, not for what the file is. */
const TOO_MANY_PIXELS = 40_000_000;

/** A PNG's or a JPEG's size as its header says it, without decoding; null for anything else. */
export async function headerPixels(file: Blob): Promise<number | null> {
  const bytes = new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer());
  const view = new DataView(bytes.buffer);
  if (bytes.length >= 24 && view.getUint32(0) === 0x89504e47) return view.getUint32(16) * view.getUint32(20);
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  // Segment by segment to the frame header (SOF), which gives height then width.
  for (let at = 2; at + 9 <= bytes.length && bytes[at] === 0xff; at += 2 + view.getUint16(at + 2)) {
    const marker = bytes[at + 1]!;
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return view.getUint16(at + 5) * view.getUint16(at + 7);
    }
  }
  return null;
}

const domainErrorOf = (error: unknown): OwnPictureFailure =>
  new OwnPictureFailure(
    (error as { name?: string } | null)?.name === "QuotaExceededError" ? "storage-full" : "unavailable",
    error,
  );

/** One answer to wait for, unlike a queue of prints: a large photo on a slow tablet takes a while. */
const SHRINK_TIMEOUT_MS = 20_000;

async function shrinkOffMain(file: Blob): Promise<ShrinkResult> {
  const reply = await new Promise<ShrinkReply>((resolve) => {
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return resolve(null);
    try {
      const worker = new Worker(new URL("./own-picture.worker.ts", import.meta.url), { type: "module" });
      // A worker that never answers: the page tries, as when it fails to start.
      const timeout = setTimeout(() => done(null), SHRINK_TIMEOUT_MS);
      const done = (result: ShrinkReply): void => {
        clearTimeout(timeout);
        worker.terminate();
        resolve(result);
      };
      worker.onmessage = ({ data }: MessageEvent<ShrinkReply>) => done(data);
      worker.onerror = () => done(null);
      worker.postMessage(file);
    } catch {
      resolve(null);
    }
  });
  return (
    reply ?? shrinkPicture(file, (width, height) => Object.assign(document.createElement("canvas"), { width, height }))
  );
}

export class OwnPictureStore {
  constructor(
    /** Injectable for tests; null where there is no IndexedDB. */
    private readonly factory: IDBFactory | null = globalThis.indexedDB ?? null,
    private readonly shrink: (file: Blob) => Promise<ShrinkResult> = shrinkOffMain,
  ) {}

  async #run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest): Promise<T> {
    const factory = this.factory;
    if (!factory) throw new OwnPictureFailure("unavailable");
    let db: IDBDatabase | null = null;
    try {
      db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = factory.open(DB_NAME, 1);
        request.onupgradeneeded = () => void request.result.createObjectStore(STORE);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const transaction = db.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      await new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? request.error);
        transaction.onabort = () => reject(transaction.error ?? request.error);
      });
      return request.result as T;
    } catch (error) {
      throw domainErrorOf(error);
    } finally {
      db?.close();
    }
  }

  /** Keeps `file` in place of the picture before it. Throws `OwnPictureFailure`, leaving that one as it was. */
  async save(file: Blob, now = Date.now()): Promise<StoredOwnPicture> {
    let result: ShrinkResult;
    try {
      result = await this.shrink(file);
    } catch (error) {
      throw new OwnPictureFailure("unavailable", error);
    }
    if (!result.picture) {
      const pixels = await headerPixels(file).catch(() => null);
      throw new OwnPictureFailure(pixels !== null && pixels > TOO_MANY_PIXELS ? "too-large" : "not-a-picture");
    }
    const stored: StoredOwnPicture = { ...result.picture, version: now, fit: DEFAULT_FIT };
    await this.#run("readwrite", (store) => store.put(stored, KEY));
    return stored;
  }

  /** The kept picture; null when there is none, or the database cannot be used. */
  async read(): Promise<StoredOwnPicture | null> {
    try {
      return storedOf(await this.#run<unknown>("readonly", (store) => store.get(KEY)));
    } catch {
      return null;
    }
  }

  /** Changes how the kept picture sits; nothing where there is none. Returns what is kept now. */
  async setFit(fit: OwnPictureFit): Promise<OwnPictureFit | null> {
    const kept = fitOf(fit);
    const found = await this.#run<unknown>("readwrite", (store) => {
      const request = store.get(KEY);
      request.onsuccess = () => {
        const stored = storedOf(request.result);
        if (stored) store.put({ ...stored, fit: kept }, KEY);
      };
      return request;
    });
    return storedOf(found) ? kept : null;
  }

  async remove(): Promise<void> {
    await this.#run("readwrite", (store) => store.delete(KEY));
  }
}

const store = new OwnPictureStore();
/** Undefined until it is first asked for. */
let held: OwnPicture | null | undefined;
let loading: Promise<void> | null = null;
/** Counted by every change, so a read still on its way does not put back what was just replaced. */
let changes = 0;
const listeners = new Set<() => void>();

function hold(stored: StoredOwnPicture | null): void {
  const previous = held;
  held = stored && {
    url: URL.createObjectURL(stored.blob),
    version: stored.version,
    width: stored.width,
    height: stored.height,
    fit: stored.fit,
  };
  if (previous) URL.revokeObjectURL(previous.url);
  // Told even when there is none: a table waiting on the first read has bare ground to replace.
  announce();
}

function announce(): void {
  for (const listener of [...listeners]) listener();
  // The table draws again, as it does when any art comes in.
  announceArtChange();
}

/** The picture; "loading" while it is first read (listeners and the table hear when it is), null for none. */
export function currentOwnPicture(): OwnPicture | "loading" | null {
  if (held !== undefined) return held;
  if (!loading) {
    const before = changes;
    loading = store.read().then((stored) => {
      loading = null;
      if (changes === before) hold(stored);
    });
  }
  return "loading";
}

/** Waits for the first read. */
export async function readOwnPicture(): Promise<OwnPicture | null> {
  if (currentOwnPicture() === "loading") await loading;
  return held ?? null;
}

/** Chooses or replaces the picture. Throws `OwnPictureFailure`. */
export async function saveOwnPicture(file: Blob): Promise<void> {
  const stored = await store.save(file);
  changes++;
  wanted = null;
  hold(stored);
}

/** The fit asked for and not yet written, and the writing under way. */
let wanted: OwnPictureFit | null = null;
let writing: Promise<void> | null = null;

async function writeFits(): Promise<void> {
  await readOwnPicture();
  while (wanted) {
    const fit = wanted;
    const before = changes;
    wanted = null;
    let kept: OwnPictureFit | null;
    try {
      kept = await store.setFit(fit);
    } catch (error) {
      // A newer one is waiting: it has its own try.
      if (wanted) continue;
      throw error;
    }
    // Said only for the last one, so an older fit never shows over a newer one.
    if (wanted || changes !== before || !kept || !held) continue;
    held = { ...held, fit: kept };
    announce();
  }
}

/**
 * Moves, zooms or shades the picture (on a control's release). Of the changes that come while one is being written, only
 * the latest is written after it. Throws `OwnPictureFailure`.
 */
export function setOwnPictureFit(fit: OwnPictureFit): Promise<void> {
  wanted = fit;
  writing ??= writeFits().finally(() => (writing = null));
  return writing;
}

export async function removeOwnPicture(): Promise<void> {
  await store.remove();
  changes++;
  wanted = null;
  hold(null);
}

export function onOwnPictureChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
