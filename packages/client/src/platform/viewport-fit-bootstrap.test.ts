/**
 * index.html's own `viewport-fit=cover` script (#1085), the one that runs before the page's first layout, kept in step
 * with `platform.ts`'s `drawsEdgeToEdge` / `applyViewportFit`. It runs the shipped script itself, read from index.html,
 * against each kind of shell.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { detectPlatform, drawsEdgeToEdge } from "./platform.js";

const html = readFileSync(fileURLToPath(new URL("../../index.html", import.meta.url)), "utf8");
const BASE = "width=device-width, initial-scale=1, interactive-widget=overlays-content";

function bootstrapScript(): string {
  const match = /<script id="mc-viewport-fit">([\s\S]*?)<\/script>/.exec(html);
  if (!match?.[1]) throw new Error("index.html has no mc-viewport-fit script");
  return match[1];
}

interface Shell {
  readonly name: string;
  readonly window: Record<string, unknown>;
  readonly installed: boolean;
}

function windowOf(options: {
  capacitorNative?: boolean;
  tauri?: boolean;
  standaloneMedia?: boolean;
  navigatorStandalone?: boolean;
}): Record<string, unknown> {
  return {
    ...(options.capacitorNative !== undefined
      ? { Capacitor: { isNativePlatform: () => options.capacitorNative } }
      : {}),
    ...(options.tauri ? { __TAURI_INTERNALS__: {} } : {}),
    matchMedia: (query: string) => ({
      matches: options.standaloneMedia === true && query === "(display-mode: standalone)",
    }),
    navigator: options.navigatorStandalone ? { standalone: true } : {},
  };
}

const SHELLS: readonly Shell[] = [
  { name: "the iOS or Android app (native Capacitor)", window: windowOf({ capacitorNative: true }), installed: false },
  { name: "a browser with Capacitor's web shim", window: windowOf({ capacitorNative: false }), installed: false },
  { name: "the desktop app (Tauri)", window: windowOf({ tauri: true }), installed: false },
  {
    name: "an installed web app (display-mode standalone)",
    window: windowOf({ standaloneMedia: true }),
    installed: true,
  },
  {
    name: "an iOS home-screen app (navigator.standalone)",
    window: windowOf({ navigatorStandalone: true }),
    installed: true,
  },
  { name: "an ordinary browser tab", window: windowOf({}), installed: false },
];

/** A page with the viewport meta as index.html ships it, and the shipped script run against `window`. */
function runBootstrap(window: Record<string, unknown>, content = BASE): { content: string } {
  const meta = { content };
  const document = { querySelector: (selector: string) => (selector === 'meta[name="viewport"]' ? meta : null) };
  new Function("window", "document", bootstrapScript())(window, document);
  return meta;
}

describe("index.html's early viewport-fit script (#1085)", () => {
  it("ships the viewport meta it edits, then the script, before any style or module script", () => {
    expect(html).toContain(`<meta name="viewport" content="${BASE}" />`);
    const script = html.indexOf('<script id="mc-viewport-fit">');
    expect(script).toBeGreaterThan(html.indexOf('<meta name="viewport"'));
    expect(script).toBeLessThan(html.indexOf("<style>"));
    expect(script).toBeLessThan(html.indexOf('<script type="module"'));
  });

  for (const shell of SHELLS) {
    it(`agrees with drawsEdgeToEdge for ${shell.name}`, () => {
      const edgeToEdge = drawsEdgeToEdge(detectPlatform(shell.window), shell.installed);
      const meta = runBootstrap(shell.window);
      expect(meta.content).toBe(edgeToEdge ? `${BASE}, viewport-fit=cover` : BASE);
    });
  }

  it("keeps the other viewport directives, and adds cover only once", () => {
    const native = windowOf({ capacitorNative: true });
    const meta = runBootstrap(native);
    expect(runBootstrap(native, meta.content).content).toBe(`${BASE}, viewport-fit=cover`);
  });

  it("leaves a meta that already names a viewport-fit as it is", () => {
    expect(runBootstrap(windowOf({ capacitorNative: true }), `${BASE}, viewport-fit=contain`).content).toBe(
      `${BASE}, viewport-fit=contain`,
    );
  });
});
