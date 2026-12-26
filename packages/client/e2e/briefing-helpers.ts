import type { Page } from "@playwright/test";
import { settle } from "./helpers.js";
import { clickStop, routeStops, screens } from "./wave6-helpers-a.js";

/**
 * Scrolls the Briefing panel so the first element whose own text contains `text` is in view: a text scrolled out of its panel is not
 * on screen to read (`__mcFindText`), as a player would have to scroll to it too.
 */
export async function revealText(page: Page, text: string): Promise<void> {
  await page.evaluate((needle) => {
    const visit = (node: ParentNode): boolean => {
      for (const element of Array.from(node.querySelectorAll("*"))) {
        const own = Array.from(element.childNodes)
          .filter((child) => child.nodeType === Node.TEXT_NODE)
          .map((child) => child.textContent ?? "")
          .join("");
        if (own.toLowerCase().includes(needle.toLowerCase())) {
          (element as HTMLElement).scrollIntoView({ block: "center" });
          return true;
        }
        if (element.shadowRoot && visit(element.shadowRoot)) return true;
      }
      return false;
    };
    const layer = document.getElementById("mc-outlet");
    if (layer) visit(layer);
  }, text);
  await settle(page);
}

const stopKeys = async (page: Page, scene: string): Promise<string[]> =>
  (await routeStops(page, scene))?.stops.map((s) => s.key) ?? [];

/** Answers the Briefing's calls with the first legal option until Open is offered. */
export async function answerBriefing(page: Page): Promise<void> {
  let lastSig = "";
  let repeats = 0;
  for (let step = 0; step < 60; step++) {
    const scenes = await screens(page);
    if (scenes.includes("CampaignOpener")) {
      await clickStop(page, "skip", "CampaignOpener");
      await settle(page);
      continue;
    }
    const keys = await stopKeys(page, "CampaignBriefing");
    if (keys.length === 0) {
      await settle(page);
      continue;
    }
    if (keys.includes("open")) return;
    const sig = keys.join("|");
    repeats = sig === lastSig ? repeats + 1 : 0;
    lastSig = sig;
    if (repeats > 12) throw new Error(`the Briefing is stuck, controls: ${sig}`);
    const first = (prefix: string): string | undefined => keys.find((k) => k.startsWith(prefix));
    const confirm = ["call-confirm", "rb-confirm", "role-confirm", "call-accept"].find((k) => keys.includes(k));
    const options = keys.filter((k) => k.startsWith("call-option:"));
    const pick =
      confirm ??
      first("role:") ??
      first("rb-card:") ??
      (options.length > 0 ? options[Math.min(repeats, options.length - 1)] : undefined) ??
      first("rb-chip:") ??
      keys.find((k) => k === "call-decline");
    if (!pick) {
      // While the issue composes the page offers neither a question nor Open: only a page that stays so is a fault.
      if (repeats > 6) throw new Error(`the Briefing asks something with no answerable control: ${sig}`);
      await settle(page);
      continue;
    }
    await clickStop(page, pick, "CampaignBriefing");
    await settle(page);
  }
  throw new Error("the Briefing never offered Open");
}
