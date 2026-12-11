// @vitest-environment happy-dom
/**
 * index.html's last-resort startup report (#157, #871, #1145), run here as shipped: the plain script that names how far
 * the start got when the game's module never reaches a screen.
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../index.html"), "utf8");

function reportScript(): string {
  const match = /<script id="mc-startup-report">([\s\S]*?)<\/script>/.exec(html);
  if (!match?.[1]) throw new Error("index.html has no mc-startup-report script");
  return match[1];
}

interface Boot {
  stage: string;
  failed: string[];
  hidden: boolean;
  holding?: boolean;
}

const boot = (): Boot => (window as unknown as { __mcBoot: Boot }).__mcBoot;
const panel = (): string | null => document.getElementById("mc-startup-failure")?.textContent ?? null;

let reload: ReturnType<typeof vi.fn>;
let visibility: DocumentVisibilityState;
let added: { type: string; listener: EventListener; capture: boolean }[];

/** Runs the script, keeping its window listeners so each test can remove them. */
function run(): void {
  const add = window.addEventListener.bind(window);
  const spy = vi.spyOn(window, "addEventListener").mockImplementation((type, listener, options) => {
    added.push({ type, listener: listener as EventListener, capture: options === true });
    add(type, listener, options);
  });
  new Function(reportScript())();
  spy.mockRestore();
}

/** A script element that failed to load, as the browser reports it: an error event on the element only. */
function failScript(src: string): void {
  const script = document.createElement("script");
  // Not a type happy-dom loads itself, which would fire a second error of its own.
  script.type = "text/x-failed";
  script.src = src;
  document.head.append(script);
  script.dispatchEvent(new Event("error"));
}

beforeEach(() => {
  vi.useFakeTimers();
  added = [];
  visibility = "visible";
  reload = vi.fn();
  vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  vi.stubGlobal("location", { ...window.location, origin: window.location.origin, reload });
  sessionStorage.clear();
});

afterEach(() => {
  for (const { type, listener, capture } of added) window.removeEventListener(type, listener, capture);
  document.getElementById("mc-startup-failure")?.remove();
  document.head.querySelectorAll("script").forEach((script) => script.remove());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the startup report (index.html)", () => {
  it("reports a start that never reached a screen after 30 seconds on screen", () => {
    run();
    vi.advanceTimersByTime(29_000);
    expect(panel()).toBeNull();
    vi.advanceTimersByTime(1_000);
    expect(panel()).toContain("The game did not start.");
    expect(panel()).toContain("Reached: page");
    expect(panel()).toContain("Errors: none");
  });

  it("counts only the time the page is on screen, and says it was in the background (#1145)", () => {
    run();
    visibility = "hidden";
    vi.advanceTimersByTime(60_000);
    expect(panel()).toBeNull();
    visibility = "visible";
    vi.advanceTimersByTime(30_000);
    expect(panel()).toContain("The page was in the background while it loaded");
  });

  it("does not count a start that waits on another tab's import (`save-data/restore-wait.ts`)", () => {
    run();
    boot().holding = true;
    vi.advanceTimersByTime(120_000);
    expect(panel()).toBeNull();
    boot().holding = false;
    vi.advanceTimersByTime(30_000);
    expect(panel()).not.toBeNull();
  });

  it("stays away when the game reaches a screen, and takes a late report down", () => {
    run();
    vi.advanceTimersByTime(30_000);
    expect(panel()).not.toBeNull();
    boot().stage = "screen";
    vi.advanceTimersByTime(1_000);
    expect(panel()).toBeNull();
  });

  it("reloads once when a game file fails to load before the module runs (#1145)", () => {
    run();
    failScript("/assets/main-OLDHASH.js");
    expect(reload).toHaveBeenCalledTimes(1);
    expect(boot().failed).toEqual(["/assets/main-OLDHASH.js"]);
    expect(panel()).toBeNull();
  });

  it("shows the report at once, naming the file, when it fails again after that reload", () => {
    sessionStorage.setItem("mc-boot-reloaded", "1");
    run();
    failScript("/assets/main-OLDHASH.js");
    expect(reload).not.toHaveBeenCalled();
    expect(panel()).toContain("Could not load: /assets/main-OLDHASH.js");
  });

  it("forgets the reload once the game starts, so a later deploy can reload again", () => {
    sessionStorage.setItem("mc-boot-reloaded", "1");
    run();
    boot().stage = "screen";
    vi.advanceTimersByTime(1_000);
    expect(sessionStorage.getItem("mc-boot-reloaded")).toBeNull();
  });

  it("shows the report instead of reloading while offline, where a reload finds only the browser's error page", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    run();
    failScript("/assets/main-OLDHASH.js");
    expect(reload).not.toHaveBeenCalled();
    expect(panel()).toContain("Network: offline");
  });

  it("reloads once even when the entry script and its preloads all fail on the same page", () => {
    run();
    failScript("/assets/700-OLDHASH.js");
    failScript("/assets/main-OLDHASH.js");
    expect(reload).toHaveBeenCalledTimes(1);
    expect(panel()).toBeNull();
  });

  it("waits past 30 seconds while the game's files keep arriving, and says how many came (#1145)", () => {
    const urls = ["main-A.js", "src-B.js", "keys-C.js"].map((file) => `http://localhost:3000/assets/${file}`);
    for (const url of urls) {
      const link = document.createElement("link");
      link.rel = "modulepreload";
      link.href = url;
      document.head.append(link);
    }
    let came = 0;
    vi.spyOn(performance, "getEntriesByType").mockImplementation(
      () => urls.slice(0, came).map((name) => ({ name, responseEnd: 1 })) as unknown as PerformanceEntryList,
    );
    run();
    vi.advanceTimersByTime(25_000);
    came = 1;
    vi.advanceTimersByTime(10_000);
    expect(panel()).toBeNull();
    came = 2;
    vi.advanceTimersByTime(9_000);
    expect(panel()).toBeNull();
    // No file for ten seconds: stuck.
    vi.advanceTimersByTime(10_000);
    expect(panel()).toContain("Game files loaded: 2 of 3");
    document.head.querySelectorAll("link").forEach((link) => link.remove());
  });

  it("counts a failed file out by its address, once, and never for an unrelated failure", () => {
    sessionStorage.setItem("mc-boot-reloaded", "1");
    const urls = ["main-A.js", "src-B.js"].map((file) => `http://localhost:3000/assets/${file}`);
    for (const url of urls) {
      const link = document.createElement("link");
      link.rel = "modulepreload";
      link.href = url;
      document.head.append(link);
    }
    // Both have timing entries, as an HTML answer for a script does.
    vi.spyOn(performance, "getEntriesByType").mockImplementation(
      () => urls.map((name) => ({ name, responseEnd: 1 })) as unknown as PerformanceEntryList,
    );
    run();
    const image = document.createElement("img");
    document.body.append(image);
    image.dispatchEvent(new Event("error"));
    image.remove();
    failScript(urls[0]!);
    failScript(urls[0]!);
    expect(panel()).toContain("Game files loaded: 1 of 2");
    expect(panel()).toContain("Could not load: /assets/main-A.js\n");
    document.head.querySelectorAll("link").forEach((link) => link.remove());
  });

  it("keeps a report on screen up to date with errors and failed files that come after it", () => {
    run();
    vi.advanceTimersByTime(30_000);
    expect(panel()).toContain("Errors: none");
    window.dispatchEvent(new ErrorEvent("error", { message: "late boom" }));
    expect(panel()).toContain("Errors: late boom");
    boot().stage = "module";
    failScript("/assets/lazy-X.js");
    expect(panel()).toContain("Could not load: /assets/lazy-X.js");
  });

  it("keeps waiting for arriving scripts when only a picture preload fails, and never reloads for it", () => {
    const urls = ["main-A.js", "src-B.js"].map((file) => `http://localhost:3000/assets/${file}`);
    for (const url of urls) {
      const link = document.createElement("link");
      link.rel = "modulepreload";
      link.href = url;
      document.head.append(link);
    }
    let came = 0;
    vi.spyOn(performance, "getEntriesByType").mockImplementation(
      () => urls.slice(0, came).map((name) => ({ name, responseEnd: 1 })) as unknown as PerformanceEntryList,
    );
    run();
    // As index.html's card backs load: a picture preload under /assets/, which fails.
    const picture = document.createElement("link");
    picture.rel = "preload";
    picture.setAttribute("as", "image");
    picture.href = "http://localhost:3000/assets/card-back.webp";
    document.head.append(picture);
    picture.dispatchEvent(new Event("error"));
    expect(reload).not.toHaveBeenCalled();
    vi.advanceTimersByTime(25_000);
    came = 1;
    vi.advanceTimersByTime(10_000);
    expect(panel()).toBeNull();
    vi.advanceTimersByTime(10_000);
    expect(panel()).toContain("Could not load: /assets/card-back.webp");
    expect(panel()).toContain("Game files loaded: 1 of 2");
    document.head.querySelectorAll("link").forEach((link) => link.remove());
  });

  it("is the first script in <head>, so Vite's script and preload tags come after its listener", () => {
    const head = html.slice(html.indexOf("<head>"), html.indexOf("</head>"));
    const firstTag = /<(script|link)\b[^>]*>/.exec(head)?.[0];
    expect(firstTag).toBe('<script id="mc-startup-report">');
  });

  it("is written for the oldest browsers: no trailing comma in a call", () => {
    expect(reportScript()).not.toMatch(/,\s*\)/);
  });

  it("never reloads for a file that fails after the game is running", () => {
    run();
    boot().stage = "screen";
    failScript("/assets/lazy-chunk.js");
    expect(reload).not.toHaveBeenCalled();
  });
});
