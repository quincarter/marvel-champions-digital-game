import type { AdminOverview } from "../../api/admin-api.types.js";
import { textOf } from "../../i18n/index.js";
import { formatOf } from "../format.js";
import { overviewView } from "./page-views.js";

const NOW = 1_800_000_000_000;
const url = "https://github.com/quincarter/marvel-champions-digital-game/releases/tag/v1.10.0";
const overview = { name: "Attic", version: "1.9.0", startedAt: NOW, rooms: 0, people: 0, sockets: 0 };

describe.each(["en", "es"] as const)("a newer version on the overview (%s)", (lang) => {
  const update = (newer?: AdminOverview["newer"]) =>
    overviewView({ ...overview, ...(newer ? { newer } : {}) }, [], [], formatOf(lang, textOf(lang)), NOW).update;

  it("is not there until the server names one", () => expect(update()).toBeNull());

  it("says both versions and, in a container, the command", () => {
    const view = update({ version: "1.10.0", url, inContainer: true })!;
    expect(view.heading).toContain("1.10.0");
    expect(view.detail).toContain("1.9.0");
    expect(view.command.split("\n")).toEqual(["docker compose pull", "docker compose up -d"]);
    expect(view.notes.url).toBe(url);
  });

  it("gives no Docker command to a server that does not run in Docker", () => {
    const download = update({ version: "1.10.0", url, inContainer: false, fromDownload: true })!;
    expect(download).toMatchObject({ command: "", notes: { url } });
    expect(download.help).toBe(textOf(lang).updates.download);
    const view = update({ version: "1.10.0", url, inContainer: false })!;
    expect(view.command).toBe("");
    expect(view.help).not.toBe("");
  });
});
