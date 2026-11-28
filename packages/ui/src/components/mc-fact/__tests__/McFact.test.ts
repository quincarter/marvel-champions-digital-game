import { afterEach, describe, expect, it } from "vitest";
import "../mc-fact.js";

afterEach(() => document.body.replaceChildren());

async function fact(props: Partial<{ label: string; text: string; size: "regular" | "compact" }>) {
  const el = document.createElement("mc-fact");
  Object.assign(el, props);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

describe("mc-fact", () => {
  it("regular: shows its label over its words, and follows a change", async () => {
    const el = await fact({ label: "Obligation", text: "Financial Woes" });
    expect(el.getAttribute("size")).toBe("regular");
    expect(el.shadowRoot!.querySelector(".label")!.textContent).toBe("Obligation");
    expect(el.shadowRoot!.querySelector(".text")!.textContent).toBe("Financial Woes");
    el.text = "Obligacion";
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".text")!.textContent).toBe("Obligacion");
  });

  it("compact: the same parts, reflected for the smaller type", async () => {
    const el = await fact({ label: "Encounter sets", text: "Rhino", size: "compact" });
    expect(el.getAttribute("size")).toBe("compact");
    expect(el.shadowRoot!.querySelector(".label")!.textContent).toBe("Encounter sets");
    expect(el.shadowRoot!.querySelector(".text")!.textContent).toBe("Rhino");
  });
});
