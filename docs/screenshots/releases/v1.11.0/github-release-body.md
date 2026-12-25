## Maximum Effort

@bluefireF5ran sent play notes from nine games, and most of this release answers them (#1655). Tic-Tac-Toe is played on its own 3×3 grid, and Rock, Paper, Scissors puts your card face to face with the top of your deck. Most attachments show as small cards, you see the card a pirate takes from you, and prompts warn you when stopping damage would cost you the ability. Track by Scent and ten more cards still pay off when a scheme advances or refills, and Heavy Cannon, Hyper Thrusters and the Power Stone follow their text. You can pick Cameo's ally while you build the deck, search the cards in Spanish, and see campaign games in your stats. The Account page exports and imports your saves, shows how you sign in, and can move games to another account (#1159). In online rooms, the host can leave Epic again (#1651), every Epic table can play its own turn (#1665), and its host can take over for a player who drops or leaves (#1666). Your own room server can back itself up every day (#1454). On iPhone and iPad, the media download is built to carry on in the background (#1621); it hasn't been tried on a real device yet. Thanks to @bluefireF5ran, and to @GarethMagi (#1651) and firedudeman750 on Discord.

**[Read the full v1.11.0 report on the site ↗](https://champions-digital-game.com/releases/v1.11.0/)**: videos of Tic-Tac-Toe and Rock, Paper, Scissors, the table and the prompts, the rules fixes, Cameo and Spanish search, your account, online rooms and room servers, and who helped.

**[Lee el informe completo en español ↗](https://champions-digital-game.com/releases/v1.11.0/index.es.html)**

![The numbers: 41 changes from one set of play notes, 64 changes in all](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/8f0b741ead609fcc924490aaf9ffdb4aa6e41ddf/docs/screenshots/releases/v1.11.0/v1-11-0-release-01-the-numbers.jpg)

![Break the fourth wall: Rock, Paper, Scissors as a versus scene, Tic-Tac-Toe on its 3×3 grid, and Blackout](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/8f0b741ead609fcc924490aaf9ffdb4aa6e41ddf/docs/screenshots/releases/v1.11.0/v1-11-0-release-02-break-the-fourth-wall.jpg)

![Eyes on the table: attachments as small cards, the card a pirate removes, and the Power Stone on its way to a new holder](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/8f0b741ead609fcc924490aaf9ffdb4aa6e41ddf/docs/screenshots/releases/v1.11.0/v1-11-0-release-03-eyes-on-the-table.jpg)

![Read before you press: a warning when damage is a cost, amounts on target picks, the game log, and the card that won the game](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/8f0b741ead609fcc924490aaf9ffdb4aa6e41ddf/docs/screenshots/releases/v1.11.0/v1-11-0-release-04-read-before-you-press.jpg)

![By the book: a notice when no option is left, and the rules fixes](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/8f0b741ead609fcc924490aaf9ffdb4aa6e41ddf/docs/screenshots/releases/v1.11.0/v1-11-0-release-05-by-the-book.jpg)

![Plan the cameo: picking Cameo's ally, the Showcase, Spanish card search and your stats](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/8f0b741ead609fcc924490aaf9ffdb4aa6e41ddf/docs/screenshots/releases/v1.11.0/v1-11-0-release-06-plan-the-cameo.jpg)

![Your account, your call: importing a save file, ways to sign in and moving games to another account](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/8f0b741ead609fcc924490aaf9ffdb4aa6e41ddf/docs/screenshots/releases/v1.11.0/v1-11-0-release-07-your-account-your-call.jpg)

![Tables, rooms and pockets: an Epic room's second table, room server backups and downloads in the background](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/8f0b741ead609fcc924490aaf9ffdb4aa6e41ddf/docs/screenshots/releases/v1.11.0/v1-11-0-release-08-tables-rooms-and-pockets.jpg)

![Also in v1.11.0: smaller fixes to setup, the deck builder and defending](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/8f0b741ead609fcc924490aaf9ffdb4aa6e41ddf/docs/screenshots/releases/v1.11.0/v1-11-0-release-09-also-in-v1-11-0.jpg)

![Thank you to @bluefireF5ran, @GarethMagi and firedudeman750](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/8f0b741ead609fcc924490aaf9ffdb4aa6e41ddf/docs/screenshots/releases/v1.11.0/v1-11-0-release-10-thank-you.jpg)

![Code shipped since v1.10.0: 26 pull requests, 900 files, 48,774 lines added and 2,775 removed](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/8f0b741ead609fcc924490aaf9ffdb4aa6e41ddf/docs/screenshots/releases/v1.11.0/v1-11-0-release-11-code-shipped.jpg)

---

## [v1.11.0] - 2026-12-26

### Added

- The signed-in Account page can export your data and import a save file beside it: add everything, choose which games, or replace the account's data after a confirm step (#1159)
- The Account page lists the ways you can sign in, and lets you remove one or add Google, Discord or another email (#1159)
- The Account page says how much cloud space your saves use, and what to do when it is nearly full (#1159)
- Move to another account: split saves that two people mixed in one account (#1159)
- Room server admin panel: a Content page where owners see the stored rooms and their sizes, back the rooms up every day or on demand, download a backup, and restore one on this server or another, which first says which rooms it replaces (#1454)
- On iPhone and iPad, the picture and music download carries on while the game is in the background, and picks up what arrived if iOS closed the game (#1621).
- Statistics: a Showcase button on each deck in the Decks tab opens that deck's picture (#1655)
- An ally's attack or thwart that costs no consequential damage shows a green 0, so you remember it is free (#1655)
- Tic-Tac-Toe ('Pool) shows its 3×3 grid: tap a space to choose the resource and where the damage goes, pay from only the cards that can, see the card you used, see three in a line on the grid, and the table and log name the space the damage is on (#1655, thanks @bluefireF5ran)
- Rock, Paper, Scissors ('Pool) plays as a versus scene: the card you chose against the one from the top of your deck, and which one wins (#1655, thanks @bluefireF5ran)
- An attached card such as the Power Stone now flies to its new holder, and the table shows you which card an encounter card such as Space Pirates removed from the game (#1655)
- A prompt that could stop damage paying a cost (Energy Barrier against Focused Rage) now warns that the ability won't resolve unless you take all of it, and doesn't pick the interrupt for you (#1655).
- Target picks say how much damage or threat they are for, such as In Harm's Way's X (#1655).
- Card search in Spanish: it reads the cards' Spanish text, and the search terms work in Spanish too (tipo:aliado, rasgo:vengador, paquete:básica, x:cambies), beside the English ones. The search tags on a card opened from the deck builder are in Spanish as well (#1655).
- Cameo: pick the ally you plan to bring while building the deck. It shows in Deck check and the Showcase, is suggested first when the game asks for it, and is kept when the deck is copied as text. A campaign deck does not keep the plan yet (#1655).
- Settings and a room's house rules can now have Universal Weapon's cost take its damage first, so no encounter card is dealt when any of that damage is prevented (#1655, thanks @bluefireF5ran)
- The v1.11.0 release report has its own page on the site, at /releases/v1.11.0/

### Changed

- The card sound at the end of your turn is now about a second long, so it no longer runs into the villain phase (#1655)
- The stat labels, damage marks and HP bars on the table have rounded corners, following the Card corners setting (#1655)
- Attachments on villains, allies and minions show as small card pictures, and hovering one on an ally or minion opens the card (#1655)
- Mitigated Threat lists cards with an acceleration, amplify, crisis or hazard icon first; every card is still a legal choice (#1655).
- The card search reads the Core Set V2 wording as well as the original, so a card is found by the words on either printing (#1655).
- Settings shows how far a download waiting for Wi-Fi is, with a Cancel button that calls it off (#1621).
- Blackout ('Pool): once you pick a resource type, only the cards that can pay it are offered (#1655, thanks @bluefireF5ran)

### Fixed

- Undoing a failed "use the account's saves" keeps a game you have played since whole, instead of mixing it with the one it replaced (#1159)
- Copy watch link is in the Pause menu right after the mulligan even when the game loads slowly, instead of only after your next move.
- Online rooms: the host can change the game mode again after choosing Epic, from every mode to every other, and players keep their seats and decks where the new mode has room for them (#1651, reported by @GarethMagi)
- Campaign games count toward the stats of the deck each hero started from, or loaded between games. A campaign already under way starts counting once you load the deck again between games, unless its deck is frozen (#1655)
- An encounter card's "against you" ability no longer resolves for a player who was just eliminated, so the Infinity Gauntlet can't leave a minion engaged with a defeated hero.
- After another player defends an attack by Electro or Badoon Engineer, "after it activates against you" now resolves for the defending player.
- A minion that a card puts into play engaged with the player that same card just eliminated now engages the next player clockwise.
- A side scheme's threat bar now drains as you remove threat, even when the scheme took more threat than it was printed with (#1655)
- The game log names cards as they were when each thing happened, says when the Power Stone moves, which card a pirate removes from the game and which support Build Support finds, names the card that prevented damage, and says when a cost was not paid because its damage was prevented (#1655, reported by @bluefireF5ran)
- Cards that ask whether the last threat was removed now go by the removal itself, so they still pay off when the main scheme advances or a side scheme refills: Track by Scent, Fly Over, Creole Charmer, The Thieves Guild, Feline Senses, Impersonation, Electromagnetic Blast, Making an Entrance, Unleash Nova Force, Waylay and Justice Served (#1655, thanks @bluefireF5ran)
- Heavy Cannon deals the villain its 2 damage, and Hyper Thrusters removes the main scheme's 2 threat, as one amount while you control the Milano, so a tough villain takes none of it (#1655, thanks @bluefireF5ran)
- The Power Stone moves only to an attacking hero or villain, no longer to an ally or a minion (#1655, thanks @bluefireF5ran)
- Tic-Tac-Toe and Blackout can no longer be used without a resource that fits an empty space, and ask for that resource before the character or scheme (#1655, thanks @bluefireF5ran)
- Professor X, Talon Line, Nick Fury, Sr., Evasive Maneuvering, The Pericles and Hex Bolt, and other player cards with an option that only gives a status card, no longer offer a character that cannot take it, and say why, with a notice when no option is left; Nerve Strike and Steel Fist ask nothing once their enemy is defeated, and Regenerative Healing, Athletic Conditioning and Adam Warlock cannot be used when they have nothing to heal or discard, nor are Kid Omega and Sister Maggie offered with nothing to spend or discard (#1655, thanks @bluefireF5ran)
- When one ability offers itself for several cards (Flexibility), each option names the card it answers (#1655).
- You can back out of a pick from your own hand, such as H.E.R.B.I.E.'s (#1655).
- A basic attack with additional damage (Take That!) now shows the total in the targeting panel and the attacker picker (#1655).
- The payment bar shows each resource's icon beside what is still left to pay (#1655).
- The Collection (and any scenario area) opens as a pile, newest card first, marked with whose each card is (#1655).
- A card playing by the Balanced house rule says Balanced in Inspect and on hover (#1655).
- With the Core Set V2 cards on, the text beside a card in the deck builder's list view and in Deck check now matches the card shown, and Deck check's card text follows the card language (#1655).
- The deck builder's deck list titles and Sort button follow the card language (#1655).
- Online room games played with a precon count toward that precon's stats and record, past games included, and a deck's record on the Decks screen no longer counts other players' seats (#1655)
- On a tablet held sideways, the deck builder's Filters button no longer draws over the List view button (#1655).
- In an online room, the "Only one option", "no option left" and "not offered" notices open only for the player making the choice; everyone else reads it in the log (#1655)
- In an Epic room, a player at the second table or later can play their own hero: their moves are no longer refused, their hand is face up, and the top bar names the right player (#1665)
- Past Games names the card whose text won the game, such as The Great Escape, instead of saying the villain was defeated, older games included (#1655, reported by @bluefireF5ran)
- A campaign's online room no longer shows house rule switches that did nothing: the run keeps the rules it was started with
- A Competitive room's game now plays by the house rules switched on in its lobby, and setting up a room's table names the room's house rules instead of this device's
- Online rooms: changing two of a room's rules quickly no longer turns the first one back off, and the house rules are fixed while a game is running
- Setting up a game: "The game you'll get" shows every row again, where a scenario with an extra deck or set used to cut the last ones off
- The Game Over screen names the card whose text won the game, Your stats no longer counts a final blow for those wins, and a main scheme's later stage has its Spanish name there (#1655, reported by @bluefireF5ran)
- A tap in the instant a panel over the table redraws is no longer lost, such as on Peek at table or an interrupt's answer (#1655).
- Reloading the page in the middle of an online game no longer saves it with the wrong role or mode: Epic, Competitive and campaign games keep theirs in Past Games and stats (#1670)
- The host of any Epic Multiplayer table, not only the first, can take over a hero whose player dropped or left, give the seat back, and answer that table's change requests. That table's players are told when their own host is away. (#1666)
- The title screen's "cards live" count no longer looks one card short: it leaves out a second Shang-Chi record MarvelCDB lists by mistake and now counts Peni Parker's own card, so it reads 3,967 of 3,967

### Engine

- A removal of threat can read its amount for each scheme (removeThreat perTarget), as damage already could for each target; an ability can ask whether its card can heal a character (canHeal); and a removal reports that it took the last threat under both names, removedLastThreat and lastThreatRemoved; and a choice with no option left is logged as noOptionAvailable (#1655)
- A cost of taking damage is no longer paid when the damage is moved to another character, as by Scarlet Spider (RRG 1.8 "Cost", #1655).
- A player's card removed from the game is open to every player, and the log's record of the move names the card whose ability removed it (#1655)

### Docs

- The contributor and agent instructions now agree on where to look up rules, which FFG rulings count as newer than Rules Reference v1.8, and cleaning commit messages when a commit skips the hooks (reported by @bluefireF5ran). Every pull request now also gets a deep review of its correctness, design and tests, with the findings as inline comments.

### Special thanks

- @bluefireF5ran reported #1653 and #1655.
- @GarethMagi reported #1651 on Discord.
- firedudeman750 reported the title screen's card count on Discord.
