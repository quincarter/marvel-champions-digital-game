/**
 * The game log in Spanish (issue #1560): the same events worded from `i18n/log-lines-es.ts`, the viewer addressed with
 * Spanish verb forms rather than a "Tú" bolted onto an English sentence, and card names in Spanish once their table is
 * loaded. The English lines stay as the other log tests pin them.
 */
import { readFileSync } from "node:fs";
import { artLanguageNow } from "../art/art-source.js";
import { inLanguage } from "../i18n/translate.js";
import { fullLogLines } from "./log-export.js";
import { shownLine } from "./log-words.js";
import { activeVillain, cardOf, type GameEvent, type GameState, type InstanceId, type PlayerId } from "@mc/engine";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { LocalEngineHost } from "../engine/local-host.js";
import { LOG_LINES_EN } from "../i18n/log-lines-en.js";
import { LOG_LINES_ES } from "../i18n/log-lines-es.js";
import { useEnglish, useSpanish } from "../i18n/test-language.js";
import { placeholdersOf } from "../i18n/translate.js";
import { SessionStore } from "../store/session-store.js";
import { loadCardNames, resetCardNamesForTest } from "./card-names.js";
import { loadCardText, resetCardTextForTest } from "./card-text.js";
import { localizedOptionLabel } from "./option-label-text.js";
import { localizedAbilityName } from "./printed-ability-name.js";
import { cardMentionsOf } from "./log-card-mentions.js";
import { appendEvents, logLine, plainLogLine, withSeedLine, emptyLog } from "./log-lines.js";
import { playerName } from "./names.js";

let state: GameState;
let viewer: PlayerId;
let rhino: InstanceId;
let hero: InstanceId;

beforeAll(async () => {
  const store = new SessionStore(new LocalEngineHost());
  await store.start({
    scenarioId: "rhino",
    difficulty: "standard",
    players: [{ starterDeckId: "core-spider-man-justice" }],
    seed: 2026,
  });
  state = store.state.game!;
  viewer = state.players[0]!.playerId;
  rhino = activeVillain(state).instanceId;
  hero = state.players[0]!.identity.instanceId;
}, 60_000);

afterEach(() => {
  useEnglish();
  resetCardNamesForTest();
});

/** The line `event` gets, for `seen` (the viewer by default; null words every seat by name). */
const line = (event: GameEvent, seen: PlayerId | null = viewer): string | undefined =>
  logLine(event, state, seen, POOL_DEPS)?.text;

/** Spanish names for the cards these tests name: the real table is a generated module, loaded on demand. */
const loadNames = async (): Promise<void> => {
  const rhinoCard = cardOf(state, rhino)!.id as string;
  await loadCardNames("es", async () => ({ [rhinoCard]: "Rinoceronte" }));
};

describe("the game log in Spanish", () => {
  test("words the round, the turn and the villain's activations, the viewer in the second person", () => {
    useSpanish();
    expect(line({ type: "roundStarted", round: 3 } as GameEvent)).toBe("Empieza la ronda 3.");
    expect(line({ type: "turnStarted", playerId: viewer } as GameEvent)).toBe("Es tu turno.");
    expect(line({ type: "turnStarted", playerId: viewer } as GameEvent, null)).toBe(
      `Turno de ${playerName(state, viewer)}.`,
    );
    const attack = { type: "enemyActivated", enemyInstanceId: rhino, playerId: viewer, activation: "attack" };
    const scheme = { ...attack, activation: "scheme" };
    expect(line(attack as GameEvent)).toMatch(/^.+ te ataca\.$/);
    expect(line(scheme as GameEvent)).toMatch(/^.+ ejecuta el Plan contra ti\.$/);
    expect(line(attack as GameEvent, null)?.endsWith(` ataca a ${playerName(state, viewer)}.`)).toBe(true);
  });

  test("puts a card's Spanish name in the line once the names are loaded, and links it", async () => {
    useSpanish();
    await loadNames();
    const event = { type: "enemyActivated", enemyInstanceId: rhino, playerId: viewer, activation: "attack" };
    const text = line(event as GameEvent)!;
    expect(text).toBe("Rinoceronte te ataca.");
    const mentions = cardMentionsOf(text, state, [event as GameEvent], 0);
    expect(mentions.map((m) => text.slice(m.start, m.end))).toEqual(["Rinoceronte"]);
  });

  test("keeps the English card name in English", async () => {
    await loadNames();
    const event = { type: "enemyActivated", enemyInstanceId: rhino, playerId: viewer, activation: "attack" };
    expect(line(event as GameEvent)).toBe(`${cardOf(state, rhino)!.name} attacks you.`);
  });

  test("words damage, threat and the end of the game in the guide's terms", async () => {
    useSpanish();
    await loadNames();
    const scheme = state.mainScheme.instanceId;
    expect(
      line({ type: "damageDealt", targetInstanceId: rhino, sourceInstanceId: hero, amount: 3 } as GameEvent),
    ).toMatch(/^Rinoceronte recibió 3 de daño de .+\.$/);
    expect(line({ type: "threatPlaced", schemeInstanceId: scheme, amount: 2 } as GameEvent)).toMatch(
      /^Se colocan 2 de Amenaza sobre .+\.$/,
    );
    expect(line({ type: "characterDefeated", instanceId: rhino } as GameEvent)).toBe("Se derrota a Rinoceronte.");
    expect(
      line({ type: "gameEnded", outcome: { result: "win", reason: "villainDefeated" } } as unknown as GameEvent),
    ).toBe("El Villano ha sido derrotado. Victoria.");
  });

  test("counts in Spanish plurals, with the viewer's own verb form", () => {
    useSpanish();
    const refill = (drawn: number, seen: PlayerId | null) =>
      line({ type: "handRefilled", playerId: viewer, drawn, handSize: 5 } as GameEvent, seen);
    expect(refill(1, viewer)).toBe("Robas 1 carta hasta un tamaño de mano de 5.");
    expect(refill(3, viewer)).toBe("Robas 3 cartas hasta un tamaño de mano de 5.");
    expect(refill(0, viewer)).toBe("No robas nada: la mano ya está en su tamaño de mano de 5.");
    expect(refill(2, null)).toBe(`${playerName(state, viewer)} roba 2 cartas hasta un tamaño de mano de 5.`);
    expect(line({ type: "accelerationTokenAdded", total: 2 } as GameEvent)).toBe(
      "Aceleración: 2 fichas sobre el plan principal.",
    );
  });

  test("a status reads as its Spanish status card where no chip is drawn, whatever the character's gender", () => {
    useSpanish();
    const beat = logLine(
      { type: "statusGiven", instanceId: rhino, status: "stunned" } as GameEvent,
      state,
      viewer,
      POOL_DEPS,
    )!;
    expect(beat.text.endsWith(" recibe")).toBe(true);
    const plain = plainLogLine({ id: "x", ref: "R1.1", round: 1, text: beat.text, tags: beat.tags!, voice: "player" });
    expect(plain.text.endsWith(" recibe el estado Aturdido.")).toBe(true);
    const two = plainLogLine({
      id: "y",
      ref: "R1.2",
      round: 1,
      text: beat.text,
      tags: [
        { status: "stunned", spent: false },
        { status: "confused", spent: false },
        { status: "tough", spent: false },
      ],
      voice: "player",
    });
    expect(two.text.endsWith(" recibe los estados Aturdido, Confundido y Duro.")).toBe(true);
  });

  test("weakened and empowered are drawn as tokens, and say what they did as they leave (#1827)", () => {
    const lineOf = (event: object) => logLine(event as GameEvent, state, viewer, POOL_DEPS)!;
    const given = { type: "statusGiven", instanceId: rhino, status: "weakened" };
    const activated = {
      type: "statusRemoved",
      instanceId: rhino,
      status: "weakened",
      reason: "activated",
      activation: { power: "attack", bonus: -1 },
    };
    const opposed = {
      type: "statusRemoved",
      instanceId: rhino,
      status: "empowered",
      reason: "opposed",
      insteadOf: "weakened",
    };
    expect(lineOf(given).tags).toEqual([{ status: "weakened", spent: false }]);
    expect(lineOf(activated).text).toMatch(/ got \u22121 to its attack from$/);
    expect(lineOf(activated).tags).toEqual([{ status: "weakened", spent: true }]);
    expect(lineOf(opposed).text).toMatch(/ is not given Weakened and discards$/);
    expect(lineOf(opposed).tags).toEqual([{ status: "empowered", spent: true }]);
    useSpanish();
    expect(lineOf(activated).text).toMatch(/: \u22121 a su ataque por$/);
    expect(lineOf(opposed).text).toMatch(/ no recibe Debilitado y descarta$/);
  });

  test("words the review's lines with the guide's terms and lower-case fragments mid-sentence", () => {
    useSpanish();
    const facedown = line({
      type: "cardPutIntoPlayFacedown",
      instanceId: hero,
      playerId: viewer,
      as: "minion",
    } as GameEvent);
    expect(facedown).toBe("Un esbirro boca abajo entró en juego, enfrentándose a ti.");
    const readied = line({
      type: "readyCardsCostSettled",
      playerId: viewer,
      instanceIds: [],
      paid: false,
    } as unknown as GameEvent);
    expect(readied).toMatch(/^No se preparó ninguna carta/);
    expect(line({ type: "formChanged", playerId: viewer, to: "hero" } as unknown as GameEvent)).toMatch(
      /^Cambiaste a la identidad de héroe\.$/,
    );
  });

  test("the viewer named in a list is lower case mid-sentence, as English's 'you' is", () => {
    useSpanish();
    const owed = {
      type: "forcedActionsRequired",
      actions: [{ playerId: viewer, instanceId: hero }],
    } as unknown as GameEvent;
    expect(line(owed)).toMatch(/^Acción forzada pendiente, tú: .+\. Úsala para terminar la fase\.$/);
  });

  test("the seed line opens the log in Spanish", () => {
    useSpanish();
    expect(withSeedLine(emptyLog(), 7).lines.map(shownLine)[0]!.text).toBe(
      "Semilla 7. La misma semilla y las mismas jugadas repiten esta partida tal cual.",
    );
  });
});

describe("the log's Spanish catalog", () => {
  const en = LOG_LINES_EN as Readonly<Record<string, string>>;
  const es = LOG_LINES_ES as Readonly<Record<string, string | undefined>>;

  test("has no key English lacks, and keeps each message's {placeholders}", () => {
    expect(Object.keys(es).filter((key) => !(key in en))).toEqual([]);
    const mismatched = Object.entries(es)
      .filter(([key, text]) => placeholdersOf(text!).join() !== placeholdersOf(en[key]!).join())
      .map(([key]) => key);
    expect(mismatched).toEqual([]);
  });

  test("translates every English line (a new line without Spanish is listed here)", () => {
    expect(Object.keys(en).filter((key) => es[key] === undefined)).toEqual([]);
  });

  test("gives every viewer form (`.you`) its seat form, so `say` always finds both", () => {
    const keys = new Set(Object.keys(en));
    const base = (key: string) => key.replace(/\.you(?=_one$|_other$|$)/, "");
    const lonely = [...keys].filter(
      (key) => key !== "logLine.you" && /\.you(_one|_other)?$/.test(key) && !keys.has(base(key)),
    );
    expect(lonely).toEqual([]);
  });

  test("no sentence is written in log-lines.ts itself: every line goes through the catalog", () => {
    const source = readFileSync(new URL("./log-lines.ts", import.meta.url), "utf8")
      // Comments and doc comments name sentences on purpose; only code counts.
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    // A string literal holding two English words in a row ("took 0 damage", "the encounter deck") is a sentence that
    // skipped the catalog. Keys, regexes and engine values have none.
    const literals = [...source.matchAll(/(["`])((?:(?!\1)[^\\\n]|\\.)*)\1/g)].map((m) => m[2]!);
    const prose = literals.filter((text) => !text.startsWith("logLine.") && /\b[a-z]{2,} [a-z]{2,}\b/.test(text));
    // `cardName`'s own placeholder, matched to translate it, and a printed rule's icon spoken (English rule text).
    expect(prose).toEqual(["a facedown card", " per hero"]);
  });
});

afterAll(() => {
  useEnglish();
});

describe("a log worded when it is read (review of #1573)", () => {
  const attack = (): GameEvent =>
    ({ type: "enemyActivated", enemyInstanceId: rhino, playerId: viewer, activation: "attack" }) as GameEvent;
  const build = () =>
    appendEvents(
      appendEvents(
        withSeedLine(emptyLog(), 7),
        [{ type: "roundStarted", round: 2 } as GameEvent],
        state,
        viewer,
        POOL_DEPS,
      ),
      [attack()],
      state,
      viewer,
      POOL_DEPS,
    );

  test("names the cards of lines written before the Spanish names arrived, once they are in", async () => {
    useSpanish();
    const log = build();
    const entry = log.lines.at(-1)!;
    expect(shownLine(entry).text).toBe(`${cardOf(state, rhino)!.name} te ataca.`);
    await loadNames();
    // The same line objects, read again: no rebuild.
    expect(
      log.lines
        .map(shownLine)
        .slice(1)
        .map((l) => l.text),
    ).toEqual(["Empieza la ronda 2.", "Rinoceronte te ataca."]);
    const last = shownLine(entry);
    expect(last.cards?.map((m) => last.text.slice(m.start, m.end))).toEqual(["Rinoceronte"]);
  });

  test("reads in the new language after a switch, and back, with the same ids and links", async () => {
    const log = build();
    const englishTexts = log.lines.map(shownLine).map((l) => l.text);
    const last = shownLine(log.lines.at(-1)!);
    expect(englishTexts.at(-1)).toBe(`${cardOf(state, rhino)!.name} attacks you.`);
    expect(last.cards?.map((m) => last.text.slice(m.start, m.end))).toEqual([cardOf(state, rhino)!.name]);
    useSpanish();
    await loadNames();
    expect(
      log.lines
        .map(shownLine)
        .slice(1)
        .map((l) => l.text),
    ).toEqual(["Empieza la ronda 2.", "Rinoceronte te ataca."]);
    useEnglish();
    expect(log.lines.map(shownLine).map((l) => l.text)).toEqual(englishTexts);
  });

  test("a 2,000-command game's log keeps plain words, never a game state", () => {
    let log = withSeedLine(emptyLog(), 7);
    for (let round = 1; round <= 2000; round++) {
      log = appendEvents(log, [{ type: "roundStarted", round } as GameEvent, attack()], state, viewer, POOL_DEPS);
    }
    expect(log.lines.length).toBe(400);
    // Every line is plain data: its words, links and facts (`log-facts.ts`), no getter, closure or game object. It
    // survives a JSON round trip and a structured clone unchanged, and the whole log stays small.
    const json = JSON.stringify(log.lines);
    expect(json.length).toBeLessThan(300_000);
    expect(structuredClone(log.lines)).toEqual(JSON.parse(json));
    for (const line of log.lines) {
      expect(Object.keys(line).sort()).toEqual(["facts", "id", "links", "ref", "round", "tags", "voice", "words"]);
      expect(Object.getOwnPropertyNames(line).sort()).toEqual(Object.keys(line).sort());
      expect(typeof line.words).toBe("string");
    }
  });
});

describe("a helper's words in a line, worded when drawn (review of #1573, round 3)", () => {
  const onlyOption = (missing: object): GameEvent =>
    ({
      type: "optionChosen",
      label: "Place 1 threat",
      index: 0,
      onlyOption: true,
      unavailable: {
        chooserId: viewer,
        sourceInstanceId: null,
        abilityId: null,
        options: [{ index: 1, label: "Stun", reason: "noTarget", missing }],
      },
    }) as GameEvent;

  test("an only-option line names its card in the language it is read in, both ways", async () => {
    const event = onlyOption({
      target: { categories: ["minion"] },
      blocked: { instanceId: rhino, status: "stunned", cause: "statusHeld" },
    });
    const entry = appendEvents(emptyLog(), [event], state, viewer, POOL_DEPS).lines.at(-1)!;
    const english = shownLine(entry).text;
    expect(english).toContain(cardOf(state, rhino)!.name);
    useSpanish();
    await loadNames();
    const spanish = shownLine(entry).text;
    expect(spanish).toContain("Rinoceronte");
    expect(spanish).not.toContain(cardOf(state, rhino)!.name);
    expect(spanish).not.toContain("already");
    useEnglish();
    expect(shownLine(entry).text).toBe(english);
  });

  test("a Spanish export words a helper's trait in Spanish, with the app left in English", () => {
    const event = onlyOption({ target: { categories: ["ally"], trait: "AVENGER" } });
    const english = fullLogLines([event], state, POOL_DEPS).at(-1)!.text;
    expect(english).toContain("Avenger");
    const spanish = inLanguage("es", () => fullLogLines([event], state, POOL_DEPS).at(-1)!.text);
    expect(spanish).toContain("Vengador");
    expect(artLanguageNow()).toBe("en");
  });
});

describe("printed ability names and option labels in a line, worded when drawn (#1574 merged in)", () => {
  afterEach(() => resetCardTextForTest());

  const scientist = { abilityId: "01001b.scientist" };
  const lineOf = (event: object) =>
    appendEvents(emptyLog(), [event as GameEvent], state, viewer, POOL_DEPS).lines.at(-1)!;

  test("an ability's printed name follows the language the line is read in, whichever it was logged in", async () => {
    await loadCardText("es");
    const spanishName = localizedAbilityName(cardOf(state, hero), "01001b.scientist", "Scientist", "es");
    expect(spanishName).toBeTruthy();
    for (const event of [
      { type: "abilityResolved", ...scientist, forced: false },
      { type: "abilityIgnored", ...scientist },
    ]) {
      useSpanish();
      const entry = lineOf({ ...event, instanceId: hero });
      expect(shownLine(entry).text).toContain(spanishName!);
      useEnglish();
      expect(shownLine(entry).text).toContain("Scientist");
      expect(shownLine(entry).text).not.toContain(spanishName!);
      const logged = lineOf({ ...event, instanceId: hero });
      useSpanish();
      expect(shownLine(logged).text).toContain(spanishName!);
    }
  }, 60_000);

  test("an only-option line words its option as the choice sheet does, in the language it is read in", () => {
    const event = {
      type: "optionChosen",
      label: "Remove 1 threat from a scheme",
      index: 0,
      onlyOption: true,
      unavailable: { chooserId: null, sourceInstanceId: null, abilityId: null, options: [] },
    };
    const spanishLabel = localizedOptionLabel("Remove 1 threat from a scheme", "es");
    expect(spanishLabel).not.toBe("Remove 1 threat from a scheme");
    const entry = lineOf(event);
    expect(shownLine(entry).text).toContain("Remove 1 threat from a scheme");
    useSpanish();
    expect(shownLine(entry).text).toContain(spanishLabel);
    expect(shownLine(entry).text).not.toContain("Remove 1 threat from a scheme");
  });
  test("a card named in an option label is named in the language the line is read in, once its names load", async () => {
    const rhinoName = cardOf(state, rhino)!.name;
    const label = `${rhinoName} (take 2 damage)`;
    const event = {
      type: "optionChosen",
      label,
      index: 0,
      onlyOption: true,
      unavailable: { chooserId: null, sourceInstanceId: null, abilityId: null, options: [] },
    };
    // Logged in English, before any Spanish names are in.
    const entry = lineOf(event);
    expect(shownLine(entry).text).toContain(label);
    useSpanish();
    // Every card printed "Rhino" (each villain stage) has the one Spanish name.
    const rhinos = Object.values(state.cardPool).filter((c) => c.name === rhinoName);
    await loadCardNames("es", async () => Object.fromEntries(rhinos.map((c) => [c.id as string, "Rinoceronte"])));
    expect(shownLine(entry).text).toContain("Rinoceronte (sufre 2 de Daño)");
    useEnglish();
    expect(shownLine(entry).text).toContain(label);
  });
});

test("a correction by hand names the viewer, and a kept line follows a change of language", () => {
  const adjusted = (adjustment: object): GameEvent =>
    ({ type: "manualAdjustment", adjustment }) as unknown as GameEvent;
  const events = [
    adjusted({ kind: "draw", playerId: viewer, count: 1 }),
    adjusted({ kind: "damage", instanceId: rhino, amount: 1 }),
  ];
  const english = ["Manual adjust: draw 1 card for you.", "Manual adjust: +1 damage on Rhino."];
  const spanish = ["Ajuste manual: 1 carta robada para ti.", "Ajuste manual: +1 de daño en Rhino."];
  const keep = () => appendEvents(emptyLog(), events, state, viewer, POOL_DEPS);
  const read = (log: ReturnType<typeof keep>) => log.lines.map((line) => shownLine(line).text);
  const madeInEnglish = keep();
  expect(read(madeInEnglish)).toEqual(english);
  useSpanish();
  expect(read(madeInEnglish)).toEqual(spanish);
  const madeInSpanish = keep();
  useEnglish();
  expect(read(madeInSpanish)).toEqual(english);
});
