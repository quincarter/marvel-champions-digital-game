/**
 * Node-only: finds and loads the packs a pack lists in `requires.packs`, for `mc-pack validate|test|build` (issue
 * #1222). The game loads them from the player's installed packs (`packages/client/src/packs/active-packs.ts`); the CLI
 * finds each one among the packs given with `--with <dir|zip|tgz>`, or else in a sibling folder `../<id>/` next to the
 * pack that requires it, which is how the mods registry lays packs out (`packs/<id>/`).
 *
 * A required pack is loaded as given, not validated: validate it on its own. Its own `requires.packs` are found the
 * same way (siblings of its folder), so a game has every pack it needs; validation, like the game's loader, sees only
 * the packs the pack itself lists.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { unzipSync } from "fflate";
import { isPackId, isSafePackPath, type PackManifest } from "@mc/content";
import { assemblePack, loadPackSource, readJsonFiles, type ModuleImporter } from "./build.js";
import type { PackOwnedIds } from "./required-packs.js";
import { readPackInput, type PackInput } from "./validate.js";

/** A required pack that cannot be found or loaded; the message names the pack and where it was looked for. */
export class RequiredPackError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RequiredPackError";
  }
}

export interface RequiredPackOptions {
  /** Packs to use before looking in sibling folders: pack source folders, built pack folders, `.zip` or `.tgz` files. */
  readonly with?: readonly string[];
  /** How to import a source pack's `abilities/index.ts` (the CLI passes jiti's, `packModuleImporter`). */
  readonly importModule?: ModuleImporter;
}

export interface ResolvedRequiredPacks {
  /** The packs the pack's own `requires.packs` lists, in that order: what `validatePack` checks it against. */
  readonly direct: readonly PackInput[];
  /** Those and every pack they require in turn, each after the packs it needs: what a game installs. */
  readonly all: readonly PackInput[];
  /** `--with` paths no pack needed. */
  readonly unused: readonly string[];
}

const isArchive = (path: string): "zip" | "tgz" | undefined =>
  /\.zip$/i.test(path) ? "zip" : /\.(tgz|tar\.gz)$/i.test(path) ? "tgz" : undefined;

/** A built pack folder (what `mc-pack build --out` writes) has the build's `files` list in its `pack.json`. */
function isBuiltManifest(manifest: unknown): manifest is PackManifest {
  const m = manifest as { files?: unknown; contents?: unknown } | null;
  return typeof m === "object" && m !== null && Array.isArray(m.files) && typeof m.contents === "object";
}

function readBuiltFolder(dir: string, manifest: PackManifest): PackInput {
  const files = new Map<string, Uint8Array>();
  for (const entry of manifest.files) {
    if (!isSafePackPath(entry.path)) throw new Error(`pack.json lists an unsafe path "${entry.path}"`);
    const full = join(dir, ...entry.path.split("/"));
    if (!existsSync(full)) throw new Error(`${entry.path}: missing from the built pack`);
    files.set(entry.path, new Uint8Array(readFileSync(full)));
  }
  return readPackInput(manifest, files);
}

function readZip(bytes: Uint8Array): PackInput {
  // Unzipped whole in memory: a pack zip is bounded by the store's size limits (docs/custom-content-packs.md), and a
  // required pack is one the creator chose to build against, not an upload from a stranger.
  const entries = unzipSync(bytes);
  const manifestBytes = entries["pack.json"];
  if (!manifestBytes) throw new Error("no pack.json in the zip");
  const manifest = JSON.parse(new TextDecoder().decode(manifestBytes)) as PackManifest;
  const files = new Map<string, Uint8Array>();
  for (const [path, data] of Object.entries(entries))
    if (path !== "pack.json" && !path.endsWith("/")) files.set(path, data);
  return readPackInput(manifest, files);
}

const tarText = (block: Uint8Array, from: number, length: number): string => {
  const slice = block.subarray(from, from + length);
  const end = slice.indexOf(0);
  return new TextDecoder().decode(end < 0 ? slice : slice.subarray(0, end));
};

/**
 * The regular files of a tar archive by path (ustar, with GNU long names and pax `path` records). Links, devices and
 * folders are skipped, so nothing extracted can point outside the folder it is written to. Throws "truncated archive"
 * for an entry that runs past the end or a size field that is not octal.
 */
export function untar(bytes: Uint8Array): Map<string, Uint8Array> {
  const files = new Map<string, Uint8Array>();
  let longName: string | undefined;
  for (let at = 0; at + 512 <= bytes.length;) {
    const header = bytes.subarray(at, at + 512);
    if (header.every((b) => b === 0)) break;
    const sizeField = tarText(header, 124, 12).trim() || "0";
    if (!/^[0-7]+$/.test(sizeField)) throw new Error("truncated archive: an entry's size is not octal");
    const size = parseInt(sizeField, 8);
    if (at + 512 + size > bytes.length) throw new Error("truncated archive: an entry runs past the end");
    const type = String.fromCharCode(header[156] ?? 0);
    const body = bytes.subarray(at + 512, at + 512 + size);
    at += 512 + Math.ceil(size / 512) * 512;
    if (type === "L") {
      longName = new TextDecoder().decode(body).replace(/\0+$/, "");
      continue;
    }
    if (type === "x") {
      const path = /(?:^|\n)\d+ path=([^\n]*)\n/.exec(new TextDecoder().decode(body));
      if (path) longName = path[1];
      continue;
    }
    const prefix = tarText(header, 345, 155);
    const name = longName ?? (prefix ? `${prefix}/${tarText(header, 0, 100)}` : tarText(header, 0, 100));
    longName = undefined;
    if (type === "0" || type === "\0") files.set(name.replace(/^\.\//, ""), body);
  }
  return files;
}

/** Writes a `.tgz`'s files into a new temp folder and returns the folder holding its `pack.json`. */
function extractTgz(bytes: Uint8Array, into: string): string {
  const files = untar(gunzipSync(bytes));
  for (const [path, data] of files) {
    if (!isSafePackPath(path)) throw new Error(`the archive holds an unsafe path "${path}"`);
    const full = join(into, ...path.split("/"));
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, data);
  }
  if (existsSync(join(into, "pack.json"))) return into;
  // `npm pack` puts everything under `package/`; any one top folder is accepted.
  const tops = new Set([...files.keys()].map((path) => path.split("/")[0]!));
  const [top] = tops;
  if (tops.size === 1 && top !== undefined && existsSync(join(into, top, "pack.json"))) return join(into, top);
  throw new Error("no pack.json at the top of the archive (or in its one top folder)");
}

/**
 * Loads the pack at `path`: a pack source folder (as `mc-pack build` reads it), a built pack folder, a built pack's
 * `.zip`, or a `.tgz` of either kind of folder.
 */
export async function loadPackAt(
  path: string,
  options: Pick<RequiredPackOptions, "importModule"> = {},
): Promise<PackInput> {
  const full = resolve(path);
  if (!existsSync(full)) throw new Error(`${path}: no such file or folder`);
  if (statSync(full).isDirectory()) {
    if (!existsSync(join(full, "pack.json"))) throw new Error(`${path}: no pack.json in the folder`);
    const manifest: unknown = JSON.parse(readFileSync(join(full, "pack.json"), "utf8"));
    if (isBuiltManifest(manifest)) return readBuiltFolder(full, manifest);
    const loadOptions = options.importModule ? { importModule: options.importModule } : {};
    const pack = assemblePack(await loadPackSource(full, loadOptions));
    return readPackInput(pack.manifest, pack.files);
  }
  const kind = isArchive(full);
  if (kind === "zip") return readZip(new Uint8Array(readFileSync(full)));
  if (kind === "tgz") {
    const into = mkdtempSync(join(tmpdir(), "mc-pack-with-"));
    try {
      return await loadPackAt(extractTgz(new Uint8Array(readFileSync(full)), into), options);
    } finally {
      try {
        rmSync(into, { recursive: true, force: true });
      } catch {
        // Windows may still hold a file open (EBUSY); a temp folder left behind is not worth failing the run.
      }
    }
  }
  throw new Error(`${path}: not a pack folder, .zip or .tgz`);
}

/**
 * The entries of a `requires.packs` value that name another pack: strings that are pack ids, not `self`. Anything
 * else (not a list, a number, `"../x"`, the pack itself) is never turned into a path; `validatePack` reports it.
 */
export function requiredPackIds(requires: unknown, self: string): readonly string[] {
  if (!Array.isArray(requires)) return [];
  return [...new Set(requires.filter((id): id is string => typeof id === "string" && isPackId(id) && id !== self))];
}

/**
 * Finds and loads the packs `requires` names for the pack `packId` in `packDir`: each from `options.with` (matched by
 * the id in its `pack.json`), or else from `../<id>/` beside the pack that requires it. Throws `RequiredPackError` for
 * a pack that is not found, cannot be loaded, is a different pack than its folder says, or requires itself in a loop.
 * Only the entries `requiredPackIds` keeps are looked for.
 */
export async function resolveRequiredPacks(
  packId: string,
  requires: unknown,
  packDir: string,
  options: RequiredPackOptions = {},
): Promise<ResolvedRequiredPacks> {
  const ids = requiredPackIds(requires, packId);
  const loadOptions = options.importModule ? { importModule: options.importModule } : {};
  const given = new Map<string, { readonly pack: PackInput; readonly path: string }>();
  for (const path of options.with ?? []) {
    let pack: PackInput;
    try {
      pack = await loadPackAt(path, loadOptions);
    } catch (error) {
      throw new RequiredPackError(`--with ${path}: ${error instanceof Error ? error.message : String(error)}`);
    }
    const id = pack.manifest.id;
    const twice = given.get(id);
    if (twice) throw new RequiredPackError(`--with ${path} and --with ${twice.path} are both pack "${id}"`);
    given.set(id, { pack, path: resolve(path) });
  }

  const loaded = new Map<string, PackInput>();
  const used = new Set<string>();
  const need = async (id: string, by: string, byPath: string, chain: readonly string[]): Promise<void> => {
    if (chain.includes(id))
      throw new RequiredPackError(`packs require each other in a loop: ${[...chain, id].join(" -> ")}`);
    if (loaded.has(id)) return;
    const sibling = join(dirname(resolve(byPath)), id);
    let found = given.get(id);
    if (found) used.add(found.path);
    else if (existsSync(sibling)) {
      try {
        found = { pack: await loadPackAt(sibling, loadOptions), path: sibling };
      } catch (error) {
        throw new RequiredPackError(
          `${by} requires pack "${id}"; ${sibling} could not be loaded: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
      if (found.pack.manifest.id !== id)
        throw new RequiredPackError(`${by} requires pack "${id}", but ${sibling} is pack "${found.pack.manifest.id}"`);
    } else {
      const withIds = [...given.keys()];
      throw new RequiredPackError(
        `${by} requires pack "${id}", which was not found. Looked in: ` +
          `${withIds.length > 0 ? `the --with packs (${withIds.join(", ")})` : "no --with packs given"}; ${sibling}. ` +
          `Pass it with --with <dir|zip|tgz>.`,
      );
    }
    // Its own id is let through (no `self`), so a pack that requires itself reaches the loop check: the game's loader
    // could never load it.
    for (const next of requiredPackIds(found.pack.manifest.requires?.packs, ""))
      await need(next, id, found.path, [...chain, id]);
    loaded.set(id, found.pack);
  };
  for (const id of ids) await need(id, packId, packDir, [packId]);
  return {
    direct: ids.map((id) => loaded.get(id)!),
    all: [...loaded.values()],
    unused: [...given.values()].map((entry) => entry.path).filter((path) => !used.has(path)),
  };
}

/**
 * The deck, scenario and encounter set records of the pack source in `dir`, for `requiredPackConflicts` before a build,
 * read without importing the pack's abilities.
 */
export function sourcePackOwnedIds(dir: string, packId: string): PackOwnedIds {
  return {
    manifest: { id: packId },
    decks: readJsonFiles(join(dir, "decks")),
    scenarios: readJsonFiles(join(dir, "scenarios")),
    encounterSets: readJsonFiles(join(dir, "encounter-sets")),
  };
}
