# The characters' powers

One sheet for each power, played from the card that used it to what it hits
(`packages/client/src/scenes/board/loose/power.ts`). Who uses which is in `packages/client/src/view/power-clips.ts`, with the layout every sheet shares: frames of 660 x 438, six to a row, packed closest around the strike (`frameTimes`), and blended into each other on the screen. A power with more to show after the blow has a `pace` of its own, with as many frames: render its sheet again whenever that changes, or whether its marks are turned (`prints`), since nothing checks that the two agree. A second sheet, `<name>-marks.webp`, holds what the power leaves on the card and the table, at half that size, and a third, `<name>-sky.webp`, weather over the target.

Each figure is cut from the character's own card scan in `assets/card-art/` (Marvel Champions: The Card Game, Fantasy Flight Games and Marvel). The light, smoke, sparks, webs, cracks and marks around them are drawn by shaders written for this project, then saved as frames with a transparent background.

They are saved and not drawn live because of what they cost: each pixel of an effect takes dozens of layers of noise, which a phone or the 4K Linux app could not draw at the screen's rate. A ready-made frame costs ten texture reads at each pixel, however rich it is.

## Making one

1. Add the figure's outline to `scripts/powers/cut.py`, the power to `scripts/powers/effects.js` (or a file it takes in, such as `strength.js`), and its layers to `SPECS` in `packages/client/src/view/power-clips.ts`.
2. Render it, on a computer with a graphics card:

   ```bash
   pnpm assets:fetch
   python scripts/powers/cut.py
   node scripts/powers/render.mjs thor
   ```

   It says so when something solid runs out of the frame. Without a name it renders them all.

3. Copy the sheets from `.media/powers/` to `incoming/art/powers/`, and add the character to `CHARACTERS` in `power-clips.ts`.
