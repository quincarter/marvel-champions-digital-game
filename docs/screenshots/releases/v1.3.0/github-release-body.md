## Lighter Than Vibranium

Every menu, setup and campaign screen is now its own page with its own address, and the game stops drawing frames while you read one, so a menu nobody is touching costs 96% fewer frames (#1076). On the table, @bluefireF5ran's long play notes became about 60 changes: damage interrupts say what they prevent, Guard warns you before you pay, Black Cat shows what she discarded, and house rules and mods get their own settings (#1135). Campaigns can also load a saved deck between scenarios (#1150). Thanks also to @FirePenguin17 (#1110, #1114, #1137, #1156), @milanga (#1157), @kitk007 for the long-press peek (#1117), @kirangp for the iPhone 17 Pro report (#1085), @andy-xxvii27 for Molecular Decay (#1098), and kitkat (#1104) and LordSkrSkr (#1150) on Discord.

**[Read the full v1.3.0 report on the site ↗](https://champions-digital-game.com/releases/v1.3.0/)**: the menus as pages and what we measured, the play notes answered, house rules, mods and campaigns, phones and tablets, and who helped.

**[Lee el informe completo en español ↗](https://champions-digital-game.com/releases/v1.3.0/index.es.html)**

![The numbers: 96% fewer frames on an idle menu, 60 changes from one report's play notes and 8 reporters](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/ec0b8cf1eb20cf13fe302abcaafe2e9fc0f317f7/docs/screenshots/releases/v1.3.0/v1-3-0-release-01-the-numbers.jpg)

![Every menu is its own page: the Saga and a campaign cover as routed pages, on desktop and an iPhone SE, and what it buys and costs](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/ec0b8cf1eb20cf13fe302abcaafe2e9fc0f317f7/docs/screenshots/releases/v1.3.0/v1-3-0-release-02-every-menu-is-its-own-page.jpg)

![Play notes, answered: damage interrupts that say what they prevent, the Guard warning, Black Cat's strip, scheme counters and About this card](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/ec0b8cf1eb20cf13fe302abcaafe2e9fc0f317f7/docs/screenshots/releases/v1.3.0/v1-3-0-release-03-play-notes-answered.jpg)

![House rules, mods and campaigns: Extra modular sets on Set the table, house rules picked when you sign a campaign's roster, and loading a saved deck between scenarios](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/ec0b8cf1eb20cf13fe302abcaafe2e9fc0f317f7/docs/screenshots/releases/v1.3.0/v1-3-0-release-04-house-rules-mods-and-campaigns.jpg)

![Phones and tablets: Peek while held, the iOS fixes, the team bubble on Take your seats and the iPhone card view](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/ec0b8cf1eb20cf13fe302abcaafe2e9fc0f317f7/docs/screenshots/releases/v1.3.0/v1-3-0-release-05-phones-and-tablets.jpg)

![You asked, we fixed: the Windows updater, Zola's Tech, Uncertain Loyalties, Superhuman Agility, Molecular Decay, the card hover and the Your deck list](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/ec0b8cf1eb20cf13fe302abcaafe2e9fc0f317f7/docs/screenshots/releases/v1.3.0/v1-3-0-release-06-you-asked-we-fixed.jpg)

![Also in v1.3.0: smaller fixes, the menu benchmark, the docs and this report](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/ec0b8cf1eb20cf13fe302abcaafe2e9fc0f317f7/docs/screenshots/releases/v1.3.0/v1-3-0-release-07-also-in-v1-3-0.jpg)

![Thank you to @bluefireF5ran, @FirePenguin17, @kitk007, @kirangp, @andy-xxvii27, @milanga, kitkat and LordSkrSkr](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/ec0b8cf1eb20cf13fe302abcaafe2e9fc0f317f7/docs/screenshots/releases/v1.3.0/v1-3-0-release-08-thank-you.jpg)

![Code shipped since v1.2.0: 35 pull requests, 1,306 files, 76,478 lines added and 13,586 removed](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/ec0b8cf1eb20cf13fe302abcaafe2e9fc0f317f7/docs/screenshots/releases/v1.3.0/v1-3-0-release-09-code-shipped.jpg)

---

## [v1.3.0] - 2026-12-03

### Added

- Every screen has its own address (/decks, /decks/builder, /table, ...), kept in step as you move, and opening a screen's address starts that screen.
- Signal stores (shared/stores): TC39 signals, a persistent signal over IndexedDB, and the Title state as a scene-free signal store.
- Settings ▸ Cards ▸ Long press on a card: on a phone or tablet, choose Peek while held to see a table card enlarged above your finger while you hold it, and put it away by lifting your finger, instead of opening Inspect (#1117).
- A loader with the line 'Assembling the cards…' (in Spanish too) shows from the very first frame while the game starts, in place of a black screen.
- Custom (Mod Store) scenarios can take Extra modular sets, such as Longshot (#1135)
- Before you pay for an attack while a Guard minion engaged with you keeps you off the villain, the game now warns you once per Guard minion (#1135)
- Inspect from the deck builder has an About this card box: search tags, the cards it is often played with, and copies in this deck (#1135)
- After a card discards the top of your deck and puts some into your hand (Black Cat), a short strip shows what was discarded and what went to hand; tap it away (#1135)
- Identical cards a choice offers, such as two Backflips in hand, show as one tile with a ×2 count (#1135)
- A damage interrupt's option shows what it prevents, measured by the damage you would take: green and "prevents all", yellow "prevents 2 of 3", grey "prevents 0 of 3" (#1135)
- A Random hero draws from setting (Any, Precons, Your decks) for the Random button on Take your seats; Any keeps the current behavior (#1135)
- Deck builder: a card that brings linked cards into the game names them in the pool list, and Inspect shows them as chips you can open or hover (#1135)
- Your stats: card lists get a Show more button that opens a chart of the whole list (#1135)
- Settings: a "House rules on by default" switch for each installed house rule turns it on in every new game's setup; you can still change it per game (#1135)
- Campaigns: pick house rules when you sign the roster; they stay locked for the whole campaign, and the cover and Briefing show them. Older campaign saves load as before, with none (#1135)
- A "Mod settings" tab under Extras lists each installed mod's own switches and choices, saved on this device, and mods can read them (#1135)
- Campaigns: Load a deck between scenarios replaces a seat's deck with one of your saved decks or a precon for the same hero, keeping its campaign cards (#1150).
- The v1.3.0 release report has its own page on the site, at /releases/v1.3.0/

### Changed

- The page is a Lit app shell with a router; navigation looks the same, and Back still steps back as Escape does.
- Phaser's frame loop now sleeps while only menu screens are up and wakes on any input, which cuts idle battery use and heat on phones.
- Shared replay, watch and device-sync links are built on the site root, so they no longer carry the screen you were on.
- The Title screen now rests when idle, so the frame loop can sleep on it like on Decks.
- Choose a scenario folds its product chips behind a Filters toggle and Take your seats collapses its seats into a team bubble of avatars that opens to the seat cards, on tablet and desktop
- The deck builder is a routed page of the app shell over a signal store, with the same look and controller behaviour
- Decks and Collection is a routed page of the app shell over a signal store, with the same look and controller behaviour
- Play online, the room lobby and the room deck picker are routed pages of the app shell over signal stores, with the same look and controller behaviour
- Choose a scenario is a routed page drawn without the game canvas, with the same look, controller walk and card hover as before
- Take your seats is a routed page drawn without the game canvas, its deck checks run in the pool worker, and a held Y still zooms a card on the routed setup pages
- Set up the table is a routed page drawn without the game canvas, with the same look, controller walk, hold Y zoom and card hover as before
- The Trophy Room is a routed page drawn without the game canvas, with the same look, controller walk and achievement sheet as before
- Past games is a routed page drawn without the game canvas, with the same look, controller walk and card hover as before
- The Mod Store is a routed page drawn without the game canvas, with the same screens, controls and card hover on packs not installed yet
- Your stats is a routed page drawn without the game canvas, with its wallpaper in the page; over Settings or Pause it still opens as an overlay
- Extras is a routed page drawn without the game canvas, with the same tabs, player, viewer and card hover as before
- How to play is a routed page drawn without the game canvas, and the round debrief's Replay a lesson now leaves the tutorial game for it
- The campaign screens (the Saga, Cover, Roster, Briefing, Market, Aftermath, Run, Issue, Dossier, Rewind, Finale and the deck screens) are routed pages of the app shell, with the same look and controls.
- The log says when a minion attacks because of Quickstrike: "Berserk Mutate attacks you (Quickstrike)." (#1135)
- The divide sheet says when threat placed on a scheme is more than it holds and would be wasted (Gunboat Diplomacy), and shows each scheme's real threat (#1135)
- A card in play that shares its name with another, like Otto Octavius's Spider-Man ally beside the Spider-Man hero, is named with its subtitle in pickers and the log: "Spider-Man (Otto Octavius)" (#1135).
- A target you must pick, with only one legal choice, is picked for you (#1135)
- A character's corner badge shows a stacked status with its count: Exposed as "E4", two tough statuses as "T2" (#1135)
- A pick that gives a tough status (Seven Rings of Raggadorr, Defensive Formation) marks characters that already have one (#1135)
- The attack preview says when a card sends the damage elsewhere, e.g. "Photographic Reflexes: this damage is dealt to Maria Hill instead." (#1135)
- Warn before Hercules exhausts while Protect Humanity and an ally are in play, since an exhausted Hercules can't defend the villain's attack and keeps the labor counter (#1135)
- Inspect says "Hero form only" on a Hero Resource such as Web-Shooter while you are in alter-ego form (#1135)
- The payment bar shows the counter change when a resource is paid by removing counters, e.g. "Web-Shooter 2 → 1" (#1135)
- Resource types show as the Champions resource icons instead of P / M / E / W letters in the hand, the deck-top strip, Inspect and card faces without a scan (#1135)
- Deck builder: the pool card's cost badge sits over the printed cost, the Then sort key is hidden under Name and Match, and Type sorts by the label shown (#1135)
- A scheme's counters (Zola's test counters and any other kind) show as their own strips on its row, and acceleration tokens as an ACCELERATION TOKENS ×N strip (#1135)
- A ready ability with a limit says so on the board ("once per round"), so an unused Rechannel stands out (#1135)
- A bonus that depends on a trait shows what the trait adds, such as Captain Marvel's Helmet "+1 DEF from Aerial" (#1135)
- Table setup marks Extra modular sets with an EXTRA tag and edge and leaves them out of the modular count (#1135)
- A game with one extra modular set (the house rule) still counts toward the global stats; two or more leave it out, and 1-2 card sets like Longshot never count as an extra (#1135)
- The loading screen shuffles Marvel card backs, blue player backs and orange encounter backs, and shows one of a hundred loading lines in English or Spanish, changing every few seconds.
- Tapping UNDER n on a card with several cards under it (Hulk's Don't Make Me Angry!, Silk) opens a pile chooser to pick from; facedown cards stay hidden (#1135)

### Fixed

- The iOS app sets up the iPhone's safe area before its first layout, aimed at New game's button being cut off below the screen on an iPhone 17 Pro; and its music and sounds now play with the silent switch on while a song is playing (issue #1085, reported by @kirangp).
- The game-over screen reads in Spanish.
- The deck builder's Your deck list reads in paper on its ink panel
- On an iPhone, the card view's buttons no longer close it or press End turn on the board under it: a tap on a panel stays on that panel, and Safari's after-touch mouse events are ignored (#1104, reported by kitkat).
- The download page offers the Android app to an Android tablet whose browser is in desktop mode, such as a Galaxy Tab, instead of the Linux download.
- The iOS app no longer launches zoomed in and cut off at the right and bottom until the render resolution is changed (#1112)
- The deck builder's "Your deck" list shows its card names, copies and group headings again on the wide layout, where they were dark text on the dark panel (#1114).
- When a hero is defeated, the log no longer lists every card of their deck as "discarded from the top of their deck", which read as the last card revealed (Channeling Trance in Ebony Maw) milling the deck. The "out of the game" line now says the hand, deck and discard pile went with them.
- On the Decks screen, the Import / Export buttons no longer cover the MarvelCDB link field in a desktop window, and on a phone held sideways the deck list scrolls so the opened field and its Import button stay in reach.
- Issue reports from the app carry Layout lines (the page, the game box, the canvas and the game's own sizes at the first screen and at the report) to track down the iOS bottom cutoff (#1112)
- What Doesn't Kill Me no longer says "Can't afford" when your hero has fewer than 2 damage to heal: it says "nothing to heal". Other costs that aren't resources (taking damage, removing counters or threat) get their own tags too.
- Molecular Decay now shows the cards it discarded, with their boost icons, when Chaos Control or Scarlet Witch's Crest is offered, so you can decide before using them. The interrupt sheet names the card being counted.
- A long hand tag ("nothing to heal") stays on one line when a slightly smaller size fits, and the focus ring no longer hides a hand card's tag on phones (#1126)
- The card hover picture on New Game and the seat picker no longer flashes while the mouse moves over a card (#1110)
- On the routed pages, B closing the report dialog or the language menu no longer also leaves the page, and Up from the top reaches the dark mode button again where it floats alone
- Enter on a focused card in Your stats opens it in Inspect again
- On Windows, "Quit and install" no longer fails with "the installer stopped with code 2": the updater waits until Windows lets go of the game's exe before installing, and tries once more if the installer still finds it in use (#1135).
- The round debrief recognizes a custom ally you played and blocked with (#1135)
- The "Cards that can't be played" sheet now lists custom and mod cards that clash with a seated hero (#1135)
- The Rules reference's card list and glossary include a custom scenario's own cards and sets (#1135)
- Choices name a main scheme by its current stage and a flipped card by the face that is up, as the log does, instead of the card's first face (#1135)
- Your stats: Hide hero cards no longer leaves a gap in a card list; the next cards fill in (#1135)
- The music player's volume row sits on one line again beside Pause, with the - and + buttons either side of the slider.
- On a phone, a campaign cover's long box chip (a run's house rules or Balanced) no longer sits across the Back button; it shortens to the box code (#1135)
- Your stats: the Show more chart clears the theme button on phones and fades its last row so it reads as scrollable (#1135)
- Inspect: the chips on the dark Rules panel read in light theme, and hovering a linked-card chip shows the card instead of an empty frame (#1135)
- Damage prompt: with a phone held sideways the grouped cards draw as one row instead of an error, and the 'prevents' note sits inside the card tile (#1135)
- Phones and tablets: the Threat tab's scheme rows show the counter strips too, joined onto one line where space is short (#1135)
- The deck builder's list rows show the copy count larger and clear of the - button.
- Hero panel: new notes no longer push attachments onto the hero picture; extra attachments fold into an "N attached" row that opens them, flagged when one must be used (#1135)
- A single-target pick is auto-answered again after Undo reuses its prompt, the Guard warning names cards by their current face, and the wasted-threat note is in Spanish too (#1135)
- A pop-up still loading when you leave the title screen no longer appears over the next screen.
- Deleting, duplicating, adding or importing decks quickly, or a deck list that fails to reload after a save, no longer brings a deleted deck back or hides a new copy.
- Starting the tutorial while another game is opening no longer lets the older start drive or label the newer game.
- Take your seats and Deal it out no longer get stuck on Checking or a dimmed Deal button when the background worker or the game start fails.
- A campaign deck edit now only counts as handed over once the deck editor has opened.
- Leaving How to play while a lesson loads no longer starts it over the next page, and a replay that fails to open in Past games no longer freezes the list's layout.
- The card hover popover waits for the card's picture and opens on the whole card, rather than on an empty box that the picture then pops into (#1138).
- A target picked for you no longer gets sent twice when the game refuses it, and isn't picked while you're leaving the table or the villain phase is showing (#1135)
- A long deck discard no longer runs off a phone screen: the strip shows what fits and a "+N more" tile opens the whole pile, and the deck builder's "often played with" counts only cards played in the same game (#1135)
- A campaign deck edit can no longer swap a house-rule or hero pack the campaign locked at signing for a newer installed version with different cards (#1135)
- Spider-Woman's obligation, Uncertain Loyalties, now offers the flip to alter-ego form when it is revealed, as the printed card says (#1137).
- When a hero has more attachments than the panel shows, the count row leads with "must use" for an owed Forced Action so it is never clipped (#1135)
- The "+N more" tile on a long deck discard opens every card of it with the ones that went to hand tagged "To hand", counts only cards the strip doesn't show, and is left out when nothing is hidden (#1135)
- Damage-interrupt tiles say how much they prevent for indirect damage and Giant Wasp's divided attack too, and show nothing rather than a wrong figure when the result can't be measured (#1135)
- E2e: the Hulk and Sentinel Mod Store play specs pass again: the Hulk spec searches for and unlocks the precon's official hero, and the deal helper picks as many cards as a setup decision asks for (#1140).
- A very long discard no longer crashes the board, and the discard strip's tile opens the full list whenever a row is cut short, showing "View all" when only returned-to-hand marks are hidden (#1135)
- A page left open from an earlier version no longer stops at "The game did not start. Reached: page": the game reloads itself once to pick up the current version, and the report names any file that failed to load (#1145).
- The damage interrupt's "prevents X of Y" label no longer reads a later forced interrupt's separate hit on the same character as the original damage (#1135)
- Inspect shows the card's picture again when opened from Decks & Collection and the campaign screens, instead of the page behind it (#1148).
- Hovering a card in Rules or another panel opened over a menu page shows the card popover again, not a hole onto the page behind (#1149).
- E2e: specs that failed only in the full pre-push run now wait for the Title page itself, re-press an End turn lost under load, and decline Night Thrasher's Drop In before ending the turn (#1154).
- Spider-Woman's Superhuman Agility now goes off when she plays an aspect player side scheme such as Call for Backup, and Jessica Drew's Apartment can find aspect resources such as The Power of Leadership (#1156).

### Engine

- The `cardMoved` event carries an optional `why`, set to `{ kind: "playerEliminated" }` on every move of an eliminated player's cleanup, so the log tells that cleanup from a mill by the move itself (#1118).
- A divided basic attack (Giant Wasp) opens "after you attack" windows once for the whole attack; windows naming the attacked enemy or reading that enemy's result (defeat, damage) still open per enemy, and Cap's Shield follows a later share (#1135)
- A stat modifier now also carries the ability it comes from and its unresolved amount, for the board to explain it (#1135)
- A divided basic attack (Giant Wasp) opens its after-attack responses and Retaliate once, after every share's damage, and an elimination mid-attack ends the whole attack (#1135)
- A divided basic attack deals every share's damage at the same time, so no enemy it damages is defeated, and no When Defeated or after-defeat ability resolves, until all of its damage is placed (#1135)
- If the attacking player is eliminated during a damage interrupt of a divided basic attack, none of the attack's damage is placed (#1135)
- A damage group reports how much each of its targets took (0 included) when it resolves or is cut short, so the damage-interrupt preview no longer guesses from the target (#1135)

### Content

- Zola's Tech attachments (Defensive Programming, Pain Inhibitors, Neurological Implants) now gain surge when there's no minion they can attach to, instead of being discarded with no second encounter card (#1135).
- Hugin & Munin only offer exhausted characters to ready, so the pick can't be wasted on a ready character or on Hugin & Munin themselves (#1135).
- Mods can declare their own settings (toggles and choices) in pack.json, validated and kept by mc-pack, for the game to show under Extras (#1135)

### Docs

- Add a panel-screen benchmark (scripts/bench-panels.mjs) and its baseline
- The README, architecture notes, CONTRIBUTING, PLAN and the agent instructions now describe the current tech stack: Lit routed pages, Web Workers, Cloudflare Workers, preview builds, gh stack and Codex review, plus a new lit-expert agent.
- The client README, the page's own notes and the Art & Credits screen now name Lit, which draws the menu pages, beside Phaser, which draws the game table.

### Special thanks

- @andy-xxvii27 reported #1098.
- @bluefireF5ran reported #1135.
- @FirePenguin17 reported #1110, #1114, #1137 and #1156.
- @kirangp reported #1085.
- @kitk007 reported #1117.
- @milanga reported #1157.
- kitkat reported #1104 on Discord.
- LordSkrSkr asked for #1150 on Discord.
