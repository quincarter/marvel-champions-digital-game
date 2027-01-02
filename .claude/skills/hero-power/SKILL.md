---
name: hero-power
description: Make the attack animation ("power") of a hero or ally for the loose tables, from the painting on their card to a pull request's films - cut the figure out of the scan, build it from the ready-made moves (claws, punch, beam, bullets, lightning, throw and catch, slam), render its sheets, check them, film it in the game. Use when someone asks for a character's power, attack animation or special effect, or to change one that exists.
---

# Make a power

A power is a painted figure, cut from the character's own card, that comes out of the card that attacks, does what that
character does, and leaves its mark on what it hits. It is drawn by shaders on a computer with a graphics card, saved as a
sheet of 54 frames, and played by the table. `art/powers/SOURCE.md` says how the parts fit together.

The game plays powers for heroes and allies. A villain's can be drawn the same way, but the client has to learn to play it
first (`powerClip` in `power-clips.ts` gives an enemy none). Nor is there a place yet for an ally who is no hero as well: each entry
in `CHARACTERS` is a hero with their allies. A clip for one card alone (`spider-man-kick`) plays, but `film.mjs` films only
a hero's basic attack.

What the owner asked for, in order of weight:

- **Theirs alone.** What only this character does, big and powerful: Magik's stepping disc, Captain America's shield off
  three things and home. Read the card's name, text and art first, and any idea already written down for them.
- **Painted, never drawn.** The figure and anything they hold are cut from official card art. A shape made of lines and
  curves looks like a child drew it, and was turned down. Light, smoke, sparks, webs, cracks and ice are shaders. So is a
  small prop with a plain shape that no card shows well, such as dice or a missile, if it has real light and shade and
  holds up at full size.
- **From the card that attacks**, and it stays long enough to be seen.
- **It marks the card**: bullet holes, claw marks, dents, scorches, a cracked table.

Work from the repository's root. Node runs as the machine has it (on the owner's Windows PC, `mise exec -- node …`).

## 1. Cut the figure

```bash
pnpm assets:fetch                                          # the scans, once
python scripts/powers/cut.py                               # everyone cut so far, once
python scripts/powers/outline.py --cards "Valkyrie"           # every painting of them, side by side
python scripts/powers/outline.py 06012                     # the scan under a grid
python scripts/powers/outline.py 06012 "115 165 185 160 …" # the outline through your points, and a picture of the cut
```

1. Look at `--cards` (by who they are where two share a name: "Miles Morales"), and pick the painting with the most of the figure in it, moving, with nothing in front. It is often
   an event, an ally or a villain from another box: Vision's is his leader card from Civil War.
2. Read about 50 points off the grid picture, once round the figure, one wherever it turns. The script follows the
   painting's edges between them, and the same points always give the same outline.
3. Look at the picture it writes: the line on the left, the cut on the right over green. Where it strays, add a point, or
   put `!` after one to go straight to the next. On a light or busy background most points need it. Two or three rounds
   are usual. Hair, capes and thin blades need the most.
4. Add it to `scripts/powers/cut.py`, one line: `A('name','card id','the outline',[fades])`. A fade softens where the
   card's frame crops the painting, `('b',545,130)` from `y` 545 up over 130 pixels (`t`, `l` and `r` likewise). Never
   leave a straight cropped edge: round the outline there too. `holes=[…]` cuts out what shows through, such as the gap
   of an arm. `flip=1` turns a figure who faces left: everyone attacks up and to the right.
5. Cut a thing they throw or swing by itself, from the clearest picture of it on any card.
6. `python scripts/powers/cut.py vision` (without a name it cuts everyone again)

## 2. Build it from a move

`scripts/powers/moves.js` has the moves. See them all with `node scripts/powers/render.mjs --look` and
`.media/powers/look/moves.jpg`.

| Move     | What it is                                             | In `SPECS` (`power-clips.ts`)                                                    |
| -------- | ------------------------------------------------------ | -------------------------------------------------------------------------------- |
| `strike` | leaps out, cuts or punches one or more times           | `{ marks: true, prints: "figure", dash: LEAP }`, `pace: BUSY` with several blows |
| `shoot`  | leans out, aims, fires a `beam`, `bullet`s or a `bolt` | `{ marks: true }`, with `prints: "figure"` when a shot lands beside the middle   |
| `toss`   | throws a thing that bounces and may come back          | `{ marks: true, prints: "figure" }`                                              |
| `slam`   | comes down on it, and the table cracks                 | `{ marks: true, upright: true, stands: { x: 250, y: 175 }, dash: LEAP }`         |

The game shows marks from just before the hit. When something touches the card sooner, such as the first of several
shots, say when in `SPECS`: `marksFrom: -160`, as Wasp's has. Then `dash` has to end by that time too: until it does, the
whole picture is still sliding from the hero to the target, and the first shots land on the table beside it. That shows on
a computer, where the two are far apart, and hardly on a phone.

A working call of each move, with everything it needs, is in `samples` at the end of `moves.js`. Put the power in the file
of its kind: `strength.js`, `blades.js`, `energy.js`, `webs.js`, `magic.js` or `shots.js`, or a new one, such as
`villains.js`:

```js
import { moves } from "./moves.js";

export function villains(kit) {
  const { shoot } = moves(kit);
  return {
    ultron: shoot({
      name: "ult",
      art: "ultron", // in cut.py
      hand: [310, 142], // where it leaves the figure, in the scan's pixels
      s: 0.24, // how large: 0.2 to 0.27 for a whole figure
      shots: [{ q: 0, to: [0, 0] }], // `q` in ms from the hit, `to` from the middle of the card
      col: "vec3(1.2,.85,.2)",
      w: 9,
    }),
  };
}
```

A new file goes into `effects.js` twice: its import, and the line that gathers them at the end,
`Object.assign(FX3, strength(KIT), blades(KIT), …, villains(KIT))`. `kit` already has all the parts in it.

Then make it theirs. A move as it comes is a start, not a finished power: two heroes with the same beam in another color
is what nobody asked for. Add to `behind`, `front` and `marks`, a few lines of shader each (`figure` draws the
hero another way, as a ghost say), with the parts at the top of
`moves.js` and the painting tools in `effects.js` (`bolt`, `flare`, `tube` for ropes and tails, `slabs`, `mandala`,
`leaf`, `rocks`, `gouge`, `dent`, `hole`, `scorch`). When no move fits, write `card`, `mat` and `over` by hand, as
`blades.js` does for Magik. In any of them:

- `p` is the pixel, `b` the color so far, `t` the time, `P(a,b)` goes from 0 to 1 between two times (`eo` and
  `ei` ease it);
- `uQ.xy` is the pin (the hand, the gem), `G` what is hit, `uAl` how much of the hero is there (both are 0 in `marks`);
- `artB(p)` is the hero, blurred, and `art(p,NOW,1.)` not; `ov(b,color,alpha)` paints over, `b+=` lights up;
- `ns` and `fbm` are noise, `seg` and `length` distances.

Give it a turn nobody expects, one that comes from who they are. Iceman slides in on his own ice bridge, Cable rewinds and
lands it harder, Domino's shot misses and comes back off the table's edge. Hang such a figure sharp for about 150 ms where
it matters: one who is blurred from the first frame to the last is never seen.

`prints` turns the marks: with the `"figure"` when they follow its stroke, with the `"card"` when they belong to it;
leave it out for a round hole or a scorch in the middle. The whole picture is turned toward the target and up to 1.5
times as large as the card, so a mark beside the middle needs `"figure"` too, or the shot lands next to it. Keep such
marks within 70 of the middle, or they end up off the card.

Add the clip to `SPECS` and the character to `CHARACTERS` in `packages/client/src/view/power-clips.ts`, with every ally
card of theirs (a test names those left out). `node scripts/powers/render.mjs --look <name>` shows ten moments in a few
seconds: go round until it looks right there before rendering.

### What goes wrong

- **Shown twice.** The game blends each frame into the next, so anything sharp that moves far between two shows in both.
  The moves blur their figure over the time between frames; what you add must move less or be blurred as well (see
  Tigra's tail in `blades.js`). A `pace` gives more of the 54 frames to the part where things move.
- **A straight edge at the card.** What `card` draws is cut off at a card's edges, and `mat` leaves the card out. On a
  villain who fills a side of the table there is no card there, so a glow cut off shows as a box. Let it fade out inside.
- **Off the card.** What touches the card goes in `card`, and is turned with the figure by `prints`. Left in `over`, it
  hangs in the air when a beaten card lifts off, 560 ms after the hit. When something has to touch the card later, say
  until when the card stays: `holds: 960` in `SPECS`. What is in `card` fades with it in the 150 ms before, so that is 150
  ms after the last touch. Marks that the blow's own light hides until later than 400 ms need it too. `check.py` names
  who stays too long, and whose marks fade before they are seen.
- **Joined to the card.** One who holds it in several places, as Silk by her threads, is `upright` with `stands`: turned
  toward a card above them on a phone, each thread would end beside its own place.
- **Mirror writing.** The picture is mirrored when they strike to their left. Draw no words and no numbers on it, only
  signs that read the same both ways.
- **Under the number.** For about 650 ms after the hit the damage is shown on the card's top corner, on the far side from
  the hero. Keep what must be seen just then out of that corner.
- **Popping up.** The first frame is at -560: nothing may be there yet. They go as a whole, with what they hold.
- **A pale ghost.** A glow over the whole figure washes it out above the cards behind. Keep the painting's own darks, and
  light only the edge.
- **Things that are not read.** What is the size of a feather or a bird on the desktop is a smudge on a phone. Make it
  larger and give it a light rim. Look at the film at its own size, not only at the sheet.
- **A cut's edge.** `art()` only knows the inside of the cut-out's rectangle, so a shadow or a glow ends in a straight line
  there. Leave a margin round the cut.
- **A `pace` that is off.** Its parts must come to exactly 54 frames. `stands` is in the sheet's pixels (660 by 438), not
  the drawing's.
- **Black frames.** A `bolt` whose two ends are the same point turns the whole frame black.
- **Shader numbers.** Put every number through `fx()` and point through `at2()`: `t--290.` does not compile. `out` is a
  reserved word, `pow` of a negative is not a number, and a comment inside a template may have no backtick.
- **A shared part.** Changing one in `moves.js` or `effects.js` changes every power drawn with it: `render.mjs --stale` names
  those to render again.
- **Line width.** The formatter leaves comments and shaders alone: keep them within 120 columns yourself. A test fails on
  a wider one.

## 3. Render and check

```bash
node scripts/powers/render.mjs --put vision,nova   # the sheets, into the game and `incoming/` for the pull request
python scripts/powers/check.py vision,nova         # what reviews have found before, and a picture of every frame
```

Read what both say, and look at each picture in `.media/powers/check/`. "Solid pixels cut off at the top in frames 28-33" means something
runs out of the frame there: often sparks, which need less speed. Each thing it says is a place to look at, not always a mistake.

## 4. Film it in the game

```bash
pnpm dev                                                            # start it again after every --put
node scripts/powers/film.mjs vision,nova --screens desktop          # every table that plays powers
node scripts/powers/film.mjs vision,nova --screens pixel
node scripts/powers/film.mjs vision --screens all                   # the other screens, before the pull request
node scripts/powers/film.mjs vision,nova --minion --screens pixel   # a smaller target, beaten by the blow
```

A film takes about 15 seconds, three at a time. When pages crash while the table loads, add `--jobs 1`. There can only be
one dev server for a checkout: if one runs on another port, pass `--url http://localhost:<port>`, and ask whoever started
it before stopping it.

Look at every `sheet.jpg` in `.media/powers/film/`: they set out from their own card, hit the middle of the target, show
once, and the mark lies where the blow landed. Film about a dozen at a time, and not while browser tests run.

## 5. Finish

1. `node scripts/powers/render.mjs --stale`, `pnpm test:scripts`, `pnpm typecheck`, `pnpm lint`, `pnpm fmt:check`, and
   `pnpm --filter @mc/client exec vitest run src/view/power-clips.test.ts src/scenes/board/loose`.
2. The browser tests of `packages/client/e2e/table-layouts/`: `power` and `motion`, with their `.phone` versions.
3. A changelog fragment (`changie new -k Added`). Commit it with the sheets in `incoming/art/powers/` (git ignores those in
   `art/`), all of `scripts/powers/`, `rendered.json` too, and `power-clips.ts`.
4. The pull request shows it moving, on a computer and a phone:

   ```bash
   node scripts/powers/film.mjs vision,nova --layouts playmat --reel docs/pr-screenshots/energy-powers
   git add docs/pr-screenshots/energy-powers && git commit -m "Films for the pull request" && git rev-parse HEAD
   git rm -r docs/pr-screenshots/energy-powers && git commit -m "Drop the pull request's films from the branch"
   ```

   GitHub plays the `.webp` on the page, so link each to its `.mp4`, both by the commit that has them (`<sha>`):

   ```html
   <a
     href="https://github.com/quincarter/marvel-champions-digital-game/blob/<sha>/docs/pr-screenshots/energy-powers/desktop.mp4"
     ><img
       src="https://github.com/quincarter/marvel-champions-digital-game/raw/<sha>/docs/pr-screenshots/energy-powers/desktop.webp"
       width="620"
   /></a>
   ```

   Push, open the page and see that both play.

5. After it merges, the "Incoming media" workflow opens a pull request that packs the sheets. The release needs it.
