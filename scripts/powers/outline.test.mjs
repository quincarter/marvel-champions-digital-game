import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, it } from "node:test";

const root = path.resolve(import.meta.dirname, "../..");
const python = ["python3", "python"].find((name) => spawnSync(name, ["-c", "import PIL"]).status === 0);
/** Runs Python next to `outline.py` and gives back what it prints as JSON. */
function run(code) {
  assert.ok(python, "needs Python with Pillow");
  const ran = spawnSync(python, ["-c", `import json, sys\nsys.path.insert(0, "scripts/powers")\n${code}`], {
    cwd: root,
    encoding: "utf8",
  });
  assert.equal(ran.status, 0, ran.stderr);
  return JSON.parse(ran.stdout);
}

describe("outline.py", { skip: python || process.env.CI ? false : "needs Python with Pillow" }, () => {
  it("finds a figure's edge from points that only come near it, the same way every time", () => {
    const [first, again] = run(`
from PIL import Image, ImageDraw
from outline import outline
a = Image.new("RGB", (200, 200), (225, 220, 210))
ImageDraw.Draw(a).ellipse((50, 50, 150, 150), fill=(40, 30, 60))
rough = [(100, 44), (137, 62), (157, 100), (138, 136), (100, 156), (63, 138), (44, 100), (62, 64)]
print(json.dumps([outline(a, rough, set(), 12) for _ in range(2)]))`);
    assert.deepEqual(first, again);
    assert.ok(first.length > 8, "follows the curve, not only the points");
    const off = first.map(([x, y]) => Math.abs(Math.hypot(x - 100, y - 100) - 50)).sort((a, b) => a - b);
    assert.ok(
      off[Math.floor(off.length / 2)] <= 2,
      `half the outline is more than ${off[Math.floor(off.length / 2)]} off`,
    );
  });

  it("finds a character's cards in the card data: their own set, under either name, and quotation marks in one", () => {
    const [hero, other, quoted, dotted] = run(`
from outline import cards
print(json.dumps([cards("Iceman"), cards("Miles Morales"), cards('The "Immortal"'), cards("Sarah Garza")]))`);
    // His identity, his ally in another hero's pack, and Ice Slide, which has his name nowhere
    for (const card of ["46001a", "38010", "46006"]) assert.ok(hero.includes(card), card);
    assert.ok(other.includes("27030a"));
    assert.ok(quoted.length > 0);
    // In a set with dots in its name
    assert.ok(dotted.length > 0);
  });
});
