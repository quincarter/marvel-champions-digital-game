## The First Family Moves In

v1.4.0 built the Baxter Building, and now the Fantastic Four live there: the batch 3 packs are in the Mod Store, ten heroes, the five scenario Fantastic Four campaign and its player cards, curated by @bluefireF5ran and designed by DesignHacker, Odysseus, Estwald and AquaTama. The store learned box sets, Install all and picking packs to install together (#1274), a My packs switch shows only what you have unlocked, and Free picks lets you open the game in your own order (#1302). On the table, a cost an interrupt stops is no longer treated as paid (#1235, #1293, #1296), Sinister Six says why threat stays on a scheme (#1295, #1298), and a defeated villain's When Defeated resolves before it leaves play. Git Gud and The Merc with the Mouth read each online player's own facts. Thanks to @zackburnley (#1265, #1278, #1281, #1299, #1300, #1310, #1314, #1327), @FirePenguin17 (#1251, #1253, #1262, #1270, #1277, #1289, #1291), @frostysnow (#1264, #1293, #1295, #1297, #1298), @VladsEpitaph (#1274) and @ZanVanSer (#1302) for their reports.

**[Read the full v1.5.0 report on the site ↗](https://champions-digital-game.com/releases/v1.5.0/)**: batch 3 and the smarter Mod Store, My packs and Free picks, unpaid costs, Sinister Six, Deadpool online, your reports, and who helped.

**[Lee el informe completo en español ↗](https://champions-digital-game.com/releases/v1.5.0/index.es.html)**

![The numbers: 17 batch 3 packs in the Mod Store, 22 reports answered and 5 reporters](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/a7fb9422048b1f92857969402036ebaee186cb12/docs/screenshots/releases/v1.5.0/v1-5-0-release-01-the-numbers.jpg)

![The First Family moves in: the batch 3 packs on the website's Mod Store tab, picking packs to install together, a box set banner and what the Mod Store learned](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/a7fb9422048b1f92857969402036ebaee186cb12/docs/screenshots/releases/v1.5.0/v1-5-0-release-02-the-first-family-moves-in.jpg)

![My packs and Free picks: the deck builder showing only the heroes you have, and opening the game in your own order](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/a7fb9422048b1f92857969402036ebaee186cb12/docs/screenshots/releases/v1.5.0/v1-5-0-release-03-my-packs-and-free-picks.jpg)

![When a cost doesn't get paid: the payment shortfall prompt after Grim Resolve's damage was prevented, and what changes](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/a7fb9422048b1f92857969402036ebaee186cb12/docs/screenshots/releases/v1.5.0/v1-5-0-release-04-when-a-cost-doesn-t-get-paid.jpg)

![Sinister Six says why: the Thwart button and the log explain Team Leader and Taunting Presence, and the villain defeat timing and Frostbite fixes](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/a7fb9422048b1f92857969402036ebaee186cb12/docs/screenshots/releases/v1.5.0/v1-5-0-release-05-sinister-six-says-why.jpg)

![Deadpool, online: Git Gud and The Merc with the Mouth read each online player's own facts](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/a7fb9422048b1f92857969402036ebaee186cb12/docs/screenshots/releases/v1.5.0/v1-5-0-release-06-deadpool-online.jpg)

![You asked, we fixed: every environment on a phone, Work-Life Balance, Strategy Session, modular set names, side scheme threat, target statuses, Jessica Drew, interrupt counters and more](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/a7fb9422048b1f92857969402036ebaee186cb12/docs/screenshots/releases/v1.5.0/v1-5-0-release-07-you-asked-we-fixed.jpg)

![Also in v1.5.0: mod SDK and template upkeep, faster CI and this report](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/a7fb9422048b1f92857969402036ebaee186cb12/docs/screenshots/releases/v1.5.0/v1-5-0-release-08-also-in-v1-5-0.jpg)

![Thank you to @zackburnley, @FirePenguin17, @frostysnow, @VladsEpitaph, @ZanVanSer and @bluefireF5ran](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/a7fb9422048b1f92857969402036ebaee186cb12/docs/screenshots/releases/v1.5.0/v1-5-0-release-09-thank-you.jpg)

![Code shipped since v1.4.1: 41 pull requests, 549 files, 35,237 lines added and 1,953 removed](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/a7fb9422048b1f92857969402036ebaee186cb12/docs/screenshots/releases/v1.5.0/v1-5-0-release-10-code-shipped.jpg)

---

## [v1.5.0] - 2026-12-08

### Added

- Mod Store box sets: a pack can include other packs (includes.packs), and one Install fetches every pack it needs or includes, so a campaign box brings its heroes and scenarios along; any pack's Install also fetches the packs it requires.
- The landing page's Mod Store section has a Batch 3 tab, The First Family, shown first with its poster, its numbers and bluefireF5ran's credit; each batch lists its packs on shelves (hero packs, the Fantastic Four campaign led by its box art in play order, player cards), and the batch 2 packs the store now lists sit under Batch 2 again
- The Mod Store's All and Scenarios tabs feature a box set as a banner above the packs
- The villain phase's interrupt window shows how many counters each card in play holds, so you can tell which Energy Barrier is on its last use (#1262).
- The Saga shows a box set the player has only part of (one scenario of a campaign box) as an incomplete volume whose button opens the box in the Mod Store
- A pack scenario played on its own opens on the comic pages its installed campaign shows before that issue.
- Mod Store: Install all installs every pack the list shows that isn't installed, and Select lets you pick packs and install them together (#1274).
- Mod SDK: a pack campaign's story can carry its words in Spanish (story.translations), read in the player's language with English for anything left out (#1275)
- A My packs switch shows only what you have unlocked in Decks & Collection, Scenario select, Take your seats and the deck builder (its Locked packs and Locked heroes toggles), and Settings ▸ Unlocks has a new Free picks mode to open campaigns, heroes and scenarios yourself without spending points (#1302)
- The v1.5.0 release report has its own page on the site, at /releases/v1.5.0/

### Changed

- Pull request previews (Windows, macOS, Linux, Android, iOS) build once when their label is added, not again on every push; re-add the label to refresh one
- CI skips the unit tests on pull requests that change only docs, Markdown or .claude/, and Release on Merge runs the tests only before tagging a release, since CI already tests every push to main
- CI's unit-test planner has its own tests, so a docs folder the packages read can't fall into the docs-only skip unnoticed
- CI's test-planner guard also catches docs a package reads by a path from the repository root

### Fixed

- Shoulder Cannon no longer offers to ready itself when War Machine has no ammo counters left (#1264).
- The mulligan note on the setup screen now says the discarded cards stay in your discard pile, as the rules say, instead of being shuffled back in (#1270).
- On a tablet held sideways the mulligan screen shows each opening hand's card pictures, not only their names and costs (#1265).
- A basic attack's or an ability's target picker now shows each enemy's Tough, Stunned, Confused and Exposed statuses on its tiles, as choice sheets do (#1277, reported by @FirePenguin17).
- Mod SDK: `mc-pack validate` rejects a main or side scheme picture stored on its side (taller than wide), which drew the scheme as a portrait card (#1278)
- Wolverine's precon shows the basic Colossus ally's picture instead of Magik's Colossus, and Ironheart's Agent 13 shows its own picture instead of Captain America's (#1281).
- Packs built with mod SDK 1.3.0 or earlier that use a while or when condition (Mephisto, Yondu, Sentinel, Punisher and others) load again instead of asking for an app update (#1259).
- Defend picker: a defender whose cost line wraps (Spider-Man 2099) no longer pushes "Defeated at" off its card, and No defense says "Already exhausted." for a hero who already exhausted instead of "Stays ready." (#1251, #1253)
- Player stats, achievements and the round debrief no longer count a card whose play was abandoned because an interrupt left its cost unpaid (#1235).
- Spanish players now see a custom campaign's own fallback story lines and a pack's Mod Store page (Install, Remove, progress, errors, credits) in Spanish.
- The Improved Thwart Upgrade shows its own picture with its Response, not the Basic Thwart Upgrade's (#1291).
- Jessica Drew can look at the top card of any deck: Red Skull's side-scheme deck, other scenario decks and identity decks too, not only the encounter deck and player decks (#1289).
- A defense's additional cost paid with a resource ability whose own cost fails (Grim Resolve with its damage prevented) now asks the defending player to cover the shortfall; if it is not covered, the character does not defend (it stays exhausted) and another character may defend instead (#1296).
- Strategy Session pays a mental resource, as printed, instead of energy (#1300)
- Iceman's Frostbite returns to set aside when its villain is defeated or set aside, so Freeze! keeps working in Sinister Six (#1297)
- Paying a response with only a take-damage resource ability (Symbiotic Bond for Excelsior) no longer leaves the payment stuck at "Pay 1 more" (#1293)
- Sinister Six: the log, the Thwart button and the villain's panel now say when Team Leader's crisis icon or Taunting Presence keeps threat on a scheme, so Vulture's When Defeated, Agent 13 and a thwart that find no scheme say why (#1295, #1298, reported by @frostysnow).
- Git Gud in an online room checks each player's own previous game, read from their own device, instead of the host's for every seat
- The Merc with the Mouth in an online room counts a chat message you sent during the player phase as talking, so you are only asked when you sent none
- Together stats credit a joint play's final payers, including a shortfall cover's, and drop a player whose resource ability failed (#1235)
- Phone held upright: the Enemies tab now shows every environment, however many are in play (Mole Man on Standard III starts with six): when they don't fit in rows, they sit in one row that scrolls sideways, instead of rows cut off past the tab's foot (#1310).
- Together stats credit a teammate who covers a payment shortfall with a resource ability in play (#1235)
- The #1251 defend picker e2e spec replays its game again since Jessica Drew asks which deck to look at (#1294)
- CI runs the client's tests again when a pull request changes the Rules Reference or rulings under docs/rules or docs/rulings
- Set up the table: a modular set's card picture no longer covers the start of its name and count in the Recommended and Extras rows (#1299, reported by @zackburnley).
- Work-Life Balance lets you pick which card to discard when you change form, instead of discarding one for you (#1314)
- The #1251 defend picker e2e spec names a refused replay command instead of timing out
- The Merc with the Mouth tells apart two chat lines with the same words sent in the same moment.
- A player side scheme's threat shows on its tile when an effect asks which scheme to thwart (Lay Down the Law and others)
- Filters-button e2e spec on Scenario select skips the My packs chip, which is dimmed with every pack unlocked

### Engine

- Legality of a cost with each player discarding beside a resource cost now finds every payable discard pick, and offers the action unverified rather than hiding it when its search is cut short (#1242).
- A status card given as a cost that an interrupt replaces now stops the form change, basic power or attack it paid for; a basic attack's additional costs are paid before the attack starts, and a stunned or confused character keeps the status when the cost fails (#1235).
- Legal actions list which targets, seats, branches, helpers and X values pay together, and the board offers only those, so it no longer offers a pairing the engine then refuses (#1242).
- An enemy whose additional cost to attack an "(attack)" ability can't pay is skipped while the rest of the ability goes on, damage taken as a form-change cost that is prevented stops the change, and an eliminated player no longer flips form (#1235).
- Status cards given by several costs in one payment are checked for room together, and an interrupt or response event's additional cost to play is now priced and paid when it is played in a window (#1235).
- A resource ability whose own cost fails mid-payment no longer generates its resources; the player may cover the shortfall from other sources or the card is not played (#1235).
- A divided basic attack whose additional cost to attack one enemy goes unpaid skips only that enemy's share; the others resolve from the final ATK and the skipped damage is not redistributed (#1235).
- Each player's discard from hand now works as a play cost reduction's, form change's, additional attack's and basic power's cost, and beside a discard at random, which draws from what the picks leave; the random payer can't pick away the cards the draw needs (#1235).
- A resource ability whose own cost fails now adds nothing to the payment: its extra effects don't resolve, it no longer counts toward keyword-only payments or 'when resources are generated' responses such as M.O.R.B.I.U.S., and the cards and abilities that paid are re-read once the shortfall is covered.
- A limited resource ability whose cost was prevented no longer uses up its limit, so it can be used again in the same period (#1235)
- A defeated villain stays in play with its attachments until its When Defeated abilities resolve (RRG 1.8 pp. 8, 48): Taunting Presence now stops a Sinister Six villain's When Defeated from removing threat from Light at the End

### Docs

- The registry's SDK bump pull request now regenerates the mod DSL builder index for the new SDK, so its script tests pass without a hand fix (#1257).
- The Merc with the Mouth online: a chat line from a device that holds several seats counts as talking for each of them, now recorded as the owner's call and covered by tests (#1320).

### Special thanks

- @FirePenguin17 reported #1251, #1253, #1262, #1270, #1277, #1289 and #1291.
- @frostysnow reported #1264, #1293, #1295, #1297 and #1298.
- @VladsEpitaph reported #1274.
- @zackburnley reported #1265, #1278, #1281, #1299, #1300, #1310, #1314 and #1327.
- @ZanVanSer reported #1302.
