import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { randomUUID } from "node:crypto";
import {
  E2E_BUILD_ID_FILE,
  E2E_MODULES_MANIFEST as MANIFEST,
  e2eManifestOf,
  e2eManifestReader,
  e2eModulePaths as pathsIn,
  requestedSource as sourceOf,
  testHookLeaksIn,
} from "./src/dev/e2e-modules.js";

export { TEST_HOOK_NAMESPACE, DEV_MODULE_NAMESPACE } from "./src/dev/e2e-modules.js";

/**
 * The source modules the e2e specs import inside the page, made importable from the e2e build (`vite build --mode
 * e2e`, served by `vite preview`; `playwright.config.ts`), and a guard that the shipped build has no test hooks.
 *
 * Specs reach into the running game with `page.evaluate(() => import("/src/session.ts"))`, a dev store fixture
 * (`/src/store/dev-*.ts`) or a package file (`/@fs/<path>`). The dev server serves any of those; a built bundle has no
 * `/src/`. So the e2e build adds each of them as an entry of its own (one module graph, so the page gets the same
 * `appSession()` the game runs on), writes `e2e-modules.json` mapping each source path to its entry chunk, and the
 * preview server answers `/src/<path>` and `/@fs/<path>` with a two-line module that re-exports that chunk.
 *
 * The list is read from every `.ts` file under `e2e/`: each `"/src/....ts"` string, every `src/store/dev-*.ts` (a
 * helper builds those paths at run time) and each `resolve(import.meta.dirname, "<path>.ts")` (the `/@fs/` imports).
 * It fails closed: a named module that does not exist, or one the build emitted no entry for, fails the e2e build. A
 * spec that builds a `/src/` path some other way gets a 404 naming this file: name the module in the spec as a string.
 *
 * Every other `vite build` (the shipped one) fails if its output carries a test hook: any `__mc<Name>` identifier or
 * any code from a dev-only file (`testHookLeaksIn`, `TEST_HOOK_NAMESPACE` and `DEV_MODULE_NAMESPACE`).
 */

const CLIENT = dirname(fileURLToPath(import.meta.url));
const E2E = join(CLIENT, "e2e");

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? walk(join(dir, entry.name)) : entry.name.endsWith(".ts") ? [join(dir, entry.name)] : [],
  );
}

function specFiles(): { path: string; text: string }[] {
  return walk(E2E).map((path) => ({ path, text: readFileSync(path, "utf8") }));
}

function devStoreFiles(): string[] {
  const store = join(CLIENT, "src", "store");
  return readdirSync(store)
    .filter((name) => /^dev-.*\.ts$/.test(name) && !name.endsWith(".test.ts"))
    .map((name) => join(store, name));
}

/**
 * In `--mode e2e`: the extra entries on `vite build`, and the `/src/` and `/@fs/` answers on `vite preview`. In any
 * other build: the check that no chunk carries a test hook.
 */
export function e2eModulesPlugin(): Plugin {
  let e2e = false;
  let building = false;
  let outDir = "";
  let entries: readonly string[] = [];
  return {
    name: "mc-e2e-modules",
    config(_config, { command, mode }) {
      if (mode !== "e2e" || command !== "build") return;
      const { found, missing } = pathsIn(CLIENT, specFiles(), devStoreFiles());
      if (missing.length > 0) {
        throw new Error(`e2e build: the specs import modules that do not exist:\n  ${missing.join("\n  ")}`);
      }
      entries = found;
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
      e2e = config.mode === "e2e";
      if (e2e && config.command === "build" && !config.isProduction) {
        throw new Error("e2e build: it must be a production build (NODE_ENV=production), with only the test hooks on");
      }
      building = config.command === "build";
      outDir = resolve(config.root, config.build.outDir);
    },
    generateBundle(_options, bundle) {
      if (!building) return;
      if (!e2e) {
        // The shipped build: no chunk may carry a test hook.
        const leaks = Object.values(bundle).flatMap((chunk) => (chunk.type === "chunk" ? testHookLeaksIn(chunk) : []));
        if (leaks.length > 0) this.error(`a test hook is in the production build:\n  ${leaks.join("\n  ")}`);
        return;
      }
      if (entries.length === 0) return;
      // Only the client bundle (the one with the primary HTML entry) gets the manifest, and it must map every module;
      // a worker's own sub-build has none of them and is skipped (`e2eManifestOf`).
      let modules: ReturnType<typeof e2eManifestOf>;
      try {
        modules = e2eManifestOf(Object.values(bundle), entries);
      } catch (error) {
        this.error((error as Error).message);
      }
      if (!modules) return;
      this.emitFile({ type: "asset", fileName: MANIFEST, source: JSON.stringify(modules, null, 1) });
      // This build's identity, for a run that reuses a server on its port (`reusedServerProblem`).
      this.emitFile({ type: "asset", fileName: E2E_BUILD_ID_FILE, source: JSON.stringify({ id: randomUUID() }) });
    },
    configurePreviewServer(server) {
      if (!e2e) return;
      // Bound to the build id, so a rebuild under a running preview is picked up (`e2eManifestReader`).
      const manifest = e2eManifestReader((file) => readFileSync(join(outDir, file), "utf8"));
      server.middlewares.use((req, res, next) => {
        const source = sourceOf(CLIENT, req.url ?? "");
        if (!source) return next();
        const found = manifest()[source];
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
