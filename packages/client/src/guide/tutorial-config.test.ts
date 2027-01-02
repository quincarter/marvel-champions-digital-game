/**
 * Drives `TUTORIAL_CONFIG` through `TUTORIAL_SCRIPT` the way the client does — via `EngineSessionCore`, the same
 * layer `session-core.test.ts` and `dev-alliance-game.ts` use — and asserts each of §5.1's lesson preconditions
 * along the way. If any of these breaks, a lesson's spotlighted step would find the board in a state it doesn't
 * expect, so this is the contract `guide/lesson-model.ts` (G5b) will script the tutorial lessons against.
 */
import { describe, expect, test } from "vitest";
import { EngineSessionCore } from "../engine/session-core.js";
import { TUTORIAL_CONFIG, TUTORIAL_PLAYER_ID, TUTORIAL_SCRIPT } from "./tutorial-config.js";

/** The instance ids this stacked setup always assigns (replay-safe): see `tutorial-config.ts`'s own header note. */
const SPIDER_MAN_ID = "i3";
const BLACK_CAT_ID = "i4";
const AUNT_MAY_ID = "i12";
const ENERGY_ID = "i38";
const FOR_JUSTICE_ID = "i22";
const INTERROGATION_ROOM_ID = "i27";
const MAIN_SCHEME_ID = "i2";
const RHINO_ID = "i1";

function dispatch(core: EngineSessionCore, index: number) {
  const command = TUTORIAL_SCRIPT[index];
  if (!command) throw new Error(`TUTORIAL_SCRIPT has no command at index ${index}`);
  const result = core.dispatch(command);
  if (!result.ok) {
    throw new Error(`command ${index} (${command.type}) was refused: ${result.error.code} ${result.error.message}`);
  }
  return result.snapshot;
}

describe("TUTORIAL_CONFIG (docs/guided-mode.md G5a)", () => {
  test("lesson 1/2 precondition: round 1 starts in alter-ego with the stacked opening hand", async () => {
    const core = new EngineSessionCore();
    const started = await core.start(TUTORIAL_CONFIG);
    const state = started.snapshot.state;
    expect(state.round).toBe(1);

    const player = state.players.find((p) => p.playerId === TUTORIAL_PLAYER_ID)!;
    expect(player.identity.form).toBe("alterEgo");
    expect(player.hand.map((id) => state.instances[id]!.cardId)).toEqual([
      "01006",
      "01002",
      "01088",
      "01063",
      "01060",
      "01003",
    ]);

    // The mulligan choice this test is about to keep is exactly `TUTORIAL_SCRIPT`'s first command.
    expect(started.snapshot.legal?.actions.kind).toBe("choice");
  });

  test("paying lesson precondition: three plays spend the hand, each paying its cost exactly", async () => {
    const core = new EngineSessionCore();
    await core.start(TUTORIAL_CONFIG);
    dispatch(core, 0); // keep the mulligan

    const afterAuntMay = dispatch(core, 1); // Aunt May, paid with Scientist
    expect(afterAuntMay.state.players[0]!.playArea).toContain(AUNT_MAY_ID);

    const afterCat = dispatch(core, 2); // Black Cat, paid with Energy
    const withCat = afterCat.state.players[0]!;
    expect(withCat.playArea).toContain(BLACK_CAT_ID);
    expect(withCat.discard).toContain(ENERGY_ID); // discarded to pay, not just moved

    const afterRoom = dispatch(core, 3); // Interrogation Room, paid with For Justice!
    const played = afterRoom.state.players.find((p) => p.playerId === TUTORIAL_PLAYER_ID)!;
    expect(played.identity.form).toBe("alterEgo"); // still Peter Parker — the flip is the hero lesson
    expect(played.playArea).toContain(INTERROGATION_ROOM_ID);
    expect(played.discard).toContain(FOR_JUSTICE_ID);
    // Backflip stays, and Genius came from Black Cat's response.
    expect(played.hand.map((id) => afterRoom.state.instances[id]?.cardId)).toEqual(["01003", "01089"]);
  });

  test("the first villain phase draws a hand with nothing that interrupts the villain phase lesson", async () => {
    const core = new EngineSessionCore();
    await core.start(TUTORIAL_CONFIG);
    for (let i = 0; i < 8; i++) dispatch(core, i);
    const after = dispatch(core, 8).state;
    expect(after.players[0]!.hand.map((id) => after.instances[id]?.cardId)).toEqual([
      "01003",
      "01089",
      "01005",
      "01064",
      "01062",
    ]);
  });

  test("hero lesson precondition: the flip to hero form is legal right after the paying lesson", async () => {
    const core = new EngineSessionCore();
    await core.start(TUTORIAL_CONFIG);
    dispatch(core, 0); // keep the mulligan
    dispatch(core, 1); // Aunt May
    dispatch(core, 2); // Black Cat
    const afterPlay = dispatch(core, 3); // Interrogation Room

    const legal = afterPlay.legal;
    expect(legal?.actions.kind).toBe("turn");
    const flip =
      legal?.actions.kind === "turn"
        ? legal.actions.legal.find((entry) => entry.action.kind === "changeForm")
        : undefined;
    expect(flip).toBeDefined();

    const afterFlip = dispatch(core, 4); // flip to hero form
    const player = afterFlip.state.players.find((p) => p.playerId === TUTORIAL_PLAYER_ID)!;
    expect(player.identity.form).toBe("hero");
  });

  test("hero lesson addition: Black Cat then Spider-Man can each attack Rhino for 3 damage total", async () => {
    const core = new EngineSessionCore();
    await core.start(TUTORIAL_CONFIG);
    dispatch(core, 0); // keep the mulligan
    for (let i = 1; i < 4; i++) dispatch(core, i); // the paying lesson's three plays as Peter Parker
    dispatch(core, 4); // flip to hero

    const afterCatAttack = dispatch(core, 5); // Black Cat attacks Rhino
    expect(afterCatAttack.state.instances[RHINO_ID]!.damage).toBe(1);
    expect(afterCatAttack.state.instances[BLACK_CAT_ID]!.exhausted).toBe(true);
    // Black Cat's own attack has 0 consequential damage (her card data), so she's still full HP after it.
    expect(afterCatAttack.state.instances[BLACK_CAT_ID]!.damage).toBe(0);

    const afterSpideyAttack = dispatch(core, 6); // Spider-Man attacks Rhino
    expect(afterSpideyAttack.state.instances[RHINO_ID]!.damage).toBe(3);
    expect(afterSpideyAttack.state.instances[SPIDER_MAN_ID]!.exhausted).toBe(true);
  });

  test("villain phase lesson precondition: Rhino's round-1 attack targets Spider-Man and Black Cat is a legal defender", async () => {
    const core = new EngineSessionCore();
    await core.start(TUTORIAL_CONFIG);
    dispatch(core, 0); // keep the mulligan
    for (let i = 1; i < 4; i++) dispatch(core, i); // the paying lesson's three plays as Peter Parker
    dispatch(core, 4); // flip to hero
    dispatch(core, 5); // Black Cat attacks Rhino
    dispatch(core, 6); // Spider-Man attacks Rhino
    dispatch(core, 7); // end the turn
    const afterDiscard = dispatch(core, 8); // end-of-phase discard (nothing to discard)
    expect(afterDiscard.legal?.actions.kind).toBe("choice");

    // Black Cat readied at the end of the player phase, despite having attacked — she's still a legal defender.
    expect(afterDiscard.state.instances[BLACK_CAT_ID]!.exhausted).toBe(false);

    const afterSpiderSense = dispatch(core, 9); // decline the Spider-Sense interrupt
    const declareDefender = afterSpiderSense.legal;
    expect(declareDefender?.actions.kind).toBe("choice");
    if (declareDefender?.actions.kind !== "choice") throw new Error("expected the defend prompt");
    expect(declareDefender.actions.choice.prompt).toMatchObject({
      kind: "declareDefender",
      attack: {
        enemyInstanceId: RHINO_ID,
        targetPlayerId: TUTORIAL_PLAYER_ID,
        targetCharacterInstanceId: SPIDER_MAN_ID,
      },
    });
    expect(declareDefender.actions.choice.options.map((option) => option.optionId)).toContain(BLACK_CAT_ID);
  });

  test("villain phase outcome, thwarting lesson precondition: the first revealed card lands, and round 2 has threat to thwart", async () => {
    const core = new EngineSessionCore();
    await core.start(TUTORIAL_CONFIG);
    for (let i = 0; i < 10; i++) dispatch(core, i); // through defending with Black Cat
    const afterDefend = dispatch(core, 10); // declare Black Cat as defender

    // Advance ("When Revealed: The villain schemes.") was the first card revealed from the encounter deck.
    const revealed = afterDefend.events.find((event) => event.type === "encounterCardRevealed") as
      | { readonly cardId: string }
      | undefined;
    expect(revealed?.cardId).toBe("01186");

    // Spider-Man took no damage: Black Cat absorbed the whole attack.
    const spiderMan = afterDefend.state.instances[SPIDER_MAN_ID]!;
    expect(spiderMan.damage).toBe(0);

    // Rhino carries the hero lesson's own 3 damage (2 from Spider-Man, 1 from Black Cat) into round 2.
    expect(afterDefend.state.instances[RHINO_ID]!.damage).toBe(3);

    // Round 2's player phase, with threat on the main scheme and Spider-Man able to thwart it.
    expect(afterDefend.state.round).toBe(2);
    const mainScheme = afterDefend.state.instances[MAIN_SCHEME_ID]!;
    expect(mainScheme.threat).toBeGreaterThan(0);

    const legal = afterDefend.legal;
    expect(legal?.actions.kind).toBe("turn");
    const thwart =
      legal?.actions.kind === "turn"
        ? legal.actions.legal.find((entry) => entry.action.kind === "basicThwart")
        : undefined;
    expect(thwart?.example).toEqual({
      type: "basicThwart",
      playerId: TUTORIAL_PLAYER_ID,
      thwarterInstanceId: SPIDER_MAN_ID,
      schemeInstanceId: MAIN_SCHEME_ID,
    });
  });

  test("rounds 2 and 3 land the numbers their lessons name", async () => {
    const core = new EngineSessionCore();
    await core.start(TUTORIAL_CONFIG);
    const at = (index: number) => {
      const { state } = dispatch(core, index);
      const damage = (id: string) => state.instances[id]!.damage;
      return {
        state,
        rhino: damage(RHINO_ID),
        hero: damage(SPIDER_MAN_ID),
        threat: state.instances[MAIN_SCHEME_ID]!.threat,
      };
    };
    for (let i = 0; i < 10; i++) at(i);
    expect(at(10).threat).toBe(3); // "The main scheme has 3 threat"
    expect(at(11).threat).toBe(2); // Spider-Man thwarts
    at(12);
    expect(at(13).rhino).toBe(11); // Swinging Web Kick's 8 on top of round 1's 3
    for (let i = 14; i < 18; i++) at(i);
    expect(at(18).hero).toBe(0); // Backflip prevents all of it
    const round3 = at(19); // the Bomber's 2 damage
    expect(round3).toMatchObject({ hero: 2, threat: 3, state: { round: 3 } });
    expect(round3.state.instances[SPIDER_MAN_ID]!.exhausted).toBe(false); // he didn't defend
    at(20);
    expect(at(21).state.players[0]!.playArea).not.toContain("i68"); // one attack defeats the Bomber
    at(22);
    expect(at(23).threat).toBe(2); // Interrogation Room
    const jessica = at(24);
    expect(jessica.rhino).toBe(13);
    expect(jessica.state.instances["i20"]!.damage).toBe(1); // her consequential damage
    at(25);
    expect(at(26).hero).toBe(0); // Aunt May
    expect(at(27).state.players[0]!.hand).toEqual([]);
  });

  // Spider-Sense draws a card each time it is used, which is the guide's advice, so what round 2 and 3 deal can shift.
  test.each([
    [false, false],
    [true, false],
    [false, true],
    [true, true],
  ])("round 3's cards are in hand with Spider-Sense used in round 1: %s, round 2: %s", async (first, second) => {
    const core = new EngineSessionCore();
    let { state } = (await core.start(TUTORIAL_CONFIG)).snapshot;
    for (let i = 0; i < 20; i++) {
      const command = TUTORIAL_SCRIPT[i]!;
      const use = (i === 9 && first) || (i === 16 && second);
      const choice = state.pendingChoice;
      const sent =
        use && command.type === "resolveChoice"
          ? { ...command, selectedOptionIds: [choice!.options[0]!.optionId] }
          : command;
      const result = core.dispatch(sent);
      if (!result.ok) throw new Error(`command ${i} was refused: ${result.error.message}`);
      state = result.snapshot.state;
    }
    const hand = state.players[0]!.hand.map((id) => state.instances[id]!.cardId as string);
    expect(hand).toEqual(expect.arrayContaining(["01059", "01062", "01086", "01008"]));
    expect(state.players[0]!.playArea).toContain("i68");
  });
});
