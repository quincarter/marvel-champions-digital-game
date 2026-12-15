import { en } from "./en.js";
import { es } from "./es.js";

/** Every key of a text tree, with the arguments a function is called with to see what it says. */
function leaves(node: unknown, path = ""): [string, string][] {
  if (typeof node === "string") return [[path, node]];
  if (typeof node === "function")
    return leaves((node as (...args: unknown[]) => unknown)("X", "Y", "Z", "W", "V"), `${path}()`);
  if (node && typeof node === "object") {
    return Object.entries(node).flatMap(([key, value]) => leaves(value, path ? `${path}.${key}` : key));
  }
  return [];
}

describe("the panel's two languages", () => {
  const spanish = new Map(leaves(es));

  it("have the same words, none of them empty where English has some", () => {
    const english = leaves(en);
    expect([...spanish.keys()].sort()).toEqual(english.map(([path]) => path).sort());
    for (const [path, words] of english) {
      if (words !== "") expect(spanish.get(path), path).not.toBe("");
    }
  });

  it("don't use dashes to join a sentence, in either", () => {
    for (const [path, words] of [...leaves(en), ...leaves(es)]) expect(words, path).not.toMatch(/[\u2014\u2013]/);
  });

  it("translate the network page", () => {
    const network = leaves(en.network);
    // A product's name is the same in both.
    const untranslated = network.filter(
      ([path, words]) =>
        words.length > 12 && path !== "access.options.tunnel.label" && spanish.get(`network.${path}`) === words,
    );
    expect(untranslated).toEqual([]);
  });
});

describe("the log's line for the rules for new rooms", () => {
  const line = (language: typeof en | typeof es, target: string) => language.action["change-room-rules"](target);

  it("says the numbers it was saved with, in either language", () => {
    expect(line(en, "maxRoomParticipants=30 roomsPerIpPerDay=50")).toBe(
      "Changed the rules for new rooms: 30 people in a room, 50 rooms a day per network",
    );
    expect(line(es, "maxRoomParticipants=30 roomLookupsPerIpPerHour=1000")).toBe(
      "Cambió las reglas de las salas nuevas: 30 personas por sala, 1000 consultas de código de sala por hora y red",
    );
  });

  it("still reads the switch, and a target it can't read", () => {
    expect(line(en, "on")).toBe("Made a password required in new rooms");
    expect(line(es, "off")).toBe("Hizo opcional la contraseña en las salas nuevas");
    expect(line(en, "")).toBe("Changed the rules for new rooms");
  });
});
