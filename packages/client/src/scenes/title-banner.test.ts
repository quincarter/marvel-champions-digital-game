// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import type { AvailableUpdate } from "../platform/update-check.js";
import { titleBannerOf, type TitleBannerHandlers, type TitleBannerState } from "./title-banner.js";

const media = {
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
