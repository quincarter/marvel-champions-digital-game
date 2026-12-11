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

describe("what a start waiting on another tab's import shows", () => {
  test("its line in the loader's language, then the loader's own again", () => {
    const own = document.querySelector(".mc-boot-line")!;
    const wait = bootRestoreWait();
    wait.show(null);
    wait.show(null);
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
    wait.show(null);
    expect(document.querySelector("button")).toBeNull();
    wait.show(skip);
    wait.show(skip);
    const buttons = document.querySelectorAll("button");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]!.textContent).toBe(en["saveData.restoringElsewhere.start"]);
    buttons[0]!.click();
    expect(skip).toHaveBeenCalledOnce();
    wait.show(null);
    expect(document.querySelector("button")).toBeNull();
  });

  test("nothing to wait for, nothing touched", () => {
    const html = document.body.innerHTML;
    bootRestoreWait().hide();
    expect(document.body.innerHTML).toBe(html);
  });
});
