# Build notes for the new table layouts (#659)

The decisions behind the drawings, collected for the people building them. December 27, 2026. All 14 proposals in [the parity list](parity-list.md) are approved.

## The owner's requirements

- Don't copy other apps outright. The Playmat rolls out animated. Keep the comic book look.
- Villain phase is step by step and in the player's control, with room for heroes and allies to defend, interrupt and decide. Desktop: a side panel that slides in, close to today's. A collapsed dock was rejected there. Tablet: side panel sideways, dock upright. Phones: dock.
- Attack, thwart and event cards animate to their target. Encounter, boost and villain card draw spotlights stay.
- Show campaigns, hero and villain banter (in and out of campaigns), the Inspect sheet with rules help, and the log.
- Path to the view settings: button at the top of the table, a "Table view" row in the Pause menu, and Settings > Display.
- All new views work completely by keyboard and controller, like today's table. Proposed in this folder, not separately approved: Shift+V (right hand Shift+/), controller LT+View for Table view, and Select to open a stack.
- Parity: today's features exist because the community asked. Lose none. Ask the owner about anything that can't carry over.
- STRESS TEST (the owner, 2026-12-27): every Iron Man upgrade, every support and many allies in play at once must stay readable and usable in both new layouts, on every screen size.
- Build both layouts; Classic stays and is the default. Each new layout must be easy to rip out.
- Schemes sit on the left unless the player chooses the right (see the last section). Don't shrink cards until they are unreadable.
- Phones: scheme threat, villain health and engaged minions always show; every zone at once, no tabs; crowded phones use Mix. The hero must stand out from allies (cream frame, full picture, slanted name plate).
- Keep faces in frame in cropped art (optional focus.json per hero or scenario).

## Layouts

- Playmat: cards lie on a villain mat and a hero mat; teammates are rolled-up mats. 8 mats, including "Quiet" (no picture). Players can use their own picture, and unlock mats by playing.
- Face-off: hero on one side, villain on the other, field between.
- Switching (step 3): old table fades in 260 ms; Playmat rolls out then deals (about 1.5 s); Face-off sides slide in (about 1.4 s); Classic rises in (0.6 s). Picking again skips ahead. Reduced motion plays only the fade. Every change of layout uses it.
- A stack under a heading doesn't repeat the count.

## Special cases (all drawn in this folder)

- Table setup (mats, decks, mulligan) is its own animated scene. The first player token is the game's existing three exclamation points token.
- Form changes are animated for every hero with several forms (Ant-Man, Spectrum, Vision).
- Extra decks (Elektra, Strange, Storm, Hercules, Daredevil) sit beside the hero. Deadpool's Tic-Tac-Toe and Rock Paper Scissors keep today's scenes.
- Hand notes ("Not an action", "Wrong form") carry over, with an off switch.
- Campaign pieces fall into ten kinds, each with one place in both layouts: parity list, "What each campaign adds". One example of each kind is drawn.
- Many villains: the active one large, the rest as numbered tiles.
- Phone sideways: villain mat and schemes left, hero right.
- Not drawn: Epic and Competitive. Lessons need no drawing: they keep today's look and ask the layout where things are.
- Online extras are drawn ("Playing online and replays"). This replaces the approved slim row under the top bar. Approved by the owner 2026-12-27:
  - Desktop: a question or notice takes the log's place in the top bar, with its buttons. Chat (unread count) and the number watching sit left of the log. Chat opens over the table; drag, close or pop out.
  - Phones: questions cover the teammate tags until answered, Chat stays beside them, and chat is a sheet from the bottom. Share and Export for replays go in the menu.
  - Whose turn: top bar says "Ava's turn", that teammate's tag gets a gold ring, End turn becomes a gray Waiting.
  - Replay buttons sit where the action buttons were. Letters typed in chat must not trigger game shortcuts.

## A very full play area (the owner's stress test, drawn 2026-12-27)

Page "A very full play area: press to play", both layouts at desktop, tablet sideways, tablet upright, phone and iPhone SE.
Test case: Iron Man, 25 cards in play. Allies 4: War Machine, Hawkeye, Vision, Mockingbird. Upgrades 14: Arc Reactor, Mark V Armor, Mark V Helmet, 2 Powered Gauntlets, 2 Rocket Boots, Endurance, 3 Tenacity, Enhanced Physique, Down Time, Deft Focus. Supports 7: Pepper Potts, Stark Tower, The Triskelion, Avengers Tower, Avengers Mansion, Helicarrier, Quincarrier. Also test it against 4 minions and 3 side schemes, and the 13-card case from issue 119.

- The hero, villain, schemes, minions and hand keep their size and place, however full the play area is.
- Order in which things give way: (1) one row of full-size cards while they fit; (2) copies of the same card stack; (3) two rows, Allies and Supports above, Upgrades below; (4) the row scrolls sideways. Cards never go under 120 px tall for Playmat's full cards, or about 90 px for Face-off's picture tiles.
- Each group has a heading with how many cards and how many are ready. Count cards, not stacks. Pressing it opens every card you have in play, large, scrolling up and down, with a Ready only switch.
- A scrolling row says at each end how many cards are out of sight and how many of those are ready. That label is a button that scrolls one page. Keyboard and controller focus scrolls the row by itself.
- A stack with some copies used says "1 ready". Pressing the stack uses a ready copy. Every copy is listed separately on the sheet.
- The sheet covers only your own half: the villain, schemes and minions stay in view on Playmat, and both big portraits and health bars on Face-off. On Face-off phones it covers the minions while open. Choosing a card that needs a target closes the sheet first.
- When the game makes you choose one of your cards (Caught Off Guard) and any choice is out of sight, the sheet opens by itself with only the allowed cards. "See the table" puts it away and leaves a Choose button.
- Before a card out of sight is used or changed by the game, scroll its row to it, so animations never start from an empty spot (not drawn, but needed).
- Phones and upright tablets (steps 5 and 7): allies stay out as tiles (2 by 2 on Face-off). Upgrades and Supports are one tile each, showing a small picture of every card, dark once exhausted, plus the counts. A gold edge means something inside can be used now. Pressing opens the sheet: 3 cards across on phones, 6 on tablets.

## Sounds

Each animation has its own sounds, listed in [animations.md](animations.md). The names, and how to play, add and change one, are in
`packages/client/src/view/animation-sounds.ts` and `packages/client/src/audio/sfx/README.md`.

- Call a sound from the step it belongs to, never from a timer of your own, and stop it when the animation is skipped.
- `scenes/board.ts` already plays `basic-attack`, `basic-thwart` and `card-played` as soon as a command lands. An animation that times
  its own hit must take that over, or the hit is heard twice.

## Schemes on the left or right (Playmat only, drawn 2026-12-27; agreed by the owner the same day, default Left)

From player feedback. Page "Schemes on the left or right: press to play". Pictures: [screens/side](screens/side/).

- A per-layout option of Playmat, "Main and side schemes: Left / Right", in the Table view panel under "Roll out at the start of a game", and in Settings > Display. Default: Left (agreed). Classic and Face-off don't show it.
- Right mirrors the villain's mat only: encounter deck and used pile, minions, villain, side schemes, main scheme in the outer corner. The hero's mat, the hand and the buttons never move.
- Mirror each BLOCK's place, not the order inside it. Minions, the other villains (numbered in the order they act) and environments still read left to right. Attached cards still peek out on the villain's LEFT, because their titles are on their left edge, so the villain moves right by the width of the peek.
- Notes such as "+1 threat each round" stay under their scheme, lined up with its left edge.
- Same rule at every size and with the villain phase panel open. The panel always comes from the right; the schemes then sit beside it. On phones the villain's picture and the encounter piles go left and the schemes go right.
- The option applies straight away, also in the middle of a game or villain phase: each card slides to its new place in about 0.46 s. No slide with reduced motion.
- Anything that aims at a card (attacks, card spotlights, target rings, lesson rings, the setup deal) must read the card's current place, never a fixed side.
- Checked in the drawing at five sizes with 1, 2, 4 and 6 villains and a very full play area: nothing overlaps or leaves the mat. The villain phase panel was checked with one villain only.
