# The characters' powers

One sheet for each power, played from the card that used it to what it hits
(`packages/client/src/scenes/board/loose/power.ts`). Who uses which is in `packages/client/src/view/power-clips.ts`, with
the layout every sheet shares: 40 frames of 660 x 438, six to a row, 24 a second, the hit at 560 ms. A second sheet,
`<name>-marks.webp`, holds what the power leaves on the card and the table, at half that size.

Each figure is cut from the character's own card scan in `assets/card-art/` (Marvel Champions: The Card Game, Fantasy
Flight Games and Marvel). The light, smoke, sparks, webs, cracks and marks around them are drawn by shaders written for
this project, then saved as frames with a transparent background.
