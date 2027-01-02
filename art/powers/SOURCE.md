# The characters' powers

One sheet for each power, played from the card that used it to what it hits
(`packages/client/src/scenes/board/loose/power.ts`). Who uses which is in `packages/client/src/view/power-clips.ts`, with the layout every sheet shares: frames of 660 x 438, six to a row, packed closest around the strike (`frameTimes`), and blended into each other on the screen. A power with more to show after the blow has a `pace` of its own, with as many frames: render its sheet again whenever that changes, or whether its marks are turned (`prints`); `scripts/powers/render.test.mjs` fails until you have. What is drawn, and the cut-outs, only a browser can compare: `node scripts/powers/render.mjs --stale` names the sheets that are behind. A second sheet, `<name>-marks.webp`, holds what the power leaves on the card and the table, at half that size, and a third, `<name>-sky.webp`, weather over the target.

Each figure is cut from the character's own card scan in `assets/card-art/` (Marvel Champions: The Card Game, Fantasy Flight Games and Marvel). The light, smoke, sparks, webs, cracks and marks around them are drawn by shaders written for this project, then saved as frames with a transparent background.

They are saved and not drawn live because of what they cost: each pixel of an effect takes dozens of layers of noise, which a phone or the 4K Linux app could not draw at the screen's rate. A ready-made frame costs ten texture reads at each pixel, however rich it is.

## Making one

`.claude/skills/hero-power/SKILL.md` goes through it step by step, for a person as much as for Claude. In short, on a computer with a graphics card:

```bash
pnpm assets:fetch
python scripts/powers/outline.py 06012 "…"      # a figure's outline, for cut.py
python scripts/powers/cut.py                    # every figure, cut out (or only those named)
node scripts/powers/render.mjs --look thor      # a few moments of a power, quickly
node scripts/powers/render.mjs --put thor       # its sheets, into the game and incoming/art/powers/
python scripts/powers/check.py thor             # what has gone wrong before
node scripts/powers/film.mjs thor               # the real game, on every table
```
