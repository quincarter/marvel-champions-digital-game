// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type Phaser from "phaser";
import { tableViewFit } from "../../view/table-view-fit.js";
import { TableStage } from "./table-stage.js";

vi.mock("phaser", () => ({ default: { Core: { Events: { POST_RENDER: "postrender" } } } }));

let layer: HTMLElement;
vi.mock("../../dom/ui-layer.js", () => ({ uiLayer: () => layer }));

const div = (scene: string): HTMLElement => {
  const element = document.createElement("div");
  element.dataset["scene"] = scene;
  layer.append(element);
  return element;
};

function stage() {
  const frame = document.createElement("div");
  const canvas = document.createElement("canvas");
  frame.append(canvas);
  layer = document.createElement("div");
  const log = div("Board");
  const panel = div("TableViewOverlay");
  const toasts = document.createElement("mc-chrome-layer");
  layer.append(toasts);
  const domContainer = document.createElement("div");
  const heard: (() => void)[] = [];
  const refresh = vi.fn(() => canvas.style.scale);
  const scale = {
    gameSize: { width: 1440, height: 900 },
    on: (_: string, run: () => void) => heard.push(run),
    off: (_: string, run: () => void) => heard.splice(heard.indexOf(run), 1),
    refresh,
    resizeInterval: 500,
    updateCenter: () => {
      canvas.style.marginLeft = canvas.style.scale === "none" ? "10px" : "400px";
    },
  };
  const held = new TableStage(
    { canvas, scale, domContainer } as unknown as Phaser.Game,
    "TableViewOverlay",
    () => true,
  );
  return {
    held,
    scale,
    domContainer,
    frame,
    canvas,
    log,
    panel,
    toasts,
    refresh,
    resize: () => heard.forEach((run) => run()),
  };
}

const fit = tableViewFit(1440, 900);
const styles = (element: HTMLElement) => ({ css: element.style.cssText, inert: element.inert });

beforeEach(() => {
  HTMLElement.prototype.getAnimations ??= () => [];
});

describe("holding the live table smaller beside Table view's panel", () => {
  it("moves the table and what lies over it, and leaves the panel and the toasts to be pressed", () => {
    const { held, canvas, log, panel, toasts } = stage();
    held.hold(fit);
    for (const element of [canvas, log]) {
      expect(element.style.scale).toBe(String(fit.table.scale));
      expect(element.inert).toBe(true);
    }
    for (const element of [panel, toasts]) {
      expect(element.style.scale).toBe("");
      expect(element.inert).toBeFalsy();
    }
  });

  it("puts everything back as it was, however often it was moved", () => {
    const { held, canvas, log } = stage();
    canvas.style.outline = "1px solid red";
    log.style.transform = "translateX(3px)";
    log.inert = true;
    const before = [styles(canvas), styles(log)];
    held.hold(fit);
    held.hold(tableViewFit(1180, 820));
    // The table closed under the panel: nothing glided back first.
    held.drop();
    expect([styles(canvas), styles(log)]).toEqual(before);
  });

  it("keeps a panel small while its own slide moves it", () => {
    const { held, log } = stage();
    held.hold(fit);
    log.style.transform = "translate(0px, 40px)";
    held.follow();
    expect(log.style.scale).toBe(String(fit.table.scale));
    held.drop();
    expect(log.style.transform).toBe("translate(0px, 40px)");
  });

  it("takes in a panel that opens while it is held", () => {
    const { held } = stage();
    held.hold(fit);
    const choice = div("ChoiceOverlay");
    held.follow();
    expect(choice.inert).toBe(true);
    held.drop();
    expect(styles(choice)).toEqual({ css: "", inert: false });
  });

  it("brings a table still fading out back with the real one", async () => {
    const { held, frame } = stage();
    held.hold(fit);
    const picture = document.createElement("div");
    picture.dataset["tablePicture"] = "";
    picture.style.scale = String(fit.table.scale);
    frame.append(picture);
    held.follow();
    await held.release();
    expect(picture.style.scale).toBe("1");
    held.drop();
    expect(picture.style.scale).toBe("");
  });

  it("leaves alone a notice that opens as the table comes back", async () => {
    const { held } = stage();
    held.hold(fit);
    const notice = div("OptionNotice");
    const before = styles(notice);
    await held.release();
    held.drop();
    expect(styles(notice)).toEqual(before);
  });

  it("keeps Phaser from taking the smaller canvas for a resize, until it is whole again", () => {
    const { held, scale, refresh } = stage();
    held.hold(fit);
    expect(scale.resizeInterval).toBe(Infinity);
    held.drop();
    expect(scale.resizeInterval).toBe(500);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("centres the panels by the whole canvas when the window changes size", () => {
    const { held, canvas, domContainer, resize } = stage();
    held.hold(fit);
    resize();
    expect(domContainer.style.marginLeft).toBe("10px");
    expect(canvas.style.scale).toBe(String(fit.table.scale));
  });

  it("measures the canvas again after a resize, once it is whole", () => {
    const { held, refresh, resize } = stage();
    held.hold(fit);
    resize();
    held.drop();
    expect(refresh).toHaveReturnedWith("");
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
