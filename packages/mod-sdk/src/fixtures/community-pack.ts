import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import type { PackManifest } from "@mc/content";
import { inject } from "vitest";
import { buildPack } from "../build.js";
import { requiredPackIds, resolveRequiredPacks, type ResolvedRequiredPacks } from "../required-load.js";
import { requiredPackContentOf, requiredPackValidateOptions } from "../required-packs.js";
import { readPackInput, type PackInput, type ValidateOptions } from "../validate.js";

/**
 * The community packs (content-packs/community, fetched by `pnpm packs:fetch`), built the way a client installs them,
 * once per test run. Building one takes a few seconds (its abilities bundled, its files hashed and zipped), and both
 * `community-packs.test.ts` and the pack's own rulings file need it, so the first file to ask builds it into the run's
 * folder (`community-pack-builds.setup.ts`) and every other file, in any worker, reads that build back.
 *
 * The art is not in git (.gitignore: the pack folders' cards/<lang>/, alt-art/ and the store cover). A checkout without
 * the images builds the pack without its alternate-art list and its cover; one with them builds the pack as it ships.
 *
 * A pack that lists other packs in `requires.packs` (issue #1222) is built against them as `mc-pack build` builds it
 * against sibling folders: each required pack is built first (here, once for the run like any other), then handed to
 * `resolveRequiredPacks` by its built folder.
 */
export const COMMUNITY_DIR = fileURLToPath(new URL("../../../../content-packs/community", import.meta.url));

declare module "vitest" {
  interface ProvidedContext {
    /** The folder this run's community pack builds go in (community-pack-builds.setup.ts). */
    communityPackBuilds: string;
  }
}

/** The pack folders to test: every folder in content-packs/community without a DRAFT file (a pack still scripted). */
export const communityPackNames = (): readonly string[] =>
  existsSync(COMMUNITY_DIR)
    ? readdirSync(COMMUNITY_DIR).filter(
        (name) => statSync(join(COMMUNITY_DIR, name)).isDirectory() && !existsSync(join(COMMUNITY_DIR, name, "DRAFT")),
      )
    : [];

export interface BuiltCommunityPack {
  readonly pack: PackInput;
  /** Whether the checkout has the pack's pictures, so the build carries them. */
  readonly hasArt: boolean;
  /** The built output folder (a built pack folder, as `mc-pack build --out` writes it). */
  readonly outDir: string;
  /**
   * The packs `requires.packs` lists (`direct`) and every pack a game installs beside it (`all`, each after the packs
   * it needs), as `mc-pack test` finds them.
   */
  readonly required: ResolvedRequiredPacks;
  /** The `validatePack` options those required packs give, as `mc-pack validate` and `build` pass them. */
  readonly validateOptions: ValidateOptions;
}

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });

/** The run's build folder; a run without the global setup (a one-off config) gets one of its own per worker. */
let fallbackRoot: string | undefined;
function buildsRoot(): string {
  let provided: string | undefined;
  try {
    provided = inject("communityPackBuilds");
  } catch {
    provided = undefined;
  }
  return provided ?? (fallbackRoot ??= mkdtempSync(join(tmpdir(), "mc-community-builds-")));
}

/** Copies the pack to `src`, without its alternate-art list and cover when the files are not in the checkout. */
function stage(name: string, src: string): boolean {
  cpSync(join(COMMUNITY_DIR, name), src, { recursive: true });
  const hasArt = existsSync(join(src, "alt-art"));
  const file = join(src, "pack.json");
  const manifest = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>;
  const coverMissing = typeof manifest.cover === "string" && !existsSync(join(src, ...manifest.cover.split("/")));
  if (!hasArt) delete manifest.altArt;
  if (coverMissing) delete manifest.cover;
  if (!hasArt || coverMissing) writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
  return hasArt;
}

/** Reads a built pack's output folder back as a client would install it. */
function readBuilt(out: string): PackInput {
  const manifest = JSON.parse(readFileSync(join(out, "pack.json"), "utf8")) as PackManifest;
  const files = new Map<string, Uint8Array>();
  for (const full of walk(out)) {
    const path = relative(out, full).split(sep).join("/");
    if (!["pack.json", "preview.json", "thumb.webp"].includes(path) && !path.endsWith(".zip"))
      files.set(path, new Uint8Array(readFileSync(full)));
  }
  return readPackInput(manifest, files);
}

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));
const inWorker = new Map<string, Promise<BuiltCommunityPack>>();

/**
 * The community pack `name`, built once for the run. The first caller takes the pack's lock (an atomic `mkdir`) and
 * builds it; a caller in another worker waits for the build's `done.json` (or `failed.json`, and then throws the same
 * error). Both markers are written to a temporary name and renamed, so a waiter never reads half a file. If neither
 * comes (the builder crashed), the waiter builds the pack itself rather than hang.
 */
export function builtCommunityPack(name: string): Promise<BuiltCommunityPack> {
  // Checked on the manifests before any build starts: the builds run side by side, so a loop found while building
  // would leave two packs each waiting on the other's pending build.
  let loop: readonly string[] | null;
  try {
    loop = requireLoop(name, []);
  } catch (error) {
    // A pack.json that does not parse fails that pack's own "builds" test, not the whole file.
    return Promise.reject(error);
  }
  if (loop) return Promise.reject(new Error(`packs require each other in a loop: ${loop.join(" -> ")}`));
  return builtWithin(name, []);
}

/** The chain of `requires.packs` from `name` back to a pack already on it, read from the pack folders; null if none. */
function requireLoop(name: string, chain: readonly string[]): readonly string[] | null {
  if (chain.includes(name)) return [...chain, name];
  const file = join(COMMUNITY_DIR, name, "pack.json");
  if (!existsSync(file)) return null;
  const manifest = JSON.parse(readFileSync(file, "utf8")) as { id: string; requires?: { packs?: unknown } };
  for (const id of requiredPackIds(manifest.requires?.packs, manifest.id)) {
    const loop = requireLoop(id, [...chain, name]);
    if (loop) return loop;
  }
  return null;
}

function builtWithin(name: string, chain: readonly string[]): Promise<BuiltCommunityPack> {
  // A loop would wait on its own build forever; resolveRequiredPacks names it the same way the CLI does.
  if (chain.includes(name))
    return Promise.reject(new Error(`packs require each other in a loop: ${[...chain, name].join(" -> ")}`));
  let pending = inWorker.get(name);
  if (!pending) {
    pending = load(name, chain);
    inWorker.set(name, pending);
  }
  return pending;
}

const writeMarker = (file: string, value: unknown): void => {
  writeFileSync(`${file}.tmp`, JSON.stringify(value));
  renameSync(`${file}.tmp`, file);
};

/**
 * The packs the community pack `name` requires, each built for the run first (and theirs in turn), then resolved from
 * those built folders by the SDK's own `resolveRequiredPacks`, as `mc-pack` resolves `--with` packs.
 */
async function requiredOf(
  name: string,
  chain: readonly string[],
): Promise<Pick<BuiltCommunityPack, "required" | "validateOptions">> {
  const source = join(COMMUNITY_DIR, name);
  const manifest = JSON.parse(readFileSync(join(source, "pack.json"), "utf8")) as {
    id: string;
    requires?: { packs?: unknown };
  };
  const requires = manifest.requires?.packs;
  const outDirs = new Set<string>();
  const gather = async (ids: readonly string[]): Promise<void> => {
    for (const id of ids) {
      const built = await builtWithin(id, [...chain, name]);
      if (outDirs.has(built.outDir)) continue;
      outDirs.add(built.outDir);
      await gather(built.required.all.map((pack) => pack.manifest.id));
    }
  };
  try {
    await gather(requiredPackIds(requires, manifest.id));
  } catch (error) {
    throw new Error(
      `${name} requires packs that failed to build: ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
  const required = await resolveRequiredPacks(manifest.id, requires, source, { with: [...outDirs] });
  return { required, validateOptions: requiredPackValidateOptions(requiredPackContentOf(required.direct)) };
}

async function load(name: string, chain: readonly string[]): Promise<BuiltCommunityPack> {
  const { required, validateOptions } = await requiredOf(name, chain);
  const root = buildsRoot();
  const dir = join(root, name);
  const done = join(dir, "done.json");
  const failed = join(dir, "failed.json");
  const read = (): BuiltCommunityPack => ({
    pack: readBuilt(join(dir, "out")),
    hasArt: (JSON.parse(readFileSync(done, "utf8")) as { hasArt: boolean }).hasArt,
    outDir: join(dir, "out"),
    required,
    validateOptions,
  });
  let owner = true;
  try {
    mkdirSync(dir, { recursive: false });
  } catch {
    owner = false;
  }
  if (!owner) {
    for (let waited = 0; waited < 180_000; waited += 100) {
      if (existsSync(done)) return read();
      if (existsSync(failed))
        throw new Error((JSON.parse(readFileSync(failed, "utf8")) as { message: string }).message);
      await sleep(100);
    }
    // The other worker never finished: build a copy of our own, in the run's folder so the teardown removes it.
    const own = mkdtempSync(join(root, `${name}-own-`));
    const hasArt = stage(name, join(own, "src"));
    await buildPack(join(own, "src"), join(own, "out"), validateOptions);
    return { pack: readBuilt(join(own, "out")), hasArt, outDir: join(own, "out"), required, validateOptions };
  }
  try {
    const hasArt = stage(name, join(dir, "src"));
    await buildPack(join(dir, "src"), join(dir, "out"), validateOptions);
    writeMarker(done, { hasArt });
  } catch (error) {
    writeMarker(failed, {
      message: `${name} failed to build: ${error instanceof Error ? error.message : String(error)}`,
    });
    throw error;
  }
  return read();
}
