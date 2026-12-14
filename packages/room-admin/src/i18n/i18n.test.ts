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
