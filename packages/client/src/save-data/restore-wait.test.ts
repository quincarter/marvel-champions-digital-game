// @vitest-environment happy-dom
import { beforeEach, describe, expect, test, vi } from "vitest";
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
    wait.show("elsewhere");
    wait.show("elsewhere");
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

  test("this page's own restore has its own line", () => {
    const wait = bootRestoreWait();
    wait.show("elsewhere");
    wait.show("here");
    expect(document.querySelector(".mc-boot-line")!.textContent).toBe(es["saveData.restoringHere"]);
    expect(document.querySelectorAll(".mc-boot-line")).toHaveLength(1);
    const reload = vi.fn();
    wait.show("here", reload);
    wait.show("here", reload);
    const buttons = document.querySelectorAll("button");
    expect([...buttons].map((button) => button.textContent)).toEqual([es["title.savesStuckReload"]]);
    buttons[0]!.click();
    expect(reload).toHaveBeenCalledOnce();
    wait.show("elsewhere");
    expect(document.querySelector("button")).toBeNull();
    // An import nothing is known of: its own line, and a reload for locks that work again.
    wait.show("unfinished", reload);
    expect(document.querySelector(".mc-boot-line")!.textContent).toBe(es["saveData.restoreUnknown"]);
    document.querySelector("button")!.click();
    expect(reload).toHaveBeenCalledTimes(2);
  });

  test("an import that did not finish: try again, or start the game", async () => {
    const wait = bootRestoreWait();
    for (const [index, again] of [true, false].entries()) {
      const asked = wait.ask();
      const buttons = [...document.querySelectorAll("button")];
      expect(buttons.map((button) => button.textContent)).toEqual([
        es["saveData.mods.retry"],
        es["saveData.importUnfinished.start"],
      ]);
      buttons[index]!.click();
      expect(await asked).toBe(again);
      wait.show("here");
      expect(document.querySelector("button")).toBeNull();
    }
    document.body.innerHTML = "";
    expect(await bootRestoreWait().ask()).toBe(false);
  });

  test("asked again with nothing drawn in between, as after a reload that did not come: the same buttons answer (PR #1447 review)", async () => {
    const wait = bootRestoreWait();
    const first = wait.ask();
    const buttons = [...document.querySelectorAll("button")];
    buttons[0]!.focus();
    buttons[0]!.click();
    expect(await first).toBe(true);
    for (const [index, again] of [true, false].entries()) {
      const answers: boolean[] = [];
      void wait.ask().then((answer) => answers.push(answer));
      // The player's focus stays where it was.
      expect([...document.querySelectorAll("button")]).toEqual(buttons);
      expect(document.activeElement).toBe(buttons[0]);
      buttons[index]!.click();
      await Promise.resolve();
      expect(answers).toEqual([again]);
    }
  });

  test("nothing to wait for, nothing touched", () => {
    const html = document.body.innerHTML;
    bootRestoreWait().hide();
    expect(document.body.innerHTML).toBe(html);
  });
});
