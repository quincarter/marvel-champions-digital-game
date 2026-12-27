// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The scene is driven without Phaser: the overlay base is a stub that mounts the real element and presses it.
const fake = vi.hoisted(() => ({
  loose: true,
  draftListener: null as ((open: boolean) => void) | null,
  popOut: vi.fn<(roomId: string, draft: string) => Promise<boolean>>(),
  recall: vi.fn(),
}));

vi.mock("phaser", () => ({ default: {} }));
vi.mock("./overlay/overlay-scene.js", () => ({
  OverlayScene: class {
    sys = { isActive: () => true };
    scale = { gameSize: { width: 1440, height: 900 } };
    glyphs = { reset: () => undefined, glyph: () => undefined, settled: () => undefined };
    overlay: { element: HTMLElement } | null = null;
    options: { onPress: (key: string) => void } | null = null;
    close = vi.fn();
    timers: { run: () => void; removed: boolean }[] = [];
    time = {
      delayedCall: (_ms: number, run: () => void) => {
        const timer = { run, removed: false, remove: () => void (timer.removed = true) };
        this.timers.push(timer);
        return timer;
      },
    };
    shutdown: (() => void)[] = [];
    events = { once: (_name: string, run: () => void) => this.shutdown.push(run) };
    openOverlay(options: { onPress: (key: string) => void }) {
      this.options = options;
      const element = document.createElement("mc-room-chat-dialog");
      document.body.append(element);
      this.overlay = { element };
      return this.overlay;
    }
    takePress() {
      return true;
    }
    present(apply: (element: HTMLElement) => void, options: { then?: () => void }) {
      const element = this.overlay!.element as HTMLElement & { updateComplete: Promise<unknown> };
      apply(element);
      void element.updateComplete.then(() => options.then?.());
    }
  },
}));
vi.mock("../table-layouts/board-layout.js", () => ({
  boardLayout: () => ({ looseCards: fake.loose, formFactor: "desktop" }),
}));
vi.mock("../platform/chat-popout.js", () => ({ chatPopoutAvailable: () => true }));
vi.mock("./chat-popout-open.js", () => ({ popOutRoomChat: fake.popOut }));
vi.mock("../platform/room.js", () => ({
  roomState: () => ({ roomId: "r1", chat: [], connection: "connected", adminReadsChat: false }),
  onRoomState: (listener: (state: unknown) => void) => {
    listener({ roomId: "r1", chat: [], connection: "connected", adminReadsChat: false });
    return () => undefined;
  },
  onChatPopout: (listener: (open: boolean) => void) => {
    fake.draftListener = listener;
    listener(false);
    return () => undefined;
  },
  recallChatPopout: fake.recall,
  say: () => true,
}));

import type { McRoomChatDialog } from "../components/room-dialogs/mc-room-chat-dialog/McRoomChatDialog.js";
import { collectStops } from "../dom/element-stops.js";
import { keepChatDraft, keptChatDraft } from "../view/room-chat-draft.js";
import { RoomChatOverlay } from "./room-chat.js";

type Driven = RoomChatOverlay & {
  options: { onPress: (key: string) => void };
  close: ReturnType<typeof vi.fn>;
  timers: { run: () => void; removed: boolean }[];
  shutdown: (() => void)[];
  overlay: { element: McRoomChatDialog };
};

async function open(draft?: string): Promise<Driven> {
  const scene = new RoomChatOverlay() as Driven;
  scene.init(draft === undefined ? {} : { draft });
  scene.create();
  await settle(scene);
  return scene;
}
const settle = async (scene: Driven): Promise<void> => {
  for (let i = 0; i < 4; i++) await scene.overlay.element.updateComplete;
};
const root = (scene: Driven): ShadowRoot => scene.overlay.element.shadowRoot!;
const stops = (scene: Driven): string[] => collectStops(scene.overlay.element).map((stop) => stop.key);
const type = (scene: Driven, value: string): void =>
  void scene.overlay.element.dispatchEvent(new CustomEvent("mc-input", { detail: { value } }));

beforeEach(() => {
  fake.loose = true;
  fake.popOut.mockReset().mockResolvedValue(true);
  fake.recall.mockReset();
  keepChatDraft("r1", "");
});
afterEach(() => document.body.replaceChildren());

describe("the table's chat over loose cards", () => {
  it("has its window controls on the focus route", async () => {
    expect(stops(await open())).toEqual(expect.arrayContaining(["move", "popout", "close", "field", "send"]));
  });

  it("closes once the pop-out connects, not before", async () => {
    const scene = await open();
    type(scene, "half a line");
    scene.options.onPress("popout");
    await settle(scene);
    expect(fake.popOut).toHaveBeenCalledWith("r1", "half a line");
    expect(scene.close).not.toHaveBeenCalled();
    fake.draftListener!(true);
    expect(scene.close).toHaveBeenCalledOnce();
  });

  it("says a blocked pop-up for a few seconds, the time starting again on a second press", async () => {
    fake.popOut.mockResolvedValue(false);
    const scene = await open();
    const blocked = () => root(scene).querySelector('[role="status"]');
    for (let i = 0; i < 2; i++) {
      scene.options.onPress("popout");
      await Promise.resolve();
      await settle(scene);
    }
    expect(blocked()).not.toBeNull();
    expect(scene.timers.map((timer) => timer.removed)).toEqual([true, false]);
    scene.timers[1]!.run();
    await settle(scene);
    expect(blocked()).toBeNull();
  });

  it("shows the ready line while out, and brings it back into the field with the caret", async () => {
    const scene = await open("Are you still there?");
    fake.draftListener!(true);
    await settle(scene);
    expect(root(scene).querySelector(".waiting")!.textContent).toBe("Are you still there?");
    expect(stops(scene)).toEqual(expect.arrayContaining(["bring-back", "close"]));
    const focused = vi.spyOn(customElements.get("mc-text-field")!.prototype as { focusInput(): void }, "focusInput");
    scene.options.onPress("bring-back");
    expect(fake.recall).toHaveBeenCalledOnce();
    fake.draftListener!(false);
    await settle(scene);
    const field = scene.overlay.element.compose!;
    expect(field.value).toBe("Are you still there?");
    expect(focused.mock.contexts).toEqual([field.field]);
    focused.mockRestore();
  });

  it("keeps the unsent line for the next opening, and forgets it once sent", async () => {
    type(await open(), "not sent yet");
    document.body.replaceChildren();
    const again = await open();
    expect(again.overlay.element.compose!.value).toBe("not sent yet");
    again.overlay.element.dispatchEvent(
      new CustomEvent("mc-room-chat", { detail: { type: "send", via: "button", text: "not sent yet" } }),
    );
    document.body.replaceChildren();
    expect((await open()).overlay.element.compose!.value).toBe("");
  });

  it("shows and brings back what is typed in the window", async () => {
    const scene = await open("");
    fake.draftListener!(true);
    keepChatDraft("r1", "typed out there");
    await settle(scene);
    expect(root(scene).querySelector(".waiting")!.textContent).toBe("typed out there");
    fake.draftListener!(false);
    await settle(scene);
    expect(scene.overlay.element.compose!.value).toBe("typed out there");
  });

  it("does not show another room's line", async () => {
    keepChatDraft("r2", "for the other room");
    expect((await open()).overlay.element.compose!.value).toBe("");
  });

  it("leaves the kept line alone while a ready line is in the field", async () => {
    keepChatDraft("r1", "my own words");
    const scene = await open("Are you still there?");
    type(scene, "Are you still there??");
    scene.options.onPress("popout");
    expect(fake.popOut).toHaveBeenCalledWith("r1", "my own words");
    scene.overlay.element.dispatchEvent(
      new CustomEvent("mc-room-chat", { detail: { type: "send", via: "button", text: "Are you still there??" } }),
    );
    expect(keptChatDraft("r1")).toBe("my own words");
  });

  it("keeps no line on the default table", async () => {
    fake.loose = false;
    type(await open(), "not sent yet");
    document.body.replaceChildren();
    expect((await open()).overlay.element.compose!.value).toBe("");
  });
});
