// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import "@mc/ui";
import "../mc-settings-offer.js";
import { composedContains, deepActiveElement, focusStopElement } from "../../../../dom/element-stops.js";
import type { PartDownloadOffer } from "../../../../view/part-download-offer.js";
import type { McSettingsOffer } from "../McSettingsOffer.js";

afterEach(() => document.body.replaceChildren());

const OFFER: PartDownloadOffer = {
  text: "These pictures are not downloaded yet.",
  notice: "",
  download: { label: "Download 90 MB" },
  wifi: { label: "Wait for Wi-Fi" },
  progress: null,
};

async function mount(offer: PartDownloadOffer): Promise<McSettingsOffer> {
  const el = document.createElement("mc-settings-offer");
  el.rowId = "core-art";
  el.offer = offer;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

const stop = (el: McSettingsOffer, key: string) =>
  el.shadowRoot!.querySelector<HTMLElement>(`[data-stop='row:core-art:${key}']`);

describe("mc-settings-offer", () => {
  it("says each button's press with its row's key", async () => {
    const el = await mount(OFFER);
    const heard = vi.fn();
    document.body.addEventListener("mc-settings", (event) => heard((event as CustomEvent).detail));
    stop(el, "download")!.click();
    await vi.waitFor(() => {
      focusStopElement(stop(el, "download-wifi")!);
      expect(composedContains(stop(el, "download-wifi")!, deepActiveElement()!)).toBe(true);
    });
    stop(el, "download-wifi")!.click();
    // That button goes once the download starts, so the focus is on the one that stays.
    expect(composedContains(stop(el, "download")!, deepActiveElement()!)).toBe(true);
    expect(heard.mock.calls).toEqual([
      [{ type: "press", key: "core-art:download" }],
      [{ type: "press", key: "core-art:download-wifi" }],
    ]);
    expect(el.shadowRoot!.querySelector("[role=status]")).toBeNull();
  });

  it("shows the notice, and why a disabled Download is off", async () => {
    const el = await mount({
      ...OFFER,
      notice: "Waiting for Wi-Fi.",
      download: { label: "Download 90 MB", disabled: "Not enough room." },
      wifi: null,
    });
    expect(el.shadowRoot!.querySelector("[role=status]")!.textContent).toBe("Waiting for Wi-Fi.");
    expect(stop(el, "download")!.hasAttribute("disabled")).toBe(true);
    expect(el.shadowRoot!.querySelector(".reason")!.textContent).toBe("Not enough room.");
    expect(stop(el, "download-wifi")).toBeNull();
  });

  it("shows the progress over a disabled Download, so the focus on it is not lost", async () => {
    const el = await mount({
      ...OFFER,
      download: { label: "Download 90 MB", disabled: "42%" },
      wifi: null,
      progress: { fraction: 0.42, line: "42%" },
    });
    expect(el.shadowRoot!.querySelector("mc-progress-bar")).toMatchObject({ fraction: 0.42, label: "42%" });
    expect(el.shadowRoot!.querySelector(".line")!.textContent).toBe("42%");
    expect(stop(el, "download")!.hasAttribute("disabled")).toBe(true);
    expect(el.shadowRoot!.querySelector(".reason")).toBeNull();
  });
});
