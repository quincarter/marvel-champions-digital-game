/**
 * The Spanish option-label catalog (issue #1560) against the English it translates. The English is read from the
 * source: every option a card script writes (walked out of the playable ability registry, so a label built from a
 * constant counts too), every `label: "…"` in the engine's resolvers, and the lists in `option-labels-en.ts`.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { POOL_DEPS } from "../content/pool.js";
import { hasSpanishOptionLabel, placeholdersOf } from "../view/option-label-text.js";
import {
  CLIENT_OPTION_LABELS_EN,
  ENGINE_OPTION_LABELS_EN,
  OPTION_LABEL_TEMPLATES_EN,
  UNTRANSLATED_OPTION_LABELS,
} from "./option-labels-en.js";
import { OPTION_LABEL_TEMPLATES_ES, OPTION_LABELS_ES } from "./option-labels-es.js";

const ENGINE_SRC = join(dirname(fileURLToPath(import.meta.url)), "../../../engine/src");

/** Every `chooseOne` option label in the card scripts, from the compiled ability definitions. */
function scriptLabels(): Set<string> {
  const labels = new Set<string>();
  const walk = (value: unknown): void => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== "object") return;
    const node = value as Record<string, unknown>;
    if (node["kind"] === "chooseOne" && Array.isArray(node["options"])) {
      for (const option of node["options"] as { label?: unknown }[]) {
        if (typeof option.label === "string") labels.add(option.label);
      }
    }
    Object.values(node).forEach(walk);
  };
  walk(Object.values(POOL_DEPS.abilities));
  return labels;
}

function engineFiles(dir: string): string[] {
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
