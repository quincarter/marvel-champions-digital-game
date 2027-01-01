/**
 * The Spanish option-label catalog (issue #1560) against the English it translates. The English is read from the
 * source: every option a card script writes (walked out of the playable ability registry, so a label built from a
 * constant counts too), every `label: "…"` in the engine's resolvers, and the lists in `option-labels-en.ts`.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CAMPAIGNS, giveBuff, giveDebuff, self } from "@mc/cards";
import { POOL_DEPS } from "../content/pool.js";
import { hasSpanishOptionLabel, placeholdersOf } from "../view/option-label-text.js";
import {
  CLIENT_OPTION_LABELS_EN,
  ENGINE_OPTION_LABELS_EN,
  LABEL_SHAPES_EN,
  OPTION_LABEL_TEMPLATES_EN,
  UNTRANSLATED_OPTION_LABELS,
} from "./option-labels-en.js";
import { OPTION_LABEL_TEMPLATES_ES, OPTION_LABELS_ES } from "./option-labels-es.js";

const PACKAGES = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const ENGINE_SRC = join(PACKAGES, "engine/src");

/**
 * Every `chooseOne` option label in the card scripts, from the compiled ability definitions, and in the campaigns'
 * instructions (their setup and between-scenario offers). "Give it a Buff / a Debuff" is for packs alone, so no script in
 * the pool holds the options it makes.
 */
function scriptLabels(): Set<string> {
  const labels = new Set<string>();
  const seen = new WeakSet<object>();
  const walk = (value: unknown): void => {
    if (!value || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) return value.forEach(walk);
    const node = value as Record<string, unknown>;
    if (node["kind"] === "chooseOne" && Array.isArray(node["options"])) {
      for (const option of node["options"] as { label?: unknown }[]) {
        if (typeof option.label === "string") labels.add(option.label);
      }
    }
    Object.values(node).forEach(walk);
  };
  walk(Object.values(POOL_DEPS.abilities));
  walk(CAMPAIGNS);
  walk([giveBuff(self), giveDebuff(self)]);
  return labels;
}

function engineFiles(dir: string): string[] {
  if (statSync(dir).isFile()) return [dir];
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return engineFiles(path);
    return name.endsWith(".ts") && !name.endsWith(".test.ts") ? [path] : [];
  });
}

/** Every `label: "…"` written in the engine's resolvers. */
function engineLabels(): Set<string> {
  const labels = new Set<string>();
  for (const file of engineFiles(join(ENGINE_SRC, "resolve"))) {
    for (const match of readFileSync(file, "utf8").matchAll(/\blabel: "((?:[^"\\]|\\.)*)"/g)) labels.add(match[1]!);
  }
  return labels;
}

/**
 * The template literals in `src`, each as its shape: its text with every `${…}` written `{}` (a template nested in an
 * expression is listed on its own), with where it starts. Strings and comments are skipped.
 */
function templateShapes(src: string): { readonly start: number; readonly shape: string }[] {
  const out: { start: number; shape: string }[] = [];
  let i = 0;
  const skipString = (quote: string): void => {
    for (i++; i < src.length && src[i] !== quote; i++) if (src[i] === "\\") i++;
    i++;
  };
  const expression = (): void => {
    let depth = 1;
    while (i < src.length && depth > 0) {
      const c = src[i]!;
      if (c === "'" || c === '"') skipString(c);
      else if (c === "`") template();
      else {
        if (c === "{") depth++;
        if (c === "}") depth--;
        i++;
      }
    }
  };
  const template = (): void => {
    const start = i++;
    let shape = "";
    while (i < src.length && src[i] !== "`") {
      if (src[i] === "\\") {
        shape += src.slice(i, i + 2);
        i += 2;
      } else if (src[i] === "$" && src[i + 1] === "{") {
        i += 2;
        expression();
        shape += "{}";
      } else shape += src[i++];
    }
    i++;
    out.push({ start, shape });
  };
  while (i < src.length) {
    const c = src[i]!;
    if (c === "/" && src[i + 1] === "/") i = src.indexOf("\n", i) < 0 ? src.length : src.indexOf("\n", i);
    else if (c === "/" && src[i + 1] === "*") i = src.indexOf("*/", i) + 2;
    else if (c === "'" || c === '"') skipString(c);
    else if (c === "`") template();
    else i++;
  }
  return out;
}

/**
 * Where `src` declares a helper named for the label it returns (`forcedStepLabel`): from its name to the end of its body,
 * the next line that is blank or closes it at the margin.
 */
function labelHelpers(src: string): readonly (readonly [number, number])[] {
  return [...src.matchAll(/^(?:export )?(?:const|function) \w*Label\b/gm)].map(({ index }) => {
    const length = src.slice(index).search(/\n(?:[})]|\r?\n)/);
    return [index, length < 0 ? src.length : index + length] as const;
  });
}

/**
 * The shapes of the template literals written as a `label:` or an `option(…)`'s label, or returned by a label helper
 * (`labelHelpers`), in the engine and the campaigns.
 */
function labelShapes(): Map<string, string> {
  const shapes = new Map<string, string>();
  const roots = [join(ENGINE_SRC, "actions.ts"), join(ENGINE_SRC, "resolve"), join(PACKAGES, "cards/src/campaigns")];
  for (const file of roots.flatMap(engineFiles)) {
    const src = readFileSync(file, "utf8");
    const helpers = labelHelpers(src);
    for (const { start, shape } of templateShapes(src)) {
      const near = (word: string): boolean => {
        const at = src.lastIndexOf(word, start);
        const between = src.slice(at + word.length, start);
        return (
          at >= 0 && start - at < 250 && !/;|\b(ref|optionId|options|kind|prompt|playerId|minSelections):/.test(between)
        );
      };
      const returned = helpers.some(([from, to]) => start > from && start < to);
      if (returned || near("label:") || near("option(")) shapes.set(shape, file);
    }
  }
  return shapes;
}

const ENGLISH = new Set([
  ...scriptLabels(),
  ...engineLabels(),
  ...Object.keys(ENGINE_OPTION_LABELS_EN),
  ...CLIENT_OPTION_LABELS_EN,
]);

/** The parts a translation must keep: icon tokens, numbers and a variable X. */
const kept = (text: string): string[] => [...text.matchAll(/\[[a-z_A-Z]+\]|\d+|\bX\b/g)].map((m) => m[0]).sort();

/** The words the official Spanish guide never uses (`terminology-es.test.ts`'s list). */
const BANNED = /frustr(?:ar|aci[oó]n)|complot|secuaz|comod[ií]n/i;

describe("the Spanish option labels (#1560)", () => {
  it("reads several hundred English labels from the source", () => {
    expect(ENGLISH.size).toBeGreaterThan(500);
    expect(ENGLISH.has("Confuse your identity")).toBe(true);
    expect(ENGLISH.has("No defense")).toBe(true);
  });

  it("keys every Spanish label by an English label the game really offers", () => {
    const stray = Object.keys(OPTION_LABELS_ES).filter((label) => !ENGLISH.has(label));
    expect(stray).toEqual([]);
  });

  it("keeps each label's icons, numbers and X", () => {
    const changed = Object.entries(OPTION_LABELS_ES).filter(([en, es]) => kept(en).join() !== kept(es).join());
    expect(changed).toEqual([]);
  });

  it("keys every Spanish template by an English one, with the same placeholders", () => {
    for (const [template, spanish] of Object.entries(OPTION_LABEL_TEMPLATES_ES)) {
      expect(Object.keys(OPTION_LABEL_TEMPLATES_EN), template).toContain(template);
      expect(placeholdersOf(spanish).sort(), template).toEqual(placeholdersOf(template).sort());
    }
  });

  it("translates every English template", () => {
    const missing = Object.keys(OPTION_LABEL_TEMPLATES_EN).filter((template) => !OPTION_LABEL_TEMPLATES_ES[template]);
    expect(missing).toEqual([]);
  });

  it("the engine still writes each label listed as its own", () => {
    for (const [label, file] of Object.entries(ENGINE_OPTION_LABELS_EN)) {
      expect(readFileSync(join(ENGINE_SRC, file), "utf8"), label).toContain(`"${label}"`);
    }
  });

  it("reads the campaigns' offers too", () => {
    expect(ENGLISH.has("Sit this scenario out")).toBe(true);
    expect(ENGLISH.has("Place that damage on Hope Summers")).toBe(true);
  });

  // A label the engine or a campaign builds at run time is checked by its shape: each must be listed in
  // `LABEL_SHAPES_EN` with the templates that translate it (or null on purpose), and those templates must exist.
  it("accounts for every run-time label the engine and the campaigns write", () => {
    const shapes = labelShapes();
    expect(shapes.size).toBeGreaterThan(20);
    // One a helper returns (`forcedStepLabel`, `resolve/reveal.ts`), not written beside its `label:`.
    expect([...shapes.keys()]).toContain("Toughness: {}");
    expect([...shapes.keys()].filter((shape) => !Object.hasOwn(LABEL_SHAPES_EN, shape))).toEqual([]);
    const templates = Object.values(LABEL_SHAPES_EN).flatMap((list) => list ?? []);
    expect(templates.filter((template) => !Object.hasOwn(OPTION_LABEL_TEMPLATES_EN, template))).toEqual([]);
    expect(Object.keys(LABEL_SHAPES_EN).filter((shape) => !shapes.has(shape))).toEqual([]);
  });

  it("uses the official Spanish terms", () => {
    const spanish = [...Object.values(OPTION_LABELS_ES), ...Object.values(OPTION_LABEL_TEMPLATES_ES)];
    expect(spanish.filter((text) => BANNED.test(text))).toEqual([]);
  });

  // A new card script's option shows in English until it has a Spanish entry. This fails with the list of labels that
  // have none, so the gap grows only on purpose: translate them, or list them in `UNTRANSLATED_OPTION_LABELS`.
  it("lists every English label still without Spanish", () => {
    const untranslated = [...ENGLISH].filter((label) => !hasSpanishOptionLabel(label)).sort();
    expect(untranslated).toEqual([...UNTRANSLATED_OPTION_LABELS].sort());
  });
});
