// @vitest-environment happy-dom
import { beforeEach, describe, expect, test, vi } from "vitest";
import { en } from "../i18n/en.js";
import { es } from "../i18n/es.js";
import { bootRestoreWait } from "./restore-wait.js";

const boot: { holding?: boolean } = {};

beforeEach(() => {
  (window as unknown as { __mcBoot: typeof boot }).__mcBoot = boot;
  document.body.innerHTML = '<div id="mc-boot-loader" lang="es"><p class="mc-boot-line">Preparando…</p></div>';
});

describe("what a start that waits on an import shows", () => {
  test("its line in the loader's language, then the loader's own again", () => {
    const own = document.querySelector(".mc-boot-line")!;
    const wait = bootRestoreWait();
    wait.show("elsewhere", null);
    wait.show("elsewhere", null);
    // The loader's script still has its own line in hand.
    own.textContent = "Barajando…";
    expect([...document.querySelectorAll(".mc-boot-line")].map((line) => line.textContent)).toEqual([
      es["saveData.restoringElsewhere"],
    ]);
    expect(boot.holding).toBe(true);
    wait.hide();
    expect(document.querySelector(".mc-boot-line")).toBe(own);
    expect(boot.holding).toBe(false);
  });

  test("the button to start anyway, only while it is offered", () => {
    document.getElementById("mc-boot-loader")!.lang = "en";
    const wait = bootRestoreWait();
    const skip = vi.fn();
    wait.show("elsewhere", null);
    expect(document.querySelector("button")).toBeNull();
    wait.show("elsewhere", skip);
    wait.show("elsewhere", skip);
    const buttons = document.querySelectorAll("button");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]!.textContent).toBe(en["saveData.restoringElsewhere.start"]);
    buttons[0]!.click();
    expect(skip).toHaveBeenCalledOnce();
    wait.show("elsewhere", null);
    expect(document.querySelector("button")).toBeNull();
  });

  test("this page's own restore has its own line", () => {
    const wait = bootRestoreWait();
    wait.show("elsewhere", null);
    wait.show("here", null);
    expect(document.querySelector(".mc-boot-line")!.textContent).toBe(es["saveData.restoringHere"]);
    expect(document.querySelectorAll(".mc-boot-line")).toHaveLength(1);
    wait.show("here", () => undefined);
    expect(document.querySelector("button")!.textContent).toBe(es["title.savesStuckReload"]);
  });

  test("an import that did not finish: try again, or start the game", async () => {
    const wait = bootRestoreWait();
    for (const [index, again] of [true, false].entries()) {
      const asked = wait.ask();
      const buttons = [...document.querySelectorAll("button")];
      expect(buttons.map((button) => button.textContent)).toEqual([
        es["saveData.mods.retry"],
        es["saveData.restoringElsewhere.start"],
      ]);
      buttons[index]!.click();
      expect(await asked).toBe(again);
      wait.show("here", null);
      expect(document.querySelector("button")).toBeNull();
    }
    document.body.innerHTML = "";
    expect(await bootRestoreWait().ask()).toBe(false);
  });

  test("nothing to wait for, nothing touched", () => {
    const html = document.body.innerHTML;
    bootRestoreWait().hide();
    expect(document.body.innerHTML).toBe(html);
  });
});
