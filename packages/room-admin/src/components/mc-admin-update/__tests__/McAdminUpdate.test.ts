import type { UpdateView } from "../../../protocol/admin-protocol.js";
import "../../../elements.js";

const VIEW: UpdateView = {
  heading: "Version 1.10.0 is out",
  detail: "This server runs 1.9.0.",
  command: "docker compose pull",
  commandLabel: "Run this",
  help: "Rooms are kept.",
  notes: { label: "What's new", url: "https://github.com/x/releases/tag/v1.10.0" },
};

async function make(view: UpdateView) {
  const element = document.createElement("mc-admin-update");
  element.view = view;
  document.body.append(element);
  await element.updateComplete;
  onTestFinished(() => element.remove());
  return element.renderRoot;
}

describe("mc-admin-update", () => {
  it("offers the command to copy, and opens the release notes in a tab of their own", async () => {
    const root = await make(VIEW);
    expect(root.querySelector("mc-admin-copy-text")).toMatchObject({ text: VIEW.command, help: VIEW.help });
    const link = root.querySelector("a")!;
    expect(link.href).toBe(VIEW.notes.url);
    expect([link.target, link.rel]).toEqual(["_blank", "noopener noreferrer"]);
  });

  it("shows only the words where there is no command", async () => {
    const root = await make({ ...VIEW, command: "" });
    expect(root.querySelector("mc-admin-copy-text")).toBeNull();
    expect(root.textContent).toContain("Rooms are kept.");
  });
});
