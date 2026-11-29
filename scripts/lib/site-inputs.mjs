// What the site pages' build (`pnpm --filter @mc/client site:build:landing` and `site:build:moved`,
// packages/client/vite.site.config.ts) reads, so CI builds them on a pull request only when the pull request changes
// one of those files (netlify-deploy.yml, "Build the site pages"; scripts/site-build-needed.mjs).
//
// The code is traced, not listed: from the config, the release-history plugin and every page under
// packages/client/site/, follow each relative import (`import … from`, `import(…)`, `export … from`, a CSS `@import`,
// an HTML `src`/`href`) and each workspace package import (`@mc/<name>[/<entry>]`, through that package's exports) to
// the files it reaches. The moved page imports the game's save code, so a change there counts too. The data the
// config and its plugins read from disk at build time can't be traced that way and is listed in SITE_DATA.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

/** Repo-relative paths (a folder ends in `/`) the site build reads as data, or that decide how it runs. */
export const SITE_DATA = [
  // The pages themselves, their styles, screenshots and public files.
  "packages/client/site/",
  // Read by the config: the hero list, the Steam logo; copied in: the release reports and the fonts.
  "packages/client/src/site/",
  "packages/client/public/releases/",
  "packages/client/public/fonts/",
  // The release history (vite-release-history.ts): changie's releases, the headers, the Spanish notes.
  ".changes/",
  "docs/releases/",
  "docs/screenshots/releases/",
  // How it is built and installed.
  "packages/client/package.json",
  "packages/client/tsconfig.json",
  "pnpm-lock.yaml",
  "package.json",
  ".github/workflows/netlify-deploy.yml",
  ".github/actions/assets/",
];

/** The files the trace starts from, repo-relative. */
const ROOTS = ["packages/client/vite.site.config.ts", "packages/client/vite-release-history.ts"];
const SITE_PAGES = "packages/client/site";

const SPECIFIERS = [
  // `import type` and `export type … from` are left out: they leave nothing in the build.
  /\bimport\s+(?!type\s)(?:[^"'`;]*?\s+from\s+)?["']([^"']+)["']/g,
  /\bexport\s+(?!type\s)[^"'`;]*?\s+from\s+["']([^"']+)["']/g,
  /\bimport\(\s*["']([^"']+)["']\s*\)/g,
  /@import\s+(?:url\()?["']([^"']+)["']/g,
  /\s(?:src|href)=["']([^"':#?]+)["']/g,
];
const CODE = /\.(m?[jt]s|css|html)$/;

const posix = (path) => path.replaceAll("\\", "/");

function filesUnder(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name)) : [join(dir, entry.name)],
  );
}

/** The file a relative specifier names: as written, or the `.ts` a `.js` import compiles from, or an index. */
function resolveFile(from, specifier) {
  const base = resolve(dirname(from), specifier);
  const candidates = [base, base.replace(/\.js$/, ".ts"), `${base}.ts`, join(base, "index.ts")];
  return candidates.find((path) => existsSync(path) && statSync(path).isFile());
}

/** The file a workspace package import (`@mc/ui`, `@mc/ui/tap`) names, through its package.json exports. */
function resolvePackage(repo, specifier) {
  const match = /^@mc\/([^/]+)(?:\/(.+))?$/.exec(specifier);
  if (!match) return undefined;
  const dir = join(repo, "packages", match[1]);
  const manifest = join(dir, "package.json");
  if (!existsSync(manifest)) return undefined;
  const exports = JSON.parse(readFileSync(manifest, "utf8")).exports ?? {};
  const target = exports[match[2] ? `./${match[2]}` : "."];
  const path = typeof target === "string" ? target : (target?.import ?? target?.default);
  return typeof path === "string" ? resolve(dir, path) : undefined;
}

/** Every file the site build's code reaches, repo-relative with forward slashes, sorted. */
export function siteCodeInputs(repo) {
  const start = [
    ...ROOTS.map((path) => join(repo, path)),
    ...filesUnder(join(repo, SITE_PAGES)).filter((path) => CODE.test(path)),
  ];
  const seen = new Set();
  const queue = [...start];
  while (queue.length > 0) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    if (!CODE.test(file)) continue;
    const text = readFileSync(file, "utf8");
    for (const pattern of SPECIFIERS) {
      for (const match of text.matchAll(pattern)) {
        const specifier = match[1];
        const next = specifier.startsWith(".") ? resolveFile(file, specifier) : resolvePackage(repo, specifier);
        if (next && !seen.has(next)) queue.push(next);
      }
    }
  }
  return [...seen].map((path) => posix(relative(repo, path))).sort();
}

/** Whether a change to `changed` (repo-relative paths) can change what the site build makes. */
export function siteBuildAffectedBy(changed, codeInputs) {
  const code = new Set(codeInputs);
  return changed.some(
    (path) => code.has(path) || SITE_DATA.some((data) => (data.endsWith("/") ? path.startsWith(data) : path === data)),
  );
}
