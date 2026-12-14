import type { OutsideWayView } from "../../../protocol/admin-protocol.js";
import "../../../elements.js";

const WAYS: OutsideWayView[] = [
  {
    key: "caddy",
    label: "Caddy",
    detail: "d",
    intro: "Forward 80 and 443.",
    blocks: [{ label: "Caddyfile", code: "a.example {}", help: "" }],
    outro: "Then turn on Behind a proxy.",
  },
  {
    key: "tunnel",
    label: "Cloudflare Tunnel",
    detail: "d",
    intro: "Make a tunnel.",
    blocks: [{ label: "Service", code: "TUNNEL_TOKEN: paste-your-token-here", help: "Keep it private." }],
    outro: "",
  },
  { key: "home", label: "Home network only", detail: "d", intro: "Nothing to open.", blocks: [], outro: "" },
];

async function make(first: "caddy" | "home" = "caddy") {
  const element = document.createElement("mc-admin-outside-access");
  Object.assign(element, { ways: WAYS, first });
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => element.remove());
  const way = () => element.renderRoot.querySelector<HTMLElement>(".way")!;
  const choose = async (value: string) => {
    element.renderRoot
      .querySelector("mc-admin-choice")!
      .dispatchEvent(new CustomEvent("mc-admin-choose", { detail: { value }, bubbles: true, composed: true }));
    await element.updateComplete;
  };
  return { element, way, choose };
}

describe("mc-admin-outside-access", () => {
  it("shows the first way with its sentences and text to copy, and offers the three", async () => {
    const { element, way } = await make();
    expect(element.renderRoot.querySelector("mc-admin-choice")).toMatchObject({ value: "caddy" });
    expect(way().dataset.way).toBe("caddy");
    expect(way().querySelector("p")!.textContent).toBe("Forward 80 and 443.");
    expect(way().querySelector("mc-admin-copy-text")).toMatchObject({ label: "Caddyfile", text: "a.example {}" });
    expect([...way().querySelectorAll("p")].at(-1)!.textContent, "said after the text to copy").toBe(
      "Then turn on Behind a proxy.",
    );
  });

  it("starts on the home network for a server that is only there", async () => {
    const { way } = await make("home");
    expect(way().dataset.way).toBe("home");
  });

  it("changes the way shown to the one chosen, and keeps it when the settings are redrawn", async () => {
    const { element, way, choose } = await make();
    await choose("tunnel");
    expect(way().dataset.way).toBe("tunnel");
    expect(way().querySelector("mc-admin-copy-text")).toMatchObject({ help: "Keep it private." });
    element.ways = [...WAYS];
    await element.updateComplete;
    expect(way().dataset.way).toBe("tunnel");
  });
});
