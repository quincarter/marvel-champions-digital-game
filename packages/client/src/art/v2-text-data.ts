/**
 * The wording of every V2-style scan that reads differently from the official printing, by the V2 scan's file name
 * (`art/v2-scans.ts`), in English and Spanish: bluefireF5ran's own list (issue #1539).
 * A scan filed twice under two codes is listed once, under the one the game draws. Data only: `art/v2-text.ts` says
 * how it is used.
 */
export interface V2Text {
  readonly en: string;
  readonly es: string;
}

export const V2_TEXT: Readonly<Record<string, V2Text>> = {
  "01002": {
    en: "When Played: Discard the top 2 cards of your deck. Add each card with a printed [mental] resource discarded this way to your hand.",
    es: "Cuando se juegue esta carta: descarta las 2 primeras cartas de tu mazo. Añade a tu mano todas las cartas con un recurso [mental] impreso que hayas descartado de este modo.",
  },
  "01007": {
    en: "When Played: Attach to a minion.\nForced Interrupt: When attached minion is defeated, remove 3 threat from a scheme.",
    es: "Cuando se juegue esta carta: vincula esta carta a un Esbirro.\nInterrupción obligada: cuando el Esbirro vinculado sea derrotado, quita 3 de Amenaza de un Plan.",
  },
  "01008": {
    en: "Uses (3 web counters). (Enters play with 3 counters. When those are gone, discard this card.)\nHero Resource: Exhaust Web-Shooter and remove 1 web counter from it → generate a [wild] resource.",
    es: "Usos (3 contadores de Telaraña). (Entra en juego con 3 contadores. Cuando se acaben, descarta esta carta.)\nRecurso de Héroe: agota los Lanzarredes y quítales 1 contador de Telaraña → genera un recurso [wild].",
  },
  "01009": {
    en: "Prerequisite (hero form).\nWhen Played: Attach to an enemy without a copy of Webbed Up attached.\n[star] Forced Interrupt: When attached enemy would attack, discard Webbed Up instead. Then, stun that enemy.",
    es: "Requiere (identidad de Héroe).\nCuando se juegue esta carta: vincula esta carta a un enemigo que no tenga ya una copia vinculada.\n[star] Interrupción obligada: cuando el enemigo vinculado vaya a atacar, en vez de eso descarta esta carta. Luego aturde a ese enemigo.",
  },
  "01011": {
    en: "When Played: You may confuse the villain (give it a confused status card).",
    es: 'Cuando se juegue esta carta: puedes confundir al Villano (dale una carta de Estado "Confundido").',
  },
  "01013": {
    en: "Hero Action (attack): Deal 5 damage to an enemy. If you paid any [energy] for this card, draw 1 card.",
    es: "Acción de Héroe (ataque): inflige 5 de Daño a un enemigo. Si has pagado el coste de esta carta usando al menos 1 [energy], roba 1 carta.",
  },
  "01016": {
    en: "+1 DEF.\n[star] If you have the Aerial trait, this card gives +1 additional DEF (up to +2 DEF).",
    es: "+1 DEF.\n[star] Si tienes el rasgo AÉREO, esta carta te otorga +1 DEF adicional (hasta +2 DEF).",
  },
  "01018": {
    en: "Max 1 per player.\nAction: Spend X [energy] resources → put X energy counters here.\nHero Action (attack): Discard Energy Channel → deal 2 damage to an enemy (to a maximum of 10) for each energy counter here.",
    es: "Máximo de 1 por jugador.\nAcción: gasta X recursos [energy] → coloca X contadores de Energía sobre esta carta.\nAcción de Héroe (ataque): descarta esta carta → inflige 2 de Daño a un enemigo por cada contador de Energía que tenga (hasta un máximo de 10).",
  },
  "01020": {
    en: "Action: Return Hellcat (this ally) to your hand.",
    es: "Acción: devuelve a Gata Infernal (este Aliado) a tu mano.",
  },
  "01026": {
    en: "Alter-Ego Action: Exhaust Superhuman Law Division and spend a [mental] resource → remove 2 threat from a scheme.",
    es: "Acción de Alter ego: agota la División de Derecho Superhumano y gasta un recurso [mental] → quita 2 de Amenaza de un Plan.",
  },
  "01027": {
    en: "Hero Action: Exhaust Focused Rage and take 1 damage → draw 1 card. (You only draw the card if you take that damage.)",
    es: "Acción de Héroe: agota la Furia concentrada y sufre 1 de Daño → roba 1 carta. (Sólo robas la carta si sufres ese Daño.)",
  },
  "01028": {
    en: "+2 ATK.\n[star] Forced Response: After She-Hulk attacks, discard Superhuman Strength → stun the attacked enemy (give it a stunned status card). (If that enemy cannot be stunned, Superhuman Strength is not discarded.)",
    es: '+2 ATQ.\n[star] Respuesta obligada: después de que Hulka ataque, descarta la Fuerza sobrehumana → aturde al enemigo atacado (dale una carta de Estado "Aturdido"). (Si ese enemigo no puede ser aturdido, la Fuerza sobrehumana no se descarta.)',
  },
  "01029a": {
    en: "You get +1 hand size for each Tech upgrade you control (to a maximum of +6 hand size).",
    es: "Recibes +1 al tamaño de tu mano por cada Mejora TECNOLOGÍA que controles (hasta un máximo de +6 al tamaño de tu mano).",
  },
  "01030": {
    en: "Action: Exhaust War Machine (this ally) and deal 2 damage to him → deal 1 damage to each enemy.",
    es: "Acción: agota a Máquina de Guerra (este Aliado) e inflígele 2 de Daño → inflige 1 de Daño a cada enemigo.",
  },
  "01036": {
    en: "You get +6 hit points. (This increases your maximum and remaining hit points.)",
    es: "Recibes +6 de Vida. (Esto aumenta tu Vida máxima y tu Vida restante.)",
  },
  "01039": {
    en: "You get +1 hit point. (This increases your maximum and remaining hit points.)\nHero Action: Exhaust Rocket Boots and spend a [mental] resource → gain the Aerial trait until the end of the phase.",
    es: "Recibes +1 de Vida. (Esto aumenta tu Vida máxima y tu Vida restante.)\nAcción de Héroe: agota las Botas propulsoras y gasta un recurso [mental] → ganas el rasgo AÉREO hasta el final de la fase.",
  },
  "01040a": {
    en: "Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)",
    es: "Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)",
  },
  "01040b": {
    en: "Foresight — Setup: Search your deck for a Black Panther upgrade and add it to your hand. (Shuffle.)",
    es: "Previsión — Preparación: busca en tu mazo una Mejora PANTERA NEGRA y añádela a tu mano. (Baraja el mazo.)",
  },
  "01041": {
    en: "When Played: You may search your deck for an upgrade and add it to your hand. (Shuffle.)",
    es: "Cuando se juegue esta carta: puedes buscar una Mejora en tu mazo y añadirla a tu mano. (Baraja el mazo.)",
  },
  "01043a": {
    en: 'Hero Action: Resolve the "Special" ability of each Black Panther upgrade you control in any order. (Resolving each ability is a step in this sequence.)',
    es: 'Acción de Héroe: resuelve la capacidad "Especial" de todas las Mejoras PANTERA NEGRA que controles (en el orden que prefieras). (Resolver cada capacidad es un paso dentro de esta secuencia.)',
  },
  "01043b": {
    en: 'Hero Action: Resolve the "Special" ability of each Black Panther upgrade you control in any order. (Resolving each ability is a step in this sequence.)',
    es: 'Acción de Héroe: resuelve la capacidad "Especial" de todas las Mejoras PANTERA NEGRA que controles (en el orden que prefieras). (Resolver cada capacidad es un paso dentro de esta secuencia.)',
  },
  "01043c": {
    en: 'Hero Action: Resolve the "Special" ability of each Black Panther upgrade you control in any order. (Resolving each ability is a step in this sequence.)',
    es: 'Acción de Héroe: resuelve la capacidad "Especial" de todas las Mejoras PANTERA NEGRA que controles (en el orden que prefieras). (Resolver cada capacidad es un paso dentro de esta secuencia.)',
  },
  "01043d": {
    en: 'Hero Action: Resolve the "Special" ability of each Black Panther upgrade you control in any order. (Resolving each ability is a step in this sequence.)',
    es: 'Acción de Héroe: resuelve la capacidad "Especial" de todas las Mejoras PANTERA NEGRA que controles (en el orden que prefieras). (Resolver cada capacidad es un paso dentro de esta secuencia.)',
  },
  "01050": {
    en: "[star] Forced Response: After Hulk (this ally) attacks, discard the top card of your deck. If that card's printed resource has:\n[physical] – Deal 2 damage to an enemy.\n[energy] – Deal 1 damage to each character.\n[mental] – Discard Hulk.\n[wild] – All of the above.",
    es: "[star] Respuesta obligada: después de que Hulk ataque, descarta la primera carta de tu mazo. Si su recurso impreso tiene:\n[physical] – Inflige 2 de Daño a un enemigo.\n[energy] – Inflige 1 de Daño a cada personaje.\n[mental] – Descarta a Hulk.\n[wild] – Todo lo anterior.",
  },
  "01051": {
    en: "[star] Response: After Tigra (this ally) attacks and defeats a minion, heal 1 damage from her (before she takes consequential damage).",
    es: "[star] Respuesta: después de que Tigra (este Aliado) ataque y derrote a un Esbirro, se cura 1 de Daño (antes de sufrir el Daño derivado).",
  },
  "01053": {
    en: "Hero Action (attack): Deal 5 damage to a minion. If you paid any [physical] for this card, this attack gains overkill. (Excess damage from this attack is dealt to the villain.)",
    es: "Acción de Héroe (ataque): inflige 5 de Daño a un Esbirro. Si has pagado el coste de esta carta usando al menos 1 [physical], este ataque gana Brutalidad. (El Daño sobrante de este ataque se inflige al Villano.)",
  },
  "01055": {
    en: "Max 2 per deck.\nDouble the number of resources this card generates while paying for an Aggression (red) card.",
    es: "Máximo de 2 por mazo.\nEl número de recursos generados por esta carta se duplica al pagar el coste de una carta de Agresividad (roja).",
  },
  "01056": {
    en: "Uses (3 attack counters). (Enters play with 3 counters. When those are gone, discard this card.)\nAction: Exhaust Tac Team and remove 1 attack counter from it → deal 2 damage to an enemy.",
    es: "Usos (3 contadores de Ataque). (Entra en juego con 3 contadores. Cuando se acaben, descarta esta carta.)\nAcción: agota la Unidad táctica y quítale 1 contador de Ataque → inflige 2 de Daño a un enemigo.",
  },
  "01057": {
    en: "+1 ATK.\nWhen Played: Attach to an identity without a copy of Combat Training attached.",
    es: "+1 ATQ.\nCuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Entrenamiento de combate.",
  },
  "01058": {
    en: "[star] Response: After Daredevil (this ally) thwarts, deal 1 damage to an enemy.",
    es: "[star] Respuesta: después de que Daredevil (este Aliado) intervenga, inflige 1 de Daño a un enemigo.",
  },
  "01059": {
    en: "[star] Jessica Jones (this ally) gets +1 THW for each side scheme in play.",
    es: "[star] Jessica Jones (este Aliado) recibe +1 INT por cada Plan secundario que haya en juego.",
  },
  "01060": {
    en: "Hero Action (thwart): Remove 3 threat from a scheme (4 threat instead if you paid any [mental] for this card).",
    es: "Acción de Héroe (intervención): quita 3 de Amenaza de un Plan (4 de Amenaza si has pagado el coste de esta carta usando al menos 1 [mental]).",
  },
  "01064": {
    en: "Uses (3 snoop counters). (Enters play with 3 counters. When those are gone, discard this card.)\nAction: Exhaust Surveillance Team and remove 1 snoop counter from it → remove 1 threat from a scheme.",
    es: "Usos (3 contadores de Escucha). (Entra en juego con 3 contadores. Cuando se acaben, descarta esta carta.)\nAcción: agota el Equipo de vigilancia y quítale 1 contador de Escucha → quita 1 de Amenaza de un Plan.",
  },
  "01065": {
    en: "+1 THW.\nWhen Played: Attach to an identity without a copy of Heroic Intuition attached.",
    es: "+1 INT.\nCuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Intuición heroica.",
  },
  "01066": {
    en: "When Played: Place 4 arrow counters here.\nResponse: After a minion enters play, remove 1 arrow counter from Hawkeye (this ally) → deal 2 damage to that minion.",
    es: "Cuando se juegue esta carta: coloca 4 contadores de Flechas sobre esta carta.\nRespuesta: después de que entre en juego un Esbirro, quítale 1 contador de Flechas a Ojo de Halcón (este Aliado) → inflige 2 de Daño a ese Esbirro.",
  },
  "01067": {
    en: "When Played: Each player draws 1 card.",
    es: "Cuando se juegue esta carta: cada jugador roba 1 carta.",
  },
  "01068": {
    en: "Action: Spend a [energy] resource → choose THW or ATK. Until the end of the phase, Vision (this ally) gets +2 to the chosen power. (Limit once per round.)",
    es: "Acción: gasta un recurso [energy] → elige entre INT o ATQ. Hasta el final de la fase, La Visión (este Aliado) recibe un +2 para el atributo elegido. (Límite de una vez por ronda.)",
  },
  "01074": {
    en: "+1 THW. +1 ATK.\nWhen Played: Attach to an ally without a copy of Inspired attached.",
    es: "+1 INT. +1 ATQ.\nCuando se juegue esta carta: vincula esta carta a un Aliado que no tenga ya vinculada una copia de Inspiración.",
  },
  "01075": {
    en: "Interrupt: When a card is revealed from the encounter deck, exhaust Black Widow (this ally) and spend a [mental] resource → cancel the effects of that card and discard it. Then, reveal another card from the encounter deck.",
    es: "Interrupción: cuando se muestre una carta del mazo de Encuentros, agota a la Viuda Negra (este Aliado) y gasta un recurso [mental] → anula los efectos de esa carta y descártala. Luego muestra otra carta del mazo de Encuentros.",
  },
  "01076": {
    en: "Toughness. (Give this character a tough status card when it enters play.)",
    es: 'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)',
  },
  "01081": {
    en: "+1 DEF.\nWhen Played: Attach to an identity without a copy of Armored Vest attached.",
    es: "+1 DEF.\nCuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Chaleco blindado.",
  },
  "01083": {
    en: "When Played: You may stun an enemy (give it a stunned status card).",
    es: 'Cuando se juegue esta carta: puedes aturdir a un enemigo (dale una carta de Estado "Aturdido").',
  },
  "01084": {
    en: "When Played: Choose one: remove 2 threat from a scheme, draw 3 cards, or deal 4 damage to an enemy. At the end of the round, if Nick Fury (this ally) is still in play, discard him.",
    es: "Cuando se juegue esta carta: elige una de estas opciones: quita 2 de Amenaza de un Plan, roba 3 cartas o inflige 4 de Daño a un enemigo. Al final de la ronda, si Nick Furia (este Aliado) aún sigue en juego, descártalo.",
  },
  "01094": {
    en: "(Remember to set Rhino's hit point dial to 14 hit points per player.)",
    es: "(Recuerda fijar el medidor de Vida del Rino en 14 de Vida por jugador.)",
  },
  "01095": {
    en: "When Revealed: Find the Breakin' & Takin' side scheme (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and reveal it. (Remember to set Rhino's hit point dial to 15 hit points per player.)",
    es: "Cuando se muestre esta carta: localiza el Plan secundario Arramblar con todo (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstralo. (Recuerda fijar el medidor de Vida del Rino en 15 de Vida por jugador.)",
  },
  "01096": {
    en: "Toughness. (Give this character a tough status card when it enters play.)\nWhen Revealed: Stun each hero (give each of them a stunned status card).",
    es: 'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)\nCuando se muestre esta carta: aturde a todos los Héroes (dales una carta de Estado "Aturdido").',
  },
  "01097b": {
    en: "Contents: Rhino (I) and Rhino (II). (Rhino (II) and Rhino (III) instead for expert mode.) Rhino and Standard encounter sets. One modular encounter set (recommended: Bomb Scare).\nSetup: Advance to stage 1B.",
    es: "Contenido: Rino (I) y Rino (II). (Rino (II) y Rino (III) para jugar en modo Experto.) Conjuntos de Encuentros normales y del Rino. Un conjunto de Encuentros modular (recomendado: Amenaza de bomba).\nPreparación: avanza a la etapa 1B.",
  },
  "01098": {
    en: "Attach to Rhino.\nForced Interrupt: When any amount of damage would be dealt to Rhino, place it here instead (Rhino keeps any tough status card he has). Then, if there is at least 5 damage here, discard Armored Rhino Suit.",
    es: 'Vincula esta carta al Rino.\nInterrupción obligada: cuando vaya a infligirse cualquier cantidad de Daño al Rino, en vez de eso coloca ese Daño sobre esta carta (si el Rino tiene una carta de Estado "Duro", la conserva). Luego, si hay al menos 5 de Daño sobre esta carta, descarta la Piel blindada del Rino.',
  },
  "01099": {
    en: "Attach to Rhino.\n[star] Forced Interrupt: When Rhino attacks, the attack gains overkill. (If this attack defeats an ally, deal the damage beyond its hit points to the identity of that ally's controller.) At the end of this attack, discard Charge.",
    es: "Vincula esta carta al Rino.\n[star] Interrupción obligada: cuando el Rino ataque, su ataque gana Brutalidad. (Si este ataque derrota a un Aliado, inflige el Daño sobrante al Superhéroe del jugador que controla ese Aliado.) Al final de este ataque, descarta la Embestida.",
  },
  "01101": {
    en: "Guard. (The engaged player cannot attack any villain.)",
    es: "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)",
  },
  "01102": {
    en: "Toughness. (Give this character a tough status card when it enters play.)",
    es: 'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)',
  },
  "01104": {
    en: "When Revealed: Rhino heals 4 damage. If no damage was healed this way, this card gains surge (deal yourself 1 facedown encounter card).",
    es: "Cuando se muestre esta carta: el Rino se cura 4 de Daño. Si no se cura Daño de este modo, esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).",
  },
  "01105": {
    en: "When Revealed: Toughen Rhino (give him a tough status card). If Rhino already has a tough status card, this card gains surge (deal yourself 1 facedown encounter card).",
    es: 'Cuando se muestre esta carta: dale al Rino una carta de Estado "Duro". Si el Rino ya tiene una carta de Estado "Duro", esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).',
  },
  "01106": {
    en: "When Revealed (Alter-Ego): This card gains surge (deal yourself 1 facedown encounter card).\nWhen Revealed (Hero): Rhino attacks you. If a character is damaged by this attack, stun that character (give it a stunned status card).",
    es: 'Cuando se muestre esta carta (Alter ego): esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).\nCuando se muestre esta carta (Héroe): el Rino te ataca. Si un personaje sufre Daño por este ataque, aturde a ese personaje (dale una carta de Estado "Aturdido").',
  },
  "01107": {
    en: "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)\n(Hazard Icon: During the villain phase, deal 1 additional encounter card in total, not 1 per player.)",
    es: "[star] Complicación 1[per_hero].\n(Icono de Riesgo: durante la fase del Villano, reparte 1 carta de Encuentro adicional en total, no 1 por jugador.)",
  },
  "01108": {
    en: "(Crisis Icon: Player cards cannot remove threat from the main scheme.)",
    es: "(Icono de Crisis: las cartas de jugador no pueden quitar Amenaza del Plan principal.)",
  },
  "01109": {
    en: "[star] Hinder 1[per_hero].\n(Acceleration Icon: During the Place Threat step of the villain phase, place 1 additional threat on the main scheme.)",
    es: "[star] Complicación 1[per_hero].\n(Icono de Aceleración: durante el paso de colocar Amenaza de la fase del Villano, coloca 1 de Amenaza adicional sobre el Plan principal.)",
  },
  "01111": {
    en: "When Revealed: If Bomb Scare is in play, assign X damage among heroes and allies, where X is the amount of threat on Bomb Scare. If Bomb Scare is not in play, this card gains surge (deal yourself 1 facedown encounter card).",
    es: "Cuando se muestre esta carta: si está en juego la Amenaza de bomba, reparte X de Daño entre Héroes y Aliados, siendo X la cantidad de Amenaza que haya sobre la Amenaza de bomba. Si la Amenaza de bomba no está en juego, esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).",
  },
  "01112": {
    en: "When Revealed: You are confused (give your identity a confused status card). If you are already confused, this card gains surge (deal yourself 1 facedown encounter card).",
    es: 'Cuando se muestre esta carta: quedas confundido (dale a tu Superhéroe una carta de Estado "Confundido"). Si ya estabas confundido, esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).',
  },
  "01114": {
    en: 'When Revealed: Find The "Immortal" Klaw (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and reveal it.\n[star] Forced Interrupt: When Klaw attacks, give him 1 additional boost card for this activation.',
    es: 'Cuando se muestre esta carta: localiza Klaw "el inmortal" (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstralo.\n[star] Interrupción obligada: cuando Klaw ataque, dale 1 carta de aumento adicional para esta activación.',
  },
  "01115": {
    en: "Toughness. (Give this character a tough status card when it enters play.)\n[star] Forced Interrupt: When Klaw attacks, give him 1 additional boost card for this activation.",
    es: 'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)\n[star] Interrupción obligada: cuando Klaw ataque, dale 1 carta de aumento adicional para esta activación.',
  },
  "01116": {
    en: "When Revealed: Discard cards from the encounter deck until a minion is discarded. Put that minion into play engaged with the first player.\n(If this scheme has at least 6[per_hero] threat on it, advance to stage 2A.)",
    es: "Cuando se muestre esta carta: descarta cartas del mazo de Encuentros hasta que se descarte un Esbirro. Pon en juego ese Esbirro enfrentado al jugador inicial.\n(Si este Plan tiene al menos 6[per_hero] de Amenaza, avanza a la etapa 2A.)",
  },
  "01116b": {
    en: "Contents: Klaw (I) and Klaw (II). (Klaw (II) and Klaw (III) instead for expert mode.) Klaw and Standard encounter sets. One modular encounter set (recommended: Masters of Evil).\nSetup: Find the Defense Network side scheme (search the encounter deck for it, then shuffle) and reveal it. Advance to stage 1B.",
    es: "Contenido: Klaw (I) y Klaw (II). (Klaw (II) y Klaw (III) para jugar en modo Experto.) Conjuntos de Encuentros normales y de Klaw. Un conjunto de Encuentros modular (recomendado: Señores del Mal).\nPreparación: localiza el Plan secundario Red de defensa (búscalo en el mazo de Encuentros y luego baraja) y muéstralo. Avanza a la etapa 1B.",
  },
  "01118": {
    en: "Attach to Klaw.\n[star] Forced Response: After Klaw attacks and damages a character, stun that character (give it a stunned status card).\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.",
    es: 'Vincula esta carta a Klaw.\n[star] Respuesta obligada: después de que Klaw ataque y cause Daño a un personaje, aturde a ese personaje (dale una carta de Estado "Aturdido").\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.',
  },
  "01119": {
    en: "Attach to Klaw.\nKlaw gains retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.",
    es: "Vincula esta carta a Klaw.\nKlaw gana Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.",
  },
  "01120": {
    en: "Guard. (The engaged player cannot attack any villain.)\nToughness. (Give this character a tough status card when it enters play.)",
    es: 'Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\nDureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)',
  },
  "01121": {
    en: "Surge. (When Revealed: Deal yourself 1 facedown encounter card.)\n[star] Boost: Put Weapons Runner into play engaged with you.",
    es: "Oleada. (Cuando se muestre esta carta: coge 1 carta de Encuentro boca abajo.)\n[star] Aumento: pon en juego al Traficante de armas enfrentado a ti.",
  },
  "01122": {
    en: "When Revealed (Alter-Ego): Discard 1 card at random from your hand.\nWhen Revealed (Hero): Klaw attacks you. If this attack deals damage, place 1 threat on the main scheme.",
    es: "Cuando se muestre esta carta (Alter ego): descarta 1 carta de tu mano al azar.\nCuando se muestre esta carta (Héroe): Klaw te ataca. Si este ataque inflige Daño, coloca 1 de Amenaza sobre el Plan principal.",
  },
  "01123": {
    en: "When Revealed: Choose to either spend [energy] [mental] [physical] resources or exhaust each character you control.\n[star] Boost: If this activation deals damage to you, exhaust your hero.",
    es: "Cuando se muestre esta carta: elige entre gastar recursos [energy] [mental] [physical] o bien agotar todos los personajes que controles.\n[star] Aumento: si esta activación te inflige Daño, agota a tu Héroe.",
  },
  "01124": {
    en: "When Revealed (Alter-Ego): Klaw heals 4 damage. If no damage was healed this way, this card gains surge (deal yourself 1 facedown encounter card).\nWhen Revealed (Hero): Take 2 damage. Klaw heals 2 damage.",
    es: "Cuando se muestre esta carta (Alter ego): Klaw se cura 4 de Daño. Si no se cura Daño de este modo, esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).\nCuando se muestre esta carta (Héroe): sufres 2 de Daño. Klaw se cura 2 de Daño.",
  },
  "01125": {
    en: "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
    es: "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  },
  "01126": {
    en: "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
    es: "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  },
  "01127": {
    en: "Klaw gets +10 hit points. (When this scheme is defeated, Klaw loses these hit points.)",
    es: "Klaw recibe +10 de Vida. (Cuando se derrote este Plan, Klaw pierde esta Vida adicional.)",
  },
  "01130": {
    en: "[star] Forced Interrupt: When Whirlwind attacks you, also resolve his attack against each other hero (each attack is separate and may have its own defender).\n[star] Boost: Deal 1 damage to each hero.",
    es: "[star] Interrupción obligada: cuando Torbellino te ataque, resuelve su ataque también contra todos los demás Héroes (cada ataque es independiente y puede tener su propio defensor).\n[star] Aumento: inflige 1 de Daño a cada Héroe.",
  },
  "01131": {
    en: "[star] Forced Response: After Tiger Shark attacks, toughen him (give him a tough status card).\n[star] Boost: Toughen the villain (give it a tough status card).",
    es: '[star] Respuesta obligada: después de que Tiburón Tigre ataque, dale una carta de Estado "Duro".\n[star] Aumento: dale al Villano una carta de Estado "Duro".',
  },
  "01133": {
    en: "When Revealed: Each Masters of Evil minion attacks the hero it is engaged with. If no attacks were made this way, find a Masters of Evil minion (search each game area where one could be, such as the encounter deck and discard pile, then shuffle) and put it into play engaged with you.",
    es: "Cuando se muestre esta carta: cada Esbirro Señores del Mal ataca al Héroe con el que esté enfrentado. Si no se efectúa ningún ataque de este modo, localiza un Esbirro Señores del Mal (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y ponlo en juego enfrentado a ti.",
  },
  "01134": {
    en: "[star] Forced Response: After Ultron attacks you, choose to either place 1 threat on the main scheme or put the top card of your deck into play facedown, engaged with you as a Drone minion.",
    es: "[star] Respuesta obligada: después de que Ultrón te ataque, elige entre colocar 1 de Amenaza sobre el Plan principal o bien poner en juego la primera carta de tu mazo boca abajo y enfrentada a ti como un Esbirro Dron.",
  },
  "01135": {
    en: "[star] Forced Interrupt: When Ultron attacks you, put the top card of your deck into play facedown, engaged with you as a Drone minion. Until the end of this attack, Ultron gets +1 ATK for each Drone minion engaged with you (even if another player defends).",
    es: "[star] Interrupción obligada: cuando Ultrón te ataque, pon en juego la primera carta de tu mazo boca abajo y enfrentada a ti como un Esbirro Dron. Hasta el final de este ataque, Ultrón recibe +1 ATQ por cada Esbirro Dron que esté enfrentado a ti (aunque defienda otro jugador).",
  },
  "01136": {
    en: "Each Drone minion gets +1 ATK and +1 hit point. Ultron cannot take damage while a Drone minion is in play.\nWhen Revealed: Find the Ultron's Imperative side scheme (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and reveal it.",
    es: "Cada Esbirro Dron recibe +1 ATQ y +1 de Vida. Ultrón no puede sufrir Daño mientras haya en juego un Esbirro Dron.\nCuando se muestre esta carta: localiza el Plan secundario La Directriz Ultrón (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstralo.",
  },
  "01137": {
    en: "When Revealed: Each player puts the top card of their deck into play facedown, engaged with them as a Drone minion.\n(If this scheme has at least 3[per_hero] threat on it, advance to stage 2A.)",
    es: "Cuando se muestre esta carta: cada jugador pone en juego la primera carta de su mazo boca abajo y enfrentada a él como un Esbirro Dron.\n(Si este Plan tiene al menos 3[per_hero] de Amenaza, avanza a la etapa 2A.)",
  },
  "01137b": {
    en: "Contents: Ultron (I) and Ultron (II). (Ultron (II) and Ultron (III) instead for expert mode.) Ultron and Standard encounter sets. One modular encounter set (recommended: Under Attack).\nSetup: Put the Ultron Drones environment into play. Shuffle the encounter deck. Advance to stage 1B.",
    es: "Contenido: Ultrón (I) y Ultrón (II). (Ultrón (II) y Ultrón (III) para jugar en modo Experto.) Conjuntos de Encuentros normales y de Ultrón. Un conjunto de Encuentros modular (recomendado: Civiles en peligro).\nPreparación: pon en juego la carta de Entorno Drones de Ultrón. Baraja el mazo de Encuentros. Avanza a la etapa 1B.",
  },
  "01140": {
    en: "Each facedown Drone minion engaged with a player has a base SCH of 1, a base ATK of 1, and a base hit points of 1.\nForced Response: After a facedown Drone minion is defeated, place that card in its owner's discard pile.",
    es: "Cada Esbirro Dron que esté enfrentado boca abajo a un jugador tiene un PLA básico de 1, un ATQ básico de 1 y una Vida básica de 1.\nRespuesta obligada: después de que un Esbirro Dron que esté boca abajo sea derrotado, coloca esa carta en la pila de descartes de su propietario.",
  },
  "01143": {
    en: "Guard. (The engaged player cannot attack any villain.)\nForced Interrupt: When Advanced Ultron Drone is defeated, the engaged player puts the top card of their deck into play facedown, engaged with them as a Drone minion.",
    es: "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\nInterrupción obligada: cuando el Dron avanzado de Ultrón sea derrotado, el jugador al que estaba enfrentado pone en juego la primera carta de su mazo boca abajo y enfrentada a él como un Esbirro Dron.",
  },
  "01144a": {
    en: "When Revealed: Each player puts the top card of their deck into play facedown, engaged with them as a Drone minion.\n[star] Boost: Choose to either spend a [energy] resource or put the top card of your deck into play facedown, engaged with you as a Drone minion.",
    es: "Cuando se muestre esta carta: cada jugador pone en juego la primera carta de su mazo boca abajo y enfrentada a él como un Esbirro Dron.\n[star] Aumento: elige entre gastar un recurso [energy] o bien poner en juego la primera carta de tu mazo boca abajo y enfrentada a ti como un Esbirro Dron.",
  },
  "01144b": {
    en: "When Revealed: Each player puts the top card of their deck into play facedown, engaged with them as a Drone minion.\n[star] Boost: Choose to either spend a [mental] resource or put the top card of your deck into play facedown, engaged with you as a Drone minion.",
    es: "Cuando se muestre esta carta: cada jugador pone en juego la primera carta de su mazo boca abajo y enfrentada a él como un Esbirro Dron.\n[star] Aumento: elige entre gastar un recurso [mental] o bien poner en juego la primera carta de tu mazo boca abajo y enfrentada a ti como un Esbirro Dron.",
  },
  "01144c": {
    en: "When Revealed: Each player puts the top card of their deck into play facedown, engaged with them as a Drone minion.\n[star] Boost: Choose to either spend a [physical] resource or put the top card of your deck into play facedown, engaged with you as a Drone minion.",
    es: "Cuando se muestre esta carta: cada jugador pone en juego la primera carta de su mazo boca abajo y enfrentada a él como un Esbirro Dron.\n[star] Aumento: elige entre gastar un recurso [physical] o bien poner en juego la primera carta de tu mazo boca abajo y enfrentada a ti como un Esbirro Dron.",
  },
  "01145": {
    en: "When Revealed (Alter-Ego): Ultron schemes. Discard the top card of your deck for each threat placed this way.\nWhen Revealed (Hero): Ultron attacks you. Discard the top card of your deck for each damage dealt by this attack.",
    es: "Cuando se muestre esta carta (Alter ego): Ultrón ejecuta el Plan. Descarta tantas cartas de la parte superior de tu mazo como la cantidad de Amenaza que se coloque de este modo.\nCuando se muestre esta carta (Héroe): Ultrón te ataca. Descarta tantas cartas de la parte superior de tu mazo como la cantidad de Daño que inflija este ataque.",
  },
  "01146": {
    en: "When Revealed: Ultron heals 2 damage for each Drone minion engaged with you. If no damage was healed this way, this card gains surge (deal yourself 1 facedown encounter card).\n[star] Boost: Ultron heals 1 damage for each Drone minion engaged with you.",
    es: "Cuando se muestre esta carta: Ultrón se cura 2 de Daño por cada Esbirro Dron que esté enfrentado a ti. Si no se cura Daño de este modo, esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).\n[star] Aumento: Ultrón se cura 1 de Daño por cada Esbirro Dron que esté enfrentado a ti.",
  },
  "01147": {
    en: "When Revealed: Each Drone minion engaged with your hero attacks. If no attacks were made this way, put the top card of your deck into play facedown, engaged with you as a Drone minion.",
    es: "Cuando se muestre esta carta: cada Esbirro Dron que esté enfrentado a tu Héroe ataca. Si no se efectúa ningún ataque de este modo, pon en juego la primera carta de tu mazo boca abajo y enfrentada a ti como un Esbirro Dron.",
  },
  "01148": {
    en: "When Revealed: Each player puts the top card of their deck into play facedown, engaged with them as a Drone minion. Place 1 threat here for each Drone minion in play.",
    es: "Cuando se muestre esta carta: cada jugador pone en juego la primera carta de su mazo boca abajo y enfrentada a él como un Esbirro Dron. Coloca 1 de Amenaza sobre esta carta por cada Esbirro Dron que haya en juego.",
  },
  "01152": {
    en: "Attach to the villain.\nForced Response: After the villain takes damage, toughen it (give it a tough status card).\nHero Action: Exhaust your hero and spend [physical] [physical] resources → discard this card.",
    es: 'Vincula esta carta al Villano.\nRespuesta obligada: después de que el Villano sufra Daño, dale una carta de Estado "Duro".\nAcción de Héroe: agota tu Héroe y gasta recursos [physical] [physical] → descarta esta carta.',
  },
  "01153": {
    en: "Attach to the villain.\nThe villain gains retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\nHero Action: Exhaust your hero and spend [energy] [energy] resources → discard this card.",
    es: "Vincula esta carta al Villano.\nEl Villano gana Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\nAcción de Héroe: agota tu Héroe y gasta recursos [energy] [energy] → descarta esta carta.",
  },
  "01155": {
    en: "Give to the T'Challa player.\nYou may flip to alter-ego form. Choose:\n• Exhaust T'Challa → remove Affairs of State from the game.\n• Choose and discard a Black Panther upgrade you control. Discard this card.",
    es: "Dale esta carta al jugador que lleva a T'Challa.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a T'Challa → retira del juego Asuntos de estado.\n• Elige y descarta una Mejora Pantera Negra que controles. Descarta esta carta.",
  },
  "01157": {
    en: "Killmonger cannot take damage from Black Panther upgrades.\n(Black Panther's nemesis minion.)",
    es: "Killmonger no puede sufrir Daño causado por Mejoras Pantera Negra.\n(Esbirro archienemigo de Pantera Negra.)",
  },
  "01158": {
    en: "Surge.\nWhen Revealed: Toughen the villain and each minion engaged with you (give each of them a tough status card).\n[star] Boost: Toughen the villain (give it a tough status card).",
    es: 'Oleada.\nCuando se muestre esta carta: dales una carta de Estado "Duro" al Villano y a todos los Esbirros que estén enfrentados a ti.\n[star] Aumento: dale al Villano una carta de Estado "Duro".',
  },
  "01160": {
    en: "Give to the Jennifer Walters player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Jennifer Walters → remove Legal Work from the game.\n• Give the main scheme 1 acceleration token. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Jennifer Walters.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Jennifer Walters → retira del juego Trabajo jurídico.\n• Asigna 1 ficha de Aceleración al Plan principal. Descarta esta carta.",
  },
  "01161": {
    en: "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
    es: "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  },
  "01162": {
    en: "X is equal to Titania's remaining hit points.\n(She-Hulk's nemesis minion.)",
    es: "X es igual a la Vida restante de Titania.\n(Esbirro archienemigo de Hulka.)",
  },
  "01163": {
    en: "Attach to the minion with the highest printed hit points. If there are no minions in play, this card gains surge.\nAttached minion gets +3 hit points.",
    es: "Vincula esta carta al Esbirro que tenga el valor impreso más alto de Vida. Si no hay Esbirros en juego, esta carta gana Oleada.\nEl Esbirro vinculado recibe +3 de Vida.",
  },
  "01165": {
    en: "Give to the Peter Parker player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Peter Parker → remove Eviction Notice from the game.\n• Discard 1 card at random from your hand. This card gains surge. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Peter Parker.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Peter Parker → retira del juego Aviso de desahucio.\n• Descarta 1 carta de tu mano al azar. Esta carta gana Oleada. Descarta esta carta.",
  },
  "01166": {
    en: "When Revealed: Each player places a random card from their hand facedown here.\nWhen Defeated: Return each facedown card here to its owner's hand.",
    es: "Cuando se muestre esta carta: cada jugador coloca aquí boca abajo una carta al azar de su mano.\nCuando se derrote esta carta: devuelve cada carta boca abajo de aquí a la mano de su propietario.",
  },
  "01167": {
    en: "Quickstrike. (After this minion engages a player in hero form, it attacks that player.)\n(Spider-Man's nemesis minion.)",
    es: "Ataque veloz. (Después de que este Esbirro se enfrente a un jugador con la identidad de Héroe, lo ataca.)\n(Esbirro archienemigo de Spiderman.)",
  },
  "01168": {
    en: "When Revealed: Stun your hero (give it a stunned status card). If Vulture is in play, this card gains surge.\n[star] Boost: If this activation deals damage to a friendly character, stun that character (give it a stunned status card).",
    es: 'Cuando se muestre esta carta: aturde a tu Héroe (dale una carta de Estado "Aturdido"). Si el Buitre está en juego, esta carta gana Oleada.\n[star] Aumento: si esta activación inflige Daño a un personaje amigo, aturde a ese personaje (dale una carta de Estado "Aturdido").',
  },
  "01170": {
    en: "Give to the Tony Stark player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Tony Stark → remove Business Problems from the game.\n• Exhaust each upgrade you control. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Tony Stark.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Tony Stark → retira del juego Problemas de negocios.\n• Agota todas las Mejoras que controles. Descarta esta carta.",
  },
  "01171": {
    en: "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
    es: "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  },
  "01172": {
    en: "Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\n(Iron Man's nemesis minion.)",
    es: "Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\n(Esbirro archienemigo de Iron Man.)",
  },
  "01175": {
    en: "Give to the Carol Danvers player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Carol Danvers → remove Family Emergency from the game.\n• You are stunned. This card gains surge. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Carol Danvers.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Carol Danvers → retira del juego Emergencia familiar.\n• Quedas aturdido. Esta carta gana Oleada. Descarta esta carta.",
  },
  "01176": {
    en: "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
    es: "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  },
  "01177": {
    en: "[star] Forced Response: After Yon-Rogg attacks, place 1 threat on The Psyche-Magnitron.\n(Captain Marvel's nemesis minion.)",
    es: "[star] Respuesta obligada: después de que Yon-Rogg ataque, coloca 1 de Amenaza sobre El psicomagnetrón.\n(Esbirro archienemigo de la Capitana Marvel.)",
  },
  "01178": {
    en: "Surge.\nWhen Revealed: Place 1 threat on the main scheme.\n[star] Boost: If the villain is making an undefended attack, place 1 threat on the main scheme.",
    es: "Oleada.\nCuando se muestre esta carta: coloca 1 de Amenaza sobre el Plan principal.\n[star] Aumento: si el Villano está efectuando un ataque no defendido, coloca 1 de Amenaza sobre el Plan principal.",
  },
  "01180": {
    en: "When Revealed: If Madame Hydra is not in play, find her and put her into play engaged with you. Place 2 additional threat here for each Hydra enemy in play.",
    es: "Cuando se muestre esta carta: si Madame Hydra no está en juego, localízala y ponla en juego enfrentada a ti. Coloca 2 de Amenaza adicional sobre esta carta por cada enemigo Hydra que haya en juego.",
  },
  "01182": {
    en: "Guard. (The engaged player cannot attack any villain.)\nWhen Defeated: Deal the engaged player an encounter card.",
    es: "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\nCuando se derrote esta carta: reparte una carta de Encuentro al jugador enfrentado.",
  },
  "01183": {
    en: "When Revealed: If M.O.D.O.K. is not in play, find him (search each game area where he could be, such as the encounter deck and discard pile, then shuffle) and put him into play engaged with you.",
    es: "Cuando se muestre esta carta: si MODOK no está en juego, localízalo (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y ponlo en juego enfrentado a ti.",
  },
  "01184": {
    en: "Retaliate 2. (After this character is attacked, deal 2 damage to the attacker.)",
    es: "Represalia 2. (Después de que se ataque a este personaje, inflige 2 de Daño al atacante.)",
  },
  "01185": {
    en: "Surge. (When Revealed: Deal yourself 1 facedown encounter card.)\nAttach to the minion with the highest printed hit points and without another Biomechanical Upgrades attached.\nForced Interrupt: When attached minion would be defeated, heal all damage from it instead, then discard this card.",
    es: "Oleada. (Cuando se muestre esta carta: coge 1 carta de Encuentro boca abajo.)\nVincula esta carta al Esbirro que tenga el valor impreso más alto de Vida y que no tenga ya vinculada otra carta de Mejoras biomecánicas.\nInterrupción obligada: cuando el Esbirro vinculado vaya a ser derrotado, en vez de eso cúrale todo el Daño y luego descarta esta carta.",
  },
  "01187": {
    en: "When Revealed (Alter-Ego): This card gains surge (deal yourself 1 facedown encounter card).\nWhen Revealed (Hero): The villain attacks you.",
    es: "Cuando se muestre esta carta (Alter ego): esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).\nCuando se muestre esta carta (Héroe): el Villano te ataca.",
  },
  "01188": {
    en: "When Revealed: Discard an upgrade or support you control. If no cards were discarded this way, this card gains surge (deal yourself 1 facedown encounter card).",
    es: "Cuando se muestre esta carta: descarta una Mejora o Apoyo que controles. Si no se descarta ninguna carta de este modo, esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).",
  },
  "01189": {
    en: "When Revealed (Alter-Ego): This card gains surge (deal yourself 1 facedown encounter card).\nWhen Revealed (Hero): The villain and each minion engaged with you attacks you.",
    es: "Cuando se muestre esta carta (Alter ego): esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).\nCuando se muestre esta carta (Héroe): el Villano y todos los Esbirros que estén enfrentados a ti te atacan.",
  },
  "01190": {
    en: "When Revealed: Reveal your set-aside nemesis minion and put it into play engaged with you. Reveal your set-aside nemesis side scheme and put it into play. Shuffle the rest of your set-aside nemesis encounter set into the encounter deck. If your nemesis minion does not enter the game this way, this card gains surge.",
    es: "Cuando se muestre esta carta: muestra tu Esbirro Archienemigo apartado y ponlo en juego enfrentado a ti. Muestra tu Plan secundario de Archienemigo apartado y ponlo en juego. Baraja el resto de tu conjunto de Encuentros de Archienemigo apartado en el mazo de Encuentros. Si tu Esbirro Archienemigo no entra en juego de este modo, esta carta gana Oleada.",
  },
  "01191": {
    en: "Surge. (When Revealed: Deal yourself 1 facedown encounter card.)\nWhen Revealed: Exhaust your identity card.",
    es: "Oleada. (Cuando se muestre esta carta: coge 1 carta de Encuentro boca abajo.)\nCuando se muestre esta carta: agota tu carta de Superhéroe.",
  },
  "01193": {
    en: "Surge. (When Revealed: Deal yourself 1 facedown encounter card.)\nWhen Revealed: Reveal the top card of the encounter deck.",
    es: "Oleada. (Cuando se muestre esta carta: coge 1 carta de Encuentro boca abajo.)\nCuando se muestre esta carta: muestra la primera carta del mazo de Encuentros.",
  },
  "02001a": {
    en: "[star] Forced Interrupt: When Norman Osborn would attack, place 1 infamy counter on Criminal Enterprise instead (if he is stunned, remove that status card instead).\nForced Interrupt: When Norman Osborn would take any amount of damage, remove that many infamy counters from Criminal Enterprise instead.",
    es: "[star] Interrupción obligada: cuando Norman Osborn vaya a atacar, en vez de eso coloca 1 contador de Infamia sobre Empresa criminal (si está aturdido, retira esa carta de Estado en su lugar).\nInterrupción obligada: cuando Norman Osborn vaya a sufrir Daño, en vez de eso quita esa cantidad de contadores de Infamia de Empresa criminal.",
  },
  "02002a": {
    en: "[star] Forced Interrupt: When Norman Osborn would attack, place 2 infamy counters on Criminal Enterprise instead (if he is stunned, remove that status card instead).\nForced Interrupt: When Norman Osborn would take any amount of damage, remove that many infamy counters from Criminal Enterprise instead.",
    es: "[star] Interrupción obligada: cuando Norman Osborn vaya a atacar, en vez de eso coloca 2 contadores de Infamia sobre Empresa criminal (si está aturdido, retira esa carta de Estado en su lugar).\nInterrupción obligada: cuando Norman Osborn vaya a sufrir Daño, en vez de eso quita esa cantidad de contadores de Infamia de Empresa criminal.",
  },
  "02002b": {
    en: "When Revealed: Deal 4 indirect damage to each player.\n[star] Forced Interrupt: When Green Goblin would scheme, remove 1 madness counter from State of Madness instead.",
    es: "Cuando se muestre esta carta: inflige 4 de Daño indirecto a cada jugador.\n[star] Interrupción obligada: cuando el Duende Verde vaya a ejecutar el Plan, en vez de eso quita 1 contador de Locura de Estado de locura.",
  },
  "02003a": {
    en: "[star] Forced Interrupt: When Norman Osborn would attack, place 3 infamy counters on Criminal Enterprise instead (if he is stunned, remove that status card instead).\nForced Interrupt: When Norman Osborn would take any amount of damage, remove that many infamy counters from Criminal Enterprise instead.",
    es: "[star] Interrupción obligada: cuando Norman Osborn vaya a atacar, en vez de eso coloca 3 contadores de Infamia sobre Empresa criminal (si está aturdido, retira esa carta de Estado en su lugar).\nInterrupción obligada: cuando Norman Osborn vaya a sufrir Daño, en vez de eso quita esa cantidad de contadores de Infamia de Empresa criminal.",
  },
  "02003b": {
    en: "When Revealed: Deal 4 damage to each player (this is not indirect damage).\n[star] Forced Interrupt: When Green Goblin would scheme, remove 2 madness counters from State of Madness instead.",
    es: "Cuando se muestre esta carta: inflige 4 de Daño a cada jugador (este Daño no es indirecto).\n[star] Interrupción obligada: cuando el Duende Verde vaya a ejecutar el Plan, en vez de eso quita 2 contadores de Locura de Estado de locura.",
  },
  "02004a": {
    en: "Contents: Norman Osborn (I) and Norman Osborn (II). (Norman Osborn (II) and Norman Osborn (III) instead for expert mode.) Risky Business and Standard encounter sets. One modular encounter set (recommended: Goblin Gimmicks).\nSetup: Put the Criminal Enterprise environment into play. Shuffle the encounter deck. Advance to stage 1B.",
    es: "Contenido: Norman Osborn (I) y Norman Osborn (II). (Norman Osborn (II) y Norman Osborn (III) para jugar en modo Experto.) Conjuntos de Encuentros normales y de Negocios arriesgados. Un conjunto de Encuentros modular (recomendado: Trucos de duende).\nPreparación: pon en juego la carta de Entorno Empresa criminal. Baraja el mazo de Encuentros. Avanza a la etapa 1B.",
  },
  "02006a": {
    en: "Criminal Enterprise enters play with 2[per_hero] infamy counters on it. If there are no infamy counters here, flip Norman Osborn and Criminal Enterprise.",
    es: "Empresa criminal entra en juego con 2[per_hero] contadores de Infamia. Si no hay contadores de Infamia sobre esta carta, dales la vuelta a Norman Osborn y a Empresa criminal.",
  },
  "02006b": {
    en: "State of Madness enters play with 2[per_hero] madness counters on it. If there are no madness counters here, flip Green Goblin and State of Madness. (If this happens while Green Goblin is attacking, Norman Osborn finishes that attack with 0 ATK plus the boost icons.)",
    es: "Estado de locura entra en juego con 2[per_hero] contadores de Locura. Si no hay contadores de Locura sobre esta carta, dales la vuelta al Duende Verde y a Estado de locura. (Si esto ocurre durante un ataque del Duende Verde, Norman Osborn termina ese ataque con 0 de ATQ más los iconos de Aumento.)",
  },
  "02008": {
    en: "Guard. (The engaged player cannot attack any villain.)\n[star] Boost: Place 1 infamy counter on Criminal Enterprise. If you cannot, remove 1 madness counter from State of Madness.",
    es: "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\n[star] Aumento: coloca 1 contador de Infamia sobre Empresa criminal. Si no puedes hacerlo, quita 1 contador de Locura de Estado de locura.",
  },
  "02013": {
    en: "When Revealed (Green Goblin): Green Goblin attacks the hero with the fewest remaining hit points. If no attack was made this way, this card gains surge.\nWhen Revealed (Norman Osborn): Discard the top card of your deck for each infamy counter on Criminal Enterprise.",
    es: "Cuando se muestre esta carta (Duende Verde): el Duende Verde ataca al Héroe que tenga menos Vida restante. Si no se produce ningún ataque de este modo, esta carta gana Oleada.\nCuando se muestre esta carta (Norman Osborn): descarta tantas cartas de la parte superior de tu mazo como el número de contadores de Infamia que haya sobre Empresa criminal.",
  },
  "02014": {
    en: "[star] Forced Response: After Green Goblin attacks and damages you, place 1 threat on the main scheme.",
    es: "[star] Respuesta obligada: después de que el Duende Verde ataque y te inflija Daño, coloca 1 de Amenaza sobre el Plan principal.",
  },
  "02017a": {
    en: "Contents: Green Goblin (I) and Green Goblin (II). (Green Goblin (II) and Green Goblin (III) instead for expert mode.) Mutagen Formula and Standard encounter sets. One modular encounter set (recommended: Goblin Gimmicks).\nSetup: Put a Goblin Thrall minion into play engaged with each player. Shuffle the encounter deck. Advance to stage 1B.",
    es: "Contenido: Duende Verde (I) y Duende Verde (II). (Duende Verde (II) y Duende Verde (III) para jugar en modo Experto.) Conjuntos de Encuentros normales y de La fórmula mutagénica. Un conjunto de Encuentros modular (recomendado: Trucos de duende).\nPreparación: pon en juego un Esbirro Esclavo duende enfrentado a cada jugador. Baraja el mazo de Encuentros. Avanza a la etapa 1B.",
  },
  "02024": {
    en: "Guard. (The engaged player cannot attack any villain.)\n[star] Boost: Put Goblin Thrall into play engaged with you.",
    es: "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\n[star] Aumento: pon en juego al Esclavo duende enfrentado a ti.",
  },
  "02025": {
    en: "When Revealed: You are stunned (give your identity a stunned status card). If you were already stunned, take 2 damage.\n[star] Boost: After this activation ends, shuffle this card into the encounter deck.",
    es: 'Cuando se muestre esta carta: quedas aturdido (dale a tu Superhéroe una carta de Estado "Aturdido"). Si ya estabas aturdido, sufres 2 de Daño.\n[star] Aumento: después de que termine esta activación, devuelve esta carta al mazo de Encuentros y barájalo.',
  },
  "02027": {
    en: "Each Goblin enemy (including Green Goblin) gets +1 ATK.\n[star] Boost: Put Goblin Nation into play.",
    es: "Todos los enemigos Duende (incluido el Duende Verde) reciben +1 ATQ.\n[star] Aumento: pon en juego Nación duende.",
  },
  "02028": {
    en: "When Defeated: In player order, each player must discard 2 cards from the encounter deck and put each Goblin minion they discarded this way into play engaged with them.",
    es: "Cuando se derrote esta carta: siguiendo el orden de jugadores, cada jugador debe descartar 2 cartas del mazo de Encuentros y poner en juego enfrentados a él todos los Esbirros Duende que haya descartado de este modo.",
  },
  "02030": {
    en: "When Revealed: Green Goblin attacks you. If you are in alter-ego form, do not give the villain a boost card for this activation.\n[star] Boost: This card gets +1 boost icon ([boost]) if at least one Goblin minion is engaged with you.",
    es: "Cuando se muestre esta carta: el Duende Verde te ataca. Si tienes adoptada la forma de tu Alter ego, no des al Villano una carta de aumento para esta activación.\n[star] Aumento: esta carta recibe +1 icono de Aumento ([boost]) si hay al menos un Esbirro Duende enfrentado a ti.",
  },
  "02031": {
    en: "When Revealed (Alter-Ego): Green Goblin schemes. If at least 3 threat was placed by this activation, this card gains surge.\nWhen Revealed (Hero): Green Goblin attacks you. If at least 3 damage was dealt by this activation, this card gains surge.",
    es: "Cuando se muestre esta carta (Alter ego): el Duende Verde ejecuta el Plan. Si se han colocado al menos 3 de Amenaza con esta activación, esta carta gana Oleada.\nCuando se muestre esta carta (Héroe): el Duende Verde te ataca. Si se han infligido al menos 3 de Daño con esta activación, esta carta gana Oleada.",
  },
  "02035": {
    en: "When Revealed: Choose to either spend 2 resources of any type or give the villain 1 facedown boost card.\n[star] Boost: Give the villain 1 additional boost card for this activation.",
    es: "Cuando se muestre esta carta: elige entre gastar 2 recursos de cualquier tipo o darle al Villano 1 carta de aumento boca abajo.\n[star] Aumento: dale al Villano 1 carta de aumento adicional para esta activación.",
  },
  "02038": {
    en: "Quickstrike. (After this minion engages a player in hero form, it attacks that player.)\n[star] Forced Response: After Scorpion attacks and damages a character, stun that character (give it a stunned status card).",
    es: 'Ataque veloz. (Después de que este Esbirro se enfrente a un jugador con la identidad de Héroe, lo ataca.)\n[star] Respuesta obligada: después de que el Escorpión ataque y cause Daño a un personaje, aturde a ese personaje (dale una carta de Estado "Aturdido").',
  },
  "02040": {
    en: "When Revealed: Scorpion attacks your hero. If no attack was made this way, you are stunned (give your identity a stunned status card).\n[star] Boost: You are stunned.",
    es: 'Cuando se muestre esta carta: el Escorpión ataca a tu Héroe. Si no se efectúa ningún ataque de este modo, quedas aturdido (dale a tu Superhéroe una carta de Estado "Aturdido").\n[star] Aumento: quedas aturdido.',
  },
  "02046": {
    en: "When Revealed: Each player must choose to either spend [mental] [physical] resources or place 2 threat here.",
    es: "Cuando se muestre esta carta: cada jugador debe elegir entre gastar recursos [mental] [physical] o bien colocar 2 de Amenaza sobre esta carta.",
  },
  "02049": {
    en: 'Attach to your identity card.\nResolve each "When Revealed" ability that you reveal 1 additional time (a new villain stage is not revealed by you).\nAlter-Ego Action: Spend a [mental] resource → discard this card.',
    es: 'Vincula esta carta a tu carta de Superhéroe.\nResuelve 1 vez adicional cada capacidad de "Cuando se muestre esta carta" que muestres (una nueva etapa del Villano no la muestras tú).\nAcción de Alter ego: gasta un recurso [mental] → descarta esta carta.',
  },
  "03001b": {
    en: "Living Legend — Reduce the cost of the first ally played each round by 1 (no effect if an ally was already played this round).\nSetup: Search your deck and discard pile for the Captain America's Shield upgrade and add it to your hand. (Shuffle.)",
    es: "Leyenda viviente — Reduce en 1 el coste del primer Aliado que se juegue en cada ronda (no tiene efecto si ya se ha jugado un Aliado en esta ronda).\nPreparación: busca en tu mazo y tu pila de descartes la Mejora Escudo del Capitán América y añádela a tu mano. (Baraja el mazo.)",
  },
  "03002": {
    en: "When Played: You may remove 2 threat from a scheme.",
    es: "Cuando se juegue esta carta: puedes quitar 2 de Amenaza de un Plan.",
  },
  "03004": {
    en: "Hero Action (attack): Deal 6 damage to an enemy. If you paid any [physical] for this card, stun that enemy (give it a stunned status card).",
    es: 'Acción de Héroe (ataque): inflige 6 de Daño a un enemigo. Si has pagado el coste de esta carta usando al menos 1 [physical], aturde a ese enemigo (dale una carta de Estado "Aturdido").',
  },
  "03009": {
    en: "+1 DEF.\nRestricted. (Max 2 restricted cards per character.)\nCaptain America gains retaliate 1. (After he is attacked, deal 1 damage to the attacker.)",
    es: "+1 DEF.\nRestringida. (Máximo de 2 cartas Restringidas por personaje.)\nEl Capitán América gana Represalia 1. (Después de que se le ataque, inflige 1 de Daño al atacante.)",
  },
  "03011": {
    en: "When Played: You may look at the top 3 cards of the encounter deck. For each treachery looked at this way, remove 1 threat from a scheme.",
    es: "Cuando se juegue esta carta: puedes mirar las 3 primeras cartas del mazo de Encuentros. Por cada carta de Perfidia que mires de este modo, quita 1 de Amenaza de un Plan.",
  },
  "03013": {
    en: "When Played: You may deal 1 damage to each enemy.",
    es: "Cuando se juegue esta carta: puedes infligir 1 de Daño a cada enemigo.",
  },
  "03014": {
    en: "[star] As an additional cost for Wonder Man (this ally) to attack, you must discard 1 card from your hand.",
    es: "[star] Como coste adicional para que el Hombre Maravilla (este Aliado) ataque, debes descartar 1 carta de tu mano.",
  },
  "03019": {
    en: "Response: After your turn begins, place 1 time counter here.\nAction: Put an Avenger ally from your hand into play with printed cost equal to or less than the number of time counters here. Then, discard Quinjet.",
    es: "Respuesta: después de que empiece tu turno, coloca 1 contador de Tiempo sobre esta carta.\nAcción: pon en juego desde tu mano un Aliado Vengador cuyo coste impreso sea igual o inferior al número de contadores de Tiempo que haya sobre esta carta. Luego descarta el Quinjet.",
  },
  "03025": {
    en: "Prerequisite (Avenger).\nWhen Played: Attach to a friendly character without a copy of Honorary Avenger attached.\nAttached character gets +1 hit point and gains the Avenger trait.",
    es: "Requiere (Vengador).\nCuando se juegue esta carta: vincula esta carta a un personaje amigo que no tenga ya una copia vinculada.\nEl personaje vinculado recibe +1 de Vida y gana el rasgo Vengador.",
  },
  "03026": {
    en: "Give to the Steve Rogers player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Steve Rogers → remove Man Out of Time from the game.\n• Discard half of the cards in your hand, rounded down. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Steve Rogers.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Steve Rogers → retira del juego El hombre fuera del tiempo.\n• Descarta la mitad de tu mano (redondeando hacia abajo). Descarta esta carta.",
  },
  "03028": {
    en: "Quickstrike. (After this minion engages a player in hero form, it attacks that player.)\nWhile Baron Zemo is engaged with you, you cannot thwart.\n(Captain America's nemesis minion.)",
    es: "Ataque veloz. (Después de que este Esbirro se enfrente a un jugador con la identidad de Héroe, lo ataca.)\nMientras el Barón Zemo esté enfrentado a ti, no puedes intervenir.\n(Esbirro archienemigo del Capitán América.)",
  },
  "03029": {
    en: "Guard. (The engaged player cannot attack any villain.)\nWhen Defeated: Deal the engaged player an encounter card.",
    es: "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\nCuando se derrote esta carta: reparte una carta de Encuentro al jugador enfrentado.",
  },
  "03030": {
    en: "When Revealed: Each Hydra minion engaged with a hero attacks that hero. Each player who was not attacked this way finds a Hydra minion (search each game area where one could be, such as the encounter deck and discard pile, then shuffle) and puts it into play engaged with them.",
    es: "Cuando se muestre esta carta: cada Esbirro Hydra que esté enfrentado a un Héroe ataca a ese Héroe. Cada jugador que no sea atacado de este modo localiza un Esbirro Hydra (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y lo pone en juego enfrentado a él.",
  },
  "03031": {
    en: "+2 ATK.\nWhen Played: Attach to an ally without a copy of Enraged attached.\n[star] Attached ally takes +1 consequential damage after it attacks.",
    es: "+2 ATQ.\nCuando se juegue esta carta: vincula esta carta a un Aliado que no tenga ya vinculada una copia de Enfurecido.\n[star] El Aliado vinculado sufre +1 de Daño derivado después de atacar.",
  },
  "03032": {
    en: "When Played: Attach to a side scheme without a copy of Followed attached.\nInterrupt: When attached scheme is defeated, deal 4 damage to an enemy.",
    es: "Cuando se juegue esta carta: vincula esta carta a un Plan secundario que no tenga ya vinculada una copia de Seguimiento.\nInterrupción: cuando se derrote el Plan vinculado, inflige 4 de Daño a un enemigo.",
  },
  "03034": {
    en: "Uses (3 mental counters). (Enters play with 3 counters. When those are gone, discard this card.)\nHero Resource: Exhaust Enhanced Awareness and remove 1 mental counter from it → generate a [mental] resource.",
    es: "Usos (3 contadores Mentales). (Entra en juego con 3 contadores. Cuando se acaben, descarta esta carta.)\nRecurso de Héroe: agota la Consciencia mejorada y quítale 1 contador Mental → genera un recurso [mental].",
  },
  "04001a": {
    en: "Quick Draw — Action: Exhaust Hawkeye → ready Hawkeye's Bow.",
    es: "Desenfundado rápido — Acción: agota a Ojo de Halcón → prepara el Arco de Ojo de Halcón.",
  },
  "04001b": {
    en: "Weapon of Choice — Action: Spend 1 resource of any type → search your deck and discard pile for Hawkeye's Bow and add it to your hand. (Shuffle.) (Limit once per phase.)",
    es: "Arma predilecta — Acción: gasta 1 recurso de cualquier tipo → busca el Arco de Ojo de Halcón en tu mazo y tu pila de descartes y añádelo a tu mano. (Baraja el mazo.) (Límite de una vez por fase.)",
  },
  "04002": {
    en: "+1 ATK.\nRestricted. (Max 2 restricted cards per character.)\nEach of your Arrow attacks gains ranged. (Ranged attacks ignore guard and retaliate.)",
    es: "+1 ATQ.\nRestringida. (Máximo de 2 cartas Restringidas por personaje.)\nTodos tus ataques de FLECHA ganan A distancia. (Los ataques A distancia ignoran Guardia y Represalia.)",
  },
  "04003": {
    en: "You may play Arrow events attached to this card as if they were in your hand.\nHero Action: Exhaust Hawkeye's Quiver → search the top 5 cards of your deck for an Arrow event and attach it faceup to this card. (Shuffle.)",
    es: "Puedes jugar Eventos FLECHA vinculados a esta carta como si estuvieran en tu mano.\nAcción de Héroe: agota el Carcaj de Ojo de Halcón → busca un Evento FLECHA entre las 5 primeras cartas de tu mazo y vincúlalo a esta carta boca arriba. (Baraja el mazo.)",
  },
  "04004": {
    en: "Interrupt: When the villain initiates an attack against you, spend 1 resource of any type and return Mockingbird (this ally) to your hand → prevent all damage from this attack.",
    es: "Interrupción: cuando el Villano inicie un ataque contra ti, gasta 1 recurso de cualquier tipo y devuelve a Pájaro Burlón (este Aliado) a tu mano → evita todo el Daño de este ataque.",
  },
  "04005": {
    en: "Hero Action (attack): Exhaust Hawkeye's Bow → confuse an enemy (give it a confused status card) and deal 3 damage to it (5 damage instead if it is already confused).",
    es: 'Acción de Héroe (ataque): agota el Arco de Ojo de Halcón → confunde a un enemigo (dale una carta de Estado "Confundido") e inflígele 3 de Daño (5 de Daño si ya estaba confundido).',
  },
  "04007": {
    en: "Hero Action (attack): Exhaust Hawkeye's Bow → stun an enemy (give it a stunned status card) and deal 3 damage to it (5 damage instead if it is already stunned).",
    es: 'Acción de Héroe (ataque): agota el Arco de Ojo de Halcón → aturde a un enemigo (dale una carta de Estado "Aturdido") e inflígele 3 de Daño (5 de Daño si ya estaba aturdido).',
  },
  "04008": {
    en: "Hero Action (thwart): Exhaust Hawkeye's Bow → remove 3 threat from a scheme, ignoring any crisis icons ([crisis]) in play.",
    es: "Acción de Héroe (intervención): agota el Arco de Ojo de Halcón → quita 3 de Amenaza de un Plan, ignorando los iconos de Crisis ([crisis]) que haya en juego.",
  },
  "04009": {
    en: "Hero Action (attack): Exhaust Hawkeye's Bow → deal 6 damage to an enemy. This attack gains piercing. (Discard any tough status cards from the target before dealing damage.)",
    es: 'Acción de Héroe (ataque): agota el Arco de Ojo de Halcón → inflige 6 de Daño a un enemigo. Este ataque gana Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  },
  "04012": {
    en: "[star] Black Knight's basic attack gains piercing. (Discard any tough status cards from the target before dealing damage.)",
    es: '[star] El ataque básico del Caballero Negro gana Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  },
  "04013": {
    en: "Action: Goliath (this ally) gets +4 ATK until the end of the phase. At the end of the phase, discard Goliath. (Max once per phase.)",
    es: "Acción: Goliat (este Aliado) recibe +4 ATQ hasta el final de la fase. Al final de la fase, descarta a Goliat. (Máximo de una vez por fase.)",
  },
  "04014": {
    en: "Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)",
    es: "Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)",
  },
  "04015": {
    en: "When Played: Attach to an Avenger ally without a copy of Sky Cycle attached.\nAttached ally gains the Aerial trait.\nAction: Exhaust Sky Cycle → ready attached ally.",
    es: "Cuando se juegue esta carta: vincula esta carta a un Aliado VENGADOR que no tenga ya vinculada una copia de Aeromoto.\nEl Aliado vinculado gana el rasgo AÉREO.\nAcción: agota la Aeromoto → prepara al Aliado vinculado.",
  },
  "04017": {
    en: "Hero Action: Toughen an ally you control (give it a tough status card).",
    es: 'Acción de Héroe: dale una carta de Estado "Duro" a un Aliado que controles.',
  },
  "04020": {
    en: "Toughness. (Give this character a tough status card when it enters play.)\n[star] War Machine's basic attack gains ranged. (Ranged attacks ignore guard and retaliate.)",
    es: 'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)\n[star] El ataque básico de Máquina de Guerra gana A distancia. (Los ataques A distancia ignoran Guardia y Represalia.)',
  },
  "04026": {
    en: "Give to the Clint Barton player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Clint Barton → remove Criminal Past from the game.\n• Discard Hawkeye's Bow from play. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Clint Barton.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Clint Barton → retira del juego Pasado criminal.\n• Descarta del juego el Arco de Ojo de Halcón. Descarta esta carta.",
  },
  "04027": {
    en: "Quickstrike.\n[star] Crossfire's attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)\n(Hawkeye's nemesis minion.)\n[star] Boost: If this card resolves during an attack, that attack gains piercing.",
    es: 'Ataque veloz.\n[star] Los ataques de Fuego Cruzado ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)\n(Esbirro archienemigo de Ojo de Halcón.)\n[star] Aumento: si esta carta se resuelve durante un ataque, ese ataque gana Penetrante.',
  },
  "04028": {
    en: "When Revealed: The Clint Barton player searches their hand, deck, discard pile, and play area for Mockingbird and tucks her faceup beneath this card. (Shuffle.) When this scheme is defeated, return the tucked Mockingbird to her owner's hand.",
    es: "Cuando se muestre esta carta: el jugador que lleva a Clint Barton busca a Pájaro Burlón en su mano, su mazo, su pila de descartes y su zona de juego, y la coloca boca arriba debajo de esta carta. (Baraja el mazo.) Cuando se derrote este Plan, devuelve esa Pájaro Burlón a la mano de su propietario.",
  },
  "04029": {
    en: "Attach to Crossfire, if able. If you cannot, attach to the villain.\n[star] Attached enemy's attacks gain ranged. (Ranged attacks ignore retaliate.)\nHero Action: Exhaust your hero and spend a [wild] resource → discard Crossfire's Rifle.",
    es: "Vincula esta carta a Fuego Cruzado si es posible. Si no es posible, vincula esta carta al Villano.\n[star] Los ataques del enemigo vinculado ganan A distancia. (Los ataques A distancia ignoran la Represalia.)\nAcción de Héroe: agota tu Héroe y gasta un recurso [wild] → descarta el Fusil de Fuego Cruzado.",
  },
  "04030": {
    en: "When Revealed (Alter-Ego): Place 3 threat on the main scheme.\nWhen Revealed (Hero): Deal 3 damage to your hero.",
    es: "Cuando se muestre esta carta (Alter ego): coloca 3 de Amenaza sobre el Plan principal.\nCuando se muestre esta carta (Héroe): inflige 3 de Daño a tu Héroe.",
  },
  "04031a": {
    en: "Superhuman Agility — Interrupt: When you play an aspect card, Spider-Woman gets +1 THW, +1 ATK, and +1 DEF until the end of the round. (Limit once per round for each aspect.)",
    es: "Agilidad sobrehumana — Interrupción: cuando juegues una carta de Aspecto, Spiderwoman recibe +1 INT, +1 ATQ y +1 DEF hasta el final de la ronda. (Límite de una vez por ronda para cada aspecto.)",
  },
  "04033": {
    en: "Hero Resource: Exhaust Finesse → generate a [wild] resource for an aspect card (its resource cost or a cost within its ability).",
    es: "Recurso de Héroe: agota Sutileza → genera un recurso [wild] para una carta de Aspecto (su coste en recursos o un coste de su capacidad).",
  },
  "04034": {
    en: "Alter-Ego Action: Exhaust Jessica Drew's Apartment → search the top 5 cards of your deck for an aspect card and add it to your hand. (Shuffle.)",
    es: "Acción de Alter ego: agota el Apartamento de Jessica Drew → busca una carta de Aspecto entre las 5 primeras cartas de tu mazo y añádela a tu mano. (Baraja el mazo.)",
  },
  "04035": {
    en: "Hero Action (attack): Deal 5 damage to an enemy.\n(This card is both a Spider-Woman card and an Aggression card.)",
    es: "Acción de Héroe (ataque): inflige 5 de Daño a un enemigo.\n(Esta carta es de Spiderwoman y también de Agresividad.)",
  },
  "04036": {
    en: "Hero Action: Stun and confuse an enemy.\n(This card is both a Spider-Woman card and a Leadership card.)",
    es: "Acción de Héroe: aturde y confunde a un enemigo.\n(Esta carta es de Spiderwoman y también de Liderazgo.)",
  },
  "04037": {
    en: "Hero Action: Heal 3 damage from Spider-Woman and give her a tough status card.\n(This card is both a Spider-Woman card and a Protection card.)",
    es: 'Acción de Héroe: cura 3 de Daño a Spiderwoman y dale una carta de Estado "Duro".\n(Esta carta es de Spiderwoman y también de Protección.)',
  },
  "04038": {
    en: "Hero Action (thwart): Remove a total of 3 threat from among schemes in play.\n(This card is both a Spider-Woman card and a Justice card.)",
    es: "Acción de Héroe (intervención): quita un total de 3 de Amenaza de entre todos los Planes que haya en juego.\n(Esta carta es de Spiderwoman y también de Justicia.)",
  },
  "04039": {
    en: "Hero Action: Ready Spider-Woman. She gains the Aerial trait until the end of the round.",
    es: "Acción de Héroe: prepara a Spiderwoman. Gana el rasgo AÉREO hasta el final de la ronda.",
  },
  "04040": {
    en: "When Played: You may stun and confuse a minion (give it a stunned status card and a confused status card).",
    es: 'Cuando se juegue esta carta: puedes aturdir y confundir a un Esbirro (dale una carta de Estado "Aturdido" y otra "Confundido").',
  },
  "04044": {
    en: "Hero Action (attack): Deal 3 damage to an enemy. This attack gains piercing. (Discard any tough status cards from the target before dealing damage.)",
    es: 'Acción de Héroe (ataque): inflige 3 de Daño a un enemigo. Este ataque gana Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  },
  "04045": {
    en: "When Played: You may remove 3[per_hero] threat from a side scheme.",
    es: "Cuando se juegue esta carta: puedes quitar 3[per_hero] de Amenaza de un Plan secundario.",
  },
  "04053": {
    en: "Give to the Jessica Drew player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Jessica Drew → remove Uncertain Loyalties from the game.\n• Place 3 threat on the main scheme. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Jessica Drew.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Jessica Drew → retira del juego Lealtad dudosa.\n• Coloca 3 de Amenaza sobre el Plan principal. Descarta esta carta.",
  },
  "04055": {
    en: "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
    es: "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  },
  "04057": {
    en: "When Revealed: Each Hydra minion engaged with a hero attacks that hero. Each player who was not attacked this way finds a Hydra minion (search each game area where one could be, such as the encounter deck and discard pile, then shuffle) and puts it into play engaged with them.",
    es: "Cuando se muestre esta carta: cada Esbirro Hydra que esté enfrentado a un Héroe ataca a ese Héroe. Cada jugador que no sea atacado de este modo localiza un Esbirro Hydra (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y lo pone en juego enfrentado a él.",
  },
  "04058": {
    en: "[star] While Crossbones has a Weapon attachment, his attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)",
    es: '[star] Mientras Calavera tenga un Accesorio Arma, sus ataques ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  },
  "04059": {
    en: "[star] While Crossbones has a Weapon attachment, his attacks gain piercing.\nWhen Revealed: Search the encounter deck and discard pile for Crossbones' Machine Gun and attach it to Crossbones. (Shuffle.)",
    es: "[star] Mientras Calavera tenga un Accesorio Arma, sus ataques ganan Penetrante.\nCuando se muestre esta carta: busca la Ametralladora de Calavera en el mazo y la pila de descartes de Encuentros y vincúlala a Calavera. (Baraja el mazo.)",
  },
  "04060": {
    en: "[star] While Crossbones has a Weapon attachment, his attacks gain piercing.\nWhen Revealed: Reveal the top card of the Experimental Weapons deck.",
    es: "[star] Mientras Calavera tenga un Accesorio Arma, sus ataques ganan Penetrante.\nCuando se muestre esta carta: muestra la primera carta del mazo de Armas experimentales.",
  },
  "04061": {
    en: "When Revealed: Reveal the top card of the Experimental Weapons deck.",
    es: "Cuando se muestre esta carta: muestra la primera carta del mazo de Armas experimentales.",
  },
  "04061b": {
    en: "Contents: Crossbones (I) and Crossbones (II). Crossbones, Experimental Weapons, and Standard encounter sets. Three modular sets (Hydra Assault, Weapon Master, and Legions of Hydra).\nSetup: Create the Experimental Weapons deck and set it next to the main scheme deck (shuffle the Experimental Weapons set; see rulebook, page 5).",
    es: "Contenido: Calavera (I) y Calavera (II). Conjuntos de Encuentros de Calavera, Armas experimentales y Normal. Tres conjuntos de Encuentros modulares (Asalto de Hydra, Maestro de armas y Legiones de Hydra).\nPreparación: crea el mazo de Armas experimentales y colócalo junto al mazo del Plan principal (baraja el conjunto Armas experimentales; ver página 5 del cuaderno de reglas).",
  },
  "04064": {
    en: "Attach to Crossbones. Uses (2[per_hero] ammo counters).\n[star] Forced Interrupt: When Crossbones attacks you, remove 1 ammo counter from this card and discard the top card of the encounter deck → take indirect damage equal to the number of boost icons on the discarded card.",
    es: "Vincula esta carta a Calavera. Usos (2[per_hero] contadores de Munición).\n[star] Interrupción obligada: cuando Calavera te ataque, quita 1 contador de Munición de esta carta y descarta la primera carta del mazo de Encuentros → sufres tanto Daño indirecto como iconos de Aumento haya en la carta descartada.",
  },
  "04067": {
    en: "When Revealed (Alter-Ego): This card gains surge.\nWhen Revealed (Hero): Discard X cards from the top of the encounter deck, where X is Crossbones' ATK. Take 1 indirect damage for each boost icon discarded this way.",
    es: "Cuando se muestre esta carta (Alter ego): esta carta gana Oleada.\nCuando se muestre esta carta (Héroe): descarta X cartas de la parte superior del mazo de Encuentros, siendo X el ATQ de Calavera. Sufres 1 de Daño indirecto por cada icono de Aumento que se haya descartado de este modo.",
  },
  "04068": {
    en: "When Revealed: Toughen the villain (give it a tough status card). If you cannot, heal 3 damage from it instead.\n[star] Boost: Toughen the villain. If you cannot, heal 3 damage from it instead.",
    es: 'Cuando se muestre esta carta: dale al Villano una carta de Estado "Duro". Si no puedes, en vez de eso cúrale 3 de Daño.\n[star] Aumento: dale al Villano una carta de Estado "Duro". Si no puedes, en vez de eso cúrale 3 de Daño.',
  },
  "04071": {
    en: "When Revealed: Discard 1[per_hero] cards from the top of the encounter deck. Place 1 additional threat here for each boost icon on cards discarded this way.",
    es: "Cuando se muestre esta carta: descarta 1[per_hero] cartas de la parte superior del mazo de Encuentros. Coloca 1 de Amenaza adicional sobre esta carta por cada icono de Aumento que haya en las cartas descartadas de este modo.",
  },
  "04072": {
    en: "Attach to the villain.\n[star] Attached villain's attacks gain ranged. (Ranged attacks ignore retaliate.)\nHero Action: Spend [energy] [physical] resources → discard this card.",
    es: "Vincula esta carta al Villano.\n[star] Los ataques del Villano vinculado ganan A distancia. (Los ataques A distancia ignoran la Represalia.)\nAcción de Héroe: gasta recursos [energy] [physical] → descarta esta carta.",
  },
  "04073": {
    en: "Attach to the villain.\nAttached villain gains retaliate 1.\nHero Action: Spend [energy] [mental] resources → discard this card.",
    es: "Vincula esta carta al Villano.\nEl Villano vinculado gana Represalia 1.\nAcción de Héroe: gasta recursos [energy] [mental] → descarta esta carta.",
  },
  "04074": {
    en: "Attach to the villain.\n[star] Forced Response: After attached villain attacks and damages you, discard 1 card from your hand.\nHero Action: Spend [mental] [physical] resources → discard this card.",
    es: "Vincula esta carta al Villano.\n[star] Respuesta obligada: después de que el Villano vinculado te ataque y te inflija Daño, descarta 1 carta de tu mano.\nAcción de Héroe: gasta recursos [mental] [physical] → descarta esta carta.",
  },
  "04075": {
    en: "Attach to the villain.\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.",
    es: "Vincula esta carta al Villano.\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.",
  },
  "04077": {
    en: "Absorbing Man gains the trait of each environment in play.\nWhen Revealed: If Super Absorbing Power is in play, deal 1 encounter card to each player. Otherwise, search the encounter deck and discard pile for Super Absorbing Power and reveal it. (Shuffle.)",
    es: "El Hombre Absorbente gana el rasgo de todo Entorno que haya en juego.\nCuando se muestre esta carta: si está en juego Poder de absorción superior, dale 1 carta de Encuentro a cada jugador. De no ser así, busca Poder de absorción superior en el mazo y la pila de descartes de Encuentros y muéstralo. (Baraja el mazo.)",
  },
  "04078": {
    en: "Absorbing Man gains the trait of each environment in play.\n[star] Forced Response: After Absorbing Man activates against you, if he has the:\n• Ice or Stone trait, place 1 threat on the main scheme.\n• Metal or Wood trait, take 1 indirect damage.",
    es: "El Hombre Absorbente gana el rasgo de todo Entorno que haya en juego.\n[star] Respuesta obligada: después de que el Hombre Absorbente se active contra ti, si tiene el rasgo:\n• Hielo o Piedra, coloca 1 de Amenaza sobre el Plan principal.\n• Metal o Madera, sufres 1 de Daño indirecto.",
  },
  "04079": {
    en: "[star] Forced Response: After resolving step one of the villain phase, place 1 delay counter here.\nForced Interrupt: When an environment enters play, discard each other environment in play.\nIf this stage is completed, the players lose the game.",
    es: "[star] Respuesta obligada: después de resolver el paso uno de la fase del Villano, coloca 1 contador de Demora sobre esta carta.\nInterrupción obligada: cuando entre en juego un Entorno, descarta todos los demás Entornos que haya en juego.\nSi se completa esta etapa, los jugadores pierden la partida.",
  },
  "04083": {
    en: "Surge.\nForced Response: After Absorbing Man makes an undefended attack against you, discard 1 resource icon from your hand (2 resource icons instead if there are 5 or more delay counters on the main scheme).\n[star] Boost: Put this card into play.",
    es: "Oleada.\nRespuesta obligada: después de que el Hombre Absorbente realice un ataque no defendido contra ti, descarta 1 icono de recurso de tu mano (2 iconos de recurso si hay al menos 5 contadores de Demora sobre el Plan principal).\n[star] Aumento: pon en juego esta carta.",
  },
  "04086": {
    en: "When Revealed (Alter-Ego): Absorbing Man schemes. If Absorbing Man has the Stone trait, he gets +1 SCH for this activation.\nWhen Revealed (Hero): Absorbing Man attacks you. If Absorbing Man has the Stone trait, he gets +1 ATK for this activation.",
    es: "Cuando se muestre esta carta (Alter ego): el Hombre Absorbente ejecuta el Plan. Si el Hombre Absorbente tiene el rasgo Piedra, recibe +1 PLA para esta activación.\nCuando se muestre esta carta (Héroe): el Hombre Absorbente te ataca. Si el Hombre Absorbente tiene el rasgo Piedra, recibe +1 ATQ para esta activación.",
  },
  "04087": {
    en: "When Revealed (Alter-Ego): Place 2 threat on the main scheme (3 threat instead if Absorbing Man has the Metal trait).\nWhen Revealed (Hero): Take 3 indirect damage (4 indirect damage instead if Absorbing Man has the Metal trait).",
    es: "Cuando se muestre esta carta (Alter ego): coloca 2 de Amenaza sobre el Plan principal (3 de Amenaza si el Hombre Absorbente tiene el rasgo Metal).\nCuando se muestre esta carta (Héroe): sufres 3 de Daño indirecto (4 de Daño indirecto si el Hombre Absorbente tiene el rasgo Metal).",
  },
  "04088": {
    en: "When Revealed: Discard 1 card at random from your hand. If Absorbing Man has the Wood trait, discard 1 card you control.\n[star] Boost: If Absorbing Man has the Stone or Wood trait, you are stunned.",
    es: "Cuando se muestre esta carta: descarta 1 carta de tu mano al azar. Si el Hombre Absorbente tiene el rasgo Madera, descarta 1 carta que controles.\n[star] Aumento: si el Hombre Absorbente tiene el rasgo Piedra o Madera, quedas aturdido.",
  },
  "04089": {
    en: "When Revealed: If Absorbing Man has the:\n• Ice trait, exhaust your identity.\n• Metal trait, toughen Absorbing Man and heal 1 damage from him.\n• Stone trait, give Absorbing Man 1 facedown boost card.\n• Wood trait, discard 1 card at random from your hand.",
    es: 'Cuando se muestre esta carta: si el Hombre Absorbente tiene el rasgo:\n• Hielo, agota tu identidad.\n• Metal, dale al Hombre Absorbente una carta de Estado "Duro" y cúrale 1 de Daño.\n• Piedra, dale al Hombre Absorbente 1 carta de aumento boca abajo.\n• Madera, descarta 1 carta de tu mano al azar.',
  },
  "04090": {
    en: "When Revealed: You are stunned. If Absorbing Man has the Ice trait, take 2 indirect damage.\n[star] Boost: If Absorbing Man has the Ice or Metal trait, toughen him (give him a tough status card).",
    es: 'Cuando se muestre esta carta: quedas aturdido. Si el Hombre Absorbente tiene el rasgo Hielo, sufres 2 de Daño indirecto.\n[star] Aumento: si el Hombre Absorbente tiene el rasgo Hielo o Metal, dale una carta de Estado "Duro".',
  },
  "04091": {
    en: "When Revealed: Each player must choose to either spend a [energy] resource or take 2 indirect damage (3 indirect damage instead if there are 5 or more delay counters on the main scheme).",
    es: "Cuando se muestre esta carta: cada jugador debe elegir entre gastar un recurso [energy] o bien sufrir 2 de Daño indirecto (3 de Daño indirecto si hay al menos 5 contadores de Demora sobre el Plan principal).",
  },
  "04092": {
    en: "Absorbing Man gains the Ice, Metal, Stone, and Wood traits.\n[star] Boost: Reveal this card.",
    es: "El Hombre Absorbente gana los rasgos Hielo, Madera, Metal y Piedra.\n[star] Aumento: muestra esta carta.",
  },
  "04099": {
    en: "Response: After you play White Tiger from your hand, spend a [mental] resource → remove 3 threat from a scheme.",
    es: "Respuesta: después de que juegues a Tigre Blanco desde tu mano, gasta un recurso [mental] → quita 3 de Amenaza de un Plan.",
  },
  "04101": {
    en: "[star] Hydra Hunter's attacks gain piercing and ranged.\n[star] Boost: If you are in hero form, take 1 damage. Otherwise, place 1 threat on the main scheme.",
    es: "[star] Los ataques del Cazador de Hydra ganan A distancia y Penetrante.\n[star] Aumento: si tienes adoptada tu identidad de Héroe, sufres 1 de Daño. De no ser así, coloca 1 de Amenaza sobre el Plan principal.",
  },
  "04102": {
    en: "Attach to Taskmaster.\n[star] Taskmaster's attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)\nHero Action: Exhaust your hero and spend [mental] [physical] resources → discard this card.",
    es: 'Vincula esta carta al Supervisor.\n[star] Los ataques del Supervisor ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)\nAcción de Héroe: agota tu Héroe y gasta recursos [mental] [physical] → descarta esta carta.',
  },
  "04103": {
    en: "Attach to Taskmaster.\nTaskmaster gains retaliate 1.\nHero Action: Exhaust your hero and spend [mental] [physical] resources → discard this card.",
    es: "Vincula esta carta al Supervisor.\nEl Supervisor gana Represalia 1.\nAcción de Héroe: agota tu Héroe y gasta recursos [mental] [physical] → descarta esta carta.",
  },
  "04104": {
    en: "Attach to Taskmaster.\nForced Interrupt: When a player attacks Taskmaster, prevent all damage that would be dealt to Taskmaster and deal an equal amount of damage to that player's identity instead. Then, discard Photographic Reflexes. (Max once per attack.)",
    es: "Vincula esta carta al Supervisor.\nInterrupción obligada: cuando un jugador ataque al Supervisor, se evita todo el Daño que vaya a sufrir el Supervisor y en vez de eso se inflige esa misma cantidad de Daño a la identidad de ese jugador. Luego descarta Reflejos fotográficos. (Máximo de una vez por ataque.)",
  },
  "04105": {
    en: "When Revealed (Alter-Ego): Discard the top 5 cards of your deck. If a Thwart card was discarded this way, Taskmaster schemes.\nWhen Revealed (Hero): Discard the top 5 cards of your deck. If an Attack card was discarded this way, Taskmaster attacks you.",
    es: "Cuando se muestre esta carta (Alter ego): descarta las 5 primeras cartas de tu mazo. Si se ha descartado de este modo una carta Intervención, el Supervisor ejecuta el Plan.\nCuando se muestre esta carta (Héroe): descarta las 5 primeras cartas de tu mazo. Si se ha descartado de este modo una carta Ataque, el Supervisor te ataca.",
  },
  "04107": {
    en: "When Revealed: Tuck 1 random set-aside Captive ally facedown beneath this scheme. When this scheme is defeated, the player who defeated it takes that ally into their hand and removes this scheme from the game.",
    es: "Cuando se muestre esta carta: coloca boca abajo debajo de este Plan 1 Aliado Cautivo al azar que esté apartado. Cuando se derrote este Plan, el jugador que lo haya derrotado añade ese Aliado a su mano y retira del juego este Plan.",
  },
  "04108": {
    en: "Forced Response: After a minion enters play, toughen it (give it a tough status card).",
    es: 'Respuesta obligada: después de que entre en juego un Esbirro, dale una carta de Estado "Duro".',
  },
  "04110": {
    en: "Retaliate 1.\nWhen Revealed: Search the encounter deck and discard pile for the Test Subjects side scheme and reveal it. (Shuffle.)",
    es: "Represalia 1.\nCuando se muestre esta carta: busca el Plan secundario Sujetos de prueba en el mazo y la pila de descartes de Encuentros y muéstralo. (Baraja el mazo.)",
  },
  "04111": {
    en: "Retaliate 1.\nWhen Revealed: Each player searches the encounter deck and discard pile for a minion and reveals it. (Shuffle.)",
    es: "Represalia 1.\nCuando se muestre esta carta: cada jugador busca un Esbirro en el mazo y la pila de descartes de Encuentros y lo muestra. (Baraja el mazo.)",
  },
  "04113": {
    en: "[star] Forced Response: After resolving step one of the villain phase, place 1 test counter here. Then, if there are 3 or more test counters here, discard cards from the top of the encounter deck until a minion is discarded. Put that minion into play engaged with the first player and remove 3 test counters from this scheme.\nIf this stage is completed, the players lose the game.",
    es: "[star] Respuesta obligada: después de resolver el paso uno de la fase del Villano, coloca 1 contador de Prueba sobre esta carta. Luego, si hay al menos 3 contadores de Prueba sobre esta carta, descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Esbirro. Pon en juego ese Esbirro enfrentado al jugador inicial y quita 3 contadores de Prueba de este Plan.\nSi se completa esta etapa, los jugadores pierden la partida.",
  },
  "04114": {
    en: "Toughness.\n[star] Ultimate Bio-Servant gets +1 ATK for each attachment on it.\n[star] Boost: Toughen the villain (give it a tough status card).",
    es: 'Dureza.\n[star] El Biosiervo definitivo recibe +1 ATQ por cada Accesorio que tenga vinculado.\n[star] Aumento: dale al Villano una carta de Estado "Duro".',
  },
  "04115": {
    en: "When Revealed: Discard cards from the top of the encounter deck until a Tech attachment is discarded. Attach that card to Zola's Mutate (ignoring its attach restrictions).\n[star] Boost: Shuffle Zola's Mutate into the encounter deck.",
    es: "Cuando se muestre esta carta: descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Accesorio Tecnología. Vincula esa carta al Mutado de Zola (sin tener en cuenta a qué dice que se vincula).\n[star] Aumento: añade el Mutado de Zola al mazo de Encuentros y barájalo.",
  },
  "04117": {
    en: "Attach to the minion with the most remaining hit points without a copy of Defensive Programming attached. If you cannot, this card gains surge.\nAttached minion gets +2 hit points and gains guard.",
    es: "Vincula esta carta al Esbirro que tenga más Vida restante y que no tenga ya vinculada una copia de Programación defensiva. Si no puedes, esta carta gana Oleada.\nEl Esbirro vinculado recibe +2 de Vida y gana Guardia.",
  },
  "04118": {
    en: "Attach to the minion with the most remaining hit points without a copy of Pain Inhibitors attached. If you cannot, this card gains surge.\nAttached minion gets +2 hit points and gains retaliate 1.",
    es: "Vincula esta carta al Esbirro que tenga más Vida restante y que no tenga ya vinculada una copia de Inhibidores del dolor. Si no puedes, esta carta gana Oleada.\nEl Esbirro vinculado recibe +2 de Vida y gana Represalia 1.",
  },
  "04119": {
    en: "Attach to the minion with the most remaining hit points without a copy of Neurological Implants attached. If you cannot, this card gains surge.\nAttached minion gets +2 hit points.",
    es: "Vincula esta carta al Esbirro que tenga más Vida restante y que no tenga ya vinculada una copia de Implantes neurológicos. Si no puedes, esta carta gana Oleada.\nEl Esbirro vinculado recibe +2 de Vida.",
  },
  "04121": {
    en: "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)\nWhen Revealed: Place 1 test counter on the main scheme.\n[star] Boost: Place 1 test counter on the main scheme.",
    es: "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)\nCuando se muestre esta carta: coloca 1 contador de Prueba sobre el Plan principal.\n[star] Aumento: coloca 1 contador de Prueba sobre el Plan principal.",
  },
  "04122": {
    en: "When Revealed: Each player searches their deck, discard pile, and hand for a hero-specific ally and tucks it facedown beneath this scheme. (Shuffle.) Place X threat here, where X is the total cost of all allies beneath it.\nWhen Defeated: Remove this scheme from the game and return each ally beneath it to its owner's hand.",
    es: "Cuando se muestre esta carta: cada jugador busca en su mano, su mazo y su pila de descartes un Aliado específico de su Héroe y lo coloca boca abajo debajo de este Plan. (Baraja el mazo.) Coloca X de Amenaza sobre esta carta, siendo X el coste total de los Aliados que tenga debajo.\nCuando se derrote esta carta: retira del juego este Plan y devuelve cada Aliado que tenga debajo a la mano de su propietario.",
  },
  "04123": {
    en: "When Defeated: The first player discards cards from the top of the encounter deck until a minion is discarded. Reveal that minion.",
    es: "Cuando se derrote esta carta: el jugador inicial descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Esbirro. Muestra ese Esbirro.",
  },
  "04128": {
    en: "[star] Forced Response: After resolving step one of the villain phase, reveal the top card of the side-scheme deck and put it into play.",
    es: "[star] Respuesta obligada: después de resolver el paso uno de la fase del Villano, muestra la primera carta del mazo de Planes secundarios y ponla en juego.",
  },
  "04128b": {
    en: "Contents: Red Skull (I) and Red Skull (II). Red Skull and Standard encounter sets. Two modular encounter sets (Hydra Assault and Hydra Patrol).\nSetup: Put The Red House into play. Shuffle every other encounter side scheme into the side-scheme deck and set it next to the encounter deck (see insert). Set The Sleeper aside, out of play.",
    es: "Contenido: Cráneo Rojo (I) y Cráneo Rojo (II). Conjuntos de Encuentros de Cráneo Rojo y Normal. Dos conjuntos de Encuentros modulares (Asalto de Hydra y Patrulla de Hydra).\nPreparación: pon en juego La Casa Roja. Añade todos los demás Planes secundarios de Encuentros al mazo de Planes secundarios, barájalo y colócalo junto al mazo de Encuentros (ver cuaderno de reglas). Aparta El Durmiente a un lado, fuera del juego.",
  },
  "04129": {
    en: "[star] Forced Response: After resolving step one of the villain phase, reveal the top card of the side-scheme deck and put it into play.\nIf this stage is completed, the players lose the game.",
    es: "[star] Respuesta obligada: después de resolver el paso uno de la fase del Villano, muestra la primera carta del mazo de Planes secundarios y ponla en juego.\nSi se completa esta etapa, los jugadores pierden la partida.",
  },
  "04131": {
    en: "Toughness.\n[star] Boost: Toughen the villain and give it another boost card.",
    es: 'Dureza.\n[star] Aumento: dale al Villano una carta de Estado "Duro" y otra carta de aumento.',
  },
  "04132": {
    en: "Attach to Red Skull.\n[star] Red Skull's attacks gain piercing and ranged.\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.\n[star] Boost: Attach to Red Skull.",
    es: "Vincula esta carta a Cráneo Rojo.\n[star] Los ataques de Cráneo Rojo ganan A distancia y Penetrante.\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.\n[star] Aumento: vincula esta carta a Cráneo Rojo.",
  },
  "04133": {
    en: "Attach to Red Skull.\nRed Skull gains retaliate 1.\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.",
    es: "Vincula esta carta a Cráneo Rojo.\nCráneo Rojo gana Represalia 1.\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.",
  },
  "04134": {
    en: "Attach to Red Skull.\n[star] Forced Interrupt: When Red Skull activates, give him an additional boost card for each side scheme in play. Then, discard this card. (Max once per activation.)",
    es: "Vincula esta carta a Cráneo Rojo.\n[star] Interrupción obligada: cuando Cráneo Rojo se active, dale una carta de aumento adicional por cada Plan secundario que haya en juego. Luego descarta esta carta. (Máximo de una vez por activación.)",
  },
  "04135": {
    en: "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)\nAttach to a side scheme.\nForced Interrupt: When attached side scheme is defeated, deal the first player an encounter card.",
    es: "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)\nVincula esta carta a un Plan secundario.\nInterrupción obligada: cuando el Plan secundario vinculado sea derrotado, dale una carta de Encuentro al jugador inicial.",
  },
  "04136": {
    en: "When Revealed: For each side scheme in play, choose and exhaust a character you control.\n[star] Boost: Choose and exhaust a character you control.",
    es: "Cuando se muestre esta carta: por cada Plan secundario que haya en juego, elige un personaje que controles y agótalo.\n[star] Aumento: elige un personaje que controles y agótalo.",
  },
  "04137": {
    en: "When Revealed: Place 2 threat on each scheme in play.\n[star] Boost: Toughen Red Skull (give him a tough status card).",
    es: 'Cuando se muestre esta carta: coloca 2 de Amenaza sobre cada Plan que haya en juego.\n[star] Aumento: dale a Cráneo Rojo una carta de Estado "Duro".',
  },
  "04138": {
    en: "When Revealed (Alter-Ego): Toughen Red Skull (give him a tough status card). Red Skull schemes.\nWhen Revealed (Hero): Toughen Red Skull (give him a tough status card). Red Skull attacks you.",
    es: 'Cuando se muestre esta carta (Alter ego): dale a Cráneo Rojo una carta de Estado "Duro". Cráneo Rojo ejecuta el Plan.\nCuando se muestre esta carta (Héroe): dale a Cráneo Rojo una carta de Estado "Duro". Cráneo Rojo te ataca.',
  },
  "04147": {
    en: "When Revealed: Each Hydra minion engaged with a hero attacks that hero. Each player who was not attacked this way finds a Hydra minion (search each game area where one could be, such as the encounter deck and discard pile, then shuffle) and puts it into play engaged with them.",
    es: "Cuando se muestre esta carta: cada Esbirro Hydra que esté enfrentado a un Héroe ataca a ese Héroe. Cada jugador que no sea atacado de este modo localiza un Esbirro Hydra (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y lo pone en juego enfrentado a él.",
  },
  "04148": {
    en: "Attach to the villain.\n[star] Attached villain's attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)\nHero Action: Spend [mental] [physical] resources → discard this card.",
    es: 'Vincula esta carta al Villano.\n[star] Los ataques del Villano vinculado ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)\nAcción de Héroe: gasta recursos [mental] [physical] → descarta esta carta.',
  },
  "04149": {
    en: "Attach to the villain.\n[star] Attached villain's attacks gain ranged. (Ranged attacks ignore retaliate.)\nHero Action: Spend [mental] [physical] resources → discard this card.",
    es: "Vincula esta carta al Villano.\n[star] Los ataques del Villano vinculado ganan A distancia. (Los ataques A distancia ignoran la Represalia.)\nAcción de Héroe: gasta recursos [mental] [physical] → descarta esta carta.",
  },
  "04150": {
    en: "When Revealed (Alter-Ego): The villain schemes. If they have a Weapon attachment, this card gains surge.\nWhen Revealed (Hero): The villain attacks you. If they have a Weapon attachment, this card gains surge.",
    es: "Cuando se muestre esta carta (Alter ego): el Villano ejecuta el Plan. Si tiene un Accesorio Arma, esta carta gana Oleada.\nCuando se muestre esta carta (Héroe): el Villano te ataca. Si tiene un Accesorio Arma, esta carta gana Oleada.",
  },
  "04151": {
    en: "When Revealed (Alter-Ego): You are confused. Place 1 threat on the main scheme (2 threat instead if you were already confused).\nWhen Revealed (Hero): You are stunned. Deal 1 damage to your hero (2 damage instead if you were already stunned).",
    es: "Cuando se muestre esta carta (Alter ego): quedas confundido. Coloca 1 de Amenaza sobre el Plan principal (2 de Amenaza si ya estabas confundido).\nCuando se muestre esta carta (Héroe): quedas aturdido. Inflige 1 de Daño a tu Héroe (2 de Daño si ya estabas aturdido).",
  },
  "04153": {
    en: "Guard.\nWhen Defeated: Deal the engaged player an encounter card.",
    es: "Guardia.\nCuando se derrote esta carta: reparte una carta de Encuentro al jugador enfrentado.",
  },
  "04154": {
    en: "When Defeated: Each player searches the encounter deck and discard pile for a Hydra minion and puts it into play engaged with them. (Shuffle.)",
    es: "Cuando se derrote esta carta: cada jugador busca un Esbirro Hydra en el mazo y la pila de descartes de Encuentros y lo pone en juego enfrentado a él. (Baraja el mazo.)",
  },
  "04155": {
    en: "Setup. (This card begins the game in play.)\nHero Action: Discard this card and remove it from the campaign log → ready your hero and heal 5 damage from them.",
    es: "Inicio. (Esta carta empieza la partida en juego.)\nAcción de Héroe: descarta esta carta y quítala de la hoja de campaña → prepara tu Héroe y cúrale 5 de Daño.",
  },
  "04156": {
    en: "Setup. (This card begins the game in play.)\nHero Action: Discard this card and remove it from the campaign log → draw 5 cards.",
    es: "Inicio. (Esta carta empieza la partida en juego.)\nAcción de Héroe: descarta esta carta y quítala de la hoja de campaña → roba 5 cartas.",
  },
  "04157": {
    en: "Setup. (This card begins the game in play.)\nHero Action: Discard this card and remove it from the campaign log → search your deck and discard pile for an ally, put it into play, and toughen it (give it a tough status card). (Shuffle.)",
    es: 'Inicio. (Esta carta empieza la partida en juego.)\nAcción de Héroe: descarta esta carta y quítala de la hoja de campaña → busca un Aliado en tu mazo y tu pila de descartes, ponlo en juego y dale una carta de Estado "Duro". (Baraja el mazo.)',
  },
  "04158": {
    en: "Setup. (This card begins the game in play.)\nHero Action: Discard this card and remove it from the campaign log → deal 5 damage to the villain and each enemy engaged with you.",
    es: "Inicio. (Esta carta empieza la partida en juego.)\nAcción de Héroe: descarta esta carta y quítala de la hoja de campaña → inflige 5 de Daño al Villano y a cada enemigo que esté enfrentado a ti.",
  },
  "04159a": {
    en: "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +2 hit points.\nYour hero gets +1 THW.",
    es: "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +2 de Vida.\nTu Héroe recibe +1 INT.",
  },
  "04159b": {
    en: "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +2 hit points.\nYour hero gets +1 THW.\nResponse: After you defeat a side scheme, exhaust this card → draw 1 card.",
    es: "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +2 de Vida. Tu Héroe recibe +1 INT.\nRespuesta: después de que derrotes un Plan secundario, agota esta carta → roba 1 carta.",
  },
  "04160a": {
    en: "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +1 hit point.\nYour hero gets +1 ATK.",
    es: "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +1 de Vida.\nTu Héroe recibe +1 ATQ.",
  },
  "04160b": {
    en: "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +1 hit point.\nYour hero gets +1 ATK.\nHero Response: After you defeat a minion, exhaust this card → draw 1 card.",
    es: "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +1 de Vida. Tu Héroe recibe +1 ATQ.\nRespuesta de Héroe: después de que derrotes a un Esbirro, agota esta carta → roba 1 carta.",
  },
  "04161a": {
    en: "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +3 hit points.\nYour hero gets +1 DEF.",
    es: "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +3 de Vida.\nTu Héroe recibe +1 DEF.",
  },
  "04161b": {
    en: "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +3 hit points.\nYour hero gets +1 DEF.\nHero Response: After you defend against an attack, exhaust this card → draw 1 card.",
    es: "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +3 de Vida. Tu Héroe recibe +1 DEF.\nRespuesta de Héroe: después de que te defiendas contra un ataque, agota esta carta → roba 1 carta.",
  },
  "04162a": {
    en: "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +4 hit points.\nYour alter-ego gets +1 REC.",
    es: "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +4 de Vida.\nTu Alter ego recibe +1 REC.",
  },
  "04162b": {
    en: "Permanent. Setup. (This card begins the game in play and cannot leave play.)\nYou get +4 hit points.\nYour alter-ego gets +1 REC.\nResponse: After you use your REC, exhaust this card → draw 1 card.",
    es: "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +4 de Vida.\nTu Alter ego recibe +1 REC.\nRespuesta: después de que uses tu REC, agota esta carta → roba 1 carta.",
  },
  "05001a": {
    en: "Morphogenetics — Response: After you play an Attack, Thwart, or Defense event, exhaust Ms. Marvel → return that event to your hand.",
    es: "Morfogenética — Respuesta: después de que juegues un Evento de ATAQUE, INTERVENCIÓN o DEFENSA, agota a Ms. Marvel → devuelve ese Evento a tu mano.",
  },
  "05002": {
    en: "Interrupt: When Red Dagger (this ally) is defeated, spend 2 resources of different types → deal 2 damage to an enemy and return Red Dagger to your hand.",
    es: "Interrupción: cuando Puñal Rojo (este Aliado) sea derrotado, gasta 2 recursos de distintos tipos → inflige 2 de Daño a un enemigo y devuelve Puñal Rojo a tu mano.",
  },
  "05007": {
    en: "Alter-Ego Action: Exhaust Bruno Carrelli → attach 1 card from your hand facedown here.\nAction: Exhaust Bruno Carrelli → add up to 3 cards attached here to your hand.",
    es: "Acción de Alter ego: agota a Bruno Carrelli → vincula 1 carta de tu mano boca abajo a esta carta.\nAcción: agota a Bruno Carrelli → añade a tu mano un máximo de 3 cartas que estén vinculadas a esta carta.",
  },
  "05010": {
    en: "Hero Interrupt: When you play an Attack event, exhaust Embiggen! → increase each instance of damage that event deals by 2.",
    es: "Interrupción de Héroe: cuando juegues un Evento de ATAQUE, agota ¡Agrandar! → incrementa en 2 cada instancia de Daño que inflija ese Evento.",
  },
  "05011": {
    en: "Hero Interrupt: When you play a Thwart event, exhaust Shrink → increase each instance of threat that event removes by 2.",
    es: "Interrupción de Héroe: cuando juegues un Evento de INTERVENCIÓN, agota Encoger → incrementa en 2 cada instancia de Amenaza que quite ese Evento.",
  },
  "05012": {
    en: "Interrupt: When an enemy initiates an attack against you, spend a [energy] resource → deal 2 damage to that enemy. (If it is defeated, its attack ends.)",
    es: "Interrupción: cuando un enemigo inicie un ataque contra ti, gasta un recurso [energy] → inflige 2 de Daño a ese enemigo. (Si es derrotado, su ataque termina.)",
  },
  "05014": {
    en: "Hero Interrupt (defense): When a boost card is turned faceup while the villain attacks, cancel all boost icons ([boost]) on that card. Then, deal 1 damage to the villain for each boost icon canceled this way.",
    es: "Interrupción de Héroe (defensa): cuando se ponga boca arriba una carta de Aumento mientras el Villano ataca, anula todos los iconos de Aumento ([boost]) de esa carta. Luego inflige 1 de Daño al Villano por cada icono de Aumento que se haya anulado de este modo.",
  },
  "05015": {
    en: "Hero Action (attack): Stun an enemy (give it a stunned status card). If you paid any [physical] for this card, deal 3 damage to that enemy.",
    es: 'Acción de Héroe (ataque): aturde a un enemigo (dale una carta de Estado "Aturdido"). Si has pagado el coste de esta carta usando al menos 1 [physical], inflige 3 de Daño a ese enemigo.',
  },
  "05018": {
    en: "[star] You may play Lockjaw (this ally) from your discard pile during your turn (paying his resource cost).",
    es: "[star] Puedes jugar a Mandíbulas (este Aliado) desde tu pila de descartes durante tu turno (pagando su coste en recursos).",
  },
  "05023": {
    en: "When Played: Attach to an identity without a copy of Endurance attached.\nAttached identity gets +3 hit points. (This increases that identity's maximum and remaining hit points.)",
    es: "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Aguante.\nEl Superhéroe vinculado recibe +3 de Vida. (Esto aumenta la Vida máxima y la Vida restante de ese Superhéroe.)",
  },
  "05024": {
    en: "Uses (3 energy counters). (Enters play with 3 counters. When those are gone, discard this card.)\nHero Resource: Exhaust Enhanced Reflexes and remove 1 energy counter from it → generate a [energy] resource.",
    es: "Usos (3 contadores de Energía). (Entra en juego con 3 contadores. Cuando se acaben, descarta esta carta.)\nRecurso de Héroe: agota Reflejos mejorados y quítale 1 contador de Energía → genera un recurso [energy].",
  },
  "05025": {
    en: "Give to the Kamala Khan player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Kamala Khan → remove Home by Dawn from the game.\n• Discard 1 Persona support you control. If no support was discarded this way, this card gains surge. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Kamala Khan.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Kamala Khan → retira del juego En casa de madrugada.\n• Descarta 1 Apoyo Individuo que controles. Si no puedes, esta carta gana Oleada. Descarta esta carta.",
  },
  "05026": {
    en: "When Revealed: Discard the top card of each player's deck for each ally and Persona support in play.",
    es: "Cuando se muestre esta carta: descarta la primera carta del mazo de cada jugador por cada Apoyo Individuo y cada Aliado que haya en juego.",
  },
  "05029": {
    en: "When Revealed: Exhaust each Persona support in play. For each support exhausted this way, the villain heals 1 damage. If no Persona support was exhausted this way, this card gains surge.",
    es: "Cuando se muestre esta carta: agota todos los Apoyos Individuo que haya en juego. Por cada Apoyo que se agote de este modo, el Villano se cura 1 de Daño. Si no se agota ningún Apoyo Individuo de este modo, esta carta gana Oleada.",
  },
  "05030": {
    en: "Hero Action (attack): Deal 3 damage to an enemy. Deal 3 damage to another enemy (both are part of the same attack).",
    es: "Acción de Héroe (ataque): inflige 3 de Daño a un enemigo. Inflige 3 de Daño a otro enemigo (ambos forman parte del mismo ataque).",
  },
  "05031": {
    en: "Hero Action (attack): Confuse an enemy (give it a confused status card). If you paid any [physical] for this card, deal 3 damage to that enemy.",
    es: 'Acción de Héroe (ataque): confunde a un enemigo (dale una carta de Estado "Confundido"). Si has pagado el coste de esta carta usando al menos 1 [physical], inflige 3 de Daño a ese enemigo.',
  },
  "05033": {
    en: "+2 REC.\nWhen Played: Attach to an identity without a copy of Down Time attached.",
    es: "+2 REC.\nCuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Tomarse un respiro.",
  },
  "06001b": {
    en: "Worthy — Action: Search your deck and discard pile for the Mjolnir upgrade and add it to your hand. (Shuffle.) (Limit once per round.)",
    es: "Digno — Acción: busca en tu mazo y tu pila de descartes la Mejora Mjolnir y añádela a tu mano. (Baraja el mazo.) (Límite de una vez por ronda.)",
  },
  "06002": {
    en: "When Played: You may ready Thor or Odinson.",
    es: "Cuando se juegue esta carta: puedes preparar a Thor o a Odinson.",
  },
  "06004": {
    en: "Alter-Ego Action: Search your deck and discard pile for a card with the Asgard trait and add it to your hand. (Shuffle.)",
    es: "Acción de Alter ego: busca en tu mazo y tu pila de descartes una carta que tenga el rasgo Asgard y añádela a tu mano. (Baraja el mazo.)",
  },
  "06006": {
    en: "Hero Action: Spend X [energy] resources → deal X damage to the villain and each minion engaged with you. This damage ignores tough status cards if you have the Aerial trait.",
    es: 'Acción de Héroe: gasta X recursos [energy] → inflige X de Daño al Villano y a cada Esbirro que esté enfrentado a ti. Este Daño ignora las cartas de Estado "Duro" si tienes el rasgo AÉREO.',
  },
  "06009": {
    en: "+1 ATK.\nRestricted. (Max 2 restricted cards per character.)\nThor gains the Aerial trait.",
    es: "+1 ATQ.\nRestringida. (Máximo de 2 cartas Restringidas por personaje.)\nThor gana el rasgo AÉREO.",
  },
  "06010": {
    en: "You get +5 hit points. (This increases your maximum and remaining hit points.)",
    es: "Recibes +5 de Vida. (Esto aumenta tu Vida máxima y tu Vida restante.)",
  },
  "06011": {
    en: "[star] Reduce the cost to play Hercules (this ally) by 1 for each minion engaged with you.",
    es: "[star] El coste para jugar a Hércules (este Aliado) se reduce en 1 por cada Esbirro que esté enfrentado a ti.",
  },
  "06012": {
    en: "When Played: You may deal 2 damage to a minion (3 damage instead if you paid any [energy] for this card).",
    es: "Cuando se juegue esta carta: puedes infligir 2 de Daño a un Esbirro (3 de Daño si has pagado el coste de esta carta usando al menos 1 [energy]).",
  },
  "06018": {
    en: "When Played: Attach to an identity without a copy of Battle Fury attached.\nResponse: After your hero attacks and defeats a minion, deal 1 damage to your hero and discard Battle Fury → ready your hero.",
    es: "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Furia de combate.\nRespuesta: después de que tu Héroe ataque y derrote a un Esbirro, inflige 1 de Daño a tu Héroe y descarta Furia de combate → prepara a tu Héroe.",
  },
  "06019": {
    en: "Restricted. (Max 2 restricted cards per character.)\nResponse: After your hero attacks an enemy (with a basic attack or an (attack) ability), spend a [physical] resource → deal 2 damage to an enemy.",
    es: "Restringida. (Máximo de 2 cartas Restringidas por personaje.)\nRespuesta: después de que tu Héroe ataque a un enemigo (con un ataque básico o una capacidad de (ataque)), gasta un recurso [physical] → inflige 2 de Daño a un enemigo.",
  },
  "06020": {
    en: "When Played: You may look at the top 3 cards of the encounter deck. Discard 1 of them and put the others back in any order.",
    es: "Cuando se juegue esta carta: puedes mirar las 3 primeras cartas del mazo de Encuentros. Descarta 1 de ellas y vuelve a colocar las demás en el orden que prefieras.",
  },
  "06021": {
    en: "Hero Action: Toughen your hero (give it a tough status card).",
    es: 'Acción de Héroe: dale a tu Héroe una carta de Estado "Duro".',
  },
  "06026": {
    en: "Give to the Odinson player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Odinson → remove Odin's Anger from the game.\n• Discard Mjolnir from your hand or from play. You are stunned. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Odinson.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Odinson → retira del juego La ira de Odín.\n• Descarta Mjolnir de tu mano o del juego. Quedas aturdido. Descarta esta carta.",
  },
  "06028": {
    en: "Forced Interrupt: When Loki would be defeated, discard the top card of the encounter deck. If that card is a treachery, heal all damage from Loki instead.\n(Thor's nemesis minion.)",
    es: "Interrupción obligada: cuando Loki vaya a ser derrotado, descarta la primera carta del mazo de Encuentros. Si esa carta es una Perfidia, en vez de eso Loki se cura todo el Daño.\n(Esbirro archienemigo de Thor.)",
  },
  "06029": {
    en: "Toughness. (Give this character a tough status card when it enters play.)\n[star] Boost: If the villain is attacking and this attack deals damage to a character, stun that character (give it a stunned status card).",
    es: 'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)\n[star] Aumento: si el Villano está atacando y este ataque inflige Daño a un personaje, aturde a ese personaje (dale una carta de Estado "Aturdido").',
  },
  "06031": {
    en: "When Played: Attach to the main scheme without a copy of Under Surveillance attached.\nIncrease the target threat value of attached scheme by 4.",
    es: "Cuando se juegue esta carta: vincula esta carta al Plan principal si no tiene ya vinculada una copia de Bajo vigilancia.\nEl umbral de Amenaza del Plan vinculado se incrementa en 4.",
  },
  "06033": {
    en: "Action: Heal 4 damage from an identity (5 damage instead if you paid any [mental] for this card).",
    es: "Acción: cura 4 de Daño a una carta de Superhéroe (5 de Daño si has pagado el coste de esta carta usando al menos 1 [mental]).",
  },
  "06034": {
    en: "Uses (3 physical counters). (Enters play with 3 counters. When those are gone, discard this card.)\nHero Resource: Exhaust Enhanced Physique and remove 1 physical counter from it → generate a [physical] resource.",
    es: "Usos (3 contadores Físicos). (Entra en juego con 3 contadores. Cuando se acaben, descarta esta carta.)\nRecurso de Héroe: agota Vigor mejorado y quítale 1 contador Físico → genera un recurso [physical].",
  },
  "07001": {
    en: "[star] Forced Response: After step one of the villain phase, place 1 threat on each side scheme. Move the active counter to the villain whose scheme has the most threat. (If there is a tie, the first player chooses.)\nIf this stage is completed, the players lose the game.",
    es: "[star] Respuesta obligada: después del paso uno de la fase del Villano, coloca 1 de Amenaza sobre cada Plan secundario. Traslada el contador de Villano activo al Villano cuyo Plan tenga más Amenaza. (En caso de empate, decide el jugador inicial.)\nSi se completa esta etapa, los jugadores pierden la partida.",
  },
  "07005": {
    en: "Attach to the active villain's side scheme.\nThreat cannot be removed from attached scheme by thwarting.\nHero Action: The villain corresponding to the attached side scheme attacks you. Then, discard this card.",
    es: "Vincula esta carta al Plan secundario del Villano activo.\nNo puede quitarse Amenaza del Plan vinculado mediante una intervención.\nAcción de Héroe: el Villano correspondiente al Plan secundario vinculado te ataca. Luego descarta esta carta.",
  },
  "07008": {
    en: "Guard. (The engaged player cannot attack any villain.)",
    es: "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)",
  },
  "07009": {
    en: "Surge.\n[star] Boost: Move the active counter to the villain whose side scheme has the least threat. If you are in hero form, that villain attacks you after this attack. That attack does not get a boost card.",
    es: "Oleada.\n[star] Aumento: traslada el contador de Villano activo al Villano cuyo Plan secundario tenga menos Amenaza. Si tienes adoptada tu identidad de Héroe, ese Villano te ataca después de este ataque. Ese ataque no recibe una carta de aumento.",
  },
  "07011": {
    en: "When Revealed: Choose to either discard an upgrade you control or place 1 threat on the active villain's side scheme for each upgrade you control. If you do not control any upgrades (even if you just discarded the last one), this card gains surge.\n[star] Boost: If this attack is undefended, discard an upgrade you control.",
    es: "Cuando se muestre esta carta: elige entre descartar una Mejora que controles o bien colocar 1 de Amenaza sobre el Plan secundario del Villano activo por cada Mejora que controles. Si no controlas ninguna Mejora (aunque acabes de descartar la última), esta carta gana Oleada.\n[star] Aumento: si este ataque no es defendido, descarta una Mejora que controles.",
  },
  "07012": {
    en: "When Revealed (Alter-Ego): Wrecker schemes. Then, move the active counter to the villain whose side scheme has the least threat.\nWhen Revealed (Hero): Wrecker attacks you. Then, move the active counter to the villain whose side scheme has the least threat.",
    es: "Cuando se muestre esta carta (Alter ego): Destructor ejecuta el Plan. Luego traslada el contador de Villano activo al Villano cuyo Plan secundario tenga menos Amenaza.\nCuando se muestre esta carta (Héroe): Destructor te ataca. Luego traslada el contador de Villano activo al Villano cuyo Plan secundario tenga menos Amenaza.",
  },
  "07014": {
    en: "When Revealed: The active villain heals 3 hit points. Toughen that villain (give him a tough status card).\n[star] Boost: Move the active counter to the villain with the least threat on his side scheme. That villain schemes (after this activation).",
    es: 'Cuando se muestre esta carta: el Villano activo se cura 3 de Daño. Dale a ese Villano una carta de Estado "Duro".\n[star] Aumento: traslada el contador de Villano activo al Villano cuyo Plan secundario tenga menos Amenaza. Ese Villano ejecuta el Plan (después de esta activación).',
  },
  "07019": {
    en: "Thunderball's Side Scheme.\nThis card cannot leave play while Thunderball is in play.\nGamma Blast — Forced Response: After threat is placed here, if there is 10 or more threat here, stun each friendly character (give each of them a stunned status card). Remove all but 3 threat from this scheme.",
    es: 'Plan secundario de Bola de Trueno.\nEsta carta no puede abandonar el juego mientras Bola de Trueno esté en juego.\nEstallido gamma — Respuesta obligada: después de que se coloque Amenaza sobre esta carta, si hay al menos 10 de Amenaza sobre ella, aturde a todos los personajes amigos (dales una carta de Estado "Aturdido"). Retira toda la Amenaza de este Plan excepto 3.',
  },
  "07023": {
    en: "Guard. (The engaged player cannot attack any villain.)",
    es: "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)",
  },
  "07026": {
    en: "When Revealed: Choose to either discard an upgrade you control or place 1 threat on the active villain's side scheme for each upgrade you control. If you do not control any upgrades (even if you just discarded the last one), this card gains surge.\n[star] Boost: If this attack is undefended, discard an upgrade you control.",
    es: "Cuando se muestre esta carta: elige entre descartar una Mejora que controles o bien colocar 1 de Amenaza sobre el Plan secundario del Villano activo por cada Mejora que controles. Si no controlas ninguna Mejora (aunque acabes de descartar la última), esta carta gana Oleada.\n[star] Aumento: si este ataque no es defendido, descarta una Mejora que controles.",
  },
  "07029": {
    en: "When Revealed: The active villain heals 3 hit points. Toughen that villain (give him a tough status card).\n[star] Boost: Move the active counter to the villain with the least threat on his side scheme. That villain schemes (after this activation).",
    es: 'Cuando se muestre esta carta: el Villano activo se cura 3 de Daño. Dale a ese Villano una carta de Estado "Duro".\n[star] Aumento: traslada el contador de Villano activo al Villano cuyo Plan secundario tenga menos Amenaza. Ese Villano ejecuta el Plan (después de esta activación).',
  },
  "07032": {
    en: "Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\n[star] When Piledriver schemes, place the threat on his side scheme instead of the main scheme.",
    es: "Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\n[star] Cuando Martinete ejecuta el Plan, la Amenaza se coloca sobre su Plan secundario en vez del Plan principal.",
  },
  "07033": {
    en: "Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\n[star] When Piledriver schemes, place the threat on his side scheme instead of the main scheme.",
    es: "Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\n[star] Cuando Martinete ejecuta el Plan, la Amenaza se coloca sobre su Plan secundario en vez del Plan principal.",
  },
  "07034": {
    en: "Piledriver's Side Scheme.\nThis card cannot leave play while Piledriver is in play.\nPile Drive — Forced Response: After threat is placed here, if there is 10 or more threat here, each player discards the upgrade or support they control with the highest cost. Remove all but 3 threat from this scheme.",
    es: "Plan secundario de Martinete.\nEsta carta no puede abandonar el juego mientras Martinete esté en juego.\nMartillo pilón — Respuesta obligada: después de que se coloque Amenaza sobre esta carta, si hay al menos 10 de Amenaza sobre ella, cada jugador descarta la Mejora o Apoyo que controle que tenga el coste más alto. Retira toda la Amenaza de este Plan excepto 3.",
  },
  "07036": {
    en: "Attach to the active villain's side scheme.\nThreat cannot be removed from attached scheme by thwarting.\nHero Action: The villain corresponding to the attached side scheme attacks you. Then, discard this card.",
    es: "Vincula esta carta al Plan secundario del Villano activo.\nNo puede quitarse Amenaza del Plan vinculado mediante una intervención.\nAcción de Héroe: el Villano correspondiente al Plan secundario vinculado te ataca. Luego descarta esta carta.",
  },
  "07037": {
    en: "Guard. (The engaged player cannot attack any villain.)",
    es: "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)",
  },
  "07041": {
    en: "When Revealed: The active villain heals 3 hit points. Toughen that villain (give him a tough status card).\n[star] Boost: Move the active counter to the villain with the least threat on his side scheme. That villain schemes (after this activation).",
    es: 'Cuando se muestre esta carta: el Villano activo se cura 3 de Daño. Dale a ese Villano una carta de Estado "Duro".\n[star] Aumento: traslada el contador de Villano activo al Villano cuyo Plan secundario tenga menos Amenaza. Ese Villano ejecuta el Plan (después de esta activación).',
  },
  "07043": {
    en: "When Revealed: You are confused (give your identity a confused status card). If you were already confused, Piledriver schemes.\n[star] Boost: Toughen the active villain (give him a tough status card). If he already had a tough status card, place 2 threat on his scheme.",
    es: 'Cuando se muestre esta carta: quedas confundido (dale a tu Superhéroe una carta de Estado "Confundido"). Si ya estabas confundido, Martinete ejecuta el Plan.\n[star] Aumento: dale al Villano activo una carta de Estado "Duro". Si ya tenía una carta de Estado "Duro", coloca 2 de Amenaza sobre su Plan.',
  },
  "07044": {
    en: "When Revealed (Alter-Ego): Piledriver schemes. If Piledriver has a tough status card, he gets +2 SCH for this activation.\nWhen Revealed (Hero): Piledriver attacks you. If Piledriver has a tough status card, he gets +2 ATK for this activation.",
    es: 'Cuando se muestre esta carta (Alter ego): Martinete ejecuta el Plan. Si Martinete tiene una carta de Estado "Duro", recibe +2 PLA para esta activación.\nCuando se muestre esta carta (Héroe): Martinete te ataca. Si Martinete tiene una carta de Estado "Duro", recibe +2 ATQ para esta activación.',
  },
  "07045": {
    en: "When Revealed: Remove each stunned and confused status card from each villain. If no status cards were removed this way, this card gains surge.\n[star] Boost: You are confused (give your identity a confused status card).",
    es: 'Cuando se muestre esta carta: retira todas las cartas de Estado "Aturdido" y "Confundido" de todos los Villanos. Si no se retira ninguna carta de Estado de este modo, esta carta gana Oleada.\n[star] Aumento: quedas confundido (dale a tu Superhéroe una carta de Estado "Confundido").',
  },
  "07046": {
    en: "[star] When Bulldozer schemes, place the threat on his side scheme instead of the main scheme.\n[star] Forced Interrupt: When Bulldozer attacks, the attack gains overkill. (If this attack defeats an ally, deal the damage beyond its hit points to the identity of that ally's controller.)",
    es: "[star] Cuando Bulldozer ejecuta el Plan, la Amenaza se coloca sobre su Plan secundario en vez del Plan principal.\n[star] Interrupción obligada: cuando Bulldozer ataca, su ataque gana Brutalidad. (Si este ataque derrota a un Aliado, inflige el Daño sobrante al Superhéroe del jugador que controla ese Aliado.)",
  },
  "07047": {
    en: "[star] When Bulldozer schemes, place the threat on his side scheme instead of the main scheme.\n[star] Forced Interrupt: When Bulldozer attacks, the attack gains overkill. (If this attack defeats an ally, deal the damage beyond its hit points to the identity of that ally's controller.)",
    es: "[star] Cuando Bulldozer ejecuta el Plan, la Amenaza se coloca sobre su Plan secundario en vez del Plan principal.\n[star] Interrupción obligada: cuando Bulldozer ataca, su ataque gana Brutalidad. (Si este ataque derrota a un Aliado, inflige el Daño sobrante al Superhéroe del jugador que controla ese Aliado.)",
  },
  "07050": {
    en: "Attach to the active villain's side scheme.\nThreat cannot be removed from attached scheme by thwarting.\nHero Action: The villain corresponding to the attached side scheme attacks you. Then, discard this card.",
    es: "Vincula esta carta al Plan secundario del Villano activo.\nNo puede quitarse Amenaza del Plan vinculado mediante una intervención.\nAcción de Héroe: el Villano correspondiente al Plan secundario vinculado te ataca. Luego descarta esta carta.",
  },
  "07052": {
    en: "Guard. (The engaged player cannot attack any villain.)",
    es: "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)",
  },
  "07056": {
    en: "When Revealed: Choose to either discard an upgrade you control or place 1 threat on the active villain's side scheme for each upgrade you control. If you do not control any upgrades (even if you just discarded the last one), this card gains surge.\n[star] Boost: If this attack is undefended, discard an upgrade you control.",
    es: "Cuando se muestre esta carta: elige entre descartar una Mejora que controles o bien colocar 1 de Amenaza sobre el Plan secundario del Villano activo por cada Mejora que controles. Si no controlas ninguna Mejora (aunque acabes de descartar la última), esta carta gana Oleada.\n[star] Aumento: si este ataque no es defendido, descarta una Mejora que controles.",
  },
  "07058": {
    en: "When Revealed: Discard 1 card at random from your hand. If you are in hero form, take damage equal to that card's printed cost. If you are in alter-ego form, place threat on Bulldozer's side scheme equal to that card's printed cost.",
    es: "Cuando se muestre esta carta: descarta 1 carta de tu mano al azar. Si tienes adoptada tu identidad de Héroe, sufres tanto Daño como el coste impreso de esa carta. Si tienes adoptada tu identidad de Alter ego, coloca tanta Amenaza sobre el Plan secundario de Bulldozer como el coste impreso de esa carta.",
  },
  "07059": {
    en: "When Revealed: Discard the top X cards of your deck, where X is Bulldozer's ATK. Place 1 threat on Bulldozer's side scheme for each different card type discarded this way.",
    es: "Cuando se muestre esta carta: descarta las X primeras cartas de tu mazo, siendo X el valor de ATQ de Bulldozer. Coloca 1 de Amenaza sobre el Plan secundario de Bulldozer por cada tipo de carta distinto que se haya descartado de este modo.",
  },
  "08001a": {
    en: "Widowmaker — Response: After you resolve the ability of a Preparation card you control, deal 1 damage to an enemy.",
    es: "Hacedora de viudas — Respuesta: después de que resuelvas la capacidad de una carta de PLANIFICACIÓN que controles, inflige 1 de Daño a un enemigo.",
  },
  "08002": {
    en: "[star] Reduce the cost to play Winter Soldier (this ally) by 1 for each Preparation card you control.",
    es: "[star] El coste para jugar al Soldado de Invierno (este Aliado) se reduce en 1 por cada carta de PLANIFICACIÓN que controles.",
  },
  "08003": {
    en: "Action (thwart): Remove 4 threat from a scheme. Confuse the villain (give the villain a confused status card).",
    es: 'Acción (intervención): quita 4 de Amenaza de un Plan. Confunde al Villano (dale una carta de Estado "Confundido").',
  },
  "08004": {
    en: "Hero Action: Make the following 3 attacks in order (each one is a separate attack):\n• Deal 1 damage to an enemy.\n• Deal 2 damage to an enemy.\n• Deal 3 damage to an enemy.",
    es: "Acción de Héroe: efectúa los 3 ataques siguientes por orden (cada uno es un ataque distinto):\n• Inflige 1 de Daño a un enemigo.\n• Inflige 2 de Daño a un enemigo.\n• Inflige 3 de Daño a un enemigo.",
  },
  "08006": {
    en: "Hero Interrupt (attack): When a boost card is turned faceup, discard Attacrobatics → cancel the boost icons on that card (it must have at least 1). Deal 1 damage to the villain for each boost icon canceled this way.",
    es: "Interrupción de Héroe (ataque): cuando se ponga boca arriba una carta de aumento, descarta Combate acrobático → anula los iconos de Aumento de esa carta (debe tener al menos 1). Inflige 1 de Daño al Villano por cada icono de Aumento que se haya anulado de este modo.",
  },
  "08009": {
    en: "+1 DEF.\nHero Response: After you resolve the ability of a Preparation card you control, exhaust Synth-Suit → ready Black Widow.",
    es: "+1 DEF.\nRespuesta de Héroe: después de que resuelvas la capacidad de una carta de PLANIFICACIÓN que controles, agota el Traje sintético → prepara a la Viuda Negra.",
  },
  "08010": {
    en: "Hero Response (attack): After a minion enters play (quickstrike resolves first), discard Widow's Bite → deal 2 damage to that minion and stun it (give it a stunned status card).",
    es: 'Respuesta de Héroe (ataque): después de que entre en juego un Esbirro (ataque veloz se resuelve antes), descarta la Picadura de Viuda → inflige 2 de Daño a ese Esbirro y atúrdelo (dale una carta de Estado "Aturdido").',
  },
  "08011": {
    en: "When Played: You may search your deck and discard pile for a Preparation card and add it to your hand. (Shuffle.)",
    es: "Cuando se juegue esta carta: puedes buscar una carta de PLANIFICACIÓN en tu mazo y en tu pila de descartes y añadirla a tu mano. (Baraja el mazo.)",
  },
  "08012": {
    en: "Response: After a minion schemes, exhaust Quake (this ally) → deal 2 damage to that minion.",
    es: "Respuesta: después de que un Esbirro ejecute el Plan, agota a Temblor (este Aliado) → inflige 2 de Daño a ese Esbirro.",
  },
  "08023": {
    en: "Prerequisite (Avenger). (Play this card only if your identity has the Avenger trait.)\nResource: Exhaust Quincarrier → generate a [wild] resource.",
    es: "Requiere (VENGADOR). (Juega esta carta sólo si tu identidad tiene el rasgo VENGADOR.)\nRecurso: agota el Quintransporte → genera un recurso [wild].",
  },
  "08025": {
    en: "Give to the Natasha Romanoff player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Natasha Romanoff → remove Burn Notice from the game.\n• Discard the Preparation card you control with the highest cost. If you cannot, this card gains surge. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Natasha Romanoff.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Natasha Romanoff → retira del juego En la lista negra.\n• Descarta la carta de Planificación que controles de mayor coste. Si no puedes, esta carta gana Oleada. Descarta esta carta.",
  },
  "08027": {
    en: "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
    es: "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  },
  "08028": {
    en: "Guard. (The engaged player cannot attack any villain.)",
    es: "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)",
  },
  "09001a": {
    en: 'Spell Mastery — Action: Exhaust Doctor Strange and pay the cost of the top card of the Invocation deck → resolve the "Special" ability on that card.',
    es: 'Dominio de la magia — Acción: agota al Doctor Extraño y paga el coste de la primera carta del mazo de INVOCACIÓN → resuelve la capacidad "Especial" de esa carta.',
  },
  "09002": {
    en: "Action: Exhaust Wong (this ally) → choose to either heal 1 damage from your identity or discard the top card of the Invocation deck.",
    es: "Acción: agota a Wong (este Aliado) → elige entre curar 1 de Daño a tu carta de Superhéroe o bien descartar la primera carta del mazo de INVOCACIÓN.",
  },
  "09006": {
    en: "Alter-Ego Action: Search your deck and discard pile for a Doctor Strange card and add it to your hand. (Shuffle.)",
    es: "Acción de Alter ego: busca una carta del Doctor Extraño en tu mazo y en tu pila de descartes y añádela a tu mano. (Baraja el mazo.)",
  },
  "09010": {
    en: "+1 THW. +1 ATK. +1 DEF.\nTemporary. (Discard this card at the end of the round.)\nWhen Played: Attach to an identity.",
    es: "+1 INT. +1 ATQ. +1 DEF.\nTemporal. (Descarta esta carta al final de la ronda.)\nCuando se juegue esta carta: vincula esta carta a un Superhéroe.",
  },
  "09012": {
    en: "When Played: You may search the top 5 cards of your deck for an event card and add it to your hand. (Shuffle.)",
    es: "Cuando se juegue esta carta: puedes buscar una carta de Evento entre las 5 primeras cartas de tu mazo y añadirla a tu mano. (Baraja el mazo.)",
  },
  "09013": {
    en: "Interrupt: When Clea (this ally) is defeated, shuffle her into her owner's deck.",
    es: "Interrupción: cuando Clea (este Aliado) sea derrotada, devuélvela al mazo de su propietario y barájalo.",
  },
  "09014": {
    en: "When Played: Place 2 mystic counters here.\n[star] Interrupt: When Iron Fist (this ally) attacks an enemy, remove 1 mystic counter from him → stun that enemy and deal 1 damage to it.",
    es: "Cuando se juegue esta carta: coloca 2 contadores Místicos sobre esta carta.\n[star] Interrupción: cuando Puño de Hierro (este Aliado) ataque a un enemigo, quítale 1 contador Místico → aturde a ese enemigo e inflígele 1 de Daño.",
  },
  "09019": {
    en: "Uses (3 medical counters).\nAction: Exhaust The Night Nurse and remove 1 medical counter from her → heal 1 damage from a hero and discard 1 status card (of any type) from it.",
    es: "Usos (3 contadores de Medicina).\nAcción: agota a La Enfermera de Noche y quítale 1 contador de Medicina → cura 1 de Daño a un Héroe y descarta 1 carta de Estado (de cualquier tipo) que tenga asignada.",
  },
  "09020": {
    en: "When Played: Attach to an identity without a copy of Unflappable attached.\nResponse: After you defend against an attack and take no damage (ignore damage from boost abilities), exhaust Unflappable → draw 1 card.",
    es: "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Imperturbable.\nRespuesta: después de que defiendas contra un ataque y no sufras Daño (sin contar el Daño de las capacidades de Aumento), agota Imperturbable → roba 1 carta.",
  },
  "09021": {
    en: "Interrupt: When a hero would take any amount of damage, reduce that amount by 1.",
    es: "Interrupción: cuando un Héroe vaya a sufrir cualquier cantidad de Daño, reduce esa cantidad en 1.",
  },
  "09026": {
    en: "Prerequisite (Mystic). (Play this card only if your identity has the Mystic trait.)\nYou get +1 hand size while in hero form.",
    es: "Requiere (MÍSTICO). (Juega esta carta sólo si tu identidad tiene el rasgo MÍSTICO.)\nRecibes +1 al tamaño de tu mano mientras tengas adoptada tu identidad de Héroe.",
  },
  "09027": {
    en: "Give to the Stephen Strange player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Stephen Strange → remove Physical Toll from the game.\n• The next event you play costs 3 additional resources. Discard this card after you play an event.",
    es: "Dale esta carta al jugador que lleva a Stephen Extraño.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Stephen Extraño → retira del juego Desgaste físico.\n• El próximo Evento que juegues costará 3 recursos adicionales. Después de jugarlo, descarta esta carta.",
  },
  "09028": {
    en: "[star] Forced Interrupt: When Baron Mordo attacks you, discard the top card of your deck. If that card's printed resource has:\n[physical] – You are stunned.\n[energy] – Take 2 damage.\n[mental] – You are confused.\n[wild] – All of the above.\n(Doctor Strange's nemesis minion.)",
    es: "[star] Interrupción obligada: cuando el Barón Mordo te ataque, descarta la primera carta de tu mazo. Si el recurso impreso de esa carta tiene:\n[physical] – Quedas aturdido.\n[energy] – Sufres 2 de Daño.\n[mental] – Quedas confundido.\n[wild] – Todo lo anterior.\n(Esbirro archienemigo del Doctor Extraño.)",
  },
  "09030": {
    en: "Attach to your hero. (If you are in alter-ego form, discard this card.)\nForced Interrupt: When you play an event, cancel its effects and discard it. Then, discard this card.",
    es: "Vincula esta carta a tu Héroe. (Si tienes adoptada la identidad de tu Alter ego, descarta esta carta.)\nInterrupción obligada: cuando juegues un Evento, anula sus efectos y descártalo. Luego descarta esta carta.",
  },
  "09031": {
    en: "When Revealed (Alter-Ego): Discard a card from your hand with the highest cost. Place threat on the main scheme equal to the printed cost of that card.\nWhen Revealed (Hero): Discard a card from your hand with the highest cost. Take damage equal to the printed cost of that card.",
    es: "Cuando se muestre esta carta (Alter ego): descarta una carta de tu mano que tenga el coste más alto. Coloca tanta Amenaza sobre el Plan principal como el coste impreso de esa carta.\nCuando se muestre esta carta (Héroe): descarta una carta de tu mano que tenga el coste más alto. Sufres tanto Daño como el coste impreso de esa carta.",
  },
  "09032": {
    en: "Special: Stun an enemy (give it a stunned status card) and deal 7 damage to it. Place this card in the Invocation deck discard pile.",
    es: 'Especial: aturde a un enemigo (dale una carta de Estado "Aturdido") e inflígele 7 de Daño. Coloca esta carta en la pila de descartes del mazo de INVOCACIÓN.',
  },
  "09033": {
    en: "Special: Confuse the villain (give the villain a confused status card) and remove 4 threat from a scheme. Place this card in the Invocation deck discard pile.",
    es: 'Especial: confunde al Villano (dale una carta de Estado "Confundido") y quita 4 de Amenaza de un Plan. Coloca esta carta en la pila de descartes del mazo de INVOCACIÓN.',
  },
  "09034": {
    en: "Special: Toughen up to 3 characters (give each of them a tough status card). Place this card in the Invocation deck discard pile.",
    es: 'Especial: dale una carta de Estado "Duro" a un máximo de 3 personajes. Coloca esta carta en la pila de descartes del mazo de INVOCACIÓN.',
  },
  "09037": {
    en: "Interrupt: When your hero makes a basic attack, it gets +2 ATK for that attack.",
    es: "Interrupción: cuando tu Héroe realice un ataque básico, recibe +2 ATQ para ese ataque.",
  },
  "09039": {
    en: "Reduce the cost to play each upgrade on Iron Man (this ally) by 1.",
    es: "Reduce en 1 el coste de cada Mejora que se juegue sobre Iron Man (este Aliado).",
  },
  "10001a": {
    en: "Enraged — Forced Interrupt: When your turn ends, discard your hand.",
    es: "Enfurecido — Interrupción obligada: cuando termine tu turno, descarta tu mano.",
  },
  "10002": {
    en: "You can only spend [physical] resources to pay for this card (none if its cost is reduced to 0).\nHero Action (attack): Deal damage to an enemy equal to your ATK.",
    es: "Sólo puedes gastar recursos [physical] para pagar el coste de esta carta (ninguno si su coste se reduce a 0).\nAcción de Héroe (ataque): inflige tanto Daño a un enemigo como tu ATQ.",
  },
  "10006": {
    en: "Hero Action: Ready Hulk. If you paid for this card using only [physical] resources (at least 1), draw 1 card.",
    es: "Acción de Héroe: prepara a Hulk. Si has pagado el coste de esta carta exclusivamente con recursos [physical] (al menos 1), roba 1 carta.",
  },
  "10009": {
    en: "+1 ATK.\nPrerequisite (hero form). (Play this card only if your identity is in hero form.)\nForced Response: After you change form, discard this card.",
    es: "+1 ATQ.\nRequiere (identidad de Héroe).\nRespuesta obligada: después de que cambies de identidad, descarta esta carta.",
  },
  "10010": {
    en: "You get +4 hit points. (This increases your maximum and remaining hit points.)\nHulk gains retaliate 1. (After he is attacked, deal 1 damage to the attacker.)",
    es: "Recibes +4 de Vida. (Esto aumenta tu Vida máxima y tu Vida restante.)\nHulk gana Represalia 1. (Después de que se le ataque, inflige 1 de Daño al atacante.)",
  },
  "10011": {
    en: "[star] Response: After Brawn (this ally) attacks, remove 1 threat from a scheme.",
    es: "[star] Respuesta: después de que Vigor (este Aliado) ataque, quita 1 de Amenaza de un Plan.",
  },
  "10012": {
    en: "Forced Response: After Sentry (this ally) enters play under your control, deal yourself 1 encounter card.",
    es: "Respuesta obligada: después de que El Vigía (este Aliado) entre en juego controlado por ti, coge 1 carta de Encuentro boca abajo.",
  },
  "10013": {
    en: "She-Hulk (this ally) gets +1 ATK for each damage token here.",
    es: "Hulka (este Aliado) recibe +1 ATQ por cada ficha de Daño que haya sobre esta carta.",
  },
  "10014": {
    en: "Hero Action (attack): Deal 4 damage to an enemy. If you paid for this card using only [physical] resources, stun that enemy (give it a stunned status card) and draw 1 card.",
    es: 'Acción de Héroe (ataque): inflige 4 de Daño a un enemigo. Si has pagado el coste de esta carta exclusivamente con recursos [physical], aturde a ese enemigo (dale una carta de Estado "Aturdido") y roba 1 carta.',
  },
  "10016": {
    en: "Hero Response (thwart): After the villain attacks you, remove 1 threat from a scheme for each damage you took from that attack (to a maximum of 5).",
    es: "Respuesta de Héroe (intervención): después de que el Villano te ataque, quita tanta Amenaza de un Plan como la cantidad de Daño que hayas sufrido a consecuencia de ese ataque (hasta un máximo de 5).",
  },
  "10018": {
    en: "When Played: Attach to an identity without a copy of Martial Prowess attached.\nResource: Exhaust Martial Prowess → generate a [physical] resource for an Attack event.",
    es: "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Destreza marcial.\nRecurso: agota Destreza marcial → genera un recurso [physical] para un Evento que tenga el rasgo ATAQUE.",
  },
  "10025": {
    en: "Give to the Bruce Banner player.\nChange form (flip your identity).\n• If you are Bruce Banner, discard 2 cards from your hand. Discard this card.\n• If you are Hulk, exhaust your hero. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Bruce Banner.\nCambia de identidad (dale la vuelta a tu carta de Superhéroe).\n• Si eres Bruce Banner, descarta 2 cartas de tu mano. Descarta esta carta.\n• Si eres Hulk, agota tu Héroe. Descarta esta carta.",
  },
  "10026": {
    en: "[star] Forced Response: After Abomination attacks you, discard the top card of your deck. If a [physical] resource was discarded this way, take 2 damage.\n(Hulk's nemesis minion.)",
    es: "[star] Respuesta obligada: después de que la Abominación te ataque, descarta la primera carta de tu mazo. Si se ha descartado un recurso [physical] de este modo, sufres 2 de Daño.\n(Esbirro archienemigo de Hulk.)",
  },
  "10028": {
    en: "When Revealed: The enemy with the highest ATK attacks the hero or ally with the highest ATK (the first player decides ties; an undefended attack against an ally damages that ally). If no attack was made this way, this card gains surge.",
    es: "Cuando se muestre esta carta: el enemigo que tenga la puntuación más alta de ATQ ataca al Héroe o Aliado que tenga la puntuación más alta de ATQ (en caso de empate, decide el jugador inicial; si nadie defiende al Aliado, éste sufre el Daño). Si no se produce ningún ataque de este modo, esta carta gana Oleada.",
  },
  "10030": {
    en: "Prerequisite (Avenger). (Play this card only if your identity has the Avenger trait.)\nHero Action: Heal 1 damage from an ally and ready it.",
    es: "Requiere (VENGADOR). (Juega esta carta sólo si tu identidad tiene el rasgo VENGADOR.)\nAcción de Héroe: cura 1 de Daño a un Aliado y prepáralo.",
  },
  "10031": {
    en: "When Played: Attach to an identity without a copy of Electrostatic Armor attached.\nResponse: After you defend against an attack, deal 1 damage to the attacking character.",
    es: "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Armadura electrostática.\nRespuesta: después de que defiendas contra un ataque, inflige 1 de Daño al personaje atacante.",
  },
  "11001": {
    en: "Toughness.\n[star] Forced Interrupt: When Kang attacks you, either place 1 threat on the main scheme, or he gets +2 ATK for this attack.\nWhen Defeated: Advance the main scheme to stage 2 at the end of the phase.",
    es: "Dureza.\n[star] Interrupción obligada: cuando Kang te ataque, elige entre colocar 1 de Amenaza sobre el Plan principal o que Kang reciba +2 ATQ para este ataque.\nCuando se derrote esta carta: el Plan principal avanza a la etapa 2 al final de la fase.",
  },
  "11005": {
    en: "Toughness.\n[star] This villain's attacks gain piercing.\nWhen Defeated: Remove The Present Future War from the game. At the end of the phase, join another game area.",
    es: "Dureza.\n[star] Los ataques de este Villano ganan Penetrante.\nCuando se derrote esta carta: retira del juego La actual guerra del futuro. Al final de la fase, únete a otra zona de partida.",
  },
  "11007a": {
    en: "Contents: Kang (I), each Kang (II), and Kang (III). Kang and Standard encounter sets. One modular encounter set (recommended: Temporal).\nSetup: Set each Kang (II), Kang (III), and each Kang's Dominion side scheme aside. Remove each player's obligation cards from the game. Shuffle the encounter deck.",
    es: 'Contenido: Kang (I), todos los Kang (II) y Kang (III). Conjuntos de Encuentros de Kang y Normal. Un conjunto de Encuentros modular (recomendado: Temporal).\nPreparación: aparta a un lado todas las cartas de Kang (II), Kang (III) y todas las copias del Plan secundario "El dominio de Kang". Retira del juego las cartas de Obligación de cada jugador. Baraja el mazo de Encuentros.',
  },
  "11008": {
    en: "Forced Interrupt: When an acceleration token would be placed on another scheme, place it here instead.\nPlayers cannot join this game area unless there are no other game areas remaining. When all the players have joined this game area, advance to stage 4A.",
    es: "Interrupción obligada: cuando vaya a colocarse una ficha de Aceleración sobre otro Plan, en vez de eso se coloca sobre esta carta.\nNingún jugador puede unirse a esta zona de partida a menos que sea la única que queda. Cuando todos los jugadores se hayan unido a esta zona de partida, este Plan avanza a la etapa 4A.",
  },
  "11008a": {
    en: "When Revealed: Place 1 acceleration token here for each side scheme in play, then discard each side scheme. Each player reveals a random stage 3A in turn order. Remove any unused stage 3 schemes from the game.",
    es: "Cuando se muestre esta carta: coloca 1 ficha de Aceleración sobre esta carta por cada Plan secundario que haya en juego, luego descarta todos los Planes secundarios. Cada jugador muestra una etapa 3A al azar, siguiendo el orden de jugadores. Retira del juego todos los Planes de etapa 3 que no se hayan utilizado.",
  },
  "11009": {
    en: "Forced Response: After this stage is completed, place 1 set-aside Kang's Dominion facedown under stage 4A. At the end of the phase, remove Kang (Immortus) and this stage from the game and combine your game area with another game area.\nIf all the players at this stage are defeated, this stage is completed.",
    es: "Respuesta obligada: después de que se complete esta etapa, coloca 1 copia apartada de El dominio de Kang boca abajo debajo de la etapa 4A. Al final de la fase, retira del juego a Kang (Inmortus) y esta etapa, y combina tu zona de partida con otra zona de partida.\nSi todos los jugadores presentes en esta etapa son derrotados, esta etapa se completa.",
  },
  "11009a": {
    en: "When Revealed: Create your own game area and place this scheme in it. Add Kang (Immortus) to the game area and deal yourself an encounter card.\n(Environment cards are considered to be in every game area.)",
    es: "Cuando se muestre esta carta: crea tu propia zona de partida y coloca este Plan en ella. Añade a Kang (Inmortus) a la zona de partida y coge una carta de Encuentro.\n(Se considera que las cartas de Entorno están en todas las zonas de partida.)",
  },
  "11010a": {
    en: "When Revealed: Create your own game area and place this scheme in it. Add Kang (Iron Lad) to the game area and deal yourself an encounter card.\n(Environment cards are considered to be in every game area.)",
    es: "Cuando se muestre esta carta: crea tu propia zona de partida y coloca este Plan en ella. Añade a Kang (Iron Lad) a la zona de partida y coge una carta de Encuentro.\n(Se considera que las cartas de Entorno están en todas las zonas de partida.)",
  },
  "11010b": {
    en: "Forced Response: After this stage is completed, place 1 set-aside Kang's Dominion facedown under stage 4A. At the end of the phase, remove Kang (Iron Lad) and this stage from the game and combine your game area with another game area.\nIf all the players at this stage are defeated, this stage is completed.",
    es: "Respuesta obligada: después de que se complete esta etapa, coloca 1 copia apartada de El dominio de Kang boca abajo debajo de la etapa 4A. Al final de la fase, retira del juego a Kang (Iron Lad) y esta etapa, y combina tu zona de partida con otra zona de partida.\nSi todos los jugadores presentes en esta etapa son derrotados, esta etapa se completa.",
  },
  "11011a": {
    en: "When Revealed: Create your own game area and place this scheme in it. Add Kang (Rama-Tut) to the game area and deal yourself an encounter card.\n(Environment cards are considered to be in every game area.)",
    es: "Cuando se muestre esta carta: crea tu propia zona de partida y coloca este Plan en ella. Añade a Kang (Rama-Tut) a la zona de partida y coge una carta de Encuentro.\n(Se considera que las cartas de Entorno están en todas las zonas de partida.)",
  },
  "11012a": {
    en: "When Revealed: Create your own game area and place this scheme in it. Add Kang (Scarlet Centurion) to the game area and deal yourself an encounter card.\n(Environment cards are considered to be in every game area.)",
    es: "Cuando se muestre esta carta: crea tu propia zona de partida y coloca este Plan en ella. Añade a Kang (Centurión Escarlata) a la zona de partida y coge una carta de Encuentro.\n(Se considera que las cartas de Entorno están en todas las zonas de partida.)",
  },
  "11013a": {
    en: "When Revealed: Reveal Kang (III) and add him to the game area. Reveal each facedown Kang's Dominion under this stage.",
    es: "Cuando se muestre esta carta: muestra a Kang (III) y añádelo a la zona de partida. Muestra todas las copias de El dominio de Kang que estén boca abajo debajo de esta etapa.",
  },
  "11015": {
    en: "Attach to Kang.\n[star] Forced Interrupt: When Kang attacks, the attack gains overkill. If this attack damages a hero, stun that hero. After this attack, discard Future Weapon.",
    es: "Vincula esta carta a Kang.\n[star] Interrupción obligada: cuando Kang ataque, su ataque gana Brutalidad. Si este ataque inflige Daño a un Héroe, éste queda aturdido. Después de este ataque, descarta Arma del futuro.",
  },
  "11017": {
    en: "Guard. Retaliate 1.\n[star] Boost: Toughen Kang (give him a tough status card).",
    es: 'Guardia. Represalia 1.\n[star] Aumento: dale a Kang una carta de Estado "Duro".',
  },
  "11019": {
    en: "When Revealed: Place the top 8 cards of your deck facedown under this card (you cannot look at them).\nAlter-Ego Action: Discard a [mental] resource from your hand → discard this obligation. (Discard each facedown card under this obligation.)",
    es: "Cuando se muestre esta carta: coloca las 8 primeras cartas de tu mazo boca abajo debajo de esta carta (no puedes mirarlas).\nAcción de Alter ego: descarta un recurso [mental] de tu mano → descarta esta Obligación. (Todas las cartas que haya boca abajo debajo de esta Obligación se descartan.)",
  },
  "11020": {
    en: "You cannot play hero-specific cards. (You can still use the Invocation deck.)\nAlter-Ego Action: Discard a hero-specific card from your hand → discard this obligation.",
    es: "No puedes jugar cartas específicas de Héroes. (Sí puedes usar el mazo de Invocaciones.)\nAcción de Alter ego: descarta una carta específica de un Héroe de tu mano → descarta esta Obligación.",
  },
  "11021": {
    en: "When Revealed: Discard the highest-cost card you control, then place it facedown under this card.\nAlter-Ego Action: Discard an [energy] resource from your hand → discard this obligation. (Discard each facedown card under this obligation.)",
    es: "Cuando se muestre esta carta: descarta la carta de mayor coste que controles y luego colócala boca abajo debajo de esta carta.\nAcción de Alter ego: descarta un recurso [energy] de tu mano → descarta esta Obligación. (Todas las cartas que haya boca abajo debajo de esta Obligación se descartan.)",
  },
  "11022": {
    en: 'Players cannot trigger "Alter-Ego Action" abilities on obligations.\nWhen Revealed: Each player must either discard 1 random card from their hand, or place 2 threat here.',
    es: 'Los jugadores no pueden aplicar las capacidades de tipo "Acción de Alter ego" que haya en las cartas de Obligación.\nCuando se muestre esta carta: cada jugador debe elegir entre descartar 1 carta al azar de su mano o bien colocar 2 de Amenaza sobre esta carta.',
  },
  "11029": {
    en: "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)\nWhen Revealed: Each player searches the encounter deck and discard pile for a different obligation and reveals it. Shuffle the encounter deck.",
    es: "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)\nCuando se muestre esta carta: cada jugador busca una Obligación distinta en el mazo y la pila de descartes de Encuentros y la muestra. Baraja el mazo de Encuentros.",
  },
  "11032": {
    en: "Toughness.\n[star] Tyrannosaurus Rex's attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)",
    es: 'Dureza.\n[star] Los ataques del Tiranosaurio rex ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  },
  "11039": {
    en: "Toughness.\n[star] Forced Interrupt: When Kang attacks you, either place 1 threat on the main scheme, or he gets +2 ATK for this attack.\nWhen Defeated: The players win the game.",
    es: "Dureza.\n[star] Interrupción obligada: cuando Kang te ataque, elige entre colocar 1 de Amenaza sobre el Plan principal o que Kang reciba +2 ATQ para este ataque.\nCuando se derrote esta carta: los jugadores ganan la partida.",
  },
  "11041": {
    en: "Toughness. Villainous. (When this minion activates, give it a boost card.)\n[star] Boost: Toughen this enemy (give it a tough status card) and give it another boost card.",
    es: 'Dureza. Infame. (Cuando este Esbirro se active, dale una carta de aumento.)\n[star] Aumento: dale a este enemigo una carta de Estado "Duro" y otra carta de aumento.',
  },
  "11046": {
    en: "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)\nWhen Revealed: Discard cards from the top of the encounter deck until a Temporal minion is discarded. Reveal that minion.",
    es: "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)\nCuando se muestre esta carta: descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Esbirro Temporal. Muestra ese Esbirro.",
  },
  "11047": {
    en: "Toughness. Villainous. (When this minion activates, give it a boost card.)\n[star] Kang (Master of Time) gets +1 SCH and +1 ATK for each obligation in your play area.",
    es: "Dureza. Infame. (Cuando este Esbirro se active, dale una carta de aumento.)\n[star] Kang (Amo del tiempo) recibe +1 PLA y +1 ATQ por cada Obligación que haya en tu zona de juego.",
  },
  "11048": {
    en: "Incite 1. (When this card is revealed, place 1 threat on the main scheme.) Surge.\n[star] Boost: Deal yourself 1 facedown encounter card.",
    es: "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.) Oleada.\n[star] Aumento: coge 1 carta de Encuentro boca abajo.",
  },
  "11051": {
    en: "When Revealed: Kang (Master of Time) activates against you. If Kang (Master of Time) is not in play, find him (search each game area where he could be, such as the encounter deck and discard pile, then shuffle) and put him into play engaged with you.",
    es: "Cuando se muestre esta carta: Kang (Amo del tiempo) se activa contra ti. Si Kang (Amo del tiempo) no está en juego, localízalo (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y ponlo en juego enfrentado a ti.",
  },
  "12002": {
    en: "When Played: You may deal 2 damage to an enemy if you are in Giant hero form, or remove 2 threat from a scheme if you are in Tiny hero form.",
    es: "Cuando se juegue esta carta: puedes infligir 2 de Daño a un enemigo si tu identidad de Héroe es GIGANTE, o quitar 2 de Amenaza de un Plan si tu identidad de Héroe es DIMINUTO.",
  },
  "12003": {
    en: "Prerequisite (Giant hero form). (Play this card only if you are in Giant hero form.)\nHero Action (attack): Deal 1 damage to each minion. Deal 8 damage to an enemy.",
    es: "Requiere (identidad de Héroe GIGANTE). (Juega esta carta sólo si tu identidad de Héroe es GIGANTE.)\nAcción de Héroe (ataque): inflige 1 de Daño a cada Esbirro. Inflige 8 de Daño a un enemigo.",
  },
  "12004": {
    en: "Prerequisite (Tiny hero form). (Play this card only if you are in Tiny hero form.)\nHero Action (thwart): Remove 2 threat from a scheme. Remove 1 additional threat from that scheme for each Army of Ants support you control.",
    es: 'Requiere (identidad de Héroe DIMINUTO). (Juega esta carta sólo si tu identidad de Héroe es DIMINUTO.)\nAcción de Héroe (intervención): quita 2 de Amenaza de un Plan. Quita 1 de Amenaza adicional de ese Plan por cada Apoyo "Ejército de hormigas" que controles.',
  },
  "12010": {
    en: "Hero Action: If you are in Giant hero form, exhaust Wrist Gauntlets and spend [physical][physical] resources → stun an enemy.\nHero Action: If you are in Tiny hero form, exhaust Wrist Gauntlets and spend [energy][energy] resources → confuse an enemy.",
    es: "Acción de Héroe: si tu identidad de Héroe es GIGANTE, agota esta carta y gasta recursos [physical][physical] → aturde a un enemigo.\nAcción de Héroe: si tu identidad de Héroe es DIMINUTO, agota esta carta y gasta recursos [energy][energy] → confunde a un enemigo.",
  },
  "12011": {
    en: "[star] Ant-Man (this ally) gets +1 hit point for each pym counter on him.\nInterrupt: When Ant-Man enters play, place 1 pym counter on him (to a maximum of 4) for each resource you overpaid for Ant-Man's cost.",
    es: "[star] El Hombre Hormiga (este Aliado) recibe +1 de Vida por cada contador Pym que tenga encima.\nInterrupción: cuando el Hombre Hormiga entre en juego, coloca sobre él 1 contador Pym (hasta un máximo de 4) por cada recurso que hayas pagado de más.",
  },
  "12012": {
    en: "[star] Giant-Man (this ally) gets +2 ATK while he has 3 or more remaining hit points.",
    es: "[star] El Hombre Gigante (este Aliado) recibe +2 ATQ mientras tenga al menos 3 de Vida restante.",
  },
  "12013": {
    en: "[star] Ronin (this ally) gets +1 THW and +1 ATK while an upgrade is attached to them.",
    es: "[star] Ronin (este Aliado) recibe +1 INT y +1 ATQ mientras tenga vinculada una Mejora.",
  },
  "12014": {
    en: "Prerequisite (Avenger). (Play this card only if your identity has the Avenger trait.)\nStinger (this ally) does not count against your ally limit.",
    es: "Requiere (VENGADOR). (Juega esta carta sólo si tu identidad tiene el rasgo VENGADOR.)\nAguijón (este Aliado) no se cuenta de cara a tu límite de Aliados.",
  },
  "12016": {
    en: "Hero Response: After you change form, your hero gets +1 THW, +1 ATK, and +1 DEF until the end of the round.",
    es: "Respuesta de Héroe: después de que cambies de identidad, tu Héroe recibe +1 INT, +1 ATQ y +1 DEF hasta el final de la ronda.",
  },
  "12017": {
    en: "When Played: Attach to an Avenger ally without a copy of Power Gloves attached.\nResponse: After attached ally attacks or thwarts, deal 1 damage to an enemy.",
    es: "Cuando se juegue esta carta: vincula esta carta a un Aliado VENGADOR que no tenga ya vinculada una copia de Guanteletes de energía.\nRespuesta: después de que el Aliado vinculado ataque o intervenga, inflige 1 de Daño a un enemigo.",
  },
  "12018": {
    en: "When Played: Attach to an ally without a copy of Reinforced Suit attached.\nAttached ally gets +2 hit points. (This increases that ally's maximum and remaining hit points.)",
    es: "Cuando se juegue esta carta: vincula esta carta a un Aliado que no tenga ya vinculada una copia de Traje reforzado.\nEl Aliado vinculado recibe +2 de Vida (máxima y restante).",
  },
  "12025": {
    en: "Give to the Scott Lang player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Scott Lang → remove Care for Cassie from the game.\n• Choose and discard 1 card from your hand. You cannot change form until your next turn ends. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Scott Lang.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Scott Lang → retira del juego Cuidar de Cassie.\n• Descarta 1 carta de tu mano. No puedes cambiar de identidad hasta que acabe tu próximo turno. Descarta esta carta.",
  },
  "12027": {
    en: "While you are in Giant hero form, Yellowjacket gains the Giant trait and retaliate 1.\n[star] While you are in Tiny hero form, Yellowjacket gains the Tiny trait and gets +1 ATK.\n(Ant-Man's nemesis minion.)",
    es: "Mientras tu identidad de Héroe sea Gigante, Chaqueta Amarilla gana el rasgo Gigante y Represalia 1.\n[star] Mientras tu identidad de Héroe sea Diminuto, Chaqueta Amarilla gana el rasgo Diminuto y recibe +1 ATQ.\n(Esbirro archienemigo del Hombre Hormiga.)",
  },
  "12028": {
    en: "Attach to Yellowjacket, if able. If you cannot, attach to the villain.\nUses (3 size counters).\n[star] Forced Response: After attached enemy activates, remove 1 size counter from here.",
    es: "Vincula esta carta a Chaqueta Amarilla si es posible. Si no es posible, vincula esta carta al Villano.\nUsos (3 contadores de Tamaño).\n[star] Respuesta obligada: después de que el enemigo vinculado se active, quita 1 contador de Tamaño de esta carta.",
  },
  "12031": {
    en: "Hero Response (thwart): After you change form, remove 3 threat from a scheme (4 threat instead if you paid any [mental] for this card).",
    es: "Respuesta de Héroe (intervención): después de que cambies de identidad, quita 3 de Amenaza de un Plan (4 de Amenaza si has pagado el coste de esta carta usando al menos 1 [mental]).",
  },
  "12032": {
    en: "Prerequisite (Avenger).\nHero Action: Toughen up to X friendly characters (give each of them a tough status card), to a maximum of 3 characters. X is equal to the villain's stage number.",
    es: 'Requiere (VENGADOR).\nAcción de Héroe: dale una carta de Estado "Duro" a no más de X personajes amigos (hasta un máximo de 3 personajes), siendo X igual al número de la etapa del Villano.',
  },
  "13001c": {
    en: "[star] Threat you remove using your basic thwart power (THW) can be divided among schemes as you choose.\n[star] Damage you deal using your basic attack power (ATK) can be divided among enemies as you choose.",
    es: "[star] La Amenaza que quites usando tu INT básica puede repartirse como elijas entre varios Planes.\n[star] El Daño que inflijas usando tu ATQ básico puede repartirse como elijas entre varios enemigos.",
  },
  "13002": {
    en: "[star] While you are in Giant hero form, Ant-Man (this ally) gains the Giant trait and gets +1 ATK.\n[star] While you are in Tiny hero form, Ant-Man gains the Tiny trait and gets +1 THW.",
    es: "[star] Mientras tu identidad de Héroe sea GIGANTE, el Hombre Hormiga (este Aliado) gana el rasgo GIGANTE y recibe +1 ATQ.\n[star] Mientras tu identidad de Héroe sea DIMINUTO, el Hombre Hormiga gana el rasgo DIMINUTO y recibe +1 INT.",
  },
  "13006": {
    en: "Hero Action (attack): If you are in Giant hero form, deal a total of 4 damage divided among enemies as you choose.\nHero Action (attack): If you are in Tiny hero form, deal 5 damage to an enemy.",
    es: "Acción de Héroe (ataque): si tu identidad de Héroe es Gigante, inflige un total de 4 de Daño repartido entre enemigos de tu elección.\nAcción de Héroe (ataque): si tu identidad de Héroe es Diminuto, inflige 5 de Daño a un enemigo.",
  },
  "13008": {
    en: "While you are in Giant hero form, you gain retaliate 1. (After you are attacked, deal 1 damage to the attacker.)\nWhile you are in Tiny hero form, your basic attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)",
    es: 'Mientras tu identidad de Héroe sea GIGANTE, ganas Represalia 1. (Después de que se te ataque, inflige 1 de Daño al atacante.)\nMientras tu identidad de Héroe sea DIMINUTO, tus ataques básicos ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  },
  "13011": {
    en: "When Played: You may deal 2 damage to the villain (3 damage instead if you paid any [physical] for this card).",
    es: "Cuando se juegue esta carta: puedes infligir 2 de Daño al Villano (3 de Daño si has pagado el coste de esta carta usando al menos 1 [physical]).",
  },
  "13012": {
    en: "[star] Wasp (this ally) gets +1 hit point for each pym counter on her.\nInterrupt: When Wasp enters play, place 1 pym counter on her (to a maximum of 3) for each [energy] resource you overpaid for Wasp's cost.",
    es: "[star] La Avispa (este Aliado) recibe +1 de Vida por cada contador Pym que tenga encima.\nInterrupción: cuando la Avispa entre en juego, coloca sobre ella 1 contador Pym (hasta un máximo de 3) por cada recurso [energy] que hayas pagado de más.",
  },
  "13014": {
    en: "Hero Response (attack): After you change form, deal 3 damage to an enemy (4 damage instead if you paid any [physical] for this card).",
    es: "Respuesta de Héroe (ataque): después de que cambies de identidad, inflige 3 de Daño a un enemigo (4 de Daño si has pagado el coste de esta carta usando al menos 1 [physical]).",
  },
  "13018": { en: "When Played: You may draw 1 card.", es: "Cuando se juegue esta carta: puedes robar 1 carta." },
  "13019": {
    en: "When Played: You may choose THW or ATK. Spider-Man (this ally) gets +2 to the chosen power until the end of the phase.",
    es: "Cuando se juegue esta carta: puedes elegir entre INT o ATQ. Spiderman (este Aliado) recibe +2 para el atributo elegido hasta el final de la fase.",
  },
  "13026": {
    en: "Give to the Nadia Van Dyne player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Nadia Van Dyne → remove Red Dreams from the game.\n• Discard each card with a printed [mental] resource from your hand and take 1 damage. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Nadia Van Dyne.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Nadia Van Dyne → retira del juego Sueños rojos.\n• Descarta de tu mano cada carta con un recurso [mental] impreso y sufre 1 de Daño. Descarta esta carta.",
  },
  "13028": {
    en: "Guard.\nForced Interrupt: When Beetle is defeated, the defeating player chooses to either spend a [physical] resource or shuffle Beetle into the encounter deck.\n(Wasp's nemesis minion.)",
    es: "Guardia.\nInterrupción obligada: cuando la Escarabajo sea derrotada, el jugador que la haya derrotado elige entre gastar un recurso [physical] o bien añadir la Escarabajo al mazo de Encuentros y barajarlo.\n(Esbirro archienemigo de la Avispa.)",
  },
  "13031": {
    en: "Prerequisite (Avenger).\nHero Action (thwart): Remove 2 threat from the main scheme. Remove X additional threat from the main scheme (to a maximum of 3), where X is equal to the villain's stage number.",
    es: "Requiere (VENGADOR).\nAcción de Héroe (intervención): quita 2 de Amenaza del Plan principal. Quita X de Amenaza adicional del Plan principal (hasta un máximo de 3), siendo X igual al número de la etapa del Villano.",
  },
  "13033": {
    en: "Hero Response: After you change form, toughen your hero (give it a tough status card).",
    es: 'Respuesta de Héroe: después de que cambies de identidad, dale a tu Héroe una carta de Estado "Duro".',
  },
  "14001a": {
    en: "Super Speed — Response: After you use one of Quicksilver's basic powers (THW, ATK, or DEF), ready him. (Limit once per phase.) (Removing a stunned or confused status card instead does not count.)",
    es: 'Supervelocidad — Respuesta: después de que uses uno de los atributos básicos de Mercurio (INT, ATQ o DEF), prepáralo. (Límite de una vez por fase.) (Quitarse en su lugar una carta de Estado "Aturdido" o "Confundido" no cuenta.)',
  },
  "14002": {
    en: "[star] Interrupt: When you use one of Scarlet Witch's (this ally's) basic powers, discard the top card of the encounter deck. For each boost icon discarded this way, Scarlet Witch gets +1 to that power for this use.",
    es: "[star] Interrupción: cuando uses uno de los atributos básicos de la Bruja Escarlata (este Aliado), descarta la primera carta del mazo de Encuentros. Por cada icono de Aumento que se descarte de este modo, la Bruja Escarlata recibe +1 a ese atributo para este uso.",
  },
  "14004": {
    en: "Hero Action: Choose two of the following (you may choose the same option twice):\n• Deal 2 damage to an enemy.\n• Remove 2 threat from a scheme.",
    es: "Acción de Héroe: elige dos de las siguientes opciones (puedes elegir la misma dos veces):\n• Inflige 2 de Daño a un enemigo.\n• Quita 2 de Amenaza de un Plan.",
  },
  "14006": {
    en: "Hero Action: Stun X enemies (give each of them a stunned status card).",
    es: 'Acción de Héroe: aturde a X enemigos (dale a cada uno una carta de Estado "Aturdido").',
  },
  "14007": {
    en: "Alter-Ego Action: Exhaust Serval Industries → shuffle 2 Quicksilver cards from your discard pile into your deck.",
    es: "Acción de Alter ego: agota Industrias Serval → coge 2 cartas de Mercurio de tu pila de descartes, añádelas a tu mazo y barájalo.",
  },
  "14008": { en: "+1 DEF.", es: "+1 DEF." },
  "14010": { en: "+1 THW.", es: "+1 INT." },
  "14011": { en: "+1 ATK.", es: "+1 ATQ." },
  "14012": {
    en: "Response: After Multiple Man (this ally) enters play, search your deck and hand for a copy of Multiple Man and put it into play. (If you searched your deck, shuffle it.)",
    es: "Respuesta: después de que el Hombre Múltiple (este Aliado) entre en juego, busca en tu mazo y tu mano una copia del Hombre Múltiple y ponla en juego. (Si has buscado en tu mazo, barájalo.)",
  },
  "14013": {
    en: "Action: Spend a [mental] resource → heal up to 2 damage from Warlock (this ally).",
    es: "Acción: gasta un recurso [mental] → cura hasta 2 de Daño a Warlock (este Aliado).",
  },
  "14014": {
    en: "Hero Interrupt (defense): When you defend against an attack, you get +2 DEF for this attack. If you take no damage from this attack, stun the attacking enemy (give it a stunned status card).",
    es: 'Interrupción de Héroe (defensa): cuando defiendas contra un ataque, recibes +2 DEF para este ataque. Si el ataque no te inflige Daño, aturde al enemigo atacante (dale una carta de Estado "Aturdido").',
  },
  "14015": {
    en: "Hero Interrupt (defense): When you would take any amount of damage, prevent 3 of that damage. If you paid any [energy] for this card, deal 1 damage to an enemy.",
    es: "Interrupción de Héroe (defensa): cuando vayas a sufrir cualquier cantidad de Daño, evita 3 de ese Daño. Si has pagado el coste de esta carta usando al menos 1 [energy], inflige 1 de Daño a un enemigo.",
  },
  "14017": {
    en: "When Played: Attach to an identity without a copy of Nerves of Steel attached.\nResource: Exhaust Nerves of Steel → generate a [energy] resource for a Defense event.",
    es: "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Nervios de acero.\nRecurso: agota Nervios de acero → genera un recurso [energy] para un Evento que tenga el rasgo DEFENSA.",
  },
  "14024": {
    en: "Give to the Pietro Maximoff player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Pietro Maximoff → remove Need for Speed from the game.\n• Exhaust your identity. You cannot ready your identity until your next turn ends. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Pietro Maximoff.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Pietro Maximoff → retira del juego Vivir con prisa.\n• Agota tu identidad. No puedes prepararla hasta que termine tu próximo turno. Descarta esta carta.",
  },
  "14025": {
    en: "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)",
    es: "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)",
  },
  "14026": {
    en: "Incite 2. (When this card is revealed, place 2 threat on the main scheme.)\nWhen Revealed: Each player must choose to either take 2 indirect damage or exhaust their identity.\n(Quicksilver's nemesis minion.)",
    es: "Incitar 2. (Cuando se muestre esta carta, coloca 2 de Amenaza sobre el Plan principal.)\nCuando se muestre esta carta: cada jugador debe elegir entre sufrir 2 de Daño indirecto o agotar su carta de Superhéroe.\n(Esbirro archienemigo de Mercurio.)",
  },
  "14028": {
    en: "Incite 1. (When this card is revealed, place 1 threat on the main scheme.)\nWhen Revealed: Discard 2 cards from your hand and exhaust your identity.\n[star] Boost: Choose to either spend [physical] [physical] resources or exhaust your identity.",
    es: "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)\nCuando se muestre esta carta: descarta 2 cartas de tu mano y agota tu carta de Superhéroe.\n[star] Aumento: elige entre gastar recursos [physical] [physical] o agotar tu carta de Superhéroe.",
  },
  "14029": {
    en: "+1 ATK.\nYour basic attacks gain piercing. (Discard any tough status cards from the target before dealing damage.)\nForced Response: After you make a basic attack, discard Brute Force.",
    es: '+1 ATQ.\nTus ataques básicos ganan Penetrante. (Descarta las cartas de Estado "Duro" del objetivo antes de infligir el Daño.)\nRespuesta obligada: después de que realices un ataque básico, descarta Fuerza bruta.',
  },
  "14030": {
    en: "When Played: Attach to an identity without a copy of Sense of Justice attached.\nResource: Exhaust Sense of Justice → generate a [mental] resource for a Thwart event.",
    es: "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Sentido de la justicia.\nRecurso: agota Sentido de la justicia → genera un recurso [mental] para un Evento que tenga el rasgo INTERVENCIÓN.",
  },
  "14031": {
    en: "Prerequisite (Avenger).\nHero Action: Heal 1 damage from up to X friendly characters (to a maximum of 3 characters), where X is equal to the villain's stage number.",
    es: "Requiere (VENGADOR).\nAcción de Héroe: cura 1 de Daño a no más de X personajes amigos (hasta un máximo de 3 personajes), siendo X igual al número de la etapa del Villano.",
  },
  "15002": {
    en: "Action: Ready Quicksilver (this ally). (Limit once per phase.)",
    es: "Acción: prepara a Mercurio (este Aliado). (Límite de una vez por fase.)",
  },
  "15004": {
    en: "Hero Action: Discard the top 3 cards of the encounter deck. For each card discarded this way (after discarding all 3) that has boost icons equal to:\n• 0, deal 2 damage to an enemy.\n• 1, remove 2 threat from a scheme.\n• 2, draw 1 card.\n• 3+, place a status card on a character.",
    es: "Acción de Héroe: descarta las 3 primeras cartas del mazo de Encuentros. Luego, según los iconos de Aumento de cada una:\n• 0, inflige 2 de Daño a un enemigo.\n• 1, quita 2 de Amenaza de un Plan.\n• 2, roba 1 carta.\n• 3+, coloca una carta de Estado sobre un personaje.",
  },
  "15010": {
    en: "[star] Response: After Speed (this ally) thwarts, ready him. (Limit once per round.)",
    es: "[star] Respuesta: después de que Veloz (este Aliado) intervenga, prepáralo. (Límite de una vez por ronda.)",
  },
  "15011": {
    en: "[star] Response: After Wiccan (this ally) thwarts, discard the top card of the encounter deck. For each boost icon discarded this way, deal 1 damage to an enemy.",
    es: "[star] Respuesta: después de que Wiccan (este Aliado) intervenga, descarta la primera carta del mazo de Encuentros. Por cada icono de Aumento que se haya descartado de este modo, inflige 1 de Daño a un enemigo.",
  },
  "15012": {
    en: "Hero Action (thwart): Remove 6 threat from the main scheme. If you paid any [mental] for this card, this thwart ignores the crisis icon ([crisis]).",
    es: "Acción de Héroe (intervención): quita 6 de Amenaza del Plan principal. Si has pagado el coste de esta carta usando al menos 1 [mental], esta intervención ignora el icono de Crisis ([crisis]).",
  },
  "15013": {
    en: "Hero Action (thwart): Remove 2 threat from a scheme. If you paid any [mental] for this card, remove 2 threat from a different scheme.",
    es: "Acción de Héroe (intervención): quita 2 de Amenaza de un Plan. Si has pagado el coste de esta carta usando al menos 1 [mental], quita 2 de Amenaza de un Plan distinto.",
  },
  "15019": {
    en: "Prerequisite (Mystic). (Play this card only if your identity has the Mystic trait.)\nAction: Draw 2 cards. Choose and discard 1 card from your hand.",
    es: "Requiere (MÍSTICO). (Juega esta carta sólo si tu identidad tiene el rasgo MÍSTICO.)\nAcción: roba 2 cartas. Elige 1 carta de tu mano y descártala.",
  },
  "15023": {
    en: "Give to the Wanda Maximoff player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Wanda Maximoff → remove Slipping Sanity from the game.\n• Discard the top 5 cards of the encounter deck. For each star icon ([star]) in the boost area discarded this way, place 1 threat on the main scheme. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Wanda Maximoff.\nPuedes adoptar la identidad de tu Alter ego. Elige:\n• Agota a Wanda Maximoff → retira del juego Al borde de la locura.\n• Descarta las 5 primeras cartas del mazo de Encuentros. Coloca 1 de Amenaza sobre el Plan principal por cada icono [star] de Aumento descartado así. Descarta esta carta.",
  },
  "15024": {
    en: "Increase the number of boost icons on each encounter card by 1. (This applies whenever boost icons are counted, not only during activations.)",
    es: "Incrementa en 1 el número de iconos de Aumento de cada carta de Encuentro. (Se aplica siempre que se cuenten iconos de Aumento, no solo durante las activaciones.)",
  },
  "15025": {
    en: "[star] Forced Response: After Luminous activates against you, discard the top card of the encounter deck. If 2 or more boost icons were discarded this way, deal yourself 1 encounter card.\n(Scarlet Witch's nemesis minion.)",
    es: "[star] Respuesta obligada: después de que Luminosa se active contra ti, descarta la primera carta del mazo de Encuentros. Si se han descartado al menos 2 iconos de Aumento de este modo, coge 1 carta de Encuentro.\n(Esbirro archienemigo de la Bruja Escarlata.)",
  },
  "15027": {
    en: "When Revealed: Find Luminous and put her into play engaged with you (search each game area where she could be, such as the encounter deck and discard pile, then shuffle). Discard the top card of the encounter deck. If 2 or more boost icons were discarded this way, Luminous activates against you.",
    es: "Cuando se muestre esta carta: localiza a Luminosa y ponla en juego enfrentada a ti (búscala en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja). Descarta la primera carta del mazo de Encuentros. Si se han descartado al menos 2 iconos de Aumento de este modo, Luminosa se activa contra ti.",
  },
  "15028": {
    en: "Prerequisite (Avenger).\nHero Action (attack): Deal 2 damage to the villain. Deal X additional damage to the villain (to a maximum of 3), where X is equal to the villain's stage number.",
    es: "Requiere (VENGADOR).\nAcción de Héroe (ataque): inflige 2 de Daño al Villano. Inflige X de Daño adicional al Villano (hasta un máximo de 3), siendo X igual al número de la etapa del Villano.",
  },
  "15029": {
    en: "Hero Interrupt: When an ally you control attacks, it gets +3 ATK for that attack. After that attack resolves, discard that ally (before it takes consequential damage).",
    es: "Interrupción de Héroe: cuando un Aliado controlado por ti ataque, recibe +3 ATQ para ese ataque. Después de resolver ese ataque, descarta a ese Aliado (antes de que sufra el Daño derivado).",
  },
  "90001": {
    en: "Toughness. (Give this character a tough status card when it enters play.)\nRonan the Accuser cannot be stunned.\nForced Interrupt: When the villain phase begins, Ronan the Accuser engages the hero with the fewest remaining hit points.\n[star] Boost: Put Ronan the Accuser into play engaged with you.",
    es: 'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)\nRonan el Acusador no puede quedar aturdido.\nInterrupción obligada: cuando empiece la fase del Villano, Ronan el Acusador se enfrenta al Héroe que tenga menos Vida restante.\n[star] Aumento: pon en juego a Ronan el Acusador enfrentado a ti.',
  },
  "90003": {
    en: "Attach to your identity.\nForced Interrupt: When an enemy initiates an attack against the attached identity, that enemy gets +1 ATK for that attack.\nForced Response: After Ronan the Accuser is defeated, discard this card.\n[star] Boost: Attach to your identity.",
    es: "Vincula esta carta a tu Superhéroe.\nInterrupción obligada: cuando un enemigo inicie un ataque contra el Superhéroe vinculado, ese enemigo recibe +1 ATQ para ese ataque.\nRespuesta obligada: después de que Ronan el Acusador sea derrotado, descarta esta carta.\n[star] Aumento: vincula esta carta a tu Superhéroe.",
  },
};
