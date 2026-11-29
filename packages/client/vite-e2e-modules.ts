import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

/**
 * The source modules the e2e specs import inside the page, made importable from the e2e build (`vite build --mode
 * e2e`, served by `vite preview`; `playwright.config.ts`).
 *
 * Specs reach into the running game with `page.evaluate(() => import("/src/session.ts"))`, a dev store fixture
 * (`/src/store/dev-*.ts`) or a package file (`/@fs/<path>`). The dev server serves any of those; a built bundle has no
 * `/src/`. So the e2e build adds each of them as an entry of its own (one module graph, so the page gets the same
 * `appSession()` the game runs on), writes `e2e-modules.json` mapping each source path to its entry chunk, and the
 * preview server answers `/src/<path>` and `/@fs/<path>` with a two-line module that re-exports that chunk.
 *
 * The list is read from the specs: every `/src/....ts` string in `e2e/`, every `src/store/dev-*.ts` (a helper builds
 * those paths at run time) and every `resolve(import.meta.dirname, "<path>")` (the `/@fs/` imports). A spec that
 * builds a `/src/` path some other way gets a 404 from the e2e build: name the module in the spec as a string.
 */

const CLIENT = dirname(fileURLToPath(import.meta.url));
const E2E = join(CLIENT, "e2e");
const MANIFEST = "e2e-modules.json";

const posix = (path: string): string => path.replaceAll("\\", "/");

/** The source paths the specs import, from the text of the e2e files: absolute, with forward slashes. */
export function e2eModulePaths(files: readonly { readonly path: string; readonly text: string }[]): string[] {
  const found = new Set<string>();
  for (const { path, text } of files) {
    for (const match of text.matchAll(/["'`](\/src\/[\w./-]+\.ts)["'`]/g)) found.add(posix(join(CLIENT, match[1]!)));
    for (const match of text.matchAll(/resolve\(import\.meta\.dirname, "([^"]+\.ts)"\)/g)) {
      found.add(posix(resolve(dirname(path), match[1]!)));
    }
  }
  const store = join(CLIENT, "src", "store");
  for (const name of readdirSync(store)) {
    if (/^dev-.*\.ts$/.test(name) && !name.endsWith(".test.ts")) found.add(posix(join(store, name)));
  }
  return [...found].filter((path) => existsSync(path)).sort();
}

function specFiles(): { path: string; text: string }[] {
  return readdirSync(E2E)
    .filter((name) => name.endsWith(".ts"))
    .map((name) => ({ path: join(E2E, name), text: readFileSync(join(E2E, name), "utf8") }));
}

/** The source file a `/src/...` or `/@fs/...` request names, or null for any other URL. */
export function requestedSource(url: string): string | null {
  const path = decodeURIComponent(url.split("?")[0] ?? "");
  if (path.startsWith("/src/")) return posix(join(CLIENT, path));
  if (path.startsWith("/@fs/")) return posix(path.slice("/@fs/".length)).replace(/^\/(?=[A-Za-z]:\/)/, "");
  return null;
}

/** Only in `--mode e2e`: the extra entries on `vite build`, and the `/src/` and `/@fs/` answers on `vite preview`. */
export function e2eModulesPlugin(): Plugin {
  let enabled = false;
  let outDir = "";
  let entries: string[] = [];
  return {
    name: "mc-e2e-modules",
    config(_config, { command, mode }) {
      if (mode !== "e2e" || command !== "build") return;
      entries = e2eModulePaths(specFiles());
      return {
        build: {
          rollupOptions: {
            input: Object.fromEntries(entries.map((path, i) => [`e2e-${i}`, path])),
            // An entry chunk keeps its module's exports (Vite turns that off for an app's HTML entries).
            preserveEntrySignatures: "exports-only",
          },
        },
      };
    },
    configResolved(config) {
      enabled = config.mode === "e2e";
      outDir = resolve(config.root, config.build.outDir);
    },
    generateBundle(_options, bundle) {
      if (!enabled || entries.length === 0) return;
      const wanted = new Set(entries);
      const modules: Record<string, { file: string; exports: string[] }> = {};
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== "chunk" || !chunk.isEntry || !chunk.facadeModuleId) continue;
        const source = posix(chunk.facadeModuleId);
        if (wanted.has(source)) modules[source] = { file: chunk.fileName, exports: chunk.exports };
      }
      this.emitFile({ type: "asset", fileName: MANIFEST, source: JSON.stringify(modules, null, 1) });
    },
    configurePreviewServer(server) {
      if (!enabled) return;
      let modules: Record<string, { file: string; exports: string[] }> | null = null;
      server.middlewares.use((req, res, next) => {
        const source = requestedSource(req.url ?? "");
        if (!source) return next();
        modules ??= JSON.parse(readFileSync(join(outDir, MANIFEST), "utf8")) as typeof modules;
        const found = modules![source];
        if (!found) {
          res.statusCode = 404;
          res.end(`${source} is not in the e2e build: see vite-e2e-modules.ts`);
          return;
        }
        // Re-exported, not redirected: a redirected module would be a second instance of the chunk.
        const url = `/${found.file}`;
        const body = `export * from "${url}";\n${found.exports.includes("default") ? `export { default } from "${url}";\n` : ""}`;
        res.setHeader("Content-Type", "text/javascript");
        res.setHeader("Cache-Control", "no-cache");
        res.end(body);
      });
    },
  };
}
