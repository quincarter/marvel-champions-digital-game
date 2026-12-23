import type { ContentView } from "../../../protocol/admin-protocol.js";
import "../../../elements.js";

const VIEW: ContentView = {
  page: "content",
  title: "Content",
  subtitle: "",
  players: { welcome: "Hi", rule: "any", mods: null },
  storage: { rooms: { caption: "Stored rooms", empty: "None", columns: [], rows: [] }, total: "", backups: null },
  storageError: "",
};

async function show(over: Partial<ContentView> = {}) {
  const element = document.createElement("mc-admin-content-view");
  element.view = { ...VIEW, ...over };
  document.body.append(element);
  onTestFinished(() => element.remove());
  await element.updateComplete;
  const root = element.renderRoot;
  return {
    storage: root.querySelector("mc-admin-storage"),
    players: root.querySelector("mc-admin-content-players"),
    alert: root.querySelector("[role=alert]")?.textContent,
  };
}

it("shows what is stored beside what players see", async () => {
  const { storage, players, alert } = await show();
  expect(storage).not.toBeNull();
  expect(players).not.toBeNull();
  expect(alert).toBeUndefined();
});

it("keeps the players' column, and says so, when what is stored can't be read", async () => {
  const { storage, players, alert } = await show({ storage: null, storageError: "It can't be read." });
  expect(storage).toBeNull();
  expect(players).not.toBeNull();
  expect(alert).toBe("It can't be read.");
});
