/**
 * The English wording of every V2-style scan whose rules text differs from the official printing in either language,
 * by the V2 scan's file name (`art/v2-scans.ts`): bluefireF5ran's own list (issue #1539). A scan filed twice under two
 * codes is listed once, under the one the game draws. Data only, loaded on demand: `art/v2-text.ts` says how it is used.
 */
export const V2_TEXT_EN: Readonly<Record<string, string>> = {
  "10002":
    "You can only spend [physical] resources to pay for this card (none if its cost is reduced to 0).\nHero Action (attack): Deal damage to an enemy equal to your ATK.",
  "10006":
    "Hero Action: Ready Hulk. If you paid for this card using only [physical] resources (at least 1), draw 1 card.",
  "10009":
    "+1 ATK.\nPrerequisite (hero form). (Play this card only if your identity is in hero form.)\nForced Response: After you change form, discard this card.",
  "10010":
    "You get +4 hit points. (This increases your maximum and remaining hit points.)\nHulk gains retaliate 1. (After he is attacked, deal 1 damage to the attacker.)",
  "10011": "[star] Response: After Brawn (this ally) attacks, remove 1 threat from a scheme.",
  "10012": "Forced Response: After Sentry (this ally) enters play under your control, deal yourself 1 encounter card.",
  "10013": "She-Hulk (this ally) gets +1 ATK for each damage token here.",
  "10014":
    "Hero Action (attack): Deal 4 damage to an enemy. If you paid for this card using only [physical] resources, stun that enemy (give it a stunned status card) and draw 1 card.",
  "10016":
    "Hero Response (thwart): After the villain attacks you, remove 1 threat from a scheme for each damage you took from that attack (to a maximum of 5).",
  "10018":
    "When Played: Attach to an identity without a copy of Martial Prowess attached.\nResource: Exhaust Martial Prowess → generate a [physical] resource for an Attack event.",
  "10025":
    "Give to the Bruce Banner player.\nChange form (flip your identity).\n• If you are Bruce Banner, discard 2 cards from your hand. Discard this card.\n• If you are Hulk, exhaust your hero. Discard this card.",
  "10026":
    "[star] Forced Response: After Abomination attacks you, discard the top card of your deck. If a [physical] resource was discarded this way, take 2 damage.\n(Hulk's nemesis minion.)",
  "10028":
    "When Revealed: The enemy with the highest ATK attacks the hero or ally with the highest ATK (the first player decides ties; an undefended attack against an ally damages that ally). If no attack was made this way, this card gains surge.",
  "10030":
    "Prerequisite (Avenger). (Play this card only if your identity has the Avenger trait.)\nHero Action: Heal 1 damage from an ally and ready it.",
  "10031":
    "When Played: Attach to an identity without a copy of Electrostatic Armor attached.\nResponse: After you defend against an attack, deal 1 damage to the attacking character.",
  "11001":
    "Toughness.\n[star] Forced Interrupt: When Kang attacks you, either place 1 threat on the main scheme, or he gets +2 ATK for this attack.\nWhen Defeated: Advance the main scheme to stage 2 at the end of the phase.",
  "11005":
    "Toughness.\n[star] This villain's attacks gain piercing.\nWhen Defeated: Remove The Present Future War from the game. At the end of the phase, join another game area.",
  "11008":
    "Forced Interrupt: When an acceleration token would be placed on another scheme, place it here instead.\nPlayers cannot join this game area unless there are no other game areas remaining. When all the players have joined this game area, advance to stage 4A.",
  "11009":
    "Forced Response: After this stage is completed, place 1 set-aside Kang's Dominion facedown under stage 4A. At the end of the phase, remove Kang (Immortus) and this stage from the game and combine your game area with another game area.\nIf all the players at this stage are defeated, this stage is completed.",
  "11015":
    "Attach to Kang.\n[star] Forced Interrupt: When Kang attacks, the attack gains overkill. If this attack damages a hero, stun that hero. After this attack, discard Future Weapon.",
  "11017": "Guard. Retaliate 1.\n[star] Boost: Toughen Kang (give him a tough status card).",
  "11019":
    "When Revealed: Place the top 8 cards of your deck facedown under this card (you cannot look at them).\nAlter-Ego Action: Discard a [mental] resource from your hand → discard this obligation. (Discard each facedown card under this obligation.)",
  "11020":
    "You cannot play hero-specific cards. (You can still use the Invocation deck.)\nAlter-Ego Action: Discard a hero-specific card from your hand → discard this obligation.",
  "11021":
    "When Revealed: Discard the highest-cost card you control, then place it facedown under this card.\nAlter-Ego Action: Discard an [energy] resource from your hand → discard this obligation. (Discard each facedown card under this obligation.)",
  "11022":
    'Players cannot trigger "Alter-Ego Action" abilities on obligations.\nWhen Revealed: Each player must either discard 1 random card from their hand, or place 2 threat here.',
  "11029":
    "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)\nWhen Revealed: Each player searches the encounter deck and discard pile for a different obligation and reveals it. Shuffle the encounter deck.",
  "11032":
    "Toughness.\n[star] Tyrannosaurus Rex's attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)",
  "11039":
    "Toughness.\n[star] Forced Interrupt: When Kang attacks you, either place 1 threat on the main scheme, or he gets +2 ATK for this attack.\nWhen Defeated: The players win the game.",
  "11041":
    "Toughness. Villainous. (When this minion activates, give it a boost card.)\n[star] Boost: Toughen this enemy (give it a tough status card) and give it another boost card.",
  "11046":
    "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)\nWhen Revealed: Discard cards from the top of the encounter deck until a Temporal minion is discarded. Reveal that minion.",
  "11047":
    "Toughness. Villainous. (When this minion activates, give it a boost card.)\n[star] Kang (Master of Time) gets +1 SCH and +1 ATK for each obligation in your play area.",
  "11048":
    "Incite 1. (When this card is revealed, place 1 threat on the main scheme.) Surge.\n[star] Boost: Deal yourself 1 facedown encounter card.",
  "11051":
    "When Revealed: Kang (Master of Time) activates against you. If Kang (Master of Time) is not in play, find him (search each game area where he could be, such as the encounter deck and discard pile, then shuffle) and put him into play engaged with you.",
  "12002":
    "When Played: You may deal 2 damage to an enemy if you are in Giant hero form, or remove 2 threat from a scheme if you are in Tiny hero form.",
  "12003":
    "Prerequisite (Giant hero form). (Play this card only if you are in Giant hero form.)\nHero Action (attack): Deal 1 damage to each minion. Deal 8 damage to an enemy.",
  "12004":
    "Prerequisite (Tiny hero form). (Play this card only if you are in Tiny hero form.)\nHero Action (thwart): Remove 2 threat from a scheme. Remove 1 additional threat from that scheme for each Army of Ants support you control.",
  "12010":
    "Hero Action: If you are in Giant hero form, exhaust Wrist Gauntlets and spend [physical][physical] resources → stun an enemy.\nHero Action: If you are in Tiny hero form, exhaust Wrist Gauntlets and spend [energy][energy] resources → confuse an enemy.",
  "12011":
    "[star] Ant-Man (this ally) gets +1 hit point for each pym counter on him.\nInterrupt: When Ant-Man enters play, place 1 pym counter on him (to a maximum of 4) for each resource you overpaid for Ant-Man's cost.",
  "12012": "[star] Giant-Man (this ally) gets +2 ATK while he has 3 or more remaining hit points.",
  "12013": "[star] Ronin (this ally) gets +1 THW and +1 ATK while an upgrade is attached to them.",
  "12014":
    "Prerequisite (Avenger). (Play this card only if your identity has the Avenger trait.)\nStinger (this ally) does not count against your ally limit.",
  "12016":
    "Hero Response: After you change form, your hero gets +1 THW, +1 ATK, and +1 DEF until the end of the round.",
  "12017":
    "When Played: Attach to an Avenger ally without a copy of Power Gloves attached.\nResponse: After attached ally attacks or thwarts, deal 1 damage to an enemy.",
  "12018":
    "When Played: Attach to an ally without a copy of Reinforced Suit attached.\nAttached ally gets +2 hit points. (This increases that ally's maximum and remaining hit points.)",
  "12025":
    "Give to the Scott Lang player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Scott Lang → remove Care for Cassie from the game.\n• Choose and discard 1 card from your hand. You cannot change form until your next turn ends. Discard this card.",
  "12027":
    "While you are in Giant hero form, Yellowjacket gains the Giant trait and retaliate 1.\n[star] While you are in Tiny hero form, Yellowjacket gains the Tiny trait and gets +1 ATK.\n(Ant-Man's nemesis minion.)",
  "12028":
    "Attach to Yellowjacket, if able. If you cannot, attach to the villain.\nUses (3 size counters).\n[star] Forced Response: After attached enemy activates, remove 1 size counter from here.",
  "12031":
    "Hero Response (thwart): After you change form, remove 3 threat from a scheme (4 threat instead if you paid any [mental] for this card).",
  "12032":
    "Prerequisite (Avenger).\nHero Action: Toughen up to X friendly characters (give each of them a tough status card), to a maximum of 3 characters. X is equal to the villain's stage number.",
  "13002":
    "[star] While you are in Giant hero form, Ant-Man (this ally) gains the Giant trait and gets +1 ATK.\n[star] While you are in Tiny hero form, Ant-Man gains the Tiny trait and gets +1 THW.",
  "13006":
    "Hero Action (attack): If you are in Giant hero form, deal a total of 4 damage divided among enemies as you choose.\nHero Action (attack): If you are in Tiny hero form, deal 5 damage to an enemy.",
  "13008":
    "While you are in Giant hero form, you gain retaliate 1. (After you are attacked, deal 1 damage to the attacker.)\nWhile you are in Tiny hero form, your basic attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)",
  "13011":
    "When Played: You may deal 2 damage to the villain (3 damage instead if you paid any [physical] for this card).",
  "13012":
    "[star] Wasp (this ally) gets +1 hit point for each pym counter on her.\nInterrupt: When Wasp enters play, place 1 pym counter on her (to a maximum of 3) for each [energy] resource you overpaid for Wasp's cost.",
  "13014":
    "Hero Response (attack): After you change form, deal 3 damage to an enemy (4 damage instead if you paid any [physical] for this card).",
  "13018": "When Played: You may draw 1 card.",
  "13019":
    "When Played: You may choose THW or ATK. Spider-Man (this ally) gets +2 to the chosen power until the end of the phase.",
  "13026":
    "Give to the Nadia Van Dyne player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Nadia Van Dyne → remove Red Dreams from the game.\n• Discard each card with a printed [mental] resource from your hand and take 1 damage. Discard this card.",
  "13028":
    "Guard.\nForced Interrupt: When Beetle is defeated, the defeating player chooses to either spend a [physical] resource or shuffle Beetle into the encounter deck.\n(Wasp's nemesis minion.)",
  "13031":
    "Prerequisite (Avenger).\nHero Action (thwart): Remove 2 threat from the main scheme. Remove X additional threat from the main scheme (to a maximum of 3), where X is equal to the villain's stage number.",
  "13033": "Hero Response: After you change form, toughen your hero (give it a tough status card).",
  "14002":
    "[star] Interrupt: When you use one of Scarlet Witch's (this ally's) basic powers, discard the top card of the encounter deck. For each boost icon discarded this way, Scarlet Witch gets +1 to that power for this use.",
  "14004":
    "Hero Action: Choose two of the following (you may choose the same option twice):\n• Deal 2 damage to an enemy.\n• Remove 2 threat from a scheme.",
  "14006": "Hero Action: Stun X enemies (give each of them a stunned status card).",
  "14007":
    "Alter-Ego Action: Exhaust Serval Industries → shuffle 2 Quicksilver cards from your discard pile into your deck.",
  "14008": "+1 DEF.",
  "14010": "+1 THW.",
  "14011": "+1 ATK.",
  "14012":
    "Response: After Multiple Man (this ally) enters play, search your deck and hand for a copy of Multiple Man and put it into play. (If you searched your deck, shuffle it.)",
  "14013": "Action: Spend a [mental] resource → heal up to 2 damage from Warlock (this ally).",
  "14014":
    "Hero Interrupt (defense): When you defend against an attack, you get +2 DEF for this attack. If you take no damage from this attack, stun the attacking enemy (give it a stunned status card).",
  "14015":
    "Hero Interrupt (defense): When you would take any amount of damage, prevent 3 of that damage. If you paid any [energy] for this card, deal 1 damage to an enemy.",
  "14017":
    "When Played: Attach to an identity without a copy of Nerves of Steel attached.\nResource: Exhaust Nerves of Steel → generate a [energy] resource for a Defense event.",
  "14024":
    "Give to the Pietro Maximoff player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Pietro Maximoff → remove Need for Speed from the game.\n• Exhaust your identity. You cannot ready your identity until your next turn ends. Discard this card.",
  "14025": "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)",
  "14026":
    "Incite 2. (When this card is revealed, place 2 threat on the main scheme.)\nWhen Revealed: Each player must choose to either take 2 indirect damage or exhaust their identity.\n(Quicksilver's nemesis minion.)",
  "14028":
    "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)\nWhen Revealed: Discard 2 cards from your hand and exhaust your identity.\n[star] Boost: Choose to either spend [physical] [physical] resources or exhaust your identity.",
  "14029":
    "+1 ATK.\nYour basic attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)\nForced Response: After you make a basic attack, discard Brute Force.",
  "14030":
    "When Played: Attach to an identity without a copy of Sense of Justice attached.\nResource: Exhaust Sense of Justice → generate a [mental] resource for a Thwart event.",
  "14031":
    "Prerequisite (Avenger).\nHero Action: Heal 1 damage from up to X friendly characters (to a maximum of 3 characters), where X is equal to the villain's stage number.",
  "15002": "Action: Ready Quicksilver (this ally). (Limit once per phase.)",
  "15004":
    "Hero Action: Discard the top 3 cards of the encounter deck. For each card discarded this way (after discarding all 3) that has boost icons equal to:\n• 0, deal 2 damage to an enemy.\n• 1, remove 2 threat from a scheme.\n• 2, draw 1 card.\n• 3+, place a status card on a character.",
  "15010": "[star] Response: After Speed (this ally) thwarts, ready him. (Limit once per round.)",
  "15011":
    "[star] Response: After Wiccan (this ally) thwarts, discard the top card of the encounter deck. For each boost icon discarded this way, deal 1 damage to an enemy.",
  "15012":
    "Hero Action (thwart): Remove 6 threat from the main scheme. If you paid any [mental] for this card, this thwart ignores the crisis icon ([crisis]).",
  "15013":
    "Hero Action (thwart): Remove 2 threat from a scheme. If you paid any [mental] for this card, remove 2 threat from a different scheme.",
  "15019":
    "Prerequisite (Mystic). (Play this card only if your identity has the Mystic trait.)\nAction: Draw 2 cards. Choose and discard 1 card from your hand.",
  "15023":
    "Give to the Wanda Maximoff player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Wanda Maximoff → remove Slipping Sanity from the game.\n• Discard the top 5 cards of the encounter deck. For each star icon ([star]) in the boost area discarded this way, place 1 threat on the main scheme. Discard this card.",
  "15024":
    "Increase the number of boost icons on each encounter card by 1. (This applies whenever boost icons are counted, not only during activations.)",
  "15025":
    "[star] Forced Response: After Luminous activates against you, discard the top card of the encounter deck. If 2 or more boost icons were discarded this way, deal yourself 1 encounter card.\n(Scarlet Witch's nemesis minion.)",
  "15027":
    "When Revealed: Find Luminous and put her into play engaged with you (search each game area where she could be, such as the encounter deck and discard pile, then shuffle). Discard the top card of the encounter deck. If 2 or more boost icons were discarded this way, Luminous activates against you.",
  "15028":
    "Prerequisite (Avenger).\nHero Action (attack): Deal 2 damage to the villain. Deal X additional damage to the villain (to a maximum of 3), where X is equal to the villain's stage number.",
  "15029":
    "Hero Interrupt: When an ally you control attacks, it gets +3 ATK for that attack. After that attack resolves, discard that ally (before it takes consequential damage).",
  "90001":
    "Toughness. (Give this character a tough status card when it enters play.)\nRonan the Accuser cannot be stunned.\nForced Interrupt: When the villain phase begins, Ronan the Accuser engages the hero with the fewest remaining hit points.\n[star] Boost: Put Ronan the Accuser into play engaged with you.",
  "90003":
    "Attach to your identity.\nForced Interrupt: When an enemy initiates an attack against the attached identity, that enemy gets +1 ATK for that attack.\nForced Response: After Ronan the Accuser is defeated, discard this card.\n[star] Boost: Attach to your identity.",
  "01002":
    "When Played: Discard the top 2 cards of your deck. Add each card with a printed [mental] resource discarded this way to your hand.",
  "01007":
    "When Played: Attach to a minion.\nForced Interrupt: When attached minion is defeated, remove 3 threat from a scheme.",
  "01008":
    "Uses (3 web counters). (Enters play with 3 counters. When those are gone, discard this card.)\nHero Resource: Exhaust Web-Shooter and remove 1 web counter from it → generate a [wild] resource.",
  "01009":
    "Prerequisite (hero form).\nWhen Played: Attach to an enemy without a copy of Webbed Up attached.\n[star] Forced Interrupt: When attached enemy would attack, discard Webbed Up instead. Then, stun that enemy.",
  "01011": "When Played: You may confuse the villain (give it a confused status card).",
  "01013": "Hero Action (attack): Deal 5 damage to an enemy. If you paid any [energy] for this card, draw 1 card.",
  "01016": "+1 DEF.\n[star] If you have the Aerial trait, this card gives +1 additional DEF (up to +2 DEF).",
  "01018":
    "Max 1 per player.\nAction: Spend X [energy] resources → put X energy counters here.\nHero Action (attack): Discard Energy Channel → deal 2 damage to an enemy (to a maximum of 10) for each energy counter here.",
  "01020": "Action: Return Hellcat (this ally) to your hand.",
  "01026":
    "Alter-Ego Action: Exhaust Superhuman Law Division and spend a [mental] resource → remove 2 threat from a scheme.",
  "01027":
    "Hero Action: Exhaust Focused Rage and take 1 damage → draw 1 card. (You only draw the card if you take that damage.)",
  "01028":
    "+2 ATK.\n[star] Forced Response: After She-Hulk attacks, discard Superhuman Strength → stun the attacked enemy (give it a stunned status card). (If that enemy cannot be stunned, Superhuman Strength is not discarded.)",
  "01029a": "You get +1 hand size for each Tech upgrade you control (to a maximum of +6 hand size).",
  "01030": "Action: Exhaust War Machine (this ally) and deal 2 damage to him → deal 1 damage to each enemy.",
  "01036": "You get +6 hit points. (This increases your maximum and remaining hit points.)",
  "01039":
    "You get +1 hit point. (This increases your maximum and remaining hit points.)\nHero Action: Exhaust Rocket Boots and spend a [mental] resource → gain the Aerial trait until the end of the phase.",
  "01040a": "Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)",
  "01040b": "Foresight — Setup: Search your deck for a Black Panther upgrade and add it to your hand. (Shuffle.)",
  "01041": "When Played: You may search your deck for an upgrade and add it to your hand. (Shuffle.)",
  "01043a":
    'Hero Action: Resolve the "Special" ability of each Black Panther upgrade you control in any order. (Resolving each ability is a step in this sequence.)',
  "01043b":
    'Hero Action: Resolve the "Special" ability of each Black Panther upgrade you control in any order. (Resolving each ability is a step in this sequence.)',
  "01043c":
    'Hero Action: Resolve the "Special" ability of each Black Panther upgrade you control in any order. (Resolving each ability is a step in this sequence.)',
  "01043d":
    'Hero Action: Resolve the "Special" ability of each Black Panther upgrade you control in any order. (Resolving each ability is a step in this sequence.)',
  "01050":
    "[star] Forced Response: After Hulk (this ally) attacks, discard the top card of your deck. If that card's printed resource has:\n[physical] – Deal 2 damage to an enemy.\n[energy] – Deal 1 damage to each character.\n[mental] – Discard Hulk.\n[wild] – All of the above.",
  "01051":
    "[star] Response: After Tigra (this ally) attacks and defeats a minion, heal 1 damage from her (before she takes consequential damage).",
  "01053":
    "Hero Action (attack): Deal 5 damage to a minion. If you paid any [physical] for this card, this attack gains overkill. (Excess damage from this attack is dealt to the villain.)",
  "01055":
    "Max 2 per deck.\nDouble the number of resources this card generates while paying for an Aggression (red) card.",
  "01056":
    "Uses (3 attack counters). (Enters play with 3 counters. When those are gone, discard this card.)\nAction: Exhaust Tac Team and remove 1 attack counter from it → deal 2 damage to an enemy.",
  "01057": "+1 ATK.\nWhen Played: Attach to an identity without a copy of Combat Training attached.",
  "01058": "[star] Response: After Daredevil (this ally) thwarts, deal 1 damage to an enemy.",
  "01059": "[star] Jessica Jones (this ally) gets +1 THW for each side scheme in play.",
  "01060":
    "Hero Action (thwart): Remove 3 threat from a scheme (4 threat instead if you paid any [mental] for this card).",
  "01064":
    "Uses (3 snoop counters). (Enters play with 3 counters. When those are gone, discard this card.)\nAction: Exhaust Surveillance Team and remove 1 snoop counter from it → remove 1 threat from a scheme.",
  "01065": "+1 THW.\nWhen Played: Attach to an identity without a copy of Heroic Intuition attached.",
  "01066":
    "When Played: Place 4 arrow counters here.\nResponse: After a minion enters play, remove 1 arrow counter from Hawkeye (this ally) → deal 2 damage to that minion.",
  "01067": "When Played: Each player draws 1 card.",
  "01068":
    "Action: Spend a [energy] resource → choose THW or ATK. Until the end of the phase, Vision (this ally) gets +2 to the chosen power. (Limit once per round.)",
  "01074": "+1 THW. +1 ATK.\nWhen Played: Attach to an ally without a copy of Inspired attached.",
  "01075":
    "Interrupt: When a card is revealed from the encounter deck, exhaust Black Widow (this ally) and spend a [mental] resource → cancel the effects of that card and discard it. Then, reveal another card from the encounter deck.",
  "01076": "Toughness. (Give this character a tough status card when it enters play.)",
  "01081": "+1 DEF.\nWhen Played: Attach to an identity without a copy of Armored Vest attached.",
  "01083": "When Played: You may stun an enemy (give it a stunned status card).",
  "01084":
    "When Played: Choose one: remove 2 threat from a scheme, draw 3 cards, or deal 4 damage to an enemy. At the end of the round, if Nick Fury (this ally) is still in play, discard him.",
  "01094": "(Remember to set Rhino's hit point dial to 14 hit points per player.)",
  "01095":
    "When Revealed: Find the Breakin' & Takin' side scheme (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and reveal it. (Remember to set Rhino's hit point dial to 15 hit points per player.)",
  "01096":
    "Toughness. (Give this character a tough status card when it enters play.)\nWhen Revealed: Stun each hero (give each of them a stunned status card).",
  "01097b":
    "Contents: Rhino (I) and Rhino (II). (Rhino (II) and Rhino (III) instead for expert mode.) Rhino and Standard encounter sets. One modular encounter set (recommended: Bomb Scare).\nSetup: Advance to stage 1B.",
  "01098":
    "Attach to Rhino.\nForced Interrupt: When any amount of damage would be dealt to Rhino, place it here instead (Rhino keeps any tough status card he has). Then, if there is at least 5 damage here, discard Armored Rhino Suit.",
  "01099":
    "Attach to Rhino.\n[star] Forced Interrupt: When Rhino attacks, the attack gains overkill. (If this attack defeats an ally, deal the damage beyond its hit points to the identity of that ally's controller.) At the end of this attack, discard Charge.",
  "01101": "Guard. (The engaged player cannot attack any villain.)",
  "01102": "Toughness. (Give this character a tough status card when it enters play.)",
  "01104":
    "When Revealed: Rhino heals 4 damage. If no damage was healed this way, this card gains surge (deal yourself 1 facedown encounter card).",
  "01105":
    "When Revealed: Toughen Rhino (give him a tough status card). If Rhino already has a tough status card, this card gains surge (deal yourself 1 facedown encounter card).",
  "01106":
    "When Revealed (Alter-Ego): This card gains surge (deal yourself 1 facedown encounter card).\nWhen Revealed (Hero): Rhino attacks you. If a character is damaged by this attack, stun that character (give it a stunned status card).",
  "01107":
    "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)\n(Hazard Icon: During the villain phase, deal 1 additional encounter card in total, not 1 per player.)",
  "01108": "(Crisis Icon: Player cards cannot remove threat from the main scheme.)",
  "01109":
    "[star] Hinder 1[per_hero].\n(Acceleration Icon: During the Place Threat step of the villain phase, place 1 additional threat on the main scheme.)",
  "01111":
    "When Revealed: If Bomb Scare is in play, assign X damage among heroes and allies, where X is the amount of threat on Bomb Scare. If Bomb Scare is not in play, this card gains surge (deal yourself 1 facedown encounter card).",
  "01112":
    "When Revealed: You are confused (give your identity a confused status card). If you are already confused, this card gains surge (deal yourself 1 facedown encounter card).",
  "01114":
    'When Revealed: Find The "Immortal" Klaw (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and reveal it.\n[star] Forced Interrupt: When Klaw attacks, give him 1 additional boost card for this activation.',
  "01115":
    "Toughness. (Give this character a tough status card when it enters play.)\n[star] Forced Interrupt: When Klaw attacks, give him 1 additional boost card for this activation.",
  "01116":
    "When Revealed: Discard cards from the encounter deck until a minion is discarded. Put that minion into play engaged with the first player.\n(If this scheme has at least 6[per_hero] threat on it, advance to stage 2A.)",
  "01116b":
    "Contents: Klaw (I) and Klaw (II). (Klaw (II) and Klaw (III) instead for expert mode.) Klaw and Standard encounter sets. One modular encounter set (recommended: Masters of Evil).\nSetup: Find the Defense Network side scheme (search the encounter deck for it, then shuffle) and reveal it. Advance to stage 1B.",
  "01118":
    "Attach to Klaw.\n[star] Forced Response: After Klaw attacks and damages a character, stun that character (give it a stunned status card).\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.",
  "01119":
    "Attach to Klaw.\nKlaw gains retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.",
  "01120":
    "Guard. (The engaged player cannot attack any villain.)\nToughness. (Give this character a tough status card when it enters play.)",
  "01121":
    "Surge. (When Revealed: Deal yourself 1 facedown encounter card.)\n[star] Boost: Put Weapons Runner into play engaged with you.",
  "01122":
    "When Revealed (Alter-Ego): Discard 1 card at random from your hand.\nWhen Revealed (Hero): Klaw attacks you. If this attack deals damage, place 1 threat on the main scheme.",
  "01123":
    "When Revealed: Choose to either spend [energy] [mental] [physical] resources or exhaust each character you control.\n[star] Boost: If this activation deals damage to you, exhaust your hero.",
  "01124":
    "When Revealed (Alter-Ego): Klaw heals 4 damage. If no damage was healed this way, this card gains surge (deal yourself 1 facedown encounter card).\nWhen Revealed (Hero): Take 2 damage. Klaw heals 2 damage.",
  "01125": "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
  "01126": "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
  "01127": "Klaw gets +10 hit points. (When this scheme is defeated, Klaw loses these hit points.)",
  "01130":
    "[star] Forced Interrupt: When Whirlwind attacks you, also resolve his attack against each other hero (each attack is separate and may have its own defender).\n[star] Boost: Deal 1 damage to each hero.",
  "01131":
    "[star] Forced Response: After Tiger Shark attacks, toughen him (give him a tough status card).\n[star] Boost: Toughen the villain (give it a tough status card).",
  "01133":
    "When Revealed: Each Masters of Evil minion attacks the hero it is engaged with. If no attacks were made this way, find a Masters of Evil minion (search each game area where one could be, such as the encounter deck and discard pile, then shuffle) and put it into play engaged with you.",
  "01134":
    "[star] Forced Response: After Ultron attacks you, choose to either place 1 threat on the main scheme or put the top card of your deck into play facedown, engaged with you as a Drone minion.",
  "01135":
    "[star] Forced Interrupt: When Ultron attacks you, put the top card of your deck into play facedown, engaged with you as a Drone minion. Until the end of this attack, Ultron gets +1 ATK for each Drone minion engaged with you (even if another player defends).",
  "01136":
    "Each Drone minion gets +1 ATK and +1 hit point. Ultron cannot take damage while a Drone minion is in play.\nWhen Revealed: Find the Ultron's Imperative side scheme (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and reveal it.",
  "01137":
    "When Revealed: Each player puts the top card of their deck into play facedown, engaged with them as a Drone minion.\n(If this scheme has at least 3[per_hero] threat on it, advance to stage 2A.)",
  "01137b":
    "Contents: Ultron (I) and Ultron (II). (Ultron (II) and Ultron (III) instead for expert mode.) Ultron and Standard encounter sets. One modular encounter set (recommended: Under Attack).\nSetup: Put the Ultron Drones environment into play. Shuffle the encounter deck. Advance to stage 1B.",
  "01140":
    "Each facedown Drone minion engaged with a player has a base SCH of 1, a base ATK of 1, and a base hit points of 1.\nForced Response: After a facedown Drone minion is defeated, place that card in its owner's discard pile.",
  "01143":
    "Guard. (The engaged player cannot attack any villain.)\nForced Interrupt: When Advanced Ultron Drone is defeated, the engaged player puts the top card of their deck into play facedown, engaged with them as a Drone minion.",
  "01144a":
    "When Revealed: Each player puts the top card of their deck into play facedown, engaged with them as a Drone minion.\n[star] Boost: Choose to either spend a [energy] resource or put the top card of your deck into play facedown, engaged with you as a Drone minion.",
  "01144b":
    "When Revealed: Each player puts the top card of their deck into play facedown, engaged with them as a Drone minion.\n[star] Boost: Choose to either spend a [mental] resource or put the top card of your deck into play facedown, engaged with you as a Drone minion.",
  "01144c":
    "When Revealed: Each player puts the top card of their deck into play facedown, engaged with them as a Drone minion.\n[star] Boost: Choose to either spend a [physical] resource or put the top card of your deck into play facedown, engaged with you as a Drone minion.",
  "01145":
    "When Revealed (Alter-Ego): Ultron schemes. Discard the top card of your deck for each threat placed this way.\nWhen Revealed (Hero): Ultron attacks you. Discard the top card of your deck for each damage dealt by this attack.",
  "01146":
    "When Revealed: Ultron heals 2 damage for each Drone minion engaged with you. If no damage was healed this way, this card gains surge (deal yourself 1 facedown encounter card).\n[star] Boost: Ultron heals 1 damage for each Drone minion engaged with you.",
  "01147":
    "When Revealed: Each Drone minion engaged with your hero attacks. If no attacks were made this way, put the top card of your deck into play facedown, engaged with you as a Drone minion.",
  "01148":
    "When Revealed: Each player puts the top card of their deck into play facedown, engaged with them as a Drone minion. Place 1 threat here for each Drone minion in play.",
  "01152":
    "Attach to the villain.\nForced Response: After the villain takes damage, toughen it (give it a tough status card).\nHero Action: Exhaust your hero and spend [physical] [physical] resources → discard this card.",
  "01153":
    "Attach to the villain.\nThe villain gains retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\nHero Action: Exhaust your hero and spend [energy] [energy] resources → discard this card.",
  "01155":
    "Give to the T'Challa player.\nYou may flip to alter-ego form. Choose:\n• Exhaust T'Challa → remove Affairs of State from the game.\n• Choose and discard a Black Panther upgrade you control. Discard this card.",
  "01157": "Killmonger cannot take damage from Black Panther upgrades.\n(Black Panther's nemesis minion.)",
  "01158":
    "Surge.\nWhen Revealed: Toughen the villain and each minion engaged with you (give each of them a tough status card).\n[star] Boost: Toughen the villain (give it a tough status card).",
  "01160":
    "Give to the Jennifer Walters player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Jennifer Walters → remove Legal Work from the game.\n• Give the main scheme 1 acceleration token. Discard this card.",
  "01161": "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
  "01162": "X is equal to Titania's remaining hit points.\n(She-Hulk's nemesis minion.)",
  "01163":
    "Attach to the minion with the highest printed hit points. If there are no minions in play, this card gains surge.\nAttached minion gets +3 hit points.",
  "01165":
    "Give to the Peter Parker player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Peter Parker → remove Eviction Notice from the game.\n• Discard 1 card at random from your hand. This card gains surge. Discard this card.",
  "01166":
    "When Revealed: Each player places a random card from their hand facedown here.\nWhen Defeated: Return each facedown card here to its owner's hand.",
  "01167":
    "Quickstrike. (After this minion engages a player in hero form, it attacks that player.)\n(Spider-Man's nemesis minion.)",
  "01168":
    "When Revealed: Stun your hero (give it a stunned status card). If Vulture is in play, this card gains surge.\n[star] Boost: If this activation deals damage to a friendly character, stun that character (give it a stunned status card).",
  "01170":
    "Give to the Tony Stark player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Tony Stark → remove Business Problems from the game.\n• Exhaust each upgrade you control. Discard this card.",
  "01171": "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
  "01172":
    "Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\n(Iron Man's nemesis minion.)",
  "01175":
    "Give to the Carol Danvers player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Carol Danvers → remove Family Emergency from the game.\n• You are stunned. This card gains surge. Discard this card.",
  "01176": "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
  "01177":
    "[star] Forced Response: After Yon-Rogg attacks, place 1 threat on The Psyche-Magnitron.\n(Captain Marvel's nemesis minion.)",
  "01178":
    "Surge.\nWhen Revealed: Place 1 threat on the main scheme.\n[star] Boost: If the villain is making an undefended attack, place 1 threat on the main scheme.",
  "01180":
    "When Revealed: If Madame Hydra is not in play, find her and put her into play engaged with you. Place 2 additional threat here for each Hydra enemy in play.",
  "01182":
    "Guard. (The engaged player cannot attack any villain.)\nWhen Defeated: Deal the engaged player an encounter card.",
  "01183":
    "When Revealed: If M.O.D.O.K. is not in play, find him (search each game area where he could be, such as the encounter deck and discard pile, then shuffle) and put him into play engaged with you.",
  "01184": "Retaliate 2. (After this character is attacked, deal 2 damage to the attacker.)",
  "01185":
    "Surge. (When Revealed: Deal yourself 1 facedown encounter card.)\nAttach to the minion with the highest printed hit points and without another Biomechanical Upgrades attached.\nForced Interrupt: When attached minion would be defeated, heal all damage from it instead, then discard this card.",
  "01187":
    "When Revealed (Alter-Ego): This card gains surge (deal yourself 1 facedown encounter card).\nWhen Revealed (Hero): The villain attacks you.",
  "01188":
    "When Revealed: Discard an upgrade or support you control. If no cards were discarded this way, this card gains surge (deal yourself 1 facedown encounter card).",
  "01189":
    "When Revealed (Alter-Ego): This card gains surge (deal yourself 1 facedown encounter card).\nWhen Revealed (Hero): The villain and each minion engaged with you attacks you.",
  "01190":
    "When Revealed: Reveal your set-aside nemesis minion and put it into play engaged with you. Reveal your set-aside nemesis side scheme and put it into play. Shuffle the rest of your set-aside nemesis encounter set into the encounter deck. If your nemesis minion does not enter the game this way, this card gains surge.",
  "01191":
    "Surge. (When Revealed: Deal yourself 1 facedown encounter card.)\nWhen Revealed: Exhaust your identity card.",
  "01193":
    "Surge. (When Revealed: Deal yourself 1 facedown encounter card.)\nWhen Revealed: Reveal the top card of the encounter deck.",
  "02001a":
    "[star] Forced Interrupt: When Norman Osborn would attack, place 1 infamy counter on Criminal Enterprise instead (if he is stunned, remove that status card instead).\nForced Interrupt: When Norman Osborn would take any amount of damage, remove that many infamy counters from Criminal Enterprise instead.",
  "02002a":
    "[star] Forced Interrupt: When Norman Osborn would attack, place 2 infamy counters on Criminal Enterprise instead (if he is stunned, remove that status card instead).\nForced Interrupt: When Norman Osborn would take any amount of damage, remove that many infamy counters from Criminal Enterprise instead.",
  "02002b":
    "When Revealed: Deal 4 indirect damage to each player.\n[star] Forced Interrupt: When Green Goblin would scheme, remove 1 madness counter from State of Madness instead.",
  "02003a":
    "[star] Forced Interrupt: When Norman Osborn would attack, place 3 infamy counters on Criminal Enterprise instead (if he is stunned, remove that status card instead).\nForced Interrupt: When Norman Osborn would take any amount of damage, remove that many infamy counters from Criminal Enterprise instead.",
  "02003b":
    "When Revealed: Deal 4 damage to each player (this is not indirect damage).\n[star] Forced Interrupt: When Green Goblin would scheme, remove 2 madness counters from State of Madness instead.",
  "02004a":
    "Contents: Norman Osborn (I) and Norman Osborn (II). (Norman Osborn (II) and Norman Osborn (III) instead for expert mode.) Risky Business and Standard encounter sets. One modular encounter set (recommended: Goblin Gimmicks).\nSetup: Put the Criminal Enterprise environment into play. Shuffle the encounter deck. Advance to stage 1B.",
  "02006a":
    "Criminal Enterprise enters play with 2[per_hero] infamy counters on it. If there are no infamy counters here, flip Norman Osborn and Criminal Enterprise.",
  "02006b":
    "State of Madness enters play with 2[per_hero] madness counters on it. If there are no madness counters here, flip Green Goblin and State of Madness. (If this happens while Green Goblin is attacking, Norman Osborn finishes that attack with 0 ATK plus the boost icons.)",
  "02008":
    "Guard. (The engaged player cannot attack any villain.)\n[star] Boost: Place 1 infamy counter on Criminal Enterprise. If you cannot, remove 1 madness counter from State of Madness.",
  "02013":
    "When Revealed (Green Goblin): Green Goblin attacks the hero with the fewest remaining hit points. If no attack was made this way, this card gains surge.\nWhen Revealed (Norman Osborn): Discard the top card of your deck for each infamy counter on Criminal Enterprise.",
  "02014": "[star] Forced Response: After Green Goblin attacks and damages you, place 1 threat on the main scheme.",
  "02017a":
    "Contents: Green Goblin (I) and Green Goblin (II). (Green Goblin (II) and Green Goblin (III) instead for expert mode.) Mutagen Formula and Standard encounter sets. One modular encounter set (recommended: Goblin Gimmicks).\nSetup: Put a Goblin Thrall minion into play engaged with each player. Shuffle the encounter deck. Advance to stage 1B.",
  "02024":
    "Guard. (The engaged player cannot attack any villain.)\n[star] Boost: Put Goblin Thrall into play engaged with you.",
  "02025":
    "When Revealed: You are stunned (give your identity a stunned status card). If you were already stunned, take 2 damage.\n[star] Boost: After this activation ends, shuffle this card into the encounter deck.",
  "02027": "Each Goblin enemy (including Green Goblin) gets +1 ATK.\n[star] Boost: Put Goblin Nation into play.",
  "02028":
    "When Defeated: In player order, each player must discard 2 cards from the encounter deck and put each Goblin minion they discarded this way into play engaged with them.",
  "02030":
    "When Revealed: Green Goblin attacks you. If you are in alter-ego form, do not give the villain a boost card for this activation.\n[star] Boost: This card gets +1 boost icon ([boost]) if at least one Goblin minion is engaged with you.",
  "02031":
    "When Revealed (Alter-Ego): Green Goblin schemes. If at least 3 threat was placed by this activation, this card gains surge.\nWhen Revealed (Hero): Green Goblin attacks you. If at least 3 damage was dealt by this activation, this card gains surge.",
  "02035":
    "When Revealed: Choose to either spend 2 resources of any type or give the villain 1 facedown boost card.\n[star] Boost: Give the villain 1 additional boost card for this activation.",
  "02038":
    "Quickstrike. (After this minion engages a player in hero form, it attacks that player.)\n[star] Forced Response: After Scorpion attacks and damages a character, stun that character (give it a stunned status card).",
  "02040":
    "When Revealed: Scorpion attacks your hero. If no attack was made this way, you are stunned (give your identity a stunned status card).\n[star] Boost: You are stunned.",
  "02046":
    "When Revealed: Each player must choose to either spend [mental] [physical] resources or place 2 threat here.",
  "02049":
    'Attach to your identity card.\nResolve each "When Revealed" ability that you reveal 1 additional time (a new villain stage is not revealed by you).\nAlter-Ego Action: Spend a [mental] resource → discard this card.',
  "03001b":
    "Living Legend — Reduce the cost of the first ally played each round by 1 (no effect if an ally was already played this round).\nSetup: Search your deck and discard pile for the Captain America's Shield upgrade and add it to your hand. (Shuffle.)",
  "03002": "When Played: You may remove 2 threat from a scheme.",
  "03004":
    "Hero Action (attack): Deal 6 damage to an enemy. If you paid any [physical] for this card, stun that enemy (give it a stunned status card).",
  "03009":
    "+1 DEF.\nRestricted. (Max 2 restricted cards per character.)\nCaptain America gains retaliate 1. (After he is attacked, deal 1 damage to the attacker.)",
  "03011":
    "When Played: You may look at the top 3 cards of the encounter deck. For each treachery looked at this way, remove 1 threat from a scheme.",
  "03013": "When Played: You may deal 1 damage to each enemy.",
  "03014": "[star] As an additional cost for Wonder Man (this ally) to attack, you must discard 1 card from your hand.",
  "03019":
    "Response: After your turn begins, place 1 time counter here.\nAction: Put an Avenger ally from your hand into play with printed cost equal to or less than the number of time counters here. Then, discard Quinjet.",
  "03025":
    "Prerequisite (Avenger).\nWhen Played: Attach to a friendly character without a copy of Honorary Avenger attached.\nAttached character gets +1 hit point and gains the Avenger trait.",
  "03026":
    "Give to the Steve Rogers player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Steve Rogers → remove Man Out of Time from the game.\n• Discard half of the cards in your hand, rounded down. Discard this card.",
  "03028":
    "Quickstrike. (After this minion engages a player in hero form, it attacks that player.)\nWhile Baron Zemo is engaged with you, you cannot thwart.\n(Captain America's nemesis minion.)",
  "03029":
    "Guard. (The engaged player cannot attack any villain.)\nWhen Defeated: Deal the engaged player an encounter card.",
  "03030":
    "When Revealed: Each Hydra minion engaged with a hero attacks that hero. Each player who was not attacked this way finds a Hydra minion (search each game area where one could be, such as the encounter deck and discard pile, then shuffle) and puts it into play engaged with them.",
  "03031":
    "+2 ATK.\nWhen Played: Attach to an ally without a copy of Enraged attached.\n[star] Attached ally takes +1 consequential damage after it attacks.",
  "03032":
    "When Played: Attach to a side scheme without a copy of Followed attached.\nInterrupt: When attached scheme is defeated, deal 4 damage to an enemy.",
  "03034":
    "Uses (3 mental counters). (Enters play with 3 counters. When those are gone, discard this card.)\nHero Resource: Exhaust Enhanced Awareness and remove 1 mental counter from it → generate a [mental] resource.",
  "04001a": "Quick Draw — Action: Exhaust Hawkeye → ready Hawkeye's Bow.",
  "04001b":
    "Weapon of Choice — Action: Spend 1 resource of any type → search your deck and discard pile for Hawkeye's Bow and add it to your hand. (Shuffle.) (Limit once per phase.)",
  "04002":
    "+1 ATK.\nRestricted. (Max 2 restricted cards per character.)\nEach of your Arrow attacks gains ranged. (Ranged attacks ignore guard and retaliate.)",
  "04003":
    "You may play Arrow events attached to this card as if they were in your hand.\nHero Action: Exhaust Hawkeye's Quiver → search the top 5 cards of your deck for an Arrow event and attach it faceup to this card. (Shuffle.)",
  "04004":
    "Interrupt: When the villain initiates an attack against you, spend 1 resource of any type and return Mockingbird (this ally) to your hand → prevent all damage from this attack.",
  "04005":
    "Hero Action (attack): Exhaust Hawkeye's Bow → confuse an enemy (give it a confused status card) and deal 3 damage to it (5 damage instead if it is already confused).",
  "04007":
    "Hero Action (attack): Exhaust Hawkeye's Bow → stun an enemy (give it a stunned status card) and deal 3 damage to it (5 damage instead if it is already stunned).",
  "04008":
    "Hero Action (thwart): Exhaust Hawkeye's Bow → remove 3 threat from a scheme, ignoring any crisis icons ([crisis]) in play.",
  "04009":
    "Hero Action (attack): Exhaust Hawkeye's Bow → deal 6 damage to an enemy. This attack gains piercing. (Discard any tough status cards from the target before dealing damage.)",
  "04012":
    "[star] Black Knight's basic attack gains piercing. (Discard any tough status cards from the target before dealing damage.)",
  "04013":
    "Action: Goliath (this ally) gets +4 ATK until the end of the phase. At the end of the phase, discard Goliath. (Max once per phase.)",
  "04014": "Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)",
  "04015":
    "When Played: Attach to an Avenger ally without a copy of Sky Cycle attached.\nAttached ally gains the Aerial trait.\nAction: Exhaust Sky Cycle → ready attached ally.",
  "04017": "Hero Action: Toughen an ally you control (give it a tough status card).",
  "04020":
    "Toughness. (Give this character a tough status card when it enters play.)\n[star] War Machine's basic attack gains ranged. (Ranged attacks ignore guard and retaliate.)",
  "04026":
    "Give to the Clint Barton player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Clint Barton → remove Criminal Past from the game.\n• Discard Hawkeye's Bow from play. Discard this card.",
  "04027":
    "Quickstrike.\n[star] Crossfire's attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)\n(Hawkeye's nemesis minion.)\n[star] Boost: If this card resolves during an attack, that attack gains piercing.",
  "04028":
    "When Revealed: The Clint Barton player searches their hand, deck, discard pile, and play area for Mockingbird and tucks her faceup beneath this card. (Shuffle.) When this scheme is defeated, return the tucked Mockingbird to her owner's hand.",
  "04029":
    "Attach to Crossfire, if able. If you cannot, attach to the villain.\n[star] Attached enemy's attacks gain ranged. (Ranged attacks ignore retaliate.)\nHero Action: Exhaust your hero and spend a [wild] resource → discard Crossfire's Rifle.",
  "04030":
    "When Revealed (Alter-Ego): Place 3 threat on the main scheme.\nWhen Revealed (Hero): Deal 3 damage to your hero.",
  "04031a":
    "Superhuman Agility — Interrupt: When you play an aspect card, Spider-Woman gets +1 THW, +1 ATK, and +1 DEF until the end of the round. (Limit once per round for each aspect.)",
  "04033":
    "Hero Resource: Exhaust Finesse → generate a [wild] resource for an aspect card (its resource cost or a cost within its ability).",
  "04034":
    "Alter-Ego Action: Exhaust Jessica Drew's Apartment → search the top 5 cards of your deck for an aspect card and add it to your hand. (Shuffle.)",
  "04035":
    "Hero Action (attack): Deal 5 damage to an enemy.\n(This card is both a Spider-Woman card and an Aggression card.)",
  "04036": "Hero Action: Stun and confuse an enemy.\n(This card is both a Spider-Woman card and a Leadership card.)",
  "04037":
    "Hero Action: Heal 3 damage from Spider-Woman and give her a tough status card.\n(This card is both a Spider-Woman card and a Protection card.)",
  "04038":
    "Hero Action (thwart): Remove a total of 3 threat from among schemes in play.\n(This card is both a Spider-Woman card and a Justice card.)",
  "04039": "Hero Action: Ready Spider-Woman. She gains the Aerial trait until the end of the round.",
  "04040": "When Played: You may stun and confuse a minion (give it a stunned status card and a confused status card).",
  "04044":
    "Hero Action (attack): Deal 3 damage to an enemy. This attack gains piercing. (Discard any tough status cards from the target before dealing damage.)",
  "04045": "When Played: You may remove 3[per_hero] threat from a side scheme.",
  "04053":
    "Give to the Jessica Drew player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Jessica Drew → remove Uncertain Loyalties from the game.\n• Place 3 threat on the main scheme. Discard this card.",
  "04055": "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
  "04057":
    "When Revealed: Each Hydra minion engaged with a hero attacks that hero. Each player who was not attacked this way finds a Hydra minion (search each game area where one could be, such as the encounter deck and discard pile, then shuffle) and puts it into play engaged with them.",
  "04058":
    "[star] While Crossbones has a Weapon attachment, his attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)",
  "04059":
    "[star] While Crossbones has a Weapon attachment, his attacks gain piercing.\nWhen Revealed: Search the encounter deck and discard pile for Crossbones' Machine Gun and attach it to Crossbones. (Shuffle.)",
  "04060":
    "[star] While Crossbones has a Weapon attachment, his attacks gain piercing.\nWhen Revealed: Reveal the top card of the Experimental Weapons deck.",
  "04061": "When Revealed: Reveal the top card of the Experimental Weapons deck.",
  "04061b":
    "Contents: Crossbones (I) and Crossbones (II). Crossbones, Experimental Weapons, and Standard encounter sets. Three modular sets (Hydra Assault, Weapon Master, and Legions of Hydra).\nSetup: Create the Experimental Weapons deck and set it next to the main scheme deck (shuffle the Experimental Weapons set; see rulebook, page 5).",
  "04064":
    "Attach to Crossbones. Uses (2[per_hero] ammo counters).\n[star] Forced Interrupt: When Crossbones attacks you, remove 1 ammo counter from this card and discard the top card of the encounter deck → take indirect damage equal to the number of boost icons on the discarded card.",
  "04067":
    "When Revealed (Alter-Ego): This card gains surge.\nWhen Revealed (Hero): Discard X cards from the top of the encounter deck, where X is Crossbones' ATK. Take 1 indirect damage for each boost icon discarded this way.",
  "04068":
    "When Revealed: Toughen the villain (give it a tough status card). If you cannot, heal 3 damage from it instead.\n[star] Boost: Toughen the villain. If you cannot, heal 3 damage from it instead.",
  "04071":
    "When Revealed: Discard 1[per_hero] cards from the top of the encounter deck. Place 1 additional threat here for each boost icon on cards discarded this way.",
  "04072":
    "Attach to the villain.\n[star] Attached villain's attacks gain ranged. (Ranged attacks ignore retaliate.)\nHero Action: Spend [energy] [physical] resources → discard this card.",
  "04073":
    "Attach to the villain.\nAttached villain gains retaliate 1.\nHero Action: Spend [energy] [mental] resources → discard this card.",
  "04074":
    "Attach to the villain.\n[star] Forced Response: After attached villain attacks and damages you, discard 1 card from your hand.\nHero Action: Spend [mental] [physical] resources → discard this card.",
  "04075": "Attach to the villain.\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.",
  "04077":
    "Absorbing Man gains the trait of each environment in play.\nWhen Revealed: If Super Absorbing Power is in play, deal 1 encounter card to each player. Otherwise, search the encounter deck and discard pile for Super Absorbing Power and reveal it. (Shuffle.)",
  "04078":
    "Absorbing Man gains the trait of each environment in play.\n[star] Forced Response: After Absorbing Man activates against you, if he has the:\n• Ice or Stone trait, place 1 threat on the main scheme.\n• Metal or Wood trait, take 1 indirect damage.",
  "04079":
    "[star] Forced Response: After resolving step one of the villain phase, place 1 delay counter here.\nForced Interrupt: When an environment enters play, discard each other environment in play.\nIf this stage is completed, the players lose the game.",
  "04083":
    "Surge.\nForced Response: After Absorbing Man makes an undefended attack against you, discard 1 resource icon from your hand (2 resource icons instead if there are 5 or more delay counters on the main scheme).\n[star] Boost: Put this card into play.",
  "04086":
    "When Revealed (Alter-Ego): Absorbing Man schemes. If Absorbing Man has the Stone trait, he gets +1 SCH for this activation.\nWhen Revealed (Hero): Absorbing Man attacks you. If Absorbing Man has the Stone trait, he gets +1 ATK for this activation.",
  "04087":
    "When Revealed (Alter-Ego): Place 2 threat on the main scheme (3 threat instead if Absorbing Man has the Metal trait).\nWhen Revealed (Hero): Take 3 indirect damage (4 indirect damage instead if Absorbing Man has the Metal trait).",
  "04088":
    "When Revealed: Discard 1 card at random from your hand. If Absorbing Man has the Wood trait, discard 1 card you control.\n[star] Boost: If Absorbing Man has the Stone or Wood trait, you are stunned.",
  "04089":
    "When Revealed: If Absorbing Man has the:\n• Ice trait, exhaust your identity.\n• Metal trait, toughen Absorbing Man and heal 1 damage from him.\n• Stone trait, give Absorbing Man 1 facedown boost card.\n• Wood trait, discard 1 card at random from your hand.",
  "04090":
    "When Revealed: You are stunned. If Absorbing Man has the Ice trait, take 2 indirect damage.\n[star] Boost: If Absorbing Man has the Ice or Metal trait, toughen him (give him a tough status card).",
  "04091":
    "When Revealed: Each player must choose to either spend a [energy] resource or take 2 indirect damage (3 indirect damage instead if there are 5 or more delay counters on the main scheme).",
  "04092": "Absorbing Man gains the Ice, Metal, Stone, and Wood traits.\n[star] Boost: Reveal this card.",
  "04099":
    "Response: After you play White Tiger from your hand, spend a [mental] resource → remove 3 threat from a scheme.",
  "04101":
    "[star] Hydra Hunter's attacks gain piercing and ranged.\n[star] Boost: If you are in hero form, take 1 damage. Otherwise, place 1 threat on the main scheme.",
  "04102":
    "Attach to Taskmaster.\n[star] Taskmaster's attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)\nHero Action: Exhaust your hero and spend [mental] [physical] resources → discard this card.",
  "04103":
    "Attach to Taskmaster.\nTaskmaster gains retaliate 1.\nHero Action: Exhaust your hero and spend [mental] [physical] resources → discard this card.",
  "04104":
    "Attach to Taskmaster.\nForced Interrupt: When a player attacks Taskmaster, prevent all damage that would be dealt to Taskmaster and deal an equal amount of damage to that player's identity instead. Then, discard Photographic Reflexes. (Max once per attack.)",
  "04105":
    "When Revealed (Alter-Ego): Discard the top 5 cards of your deck. If a Thwart card was discarded this way, Taskmaster schemes.\nWhen Revealed (Hero): Discard the top 5 cards of your deck. If an Attack card was discarded this way, Taskmaster attacks you.",
  "04107":
    "When Revealed: Tuck 1 random set-aside Captive ally facedown beneath this scheme. When this scheme is defeated, the player who defeated it takes that ally into their hand and removes this scheme from the game.",
  "04108": "Forced Response: After a minion enters play, toughen it (give it a tough status card).",
  "04110":
    "Retaliate 1.\nWhen Revealed: Search the encounter deck and discard pile for the Test Subjects side scheme and reveal it. (Shuffle.)",
  "04111":
    "Retaliate 1.\nWhen Revealed: Each player searches the encounter deck and discard pile for a minion and reveals it. (Shuffle.)",
  "04113":
    "[star] Forced Response: After resolving step one of the villain phase, place 1 test counter here. Then, if there are 3 or more test counters here, discard cards from the top of the encounter deck until a minion is discarded. Put that minion into play engaged with the first player and remove 3 test counters from this scheme.\nIf this stage is completed, the players lose the game.",
  "04114":
    "Toughness.\n[star] Ultimate Bio-Servant gets +1 ATK for each attachment on it.\n[star] Boost: Toughen the villain (give it a tough status card).",
  "04115":
    "When Revealed: Discard cards from the top of the encounter deck until a Tech attachment is discarded. Attach that card to Zola's Mutate (ignoring its attach restrictions).\n[star] Boost: Shuffle Zola's Mutate into the encounter deck.",
  "04117":
    "Attach to the minion with the most remaining hit points without a copy of Defensive Programming attached. If you cannot, this card gains surge.\nAttached minion gets +2 hit points and gains guard.",
  "04118":
    "Attach to the minion with the most remaining hit points without a copy of Pain Inhibitors attached. If you cannot, this card gains surge.\nAttached minion gets +2 hit points and gains retaliate 1.",
  "04119":
    "Attach to the minion with the most remaining hit points without a copy of Neurological Implants attached. If you cannot, this card gains surge.\nAttached minion gets +2 hit points.",
  "04121":
    "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)\nWhen Revealed: Place 1 test counter on the main scheme.\n[star] Boost: Place 1 test counter on the main scheme.",
  "04122":
    "When Revealed: Each player searches their deck, discard pile, and hand for a hero-specific ally and tucks it facedown beneath this scheme. (Shuffle.) Place X threat here, where X is the total cost of all allies beneath it.\nWhen Defeated: Remove this scheme from the game and return each ally beneath it to its owner's hand.",
  "04123":
    "When Defeated: The first player discards cards from the top of the encounter deck until a minion is discarded. Reveal that minion.",
  "04128":
    "[star] Forced Response: After resolving step one of the villain phase, reveal the top card of the side-scheme deck and put it into play.",
  "04128b":
    "Contents: Red Skull (I) and Red Skull (II). Red Skull and Standard encounter sets. Two modular encounter sets (Hydra Assault and Hydra Patrol).\nSetup: Put The Red House into play. Shuffle every other encounter side scheme into the side-scheme deck and set it next to the encounter deck (see insert). Set The Sleeper aside, out of play.",
  "04129":
    "[star] Forced Response: After resolving step one of the villain phase, reveal the top card of the side-scheme deck and put it into play.\nIf this stage is completed, the players lose the game.",
  "04131": "Toughness.\n[star] Boost: Toughen the villain and give it another boost card.",
  "04132":
    "Attach to Red Skull.\n[star] Red Skull's attacks gain piercing and ranged.\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.\n[star] Boost: Attach to Red Skull.",
  "04133":
    "Attach to Red Skull.\nRed Skull gains retaliate 1.\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.",
  "04134":
    "Attach to Red Skull.\n[star] Forced Interrupt: When Red Skull activates, give him an additional boost card for each side scheme in play. Then, discard this card. (Max once per activation.)",
  "04135":
    "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)\nAttach to a side scheme.\nForced Interrupt: When attached side scheme is defeated, deal the first player an encounter card.",
  "04136":
    "When Revealed: For each side scheme in play, choose and exhaust a character you control.\n[star] Boost: Choose and exhaust a character you control.",
  "04137":
    "When Revealed: Place 2 threat on each scheme in play.\n[star] Boost: Toughen Red Skull (give him a tough status card).",
  "04138":
    "When Revealed (Alter-Ego): Toughen Red Skull (give him a tough status card). Red Skull schemes.\nWhen Revealed (Hero): Toughen Red Skull (give him a tough status card). Red Skull attacks you.",
  "04147":
    "When Revealed: Each Hydra minion engaged with a hero attacks that hero. Each player who was not attacked this way finds a Hydra minion (search each game area where one could be, such as the encounter deck and discard pile, then shuffle) and puts it into play engaged with them.",
  "04148":
    "Attach to the villain.\n[star] Attached villain's attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)\nHero Action: Spend [mental] [physical] resources → discard this card.",
  "04149":
    "Attach to the villain.\n[star] Attached villain's attacks gain ranged. (Ranged attacks ignore retaliate.)\nHero Action: Spend [mental] [physical] resources → discard this card.",
  "04150":
    "When Revealed (Alter-Ego): The villain schemes. If they have a Weapon attachment, this card gains surge.\nWhen Revealed (Hero): The villain attacks you. If they have a Weapon attachment, this card gains surge.",
  "04151":
    "When Revealed (Alter-Ego): You are confused. Place 1 threat on the main scheme (2 threat instead if you were already confused).\nWhen Revealed (Hero): You are stunned. Deal 1 damage to your hero (2 damage instead if you were already stunned).",
  "04153": "Guard.\nWhen Defeated: Deal the engaged player an encounter card.",
  "04154":
    "When Defeated: Each player searches the encounter deck and discard pile for a Hydra minion and puts it into play engaged with them. (Shuffle.)",
  "04155":
    "Setup. (This card begins the game in play.)\nHero Action: Discard this card and remove it from the campaign log → ready your hero and heal 5 damage from them.",
  "04156":
    "Setup. (This card begins the game in play.)\nHero Action: Discard this card and remove it from the campaign log → draw 5 cards.",
  "04157":
    "Setup. (This card begins the game in play.)\nHero Action: Discard this card and remove it from the campaign log → search your deck and discard pile for an ally, put it into play, and toughen it (give it a tough status card). (Shuffle.)",
  "04158":
    "Setup. (This card begins the game in play.)\nHero Action: Discard this card and remove it from the campaign log → deal 5 damage to the villain and each enemy engaged with you.",
  "04159a":
    "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +2 hit points.\nYour hero gets +1 THW.",
  "04159b":
    "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +2 hit points.\nYour hero gets +1 THW.\nResponse: After you defeat a side scheme, exhaust this card → draw 1 card.",
  "04160a":
    "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +1 hit point.\nYour hero gets +1 ATK.",
  "04160b":
    "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +1 hit point.\nYour hero gets +1 ATK.\nHero Response: After you defeat a minion, exhaust this card → draw 1 card.",
  "04161a":
    "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +3 hit points.\nYour hero gets +1 DEF.",
  "04161b":
    "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +3 hit points.\nYour hero gets +1 DEF.\nHero Response: After you defend against an attack, exhaust this card → draw 1 card.",
  "04162a":
    "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +4 hit points.\nYour alter-ego gets +1 REC.",
  "04162b":
    "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +4 hit points.\nYour alter-ego gets +1 REC.\nResponse: After you use your REC, exhaust this card → draw 1 card.",
  "05001a":
    "Morphogenetics — Response: After you play an Attack, Thwart, or Defense event, exhaust Ms. Marvel → return that event to your hand.",
  "05002":
    "Interrupt: When Red Dagger (this ally) is defeated, spend 2 resources of different types → deal 2 damage to an enemy and return Red Dagger to your hand.",
  "05007":
    "Alter-Ego Action: Exhaust Bruno Carrelli → attach 1 card from your hand facedown here.\nAction: Exhaust Bruno Carrelli → add up to 3 cards attached here to your hand.",
  "05010":
    "Hero Interrupt: When you play an Attack event, exhaust Embiggen! → increase each instance of damage that event deals by 2.",
  "05011":
    "Hero Interrupt: When you play a Thwart event, exhaust Shrink → increase each instance of threat that event removes by 2.",
  "05012":
    "Interrupt: When an enemy initiates an attack against you, spend a [energy] resource → deal 2 damage to that enemy. (If it is defeated, its attack ends.)",
  "05014":
    "Hero Interrupt (defense): When a boost card is turned faceup while the villain attacks, cancel all boost icons ([boost]) on that card. Then, deal 1 damage to the villain for each boost icon canceled this way.",
  "05015":
    "Hero Action (attack): Stun an enemy (give it a stunned status card). If you paid any [physical] for this card, deal 3 damage to that enemy.",
  "05018":
    "[star] You may play Lockjaw (this ally) from your discard pile during your turn (paying his resource cost).",
  "05023":
    "When Played: Attach to an identity without a copy of Endurance attached.\nAttached identity gets +3 hit points. (This increases that identity's maximum and remaining hit points.)",
  "05024":
    "Uses (3 energy counters). (Enters play with 3 counters. When those are gone, discard this card.)\nHero Resource: Exhaust Enhanced Reflexes and remove 1 energy counter from it → generate a [energy] resource.",
  "05025":
    "Give to the Kamala Khan player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Kamala Khan → remove Home by Dawn from the game.\n• Discard 1 Persona support you control. If no support was discarded this way, this card gains surge. Discard this card.",
  "05026": "When Revealed: Discard the top card of each player's deck for each ally and Persona support in play.",
  "05029":
    "When Revealed: Exhaust each Persona support in play. For each support exhausted this way, the villain heals 1 damage. If no Persona support was exhausted this way, this card gains surge.",
  "05030":
    "Hero Action (attack): Deal 3 damage to an enemy. Deal 3 damage to another enemy (both are part of the same attack).",
  "05031":
    "Hero Action (attack): Confuse an enemy (give it a confused status card). If you paid any [physical] for this card, deal 3 damage to that enemy.",
  "05033": "+2 REC.\nWhen Played: Attach to an identity without a copy of Down Time attached.",
  "06001b":
    "Worthy — Action: Search your deck and discard pile for the Mjolnir upgrade and add it to your hand. (Shuffle.) (Limit once per round.)",
  "06002": "When Played: You may ready Thor or Odinson.",
  "06004":
    "Alter-Ego Action: Search your deck and discard pile for a card with the Asgard trait and add it to your hand. (Shuffle.)",
  "06006":
    "Hero Action: Spend X [energy] resources → deal X damage to the villain and each minion engaged with you. This damage ignores tough status cards if you have the Aerial trait.",
  "06009": "+1 ATK.\nRestricted. (Max 2 restricted cards per character.)\nThor gains the Aerial trait.",
  "06010": "You get +5 hit points. (This increases your maximum and remaining hit points.)",
  "06011": "[star] Reduce the cost to play Hercules (this ally) by 1 for each minion engaged with you.",
  "06012": "When Played: You may deal 2 damage to a minion (3 damage instead if you paid any [energy] for this card).",
  "06018":
    "When Played: Attach to an identity without a copy of Battle Fury attached.\nResponse: After your hero attacks and defeats a minion, deal 1 damage to your hero and discard Battle Fury → ready your hero.",
  "06019":
    "Restricted. (Max 2 restricted cards per character.)\nResponse: After your hero attacks an enemy (with a basic attack or an (attack) ability), spend a [physical] resource → deal 2 damage to an enemy.",
  "06020":
    "When Played: You may look at the top 3 cards of the encounter deck. Discard 1 of them and put the others back in any order.",
  "06021": "Hero Action: Toughen your hero (give it a tough status card).",
  "06026":
    "Give to the Odinson player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Odinson → remove Odin's Anger from the game.\n• Discard Mjolnir from your hand or from play. You are stunned. Discard this card.",
  "06028":
    "Forced Interrupt: When Loki would be defeated, discard the top card of the encounter deck. If that card is a treachery, heal all damage from Loki instead.\n(Thor's nemesis minion.)",
  "06029":
    "Toughness. (Give this character a tough status card when it enters play.)\n[star] Boost: If the villain is attacking and this attack deals damage to a character, stun that character (give it a stunned status card).",
  "06031":
    "When Played: Attach to the main scheme without a copy of Under Surveillance attached.\nIncrease the target threat value of attached scheme by 4.",
  "06033": "Action: Heal 4 damage from an identity (5 damage instead if you paid any [mental] for this card).",
  "06034":
    "Uses (3 physical counters). (Enters play with 3 counters. When those are gone, discard this card.)\nHero Resource: Exhaust Enhanced Physique and remove 1 physical counter from it → generate a [physical] resource.",
  "07001":
    "[star] Forced Response: After step one of the villain phase, place 1 threat on each side scheme. Move the active counter to the villain whose scheme has the most threat. (If there is a tie, the first player chooses.)\nIf this stage is completed, the players lose the game.",
  "07005":
    "Attach to the active villain's side scheme.\nThreat cannot be removed from attached scheme by thwarting.\nHero Action: The villain corresponding to the attached side scheme attacks you. Then, discard this card.",
  "07008": "Guard. (The engaged player cannot attack any villain.)",
  "07009":
    "Surge.\n[star] Boost: Move the active counter to the villain whose side scheme has the least threat. If you are in hero form, that villain attacks you after this attack. That attack does not get a boost card.",
  "07011":
    "When Revealed: Choose to either discard an upgrade you control or place 1 threat on the active villain's side scheme for each upgrade you control. If you do not control any upgrades (even if you just discarded the last one), this card gains surge.\n[star] Boost: If this attack is undefended, discard an upgrade you control.",
  "07012":
    "When Revealed (Alter-Ego): Wrecker schemes. Then, move the active counter to the villain whose side scheme has the least threat.\nWhen Revealed (Hero): Wrecker attacks you. Then, move the active counter to the villain whose side scheme has the least threat.",
  "07014":
    "When Revealed: The active villain heals 3 hit points. Toughen that villain (give him a tough status card).\n[star] Boost: Move the active counter to the villain with the least threat on his side scheme. That villain schemes (after this activation).",
  "07019":
    "Thunderball's Side Scheme.\nThis card cannot leave play while Thunderball is in play.\nGamma Blast — Forced Response: After threat is placed here, if there is 10 or more threat here, stun each friendly character (give each of them a stunned status card). Remove all but 3 threat from this scheme.",
  "07023": "Guard. (The engaged player cannot attack any villain.)",
  "07026":
    "When Revealed: Choose to either discard an upgrade you control or place 1 threat on the active villain's side scheme for each upgrade you control. If you do not control any upgrades (even if you just discarded the last one), this card gains surge.\n[star] Boost: If this attack is undefended, discard an upgrade you control.",
  "07029":
    "When Revealed: The active villain heals 3 hit points. Toughen that villain (give him a tough status card).\n[star] Boost: Move the active counter to the villain with the least threat on his side scheme. That villain schemes (after this activation).",
  "07032":
    "Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\n[star] When Piledriver schemes, place the threat on his side scheme instead of the main scheme.",
  "07033":
    "Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\n[star] When Piledriver schemes, place the threat on his side scheme instead of the main scheme.",
  "07034":
    "Piledriver's Side Scheme.\nThis card cannot leave play while Piledriver is in play.\nPile Drive — Forced Response: After threat is placed here, if there is 10 or more threat here, each player discards the upgrade or support they control with the highest cost. Remove all but 3 threat from this scheme.",
  "07036":
    "Attach to the active villain's side scheme.\nThreat cannot be removed from attached scheme by thwarting.\nHero Action: The villain corresponding to the attached side scheme attacks you. Then, discard this card.",
  "07037": "Guard. (The engaged player cannot attack any villain.)",
  "07041":
    "When Revealed: The active villain heals 3 hit points. Toughen that villain (give him a tough status card).\n[star] Boost: Move the active counter to the villain with the least threat on his side scheme. That villain schemes (after this activation).",
  "07043":
    "When Revealed: You are confused (give your identity a confused status card). If you were already confused, Piledriver schemes.\n[star] Boost: Toughen the active villain (give him a tough status card). If he already had a tough status card, place 2 threat on his scheme.",
  "07044":
    "When Revealed (Alter-Ego): Piledriver schemes. If Piledriver has a tough status card, he gets +2 SCH for this activation.\nWhen Revealed (Hero): Piledriver attacks you. If Piledriver has a tough status card, he gets +2 ATK for this activation.",
  "07045":
    "When Revealed: Remove each stunned and confused status card from each villain. If no status cards were removed this way, this card gains surge.\n[star] Boost: You are confused (give your identity a confused status card).",
  "07046":
    "[star] When Bulldozer schemes, place the threat on his side scheme instead of the main scheme.\n[star] Forced Interrupt: When Bulldozer attacks, the attack gains overkill. (If this attack defeats an ally, deal the damage beyond its hit points to the identity of that ally's controller.)",
  "07047":
    "[star] When Bulldozer schemes, place the threat on his side scheme instead of the main scheme.\n[star] Forced Interrupt: When Bulldozer attacks, the attack gains overkill. (If this attack defeats an ally, deal the damage beyond its hit points to the identity of that ally's controller.)",
  "07050":
    "Attach to the active villain's side scheme.\nThreat cannot be removed from attached scheme by thwarting.\nHero Action: The villain corresponding to the attached side scheme attacks you. Then, discard this card.",
  "07052": "Guard. (The engaged player cannot attack any villain.)",
  "07056":
    "When Revealed: Choose to either discard an upgrade you control or place 1 threat on the active villain's side scheme for each upgrade you control. If you do not control any upgrades (even if you just discarded the last one), this card gains surge.\n[star] Boost: If this attack is undefended, discard an upgrade you control.",
  "07058":
    "When Revealed: Discard 1 card at random from your hand. If you are in hero form, take damage equal to that card's printed cost. If you are in alter-ego form, place threat on Bulldozer's side scheme equal to that card's printed cost.",
  "07059":
    "When Revealed: Discard the top X cards of your deck, where X is Bulldozer's ATK. Place 1 threat on Bulldozer's side scheme for each different card type discarded this way.",
  "08001a":
    "Widowmaker — Response: After you resolve the ability of a Preparation card you control, deal 1 damage to an enemy.",
  "08002": "[star] Reduce the cost to play Winter Soldier (this ally) by 1 for each Preparation card you control.",
  "08003":
    "Action (thwart): Remove 4 threat from a scheme. Confuse the villain (give the villain a confused status card).",
  "08004":
    "Hero Action: Make the following 3 attacks in order (each one is a separate attack):\n• Deal 1 damage to an enemy.\n• Deal 2 damage to an enemy.\n• Deal 3 damage to an enemy.",
  "08006":
    "Hero Interrupt (attack): When a boost card is turned faceup, discard Attacrobatics → cancel the boost icons on that card (it must have at least 1). Deal 1 damage to the villain for each boost icon canceled this way.",
  "08009":
    "+1 DEF.\nHero Response: After you resolve the ability of a Preparation card you control, exhaust Synth-Suit → ready Black Widow.",
  "08010":
    "Hero Response (attack): After a minion enters play (quickstrike resolves first), discard Widow's Bite → deal 2 damage to that minion and stun it (give it a stunned status card).",
  "08011":
    "When Played: You may search your deck and discard pile for a Preparation card and add it to your hand. (Shuffle.)",
  "08012": "Response: After a minion schemes, exhaust Quake (this ally) → deal 2 damage to that minion.",
  "08023":
    "Prerequisite (Avenger). (Play this card only if your identity has the Avenger trait.)\nResource: Exhaust Quincarrier → generate a [wild] resource.",
  "08025":
    "Give to the Natasha Romanoff player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Natasha Romanoff → remove Burn Notice from the game.\n• Discard the Preparation card you control with the highest cost. If you cannot, this card gains surge. Discard this card.",
  "08027": "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
  "08028": "Guard. (The engaged player cannot attack any villain.)",
  "09001a":
    'Spell Mastery — Action: Exhaust Doctor Strange and pay the cost of the top card of the Invocation deck → resolve the "Special" ability on that card.',
  "09002":
    "Action: Exhaust Wong (this ally) → choose to either heal 1 damage from your identity or discard the top card of the Invocation deck.",
  "09006":
    "Alter-Ego Action: Search your deck and discard pile for a Doctor Strange card and add it to your hand. (Shuffle.)",
  "09010":
    "+1 THW. +1 ATK. +1 DEF.\nTemporary. (Discard this card at the end of the round.)\nWhen Played: Attach to an identity.",
  "09012":
    "When Played: You may search the top 5 cards of your deck for an event card and add it to your hand. (Shuffle.)",
  "09013": "Interrupt: When Clea (this ally) is defeated, shuffle her into her owner's deck.",
  "09014":
    "When Played: Place 2 mystic counters here.\n[star] Interrupt: When Iron Fist (this ally) attacks an enemy, remove 1 mystic counter from him → stun that enemy and deal 1 damage to it.",
  "09019":
    "Uses (3 medical counters).\nAction: Exhaust The Night Nurse and remove 1 medical counter from her → heal 1 damage from a hero and discard 1 status card (of any type) from it.",
  "09020":
    "When Played: Attach to an identity without a copy of Unflappable attached.\nResponse: After you defend against an attack and take no damage (ignore damage from boost abilities), exhaust Unflappable → draw 1 card.",
  "09021": "Interrupt: When a hero would take any amount of damage, reduce that amount by 1.",
  "09026":
    "Prerequisite (Mystic). (Play this card only if your identity has the Mystic trait.)\nYou get +1 hand size while in hero form.",
  "09027":
    "Give to the Stephen Strange player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Stephen Strange → remove Physical Toll from the game.\n• The next event you play costs 3 additional resources. Discard this card after you play an event.",
  "09028":
    "[star] Forced Interrupt: When Baron Mordo attacks you, discard the top card of your deck. If that card's printed resource has:\n[physical] – You are stunned.\n[energy] – Take 2 damage.\n[mental] – You are confused.\n[wild] – All of the above.\n(Doctor Strange's nemesis minion.)",
  "09030":
    "Attach to your hero. (If you are in alter-ego form, discard this card.)\nForced Interrupt: When you play an event, cancel its effects and discard it. Then, discard this card.",
  "09031":
    "When Revealed (Alter-Ego): Discard a card from your hand with the highest cost. Place threat on the main scheme equal to the printed cost of that card.\nWhen Revealed (Hero): Discard a card from your hand with the highest cost. Take damage equal to the printed cost of that card.",
  "09032":
    "Special: Stun an enemy (give it a stunned status card) and deal 7 damage to it. Place this card in the Invocation deck discard pile.",
  "09033":
    "Special: Confuse the villain (give the villain a confused status card) and remove 4 threat from a scheme. Place this card in the Invocation deck discard pile.",
  "09034":
    "Special: Toughen up to 3 characters (give each of them a tough status card). Place this card in the Invocation deck discard pile.",
  "09037": "Interrupt: When your hero makes a basic attack, it gets +2 ATK for that attack.",
  "09039": "Reduce the cost to play each upgrade on Iron Man (this ally) by 1.",
  "10001a": "Enraged — Forced Interrupt: When your turn ends, discard your hand.",
  "11007a":
    "Contents: Kang (I), each Kang (II), and Kang (III). Kang and Standard encounter sets. One modular encounter set (recommended: Temporal).\nSetup: Set each Kang (II), Kang (III), and each Kang's Dominion side scheme aside. Remove each player's obligation cards from the game. Shuffle the encounter deck.",
  "11008a":
    "When Revealed: Place 1 acceleration token here for each side scheme in play, then discard each side scheme. Each player reveals a random stage 3A in turn order. Remove any unused stage 3 schemes from the game.",
  "11009a":
    "When Revealed: Create your own game area and place this scheme in it. Add Kang (Immortus) to the game area and deal yourself an encounter card.\n(Environment cards are considered to be in every game area.)",
  "11010a":
    "When Revealed: Create your own game area and place this scheme in it. Add Kang (Iron Lad) to the game area and deal yourself an encounter card.\n(Environment cards are considered to be in every game area.)",
  "11010b":
    "Forced Response: After this stage is completed, place 1 set-aside Kang's Dominion facedown under stage 4A. At the end of the phase, remove Kang (Iron Lad) and this stage from the game and combine your game area with another game area.\nIf all the players at this stage are defeated, this stage is completed.",
  "11011a":
    "When Revealed: Create your own game area and place this scheme in it. Add Kang (Rama-Tut) to the game area and deal yourself an encounter card.\n(Environment cards are considered to be in every game area.)",
  "11012a":
    "When Revealed: Create your own game area and place this scheme in it. Add Kang (Scarlet Centurion) to the game area and deal yourself an encounter card.\n(Environment cards are considered to be in every game area.)",
  "11013a":
    "When Revealed: Reveal Kang (III) and add him to the game area. Reveal each facedown Kang's Dominion under this stage.",
  "13001c":
    "[star] Threat you remove using your basic thwart power (THW) can be divided among schemes as you choose.\n[star] Damage you deal using your basic attack power (ATK) can be divided among enemies as you choose.",
  "14001a":
    "Super Speed — Response: After you use one of Quicksilver's basic powers (THW, ATK, or DEF), ready him. (Limit once per phase.) (Removing a stunned or confused status card instead does not count.)",
};
