// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import type {
  MediaPackRequest,
  MediaProgress,
  MediaState,
  NativeMediaBridge,
} from "../../../../platform/native-media.js";
import {
  MEDIA_SETUP_KEY,
  markSetupFinished,
  readMediaSetup,
  restartMediaSetup,
} from "../../../../view/media-setup-model.js";
import { MediaDownloadStore } from "../../../../shared/stores/media-download.store.js";
import type { McMediaSetupPage, MediaSetupExit } from "../McMediaSetupPage.js";
import "../mc-media-setup-page.js";
import { TABLE_LAYOUTS } from "../../../../table-layouts/index.js";
import { TABLE_ASKED_KEY } from "../../../../view/table-choice.js";
import { layoutChoicesOf } from "../../../../view/table-view-model.js";

afterEach(() => document.body.replaceChildren());

const PACKS: MediaPackRequest[] = [
  { name: "card-art-core", dir: "assets/card-art/bundles/core", size: 450e6, url: "", sha256: "aa" },
  { name: "card-art-es", dir: "assets/card-art-locales/es", size: 525e6, url: "", sha256: "bb" },
  { name: "music-title", dir: "music/title", size: 696e6, url: "", sha256: "dd" },
];

function setup(state: Partial<MediaState> = {}, packs: MediaPackRequest[] = PACKS) {
  let progress: (p: MediaProgress) => void = () => {};
  let finished: () => void = () => {};
  const installs: { names: string[]; wifiOnly: boolean | undefined }[] = [];
  const bridge: NativeMediaBridge = {
    state: async () => ({ root: "/m", installed: [], running: false, freeBytes: 18e9, metered: false, ...state }),
    install: async (packs, options) =>
      void installs.push({ names: packs.map((p) => p.name), wifiOnly: options?.wifiOnly }),
    cancel: async () => {},
    remove: async () => {},
    check: async () => [],
    pick: async () => null,
    urlBase: () => "/",
    onProgress: async (l) => ((progress = l), () => {}),
    onFinished: async (l) => ((finished = l), () => {}),
  };
  const store = new MediaDownloadStore(bridge, packs);
  const languages: string[] = [];
  const exits: MediaSetupExit[] = [];
  const page = document.createElement("mc-media-setup-page") as McMediaSetupPage;
  page.store = store;
  page.lang = "en";
  page.setLanguage = (l) => languages.push(l);
  page.onExit = (e) => exits.push(e);
  return { page, store, installs, languages, exits, emit: (p: MediaProgress) => progress(p), finish: () => finished() };
}

const settle = async (page: McMediaSetupPage) => {
  await new Promise((r) => setTimeout(r, 0));
  await page.updateComplete;
};
const step = (page: McMediaSetupPage) => page.shadowRoot!.firstElementChild as HTMLElement;
const inside = (page: McMediaSetupPage, selector: string) =>
  step(page).shadowRoot!.querySelector<HTMLElement>(selector)!;

describe("mc-media-setup-page", () => {
  it("opens on the language, and a pick sets the app language and the next screen's words", async () => {
    const { page, languages } = setup();
    document.body.append(page);
    await settle(page);
    expect(step(page).localName).toBe("mc-media-language");
    inside(page, "[data-stop='language:es']").click();
    await settle(page);
    expect(languages).toEqual(["es"]);
    expect(inside(page, "h1").textContent).toBe("Elige tu idioma");
  });

  it("takes the language it opened on (the device's) as the choice when the player goes on", async () => {
    const { page, languages } = setup();
    page.lang = "es";
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    expect(languages).toEqual(["es"]);
  });

  it("goes straight to the parts for a new player, and to the why note for an updater", async () => {
    const fresh = setup();
    document.body.append(fresh.page);
    await settle(fresh.page);
    inside(fresh.page, "[data-stop=next]").click();
    await settle(fresh.page);
    expect(step(fresh.page).localName).toBe("mc-media-parts");
    fresh.page.remove();

    const updater = setup();
    updater.page.showWhy = true;
    document.body.append(updater.page);
    await settle(updater.page);
    inside(updater.page, "[data-stop=next]").click();
    await settle(updater.page);
    expect(step(updater.page).localName).toBe("mc-media-why");
    inside(updater.page, "[data-stop=next]").click();
    await settle(updater.page);
    expect(step(updater.page).localName).toBe("mc-media-parts");
  });

  it("totals the parts, and a toggle changes the total", async () => {
    const { page } = setup();
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    // English: the cards (450 MB) and the music (696 MB).
    expect(inside(page, ".amount").textContent).toBe("1.1 GB");
    inside(page, "[data-stop='part:music']").click();
    await settle(page);
    expect(inside(page, ".amount").textContent).toBe("450 MB");
    expect(inside(page, ".free .value").textContent).toBe("17.6 GB");
  });

  it("offers English alongside only in Spanish, off, and counts it when turned on", async () => {
    const { page } = setup();
    page.lang = "es";
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    const keep = inside(page, "[data-stop='part:keepEnglish']");
    expect(keep.getAttribute("aria-checked")).toBe("false");
    // Spanish cards (525) + music (696).
    expect(inside(page, ".amount").textContent).toBe("1,2 GB");
    keep.click();
    await settle(page);
    expect(inside(page, ".amount").textContent).toBe("1,7 GB");
  });

  it("counts the English fill-in only while the download would fetch it", async () => {
    const fill = {
      name: "card-art-es-fill",
      dir: "assets/card-art-locales/es/fill",
      size: 100e6,
      url: "",
      sha256: "ee",
    };
    // Room for the Spanish cards, English and music, but not with the fill-in on top.
    const { page } = setup({ freeBytes: 3.4e9 }, [...PACKS, fill]);
    page.lang = "es";
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    const download = () => inside(page, "[data-stop=download]");
    const without = download().textContent;
    inside(page, "[data-stop='part:keepEnglish']").click();
    await settle(page);
    // 525 + 450 + 696 MB, not 100 MB more: under twice the free space, so Download is open.
    expect(download().textContent).not.toBe(without);
    expect(download().textContent).toContain("1,7 GB");
    expect(download().hasAttribute("disabled")).toBe(false);
  });

  it("starts the download Wi-Fi only on Wi-Fi and moves to the splash", async () => {
    const { page, installs } = setup();
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=download]").click();
    await settle(page);
    expect(step(page).localName).toBe("mc-media-splash");
    expect(installs).toEqual([{ names: ["card-art-core", "music-title"], wifiOnly: true }]);
  });

  it("asks on mobile data, and Wait for Wi-Fi starts a Wi-Fi-only download", async () => {
    const { page, installs } = setup({ metered: true });
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    expect(inside(page, ".notice")).not.toBeNull();
    inside(page, "[data-stop=wifi]").click();
    await settle(page);
    expect(installs[0]!.wifiOnly).toBe(true);
  });

  it("tells the Title of a wait the player chose, until they choose mobile data (#1721)", async () => {
    localStorage.removeItem(MEDIA_SETUP_KEY);
    const { page, emit, store } = setup({ metered: true });
    await store.refresh();
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=wifi]").click();
    await settle(page);
    expect(readMediaSetup().waitKnown).toEqual(["aa", "dd"]);
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 450e6, error: "metered" });
    emit({ name: "music-title", phase: "failed", received: 0, total: 696e6, error: "metered" });
    await settle(page);
    inside(page, "[data-stop=mobile]").click();
    expect(readMediaSetup().waitKnown).toEqual([]);
    localStorage.removeItem(MEDIA_SETUP_KEY);
  });

  it("leaves on Not now", async () => {
    const { page, exits, installs } = setup();
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=later]").click();
    expect(exits).toEqual(["later"]);
    expect(installs).toEqual([]);
  });

  it("downloads nothing after Not now pressed while Download still looks at the folder", async () => {
    localStorage.removeItem(MEDIA_SETUP_KEY);
    const { page, exits, installs } = setup();
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=download]").click();
    inside(page, "[data-stop=later]").click();
    await settle(page);
    expect(exits).toEqual(["later"]);
    expect(installs).toEqual([]);
    expect(readMediaSetup().playNow).toBe(false);
  });

  it("shows the splash numbers, and leaves once the cards are in while the music goes on", async () => {
    const { page, exits, emit } = setup();
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=download]").click();
    await settle(page);
    emit({ name: "card-art-core", phase: "download", received: 225e6, total: 450e6 });
    await settle(page);
    // 225 of 1146 MB.
    expect(inside(page, ".pct").textContent).toBe("20%");
    expect(inside(page, ".done").textContent).toBe("225 MB / 1.1 GB");
    expect(inside(page, ".current").textContent).toBe("Cards · Core Set");
    expect(inside(page, ".parts").children).toHaveLength(2);
    expect(exits).toEqual([]);
    emit({ name: "card-art-core", phase: "done", received: 450e6, total: 450e6 });
    emit({ name: "music-title", phase: "download", received: 1, total: 696e6 });
    await settle(page);
    expect(exits).toEqual(["done"]);
  });

  it.each([
    ["en", "500 MB / 1.2 GB", "1.1 / 1.2 GB"],
    ["es", "500 MB / 1,2 GB", "1,1 / 1,2 GB"],
  ] as const)("writes a part's size so far with its own unit while the two differ (%s)", async (lang, mixed, same) => {
    const big = ["card-art-core", "card-art-es"].map((name, i) => ({ ...PACKS[i]!, size: 1.2e9 }));
    const { page, emit } = setup({}, big);
    page.lang = lang;
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=download]").click();
    await settle(page);
    const name = lang === "en" ? "card-art-core" : "card-art-es";
    const size = () => inside(page, ".part .size").textContent;
    emit({ name, phase: "download", received: 500e6, total: 1.2e9 });
    await settle(page);
    expect(size()).toBe(mixed);
    emit({ name, phase: "download", received: 1.1e9, total: 1.2e9 });
    await settle(page);
    expect(size()).toBe(same);
  });

  it("does not end as done while the run under way (music from Settings) lacks the cards, and ends once they are in", async () => {
    const { page, exits, emit, store, installs, finish } = setup();
    document.body.append(page);
    await settle(page);
    // The music is already downloading when the player presses Download for the cards and the music.
    await store.start("en", new Set(["music"]));
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=download]").click();
    await settle(page);
    emit({ name: "music-title", phase: "done", received: 696e6, total: 696e6 });
    await settle(page);
    expect(exits).toEqual([]);
    expect(step(page).localName).toBe("mc-media-splash");
    // The music run ends: the queued cards start, and the flow ends only once they are in.
    finish();
    await settle(page);
    expect(installs.at(-1)?.names).toContain("card-art-core");
    expect(exits).toEqual([]);
    emit({ name: "card-art-core", phase: "done", received: 450e6, total: 450e6 });
    await settle(page);
    expect(exits).toEqual(["done"]);
  });

  it("does not end as done when its Download is queued behind another start still setting up", async () => {
    const { page, exits, store } = setup();
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    // The music player's Download is still inside its start (plan empty) when the player presses Download.
    const other = store.start("en", new Set(["music"]));
    inside(page, "[data-stop=download]").click();
    await other;
    await settle(page);
    expect(exits).toEqual([]);
    expect(step(page).localName).toBe("mc-media-splash");
  });

  it("stays on the parts and says so when the folder the player chose is not there (#1827)", async () => {
    localStorage.clear();
    const state: Partial<MediaState> = { stays: true };
    const { page, installs, exits, emit, finish } = setup(state);
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    // Unplugged while the flow is open.
    Object.assign(state, { missing: true, freeBytes: 0 });
    for (let press = 0; press < 2; press += 1) {
      inside(page, "[data-stop=download]").click();
      await settle(page);
      await settle(page);
      expect(step(page).localName).toBe("mc-media-parts");
      expect(inside(page, ".notice").textContent).toContain("isn't there");
    }
    expect([installs, exits]).toEqual([[], []]);
    expect(readMediaSetup()).toMatchObject({ finished: false, playNow: false });
    // Back again: the same button goes on.
    Object.assign(state, { missing: false, freeBytes: 18e9 });
    inside(page, "[data-stop=download]").click();
    await settle(page);
    await settle(page);
    expect(installs).toHaveLength(1);
    expect(step(page).localName).toBe("mc-media-splash");
    // Gone during the download: Try again goes back too, and never waits on a download that won't start.
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 450e6, error: "gone" });
    emit({ name: "music-title", phase: "failed", received: 0, total: 696e6, error: "gone" });
    finish();
    Object.assign(state, { missing: true, freeBytes: 0 });
    await settle(page);
    inside(page, "[data-stop=retry]").click();
    await settle(page);
    await settle(page);
    expect(step(page).localName).toBe("mc-media-parts");
    expect(exits).toEqual([]);
  });

  it("does not end as done on an earlier run's cards in another language", async () => {
    const { page, exits, emit, store } = setup();
    // A Spanish run's cards just reported done; its finish is not in yet when the player, now in English, presses Download.
    await store.start("es", new Set(["cards"]));
    emit({ name: "card-art-es", phase: "done", received: 525e6, total: 525e6 });
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=download]").click();
    await settle(page);
    expect(exits).toEqual([]);
  });

  it("does not end as done on an earlier plan whose cards cover only some of the missing card packs", async () => {
    const two: MediaPackRequest[] = [
      ...PACKS,
      { name: "card-art-wave2", dir: "assets/card-art/bundles/wave2", size: 300e6, url: "", sha256: "ee" },
    ];
    const { page, exits, emit, store } = setup({}, two);
    // A fill-in style plan of one card pack reported done; its finish is not in yet when the player presses Download.
    await store.start("en", new Set(["cards"]), { skip: new Set(["card-art-wave2"]) });
    emit({ name: "card-art-core", phase: "done", received: 450e6, total: 450e6 });
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=download]").click();
    await settle(page);
    expect(exits).toEqual([]);
  });

  it("offers Try again only once the run has finished", async () => {
    const { page, emit } = setup();
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=download]").click();
    await settle(page);
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 450e6, error: "network" });
    await settle(page);
    expect(inside(page, ".failure")).not.toBeNull();
    expect(inside(page, "[data-stop=retry]")).toBeNull();
    emit({ name: "music-title", phase: "done", received: 696e6, total: 696e6 });
    await settle(page);
    expect(inside(page, "[data-stop=retry]")).not.toBeNull();
  });

  it("says a failure with Try again, and Play now leaves early", async () => {
    localStorage.removeItem("mc-media-setup");
    const { page, exits, emit, installs, finish } = setup();
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=download]").click();
    await settle(page);
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 450e6, error: "network" });
    await settle(page);
    expect(inside(page, ".failure")).not.toBeNull();
    // A Retry waits until nothing else is downloading (the shell refuses a second install while one runs).
    emit({ name: "music-title", phase: "done", received: 696e6, total: 696e6 });
    finish();
    await settle(page);
    inside(page, "[data-stop=retry]").click();
    await settle(page);
    expect(installs).toHaveLength(2);
    inside(page, "[data-stop=play]").click();
    expect(exits).toEqual(["play"]);
    // Play now is not "finished": the cards are still on their way, with the player's Wi-Fi choice kept.
    expect(JSON.parse(localStorage.getItem("mc-media-setup")!)).toMatchObject({ finished: false, playNow: true });
  });

  describe("in a rerun from Settings", () => {
    const FINISHED = { finished: true, whySeen: true, parts: ["cards", "music"], playNow: false };

    async function onParts() {
      localStorage.setItem("mc-media-setup", JSON.stringify(FINISHED));
      restartMediaSetup();
      const ctx = setup();
      document.body.append(ctx.page);
      await settle(ctx.page);
      inside(ctx.page, "[data-stop=next]").click();
      await settle(ctx.page);
      expect(step(ctx.page).localName).toBe("mc-media-parts");
      return ctx;
    }

    it("puts the finished record back on Not now, with no snapshot left", async () => {
      const { page, exits } = await onParts();
      expect(JSON.parse(localStorage.getItem("mc-media-setup")!)).toMatchObject({ finished: false, parts: [] });
      inside(page, "[data-stop=later]").click();
      expect(exits).toEqual(["later"]);
      const record = JSON.parse(localStorage.getItem("mc-media-setup")!);
      expect(record).toMatchObject({ finished: true, parts: ["cards", "music"] });
      expect(record).not.toHaveProperty("before");
    });

    it("drops the snapshot on Play now and keeps the download going as a Play now", async () => {
      const { page, exits, emit } = await onParts();
      inside(page, "[data-stop=download]").click();
      await settle(page);
      emit({ name: "card-art-core", phase: "failed", received: 0, total: 450e6, error: "network" });
      await settle(page);
      inside(page, "[data-stop=play]").click();
      expect(exits).toEqual(["play"]);
      const record = JSON.parse(localStorage.getItem("mc-media-setup")!);
      expect(record).toMatchObject({ finished: false, playNow: true });
      expect(record).not.toHaveProperty("before");
    });
  });

  it("tells its route each step it draws, so the controls become focus stops", async () => {
    const { page } = setup();
    const steps: string[] = [];
    page.addEventListener("mc-media-step", (event) => steps.push((event as CustomEvent<{ step: string }>).detail.step));
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    expect(steps[0]).toBe("language");
    expect(steps.at(-1)).toBe("parts");
  });

  it("takes Start's glyph off a blocked Download, and puts it back when a part turned off makes room", async () => {
    const { page } = setup({ freeBytes: 1.5e9 });
    page.confirmGlyph = {
      specs: [{ kind: "key" as const, label: "A" }],
      width: 20,
      height: 20,
      ground: "ink" as const,
      openness: 1,
    };
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    const glyph = () => (step(page) as HTMLElement & { confirmGlyph: unknown }).confirmGlyph;
    expect(inside(page, "[data-stop=download]").hasAttribute("disabled")).toBe(true);
    expect(glyph()).toBeUndefined();
    inside(page, "[data-stop='part:music']").click();
    await settle(page);
    expect(inside(page, "[data-stop=download]").hasAttribute("disabled")).toBe(false);
    expect(glyph()).toBe(page.confirmGlyph);
  });

  it("tells its route again only when the controls change, not on each progress tick", async () => {
    const { page, emit } = setup();
    let told = 0;
    page.addEventListener("mc-media-step", () => told++);
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=download]").click();
    await settle(page);
    const onSplash = told;
    for (const received of [1e6, 100e6, 200e6]) {
      emit({ name: "card-art-core", phase: "download", received, total: 450e6 });
      await settle(page);
    }
    expect(told).toBe(onSplash);
    // Try again appears: the route must read it as a stop.
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 450e6, error: "network" });
    emit({ name: "music-title", phase: "done", received: 696e6, total: 696e6 });
    await settle(page);
    expect(inside(page, "[data-stop=retry]")).not.toBeNull();
    expect(told).toBe(onSplash + 1);
  });

  it("tells its route when the mobile data button appears", async () => {
    const { page, emit } = setup();
    const seen: (string | undefined)[] = [];
    page.addEventListener("mc-media-step", () =>
      seen.push(step(page).shadowRoot!.querySelector<HTMLElement>("[data-stop=mobile]")?.dataset.stop),
    );
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=download]").click();
    await settle(page);
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 450e6, error: "metered" });
    emit({ name: "music-title", phase: "failed", received: 0, total: 696e6, error: "metered" });
    await settle(page);
    expect(seen.at(-1)).toBe("mobile");
  });

  it("blocks a download when the free space is 0 or under twice its size", async () => {
    const { page } = setup({ freeBytes: 0 });
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    expect(inside(page, "[data-stop=download]").hasAttribute("disabled")).toBe(true);
  });

  it.each([
    ["the first launch", false],
    ["a rerun, whose choice a launch after iOS ended the game does not know", true],
  ])("says on an iPhone that the download goes on in another app or with the screen locked: %s", async (_, rerun) => {
    localStorage.removeItem(MEDIA_SETUP_KEY);
    if (rerun) {
      markSetupFinished(new Set(["cards"]));
      restartMediaSetup();
    }
    const { page, store } = setup({ resumes: true });
    await store.refresh();
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=download]").click();
    await settle(page);
    expect(step(page).shadowRoot!.textContent!.includes("lock the screen")).toBe(!rerun);
    localStorage.removeItem(MEDIA_SETUP_KEY);
  });

  it("counts what a stopped download left on disk as room it has already", async () => {
    const blocked = async (state: Partial<MediaState>) => {
      const { page } = setup({ freeBytes: 1.5e9, ...state });
      document.body.append(page);
      await settle(page);
      inside(page, "[data-stop=next]").click();
      await settle(page);
      return inside(page, "[data-stop=download]").hasAttribute("disabled");
    };
    expect(await blocked({})).toBe(true);
    expect(await blocked({ partials: { bb: 525e6 } })).toBe(true);
    expect(await blocked({ partials: { aa: 450e6, dd: 400e6 } })).toBe(false);
  });

  it.each([
    [{ resumes: true }, false, true],
    [{}, false, false],
    [{ resumes: true }, true, false],
  ])("notes the switch to mobile data for the next launch (%o, a rerun: %s)", async (state, rerun, noted) => {
    localStorage.removeItem(MEDIA_SETUP_KEY);
    if (rerun) {
      markSetupFinished(new Set(["cards"]));
      restartMediaSetup();
    }
    const { page, store, emit } = setup(state);
    await store.refresh();
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=download]").click();
    await settle(page);
    expect(readMediaSetup()).toMatchObject({ playNow: noted, wifiOnly: noted });
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 450e6, error: "metered" });
    emit({ name: "music-title", phase: "failed", received: 0, total: 696e6, error: "metered" });
    await settle(page);
    inside(page, "[data-stop=mobile]").click();
    await settle(page);
    expect(readMediaSetup()).toMatchObject({ playNow: noted, wifiOnly: false });
    localStorage.removeItem(MEDIA_SETUP_KEY);
  });

  it("waits for Wi-Fi with a mobile data button, which starts the download without the Wi-Fi stop", async () => {
    const { page, installs, emit, finish } = setup();
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=download]").click();
    await settle(page);
    emit({ name: "card-art-core", phase: "failed", received: 0, total: 450e6, error: "metered" });
    emit({ name: "music-title", phase: "failed", received: 0, total: 696e6, error: "metered" });
    finish();
    await settle(page);
    expect(inside(page, "[data-stop=retry]")).toBeNull();
    inside(page, "[data-stop=mobile]").click();
    await settle(page);
    expect(installs.at(-1)!.wifiOnly).toBe(false);
  });
  it("B goes one step back: parts to language, parts to why for an updater, why to language; the first step stays", async () => {
    const fresh = setup();
    document.body.append(fresh.page);
    await settle(fresh.page);
    expect(fresh.page.goBack()).toBe(false);
    inside(fresh.page, "[data-stop=next]").click();
    await settle(fresh.page);
    expect(step(fresh.page).localName).toBe("mc-media-parts");
    expect(fresh.page.goBack()).toBe(true);
    await settle(fresh.page);
    expect(step(fresh.page).localName).toBe("mc-media-language");
    fresh.page.remove();

    const updater = setup();
    updater.page.showWhy = true;
    document.body.append(updater.page);
    await settle(updater.page);
    inside(updater.page, "[data-stop=next]").click();
    await settle(updater.page);
    inside(updater.page, "[data-stop=next]").click();
    await settle(updater.page);
    expect(step(updater.page).localName).toBe("mc-media-parts");
    expect(updater.page.goBack()).toBe(true);
    await settle(updater.page);
    expect(step(updater.page).localName).toBe("mc-media-why");
    expect(updater.page.goBack()).toBe(true);
    await settle(updater.page);
    expect(step(updater.page).localName).toBe("mc-media-language");
  });

  it("B does nothing on the splash, where a download is under way", async () => {
    const { page, installs } = setup();
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    inside(page, "[data-stop=download]").click();
    await settle(page);
    expect(installs.length).toBe(1);
    expect(step(page).localName).toBe("mc-media-splash");
    expect(page.goBack()).toBe(false);
    expect(step(page).localName).toBe("mc-media-splash");
  });

  it("the Back buttons on why and parts go back, and show the B glyph for a pad", async () => {
    const { page } = setup();
    const glyph = {
      specs: [{ kind: "key" as const, label: "B" }],
      width: 20,
      height: 20,
      ground: "paper" as const,
      openness: 1,
    };
    page.backGlyph = glyph;
    page.confirmGlyph = { ...glyph, ground: "ink" };
    document.body.append(page);
    await settle(page);
    // The first step has no Back, and its Continue carries the Start glyph.
    expect(inside(page, "[data-stop=back]")).toBeNull();
    expect(step(page).shadowRoot!.querySelectorAll("mc-glyph-hint")).toHaveLength(1);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    const hints = [...step(page).shadowRoot!.querySelectorAll<HTMLElement & { glyph: unknown }>("mc-glyph-hint")];
    expect(hints.map((h) => (h.glyph as typeof glyph).ground)).toEqual(["ink", "paper"]);
    inside(page, "[data-stop=back]").click();
    await settle(page);
    expect(step(page).localName).toBe("mc-media-language");
  });

  it("draws no glyph while none is given (touch or mouse)", async () => {
    const { page } = setup();
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    const hints = [...step(page).shadowRoot!.querySelectorAll<HTMLElement & { glyph: unknown }>("mc-glyph-hint")];
    expect(hints.every((h) => h.glyph === undefined)).toBe(true);
    expect(inside(page, "[data-stop=back]").textContent?.trim()).toBe("Back");
  });

  it("records the choice as the download starts where it outlives the game, so the next launch resumes it", async () => {
    const choose = async (state: { stays?: boolean; resumes?: boolean }) => {
      localStorage.removeItem(MEDIA_SETUP_KEY);
      const { page, store } = setup(state);
      await store.refresh();
      document.body.append(page);
      await settle(page);
      inside(page, "[data-stop=next]").click();
      await settle(page);
      inside(page, "[data-stop=download]").click();
      await settle(page);
      expect(step(page).localName).toBe("mc-media-splash");
      return readMediaSetup();
    };
    expect((await choose({})).playNow).toBe(false);
    expect((await choose({ resumes: true })).playNow).toBe(true);
    const record = await choose({ stays: true });
    expect(record.playNow).toBe(true);
    expect(record.parts).toContain("cards");
    // Every part the step showed, so the Title does not offer one the player left off (#1721).
    expect(record.asked).toEqual(["cards", "art", "music"]);
    localStorage.removeItem(MEDIA_SETUP_KEY);
  });
});

describe("mc-media-setup-page: Choose your table", () => {
  it("asks it between Language and what to download, and keeps the answer on the device", async () => {
    const { page } = setup();
    page.askTable = true;
    const used: string[] = [];
    page.useTable = (id) => used.push(id);
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    expect(step(page).localName).toBe("mc-table-choice");
    expect(page.goBack()).toBe(true);
    await settle(page);
    expect(step(page).localName).toBe("mc-media-language");
    inside(page, "[data-stop=next]").click();
    await settle(page);
    expect(localStorage.getItem(TABLE_ASKED_KEY)).toBeNull();
    step(page).dispatchEvent(new CustomEvent("mc-table-choice", { detail: { type: "use", id: "classic" } }));
    await settle(page);
    expect(step(page).localName).toBe("mc-media-parts");
    expect(localStorage.getItem(TABLE_ASKED_KEY)).toBe("1");
    expect(used).toEqual(["classic"]);
  });

  it("keeps the earlier answer on coming Back to it, with that row the one focus starts on", async () => {
    const { page } = setup();
    let saved: string | null = null;
    page.askTable = true;
    page.tableChoices = (lang) => layoutChoicesOf({ tableLayout: saved }, undefined, lang);
    page.useTable = (id) => (saved = id);
    document.body.append(page);
    await settle(page);
    inside(page, "[data-stop=next]").click();
    await settle(page);
    const middle = `table:${TABLE_LAYOUTS[1]!.id}`;
    inside(page, `[data-stop='${middle}']`).click();
    await settle(page);
    inside(page, "[data-stop=next]").dispatchEvent(new CustomEvent("mc-press"));
    await settle(page);
    expect(step(page).localName).toBe("mc-media-parts");
    expect(page.goBack()).toBe(true);
    await settle(page);
    expect(inside(page, "[role=radio][aria-checked=true]").dataset.stop).toBe(middle);
    expect(inside(page, "[data-first-stop]").dataset.stop).toBe(middle);
  });
});
