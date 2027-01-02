import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CLIPS, FRAME_TIMES, SHEET, sheetsOf, type PowerClip } from "./view/power-clips.js";

/**
 * Build-time checks for the installed app's media (#1486), run from `vite.config.ts` (Node, never in the bundle).
 */

const MUSIC_FOLDERS: readonly string[] = ["title", "gameplay", "scenarios", "campaigns", "packs", "outcomes"];
const TRACK = /\.(mp3|ogg|m4a)$/i;

function hasTracks(dir: string, depth: number): boolean {
  if (!existsSync(dir)) return false;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && TRACK.test(entry.name)) return true;
    if (entry.isDirectory() && depth > 0 && hasTracks(join(dir, entry.name), depth - 1)) return true;
  }
  return false;
}

/**
 * True when the `music/` folder at `root` holds tracks the game's `import.meta.glob` (`audio/music-catalog.ts`) picks up,
 * so the build ships its music and the installed app has none to download.
 */
export function musicFolderHasTracks(root: string): boolean {
  return MUSIC_FOLDERS.some((folder) =>
    hasTracks(
      join(root, "music", folder),
      folder === "title" || folder === "gameplay" || folder === "outcomes" ? 0 : 1,
    ),
  );
}

/**
 * The groups the installed app downloads (the media download store's `PART_GROUPS`): card art by language and style, and
 * music, and the big pictures.
 */
const DOWNLOADED_GROUP = /^(card-art(-[a-z]{2})?(-v2)?|music|art)$/;
/** Of those, what comes with the app instead (`NEVER_DOWNLOADED` in `platform/native-media.ts`). */
const COMES_WITH_APP: ReadonlySet<string> = new Set(["music/soundtrack", "art/title"]);

/**
 * The names of manifest bundles the installed app would offer (card art, pictures and music, not what comes with the
 * app or any other group) that have no checksum yet.
 */
export function bundlesWithoutChecksum(
  bundles: readonly {
    readonly name: string;
    readonly dir: string;
    readonly group?: string;
    readonly sha256?: unknown;
  }[],
): string[] {
  return bundles
    .filter((b) => DOWNLOADED_GROUP.test(b.group ?? "") && !COMES_WITH_APP.has(b.dir) && typeof b.sha256 !== "string")
    .map((b) => b.name);
}

/**
 * True when this build ships as a native installer: the desktop's `tauri build` sets `TAURI_ENV_PLATFORM` for its
 * `beforeBuildCommand`, and the Android and iOS build scripts (`scripts/build-android.mjs`, `build-ios.mjs`) set
 * `MC_INSTALLER=1`. A plain `pnpm build` (the release's checks, the perf build) is not one, whatever its `MC_CARD_ART`.
 */
export function isInstallerBuild(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  return env.MC_INSTALLER === "1" || (env.TAURI_ENV_PLATFORM ?? "") !== "";
}

/**
 * Whether a bundle missing its checksum fails this build: an installer that ships without its card pictures, unless it
 * is a pull request's preview (`MC_MEDIA_PREVIEW=1`, `pr-platform-builds.yml`), which only testers get and which may run
 * ahead of an upload.
 */
export function strictMediaChecksums(
  shippedWithoutCards: boolean,
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return shippedWithoutCards && isInstallerBuild(env) && env.MC_MEDIA_PREVIEW !== "1";
}

/**
 * An unbundled installer build (the installers that download their media) must not ship while a bundle is declared but not
 * uploaded: the app would silently drop it. Throws with the names; dev and the e2e build pass `strict: false` and warn.
 */
export function checkMediaChecksums(
  bundles: Parameters<typeof bundlesWithoutChecksum>[0],
  strict: boolean,
  warn: (message: string) => void = console.warn,
): void {
  const missing = bundlesWithoutChecksum(bundles);
  if (missing.length === 0) return;
  const message = `assets/manifest.json: ${missing.join(", ")} ha${missing.length === 1 ? "s" : "ve"} no sha256 yet (not uploaded). An installer that downloads its media would drop ${missing.length === 1 ? "it" : "them"} silently: run \`pnpm assets:pack <bundle>\` first.`;
  if (strict) throw new Error(message);
  warn(message);
}

/**
 * What is wrong with the powers' sheets in `art/powers/` at `root`: one missing, or one not cut up the way the code reads
 * it. Nothing where the art has not been fetched.
 */
export function powerSheetProblems(root: string): string[] {
  const folder = join(root, "art", "powers");
  if (!existsSync(folder)) return [];
  const files = new Set(readdirSync(folder).filter((name) => name.endsWith(".webp")));
  // Its notes are in the repo, its sheets are not.
  if (files.size === 0) return [];
  const sheets = Object.keys(CLIPS).flatMap((clip) => sheetsOf(clip as PowerClip));
  const rows = Math.ceil(FRAME_TIMES.length / SHEET.columns);
  return sheets.flatMap(({ name, share }) => {
    if (!files.has(`${name}.webp`)) return [`${name}.webp is missing`];
    const file = readFileSync(join(folder, `${name}.webp`));
    // A WebP with transparency keeps its size less one, in three bytes each, in its first chunk.
    if (file.length < 30) return [`${name}.webp is cut short`];
    const size = `${file.readUIntLE(24, 3) + 1}x${file.readUIntLE(27, 3) + 1}`;
    const wanted = `${SHEET.columns * SHEET.frameWidth * share}x${rows * SHEET.frameHeight * share}`;
    return size === wanted ? [] : [`${name}.webp is ${size}, not ${wanted}`];
  });
}

/** Fails a build whose powers would show the wrong part of a sheet, or nothing. */
export function checkPowerSheets(root: string): void {
  const problems = powerSheetProblems(root);
  if (problems.length > 0)
    throw new Error(`art/powers: ${problems.join("; ")}. Run \`pnpm assets:fetch\`, or see art/powers/SOURCE.md.`);
}
