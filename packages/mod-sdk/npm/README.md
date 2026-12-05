# {{name}}

The mod SDK for [Marvel Champions Digital](https://github.com/quincarter/marvel-champions-digital-game) content
packs, version {{version}}: the pack schema, the ability DSL the game's own cards are written in, and the `mc-pack`
tool that validates, builds, tests and imports packs. It carries the game's rules engine, so `mc-pack test` plays
real headless games.

This is a fan-made, non-commercial project. Marvel Champions, its card text, artwork and characters are the property
of Fantasy Flight Games and Marvel.

## Install

```sh
npm install --save-dev {{name}}@{{version}}
```

The SDK is versioned with the game: a pack built with SDK {{version}} runs on app {{version}} and later. Every game
release also carries this package as a tarball, which installs the same way (`npm install --save-dev ./<file>.tgz`).

## A pack's source folder

```
pack.json              id, version, kind, name, authors, description, license, requires.app
cards/                 one card record per file: x.<pack-id>.<nn>[a|b].json
cards/<lang>/          optional card pictures: <card code>.webp
abilities/index.ts     default export: the pack's abilities, written with the DSL
decks/                 optional: one starter deck per file (a hero pack's precon)
printings/             optional: alternate printings of identities the pack does not own, one per file
art/                   images
CREDITS.md             who made the pack and its art
PERMISSION.md          the creator's permission for the store to distribute it
```

`abilities/index.ts` is TypeScript and needs no build step: `mc-pack` loads it directly.

```ts
import { definePackAbilities, heroAction, attackAnEnemy } from "{{name}}";

export default definePackAbilities({
  "x.my-hero.03.big-punch-action": heroAction({ label: "attack" }, attackAnEnemy(6)),
});
```

An ability id is `<card code>.<slug>`. `definePackAbilities` checks every definition and throws on the first problem.

"After you use this card to pay for a card, … once that card is played" is `afterThatCardPlayed(eventTarget, ...effects)`
in a response to `on.youSpendThis({ toPlay })` (or `chosen("paidFor")` in a resource ability's effects): the effects
resolve as that card's own play finishes, before any "after you play" response to it, and not on a card played inside
it. A canceled card still counts as played, so they resolve for it too. `afterNextCardPlayed(you, filter, ...)` is "the
next matching card you play", whichever it is.

"Deal X damage to a character you control → … if a Genius was damaged this way" is
`damageCardsCost(query, n, { bindDamaged: "hit" })`: once the cost's damage has resolved, `chosen("hit")` is each
character that took at least 1 of it (one a tough status card or a prevention saved is left out; the cost is paid
either way) and `varOf("hit.amount")` is the damage taken in all. Read it with `refMatches(chosen("hit"), query,
{ anywhere: true })`, since the damage may have defeated the character. Damage a "deal that damage to … instead"
interrupt moves is still the cost's damage: the character it moves to is in it (and the one it moved off is not),
wherever the replacement writes it (a choice, a sentence, a "then", a loop) and however many times it is moved. A
redirect that binds its own result (`dealDamage(..., { bind })`) fills both.
Damage a separate response deals is not in it. `bindDamaged` is refused on a resource ability and on an additional cost
to play, which have no effects frame for it to be bound on.

"Discard an ally … If no ally was discarded this way" is `discard(target, { bind: "gone" })` (or
`discardFromHand(n, player, { bind })`) and `not(varAtLeast("gone.count"))`. The bind holds only the cards that really
reached a discard pile, so a card an "instead" sent elsewhere is not in it, and one shuffled into a reset deck at once is.
Read the count of a discard aimed at the type you mean, not the bound cards' type: a card is read as it is now, and a
minion treated as an ally in play (Mind Control, Alicia's Figurine) is a minion again once discarded. A defeat
(`defeated: true`) binds nothing and is refused with a `bind`.

## Alternate identity printings

A printing of an identity is more than alternate art: it replaces the **hero face** (any of `faceName`, `atk`, `thw`,
`def`, `handSize`, `traits`, `keywords`, `text`, `abilities`) and may change the identity's `hp` and `subtitle`. The
alter-ego, obligation, nemesis set and the rest of the deck stay the same, and every field a printing leaves out keeps
the main printing's. The player picks one per deck in the deck builder. A printing has its own code under the pack's
prefix: its abilities are scripted under it (`<printing code>.<slug>`) and its hero picture is
`cards/<lang>/<printing code>.webp`.

- **Your own identity:** list them on its card record.

  ```jsonc
  // cards/x.ff-thing.01a.json
  {
    "id": "x.ff-thing.01a",
    "type": "hero_identity",
    // ...the main printing's fields...
    "alternatePrintings": [{ "id": "x.ff-thing.01g", "name": "Guardian", "hero": { "traits": ["GUARDIAN"] } }],
  }
  ```

- **An identity you do not own** (a base-game hero): one file per printing in `printings/`, naming the identity.

  ```jsonc
  // printings/x.ff-future.10f.json
  {
    "identityCardId": "01001a",
    "id": "x.ff-future.10f",
    "name": "Future Foundation",
    "hp": 11,
    "hero": {
      "handSize": 4,
      "traits": ["FUTURE FOUNDATION"],
      "abilities": [{ "id": "x.ff-future.10f.lab-work" }],
      "text": { "printed": "Action: ...", "current": "Action: ..." },
    },
  }
  ```

`mc-pack validate` checks the codes, the names, every field's value and that the named identity is a hero identity of
the base game, a required pack or the pack itself.

## `mc-pack`

```sh
npx mc-pack validate .                 # type-check abilities/ and check the pack; exit 1 with the problems listed
npx mc-pack validate . --allow-unscripted   # pass while only unscripted abilities remain
npx mc-pack build . --out build        # write the built pack, pack.json and <id>-<version>.zip
npx mc-pack test .                     # 3 headless games of each deck against Rhino
npx mc-pack test . --games 10 --scenario klaw
npx mc-pack import-marvelcdb ./community-pack --out ./my-pack --id my-pack
npx mc-pack validate . --with ../other-pack --with ./other-pack-1.0.0.zip   # the packs requires.packs lists
```

Exit codes: 0 success, 1 the pack has a problem, 2 a usage error. Validation lists real problems first and the
abilities that are not scripted yet as their own group.

`validate` type-checks `abilities/` with the TypeScript this package installs (strict mode) and lists each type error
as a problem, at `abilities/<file>:<line>:<col>`: the game runs your abilities without checking their types, so a
type error there is a bug a player would hit. `--skip-typecheck` leaves the check out.

A pack that lists other packs in `pack.json`'s `requires.packs` may use their cards, encounter sets and scenarios.
`validate`, `build` and `test` load each one: from a `--with` pack (repeatable: a pack folder, a built pack folder, a
built `.zip`, or a `.tgz` of a folder), else from the folder `../<id>/` beside your pack, as the mods registry lays
packs out (`packs/<id>/`). A required pack that is in neither place fails the command and says where it looked. The
`test` games install the required packs too, so your decks may hold their cards and your scenarios may recommend their
modular sets. Required packs are not validated here: validate each on its own.

`test` plays each deck in `decks/` with the game's greedy headless player and fails on an engine error, a game that
does not end (stuck), a prompt left open, or a game log that does not replay to the same state.

## Testing one ability

`smokeTestPack` proves a script loads and survives a game; `abilityTest` proves it does what its card says. It builds a
real engine game (one seat, or up to four: "More than one seat") with your pack installed, lets you stage a situation, then runs real commands:

```ts
import { abilityTest } from "{{name}}/testing";

const t = abilityTest(pack); // pack: the built PackInput (assemblePack / buildPack's input); the player phase, hero form
t.giveResources(1); // basic resource cards in the hand, to pay with
const rally = t.hand("02"); // a fresh copy of a pack card by code (or a full id, or a base card "01088")
t.setThreat(t.mainScheme, 5);
expect(t.canPlay(rally)).toBe(true);
t.play(rally).answerAll(); // pays the cheapest way; answerAll answers each prompt (first legal option)
expect(t.threat(t.mainScheme)).toBe(3);
expect(t.zoneKind(rally)).toBe("discard");

// A negative case: wrong form, and the engine's reason.
const u = abilityTest(pack, { form: "alterEgo" });
u.giveResources(1);
expect(u.whyNot(u.hand("02"))?.reason).toBe("wrong_form");
```

- Setup (state surgery; nothing is paid and no enter-play effect runs): `hand`, `deckTop`, `discard`, `inPlay(code, {
  attachTo })`, `encounterTop`, `encounterInPlay` (as revealed: a minion engaged with the player, a side scheme or environment in the
  villain area),
  `giveResources`, `setForm`, `setDamage`, `setThreat`, `setStatus`, `setExhausted`, `setCounter`, `emptyHand`, and
  `update(fn)` for anything else. Options: `deck` / `hero` (a pack precon or hero), `identityPrinting` (an alternate
  printing of the identity, by its code), `scenario`, `seed`, `form`, `keepOpeningHand`, `players` (more seats),
  `extraPacks` (other packs installed alongside).
- Acting (real commands, events collected in `t.events`): `play(card, { pay, attachTo, x, wildAs, costChoices, costSelection, keywordAllocation })`, `useAbility(card, "<code>.<slug>")`,
  `changeForm`, `basicAttack`, `basicThwart`, `basicRecover`, `endTurn` (runs the villain phase to its first prompt),
  `do(command)`. A rejected command throws with the engine's reason; `rejection(command)` returns it instead.
- Prompts: `prompt`, `options()`, `answer(...matchers)` (option id, exact label or a label pattern), `decline()` for an
  optional one, `answerAll(picker?, until?)`.
- Reading: `damage`, `threat`, `statuses`, `counter`, `exhausted`, `hostOf`, `zone` / `zoneKind`, `hands`, `eventsOf`,
  and the engine's `legalActions` as `legal()`, `illegal()`, `canPlay(card)`, `canUse(card, ability)` and
  `whyNot(card, ability?)`, so a test can assert an ability is not offered.

The deck's legality check is off, and the hand starts empty (the opening hand goes back into the deck), so the test
controls exactly what the player holds.

Two things to know when staging:

- `play` and `useAbility` take the cost's picks from the engine's legal example, which picks the fewest it can. For a
  cost that takes several cards ("discard 2 cards", "exhaust X allies"), name the picks yourself:
  `t.play(card, { costChoices })` (or `useAbility(card, ability, pay, { costChoices })`). A card with an X cost takes
  `x`, and a payment's wilds take `wildAs`.
- A "choose one" with only one legal option resolves it without a prompt, so there is nothing to `answer`.
- Titles match exactly, case included: a subtitle typed in capitals as the card prints it ("SUE STORM") never
  matches `titled("Sue Storm")`, and `validatePack` refuses one.
- The DSL predicate `inPlay(name)` (and any `{ name }` query) matches a card's printed name only, never its
  subtitle: an identity is found by its hero or alter-ego name, and a subtitle in the string matches nothing.
- `endTurn` readies the player's cards at the end of the turn before the villain phase. State set before it
  (`setExhausted` most of all) is undone, so set it at the villain phase's first prompt, after `endTurn` returns.

### More than one seat

`players` seats p2 to p4 (up to 4 seats in all), each found as the first seat is (`deck`, `hero`, `identityPrinting`,
`form`); a seat with no `deck` or `hero` gets the first Core precon whose hero no other seat plays, since the table
cannot seat the same unique hero twice. Every seat's hand starts empty and its deck legality is off. `t.as(seat)` (a
player id, `"p2"`, or a seat number, `2`) is the same test acting as that seat: its setup goes to that seat's hand, deck
and play area (`encounterInPlay` engages a minion with it) and its commands are sent as that player. Both handles share
one state, so `t` sees what `t.as("p2")` did.

```ts
const t = abilityTest(pack, { players: [{ deck: "core-iron-man-aggression" }] });
const p2 = t.as("p2");
const minion = p2.encounterInPlay("01101"); // engaged with p2
const support = p2.inPlay("05"); // a pack card in play under p2's control
p2.giveResources(1);
p2.play(p2.hand("02")).answerAll(); // an Action event, by request on p1's turn; its prompts are p2's
t.endTurn(); // p1's turn ends, p2's begins (t.activePlayer is "p2")
p2.endTurn().answerAll(); // the villain phase: the minion attacks p2
```

- `t.players` lists the seats, `t.identityOf(seat)` reads one's identity (`t.identity` stays p1's), and
  `t.activePlayer` is whose turn it is.
- `answer`, `decline` and `answerAll` answer the open prompt whichever seat it belongs to.
- `endTurn` ends the acting seat's turn, and the engine takes it only from the player whose turn it is. The next seat
  then takes its turn; the last seat's `endTurn` runs the villain phase, and the first player token passes on at the
  end of the round, so round 2 starts with p2's turn.
- Only Action abilities and Action events can be used on another player's turn (by request); anything else waits for
  that seat's own turn.

### Heroes from other packs

`extraPacks` installs other packs alongside the one under test: their cards, decks, abilities and printings join the
game, so a seat may play a hero or deck from any of them, in any seat. Name another pack's hero or card by its full id
(`x.<pack>.<code>`); a bare code is the tested pack's. It is also how a pack's `requires.packs` are provided: list
them here (they are not checked against `requires.packs`; a card no listed pack holds is refused as unknown).

```ts
const t = abilityTest(pack, { extraPacks: [otherPack], players: [{ hero: "x.other-pack.01a", form: "alterEgo" }] });
const theirs = t.as("p2").hand("x.other-pack.02");
```

## Entry points

- `{{name}}`: the DSL builders, `definePackAbilities`, `validatePack`, `splitIssues`, `cardPoolWithPack`,
  `gameDepsWithPack`, `packObligation`.
- `{{name}}/build`: `buildPack`, `loadPackSource`, `assemblePack`, `zipPack` (Node).
- `{{name}}/testing`: `smokeTestPack`, the headless driver `playToOutcome`, and `abilityTest`, a targeted test of one
  ability (below), for a pack's own tests (Node).
- `{{name}}/import`: `importMarvelCdbPack` (Node).

## License

AGPL-3.0-or-later, like the game. A pack's own data and art are under the pack's own license.
