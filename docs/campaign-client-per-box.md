# Campaign client: what each new box needs

The campaign screens (`packages/client/src/scenes/campaign/`, designed in `game-screens/canvases/Campaign -
*.dc.html` in [MC-digital-design](https://github.com/quincarter/MC-digital-design)) were designed around one box, **The Rise of Red Skull (MC10)**. This note says what a later box gets for
free, what it needs written, and which boxes need a real **design pass** before their campaign is wired into the
client. Read it at PLAN.md C2's "Client wiring for anything the box needs that the foundation does not already cover".

Mechanism numbers ("row 25") refer to the inventory in [campaign-mode-design.md §1](campaign-mode-design.md#1-mechanism-inventory),
which is where each one is cited to its rulebook page.

## 1. What every box gets without any design or writing work

The screens are generic over the box. Everything mechanical comes from the box's `CampaignDefinition`
(`packages/cards/src/campaigns/<box>.ts`), its campaign log and the card data:

| Screen                   | Driven by                                                                                       |
| ------------------------ | ----------------------------------------------------------------------------------------------- |
| The Saga (C00b)          | `SAGA_VOLUMES` in `campaign/story.ts` (all nine boxes are already listed) + stored runs         |
| Cover (C01)              | `@mc/content` `Campaign` record; cover art is the box's last scenario's villain picture         |
| Sign the roster (C02)    | any legal deck; identity locked for the campaign                                                |
| Briefing (C08)           | the composed attempt's steps and in-game instructions, log values, seat grants                  |
| Aftermath (C05/C06)      | the runner's pending victory choices, one column per seat                                       |
| Rewind (C09)             | the box's `LossPolicy` and the history's removals                                               |
| The Run / Issue detail   | the definition's nodes + `CampaignLog.history`                                                  |
| Dossier                  | `view/campaign-log-model.ts` (the printed log sheet, mode-gated and hidden fields handled)      |
| Deck edit                | `validateDeck` with a campaign `DeckContext` (grants pinned, removals and prohibitions refused) |
| In-game stage beat (C04) | only shown when the story has a line for that stage                                             |

**Art** comes from `art/scenarios/<scenarioId>/villain.*`, which a scenario gets anyway when it is imported. The
opener's non-villain panels stay the design's "Panel art: …" placeholders until someone draws them.

## 2. The writing pass (every box)

The campaign's voice is one file: `packages/client/src/campaign/stories/<box>.ts`, shaped like `stories/trors.ts`
(types in `campaign/story.ts`), plus one entry in `STORIES` in `campaign/story.ts`. A box with no story still plays;
the screens fall back to plain text (the Finale's headline, for example, becomes "The campaign is won.").

Checklist for the story file:

- [ ] `tagline` ("A story in five issues"), cover `blurb`, roster `rosterBanner`.
- [ ] `castIdentityIds`: the box's own heroes, whose lines are written for them. Every other hero's line shows as its
      narrator `fallback` instead; give every hero line a `fallback` or accept that it disappears for other rosters.
- [ ] One `IssueStory` per campaign node, keyed by `nodeId` (add the box to `campaign/story.test.ts`, which checks MC10's ids match its definition):
      `title`, `villain`, `blurb` (The Run, up next), `teaser` (The Run's bubble), `recap` (Issue detail, once won),
      three `opener` panels (caption, art, lines, optional `sfx`), `stageLines` per villain stage (C04),
      `stageNotes` (a short rule reminder under the splash), `briefing` line, `aftermath` narrator + art, and
      `rewindTaunt`.
- [ ] `finale`: caption, headline, SFX, villain line, one line per seat.
- [ ] Original copy only: flavor written for this app, never the rulebook's own narrative text.

### MC10 wording that still lives in the screens

Move these into the story type before the second box lands, so a box really is one file:

- **Rewind's campaign-lost variant** (`scenes/campaign/rewind.ts`): "Hydra Wins." / "Red Skull conquered the world."
  Only reached through MC10's Expert-only Red Skull loss today, but any box with row 15 or row 16 will show it.
- **The Dossier's World box** (`view/campaign-dossier-model.ts`, `WORLD_FIELD_PRESENTATION`): short labels and
  "when it matters" lines keyed to MC10's shared log field ids ("Stolen weapons", "Issue #5: added to Red Skull's
  starting threat", "Lost allies"), and the bookkeeping fields it hides. Another box's fields fall back to the
  printed log label and citation, which works but reads like a spreadsheet.
- **The Aftermath's reward effect lines** (`view/campaign-aftermath-model.ts`, `AFTERMATH_EFFECT_OVERRIDES`):
  hand-written one-liners for MC10's eight upgrades, because their printed text starts with "Setup." Other boxes'
  rewards get the card's first sentence, which may need the same treatment.

## 3. Boxes that need a design pass

The MC10 tiles show a linear run of five issues, free card rewards picked one per hero, and a no-penalty retry. A box
that does something the tiles never show needs its screens designed before its client wiring. By box:

| Box  | Needs designing                                                                                                                                                                                                                                                                                                                                                                                                                                 | Screens affected                         | Rows                     |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------ |
| MC16 | **Buying rewards** with a per-player currency, with one copy per campaign for the group; an escalating encounter-card ladder shown in the log; the Expert Campaign deck freeze after scenario 1.                                                                                                                                                                                                                                                | Aftermath, Dossier, Deck edit            | 25, 26, 31, 55           |
| MC21 | A **campaign pool** of carried-forward cards put into play or shuffled in at setup: how the pool reads in the Dossier and the Briefing.                                                                                                                                                                                                                                                                                                         | Dossier, Briefing                        | 39, 41                   |
| MC27 | **Choose 1 of 3 randomly dealt upgrades**; **add max copies of any aspect card from your whole collection** (a searchable picker, not a short column); a **reputation track** whose nodes add setup to every later scenario; prohibited cards and an optional deck freeze; flipping a reward to its other face.                                                                                                                                 | Aftermath, Dossier, Briefing, Deck edit  | 27, 28, 42, 54, 55, 57   |
| MC32 | A **per-seat role chosen once** that opens off-aspect deckbuilding for the campaign; **per-game "role-building" additions** that leave the deck after the game; collection-wide picks; "use it or lose it" removals.                                                                                                                                                                                                                            | Roster or Aftermath, Briefing, Deck edit | 28, 29, 33, 43           |
| MC40 | A **player side scheme** chosen as a group from a strike list each scenario (a retry repeats the same pick), each with a campaign environment on the back that is **earned** only by defeating it; Hope Summers's damage carried forward, and the first player's choice between damage on her and threat on a scheme; the Morlocks Saved count and the Marauders Defeated list; story and scenario intros are written (`stories/next_evol.ts`). | Briefing, Rewind, Dossier                | 40, 58, 59, 60           |
| MC45 | **Missions with three parallel instruction lists** (Setup, Defeated, Not Defeated; MC45 p. 24: a defeated mission is the reward, a not-defeated one the penalty); a strike list chosen at random; **winning the last scenario but losing the campaign**.                                                                                                                                                                                        | Aftermath, Dossier, Finale               | 16, 40                   |
| MC50 | **Hidden evidence** chosen at random and never shown, with a **deduction grid** in the log; Board Members whose counters and face persist across scenarios; **defeat blocks with real penalties in Standard mode** (the design's "no penalty" rewind framing is wrong here); setup windows before starting hands and after mulligans.                                                                                                           | Dossier, Rewind, Briefing                | 7, 8, 12, 13, 44, 45, 46 |
| MC60 | **Players choose the next scenario**; unplayed scenarios progress at random and fail at three marks; each scenario is a main scheme paired with a chosen villain; defeat blocks; damage recorded after every game; a campaign environment. The Run as a row of five issues does not fit a choice graph at all.                                                                                                                                  | The Run, Cover, Briefing, Rewind         | 2, 3, 4, 12, 14, 19, 60  |

Notes:

- **MC60's choice board has a view model but no screen.** `view/campaign-scenario-choice-model.ts` renders the
  runner's "which scenario next?" pending choice and each node's progress marks; the screen it feeds was never
  designed.
- **The Rewind screen's framing is MC10's.** "Same villain, same log as when you opened it" and the "KEPT / GONE" box
  are true for boxes with a no-penalty retry (row 11). MC50 and MC60 print real defeat instructions (row 12), so their
  loss screen has to say what the loss cost.
- **Civil War (MC56) has no campaign** (MC56 p. 3) and needs nothing here. It is already excluded from The Saga.
- **Aftermath choices that are not cards** (a role, a node, an outcome to pay) arrive as option strings, and the
  columns currently render every option as a card. Any box above whose victory choice is not a card needs that
  row design.

## 4. Boxes told as comic pages

A box with fan-made comic pages is told through the **comic reader** instead of single-picture panels: a full page
read panel by panel, with The Run, the issue opener, the in-game stage beat, Rewind, the Aftermath and the Finale all
drawn from its pages. The rule is in `art/README.md`: a box gets the reader when it has
`art/campaigns/<id>/pages/NN-<slug>.<ext>` (the number is the page order), and `CREDITS.md` beside fan-made pages
names the artist. Where each panel sits on a page, and which story beats it carries, is recorded once in the box's
story file. GMW builds the reader (PR #35, step 5a); the boxes below reuse it.

| Box  | Reader pictures (MC-digital-design, `game-screens/screens/`) | Pages in the repo now                                                  | Page order (from the design canvas's slices)                                                        |
| ---- | ------------------------------------------------------------ | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| MC16 | `gmw-comic-reader/` (f478c355)                               | `art/campaigns/gmw/pages/01-badoon` … `06-finale`, credited            | done (5513196f)                                                                                     |
| MC21 | `mts-comic-reader/` (1027efda)                               | 6 Joey Vazquez pages in `art/campaigns/mts/artboards/`, original names | `p1-titan`, `p2-order`, `p3-battle`, `p4-hel`, `p5-asgard`, `p6-feast`                              |
| MC27 | `sm-comic-reader/` (1027efda)                                | 8 Joey Vazquez pages in `art/campaigns/sm/artboards/`, original names  | `p1-swing`, `p2-sandman`, `p3-oscorp`, `p4-mysterio`, `p5-six`, `p6-goblin`, `p7-shield`, `p8-home` |

- [x] MC32 (Mutant Genesis): story file `campaign/stories/mut_gen.ts` (intro, five issues, finale) told through its eight
      lettered rulebook pages copied into `art/campaigns/mut_gen/pages/` (the trors approach), and the five scenarios'
      one-off intros point at their rulebook pages (6, 8, 11, 14, 17).
- [x] MC45 (Age of Apocalypse): story file `campaign/stories/aoa.ts` (five issues, finale), told through its eight lettered
      rulebook pages copied into `art/campaigns/aoa/pages/` (the MC32 approach; `artboards/` stays empty). The
      scenarios' one-off intros point at pages 7, 10, 13, 15 and 18. The log's missions get their own Briefing section
      and Dossier table (`view/campaign-mission-model.ts`: the drawn mission and Overseer, a retry's new draw, the
      Prelate absent in scenario 3, the four rows as MC45 p. 24 prints them); a reward pick from the whole collection
      uses the Aftermath's search picker (`isCollectionPick`); a win that loses the campaign (Protect the Professor not
      defeated) goes to the campaign-lost screen. Campaign nodes expose no standalone setup options: they play the
      rulebook defaults. Dev seeds: `__mcCampaign.seedAoa` and `seedAoaWon`.
- [x] MC39 (MojoMania): story file `campaign/stories/mojo.ts`. Its insert has no comic, so it is told through two
      lettered pages the owner supplied (`art/campaigns/mojo/pages/01-broadcast` opens issue #1 in the comic reader,
      `02-and-so-it-goes` is the Finale's page: shown whole and uncropped, tap to read it beat by beat via
      `finale.comicBeats`). Wide panels are one beat on desktop and two (`narrowOnly`) on a phone. Issues #2 and #3
      open on clean artboards (`art/campaigns/mojo/artboards/`, pages with `artboard: true`, two framings each, the
      reader's own captions and placed bubbles); issue #2's hallway beat uses a stand-in cover
      picture (see "MojoMania art to regenerate" below). The cover is `art/campaigns/mojo/cover.jpg`. Default cast
      Gambit and Rogue (`castIdentityIds`, with a `rosterNote` because they do not ship in the box). Plain-words copy for
      what the box's setup asks: the briefing's genre-set call (`view/campaign-modular-call-model.ts`, found by shape:
      a pick from a log strike list that is not a role pick), `setupCalls` for the choices raised in play (Longshot,
      recorded cards, expert heal), `aftermathCalls` for the recorded-card Aftermath, and `briefingNotes` per issue.
      A non-hero briefer uses `portraitScenarioId` (Mojo and Spiral). Dev seeds: `__mcCampaign.seedMojo` and
      `seedMojoWon`.

**MojoMania art to regenerate** (owner, when image credit allows). A replacement keeps the artboard's name in
`art/campaigns/mojo/artboards/` and is 1672x941, so dropping the file in is all it takes; but the beat
rectangles, bubble `placement`s and page `width`/`height` of `hallway`, `screens` and `mojo-looms`
in `campaign/stories/mojo.ts` were measured on the found files and must be re-measured for a wide file.
Shared style line: "comic-book storyboard panel, bold ink outlines, flat saturated colors with halftone dot
shading, slightly retro 1990s superhero comic look, wide landscape 16:9, no text, no speech bubbles, no
captions, no logos, no signatures, no panel borders".

- (a) `hallway` (issue #2 beat 3): stand-in is a Marvel cover (X-Factor #3, Mojo watching noir screens, with
  "KRAKOA PD" titles in the art). Prompt 2c: "A long backstage corridor of identical studio doors stretching
  into the distance; each open door spills a different colored light and a glimpse of a different world
  (western street, foggy graveyard, neon sci-fi city, medieval castle, sitcom living room); at the far end the
  small silhouette of the six-armed woman slips through a glowing doorway".
- (b) Issue #3, to match issue #2's generated style. `screens` (beat 1; Mojo hangs upside down in the found
  art and the file is small and soft). Prompt 3a, the Wheel of Genres: "A giant glowing game-show wheel on a
  studio stage, six colored wedges each with a simple icon (cowboy hat, magnifying glass, sword, ghost,
  rocket, sofa), mid-spin with motion streaks, a wall of monitors behind, studio lights sweeping a dark
  audience". `mojo-looms` (beat 2). Prompt 3b: "Mojo, huge, bloated, yellow-skinned with cables for hair, on a
  mechanical platform with spider-like legs, looming over the viewer with arms spread like a showman,
  grinning, a wall of TV screens behind, low camera angle, green and yellow studio lighting".
- `longshot` (issue #3 beat 3) is done: generated, 1672x941.
- (c) Optionally the cover (`cover.jpg`) in the same style.

The slices are in `game-screens/canvases/art/campaigns/<id>/` in MC-digital-design (the design canvas's own copies). When MC21's
or MC27's campaign client work starts:

- [ ] Move the box's pages out of `artboards/` into `pages/NN-<slug>.<ext>`, numbered and named after the canvas
      slices above (match each original file to its slice by eye; MC21's originals are two-page spreads, so check
      whether a slice is a whole file or half of one before renaming). Add `pages/CREDITS.md` naming Joey Vazquez and
      mapping each original file name to its new one, as `art/campaigns/gmw/pages/CREDITS.md` does.
- [ ] Record each page's panel outlines and beats in the box's story file, following GMW's.
- [ ] Build and click-check the box's comic screens against its reader tiles at phone, tablet and desktop, together
      with its own design-pass screens from §3.

## 5. Running a design pass

1. In [MC-digital-design](https://github.com/quincarter/MC-digital-design), add the box's tiles to the campaign canvases
   (`game-screens/canvases/Campaign - *.dc.html`) or a new canvas per box, and redraw the pictures in `game-screens/screens/`
   with `game-screens/capture.cjs`.
2. Brief UI work from those pictures, desktop and phone both (their compositions differ), and verify every screen by
   clicking it against its tile before ticking it (the process PR #35 used).
3. `__mcCampaign.seed(stop)` (`campaign/dev-fixtures.ts`) plays MC10 to a known point for screen work; a new box
   needs its own seed stops added there before its screens can be checked without playing every scenario.
