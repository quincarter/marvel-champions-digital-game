// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../../mc-media-frame/mc-media-frame.js";
import "../mc-media-splash.js";

afterEach(() => document.body.replaceChildren());

describe("mc-media-splash", () => {
  it("draws the numbers, the part list and Play now", async () => {
    const el = document.createElement("mc-media-splash");
    el.percent = "46%";
    el.doneLabel = "314 MB / 684 MB";
    el.fraction = 0.46;
    el.speed = "9.8 MB/s";
    el.left = "about 1 min left";
    el.current = "Cards · Core Set";
    el.parts = [
      { name: "Cards", state: "Done", size: "450 MB", status: "done" },
      { name: "Music", state: "Next", size: "696 MB", status: "queued" },
    ];
    el.play = "Play now";
    document.body.append(el);
    await el.updateComplete;
    const root = el.shadowRoot!;
    expect(root.querySelector(".pct")!.textContent).toBe("46%");
    expect(root.querySelector(".done")!.textContent).toBe("314 MB / 684 MB");
    expect(root.querySelector("[role=progressbar]")!.getAttribute("aria-valuenow")).toBe("46");
    expect(root.querySelector(".current")!.textContent).toBe("Cards · Core Set");
    expect(root.querySelectorAll(".part")).toHaveLength(2);
    expect(root.querySelector(".failure")).toBeNull();
    let play = 0;
    el.addEventListener("mc-media-play", () => (play += 1));
    root.querySelector<HTMLElement>("[data-stop=play]")!.click();
    expect(play).toBe(1);
  });

  it("shows a failure with Try again", async () => {
    const el = document.createElement("mc-media-splash");
    el.failure = "Some parts did not download.";
    el.retryLabel = "Try again";
    document.body.append(el);
    await el.updateComplete;
    let retry = 0;
    el.addEventListener("mc-media-retry", () => (retry += 1));
    el.shadowRoot!.querySelector<HTMLElement>("[data-stop=retry]")!.click();
    expect(retry).toBe(1);
  });
});
