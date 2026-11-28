// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import "@mc/ui";
import "../mc-inspect-notice";
import type { InspectNoticeInput } from "../../shared/inspect.types";

afterEach(() => document.body.replaceChildren());

async function notice(input: InspectNoticeInput) {
  const el = document.createElement("mc-inspect-notice");
  el.notice = input;
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-inspect-notice", () => {
  it("draws the heading, the words and the bold lines, and reflects its tone", async () => {
    const el = await notice({
      tone: "team",
      heading: "★ TEAM-UP",
      text: "Both are in play.",
      lines: ["Spider-Man", "Black Cat"],
      link: null,
    });
    expect(el.getAttribute("tone")).toBe("team");
    const root = el.shadowRoot!;
    expect(root.querySelector(".heading")!.textContent).toBe("★ TEAM-UP");
    expect(root.querySelector(".text")!.textContent).toBe("Both are in play.");
    expect([...root.querySelectorAll(".line")].map((l) => l.textContent)).toEqual(["Spider-Man", "Black Cat"]);
    expect(root.querySelector(".link")).toBeNull();
  });

  it("draws the rule link as a stop that presses with its query", async () => {
    const el = await notice({
      tone: "caution",
      heading: "SPENT FOR GOOD",
      text: "Removed.",
      lines: [],
      link: { label: "Rule: Removed from the campaign", query: "Removed from the campaign" },
    });
    const link = el.shadowRoot!.querySelector("mc-chip")!;
    expect(link.getAttribute("data-stop")).toBe("notice-link");
    expect(link.label).toBe("Rule: Removed from the campaign →");
    expect(link.action).toEqual({ type: "rules", query: "Removed from the campaign" });
  });
});
