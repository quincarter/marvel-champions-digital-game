// @vitest-environment happy-dom
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { layerVariables } from "./ui-layer.js";

const TOKENS_CSS = readFileSync(join(__dirname, "../../../ui/src/shared/styles/tokens.css"), "utf8");

/** The declarations of the first rule whose selector is `selector`. */
function declarationsOf(css: string, selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) return {};
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  const out: Record<string, string> = {};
  for (const match of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) out[match[1]!] = match[2]!.trim();
  return out;
}

/** What the stylesheet gives a root with this scheme and form factor: `:root`, then the dark, then the desktop override. */
function resolved(css: string, scheme: "light" | "dark", desktop: boolean): Record<string, string> {
  return {
    ...declarationsOf(css, ":root"),
    ...(scheme === "dark" ? declarationsOf(css, ':root[data-theme="dark"]') : {}),
    ...(desktop ? declarationsOf(css, ":root[data-desktop]") : {}),
  };
}

describe("the tokens stylesheet", () => {
  for (const scheme of ["light", "dark"] as const) {
    for (const desktop of [false, true]) {
      it(`gives every computed layer variable its value (${scheme}, desktop ${desktop})`, () => {
        const sheet = resolved(TOKENS_CSS, scheme, desktop);
        for (const [name, value] of Object.entries(layerVariables(scheme, desktop))) expect(sheet[name]).toBe(value);
      });
    }
  }

  it("is loaded once, from the client entry, through the ui package export", () => {
    const main = readFileSync(join(__dirname, "../main.ts"), "utf8");
    const pkg = JSON.parse(readFileSync(join(__dirname, "../../../ui/package.json"), "utf8")) as {
      exports: Record<string, string>;
    };
    expect(main.split('import "@mc/ui/tokens.css";')).toHaveLength(2);
    expect(pkg.exports["./tokens.css"]).toBe("./src/shared/styles/tokens.css");
  });
});

function stylesFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "dist") continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) stylesFiles(path, out);
    else if (name.endsWith(".styles.ts")) out.push(path);
  }
  return out;
}

describe("component styles", () => {
  const files = [join(__dirname, ".."), join(__dirname, "../../../ui/src")].flatMap((root) => stylesFiles(root));

  it("never write :root (a component sets defaults on :host and reads inherited --mc- tokens)", () => {
    const offenders = files.filter((f) => !f.endsWith("tokens.styles.ts") && /:root/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });

  it("read only --mc- tokens the tokens stylesheet declares (one with a fallback may be optional)", () => {
    const declared = new Set(Object.keys(declarationsOf(TOKENS_CSS, ":root")));
    const used = new Set<string>();
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      for (const match of text.matchAll(/var\((--mc-(?:text|fill|line|font|small)-[\w-]+)\s*\)/g)) used.add(match[1]!);
    }
    expect([...used].filter((name) => !declared.has(name))).toEqual([]);
  });
});
