import { afterEach, describe, expect, it, vi } from "vitest";
import type { ScreenHost } from "../services/screen-host.js";
import { markTableChoiceAnswered, notePlainOpen, resetTableChoiceForTests } from "../view/table-choice.js";
import { mediaSetupPending } from "../views/media-setup/mount-media-setup.js";
import { SCENES } from "./keys.js";
import { showTableChoice, tableChoiceWanted } from "./table-choice-launch.js";

vi.mock("../views/media-setup/mount-media-setup.js", () => ({ mediaSetupPending: vi.fn(async () => false) }));

function host(running: readonly string[] = [SCENES.title]) {
  const launch = vi.fn();
  const screen = {
    key: SCENES.title,
    alive: () => true,
    isActive: (key: string) => running.includes(key),
    runningKeys: () => running,
    launch,
  } as unknown as ScreenHost;
  return { screen, launch };
}

afterEach(() => resetTableChoiceForTests());

describe("the table question over Title", () => {
  it("is wanted only on a plain open that has not answered", () => {
    expect(tableChoiceWanted()).toBe(false);
    notePlainOpen();
    expect(tableChoiceWanted()).toBe(true);
    markTableChoiceAnswered(null);
    expect(tableChoiceWanted()).toBe(false);
  });

  it("launches over Title", async () => {
    notePlainOpen();
    const { screen, launch } = host();
    await showTableChoice(screen);
    expect(launch).toHaveBeenCalledExactlyOnceWith(SCENES.tableChoice);
  });

  it("leaves it to the media flow when that is about to open", async () => {
    notePlainOpen();
    vi.mocked(mediaSetupPending).mockResolvedValueOnce(true);
    const { screen, launch } = host();
    await showTableChoice(screen);
    expect(launch).not.toHaveBeenCalled();
  });

  it("does not open over something else", async () => {
    notePlainOpen();
    const { screen, launch } = host([SCENES.title, SCENES.gamesList]);
    await showTableChoice(screen);
    expect(launch).not.toHaveBeenCalled();
  });
});
