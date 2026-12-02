// @vitest-environment happy-dom
/**
 * The first-load loader: index.html's own language script (run here as shipped, against each kind of start, and held to
 * the app's own rule and catalog lines), and `ui/boot-loader.ts`'s rule for when it goes.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { preferredCardLanguage, type CardLanguage } from "../art/card-language.js";
import { CATALOGS } from "../i18n/translate.js";
import { BOOT_LINES } from "./boot-lines.js";
import {
  BOOT_LOADER_FADE_MS,
  BOOT_LOADER_ID,
  PAGE_WAIT_MS,
  dismissBootLoader,
  dismissBootLoaderOnFirstScreen,
  firstScreenShown,
} from "./boot-loader.js";

// A path, not `new URL(…)`: under happy-dom `URL` is the DOM's, which `fileURLToPath` refuses.
const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../index.html"), "utf8");

function languageScript(): string {
  const match = /<script id="mc-boot-loader-lang">([\s\S]*?)<\/script>/.exec(html);
  if (!match?.[1]) throw new Error("index.html has no mc-boot-loader-lang script");
  return match[1];
}

interface Start {
  /** The build's languages, build language first (`__MC_APP_LANGS__`), or null to leave the placeholders as they are. */
  readonly langs: readonly CardLanguage[] | null;
  readonly saved?: string | null;
  readonly browser?: readonly string[];
  readonly storageThrows?: boolean;
  /** `Math.random`'s answers in turn (the last repeats); real randomness when absent. */
  readonly random?: readonly number[];
}

interface Shown {
  readonly lang: string | null;
  readonly line: string;
  readonly reduced: boolean;
  readonly live: string | null;
  readonly backs: readonly string[];
  /** Runs the line timer once, as the next tick would; false when no timer was set. */
  readonly tick: () => boolean;
  readonly disconnect: () => void;
  readonly timerCleared: () => boolean;
}

/** The script as `vite.config.ts` serves it: the build's languages and their loading lines written in. */
function servedScript(langs: readonly CardLanguage[] | null): string {
  const script = languageScript();
  if (langs === null) return script;
  const lines = Object.fromEntries(langs.map((lang) => [lang, BOOT_LINES[lang]]));
  return script
    .replace('"__MC_APP_LANGS__"', `"${langs.join(",")}"`)
    .replace('"__MC_BOOT_LINES__"', () => JSON.stringify(JSON.stringify(lines)));
}

/** Runs the shipped script and reads what it set on the loader. */
function runScript(start: Start): Shown {
  const attributes = new Map<string, string>([["aria-live", "polite"]]);
  const line = { textContent: "Assembling the cards…" };
  const cards = (["player", "encounter", "player", "encounter"] as const).map((back) => ({
    style: { backgroundImage: "" },
    getAttribute: (name: string) => (name === "data-back" ? back : null),
  }));
  const loader = {
    isConnected: true,
    setAttribute: (name: string, value: string) => attributes.set(name, value),
    querySelector: (selector: string) => (selector === ".mc-boot-line" ? line : null),
    querySelectorAll: (selector: string) => (selector === ".mc-boot-card" ? cards : []),
  };
  let timer: (() => void) | null = null;
  let cleared = false;
  const win = {
    localStorage: {
      getItem: (key: string) => {
        if (start.storageThrows) throw new Error("blocked");
        return key === "mc-settings" ? (start.saved ?? null) : null;
      },
    },
    navigator: { languages: start.browser ?? [] },
    setInterval: (fn: () => void) => {
      timer = fn;
      return 1;
    },
    clearInterval: () => {
      cleared = true;
    },
  };
  const answers = [...(start.random ?? [])];
  const math = Object.create(Math) as Math;
  math.random = () => (answers.length > 1 ? answers.shift()! : (answers[0] ?? Math.random()));
  const doc = { getElementById: (id: string) => (id === "mc-boot-loader" ? loader : null) };
  new Function("window", "document", "Math", servedScript(start.langs))(win, doc, math);
  return {
    get lang() {
      return attributes.get("lang") ?? null;
    },
    get line() {
      return line.textContent;
    },
    get reduced() {
      return attributes.has("data-reduced");
    },
    get live() {
      return attributes.get("aria-live") ?? null;
    },
    backs: cards.map((card) => card.style.backgroundImage),
    tick: () => {
      if (!timer) return false;
      timer();
      return true;
    },
    disconnect: () => {
      loader.isConnected = false;
    },
    timerCleared: () => cleared,
  };
}

/** The app's own pick at start: a saved language, clamped to the bundle (`setArtLanguage`), else the browser's. */
function appPick(start: Start): CardLanguage {
  const langs = start.langs ?? (["en", "es"] as const);
  let saved: unknown = null;
  try {
    saved = start.storageThrows ? null : JSON.parse(start.saved ?? "null");
  } catch {
    saved = null;
  }
  const stored = (saved as { cardLanguage?: unknown } | null)?.cardLanguage;
  if (stored === "en" || stored === "es") return langs.includes(stored) ? stored : langs[0]!;
  return preferredCardLanguage(start.browser ?? [], langs);
}

const STARTS: readonly (Start & { name: string })[] = [
  { name: "web, nothing saved, an English browser", langs: ["en", "es"], browser: ["en-US", "en"] },
  { name: "web, nothing saved, a Mexican Spanish browser", langs: ["en", "es"], browser: ["es-MX", "en"] },
  { name: "web, nothing saved, a French then Spanish browser", langs: ["en", "es"], browser: ["fr-FR", "es-ES"] },
  { name: "web, nothing saved, a German browser", langs: ["en", "es"], browser: ["de-DE"] },
  {
    name: "web, Spanish saved, an English browser",
    langs: ["en", "es"],
    saved: '{"cardLanguage":"es"}',
    browser: ["en"],
  },
  {
    name: "web, English saved, a Spanish browser",
    langs: ["en", "es"],
    saved: '{"cardLanguage":"en"}',
    browser: ["es"],
  },
  { name: "Spanish installer, nothing saved, an English browser", langs: ["es"], browser: ["en-US"] },
  { name: "English installer, Spanish saved", langs: ["en"], saved: '{"cardLanguage":"es"}', browser: ["es"] },
  { name: "a saved record with no language", langs: ["en", "es"], saved: '{"version":1}', browser: ["es"] },
  { name: "a corrupt saved record", langs: ["en", "es"], saved: "{not json", browser: ["es-AR"] },
  { name: "storage that throws", langs: ["en", "es"], storageThrows: true, browser: ["es"] },
  { name: "an unknown saved language", langs: ["en", "es"], saved: '{"cardLanguage":"fr"}', browser: ["es"] },
  { name: "a page served without the build's languages", langs: null, browser: ["es"] },
];

describe("the first-load loader's language (index.html, before any module runs)", () => {
  for (const start of STARTS) {
    it(`picks the app's own language: ${start.name}`, () => {
      const shown = runScript(start);
      const lang = appPick(start);
      expect(shown.lang).toBe(lang);
      if (start.langs === null) expect(shown.line).toBe(CATALOGS[lang]["boot.assembling"]);
      else expect(BOOT_LINES[lang]).toContain(shown.line);
    });
  }

  it("draws the English line before the script runs, as the catalog has it", () => {
    expect(html).toContain(`<p class="mc-boot-line">${CATALOGS.en["boot.assembling"]}</p>`);
  });

  it("shows a random line from the language's hundred, and another one every few seconds", () => {
    const shown = runScript({ langs: ["en", "es"], browser: ["es-ES"], random: [0.5, 0.5, 0.1] });
    expect(shown.line).toBe(BOOT_LINES.es[50]);
    expect(shown.live).toBe("polite");
    expect(shown.tick()).toBe(true);
    // The same pick twice in a row moves on to the next line, so the line always changes.
    expect(shown.line).toBe(BOOT_LINES.es[51]);
    // A screen reader heard the first line; the changes after it are not announced.
    expect(shown.live).toBe("off");
    shown.tick();
    expect(shown.line).toBe(BOOT_LINES.es[10]);
  });

  it("stops changing the line once the loader is gone", () => {
    const shown = runScript({ langs: ["en"], random: [0.2] });
    shown.disconnect();
    const before = shown.line;
    shown.tick();
    expect(shown.line).toBe(before);
    expect(shown.timerCleared()).toBe(true);
  });

  it("deals the blue player backs and the orange encounter backs, alternating", () => {
    const backs = runScript({ langs: ["en"] }).backs;
    expect(backs).toEqual([
      'url("/card-art/bundles/cards/marvel-player-back.webp")',
      'url("/card-art/bundles/cards/marvel-encounter-back.webp")',
      'url("/card-art/bundles/cards/marvel-player-back.webp")',
      'url("/card-art/bundles/cards/marvel-encounter-back.webp")',
    ]);
  });
});

describe("the loading lines (ui/boot-lines.ts)", () => {
  it("are a hundred in each language, one for one, none repeated, and start with the catalog's line", () => {
    for (const lang of ["en", "es"] as const) {
      expect(BOOT_LINES[lang]).toHaveLength(100);
      expect(new Set(BOOT_LINES[lang]).size).toBe(100);
      expect(BOOT_LINES[lang][0]).toBe(CATALOGS[lang]["boot.assembling"]);
      for (const line of BOOT_LINES[lang]) {
        expect(line.length, line).toBeLessThanOrEqual(48);
        expect(line.endsWith("…"), line).toBe(true);
      }
    }
  });

  it("use the official Spanish terms, never the words the reference doesn't use", () => {
    for (const line of BOOT_LINES.es) expect(line, line).not.toMatch(/frustr|complot|secuaz|comod[ií]n|voltea/i);
  });

  it("is a polite status for a screen reader", () => {
    expect(html).toMatch(/<div id="mc-boot-loader" role="status" aria-live="polite">/);
  });

  it("keeps still under the game's own Reduce motion setting", () => {
    expect(runScript({ langs: ["en", "es"], saved: '{"reducedMotion":true}' }).reduced).toBe(true);
    expect(runScript({ langs: ["en", "es"], saved: '{"reducedMotion":false}' }).reduced).toBe(false);
  });
});

describe("when the loader goes", () => {
  const page = (drawn: boolean): Element => {
    const element = document.createElement("mc-title-route");
    if (drawn) element.append(document.createElement("mc-title-page"));
    return element;
  };

  it("stays while the game is still starting", () => {
    expect(firstScreenShown({ stage: "frame", routedPage: false, page: null })).toBe(false);
    expect(firstScreenShown({ stage: "frame", routedPage: true, page: page(true) })).toBe(false);
  });

  it("goes at once for a screen the canvas draws", () => {
    expect(firstScreenShown({ stage: "screen", routedPage: false, page: null })).toBe(true);
  });

  it("waits for a routed page to draw, so the start never shows an empty outlet", () => {
    expect(firstScreenShown({ stage: "screen", routedPage: true, page: null })).toBe(false);
    expect(firstScreenShown({ stage: "screen", routedPage: true, page: page(false) })).toBe(false);
    expect(firstScreenShown({ stage: "screen", routedPage: true, page: page(true) })).toBe(true);
  });
});

describe("taking the loader away", () => {
  let frames: FrameRequestCallback[];
  let clock: number;
  const boot = window as unknown as { __mcBoot?: { stage: string } };

  const loader = (): HTMLElement | null => document.getElementById(BOOT_LOADER_ID);
  const runFrames = (count: number): void => {
    for (let i = 0; i < count; i += 1) for (const fn of frames.splice(0)) fn(0);
  };

  beforeEach(() => {
    vi.useFakeTimers();
    frames = [];
    clock = 0;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((fn) => frames.push(fn));
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    document.body.innerHTML = `<div id="${BOOT_LOADER_ID}"></div><mc-app></mc-app>`;
    boot.__mcBoot = { stage: "page" };
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    delete boot.__mcBoot;
    document.body.replaceChildren();
  });

  it("fades out and is removed", () => {
    dismissBootLoader();
    expect(loader()?.hasAttribute("data-leaving")).toBe(true);
    vi.advanceTimersByTime(BOOT_LOADER_FADE_MS);
    expect(loader()).toBeNull();
  });

  it("is removed at once under the game's Reduce motion", () => {
    loader()!.setAttribute("data-reduced", "");
    dismissBootLoader();
    expect(loader()).toBeNull();
  });

  it("goes two frames after the first screen is up when the canvas draws it", () => {
    const stop = dismissBootLoaderOnFirstScreen(document, () => clock);
    runFrames(3);
    expect(loader()?.hasAttribute("data-leaving")).toBe(false);
    boot.__mcBoot!.stage = "screen";
    runFrames(1);
    expect(loader()?.hasAttribute("data-leaving")).toBe(false);
    runFrames(2);
    expect(loader()?.hasAttribute("data-leaving")).toBe(true);
    stop();
  });

  it("goes after a set wait when a routed page never draws, so it can never stay up for good", () => {
    const app = document.querySelector("mc-app") as unknown as { routeId: string; hasPage(): boolean };
    app.routeId = "title";
    app.hasPage = () => true;
    dismissBootLoaderOnFirstScreen(document, () => clock);
    boot.__mcBoot!.stage = "screen";
    runFrames(5);
    expect(loader()?.hasAttribute("data-leaving")).toBe(false);
    clock = PAGE_WAIT_MS;
    runFrames(3);
    expect(loader()?.hasAttribute("data-leaving")).toBe(true);
  });
});
