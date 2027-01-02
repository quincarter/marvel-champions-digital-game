/**
 * The wait after a mulligan (#1827), on the setup screen itself: what it holds back, what ends it, and what it leaves
 * alone. The game and its store updates are real; everything that draws is stood in for, and a button is pressed by the
 * `onClick` it was made with.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CORE_DEPS, coreScenario } from "@mc/cards";
import { applyCommand, createGame, legalActions, type Command, type GameEvent, type GameState } from "@mc/engine";
import type { GamepadIntent } from "../view/gamepad.js";
import { appendEvents, emptyLog } from "../view/log-lines.js";
import { shownLine } from "../view/log-words.js";
import { commandsMissed } from "../view/resumed-log.js";

const env = vi.hoisted(() => ({
  /** "screen" is the setup screen; "table" a layout's own table of loose cards. */
  mode: "screen" as "screen" | "table",
  detailsOpen: false,
  buttons: new Set<{ label: string; onClick: () => void }>(),
  /** Whole redraws, counted by the screen clearing itself. */
  draws: 0,
  /** The words drawn since then. */
  texts: [] as string[],
  launched: [] as string[],
  goneTo: [] as string[],
  goneWith: undefined as unknown,
  intent: null as unknown as (intent: string) => void,
  room: null as unknown as (room: unknown) => void,
  /** Another device's seat, when a room is on. */
  heldSeat: null as null | string,
  session: null as unknown,
  /** The table of loose cards' motion: whether one is running, how often it was finished, and Continue's own. */
  busy: false,
  finishes: 0,
  closes: false,
  /** The intent the next key or pad press carries, and the listeners it reaches, in the order they were bound. */
  intentOfPress: "activate",
  keys: [] as ((event: unknown) => void)[],
  pad: [] as ((pad: unknown, button: unknown) => void)[],
}));

/** Anything drawn: every read or call answers with another of the same. */
const drawn = vi.hoisted(() => {
  const make = (): unknown =>
    new Proxy(function () {}, {
      get: (_t, key) =>
        key === "then"
          ? undefined
          : key === Symbol.toPrimitive
            ? () => 10
            : key === "list"
              ? []
              : key === "width" || key === "height" || key === "displayWidth"
                ? 10
                : make(),
      apply: () => make(),
    });
  return make;
});

vi.mock("phaser", () => {
  class Scene {
    constructor() {
      Object.assign(this, {
        add: new Proxy(drawn() as object, {
          get: (target, key) =>
            key === "text"
              ? (_x: number, _y: number, words: string) => (env.texts.push(words), drawn())
              : Reflect.get(target, key),
        }),
        make: drawn(),
        cameras: drawn(),
        children: { list: [], bringToTop() {} },
        scale: { gameSize: { width: 1440, height: 900 }, on() {}, off() {} },
        input: {
          on() {},
          off() {},
          keyboard: {
            on: (event: string, run: (event: unknown) => void) => void (event === "keydown" && env.keys.push(run)),
            off() {},
          },
          gamepad: {
            on: (event: string, run: (pad: unknown, button: unknown) => void) =>
              void (event === "down" && env.pad.push(run)),
            off() {},
          },
        },
        events: {
          once: (event: string, run: () => void) => void (event === "create" && queueMicrotask(run)),
          on() {},
          off() {},
        },
        sys: { isActive: () => true },
        scene: {
          launch: (key: string) => env.launched.push(key),
          stop() {},
          isActive: () => false,
          isSleeping: () => false,
          get: () => null,
        },
      });
    }
  }
  return { default: { Scene, Scenes: { Events: { SHUTDOWN: "shutdown", CREATE: "create" } } } };
});
vi.mock("../ui/widgets.js", () => ({
  McButton: class {
    constructor(_scene: unknown, options: { label: string; onClick: () => void }) {
      env.buttons.add(options);
      this.destroy = () => void env.buttons.delete(options);
    }
    destroy: () => void;
  },
  McSelectionRing: class {
    show(): void {}
    destroy(): void {}
  },
  fitText() {},
  label: () => drawn(),
  paintDotGrid() {},
  paintPanel() {},
}));
vi.mock("../ui/destroy-children.js", () => ({
  destroyChildren: () => {
    env.draws++;
    env.texts.length = 0;
  },
}));
vi.mock("../ui/glyph-hints.js", () => ({
  GlyphHints: class {
    button(): void {}
    legend(): void {}
    refresh(): void {}
    reset(): void {}
    dispose(): void {}
  },
}));
vi.mock("../ui/card-hover-preview.js", () => ({
  HoverPreview: class {
    onDraw(): void {}
    destroy(): void {}
  },
  hoverCardsOf: () => new Map(),
  isMousePointer: () => false,
  noteHoverCard() {},
  resetHoverCards() {},
}));
vi.mock("../ui/theme.js", () => ({ cssOf: () => "#000", textStyle: () => ({}) }));
vi.mock("../ui/rex.js", () => ({ setMask() {} }));
vi.mock("../ui/chrome-state.js", () => ({ clearChromeBar() {} }));
vi.mock("../ui/scroll-region.js", () => ({ McScrollRegion: class {} }));
vi.mock("../ui/card-frame.js", () => ({ paintCardPanel() {} }));
vi.mock("../ui/transitions.js", () => ({
  fadeScreenIn() {},
  goToScreen: (_scene: unknown, key: string, data?: unknown) => {
    env.goneTo.push(key);
    env.goneWith = data;
  },
}));
vi.mock("../art/card-art.js", () => ({
  cardArt: () => ({ onArrived: () => () => {}, request: () => null }),
  drawArt: () => false,
}));
vi.mock("../session.js", () => ({ appSession: () => env.session, holdGameArt() {} }));
vi.mock("../language-change.js", () => ({ onArtChange: () => () => {}, onLanguageChange: () => () => {} }));
vi.mock("../platform/room.js", () => ({
  onRoomState: (listener: (room: unknown) => void) => {
    env.room = listener;
    return () => {};
  },
  roomState: () => ({}),
  talkedAnswer: () => null,
}));
vi.mock("../platform/seat-play.js", () => ({ activeSeat: () => null }));
vi.mock("../view/seat-move-model.js", () => ({ boardMustFollowSeat: () => false }));
vi.mock("../view/seat-context.js", () => ({
  seatContext: () => (env.heldSeat ? { room: {}, seatGame: null } : null),
}));
vi.mock("../view/seat-gate.js", () => ({
  heldElsewhere: (_room: unknown, playerId: string) => playerId === env.heldSeat,
}));
vi.mock("../view/whose-turn.js", () => ({ inRoomGame: () => false, whoseTurnOf: () => null }));
vi.mock("../view/table-answer.js", () => ({
  TableAnswerer: class {
    answer = () => "manual";
    rewoundTo(): void {}
    clear(): void {}
  },
}));
vi.mock("./setup-table/setup-table.js", () => ({
  SetupTable: class {
    readonly host: { reviewing(): unknown; drawContinue(rect: unknown): void };
    constructor(host: never) {
      this.host = host;
    }
    mode = () => env.mode;
    draw(route: readonly string[]): readonly string[] {
      if (this.host.reviewing()) this.host.drawContinue({ x: 0, y: 0, width: 300, height: 48 });
      // The setup log lies over the box: its own stops are all there are.
      return env.detailsOpen ? ["log"] : route;
    }
    get detailsOpen() {
      return env.detailsOpen;
    }
    get busy() {
      return env.busy;
    }
    observe(): void {}
    // The closing motion: running from here until it is finished.
    close = () => {
      if (env.closes) env.busy = true;
      return env.closes;
    };
    release(): void {}
    finish(): void {
      env.finishes++;
    }
    destroy(): void {}
    update(): void {}
    toggleDetails(): void {}
  },
}));
vi.mock("./setup-table/held-card.js", () => ({ drawHandCard() {}, drawHeldCard() {} }));
vi.mock("./setup-panels.js", () => ({
  drawBacks() {},
  drawChecklist() {},
  drawOtherSeatCard() {},
  drawRevealedCard() {},
  drawSetupLog() {},
}));
vi.mock("./yellow-box.js", () => ({ YELLOW_TINT: {} }));
vi.mock("./board/input.js", () => ({
  bindKeyboard: (_scene: unknown, binding: { onIntent: (intent: string) => void }) => {
    env.intent = binding.onIntent;
    env.keys.push(() => binding.onIntent(env.intentOfPress));
  },
  bindGamepad: (_scene: unknown, binding: { onIntent: (intent: string) => void }) => {
    env.pad.push(() => binding.onIntent(env.intentOfPress));
  },
}));
vi.mock("./board/tap-target.js", () => ({ addTapTarget() {} }));
vi.mock("./mission-guide/running-game.js", () => ({ missionGuideNow: () => null }));
vi.mock("./seat-notice.js", () => ({ showSeatNotices() {} }));
vi.mock("./show-outcome.js", () => ({ showOutcome() {} }));
vi.mock("./cameo-game-plans.js", () => ({ cameoPlansOf() {}, forgetCameoPlans() {} }));

const { SetupDealScene } = await import("./setup-deal.js");
const { SCENES } = await import("./keys.js");

interface Update {
  readonly game: GameState;
  readonly version: number;
  readonly lastEvents: readonly GameEvent[];
  readonly resumedHistory: readonly GameEvent[];
  readonly commandTrail: readonly { readonly events: readonly GameEvent[] }[];
  readonly creationEvents: readonly GameEvent[];
  readonly config: null;
  readonly perspectiveId: null;
  readonly peekSeat: null;
}

let clock = 0;
let first: Update;
let now: Update;
let tell: (state: Update) => void;
let session: { gameLog: { lines: readonly never[] } };

function push(next: Update): void {
  now = next;
  tell(next);
}

beforeEach(() => {
  clock = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => clock);
  vi.stubGlobal("__MC_TEST_HOOKS__", false);
  env.mode = "screen";
  env.detailsOpen = false;
  env.heldSeat = null;
  env.draws = 0;
  env.buttons.clear();
  env.launched.length = 0;
  env.goneTo.length = 0;
  env.goneWith = undefined;
  env.busy = false;
  env.finishes = 0;
  env.closes = false;
  env.keys.length = 0;
  env.pad.length = 0;
  deal(1);
});

/** A fresh game at its first mulligan, on the store the screen reads. */
function deal(heroes: 1 | 2): void {
  const decks = ["core-spider-man-justice", "core-captain-marvel-leadership"].slice(0, heroes);
  const created = createGame(
    coreScenario("rhino", { players: decks.map((starterDeckId) => ({ starterDeckId })), seed: 7 }),
    CORE_DEPS,
  );
  if (!created.ok) throw new Error(created.error.message);
  first = {
    game: created.state,
    version: 0,
    lastEvents: created.events,
    resumedHistory: [],
    commandTrail: [],
    creationEvents: created.events,
    config: null,
    perspectiveId: null,
    peekSeat: null,
  };
  now = first;
}

beforeEach(() => {
  const store = {
    get state() {
      return now;
    },
    subscribe(listener: (state: Update) => void) {
      tell = listener;
      listener(now);
      return () => {};
    },
    async resolveChoice(selected: readonly string[]) {
      const choice = now.game.pendingChoice!;
      const command: Command = {
        type: "resolveChoice",
        playerId: choice.playerId,
        choiceId: choice.choiceId,
        selectedOptionIds: [...selected] as never,
      };
      const result = applyCommand(now.game, command, CORE_DEPS);
      if (!result.ok) throw new Error(result.error.message);
      push({
        ...now,
        game: result.state,
        version: now.version + 1,
        lastEvents: result.events,
        commandTrail: [...now.commandTrail, { events: result.events }],
      });
      return true;
    },
  };
  session = { gameLog: { lines: [] } };
  env.session = Object.assign(session, { store, settings: { cardSize: "fit", cardHoverScale: "off" }, music: null });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const labels = (): string[] => [...env.buttons].map((button) => button.label);
const press = (label: string): void => {
  const button = [...env.buttons].find((each) => each.label.startsWith(label));
  if (!button) throw new Error(`no ${label} among ${labels().join(", ")}`);
  button.onClick();
};

/** The screen up, one card marked for mulligan and the answer sent: the new hand is on screen. */
async function mulligan(): Promise<InstanceType<typeof SetupDealScene>> {
  const scene = new SetupDealScene();
  scene.create();
  // By keyboard: a card takes the ring and is picked, then the ring goes to Mulligan.
  const keys: GamepadIntent[] = ["next", "activate"];
  for (const key of keys) env.intent(key);
  await Promise.resolve();
  press("Mulligan");
  await vi.waitFor(() => expect(labels()).toContain("Continue"));
  return scene;
}

const wentToBoard = (): boolean => env.goneTo.includes(SCENES.board);
/** Past the time a fresh Continue does not count a press. */
const later = (): void => void (clock += 1000);

describe("the wait after a mulligan, on the setup screen (#1827)", () => {
  it("the last seat's answer waits for Continue before the Board takes over", async () => {
    await mulligan();
    expect(now.game.step.phase).not.toBe("setup");
    expect(wentToBoard()).toBe(false);
    later();
    press("Continue");
    expect(wentToBoard()).toBe(true);
  });

  it("the last mulligan is in the setup log while its new hand is read, and once", async () => {
    await mulligan();
    const lines = (): string[] =>
      session.gameLog.lines.map((line) => shownLine(line).text).filter((text) => text.includes("in the mulligan"));
    expect(lines()).toHaveLength(1);
    // The same update again, and a second store notification: nothing is logged twice.
    push({ ...now });
    expect(lines()).toHaveLength(1);
  });

  it("what runs during the wait reaches the Board's log, each line once", async () => {
    await mulligan();
    const ended = now.version;
    // Two commands run while this screen still holds: what an online room's other players do.
    for (const kind of ["changeForm", "endTurn"]) {
      const actions = legalActions(now.game, now.game.players[0]!.playerId, CORE_DEPS);
      if (actions.kind !== "turn") throw new Error(`no turn: ${actions.kind}`);
      const result = applyCommand(now.game, actions.legal.find((e) => e.action.kind === kind)!.example, CORE_DEPS);
      if (!result.ok) throw new Error(result.error.message);
      push({
        ...now,
        game: result.state,
        version: now.version + 1,
        lastEvents: result.events,
        commandTrail: [...now.commandTrail, { events: result.events }],
      });
    }
    later();
    press("Continue");
    const { logFrom } = env.goneWith as { logFrom: number };
    expect(logFrom).toBe(ended);

    // What the Board folds: what it missed, then the latest update's own events.
    const read = (events: readonly GameEvent[]): string[] =>
      appendEvents(emptyLog(), events, now.game, null, CORE_DEPS).lines.map((line) => shownLine(line).text);
    const missed = commandsMissed(now.commandTrail, logFrom, now.version).flat();
    const board = read([...missed, ...now.lastEvents]);
    expect(board).toEqual(read(now.commandTrail.flatMap((entry) => entry.events)));
    expect(board.filter((text) => text.includes("in the mulligan"))).toHaveLength(1);
    // Without the hand-over the Board would start at the last command alone.
    expect(read(now.lastEvents).length).toBeLessThan(board.length);
  });

  it("an Undo during the wait asks the mulligan again", async () => {
    await mulligan();
    push(first);
    expect(labels()).not.toContain("Continue");
    expect(labels().some((label) => label.startsWith("Keep all"))).toBe(true);
    expect(wentToBoard()).toBe(false);
  });

  it("a setup question arriving during the wait is asked at Continue", async () => {
    await mulligan();
    const asked = {
      choiceId: "forced-1",
      playerId: first.game.pendingChoice!.playerId,
      prompt: { kind: "forced" },
      options: [],
      minSelections: 1,
      maxSelections: 1,
    };
    push({
      ...now,
      game: { ...now.game, step: first.game.step, pendingChoice: asked as never },
      version: now.version,
    });
    expect(env.launched).not.toContain(SCENES.choice);
    expect(labels()).toContain("Continue");
    later();
    press("Continue");
    expect(env.launched).toContain(SCENES.choice);
    expect(wentToBoard()).toBe(false);
  });

  it("Enter behind the open setup log does not pass the wait", async () => {
    await mulligan();
    // The same screen as a table of loose cards with its setup log opened over the box.
    env.mode = "table";
    env.detailsOpen = true;
    push({ ...now });
    later();
    env.intent("activate");
    expect(wentToBoard()).toBe(false);
    // Closed again, Enter takes Continue.
    env.detailsOpen = false;
    push({ ...now });
    later();
    env.intent("activate");
    expect(wentToBoard()).toBe(true);
  });

  it("another seat's news from the room does not redraw the screen while a new hand is read", async () => {
    await mulligan();
    const asked = { choiceId: "forced-2", playerId: "p2", prompt: { kind: "forced" }, options: [] };
    now = { ...now, game: { ...now.game, pendingChoice: asked as never } };
    env.heldSeat = "p2";
    const before = env.draws;
    env.room({ role: "host" });
    env.room({ role: "host" });
    expect(env.draws).toBe(before);
  });

  it("a double click on Continue answers nothing of the next hero's mulligan", async () => {
    deal(2);
    await mulligan();
    later();
    press("Continue");
    const asked = now.game.pendingChoice!.choiceId;
    press("Keep all");
    await Promise.resolve();
    expect(now.game.pendingChoice!.choiceId).toBe(asked);
    later();
    press("Keep all");
    await vi.waitFor(() => expect(now.game.pendingChoice?.choiceId).not.toBe(asked));
  });

  it.each(["Enter", "the pad's A"])("%s on Continue leaves the closing motion it starts to play", async (by) => {
    await mulligan();
    env.mode = "table";
    env.closes = true;
    push({ ...now });
    later();
    const pressIt = (): void => {
      if (by === "Enter") for (const run of env.keys) run({ key: "Enter", repeat: false });
      else for (const run of env.pad) run(null, { index: 0 });
    };
    pressIt();
    expect(env.busy, "the closing motion has begun").toBe(true);
    expect(env.finishes).toBe(0);
    // The next press is what finishes it.
    pressIt();
    expect(env.finishes).toBeGreaterThan(0);
  });

  it("Continue says so when an online game is waiting for this seat meanwhile", async () => {
    await mulligan();
    const asked = {
      choiceId: "forced-3",
      playerId: first.game.pendingChoice!.playerId,
      prompt: { kind: "forced" },
      options: [],
    };
    const waiting = { ...now, game: { ...now.game, pendingChoice: asked as never } };
    // Offline there is nobody to keep waiting.
    push(waiting);
    expect(labels()).toContain("Continue");
    env.heldSeat = "another device's seat";
    push({ ...waiting });
    expect(labels()).toContain("Continue to answer");
  });

  it("an additional mulligan for the same hero is asked at once, the new cards still marked", async () => {
    // A hero with one to come, as a campaign reward gives (`campaigns/sm.ts`).
    const players = first.game.players.map((player) => ({ ...player, extraMulligans: 1 }));
    first = { ...first, game: { ...first.game, players } };
    now = first;
    const asked = first.game.pendingChoice!.choiceId;
    const scene = new SetupDealScene();
    scene.create();
    for (const key of ["next", "activate"] as GamepadIntent[]) env.intent(key);
    await Promise.resolve();
    press("Mulligan");
    await vi.waitFor(() => expect(now.game.pendingChoice!.choiceId).not.toBe(asked));
    expect(now.game.pendingChoice!.prompt.kind).toBe("mulligan");
    expect(labels()).not.toContain("Continue");
    expect(labels().some((label) => label.startsWith("Keep all"))).toBe(true);
    expect(env.texts.filter((words) => words === "NEW")).toHaveLength(1);
    // Picked for this mulligan, its own tag stands where NEW did.
    for (let i = 0; i < now.game.players[0]!.hand.length; i++)
      for (const key of ["next", "activate"] as GamepadIntent[]) env.intent(key);
    expect(labels()).toContain(`Mulligan ${now.game.players[0]!.hand.length}`);
    expect(env.texts).not.toContain("NEW");
    for (let i = 0; i < now.game.players[0]!.hand.length; i++) {
      env.intent("activate");
      env.intent("previous");
    }
    press("Keep all");
    await vi.waitFor(() => expect(wentToBoard()).toBe(true));
  });

  it("Continue changes its words when the seat that is asked moves to this device", async () => {
    await mulligan();
    const playerId = first.game.pendingChoice!.playerId;
    env.heldSeat = playerId;
    const asked = { choiceId: "forced-4", playerId, prompt: { kind: "forced" }, options: [] };
    push({ ...now, game: { ...now.game, pendingChoice: asked as never } });
    expect(labels()).toContain("Continue");
    env.heldSeat = "another device's seat";
    env.room({ role: "host" });
    expect(labels()).toContain("Continue to answer");
  });
});
