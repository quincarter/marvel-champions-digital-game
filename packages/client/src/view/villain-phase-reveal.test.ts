import { describe, expect, test } from "vitest";
import { emptyEncounterTracking, type Walkthrough, type WalkthroughBeat } from "./villain-walkthrough.js";
import {
  boostHoldAt,
  boostHoldKey,
  boostOfHoldKey,
  boostParagraphFirst,
  railBodyTells,
  encounterHoldAt,
  flipFrameAt,
  flipGateAt,
  flipTurningAt,
  reducedMotionRevealTo,
  revealOf,
  stepCaptionOf,
} from "./villain-phase-reveal.js";

const beat = (id: string, text: string): WalkthroughBeat => ({ id, text, pause: null, activation: null });

/** A walkthrough that already ran to completion in one command, no pause. */
function completedWalkthrough(): Walkthrough {
  return {
    round: 3,
    encounter: emptyEncounterTracking(),
    steps: [
      {
        kind: "placeThreat",
        number: 1,
        title: "Place threat",
        beats: [beat("b1", "+4 threat placed")],
        status: "done",
      },
      {
        kind: "enemyActivations",
        number: 2,
        title: "Villain and minions activate",
        beats: [beat("b2", "Rhino activates against you"), beat("b3", "2 damage dealt")],
        status: "done",
      },
      {
        kind: "dealEncounterCards",
        number: 3,
        title: "Deal encounter cards",
        beats: [beat("b4", "1 card dealt")],
        status: "done",
      },
      {
        kind: "revealEncounterCards",
        number: 4,
        title: "Reveal encounter cards",
        beats: [beat("b5", "Card revealed")],
        status: "done",
      },
      {
        kind: "passFirstPlayer",
        number: 5,
        title: "Pass the first player token",
        beats: [beat("b6", "Token passed")],
        status: "done",
      },
    ],
    activeStep: null,
    pausedAt: null,
    complete: true,
    nextBeatId: 7,
    tables: [],
    activation: null,
  };
}

describe("revealOf", () => {
  test("shows nothing before the first beat is revealed, even though the engine already finished the whole phase", () => {
    const reveal = revealOf(completedWalkthrough(), 0);

    expect(reveal.current).toBeNull();
    expect(reveal.caughtUp).toBe(false);
    expect(reveal.total).toBe(6);
    for (const step of reveal.steps) {
      expect(step.beats).toHaveLength(0);
      expect(step.revealStatus).toBe("pending");
    }
  });

  test("reveals beats one at a time, in order, without skipping ahead", () => {
    const reveal = revealOf(completedWalkthrough(), 3);

    expect(reveal.current?.id).toBe("b3");
    expect(reveal.caughtUp).toBe(false);
    expect(reveal.steps[0]!.beats.map((b) => b.id)).toEqual(["b1"]);
    expect(reveal.steps[0]!.revealStatus).toBe("done");
    expect(reveal.steps[1]!.beats.map((b) => b.id)).toEqual(["b2", "b3"]);
    expect(reveal.steps[1]!.revealStatus).toBe("active");
    // Steps 3-5 are already `done` in the underlying walkthrough, but haven't
    // been revealed to the screen yet.
    expect(reveal.steps[2]!.beats).toHaveLength(0);
    expect(reveal.steps[2]!.revealStatus).toBe("pending");
    expect(reveal.steps[4]!.revealStatus).toBe("pending");
  });

  test("every step reads done once every beat has been revealed", () => {
    const reveal = revealOf(completedWalkthrough(), 6);

    expect(reveal.caughtUp).toBe(true);
    expect(reveal.current?.id).toBe("b6");
    expect(reveal.steps.every((step) => step.revealStatus === "done")).toBe(true);
  });

  test("clamps a revealed count past the end rather than throwing", () => {
    const reveal = revealOf(completedWalkthrough(), 999);

    expect(reveal.caughtUp).toBe(true);
    expect(reveal.current?.id).toBe("b6");
  });

  test("a phase with no beats yet (just launched) reveals nothing and nothing is caught up prematurely", () => {
    const empty: Walkthrough = {
      round: 1,
      encounter: emptyEncounterTracking(),
      steps: completedWalkthrough().steps.map((step) => ({ ...step, beats: [], status: "pending" })),
      activeStep: 1,
      pausedAt: null,
      complete: false,
      nextBeatId: 1,
      tables: [],
      activation: null,
    };

    const reveal = revealOf(empty, 0);
    expect(reveal.total).toBe(0);
    expect(reveal.caughtUp).toBe(true);
    expect(reveal.current).toBeNull();
    expect(reveal.steps.every((step) => step.revealStatus === "pending")).toBe(true);
  });

  test("a mid-phase pause stops the reveal at the pause's own beat", () => {
    const paused: Walkthrough = {
      round: 2,
      encounter: emptyEncounterTracking(),
      steps: [
        {
          kind: "placeThreat",
          number: 1,
          title: "Place threat",
          beats: [beat("b1", "+2 threat placed")],
          status: "done",
        },
        {
          kind: "enemyActivations",
          number: 2,
          title: "Villain and minions activate",
          beats: [
            beat("b2", "Klaw activates against you"),
            {
              id: "b3",
              text: "Auto-advance paused for your interrupt",
              pause: {
                playerId: "p1" as never,
                promptKind: "chooseTriggers",
                authority: "player",
                timing: "interrupt",
                label: "Auto-advance paused for your interrupt",
                soleDecider: false,
                offer: "",
              },
              activation: null,
            },
          ],
          status: "active",
        },
        { kind: "dealEncounterCards", number: 3, title: "Deal encounter cards", beats: [], status: "pending" },
        { kind: "revealEncounterCards", number: 4, title: "Reveal encounter cards", beats: [], status: "pending" },
        { kind: "passFirstPlayer", number: 5, title: "Pass the first player token", beats: [], status: "pending" },
      ],
      activeStep: 2,
      pausedAt: {
        playerId: "p1" as never,
        promptKind: "chooseTriggers",
        authority: "player",
        timing: "interrupt",
        label: "Auto-advance paused for your interrupt",
        soleDecider: false,
        offer: "",
      },
      complete: false,
      nextBeatId: 4,
      tables: [],
      activation: null,
    };

    const reveal = revealOf(paused, 3);
    expect(reveal.caughtUp).toBe(true);
    expect(reveal.current?.pause).not.toBeNull();
    expect(reveal.steps[1]!.revealStatus).toBe("active");
    expect(reveal.steps[2]!.revealStatus).toBe("pending");
  });
});

describe("stepCaptionOf", () => {
  const result: WalkthroughBeat = { id: "r", text: "Sabretooth hit Phoenix for 2", pause: null, activation: null };
  const paused: WalkthroughBeat = {
    id: "p",
    text: "Auto-advance paused for your interrupt",
    pause: {
      playerId: "p1" as never,
      promptKind: "chooseTriggers",
      authority: "player",
      timing: "interrupt",
      label: "Auto-advance paused for your interrupt",
      soleDecider: false,
      offer: "",
    },
    activation: null,
  };

  test("while paused, the pause is the caption", () => {
    expect(stepCaptionOf([result, paused], true)).toBe("Auto-advance paused for your interrupt");
  });

  test("once answered, the caption is the latest result, not the stale pause", () => {
    expect(stepCaptionOf([result, paused], false)).toBe("Sabretooth hit Phoenix for 2");
    expect(stepCaptionOf([paused], false)).toBe("");
  });

  test("a step that ends on a result shows it", () => {
    expect(stepCaptionOf([paused, result], false)).toBe("Sabretooth hit Phoenix for 2");
  });
});

describe("encounterHoldAt", () => {
  const beat = (id: string, encounterInstanceId: string | null): WalkthroughBeat =>
    ({ id, text: id, pause: null, activation: null, encounterInstanceId }) as WalkthroughBeat;
  const beats = [beat("deal", null), beat("a1", "a"), beat("a2", "a"), beat("b1", "b"), beat("pass", null)];

  test("holds on a card's last beat before the next card or step", () => {
    expect(encounterHoldAt(beats, 2, new Set())).toBeNull();
    expect(encounterHoldAt(beats, 3, new Set())).toBe("a");
    expect(encounterHoldAt(beats, 4, new Set())).toBe("b");
  });

  test("lets the cursor move once the card is released, before any reveal, and with nothing after it yet", () => {
    expect(encounterHoldAt(beats, 3, new Set(["a"]))).toBeNull();
    expect(encounterHoldAt(beats, 1, new Set())).toBeNull();
    expect(encounterHoldAt(beats, 5, new Set())).toBeNull();
    expect(encounterHoldAt(beats.slice(0, 3), 3, new Set())).toBeNull();
  });
});

describe("boostHoldAt (#1342)", () => {
  const beat = (id: string, boostInstanceId?: string): WalkthroughBeat =>
    ({
      id,
      text: id,
      pause: null,
      activation: null,
      ...(boostInstanceId ? { boostInstanceId } : {}),
    }) as WalkthroughBeat;
  // Tiger Shark prints "[star] Boost: Give the villain a tough status card."; Hydra Mercenary's boost is icons only.
  const printsBoost = (id: string): boolean => id === "tiger-shark";
  const beats = [
    beat("activates"),
    beat("flip-shark", "tiger-shark"),
    beat("tough"),
    beat("flip-merc", "hydra-mercenary"),
    beat("hit"),
  ];

  test("stops on the flip of a boost card with a Boost ability, before its effects", () => {
    expect(boostHoldAt(beats, 1, new Set(), printsBoost)).toBeNull();
    expect(boostHoldAt(beats, 2, new Set(), printsBoost)).toBe("tiger-shark");
    expect(boostHoldAt(beats, 3, new Set(), printsBoost)).toBeNull();
  });

  test("never stops on a boost card with icons only", () => {
    expect(boostHoldAt(beats, 4, new Set(), printsBoost)).toBeNull();
  });

  test("lets the cursor move once released, and waits for a following beat before holding", () => {
    expect(boostHoldAt(beats, 2, new Set([boostHoldKey("tiger-shark", 2)]), printsBoost)).toBeNull();
    // An encounter card released under the same id is not this boost card.
    expect(boostHoldAt(beats, 2, new Set(["tiger-shark"]), printsBoost)).toBe("tiger-shark");
    expect(boostHoldAt(beats.slice(0, 2), 2, new Set(), printsBoost)).toBeNull();
  });

  test("stops again when the same card is flipped as a boost a second time (a reshuffle mid-phase)", () => {
    const twice = [...beats, beat("flip-shark-again", "tiger-shark"), beat("tough-again")];
    const released = new Set([boostHoldKey("tiger-shark", 2)]);
    expect(boostHoldAt(twice, 2, released, printsBoost)).toBeNull();
    expect(boostHoldAt(twice, 6, released, printsBoost)).toBe("tiger-shark");
  });

  test("reads the card back out of its key, and nothing out of an encounter card's", () => {
    expect(boostOfHoldKey(boostHoldKey("tiger-shark", 6))).toBe("tiger-shark");
    expect(boostOfHoldKey("stampede")).toBeNull();
  });
});

describe("flipGateAt", () => {
  const beat = (id: string, encounterInstanceId: string | null): WalkthroughBeat =>
    ({ id, text: id, pause: null, activation: null, encounterInstanceId }) as WalkthroughBeat;
  const beats = [beat("deal", null), beat("a1", "a"), beat("a2", "a"), beat("b1", "b"), beat("pass", null)];
  const dealt = new Set(["a", "b"]);

  test("stops on a dealt card's first beat only, before its face", () => {
    expect(flipGateAt(beats, 1, dealt, new Set())).toBeNull();
    expect(flipGateAt(beats, 2, dealt, new Set())).toBe("a");
    expect(flipGateAt(beats, 3, dealt, new Set())).toBeNull();
    expect(flipGateAt(beats, 4, dealt, new Set())).toBe("b");
    expect(flipGateAt(beats, 5, dealt, new Set())).toBeNull();
  });

  test("each card has its own stop, and a flipped card does not stop again", () => {
    expect(flipGateAt(beats, 2, dealt, new Set(["a"]))).toBeNull();
    expect(flipGateAt(beats, 4, dealt, new Set(["a"]))).toBe("b");
  });

  test("a card that was not dealt facedown never stops", () => {
    expect(flipGateAt(beats, 2, new Set(["b"]), new Set())).toBeNull();
    expect(flipGateAt(beats, 0, dealt, new Set())).toBeNull();
  });
});

describe("reducedMotionRevealTo", () => {
  const beat = (id: string, encounterInstanceId: string | null): WalkthroughBeat =>
    ({ id, text: id, pause: null, activation: null, encounterInstanceId }) as WalkthroughBeat;
  const beats = [beat("deal", null), beat("a1", "a"), beat("a2", "a"), beat("pass", null)];
  const dealt = new Set(["a"]);

  test("stops on the facedown card instead of jumping to the end (#342)", () => {
    const flipped = new Set<string>();
    const stopsAt = (n: number) => flipGateAt(beats, n, dealt, flipped) !== null;
    expect(reducedMotionRevealTo(0, beats.length, stopsAt)).toBe(2);
    flipped.add("a");
    expect(reducedMotionRevealTo(2, beats.length, stopsAt)).toBe(4);
  });

  test("with nothing to stop on it shows every beat, and it never moves back", () => {
    expect(reducedMotionRevealTo(0, 4, () => false)).toBe(4);
    expect(reducedMotionRevealTo(4, 4, () => true)).toBe(4);
    expect(reducedMotionRevealTo(3, 4, (n) => n === 1)).toBe(4);
  });
});

describe("flipFrameAt", () => {
  test("the back narrows to nothing, then the face widens", () => {
    expect(flipFrameAt(0)).toEqual({ side: "back", scaleX: 1 });
    expect(flipFrameAt(125)).toEqual({ side: "back", scaleX: 0.5 });
    expect(flipFrameAt(250)).toEqual({ side: "face", scaleX: 0 });
    expect(flipFrameAt(375)).toEqual({ side: "face", scaleX: 0.5 });
    expect(flipFrameAt(500)).toEqual({ side: "face", scaleX: 1 });
    expect(flipFrameAt(9999)).toEqual({ side: "face", scaleX: 1 });
    expect(flipFrameAt(500, 1000)).toEqual({ side: "face", scaleX: 0 });
    expect(flipFrameAt(0, 0)).toEqual({ side: "face", scaleX: 1 });
  });
});

describe("flipTurningAt", () => {
  const flip = { card: "i55", startedAt: 1000, settled: false };

  test("the card turns for the flip's length, then is done", () => {
    expect(flipTurningAt(null, 1200, 500)).toBeNull();
    expect(flipTurningAt(flip, 1200, 500)).toBe("i55");
    expect(flipTurningAt(flip, 1500, 500)).toBeNull();
    expect(flipTurningAt(flip, 1000, 0)).toBeNull();
  });

  // #315: the end timer fired at 1497 on a phone capped to 30 fps; the redraw from it must see the card done, or the
  // panel keeps the facedown text with no Next card button and the phase never moves on.
  test("a flip whose end timer fired is done even when the clock is a few ms short", () => {
    expect(flipTurningAt({ ...flip, settled: true }, 1497, 500)).toBeNull();
  });
});

describe("railBodyTells (#1342)", () => {
  const at = (text: string, extra: Partial<WalkthroughBeat> = {}): WalkthroughBeat =>
    ({ id: text, text, pause: null, activation: null, ...extra }) as WalkthroughBeat;
  const happening = { kind: "happening" as const, headline: "Rhino attacks you", text: "Base 2 + boost 0 = damage 2" };

  test("an activation's body does not say what came after the hit, so the log does", () => {
    expect(railBodyTells(happening, at("Spider-Man is stunned."))).toBe(false);
    expect(railBodyTells(happening, at("Rhino attacks you"))).toBe(true);
    expect(railBodyTells(happening, at("Base 2 + boost 0 = damage 2"))).toBe(true);
  });

  test("a card's picture says its own reveal or flip, not the effects after it", () => {
    const reveal = { kind: "reveal" as const };
    expect(railBodyTells(reveal, at("You revealed Stampede.", { eventType: "encounterCardRevealed" }))).toBe(true);
    expect(railBodyTells(reveal, at("Boost: Tiger Shark.", { eventType: "boostCardFlipped" }))).toBe(true);
    expect(railBodyTells(reveal, at("1 threat placed on The Break-In!", { eventType: "threatPlaced" }))).toBe(false);
  });

  test("nothing on screen yet, or a pause the subtitle says", () => {
    expect(railBodyTells(happening, null)).toBe(true);
    expect(railBodyTells(happening, at("Declare your defender", { pause: {} as never }))).toBe(true);
  });
});

describe("boostParagraphFirst (#1342)", () => {
  const NL = "\n";
  const shark = "★ Forced Response: After Tiger Shark attacks, give him a tough status card.";
  const boost = "★ Boost: Give the villain a tough status card.";

  test("moves a minion's Boost line ahead of its own abilities", () => {
    expect(boostParagraphFirst([shark, boost].join(NL))).toBe([boost, shark].join(NL));
  });

  test("leaves the text as printed when the Boost line already leads, or is missing", () => {
    expect(boostParagraphFirst([boost, "Surge."].join(NL))).toBe([boost, "Surge."].join(NL));
    expect(boostParagraphFirst(["Guard.", "Toughness."].join(NL))).toBe(["Guard.", "Toughness."].join(NL));
  });
});
