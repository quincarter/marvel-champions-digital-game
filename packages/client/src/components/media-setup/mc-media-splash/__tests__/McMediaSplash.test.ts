// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "../../mc-media-frame/mc-media-frame.js";
import "../mc-media-splash.js";

afterEach(() => document.body.replaceChildren());

/** A finger's press and release in the same place. */
function tap(element: Element): void {
  const at = { bubbles: true, composed: true, clientX: 5, clientY: 5, pointerId: 1, button: 0 };
  element.dispatchEvent(new PointerEvent("pointerdown", at));
  element.dispatchEvent(new PointerEvent("pointerup", at));
}

/** The click a phone sends after a finger's lift, which lands on whatever the next step drew there. */
const liftClick = (element: Element): boolean =>
  element.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true, detail: 1 }));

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

  it("answers a finger's tap on Play, Try again and mobile data, and not the click a lift on Download sends (#1831)", async () => {
    const heard: string[] = [];
    const press = async (set: Record<string, unknown>, stop: string): Promise<void> => {
      const el = document.createElement("mc-media-splash");
      Object.assign(el, { play: "Play now", failure: "", ...set });
      for (const type of ["mc-media-play", "mc-media-retry", "mc-media-mobile"])
        el.addEventListener(type, () => heard.push(type));
      document.body.append(el);
      await el.updateComplete;
      const button = el.shadowRoot!.querySelector<HTMLElement>(`[data-stop=${stop}]`)!;
      liftClick(button);
      expect(heard, `the click a lift elsewhere sends, on ${stop}`).toEqual([]);
      tap(button);
      el.remove();
    };
    await press({}, "play");
    expect(heard).toEqual(["mc-media-play"]);
    heard.length = 0;
    await press({ failure: "Some parts did not download.", retryLabel: "Try again" }, "retry");
    expect(heard).toEqual(["mc-media-retry"]);
    heard.length = 0;
    await press({ failure: "Waiting for Wi-Fi.", waiting: true, mobileLabel: "Use mobile data" }, "mobile");
    expect(heard).toEqual(["mc-media-mobile"]);
  });
});
