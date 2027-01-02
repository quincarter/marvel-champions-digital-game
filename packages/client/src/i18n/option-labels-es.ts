/**
 * Option labels in Spanish (issue #1560): the words a "choose one" prompt offers ("Confuse your identity"), which the
 * card scripts (`@mc/cards` `option("…")`) and the engine write in English, since they are the rules data. The client
 * swaps them at display time (`view/option-label-text.ts`), falling back to the English for any label not here.
 *
 * `OPTION_LABELS_ES` is keyed by the exact English label. `OPTION_LABEL_TEMPLATES_ES` is keyed by a template from
 * `option-labels-en.ts` (`OPTION_LABEL_TEMPLATES_EN`) for a label the engine builds at run time around a card name or a
 * number; a `{card…}` placeholder is filled with the card's Spanish name. `option-labels-es.test.ts` checks every key
 * here is a real English label (or template) with the same icons, numbers and placeholders, and lists the English
 * labels that have no Spanish yet, so the gap cannot grow unnoticed.
 *
 * Game terms follow the official Spanish rules reference and the printed Spanish cards (`content/card-text-es.ts`):
 * Daño, Amenaza, Plan principal, Plan secundario, Villano, Esbirro, Aliado, Mejora, Apoyo, Evento, Obligación, Oleada,
 * Aumento, «Duro», «Aturdido», «Confundido», ATQ / INT / PLAN / DEF / REC. Card names are their Spanish printed names.
 * Icon tokens ("[energy]", "[per_hero]") stay as written: the prompt draws them.
 */
export const OPTION_LABELS_ES: Readonly<Record<string, string>> = {
  // Form changes and obligations.
  "Flip to alter-ego form": "Adopta la identidad de tu Alter ego",
  "Stay in hero form": "Mantén la identidad de tu Héroe",
  "Change form": "Cambia de identidad",
  "Don't change form": "No cambies de identidad",
  "Change to hero form": "Adopta la identidad de tu Héroe",
  "Change to alter-ego form": "Adopta la identidad de tu Alter ego",
  "Do not change form": "No cambies de identidad",
  "Change to Stealth suit form": "Adopta la forma de traje de Sigilo",
  "Exhaust Peter Parker → remove this obligation from the game":
    "Agota a Peter Parker → retira esta Obligación de la partida",
  "Exhaust Carol Danvers → remove this obligation from the game":
    "Agota a Carol Danvers → retira esta Obligación de la partida",
  "Exhaust Jennifer Walters → remove this obligation from the game":
    "Agota a Jennifer Walters → retira esta Obligación de la partida",
  "Exhaust Tony Stark → remove this obligation from the game":
    "Agota a Tony Stark → retira esta Obligación de la partida",
  "Exhaust T'Challa → remove this obligation from the game": "Agota a T'Challa → retira esta Obligación de la partida",
  "Exhaust Steve Rogers → remove this obligation from the game":
    "Agota a Steve Rogers → retira esta Obligación de la partida",
  "Exhaust Odinson → remove this obligation from the game": "Agota a Odinson → retira esta Obligación de la partida",
  "Exhaust Kamala Khan → remove this obligation from the game":
    "Agota a Kamala Khan → retira esta Obligación de la partida",
  "Exhaust Natasha Romanoff → remove this obligation from the game":
    "Agota a Natasha Romanoff → retira esta Obligación de la partida",
  "Exhaust Stephen Strange → remove this obligation from the game":
    "Agota a Stephen Extraño → retira esta Obligación de la partida",
  "Exhaust Clint Barton → remove this obligation from the game":
    "Agota a Clint Barton → retira esta Obligación de la partida",
  "Exhaust Jessica Drew → remove this obligation from the game":
    "Agota a Jessica Drew → retira esta Obligación de la partida",
  "Exhaust Scott Lang → remove this obligation from the game":
    "Agota a Scott Lang → retira esta Obligación de la partida",
  "Exhaust Nadia Van Dyne → remove this obligation from the game":
    "Agota a Nadia Van Dyne → retira esta Obligación de la partida",
  "Exhaust Pietro Maximoff → remove this obligation from the game":
    "Agota a Pietro Maximoff → retira esta Obligación de la partida",
  "Exhaust Wanda Maximoff → remove this obligation from the game":
    "Agota a Wanda Maximoff → retira esta Obligación de la partida",
  "Exhaust Groot → remove this obligation from the game": "Agota a Groot → retira esta Obligación de la partida",
  "Exhaust Rocket Raccoon → remove this obligation from the game":
    "Agota a Mapache Cohete → retira esta Obligación de la partida",
  "Exhaust Gamora → remove this obligation from the game": "Agota a Gamora → retira esta Obligación de la partida",
  "Exhaust Peter Quill → remove this obligation from the game":
    "Agota a Peter Quill → retira esta Obligación de la partida",
  "Exhaust Drax → remove this obligation from the game": "Agota a Drax → retira esta Obligación de la partida",
  "Exhaust Nebula → remove this obligation from the game": "Agota a Nébula → retira esta Obligación de la partida",
  "Exhaust James Rhodes → remove this obligation from the game":
    "Agota a James Rhodes → retira esta Obligación de la partida",
  "Exhaust Adam Warlock → remove this obligation from the game":
    "Agota a Adam Warlock → retira esta Obligación de la partida",
  "Exhaust Miles Morales → remove this obligation from the game":
    "Agota a Miles Morales → retira esta Obligación de la partida",
  "Exhaust Peter Porker and remove 1 toon counter from him → remove this obligation from the game":
    "Agota a Peter Porker y quítale 1 contador de Dibujo animado → retira esta Obligación de la partida",
  "Exhaust Peni Parker → remove this obligation from the game":
    "Agota a Peni Parker → retira esta Obligación de la partida",
  "Exhaust Piotr Rasputin → remove this obligation from the game":
    "Agota a Piotr Rasputin → retira esta Obligación de la partida",
  "Exhaust Logan → remove this obligation from the game": "Agota a Logan → retira esta Obligación de la partida",
  "Exhaust Lucas Bishop → remove this obligation from the game":
    "Agota a Lucas Bishop → retira esta Obligación de la partida",
  "Exhaust Illyana Rasputin → remove this obligation from the game":
    "Agota a Illyana Rasputin → retira esta Obligación de la partida",
  "Exhaust Kurt Wagner → remove this obligation from the game":
    "Agota a Kurt Wagner → retira esta Obligación de la partida",
  "Exhaust Bucky Barnes → remove this obligation from the game":
    "Agota a Bucky Barnes → retira esta Obligación de la partida",
  "Exhaust Greer Nelson → remove this obligation from the game":
    "Agota a Greer Nelson → retira esta Obligación de la partida",
  "Exhaust Teddy Altman → remove this obligation from the game":
    "Agota a Teddy Altman → retira esta Obligación de la partida",
  "Exhaust Flash Thompson and take 2 damage → discard this obligation":
    "Agota a Flash Thompson y sufre 2 de Daño → descarta esta Obligación",
  "Discard 1 card at random from your hand; this card gains surge":
    "Descarta 1 carta de tu mano al azar; esta carta gana Oleada",
  "You are stunned; this card gains surge": "Quedas aturdido; esta carta gana Oleada",
  "You are stunned. If you are already stunned, this card gains surge":
    "Quedas aturdido. Si ya estabas aturdido, esta carta gana Oleada",
  "You are stunned and confused. Discard this obligation": "Quedas aturdido y confundido. Descarta esta Obligación",
  "You are stunned": "Quedas aturdido",
  "Take 1 damage and this card gains surge": "Sufre 1 de Daño y esta carta gana Oleada",

  // Hero obligations and nemesis cards.
  "Give the main scheme 1 acceleration token": "Coloca 1 ficha de Aceleración sobre el Plan principal",
  "Exhaust each upgrade you control": "Agota cada Mejora que controles",
  "Take 1 damage for each upgrade you control": "Sufre 1 de Daño por cada Mejora que controles",
  "Choose and discard an upgrade you control": "Elige y descarta una Mejora que controles",
  "Choose and discard a Black Panther upgrade you control":
    "Elige y descarta una Mejora de Pantera Negra que controles",
  "Deal X damage to your hero": "Inflige X de Daño a tu Héroe",
  "Place X threat on the main scheme": "Coloca X de Amenaza sobre el Plan principal",
  "Physical: deal 2 damage to an enemy": "Físico: inflige 2 de Daño a un enemigo",
  "Energy: deal 1 damage to each character": "Energía: inflige 1 de Daño a cada personaje",
  "Mental: discard Hulk": "Mental: descarta a Hulk",
  "+2 THW until the end of the phase": "+2 INT hasta el final de la fase",
  "+2 ATK until the end of the phase": "+2 ATQ hasta el final de la fase",
  "Remove 2 threat from a scheme": "Quita 2 de Amenaza de un Plan",
  "Draw 3 cards": "Roba 3 cartas",
  "Deal 4 damage to an enemy": "Inflige 4 de Daño a un enemigo",
  "Place 1 threat on the main scheme": "Coloca 1 de Amenaza sobre el Plan principal",
  "Put the top card of your deck into play as a Drone minion":
    "Pon en juego la primera carta de tu mazo como un Esbirro Dron",
  "Place 2 threat here": "Coloca 2 de Amenaza aquí",
  "Take 2 damage": "Sufre 2 de Daño",
  "Deal 3 damage to your hero": "Inflige 3 de Daño a tu Héroe",
  "Discard half of the cards in your hand, rounded down":
    "Descarta la mitad de las cartas de tu mano, redondeando hacia abajo",
  "Discard Mjolnir from your hand or from play. You are stunned.":
    "Descarta Mjolnir de tu mano o del juego. Quedas aturdido.",
  "Discard 1 Persona support you control": "Descarta 1 Apoyo PERSONA que controles",
  "Discard the Preparation card you control with the highest cost":
    "Descarta la carta PREPARACIÓN que controles con el coste más alto",
  "Heal 1 damage from your identity": "Cura 1 de Daño a tu identidad",
  "Discard the top card of the Invocation deck": "Descarta la primera carta del mazo de Invocación",
  "It has the stunned status": "Tiene el Estado «Aturdido»",
  "It has the confused status": "Tiene el Estado «Confundido»",
  "It has the tough status": "Tiene el Estado «Duro»",
  "It has the weakened status": "Tiene el Estado «Debilitado»",
  "It has the empowered status": "Tiene el Estado «Potenciado»",
  "Give it the confused status": "Dale el Estado «Confundido»",
  "Give it the tough status": "Dale el Estado «Duro»",
  "Give it the stunned status": "Dale el Estado «Aturdido»",
  "Give it the weakened status": "Dale el Estado «Debilitado»",
  "Give it the empowered status": "Dale el Estado «Potenciado»",
  "The next event you play costs 3 additional resources. Discard this obligation after you play an event.":
    "El próximo Evento que juegues cuesta 3 recursos más. Descarta esta Obligación después de jugar un Evento.",
  "Discard the stunned status": "Descarta el Estado «Aturdido»",
  "Discard the confused status": "Descarta el Estado «Confundido»",
  "Discard the tough status": "Descarta el Estado «Duro»",
  "Discard the weakened status": "Descarta el Estado «Debilitado»",
  "Discard the empowered status": "Descarta el Estado «Potenciado»",
  "Give the villain 1 facedown boost card": "Dale al Villano 1 carta de Aumento boca abajo",
  "Place 2 infamy counters on Criminal Enterprise": "Coloca 2 contadores de Infamia sobre Empresa criminal",
  "Take 3 damage": "Sufre 3 de Daño",
  "Put that minion into play engaged with you": "Pon en juego ese Esbirro enfrentado a ti",
  "Discard an upgrade you control": "Descarta una Mejora que controles",
  "Place threat on the active villain's side scheme": "Coloca Amenaza sobre el Plan secundario del Villano activo",
  "Place 2 threat on Wrecker's side scheme": "Coloca 2 de Amenaza sobre el Plan secundario de Destructor",
  "Wrecker gets +3 ATK for this activation": "Destructor recibe +3 ATQ para esta activación",
  "Discard Hawkeye's Bow from play": "Descarta el Arco de Ojo de Halcón del juego",
  "Place 3 threat on the main scheme": "Coloca 3 de Amenaza sobre el Plan principal",
  "Spend a [energy] resource": "Gasta un recurso [energy]",
  "Take indirect damage": "Sufre Daño indirecto",
  "Place 1 threat here": "Coloca 1 de Amenaza aquí",
  "Take 1 damage": "Sufre 1 de Daño",
  "He gets +2 ATK for this attack": "Recibe +2 ATQ para este ataque",
  "Discard 1 random card from hand": "Descarta 1 carta de tu mano al azar",
  "Choose and discard 1 card from your hand. You cannot change form until your next turn ends":
    "Elige y descarta 1 carta de tu mano. No puedes cambiar de identidad hasta el final de tu próximo turno",
  "Discard each card with a printed [mental] resource from your hand and take 1 damage.":
    "Descarta de tu mano cada carta con un recurso [mental] impreso y sufre 1 de Daño.",
  "Spend a physical resource": "Gasta un recurso Físico",
  "Shuffle Beetle into the encounter deck": "Baraja a Escarabajo en el mazo de Encuentros",
  THW: "INT",
  ATK: "ATQ",
  DEF: "DEF",
  "Deal 2 damage to an enemy": "Inflige 2 de Daño a un enemigo",
  "Exhaust your identity. You cannot ready your identity until your next turn ends":
    "Agota tu identidad. No puedes preparar tu identidad hasta el final de tu próximo turno",
  "Take 2 indirect damage": "Sufre 2 de Daño indirecto",
  "Exhaust your identity": "Agota tu identidad",
  "Spend [physical][physical] resources": "Gasta recursos [physical][physical]",
  Stun: "Aturde",
  Confuse: "Confunde",
  "Give a tough status card": "Da una carta de Estado «Duro»",
  "Increase by 1": "Aumenta en 1",
  "Decrease by 1": "Reduce en 1",
  "Discard the top 5 cards of the encounter deck. For each star icon in the boost area discarded this way, place 1 threat on the main scheme":
    "Descarta las 5 primeras cartas del mazo de Encuentros. Por cada icono de estrella en la zona de Aumento de las cartas descartadas de este modo, coloca 1 de Amenaza sobre el Plan principal",
  "Place 2 growth counters on Groot and ready him": "Coloca 2 contadores de Crecimiento sobre Groot y prepáralo",
  "Place 2 charge counters on a Rocket Raccoon upgrade and ready it":
    "Coloca 2 contadores de Carga sobre una Mejora de Mapache Cohete y prepárala",
  "Remove 3 growth counters from Groot. If no growth counters were removed this way, this card gains surge":
    "Quita 3 contadores de Crecimiento de Groot. Si no se ha quitado ningún contador de Crecimiento de este modo, esta carta gana Oleada",
  "Discard the highest cost upgrade you control. If no upgrade was discarded this way, this card gains surge":
    "Descarta la Mejora que controles con el coste más alto. Si no se ha descartado ninguna Mejora de este modo, esta carta gana Oleada",
  "Exhaust the Milano": "Agota la Milano",
  "Spend physical physical resources": "Gasta dos recursos Físicos",
  "Stun the first player": "Aturde al jugador inicial",
  "Spend mental mental resources": "Gasta dos recursos Mentales",
  "Deal 3 damage to the first player": "Inflige 3 de Daño al jugador inicial",
  "Spend energy energy resources": "Gasta dos recursos de Energía",
  "Discard 1 card at random from the first player's hand": "Descarta 1 carta al azar de la mano del jugador inicial",
  "The villain schemes with +1 SCH": "El Villano ejecuta el Plan con +1 PLAN",
  "The villain attacks you with +1 ATK": "El Villano te ataca con +1 ATQ",
  "Remove 3 threat from this scheme": "Quita 3 de Amenaza de este Plan",
  "Deal 3 damage to a minion": "Inflige 3 de Daño a un Esbirro",
  "Put the top card of your deck faceup into The Collection":
    "Pon boca arriba la primera carta de tu mazo en La Colección",
  "Put the highest cost card from your hand faceup into The Collection":
    "Pon boca arriba en La Colección la carta de tu mano con el coste más alto",
  "Discard the highest cost card from your hand, then place threat on the main scheme equal to its printed cost":
    "Descarta la carta de tu mano con el coste más alto y luego coloca sobre el Plan principal tanta Amenaza como su coste impreso",
  "Exhaust the Milano → assign 2[per_hero] indirect damage among players":
    "Agota la Milano → reparte 2[per_hero] de Daño indirecto entre los jugadores",
  "Assign 3[per_hero] indirect damage among players": "Reparte 3[per_hero] de Daño indirecto entre los jugadores",
  "Remove the top card of your deck from the game, then choose and discard 1 of those attachments":
    "Retira de la partida la primera carta de tu mazo y luego elige y descarta 1 de esos Accesorios",
  "Do not": "No lo hagas",
  "Place 2 threat on the main scheme": "Coloca 2 de Amenaza sobre el Plan principal",
  "Ready your identity": "Prepara tu identidad",
  "Heal 4 damage from your identity": "Cura 4 de Daño a tu identidad",
  "Draw 2 cards": "Roba 2 cartas",
  "Discard 1 card at random from your hand": "Descarta 1 carta de tu mano al azar",

  // Card types (a "name a card type" pick).
  ally: "Aliado",
  event: "Evento",
  upgrade: "Mejora",
  support: "Apoyo",
  resource: "Recurso",
  playerSideScheme: "Plan secundario de jugador",
  minion: "Esbirro",
  sideScheme: "Plan secundario",
  attachment: "Accesorio",
  treachery: "Perfidia",
  obligation: "Obligación",
  environment: "Entorno",
  Ally: "Aliado",
  Event: "Evento",
  Upgrade: "Mejora",
  Support: "Apoyo",
  Resource: "Recurso",
  "Player side scheme": "Plan secundario de jugador",

  "Top of your deck": "Parte superior de tu mazo",
  "Bottom of your deck": "Parte inferior de tu mazo",
  "Draw 1 card, then discard 1 card from your hand": "Roba 1 carta y luego descarta 1 carta de tu mano",
  "Remove a tough status card": "Quita una carta de Estado «Duro»",
  "Remove a stun status card": "Quita una carta de Estado «Aturdido»",
  "Remove a confuse status card": "Quita una carta de Estado «Confundido»",
  "Remove a weakened status card": "Quita una carta de Estado «Debilitado»",
  "Remove an empowered status card": "Quita una carta de Estado «Potenciado»",
  "Draw 1 card": "Roba 1 carta",
  "Choose and discard 2 events from your hand": "Elige y descarta 2 Eventos de tu mano",
  "Remove 3 threat from a scheme": "Quita 3 de Amenaza de un Plan",
  "Heal 3 damage from an identity": "Cura 3 de Daño a una identidad",
  "Deal 3 damage to an enemy": "Inflige 3 de Daño a un enemigo",
  "A player's deck": "El mazo de un jugador",
  "The encounter deck": "El mazo de Encuentros",
  "Discard an Element Gun from play": "Descarta una Pistola elemental del juego",
  "Heal 3 damage from Flash Thompson": "Cura 3 de Daño a Flash Thompson",
  "Choose a player. Deal 1 damage to each minion engaged with that player.":
    "Elige un jugador. Inflige 1 de Daño a cada Esbirro enfrentado a ese jugador.",
  "Put 1 set-aside copy of Enraged Symbiote into play engaged with the first player":
    "Pon en juego 1 copia apartada de Simbionte rabioso enfrentada al jugador inicial",
  "Shuffle up to 2 technique upgrades from your discard pile into your deck":
    "Baraja en tu mazo hasta 2 Mejoras TÉCNICA de tu pila de descartes",
  "Discard cards from the top of your deck until you discard a technique upgrade":
    "Descarta cartas de la parte superior de tu mazo hasta descartar una Mejora TÉCNICA",
  "Choose and discard 2 Technique upgrades you control": "Elige y descarta 2 Mejoras TÉCNICA que controles",
  "Remove 1 ammo from War Machine to ready Shoulder Cannon":
    "Quita 1 contador de Munición de Máquina de Guerra para preparar la Ametralladora dorsal",
  "Remove all ammo counters from your identity": "Quita todos los contadores de Munición de tu identidad",
  "Spend a [physical] resource from your hand": "Gasta un recurso [physical] de tu mano",
  "Discard Blade": "Descarta a Blade",
  "Discard 1": "Descarta 1",
  "Discard 2": "Descarta 2",
  "Discard 3": "Descarta 3",
  "Discard 4": "Descarta 4",
  "Discard 5": "Descarta 5",
  "Discard the top 5 cards of your deck. Place 1 threat on the main scheme for each different aspect cards discarded this way":
    "Descarta las 5 primeras cartas de tu mazo. Coloca 1 de Amenaza sobre el Plan principal por cada Aspecto distinto entre las cartas descartadas de este modo",
  "Deal 1 damage to Avengers Tower": "Inflige 1 de Daño a la Torre de los Vengadores",
  "Proxima Midnight gets +2 ATK for this attack": "Medianoche Próxima recibe +2 ATQ para este ataque",
  "Deal 2 damage to your identity": "Inflige 2 de Daño a tu identidad",
  "Spend none": "No gastes nada",
  "Spend 1 [physical]": "Gasta 1 [physical]",
  "Spend 2 [physical]": "Gasta 2 [physical]",
  "Spend 3 [physical]": "Gasta 3 [physical]",
  "Discard the upgrade or support you control with the highest cost":
    "Descarta la Mejora o el Apoyo que controles con el coste más alto",
  "Take damage equal to the total number of upgrades and supports you control":
    "Sufre tanto Daño como el total de Mejoras y Apoyos que controles",
  "Do not discard a status card": "No descartes ninguna carta de Estado",
  "Shuffle Ticket to the Multiverse into your deck": "Baraja Billete al multiverso en tu mazo",
  "Ready George Stacy": "Prepara a George Stacy",
  "Spend 3 resources of any type to repeat": "Gasta 3 recursos de cualquier tipo para repetir",
  "Do not repeat": "No repitas",
  "A player deck": "Un mazo de jugador",
  "Discard Ganke Lee and Jefferson Davis from play": "Descarta del juego a Ganke Lee y a Jefferson Davis",
  "Place 1 acceleration token on the main scheme": "Coloca 1 ficha de Aceleración sobre el Plan principal",
  "Exhaust a character you control and spend 1 resource of any type":
    "Agota un personaje que controles y gasta 1 recurso de cualquier tipo",
  "Spend [mental][mental] resources": "Gasta recursos [mental][mental]",
  "Deal this card to yourself as a facedown encounter card":
    "Repártete esta carta como una carta de Encuentro boca abajo",
  "Place 2 threat on that scheme": "Coloca 2 de Amenaza sobre ese Plan",
  'Resolve its "Special" ability': "Resuelve su capacidad «Especial»",
  "Remove 3 threat from a side scheme": "Quita 3 de Amenaza de un Plan secundario",
  "Draw 2 cards, then discard 2 cards from your hand": "Roba 2 cartas y luego descarta 2 cartas de tu mano",
  "Search your deck for an Ironheart card and add it to your hand. (Shuffle.)":
    "Busca en tu mazo una carta de Ironheart y añádela a tu mano. (Baraja.)",
  "Give Ironheart a tough status card.": "Dale a Ironheart una carta de Estado «Duro».",
  "Ready Ironheart.": "Prepara a Ironheart.",
  "Place no shift counters": "No coloques contadores de Cambio",
  "Place 1 shift counter": "Coloca 1 contador de Cambio",
  "Place 2 shift counters": "Coloca 2 contadores de Cambio",
  "Place 3 shift counters": "Coloca 3 contadores de Cambio",
  "Heal 2 damage from Riri Williams.": "Cura 2 de Daño a Riri Williams.",
  "Place 1 progress counter on Riri Williams.": "Coloca 1 contador de Progreso sobre Riri Williams.",
  "Deal 5 damage to a minion": "Inflige 5 de Daño a un Esbirro",
  "Remove 5 threat from a side scheme": "Quita 5 de Amenaza de un Plan secundario",
  "Ready each Interface upgrade you control": "Prepara cada Mejora INTERFAZ que controles",
  "Search your deck and discard pile for an Interface upgrade and add it to your hand":
    "Busca en tu mazo y en tu pila de descartes una Mejora INTERFAZ y añádela a tu mano",
  "Choose and discard 1 Interface upgrade you control": "Elige y descarta 1 Mejora INTERFAZ que controles",
  "Place the top card of your deck facedown under Operation Zero Tolerance":
    "Coloca boca abajo la primera carta de tu mazo debajo de Operación Tolerancia Cero",
  "The villain and each minion engaged with you attack you": "El Villano y cada Esbirro enfrentado a ti te atacan",
  "Exhaust your hero to prevent this damage": "Agota a tu Héroe para evitar este Daño",
  "Deal 1 damage to Robert Kelly": "Inflige 1 de Daño a Robert Kelly",
  "Discard a tough status card from your hero to stun and confuse that enemy":
    "Descarta una carta de Estado «Duro» de tu Héroe para aturdir y confundir a ese enemigo",
  "Do not discard a tough status card": "No descartes ninguna carta de Estado «Duro»",
  "Give your hero 2 tough status cards": "Dale a tu Héroe 2 cartas de Estado «Duro»",
  "Ready your hero": "Prepara a tu Héroe",
  "Discard this card and each tough status card from your identity":
    "Descarta esta carta y cada carta de Estado «Duro» de tu identidad",
  "Confuse the villain": "Confunde al Villano",
  "Stun a minion": "Aturde a un Esbirro",
  "Ready an X-MEN character": "Prepara a un personaje X-MEN",
  "Deal 1 damage to an enemy": "Inflige 1 de Daño a un enemigo",
  "Remove 1 threat from a scheme": "Quita 1 de Amenaza de un Plan",
  "Return a Cyclops card from your discard pile to your hand":
    "Devuelve a tu mano una carta de Cíclope de tu pila de descartes",
  "Place 2 power counters on Phoenix Force": "Coloca 2 contadores de Poder sobre la Fuerza Fénix",
  "Remove 1 power counter from Phoenix Force: ready Phoenix":
    "Quita 1 contador de Poder de la Fuerza Fénix: prepara a Fénix",
  "Place 1 power counter on Phoenix Force": "Coloca 1 contador de Poder sobre la Fuerza Fénix",
  "Heal 2 damage from Jean Grey": "Cura 2 de Daño a Jean Grey",
  "Take 2 damage to repeat this ability": "Sufre 2 de Daño para repetir esta capacidad",
  "Discard each stunned and confused status card from your identity":
    "Descarta cada carta de Estado «Aturdido» y «Confundido» de tu identidad",
  "Move all threat from a side scheme to the main scheme":
    "Traslada toda la Amenaza de un Plan secundario al Plan principal",
  "Discard from the encounter deck until a side scheme is discarded, then reveal it":
    "Descarta del mazo de Encuentros hasta descartar un Plan secundario y luego muéstralo",
  Physical: "Físico",
  Mental: "Mental",
  Energy: "Energía",
  "Discard an upgrade from your hand": "Descarta una Mejora de tu mano",
  "Put it on top of the show deck": "Ponla en la parte superior del mazo de series",
  "Put it on the bottom of the show deck": "Ponla en la parte inferior del mazo de series",
  "Spend 2 different resources": "Gasta 2 recursos distintos",
  "Mojo schemes": "Mojo ejecuta el Plan",
  "Take 1 damage for each threat on your identity": "Sufre 1 de Daño por cada Amenaza que haya sobre tu identidad",
  "Search for a player side scheme": "Busca un Plan secundario de jugador",
  "Heal 2 damage from a character": "Cura 2 de Daño a un personaje",
  "Place 2 threat on Not My Lucky Day": "Coloca 2 de Amenaza sobre Hoy no es mi día",
  "Heal 1 damage from Fantomex": "Cura 1 de Daño a Fantomex",
  "Add it to your hand": "Añádela a tu mano",
  "Leave it in your discard pile": "Déjala en tu pila de descartes",
  "Deal 1 damage to Atlas Bear to add it to its owner's hand":
    "Inflige 1 de Daño a la Osa del Atlas para añadirla a la mano de su propietario",
  "Leave it on the deck": "Déjala en el mazo",
  "Deal 1 damage to a Morlock ally you control": "Inflige 1 de Daño a un Aliado MORLOCK que controles",
  "Spend 1 resource of any type": "Gasta 1 recurso de cualquier tipo",
  "Each MARAUDER minion engaged with you activates against you":
    "Cada Esbirro MERODEADOR enfrentado a ti se activa contra ti",
  "Discard 7 cards from the top of the encounter deck; put the topmost MARAUDER minion in the discard pile into play engaged with you":
    "Descarta las 7 primeras cartas del mazo de Encuentros; pon en juego, enfrentado a ti, el Esbirro MERODEADOR que esté más arriba en la pila de descartes",
  "Take damage equal to Juggernaut's ATK": "Sufre tanto Daño como el ATQ de Juggernaut",
  "Discard the highest-cost upgrade or support you control":
    "Descarta la Mejora o el Apoyo que controles con el coste más alto",
  "Place 1 momentum counter on Juggernaut": "Coloca 1 contador de Inercia sobre Juggernaut",
  "Do not spend resources: deal that damage to the friendly character with the fewest remaining hit points":
    "No gastes recursos: inflige ese Daño al personaje amigo con menos Vida restante",
  "Confuse a character you control": "Confunde a un personaje que controles",
  "Arclight gets +2 ATK for this attack": "Arco Voltaico recibe +2 ATQ para este ataque",
  "Confuse the character you control with the highest THW": "Confunde al personaje que controles con la INT más alta",
  "Stun a character you control": "Aturde a un personaje que controles",
  "Vertigo gets +2 ATK for this attack": "Vértigo recibe +2 ATQ para este ataque",
  "Stun the character you control with the highest ATK": "Aturde al personaje que controles con el ATQ más alto",
  "Give Blockbuster a tough status card": "Dale a Demoledor una carta de Estado «Duro»",
  "Blockbuster gets +2 ATK for this attack": "Demoledor recibe +2 ATQ para este ataque",
  "Blockbuster gets +2 ATK for this attack and this attack gains overkill":
    "Demoledor recibe +2 ATQ para este ataque y este ataque gana Brutalidad",
  "Spend a [mental] resource": "Gasta un recurso [mental]",
  "Chimera gets +2 ATK for this attack": "Quimera recibe +2 ATQ para este ataque",
  "Discard the highest-cost card you control": "Descarta la carta que controles con el coste más alto",
  "Greycrow gets +X ATK for this attack": "Cuervo Gris recibe +X ATQ para este ataque",
  "Discard each card you control with the highest cost": "Descarta cada carta que controles con el coste más alto",
  "Give Harpoon 1 additional facedown boost card": "Dale a Arpón 1 carta de Aumento adicional boca abajo",
  "Take 3 indirect damage": "Sufre 3 de Daño indirecto",
  "Give Harpoon 1 additional facedown boost card; this attack gains overkill":
    "Dale a Arpón 1 carta de Aumento adicional boca abajo; este ataque gana Brutalidad",
  "Place 2 threat on the main scheme and 1 threat on each side scheme":
    "Coloca 2 de Amenaza sobre el Plan principal y 1 de Amenaza sobre cada Plan secundario",
  "Riptide gets +2 ATK for this attack": "Marea recibe +2 ATQ para este ataque",
  "Place 3 threat on the main scheme and 1 threat on each side scheme":
    "Coloca 3 de Amenaza sobre el Plan principal y 1 de Amenaza sobre cada Plan secundario",
  "Riptide gets +2 ATK for this attack and this attack gains ranged and piercing":
    "Marea recibe +2 ATQ para este ataque y este ataque gana A distancia y Penetrante",
  "Harpoon gets +2 ATK for this attack and this attack gains piercing":
    "Arpón recibe +2 ATQ para este ataque y este ataque gana Penetrante",
  "Stun each character you control": "Aturde a cada personaje que controles",
  "Deal 1 damage to each character you control": "Inflige 1 de Daño a cada personaje que controles",
  "Wildside attacks you": "Salvaje te ataca",
  "Return the highest-cost support you control to its owner's hand":
    "Devuelve a la mano de su propietario el Apoyo que controles con el coste más alto",
  "Take damage equal to the charge counters": "Sufre tanto Daño como contadores de Carga haya",
  "Discard a card you control with printed cost at least the charge counters":
    "Descarta una carta que controles cuyo coste impreso sea al menos igual a los contadores de Carga",
  "Heal 2 damage from your identity": "Cura 2 de Daño a tu identidad",
  "Discard 1 resource card from your hand": "Descarta 1 carta de Recurso de tu mano",
  "Name physical": "Nombra Físico",
  "Name mental": "Nombra Mental",
  "Name energy": "Nombra Energía",
  "Name wild": "Nombra Universal",
  "Discard Boom Boom to deal damage": "Descarta a Bum Bum para infligir Daño",
  "Keep Boom Boom": "Conserva a Bum Bum",
  "Place 1 acceleration token on the main scheme: stun and confuse the villain":
    "Coloca 1 ficha de Aceleración sobre el Plan principal: aturde y confunde al Villano",
  "Exhaust a player's identity: that player draws 1 card per acceleration token":
    "Agota la identidad de un jugador: ese jugador roba 1 carta por cada ficha de Aceleración",
  "Crisis: deal 3 damage to an enemy": "Crisis: inflige 3 de Daño a un enemigo",
  "Acceleration: remove 2 threat from a scheme": "Aceleración: quita 2 de Amenaza de un Plan",
  "Amplify: ready an ally you control": "Amplificación: prepara a un Aliado que controles",
  "Hazard: draw 1 card": "Riesgo: roba 1 carta",
  "Attach 1 aspect card from your hand facedown here": "Vincula aquí boca abajo 1 carta de Aspecto de tu mano",
  "Add 1 card attached here to your hand": "Añade a tu mano 1 carta vinculada aquí",
  "Spend an [energy] resource": "Gasta un recurso [energy]",
  "Spend an [mental] resource": "Gasta un recurso [mental]",
  "Spend an [physical] resource": "Gasta un recurso [physical]",
  "Column 1": "Columna 1",
  "Column 2": "Columna 2",
  "Column 3": "Columna 3",
  "Discard each resource card from your hand": "Descarta cada carta de Recurso de tu mano",
  "Heal 1 damage from both characters": "Cura 1 de Daño a ambos personajes",
  "Both characters get +1 THW and +1 ATK until the end of the phase":
    "Ambos personajes reciben +1 INT y +1 ATQ hasta el final de la fase",
  "Place 3 threat on Ancient Ritual": "Coloca 3 de Amenaza sobre Ritual antiguo",
  "This card gains [boost][boost][boost]": "Esta carta gana [boost][boost][boost]",
  "Discard that ally": "Descarta ese Aliado",
  "Place threat equal to its THW": "Coloca tanta Amenaza como su INT",
  "Place 2 threat on Gene Pool": "Coloca 2 de Amenaza sobre Acervo genético",
  "Activating enemy gets +2 SCH and +2 ATK": "El enemigo que se activa recibe +2 PLAN y +2 ATQ",
  "Add Agent of Apocalypse to the mission area": "Añade al Agente de Apocalipsis a la zona de misión",
  "Agent of Apocalypse activates against you": "El Agente de Apocalipsis se activa contra ti",
  "Place 3 threat on the [MISSION] side scheme": "Coloca 3 de Amenaza sobre el Plan secundario [MISSION]",
  "Reduce the cost of the next ally played to the mission this phase by 2":
    "Reduce en 2 el coste del próximo Aliado que se juegue en la misión durante esta fase",
  "Make a mission attempt": "Haz un intento de misión",
  "Deal 4 damage to an enemy and attach a set-aside copy of Frostbite to it":
    "Inflige 4 de Daño a un enemigo y vincúlale una copia apartada de Congelación",
  "Deal 6 damage to an enemy with Frostbite attached": "Inflige 6 de Daño a un enemigo que tenga vinculada Congelación",
  "Discard each Attack and Defense event from your hand": "Descarta de tu mano cada Evento ATAQUE y DEFENSA",
  "Spend an energy resource: 1 damage to each enemy": "Gasta un recurso de Energía: 1 de Daño a cada enemigo",
  "Spend a mental resource: remove 1 threat from each scheme":
    "Gasta un recurso Mental: quita 1 de Amenaza de cada Plan",
  Stunned: "Aturdido",
  Confused: "Confundido",
  Tough: "Duro",
  Weakened: "Debilitado",
  Empowered: "Potenciado",
  "Do not spend a resource": "No gastes ningún recurso",
  "Discard that card": "Descarta esa carta",
  "Leave it on top": "Déjala en la parte superior",

  // Agents of S.H.I.E.L.D. and the Board.
  "Place an all-purpose counter on a S.H.I.E.L.D. support": "Coloca un contador genérico sobre un Apoyo S.H.I.E.L.D.",
  "Place a threat token on a S.H.I.E.L.D. support": "Coloca una ficha de Amenaza sobre un Apoyo S.H.I.E.L.D.",
  "Place an all-purpose counter on a suit form upgrade":
    "Coloca un contador genérico sobre una Mejora de forma de traje",
  "Place a threat token on a suit form upgrade": "Coloca una ficha de Amenaza sobre una Mejora de forma de traje",
  "Give a S.H.I.E.L.D. character a tough status card": "Dale a un personaje S.H.I.E.L.D. una carta de Estado «Duro»",
  "Place 1 secret counter on a Board Member card": "Coloca 1 contador de Secreto sobre una carta Miembro de la junta",
  "Give Baron Zemo an additional boost card for this activation":
    "Dale al Barón Zemo una carta de Aumento adicional para esta activación",
  "Place 2 secret counters on a Board Member card":
    "Coloca 2 contadores de Secreto sobre una carta Miembro de la junta",
  "Place 2 secret counters on a Board Member environment with none to gain 2 evidence cards":
    "Coloca 2 contadores de Secreto sobre un Entorno Miembro de la junta que no tenga ninguno para ganar 2 cartas de Prueba",
  "Place 2 secret counters on a Board Member environment with none to gain 1 evidence card":
    "Coloca 2 contadores de Secreto sobre un Entorno Miembro de la junta que no tenga ninguno para ganar 1 carta de Prueba",
  "Do not gain evidence": "No ganes Pruebas",
  "Advance to stage 2A to make the accusation": "Avanza a la etapa 2A para hacer la acusación",
  "Do not advance": "No avances",
  "Baron Zemo defeats the minion with the fewest remaining hit points and schemes":
    "El Barón Zemo derrota al Esbirro con menos Vida restante y ejecuta el Plan",
  "Discard an ally or support you control to remove secret counters equal to its printed cost":
    "Descarta un Aliado o un Apoyo que controles para quitar tantos contadores de Secreto como su coste impreso",
  "Advance to stage 3A": "Avanza a la etapa 3A",
  "Do not advance: place 3[per_hero] threat here": "No avances: coloca 3[per_hero] de Amenaza aquí",
  "Exhaust that character": "Agota a ese personaje",
  "Place 1 threat on Alert Level (2 on its High side)":
    "Coloca 1 de Amenaza sobre el Nivel de alerta (2 en su cara Alta)",
  "Spend 3 resources of any type": "Gasta 3 recursos de cualquier tipo",
  "Find a Mercenary minion and reveal it": "Encuentra un Esbirro MERCENARIO y muéstralo",
  "This card gains 3 boost icons": "Esta carta gana 3 iconos de Aumento",
  "Add 1 secret counter to a Board Member environment to search your collection for a different Protection ally and shuffle it into your deck":
    "Añade 1 contador de Secreto a un Entorno Miembro de la junta para buscar en tu colección un Aliado de Protección distinto y barajarlo en tu mazo",
  "Do not add a secret counter": "No añadas ningún contador de Secreto",
  "Add 1 threat to the main scheme to search your deck for a Protection ally and add it to your hand":
    "Añade 1 de Amenaza al Plan principal para buscar en tu mazo un Aliado de Protección y añadirlo a tu mano",
  "Do not add a threat": "No añadas Amenaza",
  "Add 1 secret counter to a Board Member environment to search your collection for a different Justice ally and shuffle it into your deck":
    "Añade 1 contador de Secreto a un Entorno Miembro de la junta para buscar en tu colección un Aliado de Justicia distinto y barajarlo en tu mazo",
  "Add 1 threat to the main scheme to search your deck for a Justice ally and add it to your hand":
    "Añade 1 de Amenaza al Plan principal para buscar en tu mazo un Aliado de Justicia y añadirlo a tu mano",
  "Add 1 secret counter to a Board Member environment to search your collection for a different Aggression ally and shuffle it into your deck":
    "Añade 1 contador de Secreto a un Entorno Miembro de la junta para buscar en tu colección un Aliado de Agresividad distinto y barajarlo en tu mazo",
  "Add 1 threat to the main scheme to search your deck for an Aggression ally and add it to your hand":
    "Añade 1 de Amenaza al Plan principal para buscar en tu mazo un Aliado de Agresividad y añadirlo a tu mano",
  "Add 1 secret counter to a Board Member environment to search your collection for a different Protection upgrade and shuffle it into your deck":
    "Añade 1 contador de Secreto a un Entorno Miembro de la junta para buscar en tu colección una Mejora de Protección distinta y barajarla en tu mazo",
  "Add 1 threat to the main scheme to search your deck for a Protection upgrade and add it to your hand":
    "Añade 1 de Amenaza al Plan principal para buscar en tu mazo una Mejora de Protección y añadirla a tu mano",
  "Add 1 secret counter to a Board Member environment to search your collection for a different Justice upgrade and shuffle it into your deck":
    "Añade 1 contador de Secreto a un Entorno Miembro de la junta para buscar en tu colección una Mejora de Justicia distinta y barajarla en tu mazo",
  "Add 1 threat to the main scheme to search your deck for a Justice upgrade and add it to your hand":
    "Añade 1 de Amenaza al Plan principal para buscar en tu mazo una Mejora de Justicia y añadirla a tu mano",
  "Add 1 secret counter to a Board Member environment to search your collection for a different Aggression upgrade and shuffle it into your deck":
    "Añade 1 contador de Secreto a un Entorno Miembro de la junta para buscar en tu colección una Mejora de Agresividad distinta y barajarla en tu mazo",
  "Add 1 threat to the main scheme to search your deck for an Aggression upgrade and add it to your hand":
    "Añade 1 de Amenaza al Plan principal para buscar en tu mazo una Mejora de Agresividad y añadirla a tu mano",
  "Add 1 secret counter to a Board Member environment to search your collection for a different Protection support and shuffle it into your deck":
    "Añade 1 contador de Secreto a un Entorno Miembro de la junta para buscar en tu colección un Apoyo de Protección distinto y barajarlo en tu mazo",
  "Add 1 threat to the main scheme to search your deck for a Protection support and add it to your hand":
    "Añade 1 de Amenaza al Plan principal para buscar en tu mazo un Apoyo de Protección y añadirlo a tu mano",
  "Add 1 secret counter to a Board Member environment to search your collection for a different Justice support and shuffle it into your deck":
    "Añade 1 contador de Secreto a un Entorno Miembro de la junta para buscar en tu colección un Apoyo de Justicia distinto y barajarlo en tu mazo",
  "Add 1 threat to the main scheme to search your deck for a Justice support and add it to your hand":
    "Añade 1 de Amenaza al Plan principal para buscar en tu mazo un Apoyo de Justicia y añadirlo a tu mano",
  "Add 1 secret counter to a Board Member environment to search your collection for a different Aggression support and shuffle it into your deck":
    "Añade 1 contador de Secreto a un Entorno Miembro de la junta para buscar en tu colección un Apoyo de Agresividad distinto y barajarlo en tu mazo",
  "Add 1 threat to the main scheme to search your deck for an Aggression support and add it to your hand":
    "Añade 1 de Amenaza al Plan principal para buscar en tu mazo un Apoyo de Agresividad y añadirlo a tu mano",
  "Heal 2 damage from the villain": "Cura 2 de Daño al Villano",
  "Deal 1 damage to the friendly character with the fewest remaining hit points":
    "Inflige 1 de Daño al personaje amigo con menos Vida restante",
  "Deal 5 damage to an enemy": "Inflige 5 de Daño a un enemigo",
  "Remove 4 threat from a scheme": "Quita 4 de Amenaza de un Plan",
  "Place threat on your suit form upgrade": "Coloca Amenaza sobre tu Mejora de forma de traje",
  "Place that threat on your suit form upgrade": "Coloca esa Amenaza sobre tu Mejora de forma de traje",
  Decline: "Rechazar",
  "Take 1 damage for each threat on your suit form upgrade":
    "Sufre 1 de Daño por cada Amenaza que haya sobre tu Mejora de forma de traje",
  "Remove each threat from your suit form upgrade": "Quita toda la Amenaza de tu Mejora de forma de traje",
  "Heal 2 damage from Nick Fury": "Cura 2 de Daño a Nick Furia",
  "Place 1 threat on your suit form upgrade": "Coloca 1 de Amenaza sobre tu Mejora de forma de traje",
  "Place threat on the main scheme": "Coloca Amenaza sobre el Plan principal",

  // Wakanda and the Spider-Verse.
  "Discard Kimoyo Beads to confuse an enemy": "Descarta la Pulsera kimoyo para confundir a un enemigo",
  "Do not discard Kimoyo Beads": "No descartes la Pulsera kimoyo",
  "Discard Panther Claws to deal 3 additional damage with piercing":
    "Descarta las Garras de pantera para infligir 3 de Daño adicional con Penetrante",
  "Do not discard Panther Claws: deal 2 damage": "No descartes las Garras de pantera: inflige 2 de Daño",
  "Discard Spider Bites to stun each of those enemies":
    "Descarta las Picaduras arácnidas para aturdir a cada uno de esos enemigos",
  "Do not discard Spider Bites": "No descartes las Picaduras arácnidas",
  "Discard Vibranium Suit to give your hero a tough status card":
    "Descarta el Traje de vibránium para dar a tu Héroe una carta de Estado «Duro»",
  "Do not discard Vibranium Suit": "No descartes el Traje de vibránium",
  "Give her 1 additional boost card and draw 1 card": "Dale 1 carta de Aumento adicional y roba 1 carta",
  "Give her a tough status card": "Dale una carta de Estado «Duro»",
  "Give the activating enemy an additional boost card and draw 1 card":
    "Dale al enemigo que se activa una carta de Aumento adicional y roba 1 carta",
  "Do not give an additional boost card": "No des ninguna carta de Aumento adicional",
  "Discard Silk Sense Overload": "Descarta Sobrecarga extrasensorial",
  "Keep Silk Sense Overload": "Conserva Sobrecarga extrasensorial",
  "Tuck the top card of the encounter deck under Cindy Moon":
    "Coloca la primera carta del mazo de Encuentros debajo de Cindy Moon",
  "Heal 1 damage from Cindy Moon for each card tucked under her":
    "Cura 1 de Daño a Cindy Moon por cada carta que tenga debajo",
  "Discard the top card of the encounter deck": "Descarta la primera carta del mazo de Encuentros",
  "Do not discard": "No descartes",
  "Deal X damage to an enemy": "Inflige X de Daño a un enemigo",
  "Remove X threat from a scheme": "Quita X de Amenaza de un Plan",
  "Ready a character you control": "Prepara a un personaje que controles",
  "Stun an enemy": "Aturde a un enemigo",
  "Confuse an enemy": "Confunde a un enemigo",
  "Discard the highest printed cost card from your hand and take indirect damage equal to its cost":
    "Descarta la carta de tu mano con el coste impreso más alto y sufre tanto Daño indirecto como su coste",

  // Enchantress, Hydra and the Hood.
  "Place 1 charm counter on your Enchantment card": "Coloca 1 contador de Embrujo sobre tu carta HECHIZO",
  "Confuse your identity": "Confunde a tu identidad",
  "Search for a minion and reveal it": "Busca un Esbirro y muéstralo",
  "Search for a side scheme and reveal it": "Busca un Plan secundario y muéstralo",
  "You are stunned; place 1 charm counter": "Quedas aturdido; coloca 1 contador de Embrujo",
  "You are confused; place 1 charm counter": "Quedas confundido; coloca 1 contador de Embrujo",
  "Enchantress schemes": "Encantadora ejecuta el Plan",
  "Enchantress attacks you": "Encantadora te ataca",
  "Deal it to yourself as a facedown encounter card": "Repártetela como una carta de Encuentro boca abajo",
  "This attack gains overkill": "Este ataque gana Brutalidad",
  "This attack gains piercing": "Este ataque gana Penetrante",
  "Each minion engaged with you activates against you. If no minions activate this way, In Too Deep gains surge":
    "Cada Esbirro enfrentado a ti se activa contra ti. Si no se activa ningún Esbirro de este modo, Demasiado implicada gana Oleada",
  "Discard each Shapeshift upgrade you control": "Descarta cada Mejora METAMORFOSIS que controles",
  "Spider-Woman schemes": "Spiderwoman ejecuta el Plan",
  "Put it into play under your control": "Ponla en juego bajo tu control",
  "Tuck 1 event with a printed energy resource from your discard pile under Ionic Physiology":
    "Coloca debajo de Fisiología iónica 1 Evento con un recurso de Energía impreso de tu pila de descartes",
  "Tuck an event or resource with a printed energy resource from your discard pile under Ionic Physiology":
    "Coloca debajo de Fisiología iónica un Evento o un Recurso con un recurso de Energía impreso de tu pila de descartes",
  "Add a card tucked under Ionic Physiology to your hand":
    "Añade a tu mano una carta que haya debajo de Fisiología iónica",
  "That identity gets +2 REC until the end of the phase": "Esa identidad recibe +2 REC hasta el final de la fase",
  "Discard the stunned status card from that identity": "Descarta la carta de Estado «Aturdido» de esa identidad",
  "Discard the confused status card from that identity": "Descarta la carta de Estado «Confundido» de esa identidad",
  "Discard the tough status card from that identity": "Descarta la carta de Estado «Duro» de esa identidad",
  "Discard the weakened status card from that identity": "Descarta la carta de Estado «Debilitado» de esa identidad",
  "Discard the empowered status card from that identity": "Descarta la carta de Estado «Potenciado» de esa identidad",
  "Tuck an ally from your hand here": "Coloca aquí debajo un Aliado de tu mano",
  "Play the tucked ally": "Juega el Aliado que hay debajo",
  "Do not flip": "No le des la vuelta",
  "Spend a [physical] resource": "Gasta un recurso [physical]",
  "Lernean Hydra heals 2 damage": "La Hydra de Lerna se cura 2 de Daño",
  "Search your deck and discard pile": "Busca en tu mazo y en tu pila de descartes",
  "Do not search": "No busques",
  "Place 3 threat on the main scheme and stun your identity":
    "Coloca 3 de Amenaza sobre el Plan principal y aturde a tu identidad",
  "Spend 1 resource of any type and exhaust an Aerial character you control":
    "Gasta 1 recurso de cualquier tipo y agota a un personaje AÉREO que controles",
  "Deal 3 damage to your identity": "Inflige 3 de Daño a tu identidad",
  "Discard an ally or upgrade you control": "Descarta un Aliado o una Mejora que controles",
  "Discard 1 random card from your hand": "Descarta 1 carta de tu mano al azar",

  // Hell's Kitchen and Shadowland.
  "Daredevil attacks you": "Daredevil te ataca",
  "Stun your identity": "Aturde a tu identidad",
  "Spend 2 resources of any type": "Gasta 2 recursos de cualquier tipo",
  "Shuffle Kirigi into the encounter deck": "Baraja a Kirigi en el mazo de Encuentros",
  "Avoid: discard a Thwart event from your hand": "Esquivar: descarta un Evento INTERVENCIÓN de tu mano",
  "Disarm: discard 2 cards at random from your hand, then give a character you control a tough status card":
    "Desarmar: descarta 2 cartas de tu mano al azar y luego dale a un personaje que controles una carta de Estado «Duro»",
  "Trip: deal 2 damage to your identity and confuse it": "Derribar: inflige 2 de Daño a tu identidad y confúndela",
  "Avoid: discard a Defense event from your hand": "Esquivar: descarta un Evento DEFENSA de tu mano",
  "Disarm: discard 1 identity-specific card from your hand, then deal 2 damage to an enemy":
    "Desarmar: descarta 1 carta específica de tu identidad de tu mano y luego inflige 2 de Daño a un enemigo",
  "Trip: deal 2 damage to your identity and stun it": "Derribar: inflige 2 de Daño a tu identidad y atúrdela",
  "Avoid: discard an ally from your hand": "Esquivar: descarta un Aliado de tu mano",
  "Disarm: discard an ally you control, then draw 2 cards":
    "Desarmar: descarta un Aliado que controles y luego roba 2 cartas",
  "Trip: deal 3 damage to your identity, discard the top 3 cards of your deck":
    "Derribar: inflige 3 de Daño a tu identidad, descarta las 3 primeras cartas de tu mazo",
  "Avoid: discard an upgrade from your hand": "Esquivar: descarta una Mejora de tu mano",
  "Disarm: discard an upgrade you control, then remove 4 threat from the main scheme":
    "Desarmar: descarta una Mejora que controles y luego quita 4 de Amenaza del Plan principal",
  "Trip: discard 1 card from your hand, discard the top 8 cards of your deck":
    "Derribar: descarta 1 carta de tu mano, descarta las 8 primeras cartas de tu mazo",
  "Avoid: spend [energy][energy] resources": "Esquivar: gasta recursos [energy][energy]",
  "Disarm: spend [mental][mental][physical] resources, then deal 3 damage to the villain":
    "Desarmar: gasta recursos [mental][mental][physical] y luego inflige 3 de Daño al Villano",
  "Trip: deal 3 damage to your identity and exhaust it": "Derribar: inflige 3 de Daño a tu identidad y agótala",
  "Avoid: spend [mental][mental] resources": "Esquivar: gasta recursos [mental][mental]",
  "Disarm: spend [energy][physical][physical] resources, then search the top 4 cards of your deck for a card and add it to your hand":
    "Desarmar: gasta recursos [energy][physical][physical] y luego busca una carta entre las 4 primeras de tu mazo y añádela a tu mano",
  "Trip: discard cards from the top of the encounter deck until a minion is discarded, then reveal it":
    "Derribar: descarta cartas de la parte superior del mazo de Encuentros hasta descartar un Esbirro y luego muéstralo",
  "Avoid: discard an Attack event from your hand": "Esquivar: descarta un Evento ATAQUE de tu mano",
  "Disarm: discard a support you control, then remove 3 threat from a scheme":
    "Desarmar: descarta un Apoyo que controles y luego quita 3 de Amenaza de un Plan",
  "Trip: discard cards from the top of the encounter deck until a side scheme is discarded, then reveal it":
    "Derribar: descarta cartas de la parte superior del mazo de Encuentros hasta descartar un Plan secundario y luego muéstralo",
  "Place 2 corruption counters on your Creeping Corruption":
    "Coloca 2 contadores de Corrupción sobre tu Creeping Corruption",
  "Take 3 damage and deal yourself 1 facedown encounter card":
    "Sufre 3 de Daño y repártete 1 carta de Encuentro boca abajo",
  "Place 1 corruption counter on your Creeping Corruption":
    "Coloca 1 contador de Corrupción sobre tu Creeping Corruption",
  "Place 3 threat here": "Coloca 3 de Amenaza aquí",
  "Attach this card to your identity": "Vincula esta carta a tu identidad",
  "Take 4 damage, stun your identity, remove 1 corruption counter from your Creeping Corruption, and discard this card":
    "Sufre 4 de Daño, aturde a tu identidad, quita 1 contador de Corrupción de tu Creeping Corruption y descarta esta carta",
  "Take 4 damage, confuse your identity, remove 1 corruption counter from your Creeping Corruption, and discard this card":
    "Sufre 4 de Daño, confunde a tu identidad, quita 1 contador de Corrupción de tu Creeping Corruption y descarta esta carta",
  "Place 1 corruption counter here": "Coloca 1 contador de Corrupción aquí",
  "Remove 1 corruption counter from your Creeping Corruption and Krahllak attacks you":
    "Quita 1 contador de Corrupción de tu Creeping Corruption y Krahllak te ataca",
  "Place 4 threat on the main scheme": "Coloca 4 de Amenaza sobre el Plan principal",
  "Do not: the villain schemes with +2 SCH": "No lo hagas: el Villano ejecuta el Plan con +2 PLAN",
  "Take 4 indirect damage": "Sufre 4 de Daño indirecto",
  "Remove evidence counters equal to the villain's remaining hit points to defeat its current stage":
    "Quita tantos contadores de Prueba como Vida restante tenga el Villano para derrotar su etapa actual",
  "Do not defeat the villain's stage": "No derrotes la etapa del Villano",
  "Remove 1 evidence counter: 2 additional damage and overkill":
    "Quita 1 contador de Prueba: 2 de Daño adicional y Brutalidad",
  "Remove 1 evidence counter: 2 additional damage and piercing":
    "Quita 1 contador de Prueba: 2 de Daño adicional y Penetrante",
  "Do not remove an evidence counter": "No quites ningún contador de Prueba",
  "Remove an ally you control from the game": "Retira de la partida un Aliado que controles",
  "Play a card with a printed [energy] resource icon": "Juega una carta con un icono de recurso [energy] impreso",
  "Add 2 threat to the main scheme": "Añade 2 de Amenaza al Plan principal",
  "Play a card with a printed [mental] resource icon": "Juega una carta con un icono de recurso [mental] impreso",
  "Play a card with a printed [physical] resource icon": "Juega una carta con un icono de recurso [physical] impreso",
  "Discard Spider-Woman to deal 1 damage to an enemy for each limb counter here":
    "Descarta a Spiderwoman para infligir 1 de Daño a un enemigo por cada contador de Extremidad que haya aquí",
  "Keep Spider-Woman": "Conserva a Spiderwoman",
  "Exhaust a Civilian alter-ego: ready a hero or ally": "Agota a un Alter ego CIVIL: prepara a un Héroe o a un Aliado",
  "Exhaust a hero or ally: ready a Civilian alter-ego": "Agota a un Héroe o a un Aliado: prepara a un Alter ego CIVIL",
  "Shuffle your identity-specific cards from your discard pile into your deck":
    "Baraja en tu mazo las cartas específicas de tu identidad de tu pila de descartes",
  "Do not shuffle": "No barajes",
  "Discard a tough status card from Luke Cage to return this event to your hand":
    "Descarta una carta de Estado «Duro» de Luke Cage para devolver este Evento a tu mano",
  "Discard the stunned status card from your identity": "Descarta la carta de Estado «Aturdido» de tu identidad",
  "Discard the confused status card from your identity": "Descarta la carta de Estado «Confundido» de tu identidad",
  "Discard the tough status card from your identity": "Descarta la carta de Estado «Duro» de tu identidad",
  "Discard the weakened status card from your identity": "Descarta la carta de Estado «Debilitado» de tu identidad",
  "Discard the empowered status card from your identity": "Descarta la carta de Estado «Potenciado» de tu identidad",
  "Daredevil gains the Aerial trait until the end of the round":
    "Daredevil gana el rasgo AÉREO hasta el final de la ronda",
  "Play any upgrade from the Sense deck, ignoring its resource cost":
    "Juega cualquier Mejora del mazo de Sentido, ignorando su coste en recursos",
  "Ready Daredevil": "Prepara a Daredevil",
  "Discard a Persona support you control": "Descarta un Apoyo PERSONA que controles",
  "Bullseye attacks you": "Bullseye te ataca",
  "Attach this card to Elektra": "Vincula esta carta a Elektra",
  "Discard this card": "Descarta esta carta",
  "Remove an ally or Persona support you control from the game":
    "Retira de la partida un Aliado o un Apoyo PERSONA que controles",
  "Exhaust Stick: +1 to that basic power": "Agota a Stick: +1 a ese atributo básico",
  "-1 to that basic power, ready Stick": "-1 a ese atributo básico, prepara a Stick",
  "Bullseye activates against you": "Bullseye se activa contra ti",
  "Give this card to the villain as a facedown boost card":
    "Dale esta carta al Villano como carta de Aumento boca abajo",
  "Remove a Persona support you control from the game": "Retira de la partida un Apoyo PERSONA que controles",
  "Spend an energy resource: remove a drain counter, the upgrade readies":
    "Gasta un recurso de Energía: quita un contador de Drenaje y la Mejora se prepara",
  "Spend 2 resources of any type: remove a drain counter, the upgrade readies":
    "Gasta 2 recursos de cualquier tipo: quita un contador de Drenaje y la Mejora se prepara",
  "Do not spend: the upgrade does not ready": "No gastes: la Mejora no se prepara",
  "Deal damage to that character and remove a charge counter":
    "Inflige Daño a ese personaje y quita un contador de Carga",
  "Take 1 indirect damage": "Sufre 1 de Daño indirecto",
  "Place 1 charge counter on Electric Charge": "Coloca 1 contador de Carga sobre Carga eléctrica",
  "Exhaust a character you control": "Agota a un personaje que controles",
  "Place 2 threat here (3 threat in expert mode)": "Coloca 2 de Amenaza aquí (3 de Amenaza en modo Experto)",
  "Remove 1 stamina counter from a Daily Bugle support you control":
    "Quita 1 contador de Aguante de un Apoyo Daily Bugle que controles",
  "Discard it and deal that player another facedown encounter card":
    "Descártala y reparte a ese jugador otra carta de Encuentro boca abajo",
  "Keep it": "Consérvala",
  "Exhaust a Daily Bugle support and remove 1 stamina counter from it":
    "Agota un Apoyo Daily Bugle y quítale 1 contador de Aguante",
  "Spend 3 [physical] resources and attach it to your identity":
    "Gasta 3 recursos [physical] y vincúlala a tu identidad",
  "Spend 3 [mental] resources and attach it to your identity": "Gasta 3 recursos [mental] y vincúlala a tu identidad",
  "Spend 3 [energy] resources and attach it to your identity": "Gasta 3 recursos [energy] y vincúlala a tu identidad",
  "Reveal it": "Muéstrala",
  "Search your deck and discard pile and add one to your hand":
    "Busca en tu mazo y en tu pila de descartes y añade una a tu mano",
  "Increase the damage by 3": "Aumenta el Daño en 3",
  "Reduce the damage by 3": "Reduce el Daño en 3",
  "Stun that enemy": "Aturde a ese enemigo",
  "Confuse that enemy": "Confunde a ese enemigo",
  "Remove up to 5 chi counters from your identity": "Quita hasta 5 contadores de Chi de tu identidad",
  "Remove 2 chi counters from Iron Fist": "Quita 2 contadores de Chi de Puño de Hierro",
  "Discard a Crane Daughter from under Davos": "Descarta una Crane Daughter de debajo de Davos",
  "Defeat a Crane Daughter in play": "Derrota a una Crane Daughter en juego",
  "+1 DEF for this attack": "+1 DEF para este ataque",
  "Retaliate 1 for this attack": "Represalia 1 para este ataque",

  // The engine's own options.
  Yes: "Sí",
  No: "No",
  "No defense": "Sin defensa",
  Surge: "Oleada",
  "When Revealed": "Cuando se muestre esta carta",
  Attack: "Ataque",
  Thwart: "Intervención",
  Quickstrike: "Ataque veloz",
  Teamwork: "Trabajo en equipo",
  "Facedown boost card 1 (the first dealt)": "Carta de Aumento boca abajo 1 (la primera repartida)",

  // Campaign setup and between-scenario offers.
  "Heal to full": "Cúrate por completo",
  "Don't heal": "No te cures",
  "Deal cards and heal to printed HP": "Reparte cartas y cúrate hasta tu Vida impresa",
  "Heal to full · +1 acceleration token": "Cúrate por completo · +1 ficha de Aceleración",
  "Heal to full · +1 facedown card": "Cúrate por completo · +1 carta boca abajo",
  "Reveal Longshot": "Muestra a Longshot",
  "Shuffle him into the encounter deck": "Barájalo en el mazo de Encuentros",
  "Place that damage on Hope Summers": "Coloca ese Daño sobre Hope Summers",
  "Sit this scenario out": "No juegues este escenario",
  "Heal REC · +1 secret counter": "Cúrate tanto como tu REC · +1 contador de Secreto",
  "Rejoin and heal REC · +1 secret counter": "Vuelve y cúrate tanto como tu REC · +1 contador de Secreto",
  "Heal REC · +1 facedown card": "Cúrate tanto como tu REC · +1 carta boca abajo",
  "Rejoin and heal REC · +1 facedown card": "Vuelve y cúrate tanto como tu REC · +1 carta boca abajo",
  "Rejoin and heal to full · +1 facedown card": "Vuelve y cúrate por completo · +1 carta boca abajo",
  "Rejoin and heal to printed HP · +1 facedown card": "Vuelve y cúrate hasta tu Vida impresa · +1 carta boca abajo",
  "Rejoin and heal to printed HP · +2 facedown cards": "Vuelve y cúrate hasta tu Vida impresa · +2 cartas boca abajo",
  "Rejoin and heal to printed HP · +3 facedown cards": "Vuelve y cúrate hasta tu Vida impresa · +3 cartas boca abajo",
};

/**
 * Spanish for the labels the engine builds at run time (`OPTION_LABEL_TEMPLATES_EN`), by the English template. A
 * `{card…}` placeholder is a card name, shown in Spanish where the card has one; a `{resource…}` one has its resource
 * words put in Spanish; any other placeholder is copied as is.
 */
export const OPTION_LABEL_TEMPLATES_ES: Readonly<Record<string, string>> = {
  "Exhaust {card} → remove this obligation from the game": "Agota a {card} → retira esta Obligación de la partida",
  "{card} (take {n} damage)": "{card} (sufre {n} de Daño)",
  "{card} (remove {n} threat)": "{card} (quita {n} de Amenaza)",
  "{card} (under {card2})": "{card} (debajo de {card2})",
  "{card} (with ATK)": "{card} (con ATQ)",
  "Resolve {card}'s boost cards first": "Resuelve primero las cartas de Aumento de {card}",
  "{card}'s encounter deck": "Mazo de Encuentros de {card}",
  "Facedown card {n} from {player}'s hand": "Carta boca abajo {n} de la mano de {player}",
  "Facedown boost card {n} (dealt {k}nd)": "Carta de Aumento boca abajo {n} (la {k}.ª repartida)",
  "Facedown boost card {n} (dealt {k}rd)": "Carta de Aumento boca abajo {n} (la {k}.ª repartida)",
  "Facedown boost card {n} (dealt {k}th)": "Carta de Aumento boca abajo {n} (la {k}.ª repartida)",
  "Option {n}": "Opción {n}",
  "Incite {n}": "Incitar {n}",
  "Play {card} to your area": "Juega {card} en tu zona",
  "Heal to full · +{n} threat": "Cúrate por completo · +{n} de Amenaza",
  "Place that much threat on {card}": "Coloca esa cantidad de Amenaza sobre {card}",
  "{card} gets +{n} ATK for this attack": "{card} recibe +{n} ATQ para este ataque",
  "Rejoin at full · +{n} threat": "Vuelve con toda tu Vida · +{n} de Amenaza",
  "Shuffle {card} into a player's deck": "Baraja a {card} en el mazo de un jugador",
  "Wild {n}: {resource}": "Universal {n}: {resource}",
  "Paid: {resources}": "Pagado: {resources}",
  "Remove {n} {counter} counter": "Quita {n} contador de {counter}",
  "Remove {n} {counter} counters": "Quita {n} contadores de {counter}",
  "Game area with {players}": "Zona de juego con {players}",
  "X = {x}": "X = {x}",
  "Play {card} to the mission": "Juega {card} en la zona de misión",
  "Play {card} to the {area}": "Juega {card} en la zona {area}",
  "{card}: Surge": "{card}: Oleada",
  "{card}: Incite {n}": "{card}: Incitar {n}",
  "Quickstrike: {card}": "Ataque veloz: {card}",
  "Teamwork: {card}": "Trabajo en equipo: {card}",
  "Toughness: {card}": "Dureza: {card}",
  "{card}'s Retaliate {n} against {card2} (attack {k})": "Represalia {n} de {card} contra {card2} (ataque {k})",
  "{card}'s Retaliate {n} against {card2}": "Represalia {n} de {card} contra {card2}",
};
