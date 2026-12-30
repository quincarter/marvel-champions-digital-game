// What the site pages' build (`pnpm --filter @mc/client site:build:landing` and `site:build:moved`,
// packages/client/vite.site.config.ts) reads, so CI builds them on a pull request only when the pull request changes
// one of those files (netlify-deploy.yml, "Build the site pages"; scripts/site-build-needed.mjs).
//
// The code is traced, not listed: from the config, the release-history plugin and every page under
// packages/client/site/, follow each relative import (`import … from`, `import(…)`, `export … from`, a CSS `@import`,
// an HTML `src`/`href`) and each workspace package import (`@mc/<name>[/<entry>]`, through that package's exports) to
// the files it reaches. The moved page imports the game's save code, so a change there counts too. The data the
// config and its plugins read from disk at build time can't be traced that way and is listed in SITE_DATA.
//
// It fails safe, since the gate counts a skipped build as a pass: an import the trace can't resolve needs the build,
// and the caller traces the base tree as well as the head, so a file the pull request deletes or renames away counts
// when the base build read it (`siteBuildNeeded`).
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join, posix as path } from "node:path";

/** Repo-relative paths (a folder ends in `/`) the site build reads as data, or that decide how it runs. */
export const SITE_DATA = [
  // The pages themselves, their styles, screenshots and public files.
  "packages/client/site/",
  // Read by the config: the hero list, the Steam logo; copied in: the release reports and the fonts.
  "packages/client/src/site/",
  "packages/client/public/releases/",
  "packages/client/public/fonts/",
  // The release history (vite-release-history.ts): the headers, the Spanish notes (changie's releases are below).
  "docs/releases/",
  "docs/screenshots/releases/",
  // How it is built and installed: every workspace manifest (their exports decide what an `@mc/…` import is, and
  // their dependencies what gets installed), the workspace and TypeScript settings.
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "tsconfig.base.json",
  "packages/client/tsconfig.json",
  ".github/workflows/netlify-deploy.yml",
  ".github/actions/assets/",
  // This detector itself: a change to how it decides gets the build it would otherwise skip.
  "scripts/site-build-needed.mjs",
  "scripts/lib/site-inputs.mjs",
  "scripts/lib/site-inputs.test.mjs",
];

/**
 * Inputs by pattern: every workspace package manifest (`packages/<name>/package.json`), whether or not the trace
 * reached it, changie's released notes (`.changes/vX.Y.Z.md`, the release history), not its unreleased fragments,
 * which nearly every pull request adds, and what the landing page shows of each table layout, which it finds with
 * `import.meta.glob` (`src/site/landing/table-clips.ts`).
 */
const INPUT_PATTERNS = [
  /^packages\/[^/]+\/package\.json$/,
  /^\.changes\/v[\d.]+\.md$/,
  /^packages\/client\/src\/table-layouts\/[^/]+\/(landing\/|intro\.ts$|preview-[^/]+$)/,
];

/** The files the trace starts from, repo-relative. */
const ROOTS = ["packages/client/vite.site.config.ts", "packages/client/vite-release-history.ts"];
const SITE_PAGES = "packages/client/site/";

const SPECIFIERS = [
  // `import type` and `export type … from` are left out: they leave nothing in the build.
  /\bimport\s+(?!type\s)(?:[^"'`;]*?\s+from\s+)?["']([^"']+)["']/g,
  /\bexport\s+(?!type\s)[^"'`;]*?\s+from\s+["']([^"']+)["']/g,
  /\bimport\(\s*["']([^"']+)["']\s*\)/g,
  /@import\s+(?:url\()?["']([^"']+)["']/g,
  /\s(?:src|href)=["']([^"':#?]+)["']/g,
];
const CODE = /\.(m?[jt]s|css|html)$/;

/**
 * A tree to trace: `files` every repo-relative path in it (forward slashes), `read` a file's text. `workingTree` is the
 * checkout on disk, `gitTree` a commit (the pull request's base).
 */
export function workingTree(repo) {
  const all = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], {
    cwd: repo,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  })
    .split("\n")
    .filter((file) => file && existsSync(join(repo, file)) && statSync(join(repo, file)).isFile());
  return { files: new Set(all), read: (file) => readFileSync(join(repo, file), "utf8") };
}

export function gitTree(repo, ref) {
  const git = (...args) => execFileSync("git", args, { cwd: repo, encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  const files = new Set(git("ls-tree", "-r", "--name-only", ref).split("\n").filter(Boolean));
  return { files, read: (file) => git("show", `${ref}:${file}`) };
}

/** A fake tree for tests: `{ "<path>": "<text>" }`. */
export function memoryTree(contents) {
  return { files: new Set(Object.keys(contents)), read: (file) => contents[file] };
}

/** The file a relative specifier names: as written, or the `.ts` a `.js` import compiles from, or an index. */
function resolveFile(tree, from, specifier) {
  const base = path.normalize(path.join(path.dirname(from), specifier));
  return [base, base.replace(/\.js$/, ".ts"), `${base}.ts`, `${base}/index.ts`].find((file) => tree.files.has(file));
}

/** The file a workspace package import (`@mc/ui`, `@mc/ui/tap`) names, through its package.json exports. */
function resolvePackage(tree, specifier) {
  const match = /^@mc\/([^/]+)(?:\/(.+))?$/.exec(specifier);
  if (!match) return undefined;
  const manifest = `packages/${match[1]}/package.json`;
  if (!tree.files.has(manifest)) return null;
  let exports;
  try {
    exports = JSON.parse(tree.read(manifest)).exports ?? {};
  } catch {
    return null;
  }
  const target = exports[match[2] ? `./${match[2]}` : "."];
  const file = typeof target === "string" ? target : (target?.import ?? target?.default);
  if (typeof file !== "string") return null;
  const resolved = path.normalize(path.join(`packages/${match[1]}`, file));
  return tree.files.has(resolved) ? resolved : null;
}

/**
 * Every file the site build's code reaches in `tree` (`files`, sorted), and each import it could not follow
 * (`unresolved`, as `<importer>: <specifier>`): a relative or `@mc/` import naming nothing in the tree.
 */
export function siteCodeInputs(tree) {
  const start = [...ROOTS, ...[...tree.files].filter((file) => file.startsWith(SITE_PAGES) && CODE.test(file))];
  const seen = new Set();
  const unresolved = [];
  const queue = [...start];
  while (queue.length > 0) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    if (!CODE.test(file)) continue;
    if (!tree.files.has(file)) {
      unresolved.push(`(root): ${file}`);
      continue;
    }
    const text = tree.read(file);
    for (const pattern of SPECIFIERS) {
      for (const match of text.matchAll(pattern)) {
        const specifier = match[1];
        const local = specifier.startsWith(".");
        const next = local ? resolveFile(tree, file, specifier) : resolvePackage(tree, specifier);
        // A bare package (`vite`, `node:fs`) is undefined: not ours to follow. Ours, unfound, is a broken input.
        if (next === null || (local && next === undefined)) unresolved.push(`${file}: ${specifier}`);
        else if (next && !seen.has(next)) queue.push(next);
      }
    }
  }
  return { files: [...seen].sort(), unresolved: unresolved.sort() };
}

/** Whether `file` (repo-relative) is one of the inputs: a traced file or site data. */
export function isSiteInput(file, codeInputs) {
  return (
    codeInputs.includes(file) ||
    INPUT_PATTERNS.some((pattern) => pattern.test(file)) ||
    SITE_DATA.some((data) => (data.endsWith("/") ? file.startsWith(data) : file === data))
  );
}

/**
 * Whether a pull request needs the site build, and why. `changed` is every path it touches, new and old (a rename's
 * previous name, a deleted file); `head` and `base` are the trees after and before it (`base` null when it can't be
 * read, which needs the build).
 */
export function siteBuildNeeded(changed, head, base) {
  const after = siteCodeInputs(head);
  if (after.unresolved.length > 0) {
    return { build: true, reason: `the trace can't follow ${after.unresolved.join(", ")}` };
  }
  if (base === null)
    return { build: true, reason: "the base tree can't be read, so a deleted input can't be ruled out" };
  const before = siteCodeInputs(base);
  const hit = changed.find((file) => isSiteInput(file, after.files) || isSiteInput(file, before.files));
  return hit
    ? { build: true, reason: `${hit} is a file the site pages are built from` }
    : { build: false, reason: `none of the ${changed.length} changed files is one the site pages are built from` };
}
