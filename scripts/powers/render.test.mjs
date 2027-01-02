import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";

describe("render.mjs", () => {
  // Node reads the file's TypeScript as it is: one import of another module of the client's, and no sheet can be made.
  it("can read the layout of the sheets from the client", async () => {
    const { CLIPS, frameTimes, sheetsOf } = await import("../../packages/client/src/view/power-clips.ts");
    for (const clip of Object.keys(CLIPS)) {
      assert.ok(frameTimes(clip).length > 0, clip);
      assert.ok(sheetsOf(clip).length > 0, clip);
    }
  });

  it("knows which shared shader functions a power reaches", async () => {
    const { reached } = await import("./rendered.mjs");
    const library = `#version 300 es
uniform float t; // not a function
float ns(vec2 p){
  return fract(p.x);
}
float fbm(vec2 p){return ns(p)+ns(p*2.);}
vec3 bolt(vec2 p,
  vec2 a){
  if(t>0.){a=p;}
  return vec3(ns(a));
}
void dent(inout vec3 b){b*=.5;}
`;
    const names = (code) => reached(library, code).flatMap((part) => /^\w+ (\w+)\(/.exec(part)?.[1] ?? []);
    assert.deepEqual(names("b+=fbm(p);"), ["ns", "fbm"]);
    assert.deepEqual(names("b+=bolt(p,G);dent(b);"), ["ns", "bolt", "dent"]);
    assert.ok(reached(library, "").some((part) => part.startsWith("uniform")));
  });

  it("has rendered every power again since its timing or its marks changed", async () => {
    const { CLIPS } = await import("../../packages/client/src/view/power-clips.ts");
    const { layoutOf, RENDERED } = await import("./rendered.mjs");
    const rendered = JSON.parse(await readFile(RENDERED, "utf8"));
    const stale = Object.keys(CLIPS).filter((clip) => rendered[clip]?.layout !== layoutOf(clip));
    assert.deepEqual(stale, [], `node scripts/powers/render.mjs --put ${stale.join(",")}`);
  });
});
