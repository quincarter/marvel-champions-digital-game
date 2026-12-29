/**
 * The English wording of every V2-style scan whose rules text differs from the official printing in either language,
 * by the V2 scan's file name (`art/v2-scans.ts`): bluefireF5ran's own list (issue #1539). A scan filed twice under two
 * codes is listed once, under the one the game draws. Data only, loaded on demand: `art/v2-text.ts` says how it is used.
 */
export const V2_TEXT_EN: Readonly<Record<string, string>> = {
  "01002":
    "When Played: Discard the top 2 cards of your deck. Add each card with a printed [mental] resource discarded this way to your hand.",
  "01007":
    "When Played: Attach to a minion.\nForced Interrupt: When attached minion is defeated, remove 3 threat from a scheme.",
  "01008":
    "Uses (3 web counters). (Enters play with 3 counters. When those are gone, discard this card.)\nHero Resource: Exhaust Web-Shooter and remove 1 web counter from it → generate a [wild] resource.",
  "01009":
    "Prerequisite (hero form).\nWhen Played: Attach to an enemy without a copy of Webbed Up attached.\n[star] Forced Interrupt: When attached enemy would attack, discard Webbed Up instead. Then, stun that enemy.",
  "01010a":
    "Rechannel — Action: Spend a [energy] resource and heal 1 damage from Captain Marvel → draw 1 card. (Limit once per round.) (You cannot pay this cost if she has no damage.)",
  "01011": "When Played: You may confuse the villain (give it a confused status card).",
  "01013": "Hero Action (attack): Deal 5 damage to an enemy. If you paid any [energy] for this card, draw 1 card.",
  "01016": "+1 DEF.\n[star] While you have the Aerial trait, Captain Marvel gets +2 DEF instead.",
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
  "01162": "[star] Titania gets +X ATK, where X is equal to her remaining hit points.\n(She-Hulk's nemesis minion.)",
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
  "01183": "When Revealed: If M.O.D.O.K. is not in play, find him and put him into play engaged with you.",
  "01184": "Retaliate 2. (After this character is attacked, deal 2 damage to the attacker.)",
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
    "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nCriminal Enterprise enters play with 2[per_hero] infamy counters on it. If there are no infamy counters here, flip Norman Osborn and Criminal Enterprise.",
  "02006b":
    "Permanent.\nState of Madness enters play with 2[per_hero] madness counters on it. If there are no madness counters here, flip Green Goblin and State of Madness. (If this happens while Green Goblin is attacking, Norman Osborn finishes that attack with 0 ATK plus the boost icons.)",
  "02008":
    "Guard. (The engaged player cannot attack any villain.)\n[star] Boost: Place 1 infamy counter on Criminal Enterprise. If you cannot, remove 1 madness counter from State of Madness.",
  "02010":
    "If the villain is Norman Osborn, this scheme gains hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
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
  "03027":
    "When Revealed: In player order, each player discards the top card of the encounter deck and takes 1 damage for each boost icon discarded this way.",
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
    "[star] Black Knight's (this ally's) basic attack gains piercing. (Discard any tough status cards from the target before dealing damage.)",
  "04013":
    "Action: Goliath (this ally) gets +4 ATK until the end of the phase. At the end of the phase, discard Goliath. (Max once per phase.)",
  "04014": "Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)",
  "04015":
    "When Played: Attach to an Avenger ally without a copy of Sky Cycle attached.\nAttached ally gains the Aerial trait.\nAction: Exhaust Sky Cycle → ready attached ally.",
  "04017": "Hero Action: Toughen an ally you control (give it a tough status card).",
  "04020":
    "Toughness.\n[star] War Machine's (this ally's) basic attack gains ranged. (Ranged attacks ignore guard and retaliate.)",
  "04026":
    "Give to the Clint Barton player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Clint Barton → remove Criminal Past from the game.\n• Discard Hawkeye's Bow from play. Discard this card.",
  "04027":
    "Quickstrike.\n[star] Crossfire's attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)\n(Hawkeye's nemesis minion.)\n[star] Boost: If this card resolves during an attack, that attack gains piercing.",
  "04028":
    "When Revealed: The Clint Barton player searches their hand, deck, discard pile, and play area for Mockingbird and tucks her faceup beneath this card. When this scheme is defeated, return Mockingbird to her owner's hand.",
  "04029":
    "Attach to Crossfire, if able. If you cannot, attach to the villain.\n[star] Attached enemy's attacks gain ranged. (Ranged attacks ignore retaliate.)\nHero Action: Exhaust your hero and spend a [wild] resource → discard Crossfire's Rifle.",
  "04030":
    "When Revealed (Alter-Ego): Place 3 threat on the main scheme.\nWhen Revealed (Hero): Deal 3 damage to your hero.",
  "04031a":
    "Superhuman Agility — Interrupt: When you play an aspect card, Spider-Woman gets +1 THW, +1 ATK, and +1 DEF until the end of the round. (Limit once per round for each aspect.)",
  "04032": "[star] Response: After Captain Marvel (this ally) uses a basic power, draw 1 card.",
  "04033":
    "Hero Resource: Exhaust Finesse → generate a [wild] resource for an aspect card (its resource cost or a cost within its ability).",
  "04034":
    "Alter-Ego Action: Exhaust Jessica Drew's Apartment → search the top 5 cards of your deck for an aspect card and add it to your hand. (Shuffle.)",
  "04035":
    "Hero Action (attack): Deal 5 damage to an enemy.\n(This card is both a Spider-Woman card and an Aggression card.)",
  "04036": "Hero Action: Stun and confuse an enemy.\n(This card is both a Spider-Woman card and a Leadership card.)",
  "04037":
    "Hero Action: Heal 3 damage from Spider-Woman and toughen her (give her a tough status card).\n(This card is both a Spider-Woman card and a Protection card.)",
  "04038":
    "Hero Action (thwart): Remove a total of 3 threat from among schemes in play.\n(This card is both a Spider-Woman card and a Justice card.)",
  "04039": "Hero Action: Ready Spider-Woman. She gains the Aerial trait until the end of the round.",
  "04040": "When Played: You may stun and confuse a minion (give it a stunned status card and a confused status card).",
  "04044":
    "Hero Action (attack): Deal 3 damage to an enemy. This attack gains piercing. (Discard any tough status cards from the target before dealing damage.)",
  "04045": "When Played: You may remove 3[per_hero] threat from a side scheme.",
  "04047":
    "When Played: Attach to an identity without a copy of Skilled Investigator attached.\nHero Response: After a side scheme is defeated, exhaust Skilled Investigator → draw 1 card.",
  "04053":
    "Give to the Jessica Drew player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Jessica Drew → remove Uncertain Loyalties from the game.\n• Place 3 threat on the main scheme. Discard this card.",
  "04055": "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
  "04057":
    "When Revealed: Each Hydra minion engaged with a hero attacks that hero. Each player who was not attacked this way finds a Hydra minion (search each game area where one could be, such as the encounter deck and discard pile, then shuffle) and puts it into play engaged with them.",
  "04058":
    "[star] While Crossbones has a Weapon attachment, his attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)",
  "04059":
    "[star] While Crossbones has a Weapon attachment, his attacks gain piercing.\nWhen Revealed: Find Crossbones' Machine Gun (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and attach it to Crossbones.",
  "04060":
    "[star] While Crossbones has a Weapon attachment, his attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)\nWhen Revealed: Reveal the top card of the Experimental Weapons deck.",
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
    "Absorbing Man gains the trait of each environment in play.\nWhen Revealed: If Super Absorbing Power is in play, deal 1 encounter card to each player. Otherwise, find Super Absorbing Power (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and reveal it.",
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
  "04096b":
    "Contents: Taskmaster (I) and Taskmaster (II). Taskmaster, Hydra Patrol, and Standard encounter sets. One modular encounter set (Weapon Master).\nSetup: Set each Captive ally aside, out of play. Find Hydra Patrol (search the encounter deck for it, then shuffle) and put it into play.",
  "04097": "Response: After you play Moon Knight (this ally) from your hand, spend a [wild] resource → draw 2 cards.",
  "04098": "Response: After you play Shang-Chi (this ally) from your hand, spend a [energy] resource → stun an enemy.",
  "04099":
    "Response: After you play White Tiger (this ally) from your hand, spend a [mental] resource → remove 3 threat from a scheme.",
  "04100":
    "Response: After you play Elektra (this ally) from your hand, spend a [physical] resource → deal 3 damage to an enemy.",
  "04101":
    "[star] Hydra Hunter's attacks gain piercing and ranged. (Ranged attacks ignore retaliate.)\n[star] Boost: If you are in hero form, take 1 damage. Otherwise, place 1 threat on the main scheme.",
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
  "04109": "Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)",
  "04110":
    "Retaliate 1.\nWhen Revealed: Find the Test Subjects side scheme (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and reveal it.",
  "04111":
    "Retaliate 1.\nWhen Revealed: Each player finds a minion (search the encounter deck and discard pile, then shuffle) and reveals it.",
  "04112b":
    "Contents: Zola (I) and Zola (II). Zola and Standard encounter sets. One modular encounter set (Under Attack).\nSetup: Find Hydra Prison (search the encounter deck for it, then shuffle) and reveal it. Each player finds a copy of Ultimate Bio-Servant (in the same way) and puts it into play engaged with them.",
  "04113":
    "[star] Forced Response: After resolving step one of the villain phase, place 1 test counter here. Then, if there are 3 or more test counters here, discard cards from the top of the encounter deck until a minion is discarded. Put that minion into play engaged with the first player and remove 3 test counters from this scheme.\nIf this stage is completed, the players lose the game.",
  "04113b":
    "When Revealed: Each player finds a minion (search the encounter deck and discard pile, then shuffle) and reveals it.",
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
  "04131":
    "Toughness. (Give this character a tough status card when it enters play.)\n[star] Boost: Toughen the villain and give it another boost card.",
  "04132":
    "Attach to Red Skull.\n[star] Red Skull's attacks gain piercing and ranged. (Ranged attacks ignore retaliate.)\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.\n[star] Boost: Attach to Red Skull.",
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
  "04139":
    "Red Skull cannot take damage.\nInterrupt: When a character thwarts this side scheme, they may use their ATK instead of their THW. (A character with “–” THW cannot thwart this scheme.)",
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
  "04153":
    "Guard. (The engaged player cannot attack any villain.)\nWhen Defeated: Deal the engaged player an encounter card.",
  "04154":
    "When Defeated: Each player finds a Hydra minion (search the encounter deck and discard pile, then shuffle) and puts it into play engaged with them.",
  "04155":
    "Setup. (This card begins the game in play.)\nHero Action: Discard this card and remove it from the campaign log → ready your hero and heal 5 damage from them.",
  "04156":
    "Setup. (This card begins the game in play.)\nHero Action: Discard this card and remove it from the campaign log → draw 5 cards.",
  "04157":
    "Setup. (This card begins the game in play.)\nHero Action: Discard this card and remove it from the campaign log → search your deck and discard pile for an ally, put it into play, and toughen it (give it a tough status card). (Shuffle.)",
  "04158":
    "Setup. (This card begins the game in play.)\nHero Action: Discard this card and remove it from the campaign log → deal 5 damage to the villain and each enemy engaged with you.",
  "04159a":
    "+1 THW.\nPermanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +2 hit points.",
  "04159b":
    "+1 THW.\nPermanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +2 hit points.\n[star] Response: After you defeat a side scheme, exhaust this card → draw 1 card.",
  "04160a":
    "+1 ATK.\nPermanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +1 hit point.",
  "04160b":
    "+1 ATK.\nPermanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +1 hit point.\n[star] Hero Response: After you defeat a minion, exhaust this card → draw 1 card.",
  "04161a":
    "+1 DEF.\nPermanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +3 hit points.",
  "04161b":
    "+1 DEF.\nPermanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +3 hit points.\n[star] Hero Response: After you defend against an attack, exhaust this card → draw 1 card.",
  "04162a":
    "+1 REC.\nPermanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +4 hit points.",
  "04162b":
    "+1 REC.\nPermanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +4 hit points.\n[star] Response: After you use your REC, exhaust this card → draw 1 card.",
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
    "Interrupt: When an enemy initiates an attack against you, spend a [energy] resource → deal 2 damage to that enemy. (If that enemy is defeated, its attack ends and deals no damage.)",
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
  "06005":
    "Hero Action (attack): Exhaust Mjolnir → deal 8 damage to an enemy and return Mjolnir to your hand. This attack gains overkill. (Excess damage from this attack is dealt to the villain.)",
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
    "When Revealed: The active villain heals 3 damage. Toughen that villain (give him a tough status card).\n[star] Boost: Move the active counter to the villain with the least threat on his side scheme. That villain schemes (after this activation).",
  "07019":
    "Thunderball's Side Scheme.\nThis card cannot leave play while Thunderball is in play.\nGamma Blast — Forced Response: After threat is placed here, if there is 10 or more threat here, stun each friendly character (give each of them a stunned status card). Remove all but 3 threat from this scheme.",
  "07023": "Guard. (The engaged player cannot attack any villain.)",
  "07026":
    "When Revealed: Choose to either discard an upgrade you control or place 1 threat on the active villain's side scheme for each upgrade you control. If you do not control any upgrades (even if you just discarded the last one), this card gains surge.\n[star] Boost: If this attack is undefended, discard an upgrade you control.",
  "07029":
    "When Revealed: The active villain heals 3 damage. Toughen that villain (give him a tough status card).\n[star] Boost: Move the active counter to the villain with the least threat on his side scheme. That villain schemes (after this activation).",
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
    "When Revealed: The active villain heals 3 damage. Toughen that villain (give him a tough status card).\n[star] Boost: Move the active counter to the villain with the least threat on his side scheme. That villain schemes (after this activation).",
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
  "09016":
    "Hero Action (attack): Heal 2 damage from your hero → deal 2 damage to an enemy. (You cannot pay this cost if your hero has less than 2 damage.)",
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
  "10002":
    "You can only spend [physical] resources to pay for this card (none if its cost is reduced to 0).\nHero Action (attack): Deal damage to an enemy equal to your ATK.",
  "10006":
    "Hero Action: Ready Hulk. If you paid for this card using only [physical] resources (at least 1), draw 1 card.",
  "10007": "Spend this card only in hero form.",
  "10009":
    "+1 ATK.\nPrerequisite (hero form). (Play this card only if your identity is in hero form.)\nForced Response: After you change form, discard this card.",
  "10010":
    "You get +4 hit points. (This increases your maximum and remaining hit points.)\nHulk gains retaliate 1. (After he is attacked, deal 1 damage to the attacker.)",
  "10011": "[star] Response: After Brawn (this ally) attacks, remove 1 threat from a scheme.",
  "10012":
    "Forced Response: After Sentry (this ally) enters play under your control, deal yourself 1 facedown encounter card.",
  "10013": "[star] She-Hulk (this ally) gets +1 ATK for each damage token here.",
  "10014":
    "Hero Action (attack): Deal 4 damage to an enemy. If you paid for this card using only [physical] resources, stun that enemy (give it a stunned status card) and draw 1 card.",
  "10015":
    "Hero Action (attack): Choose an enemy. That enemy attacks you. Deal 5 damage to that enemy. (Resolve that attack before dealing this damage.)",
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
    "Toughness.\n[star] Forced Interrupt: When Kang attacks you, choose to either place 1 threat on the main scheme or give Kang +2 ATK for this attack.\nWhen Defeated: Advance the main scheme to stage 2 at the end of the phase.",
  "11005":
    "Toughness.\n[star] This villain's attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)\nWhen Defeated: Remove The Present Future War from the game. At the end of the phase, join another game area.",
  "11006":
    "Toughness.\n[star] Forced Interrupt: When Kang attacks you, choose to either place 1 threat on the main scheme or give Kang +2 ATK for this attack.\nWhen Defeated: The players win the game.",
  "11007a":
    "Contents: Kang (I), each Kang (II), and Kang (III). Kang and Standard encounter sets. One modular encounter set (recommended: Temporal).\nSetup: Set each Kang (II), Kang (III), and each Kang's Dominion side scheme aside. Remove each player's obligation cards from the game. Shuffle the encounter deck.",
  "11008":
    "Forced Interrupt: When an acceleration token would be placed on another scheme, place it here instead.\nPlayers cannot join this game area unless there are no other game areas remaining. When all the players have joined this game area, advance to stage 4A.",
  "11008a":
    "When Revealed: Place 1 acceleration token here for each side scheme in play, then discard each side scheme. Each player reveals a random stage 3A in turn order. Remove any unused stage 3 schemes from the game.",
  "11009":
    "Forced Response: After this stage is completed, place 1 set-aside Kang's Dominion facedown under stage 4A. At the end of the phase, remove Kang (Immortus) and this stage from the game and combine your game area with another game area.\nIf all the players at this stage are defeated, this stage is completed.",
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
  "11013b":
    "When Revealed: Each player finds their nemesis minion (search the encounter deck, discard pile, and set-aside area, then shuffle) and puts it into play engaged with them.\nIf this stage is completed, the players lose the game.",
  "11015":
    "Attach to Kang.\n[star] Forced Interrupt: When Kang attacks, the attack gains overkill. If this attack damages a hero, stun that hero. After this attack, discard Future Weapon.",
  "11017": "Guard. Retaliate 1.\n[star] Boost: Toughen Kang (give him a tough status card).",
  "11018":
    "Forced Response: After you use a basic hero power, take 1 damage.\nAlter-Ego Action: Discard a [physical] resource from your hand → discard this card.",
  "11019":
    "When Revealed: Place the top 8 cards of your deck facedown under this card (you cannot look at them).\nAlter-Ego Action: Discard a [mental] resource from your hand → discard this card. (Discard each facedown card under this obligation.)",
  "11020":
    "You cannot play hero-specific cards. (Resolving a card or putting it into play is not playing it.)\nAlter-Ego Action: Discard a hero-specific card from your hand → discard this card.",
  "11021":
    "When Revealed: Discard the highest-cost card you control, then place it facedown under this card.\nAlter-Ego Action: Discard a [energy] resource from your hand → discard this card. (Discard each facedown card under this obligation.)",
  "11022":
    'Players cannot trigger "Alter-Ego Action" abilities on obligations.\nWhen Revealed: Each player must choose to either discard 1 random card from their hand or place 2 threat here.',
  "11029":
    "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)\nWhen Revealed: Each player finds a different obligation (search the encounter deck and discard pile, then shuffle) and reveals it.",
  "11030":
    "Quickstrike. (After this minion engages a player in hero form, it attacks that player.)\n[star] Boost: You are stunned.",
  "11032":
    "Toughness.\n[star] Tyrannosaurus Rex's attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)",
  "11034":
    "Toughness.\n[star] Forced Interrupt: When Kang attacks you, choose to either place 1 threat on the main scheme or give Kang +2 ATK for this attack.\nWhen Defeated: Advance the main scheme to stage 2 at the end of the phase.",
  "11038":
    "Toughness.\n[star] This villain's attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)\nWhen Defeated: Remove The Present Future War from the game. At the end of the phase, join another game area.",
  "11039":
    "Toughness.\n[star] Forced Interrupt: When Kang attacks you, choose to either place 1 threat on the main scheme or give Kang +2 ATK for this attack.\nWhen Defeated: The players win the game.",
  "11041":
    "Toughness. Villainous. (When this minion activates, give it a boost card.)\n[star] Boost: Toughen this enemy (give it a tough status card) and give it another boost card.",
  "11043":
    "Quickstrike.\n[star] Terminatrix's attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)\n[star] Boost: Give this enemy 2 more boost cards.",
  "11046":
    "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)\nWhen Revealed: Discard cards from the top of the encounter deck until a Temporal minion is discarded. Reveal that minion.",
  "11047":
    "Toughness. Villainous. (When this minion activates, give it a boost card.)\n[star] Kang (Master of Time) gets +1 SCH and +1 ATK for each obligation in your play area.",
  "11048":
    "Incite 1. (When this card is revealed, place 1 threat on the main scheme.) Surge.\n[star] Boost: Deal yourself 1 facedown encounter card.",
  "11049": "You cannot attack Kang.\nAlter-Ego Action: Discard a random card from your hand → discard this card.",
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
    "+0 THW. +0 ATK.\nWhen Played: Attach to an Avenger ally without a copy of Power Gloves attached.\n[star] Response: After attached ally attacks or thwarts, deal 1 damage to an enemy.",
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
  "13001c":
    "[star] Threat you remove using your basic thwart power (THW) can be divided among schemes as you choose.\n[star] Damage you deal using your basic attack power (ATK) can be divided among enemies as you choose.",
  "13002":
    "[star] While you are in Giant hero form, Ant-Man (this ally) gains the Giant trait and gets +1 ATK.\n[star] While you are in Tiny hero form, Ant-Man gains the Tiny trait and gets +1 THW.",
  "13005":
    "Hero Interrupt: When you use one of your hero's basic powers (THW, ATK, or DEF), change to your Giant hero form and get +2 to that power for this use. (Use the value printed on your Giant form.)",
  "13006":
    "Hero Action (attack): If you are in Giant hero form, deal a total of 4 damage divided among enemies as you choose.\nHero Action (attack): If you are in Tiny hero form, deal 5 damage to an enemy.",
  "13008":
    "+0 ATK.\nWhile you are in Giant hero form, you gain retaliate 1.\n[star] While you are in Tiny hero form, your basic attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)",
  "13010":
    "+0 THW. +0 ATK.\n[star] While you are in Giant hero form, you get +1 THW.\n[star] While you are in Tiny hero form, you get +1 ATK.",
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
  "14001a":
    "[star] Super Speed — Response: After you use one of Quicksilver's basic powers (THW, ATK, or DEF), ready him. (Limit once per phase.) (Removing a stunned or confused status card instead does not count.)",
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
  "16001b": "Growth Spurt — Action: Place 2 growth counters on Groot (to a maximum of 10). (Limit once per round.)",
  "16006":
    "Hero Action: Remove up to 4 growth counters from Groot → choose that many friendly characters. Toughen each of those characters (give each of them a tough status card).",
  "16008":
    "+0 THW.\n[star] Hero Interrupt: When Groot makes a basic thwart, remove 1 growth counter from him and exhaust Entangling Vines → Groot gets +2 THW for that thwart.",
  "16009":
    "+0 THW. +0 ATK. +0 DEF.\n[star] Hero Response: After Groot uses a basic power, remove 2 growth counters from him and exhaust Lashing Vines → ready Groot.",
  "16010":
    "+0 DEF.\n[star] Hero Interrupt: When Groot defends against an attack, remove 1 growth counter from him and exhaust Vine Shield → Groot gets +3 DEF for that attack.",
  "16011":
    "+0 ATK.\n[star] Hero Interrupt: When Groot makes a basic attack, remove 1 growth counter from him and exhaust Vine Spikes → Groot gets +2 ATK for that attack.",
  "16012":
    "Interrupt: When Starhawk (this ally) takes damage exactly equal to his remaining hit points, return him to your hand.",
  "16016":
    "When Played: Attach to an identity without a copy of Dauntless attached.\nWhile your hero's remaining hit points are equal to or greater than your hero's starting hit points, your hero gains retaliate 1.",
  "16017":
    "Hero Response: After your hero defends against an attack and takes no damage, exhaust Hard to Ignore → remove 1 threat from the main scheme.",
  "16019":
    "Prerequisite (Guardian). (Play this card only if your identity has the Guardian trait.)\n[star] Interrupt: When Rocket Raccoon (this ally) attacks a minion, he gets +3 ATK for that attack. That attack gains overkill.",
  "16025":
    "Give to the Groot player.\nYou may flip to alter-ego form. Choose:\n• Exhaust your alter-ego → remove Wilt from the game.\n• Remove 3 growth counters from Groot. If no growth counters were removed this way, this card gains surge. Discard this card.",
  "16029a": '"Murdered You!" — Response: After you deal excess damage to an enemy, draw 1 card.',
  "16034":
    "When Played: Place 2 charge counters here.\nAction: Exhaust Battery Pack → move a charge counter from this card to another Tech upgrade you control.",
  "16035": "+1 ATK.\nYou get +3 hit points.",
  "16036":
    "Restricted.\nWhen Played: Place 2 charge counters here.\nHero Action (attack): Exhaust Particle Cannon and remove 1 charge counter from it → deal 4 damage to an enemy. This attack gains overkill and ranged.",
  "16037":
    "Restricted.\nWhen Played: Place 2 charge counters here.\nHero Action: Exhaust Rocket Launcher and remove 1 charge counter from it → choose a player. Deal 2 damage to the villain and each minion engaged with that player.",
  "16038":
    "Restricted.\nWhen Played: Place 3 charge counters here.\nHero Action (attack): Exhaust Rocket's Pistol and remove 1 charge counter from it → deal 2 damage to an enemy.",
  "16039": "+1 THW.\nWhile in hero form, Rocket Raccoon gains the Aerial trait.",
  "16040": "Hero Response: After your hero makes a basic attack, heal 1 damage from Bug (this ally).",
  "16046":
    "+0 ATK.\nRestricted. Uses (3 charge counters).\n[star] Hero Interrupt: When your hero makes a basic attack, exhaust Hand Cannon and remove 1 charge counter from it → your hero gets +2 ATK for that attack. That attack gains overkill.",
  "16047":
    "Prerequisite (Guardian). (Play this card only if your identity has the Guardian trait.)\nResponse: After Groot (this ally) defends against an attack, heal 2 damage from him.",
  "16052":
    "Prerequisite (Guardian). Max 1 per player.\nHero Interrupt: When you would take any amount of damage from an attack, exhaust Booster Boots and discard the top card of your deck → prevent 1 of that damage.",
  "16053":
    "Give to the Rocket Raccoon player.\nYou may flip to alter-ego form. Choose:\n• Exhaust your alter-ego → remove Crisis on Halfworld from the game.\n• Discard the highest-cost upgrade you control. If no upgrade was discarded this way, this card gains surge. Discard this card.",
  "16056":
    "Attach to Blackjack O'Hare. If you cannot, attach to the villain.\nHero Action: Spend [mental] [mental] [mental] resources → discard this card.",
  "16057":
    "When Revealed: Discard cards from the top of the encounter deck until you discard a minion. Reveal that minion, then toughen it (give it a tough status card).",
  "16059":
    "When Revealed: If Drang's Spear is in play, give Drang 1 facedown boost card. If it is not, find Drang's Spear (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and reveal it.\n[star] Forced Response: After Drang schemes, resolve the Badoon Ship's \"Charge Up\" ability.",
  "16061a":
    "Contents: Drang (I) and Drang (II). (Drang (II) and Drang (III) instead for expert mode.) Brotherhood of Badoon, Ship Command, and Standard encounter sets. One modular encounter set (Band of Badoon).\nSetup: Put the Badoon Ship environment and the Milano support into play.",
  "16064":
    "Attach to Drang.\nDrang gains stalwart. (He cannot be stunned or confused.)\nHero Action: Spend [mental] [physical] [physical] resources → discard this card.",
  "16066":
    "[star] Hinder 2[per_hero]. (This card enters play with 2[per_hero] additional threat on it.)\nFirst Player Action: Exhaust the Milano → remove 3 threat from this scheme.",
  "16068":
    "[star] Hinder 3[per_hero]. (This card enters play with 3[per_hero] additional threat on it.)\nFirst Player Action: Exhaust the Milano → remove 3 threat from this scheme.",
  "16071":
    "When Revealed: In player order, each player must choose to either put the top card of their deck faceup into The Collection or take 3 damage.\nForced Interrupt: When a card would be placed into a discard pile from play, put it faceup into The Collection instead.",
  "16077":
    "When Revealed: Choose:\n• Put the highest-cost card from your hand faceup into The Collection.\n• Discard the highest-cost card from your hand, then place threat on the main scheme equal to its printed cost.",
  "16078":
    "When Revealed (Alter-Ego): Choose to either spend [physical] [physical] resources or put the top card of your deck faceup into The Collection.\nWhen Revealed (Hero): Collector attacks you with +1 ATK. If you take any amount of damage from that attack, put the top card of your deck faceup into The Collection.",
  "16082a":
    "Contents: Collector (A1) (Collector (B1) instead for expert mode). Escape the Museum, Galactic Artifacts, Ship Command, and Standard encounter sets. One modular encounter set (Menagerie Medley).\nSetup: Put the Library Labyrinth environment into play. Set aside the Ship Command modular encounter set.",
  "16085b":
    '"Hold on to your butts!" — Forced Interrupt: When the villain phase begins, choose:\n• Exhaust the Milano → assign 2[per_hero] indirect damage among players.\n• Assign 3[per_hero] indirect damage among players.',
  "16086":
    "When Revealed (Alter-Ego): Exhaust your identity. Collector schemes.\nWhen Revealed (Hero): You are stunned. Collector attacks you.\n[star] Boost: Toughen Collector (give him a tough status card).",
  "16087":
    "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)\nWhen Revealed: You are confused. If you are already confused, choose and discard 1 card you control.",
  "16088":
    'The first Technique attachment revealed each round gains surge.\n[star] Forced Interrupt: When Nebula initiates an activation against you, resolve the "Special" ability on each Technique attachment in play, then discard each of those attachments.',
  "16089":
    'The first Technique attachment each player reveals each round gains surge.\n[star] Forced Interrupt: When Nebula initiates an activation against you, resolve the "Special" ability on each Technique attachment in play, then choose and discard 1 of those attachments.',
  "16090":
    'The first Technique attachment each player reveals each round gains surge.\n[star] Forced Interrupt: When Nebula initiates an activation against you, resolve the "Special" ability on each Technique attachment in play. You may then remove the top card of your deck from the game to choose and discard 1 of those attachments.',
  "16096":
    'Attach to Nebula.\nNebula gains stalwart.\nSpecial: Toughen Nebula. If she already has a tough status card, give her 1 facedown boost card.\n[star] Boost: After this activation ends, attach this card to Nebula and resolve its "Special" ability.',
  "16100":
    "Incite 1. (When this card is revealed, place 1 threat on the main scheme.) Surge.\nWhen Revealed: Place 1 evasion counter on Nebula's Ship.\n[star] Boost: Place 1 evasion counter on Nebula's Ship.",
  "16103":
    "Toughness.\n[star] Forced Interrupt: When Ronan the Accuser activates against you, give him 1 additional boost card if you control the Power Stone.",
  "16104":
    "Toughness.\nWhen Revealed: Find the Cut the Power side scheme (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and reveal it.\n[star] Forced Interrupt: When Ronan the Accuser activates against you, give him 1 additional boost card if you control the Power Stone.",
  "16105":
    "Retaliate 1. Toughness.\nWhen Revealed: Find the Superior Tactics side scheme (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and reveal it.\n[star] Forced Interrupt: When Ronan the Accuser activates against you, give him 1 additional boost card if you control the Power Stone.",
  "16107a":
    "When Revealed: Attach the Power Stone to Ronan the Accuser. If it is already attached to him, give him 1 facedown boost card.",
  "16108":
    'First Player Interrupt: When a treachery card is revealed from the encounter deck, exhaust the Milano and spend 1 resource of any type → cancel that card\'s "When Revealed" effects.',
  "16110":
    "Surge.\nAttach to Ronan the Accuser. Uses (1 fury counter, plus 1[per_hero] additional fury counters).\n[star] Forced Interrupt: When Ronan the Accuser attacks you, that attack gains overkill and piercing. At the end of that attack, remove 1 fury counter from here.",
  "16112":
    "[star] Hinder 2[per_hero]. (This card enters play with 2[per_hero] additional threat on it.)\nFirst Player Action: Exhaust the Milano → remove 3 threat from this scheme.",
  "16115":
    "Surge.\nWhen Revealed: Toughen Ronan the Accuser (give him a tough status card). If he already has a tough status card, take 1 damage.",
  "16117":
    "[star] Forced Response: After Badoon Assassin engages your hero, it attacks you with +2 ATK.\n[star] Boost: If this activation is an attack, this attack gains overkill, piercing, and ranged.",
  "16118":
    "Forced Response: After Badoon Grunt engages you, if there are no other minions engaged with you, deal yourself 1 facedown encounter card.\n[star] Boost: Put Badoon Grunt into play engaged with you.",
  "16120":
    "Retaliate 1.\n[star] Boost: Toughen the villain (give them a tough status card). If the villain already has a tough status card, this card gets +2 boost icons ([boost][boost]) for this activation.",
  "16121":
    "[star] Badoon Warlord's attacks gain overkill.\n[star] Boost: If this activation is an attack, this card gets +2 boost icons ([boost][boost]) for this activation.",
  "16122":
    "Attach to the enemy with the lowest ATK.\nHero Action: Spend [physical] [physical] [physical] resources → discard this card.",
  "16123":
    "Attach to your identity.\nAttached character gets –1 THW, –1 ATK, and –1 DEF.\nHero Action: Take 1 damage and spend [mental] [mental] resources → discard this card. Any player can do this.",
  "16124":
    "Attach to the enemy with the highest SCH.\nHero Action: Place 2 threat on the main scheme and spend 2 resources of the same type → discard this card.",
  "16125":
    "Attach to your identity.\nForced Interrupt: When your turn begins, place 1 poison counter here, then take 1 damage for each poison counter here.\nHero Action: Spend 3 resources of different types → discard this card. Any player can do this.",
  "16126":
    "Attach to the enemy with the lowest SCH.\nHero Action: Spend [energy] [energy] [energy] resources → discard this card.",
  "16127":
    "[star] Hinder 2[per_hero]. (This card enters play with 2[per_hero] additional threat on it.) Victory 0.\nWhen Defeated: The player who defeated this scheme may ready their identity.",
  "16128":
    "[star] Hinder 2[per_hero]. (This card enters play with 2[per_hero] additional threat on it.) Victory 0.\nWhen Defeated: The player who defeated this scheme may heal 4 damage from their identity.",
  "16129":
    "[star] Hinder 2[per_hero]. (This card enters play with 2[per_hero] additional threat on it.) Victory 0.\nWhen Defeated: The player who defeated this scheme may draw 2 cards.",
  "16130":
    "[star] Hinder 2[per_hero]. (This card enters play with 2[per_hero] additional threat on it.) Victory 0.\nWhen Defeated: The player who defeated this scheme may play a card from their hand, reducing its resource cost by 3.",
  "16132":
    "Patrol. (While this minion is engaged with you, you cannot thwart the main scheme.)\n[star] Boost: If this activation is an attack, this attack gains piercing.",
  "16133":
    "Guard. Stalwart. (This character cannot be stunned or confused.)\n[star] Boost: If this activation is an attack, this card gets +3 boost icons ([boost][boost][boost]) for this activation.",
  "16134":
    "Quickstrike. (After this minion engages a player in hero form, it attacks that player.)\n[star] Boost: If this activation is an attack, this attack gains overkill. (If this attack defeats an ally, deal the damage beyond its hit points to the identity of that ally's controller.)",
  "16136":
    "Guard. (The engaged player cannot attack any villain.) Patrol. (While this minion is engaged with you, you cannot thwart the main scheme.)",
  "16141":
    "When Revealed: Discard cards from the top of the encounter deck until a Criminal minion is discarded. Reveal that minion, then toughen it (give it a tough status card) and give the villain 1 facedown boost card.",
  "16142":
    "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nThe first player controls the Milano.\nPiloting — Resource: Exhaust the Milano → generate a [wild] resource for any player.",
  "16144":
    "[star] Hinder 3[per_hero]. (This card enters play with 3[per_hero] additional threat on it.)\nFirst Player Action: Exhaust the Milano → remove 3 threat from this scheme.",
  "16145":
    "Peril. (While you are resolving this card, other players cannot help you.)\nWhen Revealed: Choose:\n• Exhaust the Milano.\n• Spend [physical] [physical] resources.\n• Stun the first player.",
  "16146":
    "Peril. (While you are resolving this card, other players cannot help you.)\nWhen Revealed: Choose:\n• Exhaust the Milano.\n• Spend [mental] [mental] resources.\n• Deal 3 damage to the first player.",
  "16147":
    "Peril. (While you are resolving this card, other players cannot help you.)\nWhen Revealed: Choose:\n• Exhaust the Milano.\n• Spend [energy] [energy] resources.\n• Discard 1 card at random from the first player's hand.",
  "16148":
    "When Revealed (Alter-Ego): You may exhaust the Milano. If you do not, the villain schemes with +1 SCH.\nWhen Revealed (Hero): You may exhaust the Milano. If you do not, the villain attacks you with +1 ATK.",
  "16149":
    "Setup. Attach to the villain.\nPermanent.\nForced Response: After a hero or villain deals 3 or more damage to attached character with a single attack, attach Power Stone to the attacking hero or villain.",
  "16150":
    "Unit Cost 1.\nHero Action (thwart): Name a card type, then look at the top card of your deck. If that card is of the named type, remove 3 threat from the main scheme. Place that card on the top or bottom of your deck, then draw 1 card.",
  "16151":
    "Unit Cost 1.\nHero Action (attack): Place 2 threat on the main scheme. Deal 3 damage to the villain. Draw 1 card.",
  "16153":
    "Unit Cost 1.\nHero Interrupt: When an identity would take any amount of damage from an attack, prevent 2 of that damage. Draw 1 card.",
  "16155":
    "Unit Cost 2.\nHero Action: Draw 1 card and remove a status card from any character. If the status card type removed this way was:\n• Tough – Deal 3 damage to an enemy.\n• Stun – Remove 3 threat from a scheme.\n• Confuse – Heal 3 damage from an identity.",
  "16159":
    "Unit Cost 3.\nHero Action (attack): Deal 5 damage to an enemy and discard the top card of the encounter deck. Take 1 damage for each boost icon ([boost]) discarded this way.",
  "16165":
    "Unit Cost 4.\nHero Action: Exhaust Reactor Core and discard the top 2 cards of your deck (the top card instead if you control the Milano) → reduce the resource cost of the next event you play this turn by 1.",
  "16168":
    "Unit Cost 5.\nHero Action: Toughen up to 2 friendly characters (give each a tough status card). Draw 1 card.",
  "16178a":
    "Standard Mode Only.\n[star] Hinder 3[per_hero]. (This card enters play with 3[per_hero] additional threat on it.)\nVictory 1. (When defeated, add this card to the victory display.)\nWhen Defeated: Each player may draw 1 card.",
  "16178b":
    "Expert Mode Only.\n[star] Hinder 4[per_hero]. (This card enters play with 4[per_hero] additional threat on it.) Victory 1.\nWhen Defeated: Each player must choose and discard 1 card from their hand.",
  "16179a":
    "Standard Mode Only.\n[star] Hinder 3[per_hero]. (This card enters play with 3[per_hero] additional threat on it.) Victory 1.\nWhen Defeated: Place the top card of each player's deck faceup into The Collection.",
  "16179b":
    "Expert Mode Only.\n[star] Hinder 4[per_hero]. (This card enters play with 4[per_hero] additional threat on it.) Victory 1.\nWhen Defeated: Each player must place 1 card at random from their hand faceup into The Collection.",
  "16180a":
    "Standard Mode Only.\n[star] Hinder 3[per_hero]. (This card enters play with 3[per_hero] additional threat on it.) Victory 1.\nWhen Defeated: Deal 1 damage to each player.",
  "16180b":
    "Expert Mode Only.\n[star] Hinder 4[per_hero]. (This card enters play with 4[per_hero] additional threat on it.) Victory 1.\nWhen Defeated: Deal 2 damage to each player.",
  "16181a":
    "Standard Mode Only.\n[star] Hinder 3[per_hero]. (This card enters play with 3[per_hero] additional threat on it.) Victory 1.\nWhen Defeated: Place 2 evasion counters on Nebula's Ship.",
  "16181b":
    "Expert Mode Only.\n[star] Hinder 4[per_hero]. Victory 1.\nWhen Defeated: Place 3 evasion counters on Nebula's Ship.",
  "16182a":
    "Standard Mode Only.\n[star] Hinder 3[per_hero]. (This card enters play with 3[per_hero] additional threat on it.) Victory 1.",
  "16182b":
    "Expert Mode Only.\n[star] Hinder 4[per_hero]. (This card enters play with 4[per_hero] additional threat on it.) Victory 1.",
  "16183":
    "Victory 2. (When defeated, add this card to the victory display.)\nVillainous. (When this minion activates, give it a boost card.)\n[star] Boost: Put Badoon Headhunter into play engaged with you.",
  "16186": "Surge.\nPatrol. (While this minion is engaged with you, you cannot thwart the main scheme.)",
  "16187": "Surge.\n[star] Hinder 3[per_hero]. (This card enters play with 3[per_hero] additional threat on it.)",
  "17001a":
    'Each ally you control gains the Guardian trait.\n"What could go wrong?" — Interrupt: When you play a card from your hand, deal yourself 1 facedown encounter card → reduce the resource cost to play that card by 3. (Limit once per round.)',
  "17001b":
    "Setup: Search your deck and discard pile for a copy of the Element Gun upgrade and add it to your hand. (Shuffle.)\nSmooth Talker — Action: Choose a card in your hand. Swap that card with the top card of your deck. (Limit once per round.)",
  "17002": "When Played: You may defeat a non-Elite minion.",
  "17007":
    "Restricted. (Max 2 restricted cards per character.)\nHero Action (attack): Exhaust Element Gun and spend 1 resource of any type → deal 3 damage to an enemy. This attack gains piercing.",
  "17011":
    "[star] Response: After Adam Warlock (this ally) attacks or thwarts, discard 1 card at random from your hand. If that card's printed resource has:\n[physical] – Remove 3 threat from a scheme.\n[energy] – Heal 3 damage from an identity.\n[mental] – Deal 3 damage to an enemy.\n[wild] – Choose one of the above.",
  "17012":
    "[star] Response: After Beta Ray Bill (this ally) attacks and defeats a minion, remove 2 threat from the main scheme.",
  "17013": "[star] Yondu's (this ally's) attacks gain ranged. (Ranged attacks ignore guard and retaliate.)",
  "17017":
    "Interrupt: When an ally with a Weapon upgrade makes an attack, discard Target Practice → that ally gets +2 ATK for that attack.",
  "17019":
    "+1 ATK.\nWhen Played: Attach to a Guardian ally without a copy of Laser Blaster attached.\n[star] Attached ally's attacks gain overkill.",
  "17020":
    "[star] Interrupt: When Cosmo (this ally) attacks or thwarts, name a card type, then discard the top card of a player deck or the encounter deck. If that card is of the named type, Cosmo does not take consequential damage for this use.",
  "17022":
    "Prerequisite (Guardian).\nIncrease your ally limit by 1.\nResponse: After a player plays a Guardian ally, exhaust Knowhere → that player draws 1 card.",
  "17023":
    "Hero Action (attack): Discard Pulse Grenade and choose an enemy → discard the top 2 cards of the encounter deck. Deal 1 damage to the chosen enemy for each boost icon ([boost]) discarded this way.",
  "17024":
    "Give to the Peter Quill player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Peter Quill → remove Banishment from the game.\n• Discard an Element Gun from play. If you cannot, place 3 threat on the main scheme. Discard this card.",
  "17025": "[star] Hinder 2[per_hero]. (This card enters play with 2[per_hero] additional threat on it.)",
  "17026":
    "Retaliate 1.\nThe first treachery the engaged player reveals each villain phase gains surge. (The Shadow of the Past that puts Mister Knife into play does not.)\n(Star-Lord's nemesis minion.)",
  "17028":
    "Prerequisite (Aerial). (Play this card only if your identity has the Aerial trait.)\nHero Action (attack): Deal 7 damage to an enemy. Deal 1 damage to each other enemy.",
  "17029":
    "Prerequisite (Aerial). (Play this card only if your identity has the Aerial trait.)\nHero Action (thwart): Remove a total of up to 5 threat from among schemes (as you choose).",
  "17030":
    "Prerequisite (Aerial). (Play this card only if your identity has the Aerial trait.)\nHero Action: Ready your hero and remove 2 threat from the main scheme.",
  "18001a":
    "Finesse — Response: After you play an attack event, remove 1 threat from a scheme. (Limit once per phase.)\nPrecision — Response: After you play a thwart event, deal 1 damage to an enemy. (Limit once per phase.)",
  "18002": "When Played: You may search your deck for an Attack or Thwart event and add it to your hand. (Shuffle.)",
  "18007":
    "Hero Action (thwart): Remove 3 threat from a scheme (5 threat instead if you have played an attack event this turn).",
  "18010":
    "Restricted. (Max 2 restricted cards per character.)\nResponse: After you play an Attack event, deal 1 damage to an enemy.",
  "18011":
    "Forced Response: After Angela (this ally) enters play under your control, search the top 10 cards of the encounter deck for a minion and put it into play engaged with you. Shuffle the encounter deck. If a minion was not put into play this way, discard Angela.",
  "18012":
    "Hero Action (attack): Deal 3 damage to an enemy. If this is the first card you have played this round, return this card to your hand.",
  "18013":
    "Action: Search the top 4 cards of your deck (top 7 cards instead if you are in alter-ego form) for an attack event and add that card to your hand. (Shuffle.)",
  "18016":
    "Hero Action (thwart): Remove 3 threat from the main scheme. If this is the first card you have played this round, return this card to your hand.",
  "18018":
    "+0 ATK.\nRestricted. (Max 2 restricted cards per character.)\n[star] Hero Interrupt: When your hero makes a basic attack against a unique enemy ([unique]), exhaust Godslayer → your hero gets +2 ATK for that attack.",
  "18019":
    "Prerequisite (Guardian). (Play this card only if your identity has the Guardian trait.)\nDrax (this ally) cannot attack minions.",
  "18024":
    "Give to the Gamora player.\nYou may flip to alter-ego form. Choose:\n• Exhaust your alter-ego → remove Unfulfilled Destiny from the game.\n• Choose and discard 2 events from your hand. Discard this card.",
  "18025":
    "Players other than Gamora cannot remove threat from Sibling Rivalry.\nForced Response: After the villain phase begins, deal 1 facedown encounter card to Gamora.",
  "18026":
    "Retaliate 2. (After this character is attacked, deal 2 damage to the attacker.)\nForced Interrupt: When this minion would enter play, discard the Nebula ally from play.\n(Gamora's nemesis minion.)",
  "18027":
    "Attach to Gamora.\nTreat Gamora's printed text box as if it were blank (except for Traits).\nHero Action: Choose and discard an Attack event from your hand and deal 1 damage to Gamora → discard this card.",
  "18030":
    "+1 THW.\nWhen Played: Attach to a Guardian ally without a copy of Comms Implant attached.\nAttached ally gets +1 hit point. (This increases that ally's maximum and remaining hit points.)",
  "19001a":
    "[star] Drax gets +1 ATK for each vengeance counter on him.\nResponse: After the villain attacks Drax, place 1 vengeance counter here (to a maximum of 3). If you cannot, draw 1 card.",
  "19002": "Action: Exhaust Mantis (this ally) and deal 1 damage to her → heal 3 damage from an identity.",
  "19005":
    "[star] Reduce the cost to play this card by 1 for each vengeance counter on Drax.\nHero Interrupt: When you make a basic attack, you get +5 ATK for that attack. That attack gains overkill and piercing.",
  "19008": "+1 ATK.\nRestricted. (Max 2 restricted cards per character.)",
  "19009": "Restricted. (Max 2 restricted cards per character.)\nWhile in hero form, Drax gains retaliate 1.",
  "19010": "+0 ATK.\n[star] Hero Response: After Drax makes a basic attack, draw 1 card.",
  "19012":
    "[star] Response: After Martyr (this ally) takes consequential damage from performing an attack, if that attack defeated an enemy, toughen her (give her a tough status card).",
  "19013":
    "Action: Exhaust and discard Moondragon (this ally) → choose a minion. That minion attacks another enemy of your choice.",
  "19016":
    "Hero Action (attack): Deal 4 damage to an enemy. If that enemy is defeated by this attack, toughen your hero (give it a tough status card).",
  "19017":
    "Hero Interrupt: When your hero makes a basic attack, discard the top card of the encounter deck → reduce your hero's ATK for that attack by the number of printed boost icons on that card. If that attack still deals damage, ready your hero.",
  "19020":
    "Prerequisite (Guardian).\n[star] Hero Response: After Gamora (this ally) attacks or thwarts, discard cards from the top of your deck until you discard an event, then add that card to your hand.",
  "19025":
    "Give to the Drax player.\nYou may flip to alter-ego form. Choose:\n• Exhaust your alter-ego → remove Memories of Another Life from the game.\n• You are stunned. If you are already stunned, this card gains surge. Discard this card.",
  "19027":
    "Guard. (The engaged player cannot attack any villain.) Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\n(Drax's nemesis minion.)",
  "19031":
    "Prerequisite (Guardian). (Play this card only if your identity has the Guardian trait.)\nHero Action: Take 1 damage. Confuse the villain.",
  "19032":
    "Interrupt: When an ally is defeated by an enemy attack, return it to its owner's hand instead of discarding it.\nForced Interrupt: When the round ends, discard this card.",
  "20001a":
    "You can control 1 additional upgrade that has the restricted keyword.\nSymbiotic Bond — Resource: Take 1 damage → generate a [wild] resource. (Limit once per phase.)",
  "20004": "Action: Search your deck for a Weapon upgrade and add it to your hand. (Shuffle.)",
  "20008":
    "Restricted.\nHero Action: Exhaust Multi-Gun → choose:\n• Deal 2 damage to an enemy.\n• Choose a player. Deal 1 damage to each minion engaged with that player.\n• Remove 2 threat from a scheme.",
  "20010":
    "+0 THW. +0 ATK. +0 DEF.\nRestricted.\n[star] Hero Interrupt: When you use one of Venom's basic powers, exhaust Venom's Pistol → Venom gets +1 to that power for this use.",
  "20011":
    "[star] Response: After Jack Flag (this ally) thwarts, place 1 ammo counter on him.\nHero Action: Exhaust Jack Flag and remove 1 ammo counter from him → deal 2 damage to an enemy.",
  "20016":
    "[star] Star-Lord's attacks gain ranged. (Ranged attacks ignore guard and retaliate.)\nForced Response: After Star-Lord (this ally) enters play under your control, deal yourself 1 facedown encounter card.",
  "20021":
    "When Played: Attach to an identity without a copy of Side Holster attached.\nYou can control 1 additional Weapon upgrade that has the restricted keyword.",
  "20022":
    "Restricted. (Max 2 restricted cards per character.)\nUses (3 charge counters).\nHero Action: Exhaust Plasma Pistol and remove 1 charge counter from it → deal 1 damage to an enemy.",
  "20023":
    "Give to the Flash Thompson player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Flash Thompson and take 2 damage → discard this card.\n• Put 1 set-aside copy of Enraged Symbiote into play engaged with the first player. If you cannot, this card gains surge. Discard this card.",
  "20025":
    "Guard. Patrol. (While this minion is engaged with you, you cannot thwart the main scheme.)\n(Venom's nemesis minion.)\n[star] Boost: Put Enraged Symbiote into play engaged with you.",
  "20027":
    "Prerequisite (Guardian). (Play this card only if your identity has the Guardian trait.) Max 1 per round.\nHero Action: Reduce the resource cost of the next ally played this phase by 2.",
  "20028":
    "Hero Response: After a Guardian character takes any amount of damage from an attack, toughen that character (give it a tough status card).",
  "21001b":
    "Setup: Put all 3 energy form upgrades into play, facedown.\nPower Down — Forced Response: After you change to this form, turn all of your energy form upgrades facedown.",
  "21002":
    "+2 ATK.\nEnergy form. Permanent.\nHero Response: After you change to this energy form, deal 1 damage to an enemy.",
  "21003":
    "+2 THW.\nEnergy form. Permanent.\nHero Response: After you change to this energy form, remove 1 threat from a scheme.",
  "21004":
    "+2 DEF.\nEnergy form. Permanent.\nHero Response: After you change to this energy form, heal 1 damage from Spectrum.",
  "21005": "When Played: If you are in hero form, you may change energy forms.",
  "21008":
    "Hero Action (thwart): Change to Photon energy form and remove 4 threat from a scheme. If you were already in Photon energy form, ignore the crisis icon ([crisis]) for this thwart.",
  "21011":
    "Toughness.\n[star] Reduce the cost to play Captain America (this ally) by 1 for each avenger character you control.",
  "21012":
    "When Played: Place 2 chi counters here.\n[star] Action: Discard any number of chi counters from Power Man (this ally) → he gets +2 ATK for each chi counter discarded this way until the end of the phase.",
  "21013":
    "When Played: You may draw X cards (to a maximum of 3), where X is equal to the villain's stage number. If the villain has no stage number, draw 1 card.",
  "21014": "When Played: You may search the top 5 cards of your deck for an event and add it to your hand. (Shuffle.)",
  "21015":
    "Play under any player's control. Max 1 Team card per player.\nIf each of your characters has the Avenger trait, each ally you control gets +1 THW and +1 ATK.",
  "21018":
    "This card generates [wild] for each ally you control (to a maximum of 3). (If you control no allies, it generates no resources.)",
  "21019":
    "[star] Forced Response: After Blade (this ally) thwarts or attacks, choose to either spend a [physical] resource from your hand or discard Blade.",
  "21022":
    "When Played: Attach to an identity without a copy of Ready to Rumble attached.\nHero Response: After you change form, discard this card → ready your hero.",
  "21026":
    "Give to the Monica Rambeau player.\nYou cannot change energy forms.\nAlter-Ego Action: Exhaust Monica Rambeau → remove Loss of Control from the game.",
  "21027":
    "[star] Forced Response: After Radioactive Man activates against you, deal 1 damage to each character you control.\n(Spectrum's nemesis minion.)\n[star] Boost: Deal 1 damage to each character you control.",
  "21028": "When Defeated: Deal 1 damage to each friendly character.",
  "21029":
    "Attach to your identity.\nForced Response: After your turn ends, take 1 damage.\nAlter-Ego Action: Spend [energy] [energy] resources → discard this card.",
  "21031a":
    "Battle Mage — Action: Discard 1 card from your hand. (Limit once per phase.) If that card is:\n• Aggression – Deal 2 damage to an enemy.\n• Justice – Remove 2 threat from a scheme.\n• Protection – Heal 1 damage from an ally.\n• Leadership – Give a hero +1 THW, +1 ATK, and +1 DEF until the end of the round.",
  "21032":
    'Toughness.\nWhile Pip the Troll (this ally) is in your hand, he gains: "Interrupt: When a player is attacked, spend [energy] [mental] resources → put Pip the Troll into play under that player\'s control."',
  "21036":
    'Forced Interrupt: When you reveal a treachery card, cancel its "When Revealed" effects and discard it. Then, discard Cosmic Ward.',
  "21038":
    "Hero Action (attack): Deal 4 damage to an enemy and discard up to 4 cards from the top of your deck → deal 1 additional damage to that enemy for each different aspect discarded this way (Aggression, Justice, Leadership, and Protection).",
  "21039":
    "Hero Action (thwart): Remove 3 threat from a scheme and discard up to 4 cards from the top of your deck → remove 1 additional threat from that scheme for each different aspect discarded this way (Aggression, Justice, Leadership, and Protection).",
  "21041":
    "[star] Interrupt: When Marvel Boy (this ally) attacks, spend a [physical] resource → this attack gains piercing and ranged.",
  "21042":
    "Action: Shuffle this card into the encounter deck (without looking). (If it becomes a boost card, place it in the encounter discard pile afterward.)\nWhen Revealed: Deal 2 damage to the villain and remove this card from the game. This effect cannot be canceled.",
  "21043":
    "Prerequisite (Mystic). Max 1 per deck.\nHero Action (attack): Choose an enemy and discard up to 5 cards from the top of your deck → deal 1 damage to that enemy for each card discarded this way.",
  "21047": "When Played: You may remove 1 threat from each scheme.",
  "21048":
    "Action: Shuffle this card into the encounter deck (without looking). (If it becomes a boost card, place it in the encounter discard pile afterward.)\nWhen Revealed: Remove 2 threat from the main scheme and remove this card from the game. This effect cannot be canceled.",
  "21050":
    "Prerequisite (Mystic). Max 1 per deck.\nHero Action (thwart): Choose a scheme and discard up to 4 cards from the top of your deck → remove 1 threat from that scheme for each card discarded this way.",
  "21053":
    "Interrupt: When Major Victory (this ally) is defeated, choose a friendly Guardian character → ready that character.",
  "21054":
    "Action: Shuffle this card into the encounter deck (without looking). (If it becomes a boost card, place it in the encounter discard pile afterward.)\nWhen Revealed: Draw 1 card and remove this card from the game. This effect cannot be canceled.",
  "21055":
    "Prerequisite (Mystic). Max 1 per deck.\nHero Action: Discard cards from the top of your deck until you discard an ally → put that ally into play under your control.",
  "21059":
    "Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\nToughness. (Give this character a tough status card when it enters play.)",
  "21060":
    "Action: Shuffle this card into the encounter deck (without looking). (If it becomes a boost card, place it in the encounter discard pile afterward.)\nWhen Revealed: Heal 2 damage from your identity and remove this card from the game. This effect cannot be canceled.",
  "21061":
    "Prerequisite (Mystic). Max 1 per deck.\nHero Interrupt (defense): When you would take any amount of damage from an attack, discard that many cards from the top of your deck → prevent all damage from this attack.",
  "21065": "[star] Reduce the cost to play Martinex (this ally) by 1 if your identity has the Guardian trait.",
  "21066":
    "Give to the Adam Warlock player.\nYou may flip to alter-ego form. Choose:\n• Exhaust your alter-ego → remove Regeneration Cycle from the game.\n• Discard the top 5 cards of your deck. Place 1 threat on the main scheme for each different aspect discarded this way. Discard this card.",
  "21068":
    "Forced Response: After a player resets their deck, exhaust that player's identity and stun it.\n[star] Boost: Reveal this card.",
  "21070":
    "Incite 2.\nWhen Revealed: If the Universal Church of Truth side scheme is in play, discard the top 10 cards of your deck. Otherwise, find Universal Church of Truth and reveal it. (Shuffle.)",
  "21071":
    "[star] Forced Interrupt: When Ebony Maw activates against you, remove 1 invocation counter from each Spell card in your play area.",
  "21072":
    "[star] Forced Interrupt: When Ebony Maw activates against you, remove 1 invocation counter from each Spell card in your play area.\nWhen Revealed: Each player discards cards from the top of the encounter deck until they discard a Spell card, then puts that card into play in their play area.",
  "21073":
    "[star] Forced Interrupt: When Ebony Maw activates against you, remove 1 invocation counter from each Spell card in your play area.\nWhen Revealed: Each player discards cards from the top of the encounter deck until they discard a Spell card, then puts that card into play in their play area.",
  "21074":
    "Contents: Ebony Maw (I) and Ebony Maw (II). (Ebony Maw (II) and Ebony Maw (III) instead for expert mode.) Ebony Maw and Standard encounter sets. Two modular encounter sets (Armies of Titan and Black Order).",
  "21074b":
    "When Revealed: Each player discards cards from the top of the encounter deck until a Spell environment is discarded and puts it into play in their play area. Shuffle the encounter discard pile into the encounter deck.",
  "21075":
    "When Revealed: Shuffle the encounter discard pile into the encounter deck. Each player discards cards from the top of the encounter deck until a Spell environment is discarded and puts it into play in their play area.",
  "21080":
    "When Revealed (Alter-Ego): Place 1 threat on the main scheme for each Spell environment in your play area. If no threat was placed this way, this card gains surge.\nWhen Revealed (Hero): Deal 1 damage to your hero for each Spell environment in your play area. If you took no damage this way, this card gains surge.",
  "21083":
    "Attach to the friendly character with the highest ATK and exhaust it.\nAttached character cannot ready.\nHero Action: Spend [energy] [physical] resources → discard this card.",
  "21085": "[star] Black Dwarf's attacks gain overkill.",
  "21086":
    "Quickstrike.\n[star] Forced Response: After Supergiant attacks and damages a character, stun that character.",
  "21087": "While a Black Order minion is in play, threat cannot be removed from this scheme.",
  "21088":
    "When Revealed: Each minion engaged with a player activates against that player. Each player who is not engaged with a minion finds a Black Order minion (search the encounter deck and discard pile, then shuffle) and puts it into play engaged with them.",
  "21089":
    "Guard.\nWhen Defeated: Toughen the villain (give them a tough status card).\n[star] Boost: Toughen the villain.",
  "21092":
    "[star] Forced Interrupt: When Proxima Midnight attacks you, choose to either deal 1 damage to Avengers Tower or give Proxima Midnight +2 ATK for this attack.\nProxima Midnight cannot be defeated while Corvus Glaive has any hit points remaining.",
  "21093":
    "[star] Forced Interrupt: When Proxima Midnight attacks you, choose to either deal 1 damage to Avengers Tower or give Proxima Midnight +2 ATK for this attack.\nProxima Midnight cannot be defeated while Corvus Glaive has any hit points remaining.",
  "21094":
    "[star] Forced Interrupt: When Proxima Midnight attacks you, choose to either deal 1 damage to Avengers Tower or give Proxima Midnight +2 ATK for this attack.\nProxima Midnight cannot be defeated while Corvus Glaive has any hit points remaining.",
  "21095":
    "[star] Forced Response: After Corvus Glaive makes an undefended attack, discard the top card of the encounter deck → deal 1 damage to Avengers Tower for each boost icon ([boost]) on that card.\nCorvus Glaive cannot be defeated while Proxima Midnight has any hit points remaining.",
  "21096":
    "[star] Forced Response: After Corvus Glaive makes an undefended attack, discard the top card of the encounter deck → deal 1 damage to Avengers Tower for each boost icon ([boost]) on that card.\nCorvus Glaive cannot be defeated while Proxima Midnight has any hit points remaining.",
  "21097":
    "[star] Forced Response: After Corvus Glaive makes an undefended attack, discard the top card of the encounter deck → deal 1 damage to Avengers Tower for each boost icon ([boost]) on that card.\nCorvus Glaive cannot be defeated while Proxima Midnight has any hit points remaining.",
  "21098":
    "Contents: Proxima Midnight (I) and Proxima Midnight (II), Corvus Glaive (I) and Corvus Glaive (II). (Stages (II) and (III) instead for expert mode.) Tower Defense and Standard encounter sets. One modular encounter set (Armies of Titan).\nSetup: Reveal stage 2A and put it into play next to this stage so there are two main schemes and two villains in play.",
  "21098b":
    "Proxima Midnight's Scheme.\nForced Interrupt: When this stage would be completed, remove all threat from this stage instead. Then, deal 6[per_hero] damage to Avengers Tower.",
  "21099":
    "When Revealed: Put the Avengers Tower environment into play, Stronghold side faceup. Put the Focused Defense attachment into play attached to this stage. Each player finds a copy of Black Order Besieger (search the encounter deck, then shuffle) and puts it into play engaged with them.",
  "21099b":
    "Corvus Glaive's Scheme.\nForced Interrupt: When this stage would be completed, remove all threat from this stage instead. Then, deal each player 1 facedown encounter card.",
  "21101":
    "Permanent.\nThe villain who matches the attached scheme is the active villain. (Threat from minions that scheme is placed on this scheme.)\nForced Response: After the player phase ends, attach this card to the other main scheme.",
  "21103":
    "Attach to Proxima Midnight.\n[star] Proxima Midnight's attacks gain overkill and piercing.\nHero Action: Take 1 damage and spend [energy] [mental] resources → discard this card.",
  "21104":
    "Attach to Corvus Glaive.\nCorvus Glaive gains retaliate 1.\nHero Action: Take 1 damage and spend [energy] [physical] resources → discard this card.",
  "21105":
    "Attach to the villain who is not the active villain.\n[star] Forced Interrupt: When attached villain attacks, that attack gains ranged. If that attack defeats an ally, deal 3 damage to Avengers Tower. At the end of that attack, discard Direct Assault.",
  "21108":
    "When Revealed: Heal 2 damage from each villain. Toughen each villain (give each of them a tough status card).\n[star] Boost: Heal 2 damage from the active villain and toughen it.",
  "21110": "[star] Hinder 1[per_hero].\nWhen Defeated: The player who defeated this scheme draws 1 card.",
  "21112":
    "Stalwart. Toughness.\nWhen Revealed: Find Thanos's Helmet (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and reveal it.\nForced Response: After the Infinity Stone deck runs out, give Thanos 1 facedown boost card.",
  "21113":
    "Stalwart. Toughness.\nWhen Revealed: Find Thanos's Armor (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and reveal it.\nForced Response: After the Infinity Stone deck runs out, give Thanos 1 facedown boost card.",
  "21114":
    "Contents: Thanos (I) and Thanos (II). (Thanos (II) and Thanos (III) instead for expert mode.) Thanos, Infinity Gauntlet, and Standard encounter sets. Two modular encounter sets (Black Order and Children of Thanos). (See insert for the Infinity Gauntlet rules.)",
  "21114b":
    "When Revealed: Put the top card of the Infinity Stone deck into play. Find the Sanctuary side scheme and reveal it. (Shuffle.)",
  "21115":
    "When Revealed: Each player shuffles their discard pile into their deck. Each player removes the top half of their deck (rounded down) from the game.",
  "21115b": "If this stage is completed, the players lose the game.",
  "21116":
    "[star] Hinder 1[per_hero]. Victory 1.\nThanos cannot take damage from player cards.\nWhen Defeated: Each player may spend up to 3 [physical] resources from their hand. Deal 2 damage to Thanos for each [physical] resource spent this way. This damage ignores tough status cards.",
  "21117":
    "Attach to Thanos.\nForced Interrupt: When Thanos would take any amount of damage, reduce that amount by 1.\nHero Response: After a hero makes a basic attack against Thanos, spend [energy] [physical] resources → discard this card.",
  "21118":
    "Attach to Thanos.\nThanos gains retaliate 1.\nHero Response: After a hero makes a basic attack against Thanos, spend [mental] [physical] resources → discard this card.",
  "21121":
    "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)\nWhen Revealed: Toughen Thanos (give him a tough status card). If you cannot, place 2 threat on the main scheme.\n[star] Boost: Toughen Thanos.",
  "21122":
    "When Revealed: Give Thanos 1 facedown boost card.\n[star] Boost: Discard the top card of the Infinity Stone deck. Apply its boost icons ([boost]) for this activation as if it were a boost card.",
  "21124": "When Defeated: Choose and discard an Infinity Stone from play.",
  "21127":
    "Villainous. (When this minion activates, give it a boost card.)\n[star] Boost: Give this enemy 1 additional boost card.",
  "21128": "When Defeated: Deal the player who defeated this scheme 1 facedown encounter card.",
  "21129":
    'Permanent. Setup.\nAttach to the villain.\n[star] Forced Response: After attached villain activates against you, resolve the "Special" ability of each Infinity Stone in play. Otherwise, put the top card of the Infinity Stone deck into play.',
  "21133":
    "Special: Heal 3 damage from the villain and give it 1 facedown boost card. Place this card in the Infinity Stone deck discard pile.",
  "21134":
    "Special: Discard cards from the top of the encounter deck until a minion is discarded. Put that minion into play engaged with you. Place this card in the Infinity Stone deck discard pile.",
  "21136a":
    "[star] Hela gets +1 SCH, +1 ATK, and +2[per_hero] hit points for each side scheme in the victory display.\nWhen Hela is defeated, if Odin is not attached to the main scheme, the players win the game.",
  "21137a":
    "[star] Hela gets +1 SCH, +1 ATK, and +3[per_hero] hit points for each side scheme in the victory display.\nWhen Hela is defeated, if Odin is not attached to the main scheme, the players win the game.",
  "21138":
    "Contents: Hela (A1). (Hela (B1) instead for expert mode.) Hela and Standard encounter sets. Two modular encounter sets (Legions of Hel and Frost Giants).\nSetup: Attach Odin to the main scheme, Captive side faceup. Reveal Gnipahellir and Garm. Set Gjallerbru, Skurge, Hall of Nastrond, and Nidhogg aside, out of play. Shuffle the encounter deck.",
  "21138b":
    "Forced Interrupt: When Hela would be defeated, if Odin is attached to this scheme, discard each attachment from Hela and flip her to her Wounded side instead.\nIf this stage is completed, the players lose the game.",
  "21139a":
    'While Odin is not attached to the main scheme, he gains: "The first player gains control of Odin. Odin cannot have cards attached and does not count against the ally limit."\nIf Odin leaves play, the players lose the game.',
  "21140":
    "[star] Hinder 1[per_hero]. Victory 2.\nWhen Defeated: The first player reveals Gjallerbru and Skurge and puts them into play. Deal each other player 1 facedown encounter card.",
  "21141":
    "[star] Hinder 1[per_hero]. Victory 4.\nWhen Defeated: The first player detaches Odin from the main scheme and takes control of him. Deal each player 1 facedown encounter card.",
  "21142":
    "[star] Hinder 1[per_hero]. Victory 3.\nWhen Defeated: The first player reveals Hall of Nastrond and Nidhogg and puts them into play. Deal each other player 1 facedown encounter card.",
  "21147":
    "Attach to Hela.\n[star] Forced Response: After Hela schemes, give her 1 facedown boost card.\n[star] Boost: Attach Hela's Crown to Hela.",
  "21149":
    "When Revealed: Place 1 threat on the main scheme. Place 1 additional threat on the main scheme for each side scheme in the victory display.\n[star] Boost: If damage from this attack defeats an ally, place 2 threat on the main scheme.",
  "21153":
    "Treat attached ally as an Undead minion with a blank text box. Attached minion's SCH is equal to its printed THW, and it does not take consequential damage.\nWhen Revealed: Discard cards from the top of your deck until you discard an ally. Put that ally into play engaged with you with Fallen Warrior attached to it.",
  "21157": "Toughness.\n[star] Boost: If this activation is an attack and it damages a character, stun that character.",
  "21158":
    "Attach to your identity.\nAttached identity cannot ready.\nAlter-Ego Action: Spend [energy] [physical] resources → discard this card.",
  "21160":
    "Victory 1.\nLoki cannot take damage while a side scheme is in play.\nWhen Defeated: Discard cards from the top of the encounter deck until a side scheme is discarded. Reveal that side scheme.",
  "21165":
    "Contents: Loki, Infinity Gauntlet, and Standard encounter sets. Two modular encounter sets (Enchantress and Frost Giants).\nSetup: Set each copy of the Loki villain aside, out of play. Put the War in Asgard side scheme into play. Shuffle the encounter deck. Reveal 1 set-aside Loki villain at random. Reveal the top card of the Infinity Stone deck.",
  "21165b":
    "Forced Interrupt: When Loki is defeated, advance to a random set-aside Loki villain.\nIf the number of Lokis in the victory display is equal to the victory condition, the players win the game. (See rules insert.)\nIf this stage is completed, the players lose the game.",
  "21166":
    "[star] Hinder 1[per_hero].\nWhen Defeated: Reveal the top card of the Infinity Stone deck. Swap Loki with a random set-aside Loki villain.",
  "21167":
    "[star] Hinder 1[per_hero].\nWhen Defeated: Reveal the top card of the Infinity Stone deck. Swap Loki with a random set-aside Loki villain.",
  "21168":
    "[star] Hinder 1[per_hero].\nWhen Defeated: Reveal the top card of the Infinity Stone deck. Swap Loki with a random set-aside Loki villain.",
  "21169":
    "[star] Hinder 1[per_hero].\nWhen Defeated: Reveal the top card of the Infinity Stone deck. Swap Loki with a random set-aside Loki villain.",
  "21170":
    "Attach to Loki.\nHero Response: After you make a basic attack against Loki, spend [energy] [physical] resources → discard this card.\n[star] Boost: Attach this card to Loki.",
  "21171":
    "Attach to Loki.\nHero Response: After you make a basic attack against Loki, spend [mental] [physical] resources → discard this card.\n[star] Boost: Attach this card to Loki.",
  "21172":
    "Attach to Loki.\nForced Response: After Loki is swapped with a set-aside Loki villain, toughen him (give him a tough status card).\nHero Response: After you make a basic attack against Loki, spend [energy] [mental] resources → discard this card.",
  "21174":
    "When Revealed (Alter-Ego): You are stunned. If you were already stunned, place 2 threat on the main scheme.\nWhen Revealed (Hero): You are stunned. If you were already stunned, take 2 damage.",
  "21175":
    "When Revealed: Shuffle the Infinity Stone deck discard pile into the Infinity Stone deck and reveal the top card.\n[star] Boost: Discard the top card of the Infinity Stone deck. Apply its boost icons ([boost]) for this activation as if it were a boost card.",
  "21176":
    "When Revealed: Swap Loki with a random set-aside Loki villain. Loki activates against you.\n[star] Boost: Give Loki 1 additional boost card and toughen him (give him a tough status card).",
  "21177":
    "When Revealed: Find a copy of Seduced (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and attach it to your identity.",
  "21178":
    "Treat attached ally as an Enthralled minion with a blank text box. Attached minion's SCH is equal to its printed THW, and it does not take consequential damage.\nWhen Revealed: Attach to the ally with the highest cost without a copy of Beguiled attached. Attached ally engages its controller. If you cannot attach this card, it gains surge.",
  "21179":
    "Attach to your identity.\nYou cannot make basic attacks or play Attack events.\nAlter-Ego Action: Spend [energy] [mental] resources → discard this card.",
  "21180a":
    "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)\nWhen Defeated: Flip this card over.",
  "21181":
    "[star] Hinder 2[per_hero]. Victory 2.\nWhen Revealed: Each player places 1 card at random from their hand facedown here.\nWhen Defeated: Return each facedown card here to its owner's hand.",
  "21182a":
    "[star] Hinder 1[per_hero].\nWhen Defeated: Each player shuffles 1 copy of Shawarma into their deck. Flip this card over.",
  "21183": "Max 1 per deck.",
  "21184a":
    "[star] Hinder 1[per_hero].\nWhen Defeated: Each player searches their deck and discard pile for 1 card, adds it to their hand, and shuffles their deck. Flip this card over.",
  "21184b":
    "[star] Hinder 2[per_hero]. Victory 2.\nForced Interrupt: When the player phase ends, place 1 crash counter here. If there are 2 crash counters here, each player adds 1 copy of the System Shock obligation to their hand. Remove this card from the game.",
  "21185":
    'You cannot choose to discard this card from your hand.\nWhile this card is in your hand, it gains: "Alter-Ego Action: Spend a [mental] resource → remove this card from the game."',
  "21186a":
    'Threat cannot be removed from this scheme unless Hela has the Wounded trait.\nWhen Defeated: Each player puts a copy of the Norn Stone upgrade into play under their control on its "Setup" side. Flip this card over.',
  "21186b":
    "[star] Hinder 2[per_hero]. Victory 1.\nThreat cannot be removed from this scheme unless the first player controls Odin.\nWhen Defeated: Heal all damage from Odin and flip him to his King side.",
  "21187a":
    "+1 THW. +1 ATK. +1 DEF.\nPermanent. Setup. (This card begins the game in play and cannot leave play.)\nHero Action: Ready your hero. Flip this card over.",
  "21187b":
    "+1 THW. +1 ATK. +1 DEF.\nPermanent.\nAlter-Ego Action: Exhaust Norn Stone → heal 1 damage from your identity.",
  "21188":
    "Peril. Surge.\nWhen Revealed: Find your nemesis minion (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and put it into play engaged with you.",
  "21190": "Action: Spend a [physical] resource → ready Lady Sif (this ally).",
  "21191": "[star] While making a basic thwart, Fandral (this ally) ignores crisis icons ([crisis]).",
  "21192":
    "[star] Hogun's (this ally's) attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)",
  "21193":
    "Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\nToughness. (Give this character a tough status card when it enters play.)",
  "22001a":
    'Combat Protocols — Forced Response: After your turn begins, resolve the "Special" ability on each Technique upgrade you control, then discard each Technique upgrade resolved this way.',
  "22002": 'When Played: You may choose a Technique upgrade you control and resolve its "Special" ability.',
  "22005":
    "While in hero form, Nebula ignores the guard keyword, the patrol keyword, and the crisis icon ([crisis]).\nSpecial: Choose to either stun or confuse an enemy.",
  "22006":
    "+1 THW. +1 ATK.\nWhile in hero form, Nebula gains stalwart. (She cannot be stunned or confused.)\nSpecial: Toughen Nebula (give her a tough status card).",
  "22008":
    "While Nebula is in hero form, reduce the amount of damage she takes from each attack by 1.\nSpecial: Look at the top 3 cards of the encounter deck. Discard 1 of them and put the others back in any order.",
  "22009":
    'Alter-Ego Action: Choose one:\n• Shuffle up to 2 Technique upgrades from your discard pile into your deck.\n• Discard cards from the top of your deck until you discard a Technique upgrade. Put that upgrade into play, then resolve its "Special" ability.',
  "22010":
    'Hero Action: Choose up to X Technique upgrades you control. Resolve each of their "Special" abilities (in the order of your choice).',
  "22011": "When Played: For each [mental] you paid for this card, you may choose a minion and confuse it.",
  "22012":
    'Hero Interrupt: When a boost card is turned faceup, exhaust Wraith (this ally) and deal 1 damage to him → cancel that card\'s "Boost" effect.',
  "22013":
    "[star] While there is no threat on the main scheme, reduce all consequential damage Venom (this ally) takes by 1.",
  "22014":
    "When Played: Attach to an identity without a copy of Justice Served attached.\nHero Response: After you thwart and remove the last threat from a scheme, discard Justice Served → ready your hero.",
  "22015":
    "Max 1 per round.\nHero Action: Find a side scheme (search the encounter deck, then shuffle) and reveal it → draw 3 cards.",
  "22027":
    "Give to the Nebula player.\nYou may flip to alter-ego form. Choose:\n• Exhaust your alter-ego → remove Inferiority Complex from the game.\n• Choose and discard 2 Technique upgrades you control. If no upgrade was discarded this way, this card gains surge. Discard this card.",
  "22028":
    "Forced Interrupt: When this minion would enter play, discard the Gamora ally from play.\n[star] Forced Response: After Gamora attacks and damages you, choose and discard an upgrade you control.\n(Nebula's nemesis minion.)",
  "22030":
    "Attach to Gamora. If you cannot, attach to the villain.\nHero Action: Discard an upgrade you control → discard this card.",
  "22031":
    "When Revealed: Gamora attacks you. If the Gamora hero or ally is in play, she attacks you (resolve her ATK against you without exhausting her). If no attack was made this way, this card gains surge.",
  "22032":
    "+2 ATK.\nWhen Played: Attach to a Guardian ally without a copy of Energy Spear attached.\n[star] Attached ally's attacks gain piercing.",
  "22034":
    "Max 2 per deck. Uses (2 training counters).\nAlter-Ego Action: Exhaust this card and remove 1 training counter from it → choose a Protection (green) event in your discard pile and shuffle it into your deck.",
  "22035":
    "Prerequisite (Guardian).\nWhen Played: Attach to a friendly character without a copy of Honorary Guardian attached.\nAttached character gets +1 hit point and gains the Guardian trait.",
  "23001b":
    "Action: Choose a War Machine card in your discard pile and shuffle it into your deck. (Limit once per phase.)\nForced Response: After you change to this form, discard each ammo counter from your identity.",
  "23002":
    "When Played: You may search your deck and discard pile for a Tech upgrade and add it to your hand. (Shuffle.)",
  "23004":
    "War Machine gains the Aerial trait.\nHero Response: After you change to hero form, exhaust Upgraded Chassis → toughen War Machine (give him a tough status card).",
  "23005":
    "Resource: Exhaust Gauntlet Gun → generate a [wild] resource for a War Machine event and place 1 ammo counter on War Machine. (Use only while paying for that event.)",
  "23007":
    "Hero Action (attack): Exhaust Shoulder Cannon → deal 1 damage to an enemy. You may remove 1 ammo counter from War Machine to ready Shoulder Cannon.",
  "23010": "Hero Action: Remove 3 ammo counters from War Machine → deal 3 damage to each enemy.",
  "23012":
    "You may play the event attached to Black Panther (this ally) as if it were in your hand.\nWhen Played: You may choose a Leadership (blue) event in your discard pile and attach it to Black Panther facedown.",
  "23013":
    "When Played: You may discard the top 4 cards of your deck. If you discard a printed [energy] resource, deal 3 damage to an enemy. If you discard more than one printed [energy] resource, also stun that enemy.",
  "23016":
    "Uses (3 command counters).\nAction: Exhaust Command Team and remove 1 command counter from it → ready an ally.",
  "23018": "Hero Action: Discard an ally you control → remove threat from a scheme equal to that ally's printed cost.",
  "23019": "Hero Action: Discard an ally you control → deal damage to an enemy equal to that ally's printed cost.",
  "23024":
    "Team-Up (Iron Man and War Machine). Max 1 per deck.\nHero Action: Search your deck for a tech upgrade and put it into play. (Shuffle.) Ready Iron Man and War Machine.",
  "23028":
    "Give to the James Rhodes player.\nYou may flip to alter-ego form. Choose:\n• Exhaust James Rhodes → remove Equipment Malfunction from the game.\n• Remove all ammo counters from your identity. If 2 or fewer ammo counters were removed this way, this card gains surge. Discard this card.",
  "23030":
    "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)\nWhen Defeated: Deal 1 damage to each identity.",
  "23031":
    "When Revealed: Discard an upgrade you control. If you cannot, this card gains surge.\n[star] Boost: If this activation is an undefended attack, discard an upgrade you control.",
  "23032":
    "Alliance. (The players can pay this card's costs as a group.)\nHero Action (attack): Exhaust an Avenger character and a Guardian character → deal X damage to an enemy, where X is the combined ATK of those characters. This attack gains overkill.",
  "23033":
    "Max 2 per deck. Uses (2 training counters).\nAlter-Ego Action: Exhaust this card and remove 1 training counter from it → choose a Justice (yellow) event in your discard pile and shuffle it into your deck.",
  "23034":
    "Alliance.\nHero Interrupt: When a friendly character would take any amount of damage from an attack, exhaust an Avenger character and a Guardian character → prevent all of that damage. Deal that much damage to the attacking enemy.",
  "23035":
    "+1 ATK.\nWhen Played: Attach to an ally without a copy of Sidearm attached.\n[star] Attached ally's attacks gain ranged.",
  "24003":
    "When Revealed: Choose 1 set-aside modular encounter set at random, then shuffle it into the encounter deck.\nFoul Play — Special: Discard the top 2 cards of the encounter deck. Deal each card discarded this way that does not belong to The Hood encounter set to yourself as a facedown encounter card.",
  "24004a":
    "Contents: The Hood (I) and The Hood (II). (The Hood (II) and The Hood (III) instead for expert mode.) The Hood and Standard encounter sets.\nSetup: Choose 7 modular encounter sets and set them aside (you may choose randomly). Choose 1 of those sets at random, then shuffle it into the encounter deck.",
  "24005b":
    'When Revealed: Each player must resolve The Hood\'s "Foul Play" ability in player order. For each player who was not dealt at least 1 facedown encounter card this way, place 2 threat here.',
  "24006b":
    '[star] Forced Response: After resolving step one of the villain phase, each player must resolve The Hood\'s "Foul Play" ability in player order.\nIf this stage is completed, the players lose the game.',
  "24008":
    "Attach to The Hood.\nThe Hood gains retaliate 1 and steady. (Steady characters require 2 status cards of the same type to be stunned or confused.)\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.",
  "24009":
    "Attach to The Hood.\nHero Action: Spend [mental] [physical] resources → discard this card.\n[star] Boost: Reveal this card.",
  "24011":
    '[star] Hinder 2[per_hero]. (This card enters play with 2[per_hero] additional threat on it.)\nForced Interrupt: When the villain phase begins, each player must resolve The Hood\'s "Foul Play" ability in player order.',
  "24018":
    "[star] Forced Interrupt: When Brothers Grimm activates against you, discard cards from the top of the encounter deck until an attachment is discarded. Reveal that card.\n[star] Boost: After this activation ends, put Brothers Grimm into play engaged with the first player.",
  "24019":
    "Attach to a Mystic minion. If you cannot, attach to the villain.\n[star] Forced Response: After attached enemy activates against you, discard this card → discard 1 card at random from your hand and deal yourself 1 facedown encounter card.",
  "24020":
    "Attach to a Mystic minion. If you cannot, attach to the villain.\n[star] Forced Response: After attached enemy activates against you, discard this card → take 3 indirect damage and deal yourself 1 facedown encounter card.",
  "24021":
    "Attach to a Mystic minion. If you cannot, attach to the villain.\n[star] Forced Response: After attached enemy activates against you, discard this card → stun your identity and deal yourself 1 facedown encounter card.",
  "24022":
    "Attach to a Mystic minion. If you cannot, attach to the villain.\n[star] Forced Response: After attached enemy activates against you, discard this card → choose and discard 1 ally, support, or upgrade you control and deal yourself 1 facedown encounter card.",
  "24026":
    "Quickstrike.\n[star] Forced Interrupt: When Crossfire attacks, he attacks the friendly character with the fewest remaining hit points. That attack gains overkill and ranged.",
  "24027":
    "As an additional cost for the engaged player to ready a hero or ally they control, that player must spend a [mental] resource.\n[star] Boost: Discard cards from the top of your deck until you discard an ally.",
  "24028":
    "When Revealed: Discard cards from the top of the encounter deck until a Crossfire's Crew minion is discarded. Reveal that minion. Take indirect damage equal to the number of Crossfire's Crew minions in play.",
  "24031":
    "Incite 1. Peril.\nWhen Revealed: Find your nemesis minion (search each game area where it could be, such as the set-aside area, encounter deck, and discard pile, then shuffle) and put it into play engaged with you.",
  "24033":
    "When Revealed: Find Mister Hyde (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and reveal him.\nForced Interrupt: When a Brute enemy would take any amount of damage, remove that much threat from this scheme instead.",
  "24034":
    "When Revealed: If Mister Hyde is in play, discard this card → Mister Hyde attacks you with +2 ATK. That attack gains overkill.\nWhen Defeated: Find Mister Hyde (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and put him into play engaged with the player who was engaged with Calvin Zabo.",
  "24035":
    "When Revealed: If Calvin Zabo is engaged with a player, discard Calvin Zabo → Mister Hyde engages that player, toughen Mister Hyde (give him a tough status card), and deal 1 damage to each hero and ally in play.",
  "24036":
    "When Revealed: If Calvin Zabo is in play, he schemes with +3 SCH, then he takes 4 damage. If Mister Hyde is in play, toughen him (give him a tough status card) and he attacks you (even if you are in alter-ego form). If neither is in play, this card gains surge.",
  "24037":
    "Attach to the minion with the most remaining hit points. If you cannot, find a minion (search the encounter deck and discard pile, then shuffle), put it into play engaged with you, and attach this card to it.\n[star] Attached minion's attacks deal indirect damage.",
  "24038":
    "Attach to the minion with the most remaining hit points. If you cannot, find a minion (search the encounter deck and discard pile, then shuffle), put it into play engaged with you, and attach this card to it.\nAttached minion gets +4 hit points and gains retaliate 2.",
  "24040":
    "Attach to the minion with the most remaining hit points. If you cannot, this card gains surge.\nAttached minion gets +3 hit points.\n[star] Attached minion's attacks gain overkill.",
  "24041":
    "Guard. (The engaged player cannot attack any villain.)\nToughness. (Give this character a tough status card when it enters play.)",
  "24042":
    "When Revealed: Search the encounter deck for a Criminal minion and put it into play engaged with you. (Shuffle.) If no minion was put into play this way, this card gains surge.",
  "24043":
    "[star] Forced Response: After Beetle attacks and damages you, discard the lowest-cost upgrade you control.\n[star] Boost: Choose and discard an upgrade you control.",
  "24045":
    "Forced Response: After Shocker is attacked, stun the attacking character.\n[star] Boost: Stun the character you control with the highest ATK value.",
  "24047":
    "[star] Forced Interrupt: When White Rabbit attacks you, discard 1 card at random from your hand.\n[star] Boost: Choose and discard 1 identity-specific card from your hand.",
  "24049a":
    "Standard Mode Only.\nPermanent. Setup.\nThe villain gains steady. (Steady characters require 2 status cards of the same type to be stunned or confused.)",
  "24049b":
    "Expert Mode Only.\nPermanent. Setup.\nEach enemy gains steady. (Steady characters require 2 status cards of the same type to be stunned or confused.)",
  "24051":
    "When Revealed (Alter-Ego): Discard the top 7 cards of the encounter deck. Put the first minion discarded this way into play engaged with you.\nWhen Revealed (Hero): The villain and each minion engaged with you attacks you. This card gains surge.",
  "24053":
    "When Revealed: Reveal your set-aside nemesis minion and put it into play engaged with you. Reveal your set-aside nemesis side scheme and put it into play. Shuffle the rest of your set-aside nemesis encounter set into the encounter deck. If your nemesis minion does not enter the game this way, this card gains surge.",
  "24058":
    "When Revealed: Discard cards from the top of the encounter deck until a minion is discarded. Put that minion into play engaged with you.",
  "24061":
    "Surge.\nWhen Revealed: Discard each other Setting environment in play.\nEach enemy in play gains 1 acceleration icon ([acceleration]).\nEach hero and ally in play gets +1 THW.",
  "24063":
    "Surge.\nWhen Revealed: Discard each other Setting environment in play.\nEach character in play gains steady. (Steady characters require 2 status cards of the same type to be stunned or confused.)",
  "24064":
    "[star] Hinder 2[per_hero]. (This card enters play with 2[per_hero] additional threat on it.)\nThe villain and each Elite minion gain retaliate 1.",
  "24065":
    "Villainous. (When this minion activates, give it a boost card.)\n[star] While Wrecker is attacking, he gets +2 ATK if the attack is undefended.",
  "24070":
    "When Revealed: Toughen each Brute enemy in play (give each of them a tough status card). If no tough status card was given this way, discard cards from the top of the encounter deck until a Brute minion is discarded and reveal that minion.",
  "25001b":
    'Setup: Set the Death-Glow upgrade aside, out of play. (Do this before shuffling your deck.)\n"Not this day." — Action: Detach Death-Glow and set it aside, out of play.',
  "25002":
    "When Played: Attach to an enemy.\nForced Interrupt: When attached enemy is defeated, set this card aside, out of play. If Valkyrie defeated that enemy, ready her.",
  "25003":
    "Alter-Ego Action: Exhaust Annabelle Riggs (this ally) → search the top 5 cards of your deck for a Valkyrie card and add it to your hand. (Shuffle.)",
  "25005":
    "+1 DEF.\nRestricted. (Max 2 restricted cards per character.)\n[star] While defending against the enemy with Death-Glow attached, Valkyrie gets +2 DEF instead.",
  "25006":
    "+1 ATK.\nRestricted. (Max 2 restricted cards per character.)\n[star] While attacking the enemy with Death-Glow attached, Valkyrie gets +2 ATK instead.",
  "25007": "You get +4 hit points and gain the Aerial trait.",
  "25010":
    "Hero Action: Find a minion (search the encounter deck and discard pile, then shuffle) and put it into play engaged with you → draw 2 cards.",
  "25011":
    "Hero Interrupt (defense): When the enemy with Death-Glow attached attacks, declare Valkyrie the defender without exhausting her. She gets +2 DEF for this attack.",
  "25012":
    "Hero Action (attack): Deal 7 damage to an enemy. If that enemy has Death-Glow attached, this attack gains overkill.",
  "25013":
    "Toughness.\n[star] Interrupt: When Thor (this ally) attacks a minion engaged with a player, spend a [energy] resource → resolve this attack against each minion engaged with that player (in the order of your choice).",
  "25014": "When Played: If you are engaged with a minion, you may toughen Throg (give this ally a tough status card).",
  "25023":
    "Prerequisite (Asgard).\nAction: Exhaust The Bifrost → search your deck for an Asgard ally and play it (paying its cost). (Shuffle.)",
  "25024":
    "Prerequisite (Asgard).\nAction: Heal 2 damage from your identity. You may discard a status card from your identity.",
  "25028":
    "Give to the Brunnhilde player.\nValkyrie cannot attack the enemy with Death-Glow attached.\nAlter-Ego Action: Spend [energy] [mental] resources → remove Trouble in Otherworld from the game.",
  "25029":
    "When Revealed: Find a copy of Seduced (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and attach it to your identity.",
  "25030": "[star] Hinder 1[per_hero].\nPlayers cannot discard attachments that are attached to friendly characters.",
  "25031":
    "Treat attached ally as an Enthralled minion with a blank text box. Attached minion's SCH is equal to its printed THW, and it does not take consequential damage.\nWhen Revealed: Attach to the ally with the highest cost without a copy of Beguiled attached. Attached ally engages its controller. If you cannot attach this card, it gains surge.",
  "25032":
    "Attach to your identity.\nYou cannot make basic attacks or play Attack events.\nAlter-Ego Action: Spend [energy] [mental] resources → discard this card.",
  "25033":
    "Alliance. (The players can pay this card's costs as a group.)\nHero Action (thwart): Exhaust an Avenger character and a Guardian character → remove X threat from each scheme, where X is the combined THW of those characters.",
  "25034":
    "Max 2 per deck. Uses (2 training counters).\nAlter-Ego Action: Exhaust this card and remove 1 training counter from it → choose a Leadership (blue) event in your discard pile and shuffle it into your deck.",
  "25036":
    "Alliance. (The players can pay this card's costs as a group.)\nHero Action: Choose an avenger character and a guardian character → ready each of those characters.",
  "26001b":
    "[star] While you are in Dense mass form, you get +2 REC.\nWhile you are in Intangible mass form, you get +1 hand size.\nSetup: Put your mass form upgrade into play, Intangible side faceup.",
  "26002a":
    "Mass form. Permanent.\nVision cannot attack or defend (this includes (attack) and (defense) abilities).\nReduce the amount of damage Vision takes from each attack by 2.",
  "26002b": "+2 ATK. +2 DEF.\nMass form. Permanent.\nResponse: After you change to this mass form, draw 1 card.",
  "26003":
    "[star] While you are in Intangible mass form, Vivian (this ally) gets +2 THW.\n[star] While you are in Dense mass form, Vivian gets +2 ATK.",
  "26006":
    "While you are in Dense mass form, you gain retaliate 1.\nWhile you are in Intangible mass form, you gain stalwart.",
  "26009":
    "Prerequisite (Dense mass form).\nHero Action (attack): Deal 5 damage to an enemy. This attack gains piercing.",
  "26010":
    "Prerequisite (Intangible mass form).\nHero Action (thwart): Remove 3 threat from a scheme, ignoring the patrol keyword and the crisis icon ([crisis]).",
  "26011":
    'Prerequisite (Intangible mass form).\nHero Action: Confuse an enemy. Choose an attachment on that enemy with the text "Hero Action" or "Hero Response" and discard that attachment.',
  "26012":
    "Prerequisite (Dense mass form).\nHero Interrupt (defense): When Vision defends, prevent all damage from that attack. Stun the attacking enemy after that attack resolves.",
  "26013":
    "You may play the event attached to Jocasta (this ally) as if it were in your hand.\nWhen Played: You may choose a Defense event in your discard pile and attach it to Jocasta facedown.",
  "26014":
    "Interrupt: When Protector (this ally) would take any amount of damage, spend a [mental] resource → reduce that amount by 1. (Limit once per round.)",
  "26015": "Reduce the amount of damage Victor Mancha (this ally) takes from each attack by 1.",
  "26016":
    "When Played: Attach to an identity without a copy of Flow Like Water attached.\nResponse: After you play a Defense card, deal 1 damage to the attacking enemy.",
  "26022":
    "[star] Interrupt: When Machine Man (this ally) attacks or thwarts, spend up to 3 resources of any type → Machine Man gets +1 THW and +1 ATK for this use for each resource spent this way.",
  "26030":
    "When Revealed: Find Ultron Drones and put it into play. (Shuffle.) Each player puts the top card of their deck into play facedown, engaged with them as a Drone minion.",
  "26031":
    "Each facedown Drone minion engaged with a player has a base SCH of 1, a base ATK of 1, and a base hit points of 1.\nForced Response: After a facedown Drone minion is defeated, place that card in its owner's discard pile.",
  "26032":
    "When Revealed: If Ultron Drones is in play, put the top 2 cards of your deck into play facedown, engaged with you as Drone minions. Otherwise, discard 2 cards at random from your hand.",
  "26033":
    "Max 2 per deck. Uses (2 training counters).\nAlter-Ego Action: Exhaust this card and remove 1 training counter from it → choose an Aggression (red) event in your discard pile and shuffle it into your deck.",
  "26034":
    "When Played: Attach to a side scheme without a copy of Chance Encounter attached.\nInterrupt: When attached side scheme is defeated, search your deck and discard pile for an ally and add it to your hand. (Shuffle.)",
  "26035":
    "Alliance. (The players can pay this card's costs as a group.)\nHero Action: As a group, the players put a total of 1 Avenger ally and 1 Guardian ally into play from their hand(s).",
  "27002":
    "Hero Response (attack): After Ghost-Spider uses a basic power, deal 6 damage to an enemy. (Max 1 per basic power use.)",
  "27003":
    "Alter-Ego Action:\n• If George Stacy is in play, attach 1 event from your hand or discard pile facedown to George Stacy.\n• If George Stacy is not in play, search your deck and discard pile for him and add him to your hand. (Shuffle.)",
  "27005":
    'Hero Interrupt: When a card is revealed from the encounter deck, deal damage to the villain equal to 1 more than the number of boost icons ([boost]) on that card. Cancel that card\'s "When Revealed" effects.',
  "27006":
    "Requirement ([mental]). (While paying for this card, spend the listed resources.)\nHero Interrupt: When an enemy would activate, cancel that activation. If a minion's activation was canceled this way, deal 4 damage to that minion.",
  "27010":
    "Response: After you play Silk (this ally) from your hand, if you control another Web-Warrior card, search the encounter deck for a treachery and discard it. (Shuffle.)",
  "27011":
    "Response: After you play Spider-Man (this ally) from your hand, stun and confuse an enemy if you control at least 3 Web-Warrior cards.",
  "27012":
    "Interrupt: When Spider-UK (this ally) defends against an attack, deal damage to the attacking enemy equal to the number of Web-Warrior cards you control.",
  "27014":
    "Hero Interrupt (defense): When you would take any amount of damage, prevent 2 of that damage. If you paid any [energy] for this card, remove 2 threat from the main scheme.",
  "27015":
    "Hero Action (attack): Discard cards from the top of the encounter deck until you discard a treachery. Reveal that treachery → deal 5 damage to the villain.",
  "27016":
    "Requirement ([physical]). (While paying for this card, spend the listed resources.)\nHero Action: Heal 2 damage from your hero → ready your hero.",
  "27017":
    "Play only if you control a Web-Warrior card.\nInterrupt: When Spider-Man (this ally) leaves play, discard the top 3 cards of the encounter deck. Deal damage to the villain equal to the number of boost icons ([boost]) discarded this way.",
  "27024":
    "When Played: Attach to an identity without a copy of Plan B attached.\nHero Action: Exhaust Plan B and discard 1 random card from your hand → deal 2 damage to an enemy.",
  "27025":
    "Give to the Gwen Stacy player.\nSearch your deck, hand, discard pile, and play area for George Stacy and attach him facedown to this card.\nAlter-Ego Action: Exhaust Gwen Stacy and remove this obligation from the game → add George Stacy to your hand.",
  "27028":
    "Attach to the minion with the most remaining hit points. If you cannot, this card gains surge.\nAttached minion gains the Creature trait and gets +4 hit points.",
  "27030a":
    "Venom Blast — Special: Deal 2 damage to an enemy. Stun that enemy.\nSpider Camouflage — Special: Toughen Spider-Man (give him a tough status card). Confuse an enemy.",
  "27031":
    "Hero Action (attack): Deal 2 damage to an enemy. If that enemy has a stun status card, deal 3 additional damage to it. If that enemy has a confuse status card, deal 3 additional damage to it.",
  "27032": "Max 1 per round.\nAction: Change your form. If you paid any [physical] for this card, ready your identity.",
  "27033":
    'Hero Action (thwart): Remove 4 threat from a scheme. If you paid any [mental] for this card, resolve Spider-Man\'s "Spider Camouflage" ability.',
  "27034":
    'Hero Action (attack): Deal 4 damage to an enemy. If you paid any [energy] for this card, resolve Spider-Man\'s "Venom Blast" ability.',
  "27037":
    '+0 THW. +0 ATK. +0 DEF.\n[star] Hero Response: After your hero uses a basic power, discard Power Within → resolve Spider-Man\'s "Venom Blast" ability.',
  "27038":
    '+0 THW. +0 ATK. +0 DEF.\n[star] Hero Response: After your hero uses a basic power, discard Defense Mechanism → resolve Spider-Man\'s "Spider Camouflage" ability.',
  "27039":
    "Uses (3 web counters). (Enters play with 3 counters. When those are gone, discard this card.)\nHero Resource: Exhaust Web-Shooter and remove 1 web counter from it → generate a [wild] resource.",
  "27040":
    "Response: After Monica Chang (this ally) enters play, search your deck, hand, and discard pile for a copy of the Surveillance Team support and put it into play. (Shuffle.) Place 1 snoop counter on each Surveillance Team you control.",
  "27041": "[star] Reduce the cost to play Spider-Woman (this ally) by 1 for each confused enemy in play.",
  "27046":
    "[star] Response: After Agent 13 (this ally) attacks or thwarts, choose a S.H.I.E.L.D. support → ready that support.",
  "27047":
    "[star] Interrupt: When you use one of Dum Dum Dugan's (this ally's) basic powers, exhaust up to 3 S.H.I.E.L.D. cards you control. For each card exhausted this way, Dum Dum Dugan gets +1 to that power for this use.",
  "27048":
    "Play only if you control a Web-Warrior card.\nInterrupt: When Ghost-Spider (this ally) leaves play, search your deck for an identity-specific event and add it to your hand. (Shuffle.)",
  "27049":
    "Requirement ([energy] [mental] [physical]). (While paying for this card, spend the listed resources.)\n[star] Response: After Spider-Man (this ally) attacks or thwarts, choose another Web-Warrior character → ready that character.",
  "27056":
    "Give to the Miles Morales player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Miles Morales → remove Keeping Secrets from the game.\n• Discard Ganke Lee and Jefferson Davis from play. If neither was discarded this way, this card gains surge. Discard this obligation.",
  "27058":
    "Stalwart.\nWhen Revealed: If you are in alter-ego form, toughen Prowler (give him a tough status card).\n(Spider-Man's nemesis minion.)",
  "27060":
    "When Revealed: Prowler attacks the player with the fewest remaining hit points (even if that player is in alter-ego form). If that attack defeats a character or no attack was made this way, this card gains surge.",
  "27061":
    'Sand Blast — [star] Forced Interrupt: When Sandman attacks you, that attack deals indirect damage. If your identity takes any amount of damage from that attack, resolve the "Surging Sands" ability on City Streets.\n(If another player defends, do not resolve "Surging Sands.")',
  "27064a":
    "Contents: Sandman (I) and Sandman (II). (Sandman (II) and Sandman (III) instead for expert mode.) Sandman, City in Chaos, and Standard encounter sets. One modular encounter set (Down to Earth).\nSetup: Find the City Streets environment and put it into play. Place 4 sand counters on it.",
  "27066":
    'Attach to Sandman.\nForced Interrupt: When you would deal any amount of damage to Sandman, discard Sand Form instead → resolve the "Surging Sands" ability on City Streets.\n[star] Boost: Reveal this card.',
  "27073":
    "Toughness. (Give this character a tough status card when it enters play.)\nVengeance — Forced Response: After you or an ally you control attacks and damages Venom, place 1 facedown boost card on your identity.",
  "27074":
    "Steady. Toughness.\nWhen Revealed: Find the Tooth and Nail side scheme (search the encounter deck and discard pile, then shuffle) and put it into play.\nVengeance — Forced Response: After you or an ally you control attacks and damages Venom, place 1 facedown boost card on your identity.",
  "27075":
    "Retaliate 1. Steady. Toughness.\nWhen Revealed: Place 2 facedown boost cards on each identity.\nRetribution — Forced Response: After you or an ally you control attacks and damages Venom, place 1 facedown boost card on your identity (2 facedown boost cards instead if this is the first attack this turn).",
  "27076a":
    "Contents: Venom (I) and Venom (II). (Venom (II) and Venom (III) instead for expert mode.) Venom, Symbiotic Strength, and Standard encounter sets. One modular encounter set (Down to Earth).\nSetup: Put the Bell Tower environment into play, QUIET side faceup.",
  "27076b":
    "Forced Interrupt: When Venom activates against you, move each facedown boost card from your identity to Venom.\nIf this stage is completed, the players lose the game.",
  "27082":
    "When Revealed: Venom activates against you. Each boost card turned faceup during that activation gets +1 boost icon ([boost]).\n[star] Boost: Remove 1 chime counter from the Bell Tower.",
  "27083":
    'When Revealed: Remove 2 chime counters from the Bell Tower. If the Bell Tower is on its QUIET side, take 1 damage. If it is on its RINGING side, remove 1 threat from the main scheme.\n[star] Boost: Resolve this card\'s "When Revealed" ability.',
  "27084":
    "Seeds of Fear — [star] Forced Response: After you resolve a boost card during Mysterio's activation, place that card in your discard pile if it has the illusion trait.",
  "27087a":
    "Contents: Mysterio (I) and Mysterio (II). (Mysterio (II) and Mysterio (III) instead for expert mode.) Mysterio, Personal Nightmare, and Standard encounter sets. One modular encounter set (Whispers of Paranoia).\nSetup: Put a Shifting Apparition minion into play engaged with each player. (Shuffle.)",
  "27087b":
    "Forced Interrupt: When you would draw or discard an encounter card from your deck, deal it to yourself as a facedown encounter card → draw 1 card.",
  "27088a": "When Revealed: In player order, shuffle the top 2 cards of the encounter deck into each player's deck.",
  "27088b":
    "Forced Interrupt: When you would draw or discard an encounter card from your deck, deal it to yourself as a facedown encounter card → draw 1 card.\nIf this stage is completed, the players lose the game.",
  "27090":
    "Attach to Mysterio.\nForced Interrupt: When you would deal any amount of damage to Mysterio, discard the top 4 cards of your deck instead. Discard this card.\n[star] Boost: Give Mysterio 1 additional boost card for this activation.",
  "27091":
    "Guard. (The engaged player cannot attack any villain.)\nWhen Defeated: If this minion was defeated with excess damage, the defeating player shuffles the top card of the encounter deck into their deck.",
  "27093":
    "Surge.\nWhen Revealed: Discard your hand. Draw up to your hand size.\n[star] Boost: Choose to either spend [mental] [mental] resources or deal this card to yourself as a facedown encounter card.",
  "27099":
    "[star] Forced Response: After Vulture attacks and damages you, choose and discard 1 card from your hand. Move the active counter to the next villain in the activation order.\nWhen Defeated: Remove 4 threat from a side scheme (7 threat instead if no other villain is in play). Set this villain aside.",
  "27100a":
    "Contents: Doctor Octopus, Electro, Hobgoblin, Kraven the Hunter, Scorpion, and Vulture. The Sinister Six, Guerrilla Tactics, and Standard encounter sets.\nSetup: Choose X villains at random, where X is 1 more than the number of players. Put those villains into play, place the active counter on the villain with the lowest activation order value, and set the other villains aside. Put the Light at the End side scheme into play, trap! side faceup.",
  "27100b":
    'Ambush! — Special: Choose a set-aside villain at random, put that villain into play, and place the active counter on it. (In expert mode, place 2 threat on Light at the End.)\nForced Interrupt: When a villain would activate, if no villain is in play, resolve this card\'s "Ambush!" ability. Continue that activation.',
  "27101a":
    "When Revealed: Choose a set-aside villain at random, put that villain into play, and place the active counter on it (even if another villain has the counter). If no villain was put into play this way or this is expert mode, deal the first player 1 facedown encounter card.",
  "27101b":
    'Ambush! — Special: Choose a set-aside villain at random, put that villain into play, and place the active counter on it. (In expert mode, place 2 threat on Light at the End.)\nForced Interrupt: When a villain would activate, if no villain is in play, resolve this card\'s "Ambush!" ability. Continue that activation.\nIf this stage is completed, the players lose the game.',
  "27102a":
    '[star] Hinder 10[per_hero]. Permanent.\nThe players cannot win unless they escape.\nForced Interrupt: When the last threat is removed from this scheme, resolve the "Ambush!" ability on the main scheme. Flip this card. (The players can escape on the other side.)',
  "27102b":
    "[star] Hinder 10[per_hero]. Permanent.\nThe players cannot win unless they escape.\nForced Interrupt: When the last threat is removed from this scheme, the players escape and win the game.",
  "27104":
    'Attach to the villain with the most remaining hit points. If you cannot, resolve the "Ambush!" ability on the main scheme, then attach this card to the active villain.\nThreat cannot be removed from Light at the End.',
  "27105":
    'Attach to the villain with the lowest activation order value. If you cannot, resolve the "Ambush!" ability on the main scheme, then attach this card to the active villain.',
  "27106":
    'Attach to the villain with the highest ATK. If you cannot, resolve the "Ambush!" ability on the main scheme, then attach this card to the active villain.\nYou cannot attack villains who do not have an attached copy of Take One for the Team.',
  "27111":
    "When Revealed (Alter-Ego): The villain with the lowest activation order value schemes with +X SCH, where X is equal to the total SCH of all other villains in play.\nWhen Revealed (Hero): The villain with the highest activation order value attacks you with +X ATK, where X is equal to the total ATK of all other villains in play.",
  "27112":
    'In expert mode, this card gains surge and cannot be canceled.\nWhen Revealed: Resolve the "Ambush!" ability on the main scheme. If no villain was put into play this way, place 3 threat on Light at the End.',
  "27114":
    'Steady. Toughness.\nWhen Revealed: Deal 2 facedown encounter cards to each player.\nClaim the Throne — [star] Forced Response: After Venom Goblin activates against you, move the glider counter to the main scheme with the least threat. Resolve its "Special" ability.',
  "27115":
    'Retaliate 1. Stalwart. Toughness.\nWhen Revealed: Deal 3 facedown encounter cards to each player.\nReign of Terror — [star] Forced Response: After Venom Goblin activates against you, move the glider counter to the main scheme with the least threat. Place 1 threat on that scheme and resolve its "Special" ability.',
  "27116a":
    "Contents: Venom Goblin (I) and Venom Goblin (II). (Venom Goblin (II) and Venom Goblin (III) instead for expert mode.) Venom Goblin, Symbiotic Strength, and Standard encounter sets. One modular encounter set (Goblin Gear).\nSetup: Put the Lower Manhattan, Midtown Manhattan, and Upper Manhattan main schemes into play. Place the glider counter on Midtown Manhattan. Flip this card and set it aside.",
  "27116b":
    '• Player cards that affect "the main scheme" can apply to any main scheme.\n• Encounter cards that affect "the main scheme" only apply to the scheme with the glider counter (including the placing of acceleration tokens).\n• Each main scheme accumulates threat each round according to its acceleration value and any acceleration tokens on that scheme.',
  "27120":
    "Attach to Venom Goblin.\nHero Action: Spend [energy] [mental] [physical] printed resources → discard this card.",
  "27122":
    "Retaliate 1. Steady. Toughness.\n[star] While a symbiote environment is in play, Symbiotic Monstrosity gets +3 hit points.\n[star] Boost: If this activation is an attack, this attack deals indirect damage.",
  "27125":
    '[star] Hinder 2[per_hero]. (This card enters play with 2[per_hero] additional threat on it.)\nWhen Revealed: Move the glider counter to the main scheme with the most threat. Resolve that scheme\'s "Special" ability.',
  "27126":
    'Surge.\nWhen Revealed: Resolve the "Special" ability of the scheme with the glider counter.\n[star] Boost: Resolve the "Special" ability of the scheme with the glider counter.',
  "27128":
    "Steady. (Steady characters require 2 status cards of the same type to be stunned or confused.)\n[star] Rhino's attacks gain overkill and piercing.",
  "27129":
    "When Revealed: Rhino schemes with +2 SCH. If Rhino is not in play, find the Rhino minion (search the encounter deck and discard pile, then shuffle) and put him into play engaged with you.",
  "27130":
    "Peril.\nWhen Revealed: Choose:\n• Place 1 acceleration token on the main scheme.\n• Exhaust a character you control and spend 1 resource of any type.",
  "27134":
    "When Revealed: You may change form. If you are in hero form, place 2 threat on the main scheme. If you are in alter-ego form, you cannot change form during your next turn.",
  "27135":
    "When Revealed: Find a copy of your obligation (search each game area where it could be, such as the encounter deck, discard pile, set-aside area, and removed-from-game area, then shuffle) and reveal it. During that reveal, if you change to alter-ego form, discard 1 random card from your hand. If your obligation was not revealed this way, this card gains surge.",
  "27136":
    "Attach to the villain.\nForced Response: After attached villain activates against you, it activates against you again. (Limit once per round per player.)\nHero Action: Discard any number of Attack cards from your hand with a combined resource cost of 3 or more → discard this card.",
  "27137":
    "Attach to the villain.\nUses (2 bomb counters).\n[star] Forced Response: After the villain attacks you, remove 1 bomb counter from here → exhaust 1 upgrade and 1 support you control.",
  "27138":
    "Attach to the villain.\nUses (2 bomb counters).\n[star] Forced Response: After the villain attacks you, remove 1 bomb counter from here → take 2 indirect damage.",
  "27139":
    "Attach to the villain.\nUses (2 bomb counters).\n[star] Forced Response: After the villain attacks you, remove 1 bomb counter from here → discard 1 event from your hand with the lowest cost.",
  "27141":
    "When Revealed: If Advanced Glider is in play, the villain activates against you. If it is not in play, find Advanced Glider (search the encounter deck and discard pile, then shuffle) and reveal it.\n[star] Boost: Give the villain 2 additional boost cards for this activation.",
  "27142":
    "In expert mode, Life-Size Decoy gains toughness.\nThe engaged player cannot thwart side schemes.\n[star] Boost: Put this minion into play engaged with you.",
  "27144":
    "Each enemy gains 1 hazard icon ([hazard]).\n[star] Boost: Deal 1 indirect damage to each player. (In expert mode, deal 1 additional indirect damage to the first player.)",
  "27145":
    "Each enemy gets +1 SCH and +1 ATK.\n[star] Boost: In expert mode, this card gets +2 boost icons ([boost][boost]) for this activation.",
  "27146":
    "In expert mode, this card gains surge.\nWhen Revealed: Place 1 threat on the main scheme for each enemy in play.",
  "27148":
    "Surge.\nAttach to the villain.\n[star] Forced Response: After attached villain attacks and damages your identity, place 2 threat on the main scheme.\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.",
  "27150":
    "Surge.\nAttach to the villain.\nReduce the amount of damage attached villain takes from each attack by 1.\nHero Action: Toughen the villain (give it a tough status card) and give it 1 facedown boost card → discard this card.",
  "27151":
    "Surge.\nAttach to the villain.\nHero Action: The villain attacks you. After that attack ends, if your identity took no damage from that attack, discard this card.",
  "27153":
    "Attach to your identity.\nYou cannot resolve triggered abilities in your hero's printed text box. (Triggered abilities are ones with bold timing triggers.)\nAlter-Ego Action: Discard 1 identity-specific card at random from your hand → discard this card.",
  "27154":
    "[star] Evil Doppelgänger gets +X SCH and +X ATK, where X is equal to the number of identity-specific cards in the engaged player's hand.\n[star] Boost: Draw 3 cards. Discard 3 random cards from your hand.",
  "27157":
    "Peril.\nWhen Revealed: Discard cards from the top of your deck equal to the number of cards in your hand. If at least 1 identity-specific card was discarded this way, place 1 threat on the main scheme. If no identity-specific card was discarded this way, take 1 damage.",
  "27158":
    "Incite 2. Villainous.\n[star] Forced Response: After Doctor Octopus activates against you, place 1 threat on each scheme.",
  "27159":
    "Retaliate 1. Villainous.\n[star] Forced Response: After Electro engages you or activates against you, discard cards from the top of your deck until you discard a [energy] or [wild] resource.",
  "27164": "Attach to the villain.\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.",
  "27167": "Guard. Patrol.\n[star] Boost: Put Enraged Symbiote into play engaged with you.",
  "27170":
    "Attach to your identity.\nYou cannot ready allies or Persona supports you control.\nAlter-Ego Action: Discard an ally or Persona support you control → discard this card.\n[star] Boost: If an ally is defeated by this attack, take indirect damage equal to that ally's printed cost.",
  "27171":
    "Treat attached ally as a minion with a blank text box (except for TRAITS). Attached minion's SCH is equal to its printed THW, and it does not take consequential damage.\nWhen Revealed: Attach to the ally you control with the lowest cost. Attached ally engages its controller. If you cannot attach this card, it gains surge.",
  "27172":
    "Attached minion gets +1 hit point.\nWhen Revealed: Find your nemesis minion (search each game area where it could be, such as the set-aside area, encounter deck, and discard pile, then shuffle) and reveal it. Attach Old Grudge to it.\n[star] Boost: Deal 1 damage to each character you control.",
  "27173":
    "When Revealed: Find your nemesis side scheme (search each game area where it could be, such as the set-aside area, encounter deck, and discard pile, then shuffle) and reveal it. Place X additional threat here, where X is equal to the amount of threat on that side scheme.",
  "27176":
    "Surge.\nVictory 1. (When defeated, add this card to the victory display.)\nForced Response: After you thwart this scheme, choose to either spend a [physical] resource or discard 1 random card from your hand.",
  "27177":
    "Surge.\nVictory 1. (When defeated, add this card to the victory display.)\nAs an additional cost to thwart this scheme, take 2 indirect damage.",
  "27178":
    "Surge.\nVictory 1. (When defeated, add this card to the victory display.)\nForced Response: After any amount of threat is removed from this scheme, place an equal amount of threat on the main scheme.",
  "27179":
    "Surge.\nVictory 1. (When defeated, add this card to the victory display.)\nForced Interrupt: When the villain phase begins, place 1 speed counter here. If there are at least 2 speed counters here, remove this card from the game and discard the top 3 cards of each player's deck.",
  "27180":
    "Surge.\nVictory 1. (When defeated, add this card to the victory display.)\nInterrupt: When a character makes a basic thwart against this side scheme, (they may) use their ATK instead of their THW.",
  "27182a":
    "Permanent. Setup.\nHero Response: After your hero attacks, remove 1 dart counter from here → deal 1 damage to an enemy.\nAlter-Ego Action: Spend 1 resource of any type → place 3 dart counters here. (Limit once per round.)",
  "27182b":
    "Permanent.\nHero Response: After your hero attacks, remove 1 dart counter from here → deal 1 damage to up to 2 different enemies.\nAlter-Ego Action: Spend 1 resource of any type → place 3 dart counters here. (Limit once per round.)",
  "27183a":
    "Permanent. Setup.\nYour identity gets +2 hit points.\nHero Interrupt: When the villain phase begins, spend 1 resource of any type → until the end of the phase, reduce the amount of damage your hero takes from each enemy attack by 1.",
  "27184a": "–1 THW. +1 ATK.\nPermanent. Setup.\n[star] Your hero's basic attacks gain overkill.",
  "27184b": "–1 THW. +2 ATK.\nPermanent.\n[star] Your hero's basic attacks gain overkill and piercing.",
  "27185a": "Permanent. Setup.\nHero Action: Exhaust Propulsion Gauntlet and take 2 indirect damage → ready your hero.",
  "27186a":
    "+1 THW.\nPermanent. Setup.\n[star] Your hero's basic thwart power (THW) can only remove threat from the scheme with the most threat.\n[star] Your hero's basic thwarts ignore the crisis icon ([crisis]).",
  "27186b":
    "+2 THW.\nPermanent.\n[star] Your hero's basic thwart power (THW) can only remove threat from the scheme with the most threat.\n[star] Your hero's basic thwarts ignore the crisis icon ([crisis]) and the patrol keyword.",
  "27187a":
    "+0 ATK.\nPermanent. Setup.\n[star] Hero Response: After your hero makes a basic attack against an enemy, discard the top card of the encounter deck. If no boost icons ([boost]) were discarded this way, stun that enemy.",
  "27187b":
    "+1 ATK.\nPermanent.\n[star] Hero Response: After your hero makes a basic attack against an enemy, discard the top card of the encounter deck. If 1 or fewer boost icons ([boost]) were discarded this way, stun that enemy.",
  "27188a": "–1 ATK. +1 DEF.\nPermanent. Setup.\nYour hero gains retaliate 1 and steady.",
  "27188b": "–1 ATK. +2 DEF.\nPermanent.\nYour hero gains retaliate 1 and stalwart.",
  "27189a":
    "Permanent. Setup.\nForced Response: After a minion or side scheme enters play, attach Wrist Navigator to it.\nInterrupt: When the attached card is defeated, draw 1 card. (Return this card to your play area.)",
  "27190":
    "Response: After you reveal an encounter card, deal 1 damage to Venom (this ally) → deal damage to an enemy equal to the number of icons ([star] and [boost]) in that card's boost area.",
  "27191": "+1 THW. +1 ATK. +1 DEF.\nMax 1 per deck.\nYour identity gets +1 REC, +1 hand size, and +10 hit points.",
  "28001a": "[star] Response: After you use one of Nova's basic powers (THW, ATK, or DEF), ready Supernova Helmet.",
  "28001b":
    "Alter-Ego Action: Spend 1 resource of any type → search your deck and discard pile for Supernova Helmet and add it to your hand (put it into play instead if you paid any [wild] for this ability). (Shuffle.)",
  "28002":
    "Hero Response: After you play an event, exhaust Ms. Marvel (this ally) and deal 1 damage to her → return that event to your hand from your discard pile.",
  "28003":
    "Hero Interrupt: When a friendly character would take any amount of damage from an attack, prevent 3 of that damage. If you paid any [wild] for this card, deal 3 damage to an enemy.",
  "28004":
    "[star] Double the number of [wild] resources generated while paying for this card.\nHero Action (thwart): Remove 3 threat from a scheme.",
  "28005":
    "[star] Double the number of [wild] resources generated while paying for this card.\nHero Action (attack): Deal 4 damage to an enemy.",
  "28007": "Connection to the Worldmind does not count toward your hand size.",
  "28010":
    "Prerequisite (Champion).\nHero Response: After The Locust (this ally) enters play, add 1 Aggression (red) event from your discard pile to your hand.",
  "28012": "Prerequisite (Aerial).\nHero Response (attack): After your hero attacks, deal 4 damage to an enemy.",
  "28016":
    "Hero Response: After you play an Attack event, exhaust this card → your hero gets +1 ATK until the end of the phase. (Max 1 per Attack event.)",
  "28017":
    "Requirement ([mental] [mental]). Max 1 per player.\nInterrupt: When you play an Aggression (red) Attack event, if you paid any [mental] for that event, increase the amount of damage that event deals by its printed cost.",
  "28018":
    "Prerequisite (Champion or Genius).\nResponse: After you play Moon Girl (this ally) from your hand, draw 1 card for each [mental] resource used to pay for her. (Overpaid resources do not count.)",
  "28019":
    'While your identity has the Civilian trait, this card can be spent for any player and gains: "Response: After you spend this card for a player, heal 1 damage from that player\'s identity."',
  "28021":
    "Give to the Sam Alexander player.\nWhile this card is in play, Supernova Helmet cannot ready.\nAlter-Ego Action: Exhaust Sam Alexander → remove Weight of the World from the game.",
  "28022":
    "When Revealed: Each player discards 1 card they control with a printed [wild] resource. For each card discarded this way, place 1 threat here.",
  "28026": "Prerequisite (Aerial).\nHero Response (thwart): After your hero thwarts, remove 3 threat from a scheme.",
  "28029":
    "Toughness.\nArmadillo can have any number of tough status cards.\n[star] Forced Response: After Armadillo activates against you, toughen him (give him a tough status card).",
  "28030":
    "Attach to Armadillo. If Armadillo is not in play, find Armadillo (search the encounter deck and discard pile, then shuffle), put him into play engaged with you, and attach this card to him.\n[star] While Armadillo has a tough status card, characters cannot defend against his attacks.",
  "28031":
    "When Revealed (Alter-Ego): Each enemy with a tough status card schemes. If no enemy activated this way, this card gains surge.\nWhen Revealed (Hero): Each enemy with a tough status card attacks you. If no enemy activated this way, this card gains surge.",
  "28032":
    "When Revealed: Toughen Armadillo and the villain (give each of them a tough status card). If 1 or fewer tough status cards were given this way, this card gains surge.",
  "29002a":
    "Level Up! — Action: Remove 6 progress counters from Ironheart → ready her, toughen her (give her a tough status card), and swap her with Version 3 Ironheart.",
  "29003b":
    "Child Prodigy — Action: Spend 1 resource of any type → place 1 progress counter on Riri Williams. (Limit once per round.)",
  "29004":
    'While Brawn (this ally) is exhausted, he gains: "Resource: Generate a [mental] resource. (Limit once per phase.)"',
  "29006":
    "Hero Action (attack): Deal 4 damage to an enemy and place 1 progress counter on Ironheart (2 progress counters instead if this attack defeats that enemy).",
  "29007":
    "Hero Action: Choose X different options, where X is equal to Ironheart's version number:\n• Search your deck for an Ironheart card and add it to your hand. (Shuffle.)\n• Toughen Ironheart (give her a tough status card).\n• Ready Ironheart.",
  "29008":
    "[star] Reduce the cost to play Sector Scan by X, where X is equal to Ironheart's version number.\nHero Action: Until the end of the round, you may look at the top card of the encounter deck at any time.",
  "29009": "Response: After you spend this card, place 1 progress counter on your identity and draw 1 card.",
  "29010":
    "Alter-Ego Action: Exhaust Ronnie Williams → choose:\n• Heal 2 damage from Riri Williams.\n• Place 1 progress counter on Riri Williams.",
  "29014":
    "Hero Action: Exhaust Cloud 9 (this ally) → choose a player. Until the end of the phase, each Aerial character that player controls gets +1 THW.",
  "29015":
    "[star] Hero Response: After Falcon (this ally) attacks or thwarts, spend a [energy] resource → ready another champion character you control.",
  "29016":
    "Hero Response: After Patriot (this ally) enters play, choose a champion character → that character gets +1 to each of its basic powers until the end of the round.",
  "29017":
    "Requirement ([energy]). (While paying for this card, spend the listed resources.)\nHero Action (attack): Exhaust your hero → deal damage to an enemy equal to the total of your hero's THW, ATK, and DEF values.",
  "29018":
    "Requirement ([mental]). (While paying for this card, spend the listed resources.)\nHero Action (thwart): Exhaust your hero → remove threat from a scheme equal to the total of your hero's THW, ATK, and DEF values.",
  "29020":
    "Requirement ([mental] [mental]). Uses (3 research counters).\nHero Action: Exhaust R&D Facility and remove 1 research counter from it → choose a friendly character in play. That character gets +1 THW and +1 ATK until the end of the phase.",
  "29023":
    "[star] Response: After Snowguard (this ally) enters play, place up to 3 shift counters here. While the shift counters here are equal to (X), she gets:\n(1) +3 ATK and her attacks gain overkill.\n(2) +3 THW and gains the Aerial trait.\n(3) +5 hit points and gains retaliate 1.",
  "29024":
    "Hero Response: After Vivian (this ally) enters play, choose an attachment, non-Elite minion, or non-permanent side scheme. Until the end of the round, treat that card's printed text box as if it were blank (except for Traits).",
  "29025":
    'Prerequisite (Champion). Max 1 per deck.\nHero Action: Remove "Go for Champions!" from the game → each champion character in play cannot take damage until the end of the round.',
  "29027": "Prerequisite (Genius). Max 1 per player.\nResource: Exhaust Ingenuity → generate a [mental] resource.",
  "29028":
    "Give to the Riri Williams player.\nRemove 1 progress counter from your identity, then discard this card. If no progress counter was removed this way, deal yourself 1 facedown encounter card, then shuffle this card into the encounter deck.",
  "29029":
    "While Lucia von Bardas is in play, this card gains a hazard icon ([hazard]).\nWhile Lucia von Bardas is not in play, this card gains an acceleration icon ([acceleration]).",
  "29030":
    "[star] While Lucia von Bardas has a tough status card, she gets +1 SCH and +1 ATK.\nForced Response: After the villain phase ends, toughen Lucia von Bardas (give her a tough status card).\n(Ironheart's nemesis minion.)",
  "29033":
    "Prerequisite (Champion).\n[star] Divide damage from Bombshell's (this ally's) attack among each enemy as evenly as possible.",
  "29034":
    "Prerequisite (Champion).\n[star] Wasp (this ally) ignores the guard keyword, patrol keyword, and crisis icon ([crisis]).",
  "29035":
    "Prerequisite (Champion).\nHero Interrupt: When a player card would be placed into a discard pile from play, exhaust Pinpoint (this ally) → shuffle that card into its owner's deck instead.",
  "29036":
    "When Revealed: Each player must place threat here equal to the total number of [energy] resources in their hand and on cards they control.",
  "29037":
    "[star] Zzzax gets +X ATK and +X hit points, where X is equal to the total number of [energy] resources on cards the engaged player controls.\n[star] Boost: If you have at least [energy] [energy] resources in your hand, put Zzzax into play engaged with you.",
  "30001a":
    "Each toon counter on Spider-Ham can be spent as if it were a [wild] resource.\nSpider-Nonsense — Response: After Spider-Ham takes any amount of damage, place 1 toon counter on him.",
  "30002":
    "Response: After Captain Americat (this ally) enters play, give someone a high five. Place 1 toon counter on your identity and shuffle 1 Spider-Ham card from your discard pile into your deck.",
  "30010":
    "+1 ATK.\n[star] Hero Interrupt: When Spider-Ham makes a basic attack, exhaust Huge Wooden Hammer and remove 1 toon counter from Spider-Ham → Spider-Ham gets +2 ATK for that attack. That attack gains overkill.",
  "30011":
    "+1 THW.\nHero Action: Exhaust Organic Webbing and remove 1 toon counter from Spider-Ham → ready Spider-Ham. He gains the Aerial trait until the end of the phase.",
  "30012":
    "[star] Response: After Lady Spider (this ally) thwarts and removes threat from a scheme, if you control another Web-Warrior card, remove an equal amount of threat from a different scheme.",
  "30013":
    "Response: After Spider-Man (this ally) enters play, remove 1 threat from a scheme for each Web-Warrior card you control (including Spider-Man).",
  "30014":
    "Requirement ([energy]). (While paying for this card, spend the listed resources.)\nHero Action (thwart): Remove 1[per_hero] threat from each side scheme. Deal 1 damage to the villain for each side scheme defeated this way.",
  "30019":
    "When Played: Attach to a scheme without a copy of Overwatch attached.\nHero Interrupt: When any amount of threat is removed from attached scheme by a thwart, discard this card → remove an equal amount of threat from a different scheme.",
  "30020":
    "Play only if you control a Web-Warrior card.\nInterrupt: When you would reveal an encounter card, name a card type, then look at that card. If that card is of the named type, deal 1 damage to Scarlet Spider (this ally) and draw 1 card.",
  "30021":
    "Play only if you control a Web-Warrior card.\nWhen Defeated: Add SP//dr (this ally) to your hand if she was defeated by taking excess consequential damage.",
  "30024":
    'Give to the Peter Porker player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Peter Porker and remove 1 toon counter from him → remove "I Really Want a Hot Dog!" from the game.\n• You are stunned. If you are already stunned, this card gains surge. Discard this obligation.',
  "30025":
    "When Defeated: The Green Gobbler attacks the player who defeated this scheme. If The Green Gobbler is not in play, find him (search the encounter deck and discard pile, then shuffle) and put him into play engaged with the player who defeated this scheme.",
  "30027":
    "Surge.\nAttach to The Green Gobbler. If you cannot, attach to a minion.\nAttached minion gains the Aerial trait.",
  "30028": "When Revealed: Take 2 damage. You are confused. If you are already confused, this card gains surge.",
  "30029":
    'When Played: Attach to a character with "Spider" in its title without a copy of Warrior of the Great Web attached.\nAttached character gains the Web-Warrior trait.\nResponse: After a Web-Warrior ally leaves play, attached character gets +1 ATK until the end of the phase.',
  "30034":
    "Each Inheritor minion gains guard.\nWhen Revealed: If a Web-Warrior character is in play, toughen Jennix (give him a tough status card).",
  "30035":
    "[star] Each Inheritor minion's attacks gain overkill and piercing.\nWhen Revealed: If a Web-Warrior character is in play, discard an upgrade or support you control.",
  "30036":
    "[star] Each Inheritor minion gets +1 ATK.\nWhen Revealed: If a Web-Warrior character is in play, take 2 damage.",
  "31001b":
    "Permanent. This card's printed text box cannot be treated as if it were blank.\nReturn to Base — Forced Interrupt: When you flip to this side, flip SP//dr to Peni Parker. Detach Peni Parker from here, moving all counters on this card and cards attached to this card to her.",
  "31002b":
    "Permanent. This card's printed text box cannot be treated as if it were blank.\nSuit Up! — Forced Interrupt: When you flip to this side, flip SP//dr Suit to its Active side. Attach this card to SP//dr Suit, moving all counters on this card or cards attached to this card to SP//dr Suit.",
  "31003":
    '[star] VEN#m (this ally) gets +1 THW and +1 ATK for each sym counter on her.\nHero Response: After VEN#m enters play, place 1 sym counter on her for each resource generated by SP//dr Suit\'s "Sync Ratio" ability to pay for her.',
  "31004":
    "Hero Action: Choose:\n• Ready each Interface upgrade you control.\n• Search your deck and discard pile for an Interface upgrade and add it to your hand. (Shuffle.)",
  "31007":
    "Action: Exhaust Aunt May & Uncle Ben and discard the top 2 cards of your deck (top 3 cards instead if you are in alter-ego form) → add each SP//dr card discarded this way to your hand.",
  "31008":
    "Hero Action: Discard Ejection Protocol → exhaust each Interface upgrade you control, set your hit point dial to 6, toughen your identity (give it a tough status card), and flip to alter-ego form.",
  "31009":
    "Hero Action: Exhaust SP//dr Command and an Interface upgrade → draw 1 card.\nHero Action: Exhaust SP//dr Command, choose and discard 1 card from your hand → ready an Interface upgrade.",
  "31011":
    "+0 THW.\n[star] Hero Interrupt: When SP//dr Suit makes a basic thwart, exhaust Psychic Link → it gets +2 THW for that thwart.",
  "31012":
    "+0 DEF.\n[star] Hero Interrupt: When SP//dr Suit defends against an attack, exhaust Speed-Metal Alloy → it gets +2 DEF for that defense.",
  "31013":
    "+0 ATK.\n[star] Hero Interrupt: When SP//dr Suit makes a basic attack, exhaust Web-Fluid Compressor → it gets +2 ATK for that attack.",
  "31014":
    "Response: After Daredevil (this ally) defends against an attack, move 1 damage from him to the attacking enemy.",
  "31015":
    "[star] X is equal to the number of facedown cards attached to Spider-Man Noir (this ally).\nResponse: After you resolve a treachery, if you control another Web-Warrior card, attach that treachery facedown here (to a maximum of 3).",
  "31021":
    "Play only if you control a Web-Warrior card.\n[star] Forced Response: After Spider-Ham (this ally) attacks or thwarts, discard the top card of the encounter deck. For each boost icon ([boost]) discarded this way, deal 1 damage to Spider-Ham.",
  "31022":
    "Play only if you control a Web-Warrior card.\nResponse: After you play Spider-Man (this ally) from your hand, ready an upgrade you control. If that upgrade has the Tech trait, draw 1 card.",
  "31024":
    "Play only if your identity has at least 14 printed hit points.\nYour identity gains steady. (Steady characters require 2 status cards of the same type to be stunned or confused.)",
  "31027":
    "Forced Response: After the engaged player generates any number of resources, deal an equal amount of damage to that player's hero.\n(SP//dr's nemesis minion.)",
  "31028":
    "When Revealed (Alter-Ego): Choose to either spend [energy] [energy] resources or exhaust your identity.\nWhen Revealed (Hero): Choose to either spend [energy] [energy] resources or take 3 damage.",
  "31029":
    "When Played: Attach to a friendly character without a copy of Clarity of Purpose attached.\nHero Resource: Exhaust this card and deal 1 damage to attached character → generate a [wild] resource.",
  "31031":
    "[star] Divide damage from Bombshell's attack among each character the attacked player controls as evenly as possible.\n[star] Boost: Deal 1 indirect damage to each player. Exhaust each character damaged this way.",
  "90001":
    "Toughness.\nRonan the Accuser cannot be stunned.\nForced Interrupt: When the villain phase begins, Ronan the Accuser engages the hero with the fewest remaining hit points.\n[star] Boost: Put Ronan the Accuser into play engaged with you.",
  "90003":
    "Attach to your identity.\nForced Interrupt: When an enemy initiates an attack against the attached identity, that enemy gets +1 ATK for that attack.\nForced Response: After Ronan the Accuser is defeated, discard this card.\n[star] Boost: Attach to your identity.",
};
