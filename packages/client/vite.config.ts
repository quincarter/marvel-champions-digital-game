import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import { bundleMode, cardArtPlugin, cardLanguageOf, carriedLanguagesOf, servedLanguages } from "./vite-card-art.js";
import { artCopyPlugin } from "./vite-roster-art.js";
import { artStubPlugin } from "./vite-art-stub.js";
import { e2eModulesPlugin } from "./vite-e2e-modules.js";
import { marvelcdbImportPlugin } from "./vite-marvelcdb-import.js";
import { releaseHistoryPlugin } from "./vite-release-history.js";
import { RULES_ROOTS, rulesFingerprintOf } from "./src/rules-fingerprint.js";
import { BOOT_LINES } from "./src/ui/boot-lines.js";
import {
  checkMediaChecksums,
  checkPowerSheets,
  musicFolderHasTracks,
  strictMediaChecksums,
} from "./src/media-build-checks.js";
import mediaManifest from "../../assets/manifest.json" with { type: "json" };

/**
 * The engine runs in a module worker (PLAN.md Phase 4), so the worker format is
 * ES rather than the default IIFE — an IIFE worker can't `import` the engine.
 *
 * `cardArtPlugin` serves `/card-art/*` from this origin. Card art has to be
 * same-origin or WebGL won't accept it as a texture; see vite-card-art.ts.
 *
 * `marvelcdbImportPlugin` serves `/api/marvelcdb-import/*` the same way, for
 * MarvelCDB deck import by URL/id (PLAN.md Phase 9, dev/preview-only; paste
 * is the fallback that works in a production build). See
 * vite-marvelcdb-import.ts.
 */
/**
 * The commit this bundle is built from, for the Title footer's version stamp (`src/view/app-version.ts`). Netlify
 * sets `COMMIT_REF` on every deploy; a local or CI build asks git; with neither, the stamp is just the release.
 */
function buildCommit(): string {
  const fromNetlify = process.env.COMMIT_REF?.trim();
  if (fromNetlify) return fromNetlify.slice(0, 7);
  try {
    return execSync("git rev-parse --short=7 HEAD", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    return "";
  }
}

/**
 * Which web channel this build is for (`MC_CHANNEL`, set by CI's game deploys: game-deploy.yml): "release" for the live
 * site, built from a release tag; "beta" for the one beta site, rebuilt from main on every merge. Anything else (a
 * Netlify preview, a local or native build) is "". `src/view/app-version.ts` reads it through `buildChannel()`.
 */
function buildChannel(): string {
  const channel = process.env.MC_CHANNEL?.trim();
  return channel === "release" || channel === "beta" ? channel : "";
}

/** The rules fingerprint (`rules-fingerprint.ts`): engine, cards, content, mod SDK and session-to-game client code, for live rooms' build check. */
function rulesFingerprint(): string {
  const packages = fileURLToPath(new URL("../", import.meta.url));
  return rulesFingerprintOf(RULES_ROOTS.map((p) => `${packages}${p}`));
}

/**
 * `vite build --mode e2e` (`pnpm build:e2e`) is the bundle the Playwright suite runs against (`playwright.config.ts`):
 * a production build (`import.meta.env.PROD` true, `DEV` false) with the dev and test hooks turned on
 * (`__MC_TEST_HOOKS__`, `src/build-info.d.ts`: the `window.__mc*` hooks, the `?screen=` jumps, the dev fixtures). It
 * goes to its own `dist-e2e/`, so the shipped `dist/` (a plain `vite build`) never has them.
 */
export const E2E_MODE = "e2e";

/** Every language the bundle carries: see `__CARD_LANGS__` below. */
function carriedLanguages(command: string, mode: string): string[] {
  // Only a pool copy writes the other languages; `all` and `none` builds offer the build language alone.
  return command !== "build" || mode === E2E_MODE
    ? servedLanguages()
    : bundleMode() === "pool"
      ? carriedLanguagesOf()
      : [cardLanguageOf()];
}

/**
 * index.html's first-load loader picks its line's language before any module runs, as the app does at start
 * (`availableCardLanguages`: the build language first, then the others this bundle carries): `__MC_APP_LANGS__` in it
 * is that list, and `__MC_BOOT_LINES__` those languages' loading lines (`src/ui/boot-lines.ts`). The two card backs it
 * riffles are preloaded from the head, so they are fetching before the script and the game's modules are.
 */
function bootLanguagesPlugin(langs: readonly string[]): Plugin {
  const build = cardLanguageOf();
  const order = [build, ...langs.filter((lang) => lang !== build)];
  const lines = Object.fromEntries(
    order.filter((lang): lang is keyof typeof BOOT_LINES => lang in BOOT_LINES).map((lang) => [lang, BOOT_LINES[lang]]),
  );
  const preload = ["player", "encounter"]
    .map(
      (back) =>
        `<link rel="preload" as="image" type="image/webp" href="/card-art/bundles/cards/marvel-${back}-back.webp" />`,
    )
    .join("\n    ");
  return {
    name: "mc-boot-languages",
    transformIndexHtml: (html) =>
      html
        .replace('"__MC_APP_LANGS__"', `"${order.join(",")}"`)
        .replace('"__MC_BOOT_LINES__"', () => JSON.stringify(JSON.stringify(lines)))
        .replace("</head>", `  ${preload}\n  </head>`),
  };
}

/** Whether this is a shipped build (not dev, not the e2e bundle). */
function shippedBuild(command: string, mode: string): boolean {
  return command === "build" && mode !== E2E_MODE;
}

export default defineConfig(({ command, mode }) => {
  const shipped = shippedBuild(command, mode);
  const cardsBundled = shipped && bundleMode() !== "none";
  // An installer without its media: its full-size `art/` pictures become placeholders (`vite-art-stub.ts`).
  const artStubbed = shipped && !cardsBundled;
  // An unbundled installer downloads its cards: a bundle with no checksum yet would be dropped silently. Other builds
  // (the release checks, the perf build) only warn.
  checkMediaChecksums(mediaManifest.bundles, strictMediaChecksums(shipped && !cardsBundled));
  const repoRoot = fileURLToPath(new URL("../../", import.meta.url));
  if (command === "build") checkPowerSheets(repoRoot);
  return {
    // `__CARD_LANG__`: the build language of the card scans (`MC_CARD_LANG`, `src/art/card-language.ts`).
    // `__CARD_LANGS__`: every language the bundle carries (`MC_CARD_LANGS`), or in dev (and the e2e build, which
    // `vite preview` serves the same way) every one the dev server serves.
    define: {
      // The dev and test hooks (`src/build-info.d.ts`): on the dev server and in the e2e build, in no shipped build.
      __MC_TEST_HOOKS__: JSON.stringify(command === "serve" || mode === E2E_MODE),
      __BUILD_COMMIT__: JSON.stringify(buildCommit()),
      __BUILD_CHANNEL__: JSON.stringify(buildChannel()),
      __RULES_FINGERPRINT__: JSON.stringify(rulesFingerprint()),
      __CARD_LANG__: JSON.stringify(cardLanguageOf()),
      __CARD_LANGS__: JSON.stringify(carriedLanguages(command, mode).join(",")),
      // `__MEDIA_BUNDLED__`: whether the installer carries the card pictures and music (a build copying card art into dist/),
      // so the installed app has nothing to download. Dev and the e2e build count as unbundled, so the flow can be tried.
      __MEDIA_BUNDLED__: JSON.stringify(cardsBundled),
      // `__ART_BUNDLED__`: whether the installer carries the full-size `art/` pictures, on the card pictures' own rule.
      // A shipped build without them stubs their imports (`artStubPlugin` below); dev and the e2e build keep them.
      __ART_BUNDLED__: JSON.stringify(cardsBundled),
      // `__MUSIC_BUNDLED__`: whether the music/ folder was fetched, so the glob in audio/music-catalog.ts carries tracks.
      __MUSIC_BUNDLED__: JSON.stringify(shipped && musicFolderHasTracks(repoRoot)),
    },
    plugins: [
      artCopyPlugin(),
      ...(artStubbed ? [artStubPlugin()] : []),
      cardArtPlugin(),
      marvelcdbImportPlugin(),
      releaseHistoryPlugin(),
      e2eModulesPlugin(),
      bootLanguagesPlugin(carriedLanguages(command, mode)),
    ],
    // A worker is a build of its own, with its own plugins: one that reads an art catalog would emit every picture it
    // names, so a build without its art stubs them there too (with the small copies, or `?roster` would emit originals).
    worker: { format: "es", ...(artStubbed ? { plugins: () => [artCopyPlugin(), artStubPlugin()] } : {}) },
    optimizeDeps: {
      // Scenes load by dynamic import, so on a cold cache the dev server finds these only when a screen first opens,
      // re-bundles them and reloads the page under the player (and under an e2e spec that just opened Settings).
      // Listing them pre-bundles everything at start-up instead.
      include: [
        "@tauri-apps/plugin-http",
        "fflate",
        "uqr",
        "phaser4-rex-plugins/plugins/utils/mask/MaskMethods.js",
        "phaser4-rex-plugins/templates/ui/inputtext/InputText.js",
        "phaser4-rex-plugins/templates/ui/textarea/TextArea.js",
        "phaser4-rex-plugins/templates/ui/textareainput/TextAreaInput.js",
      ],
    },
    build: {
      target: "es2022",
      ...(mode === E2E_MODE ? { outDir: "dist-e2e" } : {}),
      // The app, and the chat's light pop-out page (`chat-popout.html`, opened beside the lobby on a desktop).
      rollupOptions: {
        input: {
          main: fileURLToPath(new URL("./index.html", import.meta.url)),
          "chat-popout": fileURLToPath(new URL("./chat-popout.html", import.meta.url)),
        },
      },
      // Phaser is large and ships as one chunk; the warning adds nothing here.
      chunkSizeWarningLimit: 2000,
    },
    server: {
      host: true,
      // Never watch the Tauri build tree: cargo rewrites executables under
      // src-tauri/target while a desktop build runs, and a watch handle on one
      // of them fails with EBUSY on Windows and takes the whole dev server down.
      // Nor the e2e build's output (`pnpm build:e2e`), which a dev server beside it would otherwise reload on.
      watch: { ignored: ["**/src-tauri/**", "**/android/**", "**/ios/**", "**/dist-e2e/**"] },
    },
  };
});
