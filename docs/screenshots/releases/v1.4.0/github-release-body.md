## The Baxter Building Awaits

The lab is built, and the First Family moves in next: this release is the groundwork for batch 3. The fan-made batch 3 packs, ten heroes (Mister Fantastic, Invisible Woman, Human Torch, The Thing, Brainstorm, Powerhouse, Silver Surfer, Namor, Alicia Masters and Infamous Iron Man) and a five scenario Fantastic Four campaign, needed rules the mod SDK couldn't describe yet, and mod SDK 1.4.0 adds them: 58 issues closed in #1204 and #1232, from the Focus keyword and chosen-X costs to setup variants such as Doom Mode, hero switches in a campaign, alternate identity printings in the deck builder and a pack's own Game Over pictures and comic pages, and `abilityTest` for pack authors. The packs themselves come to the Mod Store after this release, and they need v1.4.0 or newer. Batch 3 was curated by @bluefireF5ran, who got every designer's permission, translated it all into English and Spanish and made it easy to bring in. Thanks also to @tonatiu91-max (#1205), @FirePenguin17 (#1163, #1236, #1237, #1239, #1243), @zackburnley (#1215) and @pariah4022 (#1234) for their reports, and to the batch 3 designers, DesignHacker, Odysseus, Estwald and AquaTama.

**[Read the full v1.4.0 report on the site ↗](https://champions-digital-game.com/releases/v1.4.0/)**: what's coming in batch 3, what the mod SDK learned, what changes on your table, and who helped.

**[Lee el informe completo en español ↗](https://champions-digital-game.com/releases/v1.4.0/index.es.html)**

![The numbers: 58 mod SDK issues closed, 10 hero packs and 5 campaign scenarios on the way](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/77ef20895c5bc4120544ffde9b52015d596414d2/docs/screenshots/releases/v1.4.0/v1-4-0-release-01-the-numbers.jpg)

![The First Family is on the way: the batch 3 poster, the ten heroes, the Fantastic Four campaign and its box, and why to update before the Fantasticar lands](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/77ef20895c5bc4120544ffde9b52015d596414d2/docs/screenshots/releases/v1.4.0/v1-4-0-release-02-the-first-family-is-on-the-way.jpg)

![Inside Reed's lab, what the mod SDK learned: new rules for hero packs, scenarios and campaigns, and tools for pack authors](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/77ef20895c5bc4120544ffde9b52015d596414d2/docs/screenshots/releases/v1.4.0/v1-4-0-release-03-inside-reed-s-lab.jpg)

![Flame on, at your table: alternate printings in the deck builder, clearer costs and rules, and the hand and Inspect naming the card that bars an attack](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/77ef20895c5bc4120544ffde9b52015d596414d2/docs/screenshots/releases/v1.4.0/v1-4-0-release-04-flame-on-at-your-table.jpg)

![You asked, we fixed: no freeze on the defend choice, Avenge Me! on another player's ally, villain art on custom scenario tiles, Valhalla triggering again, the target sheet saying why an enemy is left out, Tiny attacking for 1, statuses on the choice sheet, and View during the villain phase](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/77ef20895c5bc4120544ffde9b52015d596414d2/docs/screenshots/releases/v1.4.0/v1-4-0-release-05-you-asked-we-fixed.jpg)

![Also in v1.4.0: smaller fixes and this report](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/77ef20895c5bc4120544ffde9b52015d596414d2/docs/screenshots/releases/v1.4.0/v1-4-0-release-06-also-in-v1-4-0.jpg)

![Thank you to @bluefireF5ran, @tonatiu91-max, @FirePenguin17, @pariah4022, @zackburnley and the batch 3 designers](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/77ef20895c5bc4120544ffde9b52015d596414d2/docs/screenshots/releases/v1.4.0/v1-4-0-release-07-thank-you.jpg)

![Code shipped since v1.3.0: 18 pull requests, 757 files, 53,269 lines added and 1,482 removed](https://raw.githubusercontent.com/quincarter/marvel-champions-digital-game/77ef20895c5bc4120544ffde9b52015d596414d2/docs/screenshots/releases/v1.4.0/v1-4-0-release-08-code-shipped.jpg)

---

## [v1.4.0] - 2026-12-06

### Added

- Mod SDK: `abilityTest` in `<sdk>/testing`, a targeted test of one pack ability on a real engine game (stage a state, play a card or use an ability, answer prompts, read the result and the legal actions) (#1185).
- Deck builder: pick an identity's alternate printing for a deck; the Decks screen, briefing, seating, live lobby, table, card hover and Inspect show the chosen printing, and a campaign seat keeps it (#1186).
- Mod SDK: a player-cards pack kind for loose player cards, which mc-pack validates, tests and builds and the store labels "Player cards" (#1189).
- Mod SDK: a pack scenario can offer setup variants such as Doom Mode, switched on from Table setup or the campaign Briefing (#1194).
- Mod SDK: a pack campaign can set cards aside between games and use expert campaign rules, and mc-pack validate checks them (#1195, #1196).
- Mod SDK: a pack scenario can set modular sets aside with a main scheme or one of its stages, fixed or chosen on Table setup, and shuffle them in when that scheme is revealed (#1193).
- Mod SDK: a pack campaign can offer a seat a switch to another hero, with a new deck, a recorded value and a choice of which campaign cards follow the seat (#1197).
- Mod SDK: packs that use new rules, card fields or keywords declare them as required features, so an older version of the game refuses the pack instead of playing it wrongly.
- Mod SDK: a pack's alternate identity printing can print its own alter-ego face (a paired printing such as The Thing's Guardian), so the alter-ego picture and data follow the deck's chosen printing.
- Mod SDK: abilityTest.useAbility takes cost picks, validatePackDeck runs the deck builder's check on a pack deck, and canPlayFromHand with a cost reduction is a supported feature
- Mod SDK: abilityTest seats an alternate identity printing (identityPrinting option)
- The mod SDK's abilityTest play options take an X, a wild-resource declaration and the cost's picks, and its README notes that an inPlay(name) check matches the printed name only, never the subtitle.
- validatePack refuses a card name or subtitle typed in capitals ("SUE STORM"), which a title match never finds, and the mod SDK README notes that a choose-one with one legal option resolves without a prompt.
- Mod SDK abilityTest: seat up to four players (players option) and act as any seat with t.as(seat); identityOf, players and activePlayer readers.
- Mod SDK: abilityTest takes extraPacks, other packs installed alongside the tested one, so a seat may play a hero or deck from any of them (and a pack's required packs can be provided).
- The v1.4.0 release report has its own page on the site, at /releases/v1.4.0/
- Mod SDK: packs can give an attack effect an attacker (an ally's own "Hero Action (attack)"), effect:attack.attacker (#1211).
- Mod SDK: the choosableToDiscard query field, for the cards a player may choose to discard (not one that says "You cannot choose to discard this card")
- A pack scenario shows its own villain-wins and villain-loses pictures on the Game Over screen, with an optional pictureCredits line per picture (#1226)
- mc-pack validate, test and build load the packs requires.packs lists, from --with <dir|zip|tgz> or a sibling ../<id>/ folder (#1222)
- A pack encounter set can set scenarioBound: true to stay out of every other scenario's modular choices while its own scenario still deals it (#1220)
- A pack campaign's story can list comic pages (story.comic) shown whole in the comic reader before an issue, after its win and at the Finale, each with an on-screen credit (#1227)
- A pack's "each hero discards N cards" cost asks each paying player in turn which cards to discard, and cost labels word the new costs.
- A pack encounter set can list setAsideCardIds, cards of its own or a required pack that are set aside whenever the set is in the game, and a scenario's setAsideCardIds can name a required pack's player card (#1238).
- Choice sheets show each enemy's Tough, Stunned and Confused statuses on its tile and row, so a target can be picked without peeking at the table (#1243, reported by @FirePenguin17).
- The other heroes' View works during the villain phase, by mouse, keys (F1-F4) and pad (LB + a face button), so you can read a teammate's hand and play area before deciding. A new "Peril hides the other heroes' hands" setting (off by default) and a room host setting (on by default) put those hands face down while a Peril decision is open; play areas still show (#1237).

### Changed

- The Codex PR review reports every finding it can defend in one pass, instead of one per round.
- mc-pack validate refuses a status card given as a cost, and each player's discard from hand as a cost, on the paths the engine does not settle yet (#1235).
- mc-pack validate refuses each player's discard from hand as a non-event card's additional cost to play, and combined with a discard at random in one paid cost (#1235).
- mc-pack validate refuses two faces of a double-sided card that don't name each other, and two faces listing the same encounter set unless their codes are <code>a (front) and <code>b (back).

### Fixed

- Table setup: on a narrow screen, a row with a wide stepper puts its name above the stepper so neither is cut off.
- Deck builder and other pages: the card hover popover opens for cards from installed custom content packs, not only built-in cards.
- A pack scenario's setup variant whose card the scenario also sets aside reveals one of its copies instead of adding another.
- Two campaign seats can no longer take the same offered hero switch: taking it withdraws the offer from the other seats, and saving a switch another player already took says so.
- Campaign Briefing setup option and easier start toggles never overwrite a newer save of the run
- Mod SDK abilityTest: encounterInPlay engages a minion with the player, as a reveal does, so it attacks, schemes and is defeated at its hit points
- Mod SDK: a triggered ability's while condition no longer asks for trigger-option features the game already has
- Mod SDK validate refuses a response to an encounter card being revealed, which never fires, and points to on.youRevealEncounterCard
- Mod SDK abilityTest.useAbility takes a base card's ability id as written
- The game no longer freezes on the defend choice when the hero's card strip is squeezed while the villain panel resizes (#1205).
- A scenario whose main schemes offer overlapping modular sets no longer fails setup on some seeds: one shared search picks distinct sets, validation refuses a scenario that cannot be satisfied, and the setup steppers offer only options that still allow a legal game, moving as few other picks as possible.
- An attack whose named enemy can't be attacked (a guard minion engaged with you) now makes no attack and logs the skipped target, so the text after 'then' no longer resolves (Big Reach under guard).
- Damage aimed at a card that has left play is no longer treated as dealt: it opens no response window, so an "after it is dealt damage, deal damage to it" response can no longer loop forever on a discarded card
- Table setup: the help line of a pack main scheme's modular set row is shown in Spanish too
- Simultaneous damage (indirect damage, damage to several characters at once) aimed at a card that left play before it was dealt is no longer dealt: it opens no response window and starts no defeat, and the other characters still take theirs
- A "Choose X" cost with many payable values shows a compact stepper with Confirm instead of a button for every value, and keeps its value across redraws, so every choice stays reachable
- A cost that owes several answers (a branch, a counter count, X) now asks each in turn instead of paying X at its smallest
- A ranked modifier that only applies under a condition no longer asks the first player to break a tie while the condition is off, and forgets an earlier choice once it turns off
- Game setup refuses two seats playing the same hero in two different printings, and each seat's printing reads the hero from the base card pool rather than another seat's printing
- An ability whose cost chooses X and then picks X cards in play ("choose X, exhaust X allies") asks for exactly X cards and sends X with the picks
- A "deal X damage to a character you control" cost that is redirected ("deal that damage to … instead") counts the character the damage moved to as damaged this way, with the damage it took, and not the one it moved off; an effect's own "each character damaged this way" reads a redirect the same way
- A cost that lets you choose X inside one of its either/or options lists that option's X values and pays the X you pick, instead of defaulting to the smallest or not being offered at all
- A response whose cost chooses X and then X cards asks for X first, then for exactly X cards
- A cost that writes X inside an either/or option asks X after the option, and a single payable X is used without asking
- A cost that chooses X and then X cards is offered even when X can't be the card pick's written minimum, and its X list includes every X some pick of that size can pay
- A campaign hero switch is written against the run as it was read, so a switch from a stale screen never overwrites newer progress or brings back a deleted run.
- Red Room Programming: a System Shock tied for the highest cost can no longer be chosen for the discard; a single highest System Shock is still discarded.
- Red Room Programming: a tied discard that an interrupt replaces (Front Organization) is the obligation's one discard; no other card is discarded at random after it
- Red Room Programming deals indirect damage equal to the picked card's cost even when Front Organization replaces its discard (RRG "And")
- Choose a scenario shows the villain's card art for a custom scenario that ships no villain picture of its own (The Punisher, The Rose), instead of an empty tile (#1215, reported by @zackburnley).
- Resource icons use the colors printed on the cards (mental blue, physical red, energy yellow, wild green) in Inspect, the hand, the deck-top strip, generated card faces and the tutorial legend
- A stat cap now applies once to an attack or scheme's full total, after its bonus and boost icons (#1229).
- mc-pack refuses required packs that require each other in a loop or share deck, scenario or encounter set ids (#1222).
- A pack scenario's Game Over picture and credit come from the scenario's own pack before the villain's (#1226).
- The card hover for a card with no scan shows the whole generated face, a comic page's credit wraps on phones, and a choice sheet showing a seat puts a long title on its own row on narrow screens.
- A cost that has you discard from your hand and also makes each hero discard asks every other hero which cards to discard, and offers only cards that your own discard and payment haven't already taken (#1218).
- Each hero's "discards N cards from hand" cost is answered by the paying seat itself, so in a room the initiating device can no longer choose another player's discard (#1218).
- Valhalla now triggers when Valkyrie's attack (Have at Thee! or a basic attack) defeats the enemy with Death-Glow attached (#1234).
- An attack's choose-an-enemy sheet now says which card stops an enemy being attacked, such as Face the Past keeping the villain out of Vibranium Arrow's targets (#1236).
- Ant-Man's Tiny hero form now has its printed ATK 1, not 2 (#1239).
- Inspect on a phone shows a card's printed resource row (its colored resource squares and "generates 1 energy when spent") under the flavor text, as the desktop card does.
- mc-pack validate refuses a set-aside list naming the back face of a double-sided card, which left its front in the encounter deck too.
- An attack event that cannot target any enemy because one card bars them all now names that card in hand and in Inspect instead of No target: Face the Past once its minions are gone, Lost Visor, Intangible, Valkyrie's and Black Widow's cannot-attack obligations, and encounter rules that bar every enemy left (#1241).
- Ricochet Beam can no longer be played while Lost Visor stops Cyclops from attacking (#1246).

### Engine

- Mod SDK: attacksDealAdditionalDamageUntil, a lasting "your attacks deal N additional damage" for packs (#1182)
- Mod SDK: on.healed, and a basic recovery's healing is now a healing event that responses hear (#1165)
- Mod SDK: lowestBy / highestBy targets for constants ("the minion with the lowest SCH") (#1181)
- Mod SDK: identities can declare allies that share a trait, filtered copy limits and a per-aspect cap on off-aspect cards, and deck validation and the deck builder enforce them (#1164).
- A "card exhausted" trigger whenever a ready card is exhausted by a cost, basic power or effect, with "after you exhaust" responses for custom content (#1166).
- Packs can stop a player spending matching cards as resources, and can stop only basic thwarts while "(thwart)" abilities stay usable (#1174).
- Packs can declare alternate printings of an identity, their own or a base-game hero's, with their own hero face; a deck's chosen printing carries through setup, saved games, campaigns, live rooms and decklist text (#1186).
- An effect can have a player make a basic power with a character matching a query, such as an ally they control, and skip that ally's consequential damage (#1178).
- A scheme's threat can be made removable only by one named ability (Brainstorm's String Theory, #1168).
- An enemy attack can be moved onto the villain or a minion and stays an enemy attack the attacked player may defend (FFG ruling July 25, 2025); left undefended it no longer counts as attacking that player (#1179).
- Triggers can hear a card discarded by you, each card spent from a hand and the discard down to hand size, and cards can be moved to the bottom of a pile (#1176).
- Playing a card from hand and changing form can bind their result, so packs can test "if you do" and "if you changed to [trait]" (#1173).
- "When [character] is targeted" interrupts for custom content, announced once per ability resolution; an ability naming "your hero" targets it, and an encounter card that has you exhaust, heal or discard your own cards counts as you doing it (RRG p.42, p.49; #1177).
- The Focus keyword for custom content: cards can gain Focus in hand, a card paid for with only Focus resources costs 1 less, and costs can ask for Focus resources (#1169).
- Healing paid as a cost now triggers "after ... heals damage" responses, which resolve before the rest of the ability (#1184).
- A response window after a card's costs are paid and before it resolves, for "after you pay for an event using an energy resource" (#1175).
- Packs can count the cards left in the encounter deck (#1199) and make a basic thwart that removes threat equal to ATK (#1200).
- Packs can prevent all of an attack's damage of N or less before tough is used (#1170), and hear any damage being prevented with the total prevented, whatever prevented it (#1180).
- Costs with a chosen or variable size for custom content: a chosen X, damage sized by a value, "reduce your REC by X", discarding any number of status cards, choosing several cards, and counter costs read off chosen cards or of any type (#1172).
- A played event remembers the enemies it damaged and the schemes it removed threat from, so packs can respond to "after you play an event that damaged an enemy" (#1202, #1203).
- An enemy attack can target a card that is not a character, such as an environment; players may defend it, and if nobody does the card takes the damage (#1201).
- A pack scenario can build separate decks from set-aside cards or the encounter deck and count the cards left in one (#1191).
- Packs can increase the threat removed, damage dealt or damage healed by a card as it is played, for Powerhouse's Empowerment (#1171).
- A tie for a constant's lowest- or highest-stat target asks the first player (or the card's controller) which tied card gets it, and keeps that pick while it is still tied (#1183).
- A main scheme stage can leave its next stage to card text: its completion neither loses nor advances, and still counts as a main scheme completed (#1192).
- Campaign obligations can stay in the villain's area for any player to resolve, be defeated when their last threat is removed and flip into a player's support or upgrade (#1198).
- An event printed with cost X can size a cost's choice of cards by the X paid, so Radiate's "remove all flame counters from X enemies" takes exactly X enemies; pack validation refuses such a cost without a minimum X of 1.
- A "remove a counter of any type" cost on a card holding several types lets the payer choose which counters go, so Energy Surge need not discard a Uses upgrade that also holds an all-purpose counter.
- "After you pay for an event using an [energy] resource" counts only the resources that paid the cost: when a payment overpays with mixed types or a wild, the player names the paid resources first.
- Focus: a payment counts as only Focus resources when its Focus sources alone pay the cost and the rest are overpaid (RRG v1.8 p. 13, FFG ruling May 16, 2024)
- A spend-resources effect is not asked when nothing the player holds could pay it in full
- canPlayFromHand leaves out the card asking it while that card is in hand, and can judge an event's Action outside the player's turn (ignoreActionTiming)
- An enemy or player attack moved onto another character in its interrupt window no longer offers or resolves 'when … attacks [that card]' interrupts on the character it left, and the window's prompts name the new target; a defender declared in the window does not count as a move.
- An interrupt or response with an either/or cost asks its payer which branch to pay when more than one can be paid (and is offered when only a later branch can be paid), and a conditional cost's branch drives the picks, hand discard, count and X the window asks for.
- Chosen-X costs: X range bounds must be finite safe integers (validator and runtime), and the payable-X scan stops at the limit a cost part sets (the stat for 'reduce your REC by X') or else at what the table holds, never more than 10,000 values, so a huge or open range no longer stalls legal-action generation.
- Focus: a mixed payment either has its Focus resources pay the reduced cost (the rest overpaid) or has every resource pay the full cost, which the player can name on the play (keywordAllocation; by default the reduced one, unless it would count fewer resources toward an X); every reader of the payment (paid types, paid cards, X, chosen sizes, paid.ability.*) uses the allocation taken.
- 'After you pay for an event using a [type] resource' triggers that only answer plays from the discard pile or deck top are now found when the card is priced, so an overpaid resource no longer sets them off.
- Targeting interrupts no longer change who an effect hits: a group named by an ability (including the enemies it makes attack, scheme or activate) resolves on the characters announced as targeted, keeping any still in play and adding none, and a for-each loop announces a character only when an effect directed at it actually resolves.
- afterThatCardPlayed: a delayed effect tied to the card a payment is for, resolved at that card's own 'after you play' timing point (a canceled card included), not on a card played inside it (Magic and Technology, #1208).
- 'After you play' delayed effects (afterNextCardPlayed: Special Funding, Physical Toll) now resolve before responses to that play, not after them (RRG 1.8 p. 16).
- "When you discard" interrupts and "after you exhaust" responses also hear an encounter effect on a card you control however it was picked (chosen, lowest or highest cost, a bound target, or "for each … you control"); a slot that could also hold another player's cards still counts as no one's (Laser Strike, I'll Take That; RRG p.49)
- damageCardsCost bindDamaged: a deal-damage cost binds the characters that took its damage after prevention and the total taken, for "if a Genius was damaged this way" (Twice the Genius)
- Target validity: a card at its counter limit, or barred from that counter, is no longer a valid target for a placement of that counter (all-purpose counters read as the type the card defines; RRG 1.8 'Target', p. 42). An ability whose only effect on it is that placement cannot be started without a valid target, while another effect such as damage keeps it valid. The Mangog and Door Between Worlds no longer offer a full Synergy environment
- Target validity: an ability's own "(to a maximum of X)" placement of counters no longer offers a card already holding X or more of that counter, counted across every counter on the card (ruling March 30, 2026 - Ruling 1; RRG 1.8 'Target', p. 42); another effect such as damage keeps the target valid
- "Cannot use basic powers" (cannotDefend basicOnly, Bound) stops only a basic defense: a "(defense)" ability still makes the hero the defender, and an ally still defends. A card ability no longer declares a character that cannot defend the defender.
- Redirected damage reports as the original damage wherever the replacement deals it (a choice, a sentence, a then, a loop) and when the redirect binds its own result.
- A chosen X no longer drops out of a cost because of the 256-pick trial limit or the legal example's own picks: picks are narrowed first, and an X the limit stops on is still offered.
- An encounter effect that picks from cards you control through an either-of query ("an upgrade or a support you control") is you performing it, for "after you discard" and the like.
- Discard effects (discardFromPlay, discardFromHand) can bind the cards they really discarded and how many, so "if no ally was discarded this way" reads what happened; a card an "instead" sent elsewhere is not counted.
- A card in a hand, a deck or another out-of-play area is no longer discarded by an effect that discards from play (a chosen ally returned to hand before "discard it" resolves stays in hand).
- A card discarded into the discard pile of an empty deck counts as discarded (for "discarded this way" and "after … is discarded") even though the deck resets with it at once.
- An ally's own "(attack)" ability that attacks as the ally (attack.attacker its own card) begins its attack in the ally's name, so "after your hero attacks" no longer hears it
- A discard from play skips a card that became a facedown attachment; an ally's attack chosen in a choice is made in the ally's name, not begun as the hero's
- An ally's own (attack) ability deals the ally its consequential damage once the attack finishes; an attack's noConsequentialDamage exempts it
- Divided Loyalties now taxes an ally's own (attack) and (thwart) abilities as well as its basic attack, thwart and defense
- An attack an "(attack)" ability began for an ally is taken over by that ally's attack instruction, so no second attack event is made
- A stunned or confused ally cancels its own (attack) or (thwart) ability and discards its status card; the hero's status no longer cancels the ally's ability
- Lasting stat, keyword and trait grants can last while their card stays in play (until: whileInPlay); they end when it leaves play, or a villain stage of another title replaces it, and do not return with it (#1213)
- A constant can cap a stat (statCannotExceed: "Namor's ATK cannot exceed 4"), applied after every modifier, per-attack bonus and boost icon (#1229)
- Packs can rank minions by remaining hit points, one per engaged player, and a ranked keyword grant asks about a tie like a ranked stat modifier (#1223)
- Packs can print a card that cannot enter play unless it is revealed (cannotEnterPlay self with exceptRevealed, #1214); the log and hand tag give that reason.
- Packs can reduce damage dealt by a matching source, such as minions engaged with a chosen player, with reduceDamageTakenFrom (#1231).
- Packs can discard a villain's facedown boost card with the fewest boost icons, the chooser seeing tied cards face up (#1216), and count an enemy's boost cards with boostCardsOf (#1219).
- Pack costs can give several status cards at once (giveStatusesCost, #1217) and make each player, or only each player in hero form, discard cards from their own hand (eachPlayerCost discardFromHand, heroesOnly, #1218); each is offered only when it can be paid in full.
- A pack's damage can carry its own replacement for the defeat it causes (dealDamage ifWouldDefeat, #1221): the damage is placed, the replacement is offered among the defeat's interrupts, and taken it leaves the character at 1 hit point.
- A pack's interrupt can hear a status card about to be given to a character that already has one (on.wouldGainStatus alreadyHas, #1224).
- "After you discard" hears a player discarding a card from play, including through an encounter card's own Hero Action, and a leaving records the card it was attached to (on.cardDiscardedFromPlay, hostIs, #1228).
- Packs can count how many resources of one type were spent paying for another card (on.youPaidFor amountOf, eventPaidAmount, #1230).
- A card ability that needs both a resource type used and a count of a resource type spent on a card asks the player to declare a wild and to choose which overpaid resources paid, when that changes whether it triggers (#1230).
- One damage effect that would defeat several characters offers its "if it would be defeated, ... instead" replacement for each of them in their shared defeat window, and card scripts may give such a replacement to damage aimed at several characters (#1221).
- A status card given as an ability cost opens its "would be given" window, so an interrupt that replaces one leaves the cost unpaid and the effect unresolved, and a vulnerable character that cannot leave play can still take every status card in a multi-status cost (#1217).
- An "each hero discards N cards" cost asks each paying player for their own cards as it is paid, one player at a time in turn order, on a player's turn, in a trigger window and for a played event alike; a player can no longer choose another player's cards, and a response with that cost no longer goes unresolved (#1218).
- An attack that makes a villain stage fall now counts as attacking and defeating it every time, and remembers what was attached to that villain (#1234).
- An ability or card whose cost has each player discard from hand beside a resource cost is offered when discarding a different card from the acting player's hand leaves the resources it needs, instead of being hidden because the first cards in hand were held back for the discard.
- Legality also varies a helper's each-player discard pick under a cost any player may help pay, and lists every either/or branch and target some discard pick can pay.
- A played card whose additional cost an interrupt leaves unpaid (a status card replaced, damage prevented) is no longer played: an ally, support or upgrade stays out of play, an event does not resolve, and the card is discarded without counting as played for the rules (Max, play history, after-play responses), though player stats still count it (#1235).
- A status card given as the cost of a resource ability, a play cost reduction or a basic power now goes through its "would be given" window above what it pays for; one an interrupt replaces on a reduction leaves the play unpaid, and the card is discarded (#1235).

### Content

- "Avenge Me!" played on another player's ally: a test now pins that the ally's controller decides on it and draws the 2 cards, as the rules say and the game already did (#1163).
- A double-sided encounter card made of two records (an environment that flips to an attachment) deals only its front face (#1225)
- A pack encounter set's setAsideCardIds also apply when the set is bound to a main scheme, set aside until called, picked as a modular set at a base scenario or added by a house rule (#1238).

### Special thanks

- @bluefireF5ran curated the batch 3 packs: every designer's permission, every card in English and Spanish, and packs that are easy to bring in.
- @FirePenguin17 reported #1163, #1236, #1237, #1239 and #1243.
- @tonatiu91-max reported #1205.
- @zackburnley reported #1215.
- @pariah4022 reported #1234.
