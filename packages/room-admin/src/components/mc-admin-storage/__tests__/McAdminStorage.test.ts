import { type AdminCommand, NO_FORM, type StorageView } from "../../../protocol/admin-protocol.js";
import * as store from "../../../store/admin.store.js";
import "../../../elements.js";

const VIEW: StorageView = {
  rooms: {
    caption: "Stored rooms",
    empty: "",
    columns: [
      { key: "room", label: "Room", narrow: "title" },
      { key: "actions", label: "Actions", narrow: "end" },
    ],
    rows: [
      {
        key: "r1",
        cells: [{ text: "Friday" }, { text: "", actions: [{ key: "open", label: "Open", name: "Open it" }] }],
      },
    ],
  },
  total: "1.4 MB",
  backups: {
    daily: { key: "dailyBackup", label: "Back up every day", on: false, detail: "", note: "", locked: "" },
    keep: { label: "Backups to keep", detail: "", value: "7" },
    failed: "",
    leftOut: "",
    table: {
      caption: "Backups",
      empty: "",
      columns: [
        { key: "saved", label: "Saved", narrow: "title" },
        { key: "actions", label: "Actions", narrow: "end" },
      ],
      rows: [
        {
          key: "20270115T090000000Z",
          cells: [
            { text: "Today" },
            { text: "", actions: [{ key: "download", label: "Download", name: "Download it" }] },
          ],
        },
      ],
    },
  },
};

async function mount() {
  const sent: AdminCommand[] = [];
  vi.spyOn(store, "send").mockImplementation((command) => void sent.push(command));
  const element = document.createElement("mc-admin-storage");
  element.view = VIEW;
  document.body.append(element);
  onTestFinished(() => {
    element.remove();
    vi.restoreAllMocks();
  });
  await element.updateComplete;
  const find = <T extends Element = HTMLElement>(selector: string) => element.renderRoot.querySelector<T>(selector)!;
  const press = (selector: string) => find(selector).dispatchEvent(new CustomEvent("mc-press"));
  const row = (table: string, key: string, action: string) =>
    find(`${table} mc-data-table`).dispatchEvent(
      new CustomEvent("mc-row-action", { detail: { row: key, action }, bubbles: true, composed: true }),
    );
  return { element, sent, find, press, row };
}

it("opens a room and downloads a backup", async () => {
  const { row } = await mount();
  const goTo = vi.spyOn(store, "goTo").mockImplementation(() => {});
  row(".rooms", "r1", "open");
  expect(goTo).toHaveBeenCalledWith("/rooms/r1");
  const clicked: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    clicked.push(this.getAttribute("href")!, String(this.hasAttribute("download")));
  });
  row(".backups", "20270115T090000000Z", "download");
  expect(clicked).toEqual(["/api/backups/20270115T090000000Z", "true"]);
});

it("saves a number only once it differs, and shows the server's after that", async () => {
  const { element, sent, find, press } = await mount();
  const save = () => find<HTMLElementTagNameMap["mc-button"]>(".save");
  expect(save().disabled).toBe(true);
  press(".save");
  find("mc-text-field").dispatchEvent(new CustomEvent("mc-input", { detail: { value: "14" } }));
  await element.updateComplete;
  expect(save().disabled).toBe(false);
  press(".save");
  expect(sent).toEqual([{ type: "keep-backups", keep: "14" }]);
  element.state = { ...NO_FORM, field: "keepBackups", done: "Saved.", attempt: 1 };
  await element.updateComplete;
  expect(find<HTMLElementTagNameMap["mc-text-field"]>("mc-text-field").value).toBe("7");
});

it("sends a picked file once, and waits while a backup is made or read", async () => {
  const { element, sent, find, press } = await mount();
  press(".now");
  const input = find<HTMLInputElement>("input");
  const pick = () => {
    Object.defineProperty(input, "files", { value: [new File(["x"], "rooms.mcrooms")], configurable: true });
    input.dispatchEvent(new Event("change"));
  };
  pick();
  expect(sent.map(({ type }) => type)).toEqual(["back-up", "restore-file"]);
  element.storing = "read";
  await element.updateComplete;
  pick();
  expect(sent).toHaveLength(2);
  for (const button of [".now", ".restore"]) {
    expect(find<HTMLElementTagNameMap["mc-button"]>(button).disabled).toBe(true);
  }
  element.storing = null;
  element.stored = { done: "", error: "That file is not a backup." };
  await element.updateComplete;
  expect(element.renderRoot.textContent).toContain("That file is not a backup.");
});

it("still shows the rooms when the server can't make backups", async () => {
  const { element, find } = await mount();
  element.view = { ...VIEW, backups: null };
  await element.updateComplete;
  expect(find(".rooms mc-data-table")).not.toBeNull();
  expect(find(".backups").textContent).toContain("Its log says why");
  expect(find("mc-button")).toBeNull();
});
