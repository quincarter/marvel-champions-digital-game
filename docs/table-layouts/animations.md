# Every animation, one by one

66 animations. You don't need to watch anything to follow them: each one has a description, a strip of still frames in order with the
time on each frame, and a table of what moves when. Times are milliseconds from the press.

**The code wins.** Where the game and these drawings differ, the game is right. Lengths were tuned in the drawings, and the
build may change them.

How to read an entry:

- **Strips** are WebP pictures in `animations/`. The frames run left to right, then down. The last frame is the table at rest.
- **Moves** is the Playmat version, or the only version. "Starts" is the delay and "Lasts" the duration. A row that says
  "(6, 44 apart)" is six cards doing the same thing, 44 ms after each other. "Set per step" means each keyframe has its own
  easing.
- **Exact keyframes** (positions, scales, offsets, easing of every step) are in `animations/data/<name>.json`, one file for each
  strip. Positions are pixels on a 1440 or 412 wide table, so read them as "how far", not as places to copy.
- **Sounds** give the moment each one should be heard. Names are from `packages/client/src/view/animation-sounds.ts`, except
  `basic-attack` and `basic-thwart`, which the board already has. Some files reach their moment a little after they start, so
  start them early by `animationSoundCueMs(name)`.
- **Play it** opens the real drawing in a browser at that moment. Add `&speed=0.25` for slow motion or `&at=700` to freeze it at
  700 ms. "Press" lists the controls to press on a page that has buttons instead.

Rules for all of them:

- A second press skips to the end. The game state never waits for an animation, and a skipped one stops its sound.
- With reduced motion on, nothing flies, shakes or rolls: at most a short fade.
- Both layouts and all sizes use the same times unless an entry says otherwise. Only the places differ.
- Aim at where a card is now, never at a fixed place: rows scroll, stacks fold, and the schemes can be on either side.
- A big hit moves in three parts: lean back, strike fast, settle slowly. Cards that land use `cubic-bezier(.2,.8,.3,1)` or close
  to it: fast at first, soft at the end.

## Contents

- **The table and its layout:** [Playmats roll out](#roll-out), [Table view: change to Playmat](#switch-to-playmat), [Table view: change to Face-off](#switch-to-face-off), [Table view: change to Classic](#switch-to-classic), [Schemes move to the other side (Playmat)](#schemes-change-side)
- **Setting the table:** [The table is set, one card at a time](#table-setup), [Mulligan](#mulligan)
- **A turn:** [A hero or ally attacks](#attack), [A hero or ally thwarts](#thwart), [An attack event flies into its target](#attack-event), [A thwart event flies into a scheme](#thwart-event)
- **The villain phase:** [The "Villain phase" banner](#phase-banner), [Threat goes onto the scheme](#threat-added), [A boost card is dealt](#boost-dealt), [A character steps up to defend](#defend), [The boost card turns over in a spotlight](#boost-flip), [The villain attacks, with an event played in reply](#villain-attack), [A minion attacks](#minion-attack), [An attack defeats an ally](#ally-defeated), [Encounter cards are dealt facedown](#encounter-dealt), [An encounter card is revealed](#encounter-reveal), [The revealed card takes effect](#encounter-effect)
- **Speech bubbles and campaigns:** [A speech bubble pops open](#speech-bubble), [Campaign: the issue's own mat rolls out](#campaign-roll-out), [Campaign: the issue is lost](#campaign-lost)
- **Changing form:** [Hero to alter-ego, and back](#form-flip), [A hero grows (Ant-Man, Wasp)](#form-grow), [Vision turns solid](#form-solid), [Spectrum changes energy form](#form-energy)
- **Heroes with extra decks:** [Elektra: a Ninja card joins the encounter deck](#ninja-card), [Doctor Strange casts an Invocation](#invocation), [Storm changes the weather](#weather), [Storm: Blizzard](#weather-blizzard), [Hercules finishes a Labor](#labor), [Daredevil's Sense card is attached](#sense)
- **Special cards:** [Deadpool: Tic-Tac-Toe opens](#tic-tac-toe), [Deadpool: Rock, Paper, Scissors](#rock-paper-scissors), [An ally is captured](#captured), [An Infinity Stone enters play](#infinity-stone), [A team-up lands](#team-up), [The Milano shoots Nebula's ship](#milano), [Another villain becomes active](#active-villain)
- **One for each campaign box:** [A new place replaces the old one](#place), [Ebony Maw's spells count down](#spell), [Odin is freed](#odin), [Venom Goblin's glider flies on](#glider), [The Bell Tower rings](#bell), [Hope uses Team Assembled](#team-assembled), [An ally goes on a mission](#mission), [A lock comes off a cell](#lock), [A cell opens](#cell-opens), [From the street to the rooftop](#rooftop), [The city turns on Kingpin](#public-support), [Mojo's wheel spins](#wheel), [Enchantress enthralls you](#charm)
- **Playing online and replays:** [The turn passes to a teammate](#turn-passes), [A question from a teammate](#request), [Chat opens](#chat-opens), [A replay goes one step](#replay-step)
- **A very full table, and small helpers:** [See every card in a group](#sheet-opens), [An upgrade is used from a stack](#upgrade-used), [A chosen card is discarded](#row-choice-discarded), [A teammate's table opens](#teammate-opens), [Sort your hand](#sort-hand), [Open the last villain phase](#last-villain-phase), [Why a card can't be played](#hand-note)

## The table and its layout

<a id="roll-out"></a>

### Playmats roll out

Both mats start as rolled tubes at opposite ends and unroll towards each other. The tube shrinks as it goes and disappears at the end. The hero mat starts 400 ms after the villain mat. Then every card drops about 46 px onto its place, one by one, in reading order.

- **Length:** Desktop 2,810 ms, Phone 2,538 ms
- **Sounds:** `mat-roll` at 150, `mat-roll` at 550, `card-dealt` at 1,600
- **Strips:** [Desktop](animations/roll-out-desktop.webp) · [Phone](animations/roll-out-phone.webp)
- **Play it:** [Desktop](prototypes/static/Main.html) · [Phone](prototypes/static/Rollout-phone.html) (press "Roll it out")
- **Video:** [playmat-roll-out-desktop](videos/playmat-roll-out-desktop.mp4) · [playmat-roll-out-phone](videos/playmat-roll-out-phone.mp4)

![Playmats roll out](animations/roll-out-desktop.webp)

| Starts       | Lasts | What                                                        | How                                 | Easing                        |
| ------------ | ----- | ----------------------------------------------------------- | ----------------------------------- | ----------------------------- |
| 150          | 1150  | mat edge                                                    | wipes open                          | `cubic-bezier(.45,.05,.35,1)` |
| 150          | 1150  | the moving card, ring or word in the strip                  | fades, moves, turns or changes size | `cubic-bezier(.45,.05,.35,1)` |
| 150          | 1150  | the pattern on the rolled tube                              | rolls                               | `cubic-bezier(.45,.05,.35,1)` |
| 550          | 1150  | mat edge                                                    | wipes open                          | `cubic-bezier(.45,.05,.35,1)` |
| 550          | 1150  | the moving card, ring or word in the strip                  | fades, moves, turns or changes size | `cubic-bezier(.45,.05,.35,1)` |
| 550          | 1150  | the pattern on the rolled tube                              | rolls                               | `cubic-bezier(.45,.05,.35,1)` |
| 1350 to 2450 | 360   | Hydra Mercenary, Sandman, Charge and 18 more (26, 44 apart) | fades, moves, turns or changes size | `cubic-bezier(.2,.9,.3,1)`    |

<a id="switch-to-playmat"></a>

### Table view: change to Playmat

The old table fades out. Both mats wipe open from opposite sides, then the cards drop in close together, and the bars and buttons fade in last.

- **Length:** Desktop 1,490 ms, Phone 1,488 ms
- **Sounds:** `layout-switch` at 0
- **Strips:** [Desktop](animations/switch-to-playmat-desktop.webp) · [Phone](animations/switch-to-playmat-phone.webp)
- **Play it:** [Desktop](prototypes/play.html?board=View-path-desktop&manual&do=panel&do=lay:B&do=lay:A) · [Phone](prototypes/play.html?board=View-path-phone&manual&do=panel&do=lay:B&do=lay:A)
- **Video:** [switch-layouts-desktop](videos/switch-layouts-desktop.mp4) · [switch-layouts-phone](videos/switch-layouts-phone.mp4)

![Table view: change to Playmat](animations/switch-to-playmat-desktop.webp)

| Starts      | Lasts | What                                                                                                     | How                                 | Easing                        |
| ----------- | ----- | -------------------------------------------------------------------------------------------------------- | ----------------------------------- | ----------------------------- |
| 0           | 260   | Hydra Mercenary                                                                                          | fades, moves, turns or changes size | ease-in                       |
| 260 to 350  | 620   | mat edge (2, 90 apart)                                                                                   | wipes open                          | `cubic-bezier(.45,.05,.35,1)` |
| 690 to 1190 | 300   | The Break-In!, Breakin' & Takin', Charge and 22 more (26, 20 apart)                                      | fades, moves, turns or changes size | `cubic-bezier(.2,.8,.3,1)`    |
| 810 to 810  | 240   | 2 Thwart2Attack3DefendFlip toPeter, End turnUndo, RD 3Your turnLog Black Cat thwarted The… (3, together) | fades                               | `cubic-bezier(.2,.8,.3,1)`    |

<a id="switch-to-face-off"></a>

### Table view: change to Face-off

The old table fades out. The hero side slides in from the left and the villain side from the right, each a little past its place and back. Then cards arrive from both sides.

- **Length:** Desktop 1,388 ms, Phone 1,386 ms
- **Sounds:** `layout-switch` at 0, `sides-slide-in` at 260
- **Strips:** [Desktop](animations/switch-to-face-off-desktop.webp) · [Phone](animations/switch-to-face-off-phone.webp)
- **Play it:** [Desktop](prototypes/play.html?board=View-path-desktop&manual&do=panel&do=lay:B) · [Phone](prototypes/play.html?board=View-path-phone&manual&do=panel&do=lay:B)
- **Video:** [switch-layouts-desktop](videos/switch-layouts-desktop.mp4) · [switch-layouts-phone](videos/switch-layouts-phone.mp4)

![Table view: change to Face-off](animations/switch-to-face-off-desktop.webp)

| Starts      | Lasts | What                                                                           | How                                 | Easing                     |
| ----------- | ----- | ------------------------------------------------------------------------------ | ----------------------------------- | -------------------------- |
| 0           | 260   | Hydra Mercenary                                                                | fades, moves, turns or changes size | ease-in                    |
| 260 to 260  | 460   | the moving card, ring or word in the strip (2, together)                       | moves, turns or changes size        | `cubic-bezier(.2,.8,.3,1)` |
| 590 to 1088 | 300   | The Break-In!4 /, encounter deck, Breakin' & Takin' and 20 more (24, 22 apart) | fades, moves, turns or changes size | `cubic-bezier(.2,.8,.3,1)` |
| 710 to 710  | 240   | Spider-Man, 7 / 10health, 2 Thwart2Attack3Defend and 7 more (10, together)     | fades                               | `cubic-bezier(.2,.8,.3,1)` |

<a id="switch-to-classic"></a>

### Table view: change to Classic

The old table fades out and the Classic table rises 18 px into place as one piece.

- **Length:** 620 ms
- **Sounds:** `layout-switch` at 0
- **Strips:** [Desktop](animations/switch-to-classic-desktop.webp)
- **Play it:** [Desktop](prototypes/play.html?board=View-path-desktop&manual&do=panel&do=lay:B&do=lay:C)
- **Video:** [switch-layouts-desktop](videos/switch-layouts-desktop.mp4) · [switch-layouts-phone](videos/switch-layouts-phone.mp4)

![Table view: change to Classic](animations/switch-to-classic-desktop.webp)

| Starts     | Lasts | What                              | How                                 | Easing                     |
| ---------- | ----- | --------------------------------- | ----------------------------------- | -------------------------- |
| 0          | 260   | Hydra Mercenary                   | fades, moves, turns or changes size | ease-in                    |
| 260 to 260 | 360   | Today's table, Menu (2, together) | fades, moves, turns or changes size | `cubic-bezier(.2,.8,.3,1)` |

<a id="schemes-change-side"></a>

### Schemes move to the other side (Playmat)

Every card on the villain mat slides straight to its mirrored place, all at the same time. The hero mat stays still.

- **Length:** 460 ms
- **Sounds:** `layout-switch` at 0
- **Strips:** [Desktop](animations/schemes-change-side-desktop.webp) · [Phone](animations/schemes-change-side-phone.webp)
- **Play it:** [Desktop](prototypes/play.html?board=Playmat-side-desktop&manual&do=way:turn&do=side:0) · [Phone](prototypes/play.html?board=Playmat-side-phone&manual&do=way:turn&do=side:0)

![Schemes move to the other side (Playmat)](animations/schemes-change-side-desktop.webp)

| Starts | Lasts | What                                                                             | How    | Easing                      |
| ------ | ----- | -------------------------------------------------------------------------------- | ------ | --------------------------- |
| 0 to 0 | 460   | encounter deck, encounter discard pile, Hydra Mercenary and 6 more (9, together) | slides | `cubic-bezier(.3,.75,.2,1)` |

## Setting the table

<a id="table-setup"></a>

### The table is set, one card at a time

Both mats roll out. Then each card is held up large in the middle and slams into its place: first the villain, then the main scheme. The hero and the decks drop in, the hero's obligation is shown and goes into the encounter deck, and the deck shakes as it shuffles. Last, the opening hand is dealt face up onto the empty half of the table, big enough to read. A line at the bottom says what is happening.

- **Length:** Playmat, desktop 8,300 ms, Face-off, desktop 6,900 ms, Phone 8,300 ms
- **Sounds:** `mat-roll` at 250, `mat-roll` at 570, `card-held-up` at 1,500, `card-slams` at 2,710, `card-held-up` at 2,900, `card-slams` at 4,110, `card-dealt` at 6,950
- **Strips:** [Playmat, desktop](animations/table-setup-playmat.webp) · [Face-off, desktop](animations/table-setup-face-off.webp) · [Phone](animations/table-setup-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-setup-desktop&manual&do=again) · [Face-off, desktop](prototypes/play.html?board=Faceoff-setup-desktop&manual&do=again) · [Phone](prototypes/play.html?board=Playmat-setup-phone&manual&do=again)
- **Video:** [setting-the-table-playmat-desktop](videos/setting-the-table-playmat-desktop.mp4) · [setting-the-table-playmat-phone](videos/setting-the-table-playmat-phone.mp4)

![The table is set, one card at a time](animations/table-setup-playmat.webp)

| Starts       | Lasts | What                                                                           | How                                 | Easing                        |
| ------------ | ----- | ------------------------------------------------------------------------------ | ----------------------------------- | ----------------------------- |
| 250          | 950   | mat edge                                                                       | wipes open                          | `cubic-bezier(.45,.05,.35,1)` |
| 250          | 950   | the moving card, ring or word in the strip                                     | fades, moves, turns or changes size | `cubic-bezier(.45,.05,.35,1)` |
| 250          | 950   | the pattern on the rolled tube                                                 | rolls                               | `cubic-bezier(.45,.05,.35,1)` |
| 570          | 950   | mat edge                                                                       | wipes open                          | `cubic-bezier(.45,.05,.35,1)` |
| 570          | 950   | the moving card, ring or word in the strip                                     | fades, moves, turns or changes size | `cubic-bezier(.45,.05,.35,1)` |
| 570          | 950   | the pattern on the rolled tube                                                 | rolls                               | `cubic-bezier(.45,.05,.35,1)` |
| 100          | 1400  | Setting the tableYour playmat and Rhino's                                      | fades                               | linear                        |
| 150          | 300   | RD 1SetupLog Setting the table                                                 | fades                               | `cubic-bezier(.2,.8,.3,1)`    |
| 1500         | 3050  | Rhino, stage I14 health. Main scheme: The…                                     | fades                               | linear                        |
| 1500 to 2900 | 1340  | Rhino, The Break-In! (2, 1400 apart)                                           | fades, moves, turns or changes size | set per step                  |
| 4200         | 340   | +1 threat each round                                                           | fades, moves, turns or changes size | `cubic-bezier(.2,.8,.3,1)`    |
| 4550         | 2250  | Shuffling the decksEviction Notice goes…                                       | fades                               | linear                        |
| 4550 to 4840 | 340   | Peter Parker, encounter deck, encounter discard pile and 2 more (5, staggered) | fades, moves, turns or changes size | `cubic-bezier(.2,.8,.3,1)`    |
| 4900         | 1450  | Eviction Notice                                                                | fades, moves, turns or changes size | set per step                  |
| 6340         | 420   | encounter deck                                                                 | moves, turns or changes size        | linear                        |
| 6800         | 1500  | Your opening handSix cards for Peter Parker                                    | fades                               | linear                        |
| 6950         | 520   | Backflip                                                                       | fades, moves, turns or changes size | linear                        |
| 6950         | 520   | flash or dimming                                                               | fades                               | linear                        |
| 7080         | 520   | Swinging Web Kick                                                              | fades, moves, turns or changes size | linear                        |
| 7080         | 520   | flash or dimming                                                               | fades                               | linear                        |
| 7210         | 520   | Avengers Mansion                                                               | fades, moves, turns or changes size | linear                        |
| 7210         | 520   | flash or dimming                                                               | fades                               | linear                        |
| 7340         | 520   | Energy                                                                         | fades, moves, turns or changes size | linear                        |
| 7340         | 520   | flash or dimming                                                               | fades                               | linear                        |
| 7470         | 520   | Enhanced Spider-Sense                                                          | fades, moves, turns or changes size | linear                        |
| 7470         | 520   | flash or dimming                                                               | fades                               | linear                        |
| 7600         | 520   | Surveillance Team                                                              | fades, moves, turns or changes size | linear                        |
| 7600         | 520   | flash or dimming                                                               | fades                               | linear                        |

<a id="mulligan"></a>

### Mulligan

The chosen cards fly to the discard pile, 110 ms apart. The new ones come off the deck into the gaps, 140 ms apart. The whole hand then shrinks into its place at the bottom, the first player token (the game's own three exclamation points token) drops onto the hero, and "Round 1, your turn" is stamped across the table. The action buttons come in as it leaves.

- **Length:** Playmat, desktop 4,660 ms, Face-off, desktop 4,660 ms, Phone 5,710 ms
- **Sounds:** `card-discarded` at 120, `card-dealt` at 640, `token-lands` at 3,110
- **Strips:** [Playmat, desktop](animations/mulligan-playmat.webp) · [Face-off, desktop](animations/mulligan-face-off.webp) · [Phone](animations/mulligan-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-setup-desktop&manual&do=skip&do=c2&do=c5&do=swap) · [Face-off, desktop](prototypes/play.html?board=Faceoff-setup-desktop&manual&do=skip&do=c2&do=c5&do=swap) · [Phone](prototypes/play.html?board=Playmat-setup-phone&manual&do=skip&do=c2&do=c5&do=swap)
- **Video:** [setting-the-table-playmat-desktop](videos/setting-the-table-playmat-desktop.mp4) · [setting-the-table-playmat-phone](videos/setting-the-table-playmat-phone.mp4)

![Mulligan](animations/mulligan-playmat.webp)

| Starts       | Lasts | What                                                   | How                                 | Easing                     |
| ------------ | ----- | ------------------------------------------------------ | ----------------------------------- | -------------------------- |
| 120 to 230   | 430   | Avengers Mansion, Surveillance Team (2, 110 apart)     | fades, moves, turns or changes size | `cubic-bezier(.5,0,.8,.6)` |
| 540          | 1410  | Drew 2 new cardsThe cards you swapped are…             | fades                               | linear                     |
| 0            | 2390  | Backflip                                               | moves, turns or changes size        | set per step               |
| 0            | 2435  | Swinging Web Kick                                      | moves, turns or changes size        | set per step               |
| 640          | 1840  | For Justice!                                           | fades, moves, turns or changes size | set per step               |
| 0            | 2525  | Energy                                                 | moves, turns or changes size        | set per step               |
| 0            | 2570  | Enhanced Spider-Sense                                  | moves, turns or changes size        | set per step               |
| 780          | 1835  | Web-Shooter                                            | fades, moves, turns or changes size | set per step               |
| 2490         | 620   | First player token                                     | fades, moves, turns or changes size | `cubic-bezier(.3,.6,.4,1)` |
| 3190         | 1350  | Round 1Your turn                                       | fades, moves, turns or changes size | linear                     |
| 4340 to 4340 | 320   | 3 RecoverFlip toSpider-Man, End turnUndo (2, together) | fades, moves, turns or changes size | `cubic-bezier(.2,.8,.3,1)` |

## A turn

<a id="attack"></a>

### A hero or ally attacks

An aim line is drawn from the attacker to the target. The attacker leans back, lunges into the target, and a damage burst with the number pops there while the target shakes. The attacker goes home and exhausts.

- **Length:** 2,369 ms
- **Sounds:** `lunge` at 1,319, `basic-attack` at 1,319
- **Strips:** [Playmat, desktop](animations/attack-playmat.webp) · [Face-off, desktop](animations/attack-face-off.webp) · [Phone](animations/attack-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/static/Playmat-act-desktop.html) · [Face-off, desktop](prototypes/static/Faceoff-act-desktop.html) · [Phone](prototypes/static/Playmat-act-phone.html) (press "Hero attacks")
- **Video:** [playmat-actions-desktop](videos/playmat-actions-desktop.mp4) · [playmat-actions-phone](videos/playmat-actions-phone.mp4)

![A hero or ally attacks](animations/attack-playmat.webp)

| Starts | Lasts | What             | How                                 | Easing   |
| ------ | ----- | ---------------- | ----------------------------------- | -------- |
| 500    | 620   | aim line         | wipes open, fades                   | ease-out |
| 920    | 1050  | Spider-Man       | moves, turns or changes size        | ease-out |
| 1319   | 1050  | -2               | fades, moves, turns or changes size | ease-out |
| 1319   | 220   | flash or dimming | fades                               | linear   |
| 1319   | 300   | Hydra Mercenary  | moves, turns or changes size        | linear   |

<a id="thwart"></a>

### A hero or ally thwarts

The same shape as an attack, but softer: a blue line, a gentler push and a blue number on the scheme. An ally's own damage follows on the ally.

- **Length:** 3,355 ms
- **Sounds:** `basic-thwart` at 1,545
- **Strips:** [Playmat, desktop](animations/thwart-playmat.webp) · [Face-off, desktop](animations/thwart-face-off.webp) · [Phone](animations/thwart-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/static/Playmat-act-desktop.html) · [Face-off, desktop](prototypes/static/Faceoff-act-desktop.html) · [Phone](prototypes/static/Playmat-act-phone.html) (press "Ally thwarts")
- **Video:** [playmat-actions-desktop](videos/playmat-actions-desktop.mp4) · [playmat-actions-phone](videos/playmat-actions-phone.mp4)

![A hero or ally thwarts](animations/thwart-playmat.webp)

| Starts       | Lasts | What                  | How                                 | Easing   |
| ------------ | ----- | --------------------- | ----------------------------------- | -------- |
| 500          | 620   | aim line              | wipes open, fades                   | ease-out |
| 920          | 1250  | Jessica Jones         | moves, turns or changes size        | ease-out |
| 1545 to 2305 | 1050  | -2, -1 (2, 760 apart) | fades, moves, turns or changes size | ease-out |
| 2305         | 220   | flash or dimming      | fades                               | linear   |
| 2305         | 300   | Jessica Jones         | moves, turns or changes size        | linear   |

<a id="attack-event"></a>

### An attack event flies into its target

The cards that pay leave the hand for the discard pile. The event rises to the middle and is held up large, tilts back, then flies into its target and shrinks into it. The burst lands, the event drops into the discard pile, and the hand closes its gaps. If the target is defeated, it lifts, then drops into its own discard pile.

- **Length:** 3,731 ms
- **Sounds:** `card-spent` at 500, `card-spent` at 610, `event-rise` at 1,080, `event-strike` at 2,460, `card-discarded` at 3,080
- **Strips:** [Playmat, desktop](animations/attack-event-playmat.webp) · [Face-off, desktop](animations/attack-event-face-off.webp) · [Phone](animations/attack-event-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/static/Playmat-act-desktop.html) · [Face-off, desktop](prototypes/static/Faceoff-act-desktop.html) · [Phone](prototypes/static/Playmat-act-phone.html) (press "Swinging Web Kick")
- **Video:** [playmat-actions-desktop](videos/playmat-actions-desktop.mp4) · [playmat-actions-phone](videos/playmat-actions-phone.mp4)

![An attack event flies into its target](animations/attack-event-playmat.webp)

| Starts       | Lasts | What                                                      | How                                 | Easing                     |
| ------------ | ----- | --------------------------------------------------------- | ----------------------------------- | -------------------------- |
| 500 to 610   | 640   | the moving card, ring or word in the strip (2, 110 apart) | fades, moves, turns or changes size | set per step               |
| 1600         | 680   | aim line                                                  | wipes open, fades                   | ease-out                   |
| 1080         | 2010  | the moving card, ring or word in the strip                | fades, moves, turns or changes size | set per step               |
| 2460         | 1050  | -8                                                        | fades, moves, turns or changes size | ease-out                   |
| 2460         | 220   | flash or dimming                                          | fades                               | linear                     |
| 2460         | 300   | Hydra Mercenary                                           | moves, turns or changes size        | linear                     |
| 3080         | 650   | the moving card, ring or word in the strip                | fades, moves, turns or changes size | set per step               |
| 3100 to 3100 | 320   | Backflip, For Justice! (2, together)                      | moves, turns or changes size        | `cubic-bezier(.3,.8,.3,1)` |

<a id="thwart-event"></a>

### A thwart event flies into a scheme

The same as an attack event, with the softer blue landing on the scheme.

- **Length:** 3,621 ms
- **Sounds:** `card-spent` at 500, `event-rise` at 970, `basic-thwart` at 2,350, `card-discarded` at 2,970
- **Strips:** [Playmat, desktop](animations/thwart-event-playmat.webp) · [Face-off, desktop](animations/thwart-event-face-off.webp) · [Phone](animations/thwart-event-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/static/Playmat-act-desktop.html) · [Face-off, desktop](prototypes/static/Faceoff-act-desktop.html) · [Phone](prototypes/static/Playmat-act-phone.html) (press "For Justice!")
- **Video:** [playmat-actions-desktop](videos/playmat-actions-desktop.mp4) · [playmat-actions-phone](videos/playmat-actions-phone.mp4)

![A thwart event flies into a scheme](animations/thwart-event-playmat.webp)

| Starts       | Lasts | What                                                             | How                                 | Easing                     |
| ------------ | ----- | ---------------------------------------------------------------- | ----------------------------------- | -------------------------- |
| 500          | 640   | the moving card, ring or word in the strip                       | fades, moves, turns or changes size | set per step               |
| 1490         | 680   | aim line                                                         | wipes open, fades                   | ease-out                   |
| 970          | 2010  | the moving card, ring or word in the strip                       | fades, moves, turns or changes size | set per step               |
| 2350         | 1050  | -3                                                               | fades, moves, turns or changes size | ease-out                   |
| 2970         | 650   | the moving card, ring or word in the strip                       | fades, moves, turns or changes size | set per step               |
| 2990 to 2990 | 320   | Backflip, Swinging Web Kick, Enhanced Spider-Sense (3, together) | moves, turns or changes size        | `cubic-bezier(.3,.8,.3,1)` |

## The villain phase

<a id="phase-banner"></a>

### The "Villain phase" banner

The villain panel slides in from the right and the table narrows beside it. At the same time a slanted red banner sweeps in, holds in the middle so it can be read, and leaves on the other side. Phones have no side panel: only the banner plays, and the dock is already at the bottom.

- **Length:** 1,310 ms
- **Sounds:** `villain-panel` at 460, `phase-banner` at 240
- **Strips:** [Playmat, desktop](animations/phase-banner-playmat.webp) · [Face-off, desktop](animations/phase-banner-face-off.webp) · [Phone](animations/phase-banner-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-vp-desktop&manual&do=o0&do=o0) · [Face-off, desktop](prototypes/play.html?board=Faceoff-vp-desktop&manual&do=o0&do=o0) · [Phone](prototypes/play.html?board=Playmat-vp-phone&manual&do=o0)
- **Video:** [playmat-villain-phase-desktop](videos/playmat-villain-phase-desktop.mp4) · [playmat-villain-phase-phone](videos/playmat-villain-phase-phone.mp4)

![The "Villain phase" banner](animations/phase-banner-playmat.webp)

| Starts | Lasts | What          | How                                 | Easing                     |
| ------ | ----- | ------------- | ----------------------------------- | -------------------------- |
| 60     | 1250  | Villain phase | fades, moves, turns or changes size | `cubic-bezier(.3,.7,.4,1)` |

<a id="threat-added"></a>

### Threat goes onto the scheme

The number bursts on the main scheme, and its counter and bar move to the new total.

- **Length:** 1,110 ms
- **Sounds:** `threat-added` at 60
- **Strips:** [Playmat, desktop](animations/threat-added-playmat.webp) · [Face-off, desktop](animations/threat-added-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-vp-desktop&manual&do=o0&do=o0&do=o0) · [Face-off, desktop](prototypes/play.html?board=Faceoff-vp-desktop&manual&do=o0&do=o0&do=o0)
- **Video:** [playmat-villain-phase-desktop](videos/playmat-villain-phase-desktop.mp4) · [playmat-villain-phase-phone](videos/playmat-villain-phase-phone.mp4)

![Threat goes onto the scheme](animations/threat-added-playmat.webp)

| Starts | Lasts | What | How                                 | Easing   |
| ------ | ----- | ---- | ----------------------------------- | -------- |
| 60     | 1050  | +1   | fades, moves, turns or changes size | ease-out |

<a id="boost-dealt"></a>

### A boost card is dealt

Spider-Sense draws the hero a card first: it leaves the deck, turns over on the way and joins the hand, which makes room. Then the facedown boost card flies from the encounter deck to the villain panel.

- **Length:** 1,661 ms
- **Sounds:** `card-dealt` at 60, `encounter-dealt` at 1,060
- **Strips:** [Playmat, desktop](animations/boost-dealt-playmat.webp) · [Face-off, desktop](animations/boost-dealt-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0) · [Face-off, desktop](prototypes/play.html?board=Faceoff-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0)
- **Video:** [playmat-villain-phase-desktop](videos/playmat-villain-phase-desktop.mp4) · [playmat-villain-phase-phone](videos/playmat-villain-phase-phone.mp4)

![A boost card is dealt](animations/boost-dealt-playmat.webp)

| Starts   | Lasts | What                                                               | How                                 | Easing                     |
| -------- | ----- | ------------------------------------------------------------------ | ----------------------------------- | -------------------------- |
| 60 to 60 | 320   | Backflip, Swinging Web Kick, For Justice! and 2 more (5, together) | moves, turns or changes size        | `cubic-bezier(.3,.8,.3,1)` |
| 60       | 670   | the moving card, ring or word in the strip                         | fades, moves, turns or changes size | set per step               |
| 140      | 150   | the moving card, ring or word in the strip                         | moves, turns or changes size        | ease-in                    |
| 290      | 190   | the moving card, ring or word in the strip                         | moves, turns or changes size        | ease-out                   |
| 1060     | 600   | the moving card, ring or word in the strip                         | fades, moves, turns or changes size | set per step               |

<a id="defend"></a>

### A character steps up to defend

"Defends!" is stamped on the hero, who exhausts. The red aim line is drawn from the villain to the hero.

- **Length:** 1,160 ms
- **Sounds:** `word-stamp` at 60
- **Strips:** [Playmat, desktop](animations/defend-playmat.webp) · [Face-off, desktop](animations/defend-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0) · [Face-off, desktop](prototypes/play.html?board=Faceoff-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0)
- **Video:** [playmat-villain-phase-desktop](videos/playmat-villain-phase-desktop.mp4) · [playmat-villain-phase-phone](videos/playmat-villain-phase-phone.mp4)

![A character steps up to defend](animations/defend-playmat.webp)

| Starts | Lasts | What     | How                                 | Easing   |
| ------ | ----- | -------- | ----------------------------------- | -------- |
| 60     | 1000  | Defends  | fades, moves, turns or changes size | ease-out |
| 360    | 800   | aim line | wipes open, fades                   | ease-out |

<a id="boost-flip"></a>

### The boost card turns over in a spotlight

The table dims. The boost card comes to the middle facedown, turns over, and is held up large with a line that says what its icons do. The "+2" pops on the card, then flies to the villain while the card goes to the discard pile.

- **Length:** 3,690 ms
- **Sounds:** `card-flipped` at 830, `boost-bonus` at 1,110, `card-discarded` at 3,130
- **Strips:** [Playmat, desktop](animations/boost-flip-playmat.webp) · [Face-off, desktop](animations/boost-flip-face-off.webp) · [Phone](animations/boost-flip-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0) · [Face-off, desktop](prototypes/play.html?board=Faceoff-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0) · [Phone](prototypes/play.html?board=Playmat-vp-phone&manual&do=o0&do=o0&do=o0&do=o0&do=o0)
- **Video:** [playmat-villain-phase-desktop](videos/playmat-villain-phase-desktop.mp4) · [playmat-villain-phase-phone](videos/playmat-villain-phase-phone.mp4)

![The boost card turns over in a spotlight](animations/boost-flip-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing       |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 60     | 3550  | flash or dimming                           | fades                               | linear       |
| 480    | 2500  | Rhino's boost card                         | fades, moves, turns or changes size | ease-out     |
| 60     | 3230  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 680    | 150   | the moving card, ring or word in the strip | moves, turns or changes size        | ease-in      |
| 830    | 190   | the moving card, ring or word in the strip | moves, turns or changes size        | ease-out     |
| 1110   | 1870  | Each boost icon adds 1 to this attack      | fades, moves, turns or changes size | ease-out     |
| 1110   | 2020  | +2                                         | fades, moves, turns or changes size | ease-out     |
| 3130   | 560   | the moving card, ring or word in the strip | fades, moves, turns or changes size | ease-out     |

<a id="villain-attack"></a>

### The villain attacks, with an event played in reply

The player answers with an event: Backflip rises from the hand, is held over the table and goes to the discard pile, and the hand closes its gap. The aim line is drawn, the villain leans back and lunges into the hero, and "Dodged!" is stamped where the damage number would be. The villain goes home, and the attachment that was used up drops into its discard pile.

- **Length:** Playmat, desktop 3,480 ms, Face-off, desktop 3,480 ms, Phone 3,340 ms
- **Sounds:** `event-rise` at 60, `villain-strike` at 1,929, `card-discarded` at 2,829
- **Strips:** [Playmat, desktop](animations/villain-attack-playmat.webp) · [Face-off, desktop](animations/villain-attack-face-off.webp) · [Phone](animations/villain-attack-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0) · [Face-off, desktop](prototypes/play.html?board=Faceoff-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0) · [Phone](prototypes/play.html?board=Playmat-vp-phone&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0)
- **Video:** [playmat-villain-phase-desktop](videos/playmat-villain-phase-desktop.mp4) · [playmat-villain-phase-phone](videos/playmat-villain-phase-phone.mp4)

![The villain attacks, with an event played in reply](animations/villain-attack-playmat.webp)

| Starts       | Lasts | What                                                             | How                                 | Easing                     |
| ------------ | ----- | ---------------------------------------------------------------- | ----------------------------------- | -------------------------- |
| 60           | 1770  | the moving card, ring or word in the strip                       | fades, moves, turns or changes size | set per step               |
| 1060 to 1060 | 320   | Swinging Web Kick, For Justice!, Energy and 2 more (5, together) | moves, turns or changes size        | `cubic-bezier(.3,.8,.3,1)` |
| 1110         | 620   | aim line                                                         | wipes open, fades                   | ease-out                   |
| 1530         | 1050  | Rhino                                                            | moves, turns or changes size        | ease-out                   |
| 1929         | 1050  | Dodged                                                           | fades, moves, turns or changes size | ease-out                   |
| 2829         | 650   | the moving card, ring or word in the strip                       | fades, moves, turns or changes size | set per step               |

<a id="minion-attack"></a>

### A minion attacks

The same lunge as the villain, from the minion's place and smaller.

- **Length:** 1,929 ms
- **Sounds:** `lunge` at 879, `villain-strike` at 879
- **Strips:** [Playmat, desktop](animations/minion-attack-playmat.webp) · [Face-off, desktop](animations/minion-attack-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0) · [Face-off, desktop](prototypes/play.html?board=Faceoff-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0)
- **Video:** [playmat-villain-phase-desktop](videos/playmat-villain-phase-desktop.mp4) · [playmat-villain-phase-phone](videos/playmat-villain-phase-phone.mp4)

![A minion attacks](animations/minion-attack-playmat.webp)

| Starts | Lasts | What             | How                                 | Easing   |
| ------ | ----- | ---------------- | ----------------------------------- | -------- |
| 60     | 620   | aim line         | wipes open, fades                   | ease-out |
| 480    | 1050  | Hydra Mercenary  | moves, turns or changes size        | ease-out |
| 879    | 1050  | -1               | fades, moves, turns or changes size | ease-out |
| 879    | 220   | flash or dimming | fades                               | linear   |
| 879    | 300   | Black Cat        | moves, turns or changes size        | linear   |

<a id="ally-defeated"></a>

### An attack defeats an ally

After the hit the ally lifts, tilts and drops into the discard pile.

- **Length:** 2,290 ms
- **Sounds:** `lunge` at 879, `villain-strike` at 879, `card-discarded` at 1,639
- **Strips:** [Playmat, desktop](animations/ally-defeated-playmat.webp) · [Face-off, desktop](animations/ally-defeated-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0) · [Face-off, desktop](prototypes/play.html?board=Faceoff-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0)
- **Video:** [playmat-villain-phase-desktop](videos/playmat-villain-phase-desktop.mp4) · [playmat-villain-phase-phone](videos/playmat-villain-phase-phone.mp4)

![An attack defeats an ally](animations/ally-defeated-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing       |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 60     | 620   | aim line                                   | wipes open, fades                   | ease-out     |
| 480    | 1050  | Sandman                                    | moves, turns or changes size        | ease-out     |
| 879    | 1050  | -2                                         | fades, moves, turns or changes size | ease-out     |
| 879    | 220   | flash or dimming                           | fades                               | linear       |
| 879    | 300   | Jessica Jones                              | moves, turns or changes size        | linear       |
| 1639   | 650   | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |

<a id="encounter-dealt"></a>

### Encounter cards are dealt facedown

One card at a time leaves the encounter deck and lands facedown in the villain panel, 300 ms apart. Then the table dims and the first card comes forward, waiting to be turned over.

- **Length:** 1,871 ms
- **Sounds:** `encounter-dealt` at 60, `encounter-dealt` at 360
- **Strips:** [Playmat, desktop](animations/encounter-dealt-playmat.webp) · [Face-off, desktop](animations/encounter-dealt-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0) · [Face-off, desktop](prototypes/play.html?board=Faceoff-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0)
- **Video:** [playmat-villain-phase-desktop](videos/playmat-villain-phase-desktop.mp4) · [playmat-villain-phase-phone](videos/playmat-villain-phase-phone.mp4)

![Encounter cards are dealt facedown](animations/encounter-dealt-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing       |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 60     | 1380  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 360    | 1080  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 1310   | 560   | flash or dimming                           | fades                               | linear       |
| 1610   | 260   | Encounter card 1 of 2                      | fades, moves, turns or changes size | ease-out     |
| 1310   | 560   | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |

<a id="encounter-reveal"></a>

### An encounter card is revealed

The table dims, the card comes forward, turns over in the spotlight and is held up large until the player goes on.

- **Length:** 960 ms
- **Sounds:** `encounter-reveal` at 180
- **Strips:** [Playmat, desktop](animations/encounter-reveal-playmat.webp) · [Face-off, desktop](animations/encounter-reveal-face-off.webp) · [Phone](animations/encounter-reveal-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0) · [Face-off, desktop](prototypes/play.html?board=Faceoff-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0) · [Phone](prototypes/play.html?board=Playmat-vp-phone&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0)
- **Video:** [playmat-villain-phase-desktop](videos/playmat-villain-phase-desktop.mp4) · [playmat-villain-phase-phone](videos/playmat-villain-phase-phone.mp4)

![An encounter card is revealed](animations/encounter-reveal-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing       |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 60     | 900   | Encounter card 1 of 2                      | fades, moves, turns or changes size | ease-out     |
| 60     | 890   | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 180    | 150   | the moving card, ring or word in the strip | moves, turns or changes size        | ease-in      |
| 330    | 190   | the moving card, ring or word in the strip | moves, turns or changes size        | ease-out     |
| 480    | 480   | Rhino is about to heal                     | fades, moves, turns or changes size | ease-out     |

<a id="encounter-effect"></a>

### The revealed card takes effect

The effect bursts on its target (here the villain heals 4). The card flies from the panel to the encounter discard pile. Then the table dims and the next card comes forward.

- **Length:** 2,181 ms
- **Sounds:** `card-discarded` at 1,060
- **Strips:** [Playmat, desktop](animations/encounter-effect-playmat.webp) · [Face-off, desktop](animations/encounter-effect-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o1) · [Face-off, desktop](prototypes/play.html?board=Faceoff-vp-desktop&manual&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o0&do=o1)
- **Video:** [playmat-villain-phase-desktop](videos/playmat-villain-phase-desktop.mp4) · [playmat-villain-phase-phone](videos/playmat-villain-phase-phone.mp4)

![The revealed card takes effect](animations/encounter-effect-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing       |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 60     | 1050  | +4                                         | fades, moves, turns or changes size | ease-out     |
| 1060   | 480   | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 1620   | 560   | flash or dimming                           | fades                               | linear       |
| 1920   | 260   | Encounter card 2 of 2                      | fades, moves, turns or changes size | ease-out     |
| 1620   | 560   | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |

## Speech bubbles and campaigns

<a id="speech-bubble"></a>

### A speech bubble pops open

The round portrait bounces up to 118% and settles. The bubble opens from the speaker's side the same way, then the rule note under it fades in.

- **Length:** 550 ms
- **Sounds:** `bubble-pop` at 0
- **Strips:** [Playmat, desktop](animations/speech-bubble-playmat.webp) · [Face-off, desktop](animations/speech-bubble-face-off.webp) · [Phone](animations/speech-bubble-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-talk-desktop&manual&do=next&do=settle) · [Face-off, desktop](prototypes/play.html?board=Faceoff-talk-desktop&manual&do=next&do=settle) · [Phone](prototypes/play.html?board=Playmat-talk-phone&manual&do=next&do=settle)
- **Video:** [playmat-banter-campaign-phone](videos/playmat-banter-campaign-phone.mp4) · [playmat-banter-desktop](videos/playmat-banter-desktop.mp4)

![A speech bubble pops open](animations/speech-bubble-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing   |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | -------- |
| 0      | 320   | the moving card, ring or word in the strip | moves, turns or changes size        | ease-out |
| 130    | 420   | Close this line                            | fades, moves, turns or changes size | ease-out |

<a id="campaign-roll-out"></a>

### Campaign: the issue's own mat rolls out

The issue's own mat, with the Sentinel on it, rolls out to meet the hero's mat: the same as at the start of a game, but slower (1,500 ms a mat). Then the cards drop in one by one, 55 ms apart.

- **Length:** Playmat, desktop 3,865 ms, Face-off, desktop 3,455 ms
- **Sounds:** `mat-roll` at 150, `mat-roll` at 550, `card-dealt` at 1,900
- **Strips:** [Playmat, desktop](animations/campaign-roll-out-playmat.webp) · [Face-off, desktop](animations/campaign-roll-out-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-campaign-desktop&manual&do=go2) · [Face-off, desktop](prototypes/play.html?board=Faceoff-campaign-desktop&manual&do=go2)
- **Video:** [playmat-campaign-desktop](videos/playmat-campaign-desktop.mp4)

![Campaign: the issue's own mat rolls out](animations/campaign-roll-out-playmat.webp)

| Starts       | Lasts | What                                                                                | How                                 | Easing                        |
| ------------ | ----- | ----------------------------------------------------------------------------------- | ----------------------------------- | ----------------------------- |
| 150 to 550   | 1500  | mat edge (2, 400 apart)                                                             | wipes open                          | `cubic-bezier(.45,.05,.35,1)` |
| 150          | 1500  | the moving card, ring or word in the strip                                          | fades, moves, turns or changes size | `cubic-bezier(.45,.05,.35,1)` |
| 150          | 1500  | the pattern on the rolled tube                                                      | rolls                               | `cubic-bezier(.45,.05,.35,1)` |
| 550          | 1500  | the moving card, ring or word in the strip                                          | fades, moves, turns or changes size | `cubic-bezier(.45,.05,.35,1)` |
| 550          | 1500  | the pattern on the rolled tube                                                      | rolls                               | `cubic-bezier(.45,.05,.35,1)` |
| 1900 to 3110 | 380   | encounter deck, encounter discard pile, Sentinel Mark II and 19 more (23, 55 apart) | fades, moves, turns or changes size | `cubic-bezier(.2,.9,.3,1)`    |

<a id="campaign-lost"></a>

### Campaign: the issue is lost

The table turns black and white and goes dark. A hole with torn paper edges opens from the middle in three jerks, and the villain looks through it. The villain's speech bubble pops, then the choices rise in.

- **Length:** 1,550 ms
- **Sounds:** `bubble-pop` at 1,050
- **Strips:** [Playmat, desktop](animations/campaign-lost-playmat.webp) · [Face-off, desktop](animations/campaign-lost-face-off.webp) · [Phone](animations/campaign-lost-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-campaign-desktop&manual&do=lose) · [Face-off, desktop](prototypes/play.html?board=Faceoff-campaign-desktop&manual&do=lose) · [Phone](prototypes/play.html?board=Playmat-campaign-phone&manual&do=lose)

![Campaign: the issue is lost](animations/campaign-lost-playmat.webp)

| Starts     | Lasts | What                                       | How                                      | Easing   |
| ---------- | ----- | ------------------------------------------ | ---------------------------------------- | -------- |
| 0          | 420   | Sentinel Mark II                           | changes color                            | linear   |
| 380 to 380 | 760   | aim line (2, together)                     | wipes open, moves, turns or changes size | ease-out |
| 1050       | 420   | SentinelSentinels learn from every fight.… | fades, moves, turns or changes size      | ease-out |
| 1250       | 300   | Rewind issue #2Everything from issue #1…   | fades, moves, turns or changes size      | ease-out |

## Changing form

<a id="form-flip"></a>

### Hero to alter-ego, and back

The hero's card turns over on its middle line and the other side's name is stamped beside it. On Face-off the whole hero side swings out to the left and the new one swings in. The changed numbers jump.

- **Length:** Playmat, desktop 1,410 ms, Face-off, desktop 1,590 ms, Phone 1,410 ms
- **Sounds:** `form-change` at 0
- **Strips:** [Playmat, desktop](animations/form-flip-playmat.webp) · [Face-off, desktop](animations/form-flip-face-off.webp) · [Phone](animations/form-flip-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-form-desktop&manual&do=way:ant&do=form&do=to:ae) · [Face-off, desktop](prototypes/play.html?board=Faceoff-form-desktop&manual&do=way:ant&do=form&do=to:ae) · [Phone](prototypes/play.html?board=Playmat-form-phone&manual&do=way:ant&do=form&do=to:ae)
- **Video:** [changing-form-playmat-desktop](videos/changing-form-playmat-desktop.mp4) · [changing-form-playmat-phone](videos/changing-form-playmat-phone.mp4)

![Hero to alter-ego, and back](animations/form-flip-playmat.webp)

| Starts     | Lasts | What                                 | How                                 | Easing                     |
| ---------- | ----- | ------------------------------------ | ----------------------------------- | -------------------------- |
| 0          | 230   | Ant-Man                              | moves, turns or changes size        | `cubic-bezier(.6,0,1,.6)`  |
| 230        | 420   | Scott Lang                           | moves, turns or changes size        | `cubic-bezier(.2,.8,.3,1)` |
| 360        | 1050  | Scott Lang                           | fades, moves, turns or changes size | linear                     |
| 440 to 510 | 340   | 3 Recover, Change form (2, 70 apart) | moves, turns or changes size        | `cubic-bezier(.2,.8,.3,1)` |

<a id="form-grow"></a>

### A hero grows (Ant-Man, Wasp)

The small picture shakes and pulls itself together, then the giant one comes up, rises above the table and stamps down. A ring spreads and the cards near it jump away and back. "Giant!" is stamped beside it.

- **Length:** 1,810 ms
- **Sounds:** `form-grow` at 0, `giant-lands` at 760
- **Strips:** [Playmat, desktop](animations/form-grow-playmat.webp) · [Face-off, desktop](animations/form-grow-face-off.webp) · [Phone](animations/form-grow-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-form-desktop&manual&do=way:ant&do=form&do=to:giant) · [Face-off, desktop](prototypes/play.html?board=Faceoff-form-desktop&manual&do=way:ant&do=form&do=to:giant) · [Phone](prototypes/play.html?board=Playmat-form-phone&manual&do=way:ant&do=form&do=to:giant)
- **Video:** [changing-form-playmat-desktop](videos/changing-form-playmat-desktop.mp4) · [changing-form-playmat-phone](videos/changing-form-playmat-phone.mp4)

![A hero grows (Ant-Man, Wasp)](animations/form-grow-playmat.webp)

| Starts      | Lasts | What                                                                                | How                                 | Easing                     |
| ----------- | ----- | ----------------------------------------------------------------------------------- | ----------------------------------- | -------------------------- |
| 0           | 330   | Ant-Man                                                                             | moves, turns or changes size        | linear                     |
| 300         | 720   | Ant-Man                                                                             | fades, moves, turns or changes size | set per step               |
| 760 to 870  | 520   | the moving card, ring or word in the strip (2, 110 apart)                           | fades, moves, turns or changes size | `cubic-bezier(.2,.6,.4,1)` |
| 805 to 1043 | 300   | encounter deck, encounter discard pile, Hydra Mercenary and 19 more (22, staggered) | moves, turns or changes size        | ease-out                   |
| 760         | 1050  | Giant!                                                                              | fades, moves, turns or changes size | linear                     |
| 840 to 1050 | 340   | 1 Thwart, 3 Attack, 3 Defend and 1 more (4, 70 apart)                               | moves, turns or changes size        | `cubic-bezier(.2,.8,.3,1)` |

<a id="form-solid"></a>

### Vision turns solid

The hero is lifted, grows, hangs for a moment and drops hard. Two rings spread from under the card, and every other card on the table jumps, the near ones first. "Dense!" is stamped beside the hero.

- **Length:** 1,670 ms
- **Sounds:** `form-solid` at 620
- **Strips:** [Playmat, desktop](animations/form-solid-playmat.webp) · [Face-off, desktop](animations/form-solid-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-form-desktop&manual&do=way:vis&do=mass) · [Face-off, desktop](prototypes/play.html?board=Faceoff-form-desktop&manual&do=way:vis&do=mass)
- **Video:** [changing-form-playmat-desktop](videos/changing-form-playmat-desktop.mp4) · [changing-form-playmat-phone](videos/changing-form-playmat-phone.mp4)

![Vision turns solid](animations/form-solid-playmat.webp)

| Starts     | Lasts | What                                                                                | How                                 | Easing                     |
| ---------- | ----- | ----------------------------------------------------------------------------------- | ----------------------------------- | -------------------------- |
| 60         | 560   | Vision                                                                              | fades, moves, turns or changes size | set per step               |
| 620 to 730 | 520   | the moving card, ring or word in the strip (2, 110 apart)                           | fades, moves, turns or changes size | `cubic-bezier(.2,.6,.4,1)` |
| 672 to 903 | 300   | encounter deck, encounter discard pile, Hydra Mercenary and 17 more (21, staggered) | moves, turns or changes size        | ease-out                   |
| 620        | 1050  | Dense!                                                                              | fades, moves, turns or changes size | linear                     |
| 700 to 910 | 340   | 2 Thwart, 2 Attack, 2 Defend and 1 more (4, 70 apart)                               | moves, turns or changes size        | `cubic-bezier(.2,.8,.3,1)` |

<a id="form-energy"></a>

### Spectrum changes energy form

The hero's card and the energy form card turn over together. A ball of the form's color grows from the form card, washes over the hero and fades. The form's name is stamped in the same color.

- **Length:** Playmat, desktop 1,570 ms, Face-off, desktop 1,590 ms
- **Sounds:** `form-energy` at 0
- **Strips:** [Playmat, desktop](animations/form-energy-playmat.webp) · [Face-off, desktop](animations/form-energy-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-form-desktop&manual&do=way:spec&do=form&do=to:gamma) · [Face-off, desktop](prototypes/play.html?board=Faceoff-form-desktop&manual&do=way:spec&do=form&do=to:gamma)
- **Video:** [changing-form-playmat-desktop](videos/changing-form-playmat-desktop.mp4) · [changing-form-playmat-phone](videos/changing-form-playmat-phone.mp4)

![Spectrum changes energy form](animations/form-energy-playmat.webp)

| Starts     | Lasts | What                                                  | How                                 | Easing                     |
| ---------- | ----- | ----------------------------------------------------- | ----------------------------------- | -------------------------- |
| 0          | 230   | Monica Rambeau                                        | moves, turns or changes size        | `cubic-bezier(.6,0,1,.6)`  |
| 230        | 420   | Spectrum                                              | moves, turns or changes size        | `cubic-bezier(.2,.8,.3,1)` |
| 0          | 200   | Gamma                                                 | fades, moves, turns or changes size | `cubic-bezier(.6,0,1,.6)`  |
| 200        | 620   | Gamma                                                 | moves, turns or changes size        | `cubic-bezier(.2,.8,.3,1)` |
| 260        | 880   | the moving card, ring or word in the strip            | fades, moves, turns or changes size | linear                     |
| 520        | 1050  | Gamma!                                                | fades, moves, turns or changes size | linear                     |
| 600 to 810 | 340   | 1 Thwart, 3 Attack, 1 Defend and 1 more (4, 70 apart) | moves, turns or changes size        | `cubic-bezier(.2,.8,.3,1)` |

## Heroes with extra decks

<a id="ninja-card"></a>

### Elektra: a Ninja card joins the encounter deck

The top Ninja card lifts from its deck, flies across the table and into the encounter deck. "Ninja!" is stamped there.

- **Length:** 1,660 ms
- **Sounds:** `ninja-blade` at 0, `card-lands` at 720, `word-stamp` at 820
- **Strips:** [Playmat, desktop](animations/ninja-card-playmat.webp) · [Face-off, desktop](animations/ninja-card-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-decks-desktop&manual&do=way:elek&do=form) · [Face-off, desktop](prototypes/play.html?board=Faceoff-decks-desktop&manual&do=way:elek&do=form)

![Elektra: a Ninja card joins the encounter deck](animations/ninja-card-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing                    |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------------------- |
| 0      | 720   | the moving card, ring or word in the strip | fades, moves, turns or changes size | `cubic-bezier(.4,0,.3,1)` |
| 660    | 1000  | Ninja!                                     | fades, moves, turns or changes size | linear                    |
| 720    | 300   | encounter deck                             | changes size                        | ease-out                  |

<a id="invocation"></a>

### Doctor Strange casts an Invocation

The top card of the Invocation deck rises, is held up large, takes effect on its target, and drops onto its own discard pile. The next card turns up.

- **Length:** 1,900 ms
- **Sounds:** `event-rise` at 0, `event-strike` at 1,060, `card-lands` at 1,500
- **Strips:** [Playmat, desktop](animations/invocation-playmat.webp) · [Face-off, desktop](animations/invocation-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-decks-desktop&manual&do=way:dr&do=cast) · [Face-off, desktop](prototypes/play.html?board=Faceoff-decks-desktop&manual&do=way:dr&do=cast)

![Doctor Strange casts an Invocation](animations/invocation-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing       |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 0      | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 900    | 1000  | -7                                         | fades, moves, turns or changes size | linear       |
| 1500   | 300   | Crimson Bands                              | changes size                        | ease-out     |

<a id="weather"></a>

### Storm changes the weather

The top card of the weather deck comes to the middle, turns over and is held up large while its color washes over the whole table. The wash clears and the card lands in the weather place. The table stays readable under it.

- **Length:** 1,800 ms
- **Sounds:** `weather-wind` at 150, `card-lands` at 1,500
- **Strips:** [Playmat, desktop](animations/weather-playmat.webp) · [Face-off, desktop](animations/weather-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-decks-desktop&manual&do=way:storm&do=wx&do=wx:36003) · [Face-off, desktop](prototypes/play.html?board=Faceoff-decks-desktop&manual&do=way:storm&do=wx&do=wx:36003)

![Storm changes the weather](animations/weather-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing                    |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------------------- |
| 0      | 720   | the moving card, ring or word in the strip | fades, moves, turns or changes size | `cubic-bezier(.4,0,.3,1)` |
| 0      | 720   | the moving card, ring or word in the strip | moves, turns or changes size        | linear                    |
| 0      | 720   | flash or dimming                           | fades                               | linear                    |
| 0      | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step              |
| 0      | 1500  | the moving card, ring or word in the strip | moves, turns or changes size        | linear                    |
| 0      | 1500  | flash or dimming                           | fades                               | linear                    |
| 1500   | 300   | Hurricane                                  | changes size                        | ease-out                  |
| 150    | 1300  | flash or dimming                           | fades                               | linear                    |

<a id="weather-blizzard"></a>

### Storm: Blizzard

The same swap, in white and blue.

- **Length:** 1,800 ms
- **Sounds:** `weather-blizzard` at 150
- **Strips:** [Desktop](animations/weather-blizzard-desktop.webp)
- **Play it:** [Desktop](prototypes/play.html?board=Playmat-decks-desktop&manual&do=way:storm&do=wx&do=wx:36005)

![Storm: Blizzard](animations/weather-blizzard-desktop.webp)

| Starts | Lasts | What                                       | How                                 | Easing                    |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------------------- |
| 0      | 720   | the moving card, ring or word in the strip | fades, moves, turns or changes size | `cubic-bezier(.4,0,.3,1)` |
| 0      | 720   | the moving card, ring or word in the strip | moves, turns or changes size        | linear                    |
| 0      | 720   | flash or dimming                           | fades                               | linear                    |
| 0      | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step              |
| 0      | 1500  | the moving card, ring or word in the strip | moves, turns or changes size        | linear                    |
| 0      | 1500  | flash or dimming                           | fades                               | linear                    |
| 1500   | 300   | Blizzard                                   | changes size                        | ease-out                  |
| 150    | 1300  | flash or dimming                           | fades                               | linear                    |

<a id="labor"></a>

### Hercules finishes a Labor

The attack lands and the minion with the Labor is defeated. "Labor done!" is stamped. The Gift comes out of its deck, turns over, is held up large and lands with the hero's upgrades.

- **Length:** 2,950 ms
- **Sounds:** `basic-attack` at 260, `triumph` at 780, `card-lands` at 2,650
- **Strips:** [Playmat, desktop](animations/labor-playmat.webp) · [Face-off, desktop](animations/labor-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-decks-desktop&manual&do=way:herc&do=labor) · [Face-off, desktop](prototypes/play.html?board=Faceoff-decks-desktop&manual&do=way:herc&do=labor)

![Hercules finishes a Labor](animations/labor-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing                    |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------------------- |
| 200    | 520   | Radioactive Man                            | fades, moves, turns or changes size | linear                    |
| 100    | 1000  | -3                                         | fades, moves, turns or changes size | linear                    |
| 380    | 720   | the moving card, ring or word in the strip | fades, moves, turns or changes size | `cubic-bezier(.4,0,.3,1)` |
| 620    | 1000  | Labor done!                                | fades, moves, turns or changes size | linear                    |
| 1150   | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step              |
| 1150   | 1500  | the moving card, ring or word in the strip | moves, turns or changes size        | linear                    |
| 1150   | 1500  | flash or dimming                           | fades                               | linear                    |
| 2650   | 300   | Nemean Lion Skin                           | changes size                        | ease-out                  |

<a id="sense"></a>

### Daredevil's Sense card is attached

The card rises from its deck, flies to the chosen target and tucks under its edge.

- **Length:** 1,800 ms
- **Sounds:** `event-rise` at 0, `card-lands` at 1,500
- **Strips:** [Playmat, desktop](animations/sense-playmat.webp) · [Face-off, desktop](animations/sense-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-decks-desktop&manual&do=way:dare&do=sense&do=at:v) · [Face-off, desktop](prototypes/play.html?board=Faceoff-decks-desktop&manual&do=way:dare&do=sense&do=at:v)

![Daredevil's Sense card is attached](animations/sense-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing       |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 0      | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 1500   | 300   | Rhino                                      | changes size                        | ease-out     |

## Special cards

<a id="tic-tac-toe"></a>

### Deadpool: Tic-Tac-Toe opens

The table dims and the game board pops up in the middle, a little past full size and back.

- **Length:** 420 ms
- **Sounds:** none of its own
- **Strips:** [Playmat, desktop](animations/tic-tac-toe-playmat.webp) · [Face-off, desktop](animations/tic-tac-toe-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-pool-desktop&manual&do=way:ttt&do=ttt) · [Face-off, desktop](prototypes/play.html?board=Faceoff-pool-desktop&manual&do=way:ttt&do=ttt)

![Deadpool: Tic-Tac-Toe opens](animations/tic-tac-toe-playmat.webp)

| Starts | Lasts | What        | How                                 | Easing                     |
| ------ | ----- | ----------- | ----------------------------------- | -------------------------- |
| 0      | 420   | Tic-Tac-Toe | fades, moves, turns or changes size | `cubic-bezier(.2,.8,.3,1)` |

<a id="rock-paper-scissors"></a>

### Deadpool: Rock, Paper, Scissors

The table dims. Your card and the villain's facedown card stand side by side. The facedown one turns over, "VS" is stamped between them, then the loser turns gray and a line says what beat what.

- **Length:** 2,900 ms
- **Sounds:** `card-flipped` at 580, `word-stamp` at 950, `triumph` at 1,450
- **Strips:** [Playmat, desktop](animations/rock-paper-scissors-playmat.webp) · [Face-off, desktop](animations/rock-paper-scissors-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-pool-desktop&manual&do=way:rps&do=rps&do=f:1) · [Face-off, desktop](prototypes/play.html?board=Faceoff-pool-desktop&manual&do=way:rps&do=rps&do=f:1)

![Deadpool: Rock, Paper, Scissors](animations/rock-paper-scissors-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------ |
| 0      | 2900  | Rock, Paper, Scissors                      | fades                               | linear |
| 0      | 2900  | Mental                                     | fades, moves, turns or changes size | linear |
| 120    | 2780  | Energy                                     | fades, moves, turns or changes size | linear |
| 120    | 2780  | the moving card, ring or word in the strip | moves, turns or changes size        | linear |
| 120    | 2780  | flash or dimming                           | fades                               | linear |
| 950    | 1000  | VS                                         | fades, moves, turns or changes size | linear |
| 1450   | 360   | the moving card, ring or word in the strip | changes color                       | linear |
| 1450   | 360   | the moving card, ring or word in the strip | changes size                        | linear |
| 1450   | 1450  | Energy beats MentalArmed to the Teeth is…  | fades, moves, turns or changes size | linear |

<a id="captured"></a>

### An ally is captured

The defeated ally is held up large and flies to the prison instead of the discard pile. "Captured!" is stamped there.

- **Length:** 2,420 ms
- **Sounds:** `card-lands` at 1,500, `ally-captured` at 1,580
- **Strips:** [Playmat, desktop](animations/captured-playmat.webp) · [Face-off, desktop](animations/captured-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-extra-desktop&manual&do=way:jail&do=jail:32089) · [Face-off, desktop](prototypes/play.html?board=Faceoff-extra-desktop&manual&do=way:jail&do=jail:32089)

![An ally is captured](animations/captured-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing       |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 0      | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 0      | 1500  | the moving card, ring or word in the strip | moves, turns or changes size        | linear       |
| 0      | 1500  | flash or dimming                           | fades                               | linear       |
| 1500   | 300   | Operation Zero Tolerance                   | changes size                        | ease-out     |
| 1420   | 1000  | Captured!                                  | fades, moves, turns or changes size | linear       |

<a id="infinity-stone"></a>

### An Infinity Stone enters play

The Gauntlet glows gold. The stone comes out of its deck, turns over, is held up large, and lands in the Gauntlet's row.

- **Length:** 1,800 ms
- **Sounds:** `stone-glow` at 0, `stone-set` at 1,500
- **Strips:** [Playmat, desktop](animations/infinity-stone-playmat.webp) · [Face-off, desktop](animations/infinity-stone-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-extra-desktop&manual&do=way:gem&do=gem) · [Face-off, desktop](prototypes/play.html?board=Faceoff-extra-desktop&manual&do=way:gem&do=gem)

![An Infinity Stone enters play](animations/infinity-stone-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing       |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 0      | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 0      | 1500  | the moving card, ring or word in the strip | moves, turns or changes size        | linear       |
| 0      | 1500  | flash or dimming                           | fades                               | linear       |
| 1500   | 300   | Power StoneIn play                         | changes size                        | ease-out     |
| 300    | 800   | flash or dimming                           | fades                               | linear       |

<a id="team-up"></a>

### A team-up lands

The ally is held up large and lands. Then the two heroes' pictures slam together across the middle of the table with "Team-up!" over them, hold, and shrink into a small badge.

- **Length:** 3,260 ms
- **Sounds:** `card-lands` at 1,500, `team-up` at 1,840
- **Strips:** [Playmat, desktop](animations/team-up-playmat.webp) · [Face-off, desktop](animations/team-up-face-off.webp) · [Phone](animations/team-up-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-extra-desktop&manual&do=way:team&do=team) · [Face-off, desktop](prototypes/play.html?board=Faceoff-extra-desktop&manual&do=way:team&do=team) · [Phone](prototypes/play.html?board=Playmat-extra-phone&manual&do=way:team&do=team)

![A team-up lands](animations/team-up-playmat.webp)

| Starts       | Lasts | What                                       | How                                 | Easing       |
| ------------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 0            | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 1560 to 1560 | 1700  | Team-up! (2, together)                     | fades, moves, turns or changes size | linear       |

<a id="milano"></a>

### The Milano shoots Nebula's ship

The Milano's card lifts off, grows and flies across the table at Nebula's ship. The hit bursts on the thrusters, and the Milano is back in its place, exhausted.

- **Length:** 1,720 ms
- **Sounds:** `ship-swoop` at 0, `ship-blast` at 720
- **Strips:** [Playmat, desktop](animations/milano-playmat.webp) · [Face-off, desktop](animations/milano-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-galaxy-desktop&manual&do=way:neb&do=milano) · [Face-off, desktop](prototypes/play.html?board=Faceoff-galaxy-desktop&manual&do=way:neb&do=milano)

![The Milano shoots Nebula's ship](animations/milano-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing                    |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------------------- |
| 0      | 1000  | the moving card, ring or word in the strip | fades, moves, turns or changes size | `cubic-bezier(.5,0,.6,1)` |
| 720    | 1000  | -2                                         | fades, moves, turns or changes size | linear                    |
| 720    | 300   | Nebula's Ship3 evasion                     | changes size                        | ease-out                  |

<a id="active-villain"></a>

### Another villain becomes active

The active villain shrinks into a numbered tile while the next one grows into the large place. "My turn!" is stamped on the new one.

- **Length:** 1,300 ms
- **Sounds:** `word-stamp` at 460
- **Strips:** [Playmat, desktop](animations/active-villain-playmat.webp) · [Face-off, desktop](animations/active-villain-face-off.webp) · [Phone](animations/active-villain-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-foes-desktop&manual&do=way:six&do=vil:27095) · [Face-off, desktop](prototypes/play.html?board=Faceoff-foes-desktop&manual&do=way:six&do=vil:27095) · [Phone](prototypes/play.html?board=Playmat-foes-phone&manual&do=way:six&do=vil:27095)

![Another villain becomes active](animations/active-villain-playmat.webp)

| Starts | Lasts | What                 | How                                 | Easing                     |
| ------ | ----- | -------------------- | ----------------------------------- | -------------------------- |
| 0      | 460   | Electro              | moves, turns or changes size        | `cubic-bezier(.2,.8,.3,1)` |
| 60     | 420   | Doctor Octopus6 / 81 | fades, moves, turns or changes size | `cubic-bezier(.2,.8,.3,1)` |
| 300    | 1000  | My turn!             | fades, moves, turns or changes size | linear                     |

## One for each campaign box

<a id="place"></a>

### A new place replaces the old one

The old place goes to the discard pile. The new one comes out of the encounter deck, turns over, is held up large and lands under the main scheme.

- **Length:** 2,000 ms
- **Sounds:** `card-held-up` at 0, `card-lands` at 1,700
- **Strips:** [Playmat, desktop](animations/place-playmat.webp) · [Face-off, desktop](animations/place-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-boxa-desktop&manual&do=way:place&do=do:next) · [Face-off, desktop](prototypes/play.html?board=Faceoff-boxa-desktop&manual&do=way:place&do=do:next)

![A new place replaces the old one](animations/place-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing                    |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------------------- |
| 0      | 720   | the moving card, ring or word in the strip | fades, moves, turns or changes size | `cubic-bezier(.4,0,.3,1)` |
| 200    | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step              |
| 200    | 1500  | the moving card, ring or word in the strip | moves, turns or changes size        | linear                    |
| 200    | 1500  | flash or dimming                           | fades                               | linear                    |
| 1700   | 300   | Snowy HillsideWhere he is                  | changes size                        | ease-out                  |

<a id="spell"></a>

### Ebony Maw's spells count down

Each spell loses a counter with a small tick. The one that reaches zero comes forward, is held up large, and goes off: here "Confused!" is stamped on the hero.

- **Length:** 2,420 ms
- **Sounds:** `spell-tick` at 200, `spell-goes-off` at 1,490
- **Strips:** [Playmat, desktop](animations/spell-playmat.webp) · [Face-off, desktop](animations/spell-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-boxa-desktop&manual&do=way:spell&do=do:tick) · [Face-off, desktop](prototypes/play.html?board=Faceoff-boxa-desktop&manual&do=way:spell&do=do:tick)

![Ebony Maw's spells count down](animations/spell-playmat.webp)

| Starts     | Lasts | What                                                | How                                 | Easing       |
| ---------- | ----- | --------------------------------------------------- | ----------------------------------- | ------------ |
| 200 to 200 | 300   | Rubblestorm1 left, Pacification2 left (2, together) | changes size                        | ease-out     |
| 0          | 1500  | the moving card, ring or word in the strip          | fades, moves, turns or changes size | set per step |
| 1420       | 1000  | Confused!                                           | fades, moves, turns or changes size | linear       |

<a id="odin"></a>

### Odin is freed

The last threat leaves the scheme. Odin comes forward, is held up large and lands with your allies, and "Free!" is stamped.

- **Length:** 2,840 ms
- **Sounds:** `basic-thwart` at 160, `card-lands` at 1,900, `triumph` at 2,000
- **Strips:** [Playmat, desktop](animations/odin-playmat.webp) · [Face-off, desktop](animations/odin-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-boxa-desktop&manual&do=way:odin&do=do:free) · [Face-off, desktop](prototypes/play.html?board=Faceoff-boxa-desktop&manual&do=way:odin&do=do:free)

![Odin is freed](animations/odin-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing       |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 0      | 1000  | -2                                         | fades, moves, turns or changes size | linear       |
| 400    | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 1840   | 1000  | Free!                                      | fades, moves, turns or changes size | linear       |

<a id="glider"></a>

### Venom Goblin's glider flies on

The glider flies in an arc from one scheme to the next, then threat bursts on the new one.

- **Length:** 1,820 ms
- **Sounds:** `glider-flight` at 0, `threat-added` at 980
- **Strips:** [Playmat, desktop](animations/glider-playmat.webp) · [Face-off, desktop](animations/glider-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-boxa-desktop&manual&do=way:sky&do=do:glide) · [Face-off, desktop](prototypes/play.html?board=Faceoff-boxa-desktop&manual&do=way:sky&do=do:glide)

![Venom Goblin's glider flies on](animations/glider-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing      |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ----------- |
| 0      | 900   | the moving card, ring or word in the strip | fades, moves, turns or changes size | ease-in-out |
| 820    | 1000  | +2                                         | fades, moves, turns or changes size | linear      |

<a id="bell"></a>

### The Bell Tower rings

The Bell Tower's card turns over, glows gold, and "Dong!" is stamped on it.

- **Length:** 1,420 ms
- **Sounds:** `bell-rings` at 580
- **Strips:** [Playmat, desktop](animations/bell-playmat.webp) · [Face-off, desktop](animations/bell-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-boxa-desktop&manual&do=way:bell&do=do:ring) · [Face-off, desktop](prototypes/play.html?board=Faceoff-boxa-desktop&manual&do=way:bell&do=do:ring)

![The Bell Tower rings](animations/bell-playmat.webp)

| Starts | Lasts | What                           | How                                 | Easing |
| ------ | ----- | ------------------------------ | ----------------------------------- | ------ |
| 200    | 420   | Bell Tower, ringing3 / 3chimes | moves, turns or changes size        | linear |
| 420    | 800   | flash or dimming               | fades                               | linear |
| 420    | 1000  | Dong!                          | fades, moves, turns or changes size | linear |

<a id="team-assembled"></a>

### Hope uses Team Assembled

"Team up!" is stamped on the two characters it uses. The top card of the player's deck turns over, is held up large and joins the allies.

- **Length:** 1,800 ms
- **Sounds:** `word-stamp` at 160, `card-lands` at 1,500
- **Strips:** [Desktop](animations/team-assembled-desktop.webp)
- **Play it:** [Desktop](prototypes/play.html?board=Playmat-boxa-desktop&manual&do=way:hope&do=do:call)

![Hope uses Team Assembled](animations/team-assembled-desktop.webp)

| Starts | Lasts | What                                       | How                                 | Easing       |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 0      | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 0      | 1500  | the moving card, ring or word in the strip | moves, turns or changes size        | linear       |
| 0      | 1500  | flash or dimming                           | fades                               | linear       |
| 0      | 1000  | Team up!                                   | fades, moves, turns or changes size | linear       |
| 1500   | 300   | Nick Fury                                  | changes size                        | ease-out     |

<a id="mission"></a>

### An ally goes on a mission

The ally rises from the hand, is held up large and flies to the mission instead of the ally row.

- **Length:** 1,800 ms
- **Sounds:** `card-lands` at 1,500
- **Strips:** [Playmat, desktop](animations/mission-playmat.webp) · [Face-off, desktop](animations/mission-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-boxb-desktop&manual&do=way:miss&do=do:ask&do=do:go) · [Face-off, desktop](prototypes/play.html?board=Faceoff-boxb-desktop&manual&do=way:miss&do=do:ask&do=do:go)

![An ally goes on a mission](animations/mission-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing       |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 0      | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 1500   | 300   | Liberate the Seattle Core                  | changes size                        | ease-out     |

<a id="lock"></a>

### A lock comes off a cell

"Click!" is stamped on the cell and one lock goes dark.

- **Length:** 1,000 ms
- **Sounds:** `lock-off` at 160
- **Strips:** [Desktop](animations/lock-desktop.webp)
- **Play it:** [Desktop](prototypes/play.html?board=Playmat-boxb-desktop&manual&do=way:cell&do=do:50106a)

![A lock comes off a cell](animations/lock-desktop.webp)

| Starts | Lasts | What   | How                                 | Easing |
| ------ | ----- | ------ | ----------------------------------- | ------ |
| 0      | 1000  | Click! | fades, moves, turns or changes size | linear |

<a id="cell-opens"></a>

### A cell opens

The last lock opens, the prisoner comes forward, is held up large and lands with your allies. "Free!" is stamped.

- **Length:** 2,440 ms
- **Sounds:** `lock-off` at 160, `cell-opens` at 700, `card-lands` at 1,600
- **Strips:** [Playmat, desktop](animations/cell-opens-playmat.webp) · [Face-off, desktop](animations/cell-opens-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-boxb-desktop&manual&do=way:cell&do=do:50105a) · [Face-off, desktop](prototypes/play.html?board=Faceoff-boxb-desktop&manual&do=way:cell&do=do:50105a)

![A cell opens](animations/cell-opens-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing       |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 0      | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 1440   | 1000  | Free!                                      | fades, moves, turns or changes size | linear       |

<a id="rooftop"></a>

### From the street to the rooftop

The hero's place card turns over from the street to the rooftop, and "Up!" is stamped on it.

- **Length:** 1,260 ms
- **Sounds:** `rooftop-climb` at 0
- **Strips:** [Playmat, desktop](animations/rooftop-playmat.webp) · [Face-off, desktop](animations/rooftop-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-boxb-desktop&manual&do=way:roof&do=do:up) · [Face-off, desktop](prototypes/play.html?board=Faceoff-boxb-desktop&manual&do=way:roof&do=do:up)

![From the street to the rooftop](animations/rooftop-playmat.webp)

| Starts | Lasts | What               | How                                 | Easing |
| ------ | ----- | ------------------ | ----------------------------------- | ------ |
| 0      | 420   | Atop the TenshuYou | moves, turns or changes size        | linear |
| 260    | 1000  | Up!                | fades, moves, turns or changes size | linear |

<a id="public-support"></a>

### The city turns on Kingpin

The damage bursts on the minion. Then "+1" bursts on public support, and its bar goes up a step.

- **Length:** 1,650 ms
- **Sounds:** `basic-attack` at 160, `word-stamp` at 810
- **Strips:** [Playmat, desktop](animations/public-support-playmat.webp) · [Face-off, desktop](animations/public-support-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-boxb-desktop&manual&do=way:bugle&do=do:beat) · [Face-off, desktop](prototypes/play.html?board=Faceoff-boxb-desktop&manual&do=way:bugle&do=do:beat)

![The city turns on Kingpin](animations/public-support-playmat.webp)

| Starts   | Lasts | What                  | How                                 | Easing |
| -------- | ----- | --------------------- | ----------------------------------- | ------ |
| 0 to 650 | 1000  | -3, +1 (2, 650 apart) | fades, moves, turns or changes size | linear |

<a id="wheel"></a>

### Mojo's wheel spins

The wheel appears in the middle, spins fast, slows down and fades. The show it stopped on turns up, is held up large and lands in its place.

- **Length:** 2,850 ms
- **Sounds:** `wheel-spin` at 0, `card-lands` at 2,550
- **Strips:** [Playmat, desktop](animations/wheel-playmat.webp) · [Face-off, desktop](animations/wheel-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-boxb-desktop&manual&do=way:show&do=do:spin) · [Face-off, desktop](prototypes/play.html?board=Faceoff-boxb-desktop&manual&do=way:show&do=do:spin)

![Mojo's wheel spins](animations/wheel-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing                     |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | -------------------------- |
| 0      | 1300  | the moving card, ring or word in the strip | fades, moves, turns or changes size | `cubic-bezier(.2,.6,.3,1)` |
| 1050   | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step               |
| 2550   | 300   | Mojo RunnerOn now                          | changes size                        | ease-out                   |

<a id="charm"></a>

### Enchantress enthralls you

The last charm lands, a green wash covers the whole table and "Enthralled!" is stamped across it.

- **Length:** 1,250 ms
- **Sounds:** `enthralled` at 410
- **Strips:** [Playmat, desktop](animations/charm-playmat.webp) · [Face-off, desktop](animations/charm-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-boxb-desktop&manual&do=way:charm&do=do:one) · [Face-off, desktop](prototypes/play.html?board=Faceoff-boxb-desktop&manual&do=way:charm&do=do:one)

![Enchantress enthralls you](animations/charm-playmat.webp)

| Starts | Lasts | What                  | How                                 | Easing |
| ------ | ----- | --------------------- | ----------------------------------- | ------ |
| 0      | 1200  | flash or dimming      | fades                               | linear |
| 120    | 420   | Trance of EnvyFlipped | moves, turns or changes size        | linear |
| 250    | 1000  | Enthralled!           | fades, moves, turns or changes size | linear |

## Playing online and replays

<a id="turn-passes"></a>

### The turn passes to a teammate

The next player's tag grows and gets a gold ring.

- **Length:** 480 ms
- **Sounds:** none of its own
- **Strips:** [Playmat, desktop](animations/turn-passes-playmat.webp) · [Face-off, desktop](animations/turn-passes-face-off.webp) · [Phone](animations/turn-passes-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-online-desktop&manual&do=way:turn&do=et) · [Face-off, desktop](prototypes/play.html?board=Faceoff-online-desktop&manual&do=way:turn&do=et) · [Phone](prototypes/play.html?board=Playmat-online-phone&manual&do=way:turn&do=et)

![The turn passes to a teammate](animations/turn-passes-playmat.webp)

| Starts | Lasts | What                               | How          | Easing   |
| ------ | ----- | ---------------------------------- | ------------ | -------- |
| 0      | 480   | Captain Marvel: 9 of 12 health, 1… | changes size | ease-out |

<a id="request"></a>

### A question from a teammate

The question sits where the log is. Allowing it plays the usual burst and the log comes back.

- **Length:** 1,000 ms
- **Sounds:** none of its own
- **Strips:** [Desktop](animations/request-desktop.webp)
- **Play it:** [Desktop](prototypes/play.html?board=Playmat-online-desktop&manual&do=way:ask&do=allow)

![A question from a teammate](animations/request-desktop.webp)

| Starts | Lasts | What | How                                 | Easing |
| ------ | ----- | ---- | ----------------------------------- | ------ |
| 0      | 1000  | +3   | fades, moves, turns or changes size | linear |

<a id="chat-opens"></a>

### Chat opens

The chat window rises 30 px into its corner as it fades in. While it is closed, a new message shows in the log's place.

- **Length:** 260 ms
- **Sounds:** none of its own
- **Strips:** [Desktop](animations/chat-opens-desktop.webp)
- **Play it:** [Desktop](prototypes/play.html?board=Playmat-online-desktop&manual&do=way:chat&do=chat)

![Chat opens](animations/chat-opens-desktop.webp)

| Starts | Lasts | What | How                                 | Easing                     |
| ------ | ----- | ---- | ----------------------------------- | -------------------------- |
| 0      | 260   | Chat | fades, moves, turns or changes size | `cubic-bezier(.2,.8,.3,1)` |

<a id="replay-step"></a>

### A replay goes one step

The step's usual burst plays on its target and the log line changes.

- **Length:** 1,000 ms
- **Sounds:** none of its own
- **Strips:** [Desktop](animations/replay-step-desktop.webp)
- **Play it:** [Desktop](prototypes/play.html?board=Playmat-online-desktop&manual&do=way:replay&do=rk:1)

![A replay goes one step](animations/replay-step-desktop.webp)

| Starts | Lasts | What | How                                 | Easing |
| ------ | ----- | ---- | ----------------------------------- | ------ |
| 0      | 1000  | +1   | fades, moves, turns or changes size | linear |

## A very full table, and small helpers

<a id="sheet-opens"></a>

### See every card in a group

A sheet with every upgrade, large, slides up from the bottom over your own side only.

- **Length:** 260 ms
- **Sounds:** `stack-fan` at 0
- **Strips:** [Playmat, desktop](animations/sheet-opens-playmat.webp) · [Face-off, desktop](animations/sheet-opens-face-off.webp) · [Phone](animations/sheet-opens-phone.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-stress-desktop&manual&do=way:every&do=all:up) · [Face-off, desktop](prototypes/play.html?board=Faceoff-stress-desktop&manual&do=way:every&do=all:up) · [Phone](prototypes/play.html?board=Playmat-stress-phone&manual&do=way:every&do=all:up)

![See every card in a group](animations/sheet-opens-playmat.webp)

| Starts | Lasts | What               | How                          | Easing                     |
| ------ | ----- | ------------------ | ---------------------------- | -------------------------- |
| 0      | 260   | Your cards in play | moves, turns or changes size | `cubic-bezier(.2,.8,.3,1)` |

<a id="upgrade-used"></a>

### An upgrade is used from a stack

The card comes out of its row, is held up large, flies to its target and the effect bursts there. The card in the row is now exhausted.

- **Length:** 2,120 ms
- **Sounds:** `event-rise` at 0, `event-strike` at 1,500
- **Strips:** [Playmat, desktop](animations/upgrade-used-playmat.webp) · [Face-off, desktop](animations/upgrade-used-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-stress-desktop&manual&do=way:every&do=use:01037) · [Face-off, desktop](prototypes/play.html?board=Faceoff-stress-desktop&manual&do=way:every&do=use:01037)

![An upgrade is used from a stack](animations/upgrade-used-playmat.webp)

| Starts | Lasts | What                                       | How                                 | Easing       |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 0      | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 1120   | 1000  | -1                                         | fades, moves, turns or changes size | linear       |

<a id="row-choice-discarded"></a>

### A chosen card is discarded

The card comes out of its row, is held up large and flies to the discard pile, where "Discarded" is stamped. The row closes its gap.

- **Length:** 2,250 ms
- **Sounds:** `event-rise` at 0, `card-discarded` at 1,500
- **Strips:** [Desktop](animations/row-choice-discarded-desktop.webp)
- **Play it:** [Desktop](prototypes/play.html?board=Playmat-stress-desktop&manual&do=way:pick&do=lose:up.3)

![A chosen card is discarded](animations/row-choice-discarded-desktop.webp)

| Starts | Lasts | What                                       | How                                 | Easing       |
| ------ | ----- | ------------------------------------------ | ----------------------------------- | ------------ |
| 0      | 1500  | the moving card, ring or word in the strip | fades, moves, turns or changes size | set per step |
| 1250   | 1000  | Discarded                                  | fades, moves, turns or changes size | linear       |

<a id="teammate-opens"></a>

### A teammate's table opens

The teammate's mat wipes open across your half of the table with their cards on it. On Face-off their table slides in 24 px from the right as it fades in, 280 ms.

- **Length:** Playmat, desktop 520 ms, Face-off, desktop 280 ms
- **Sounds:** none of its own
- **Strips:** [Playmat, desktop](animations/teammate-opens-playmat.webp) · [Face-off, desktop](animations/teammate-opens-face-off.webp)
- **Play it:** [Playmat, desktop](prototypes/play.html?board=Playmat-more-desktop&manual&do=way:team&do=mate:1) · [Face-off, desktop](prototypes/play.html?board=Faceoff-more-desktop&manual&do=way:team&do=mate:1)

![A teammate's table opens](animations/teammate-opens-playmat.webp)

| Starts | Lasts | What     | How        | Easing                     |
| ------ | ----- | -------- | ---------- | -------------------------- |
| 0      | 520   | mat edge | wipes open | `cubic-bezier(.2,.8,.3,1)` |

<a id="sort-hand"></a>

### Sort your hand

The cards slide past each other into their new order.

- **Length:** 500 ms
- **Sounds:** none of its own
- **Strips:** [Desktop](animations/sort-hand-desktop.webp)
- **Play it:** [Desktop](prototypes/play.html?board=Playmat-more-desktop&manual&do=way:big&do=sort)

![Sort your hand](animations/sort-hand-desktop.webp)

| Starts   | Lasts | What                                               | How    | Easing      |
| -------- | ----- | -------------------------------------------------- | ------ | ----------- |
| 0 to 120 | 380   | Swinging Web Kick, Backflip, Energy (4, staggered) | slides | ease-in-out |

<a id="last-villain-phase"></a>

### Open the last villain phase

The recap panel slides in from the right and its lines arrive one after another.

- **Length:** 600 ms
- **Sounds:** none of its own
- **Strips:** [Desktop](animations/last-villain-phase-desktop.webp)
- **Play it:** [Desktop](prototypes/play.html?board=Playmat-more-desktop&manual&do=way:last&do=last)

![Open the last villain phase](animations/last-villain-phase-desktop.webp)

| Starts     | Lasts | What                                                                                                                                                 | How                                 | Easing                     |
| ---------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | -------------------------- |
| 0          | 300   | Last villain phaseRound 2Close1. 1 threat…                                                                                                           | moves, turns or changes size        | `cubic-bezier(.2,.8,.3,1)` |
| 180 to 380 | 220   | 1. 1 threat on The Break-In!It has 4 of 7, 2. Rhino attacked you for 2You defended.…, 3. Hydra Mercenary attackedBlack Cat… and 2 more (5, 50 apart) | fades, moves, turns or changes size | `cubic-bezier(.2,.8,.3,1)` |

<a id="hand-note"></a>

### Why a card can't be played

The card hops 18 px up and back, and the reason shows in the bottom corner straight away.

- **Length:** 320 ms
- **Sounds:** none of its own
- **Strips:** [Desktop](animations/hand-note-desktop.webp)
- **Play it:** [Desktop](prototypes/play.html?board=Playmat-notes-desktop&manual&do=way:hero&do=why:0)

![Why a card can't be played](animations/hand-note-desktop.webp)

| Starts | Lasts | What     | How    | Easing   |
| ------ | ----- | -------- | ------ | -------- |
| 0      | 320   | Backflip | slides | ease-out |
