// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { overlays } from "../services/overlays.js";
import type { AvailableUpdate } from "../platform/update-check.js";
import type { TitleStore } from "../shared/stores/title.store.js";
import { titleBannerFor, titleBannerOf, type TitleBannerHandlers, type TitleBannerState } from "./title-banner.js";

vi.mock("../services/overlays.js", () => ({ overlays: { openSettings: vi.fn() } }));

const media = {
  kind: "new" as const,
  heading: "MORE TO DOWNLOAD",
  detail: "Art",
  buttons: [{ key: "media-download", label: "Download", kind: "primary" as const }],
};
const state: TitleBannerState = {
  update: null,
  oldSave: false,
  readyVersion: null,
  savesStuck: false,
  steam: null,
  selfUpdate: null,
  updateFailed: false,
  media,
};
const handlers = (): TitleBannerHandlers => ({
  closeSavesStuck: vi.fn(),
  closeReady: vi.fn(),
  closeOldSave: vi.fn(),
  closeUpdate: vi.fn(),
  openUpdate: vi.fn(),
  pressMedia: vi.fn(),
});

it("offers media last: an update comes first, as it may change what there is to download (#1721)", () => {
  const update = { version: "9.9.9", notesUrl: "n", downloadUrl: "d", downloadDigest: null } as AvailableUpdate;
  expect(titleBannerOf({ ...state, update }, handlers())?.input.detail).toContain("9.9.9");
  const on = handlers();
  const banner = titleBannerOf(state, on)!;
  expect(banner.input).toMatchObject({ heading: media.heading, detail: "Art", buttons: media.buttons });
  banner.actions.get("media-download")!();
  banner.actions.get(banner.input.dismiss.key)!();
  expect(vi.mocked(on.pressMedia).mock.calls).toEqual([["media-download"], ["media-close"]]);
});

it("puts no media offer where a closed banner was: a double press would answer it unread (#1721)", () => {
  const update = { version: "9.9.9", notesUrl: "n", downloadUrl: "d", downloadDigest: null } as AvailableUpdate;
  const closable: Partial<TitleBannerState>[] = [
    { update },
    { oldSave: true },
    { readyVersion: "9" },
    { savesStuck: true },
  ];
  for (const shown of closable) {
    const holdMedia = vi.fn();
    const feeds = { ...state, ...shown, holdMedia } as unknown as TitleStore;
    const banner = titleBannerFor({ alive: () => true } as never, feeds, vi.fn())!;
    banner.actions.get(banner.input.dismiss.key)!();
    expect(holdMedia, JSON.stringify(shown)).toHaveBeenCalledOnce();
  }
});

it("opens Settings on the media folder, and puts nothing in the banner's place after Look again (#1827)", () => {
  const button = (key: string) => ({ key, label: key, kind: "primary" as const });
  const missing = { ...media, kind: "missing" as const, buttons: [button("media-look"), button("media-folder")] };
  const feeds = { ...state, media: missing, holdMedia: vi.fn(), checkMedia: vi.fn() };
  const banner = titleBannerFor({ alive: () => true } as never, feeds as unknown as TitleStore, vi.fn())!;
  banner.actions.get("media-folder")!();
  expect(overlays.openSettings).toHaveBeenCalledWith({ focus: { item: "media", tab: "more" } });
  expect(feeds.holdMedia).not.toHaveBeenCalled();
  banner.actions.get("media-look")!();
  expect(feeds.holdMedia).toHaveBeenCalledOnce();
  // Still missing, it says so again.
  expect(feeds.checkMedia).toHaveBeenCalledOnce();
});
