/**
 * The written text of the Core Set's V2-style scans where it differs from the original printing (issue #1539).
 * bluefireF5ran's V2 scans print the new Core Set's wording (Hinder, Toughen, "find", upgrades that attach to an
 * identity, ...), so while a V2 scan is the picture on screen, Inspect shows that wording, in English and Spanish, and
 * the original printing beside it, which is the text the game plays. Read from the scans; faces whose text did not
 * change are left out, so they keep the card data's own text. Icons are the data's own tokens
 * (`view/card-text-display.ts`). Flavor and traits are left out: Inspect shows those from the card's own data.
 */
import { BASE_CARD_LANGUAGE, type CardLanguage } from "./card-language.js";
import type { ArtSource } from "./art-source.js";

export interface CoreV2Text {
  readonly en: string;
  readonly es?: string;
}

/** By the original scan's stem (`01081`, `01097b`). */
// The V2 frame prints an upgrade's stat bonus in a box beside the text (Armored Vest's +1 DEF); those faces start with
// the bonus as a line of its own, so the sheet still says what the card gives.
export const CORE_V2_TEXT: Readonly<Record<string, CoreV2Text>> = {
  "01002": {
    en: "When Played: Discard the top 2 cards of your deck. Add each card with a printed [mental] resource discarded this way to your hand.",
    es: "Cuando se juegue esta carta: descarta las 2 primeras cartas de tu mazo. Añade a tu mano todas las cartas con un recurso [mental] impreso que hayas descartado de este modo.",
  },
  "01007": {
    en: "When Played: Attach to a minion.\nForced Interrupt: When attached minion is defeated, remove 3 threat from a scheme.",
    es: "Cuando se juegue esta carta: vincula esta carta a un Esbirro.\nInterrupción obligada: cuando el Esbirro vinculado sea derrotado, quita 3 de Amenaza de un Plan.",
  },
  "01009": {
    en: "Prerequisite (hero form).\nWhen Played: Attach to an enemy without a copy of Webbed Up attached.\n[star] Forced Interrupt: When attached enemy would attack, discard Webbed Up instead. Then, stun that enemy.",
    es: "Requiere (identidad de Héroe).\nCuando se juegue esta carta: vincula esta carta a un enemigo que no tenga ya vinculada una copia de Envuelto en telaraña.\n[star] Interrupción obligada: cuando el enemigo vinculado vaya a atacar, en vez de eso descarta Envuelto en telaraña. Luego aturde a ese enemigo.",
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
  "01020": {
    en: "Action: Return Hellcat (this ally) to your hand.",
    es: "Acción: devuelve a Gata Infernal (este Aliado) a tu mano.",
  },
  "01027": {
    en: "Hero Action: Exhaust Focused Rage and take 1 damage → draw 1 card. (You only draw the card if you take that damage.)",
    es: "Acción de Héroe: agota la Furia concentrada y sufre 1 de Daño → roba 1 carta. (Solo robas la carta si sufres ese Daño.)",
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
    es: "[star] Respuesta obligada: después de que Hulk (este Aliado) ataque, descarta la primera carta de tu mazo. Si el recurso impreso de esa carta tiene:\n[physical] – Inflige 2 de Daño a un enemigo.\n[energy] – Inflige 1 de Daño a cada personaje.\n[mental] – Descarta a Hulk.\n[wild] – Todo lo anterior.",
  },
  "01051": {
    en: "[star] Response: After Tigra (this ally) attacks and defeats a minion, heal 1 damage from her (before she takes consequential damage).",
    es: "[star] Respuesta: después de que Tigra (este Aliado) ataque y derrote a un Esbirro, se cura 1 de Daño (antes de sufrir el Daño consecuente).",
  },
  "01053": {
    en: "Hero Action (attack): Deal 5 damage to a minion. If you paid any [physical] for this card, this attack gains overkill. (Excess damage from this attack is dealt to the villain.)",
    es: "Acción de Héroe (ataque): inflige 5 de Daño a un Esbirro. Si has pagado el coste de esta carta usando al menos 1 [physical], este ataque gana Brutalidad. (El Daño sobrante de este ataque se inflige al Villano.)",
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
    en: "Jessica Jones (this ally) gets +1 THW for each side scheme in play.",
    es: "Jessica Jones (este Aliado) recibe +1 INT por cada Plan secundario que haya en juego.",
  },
  "01060": {
    en: "Hero Action (thwart): Remove 3 threat from a scheme (4 threat instead if you paid any [mental] for this card).",
    es: "Acción de Héroe (intervención): quita 3 de Amenaza de un Plan (4 de Amenaza si has pagado el coste de esta carta usando al menos 1 [mental]).",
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
  "01098": {
    en: "Attach to Rhino.\nForced Interrupt: When any amount of damage would be dealt to Rhino, place it here instead (Rhino keeps any tough status card he has). Then, if there is at least 5 damage here, discard Armored Rhino Suit.",
    es: 'Vincula esta carta al Rino.\nInterrupción obligada: cuando vaya a infligirse cualquier cantidad de Daño al Rino, en vez de eso coloca ese Daño sobre esta carta (si el Rino tiene una carta de Estado "Duro", la conserva). Luego, si hay al menos 5 de Daño sobre esta carta, descarta la Piel blindada del Rino.',
  },
  "01099": {
    en: "Attach to Rhino.\n[star] Forced Interrupt: When Rhino attacks, the attack gains overkill. (If this attack defeats an ally, deal the damage beyond its hit points to the identity of that ally's controller.) At the end of this attack, discard Charge.",
    es: "Vincula esta carta al Rino.\n[star] Interrupción obligada: cuando el Rino ataca, su ataque gana Brutalidad. (Si este ataque derrota a un Aliado, inflige el Daño sobrante al Superhéroe del jugador que controla ese Aliado.) Al final de este ataque, descarta la Embestida.",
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
    en: "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)\n(Hazard Icon: During the Deal Encounter Cards step of the villain phase, deal 1 additional encounter card.)",
    es: "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)\n(Icono de Riesgo: durante el paso de repartir cartas de Encuentro de la fase del Villano, reparte 1 carta de Encuentro adicional.)",
  },
  "01108": {
    en: "(Crisis Icon: Player cards cannot remove threat from the main scheme.)",
    es: "(Icono de Crisis: las cartas de jugador no pueden quitar Amenaza del Plan principal.)",
  },
  "01109": {
    en: "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)\n(Acceleration Icon: During the Place Threat step of the villain phase, place 1 additional threat on the main scheme.)",
    es: "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)\n(Icono de Aceleración: durante el paso de colocar Amenaza de la fase del Villano, coloca 1 de Amenaza adicional sobre el Plan principal.)",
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
    en: "When Revealed: Discard cards from the encounter deck until a minion is discarded. Put that minion into play engaged with the first player.\n(If this scheme has at least 6[per_hero] threat on it, advance to stage 2A.)",
    es: "Cuando se muestre esta carta: descarta cartas del mazo de Encuentros hasta que se descarte un Esbirro. Pon en juego ese Esbirro enfrentado al jugador inicial.\n(Si este Plan tiene al menos 6[per_hero] de Amenaza, avanza a la etapa 2A.)",
  },
  "01116b": {
    en: "Contents: Klaw (I) and Klaw (II). (Klaw (II) and Klaw (III) instead for expert mode.) Klaw and Standard encounter sets. One modular encounter set (recommended: Masters of Evil).\nSetup: Find the Defense Network side scheme (search the encounter deck for it, then shuffle) and reveal it. Advance to stage 1B.",
    es: "Contenido: Klaw (I) y Klaw (II). (Klaw (II) y Klaw (III) para jugar en modo Experto.) Conjuntos de Encuentros normales y de Klaw. Un conjunto de Encuentros modular (recomendado: Señores del Mal).\nPreparación: localiza el Plan secundario Red de defensa (búscalo en el mazo de Encuentros y luego baraja) y muéstralo. Avanza a la etapa 1B.",
  },
  "01118": {
    en: "Attach to Klaw.\n[star] Forced Response: After Klaw attacks and damages a character, stun that character (give it a stunned status card).\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.",
    es: 'Vincula esta carta a Klaw.\n[star] Respuesta obligada: después de que Klaw ataque y cause Daño a un personaje, aturde a ese personaje (dale una carta de Estado "Aturdido").\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.',
  },
  "01119": {
    en: "Attach to Klaw.\nKlaw gains retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\nHero Action: Spend [energy] [mental] [physical] resources → discard this card.",
    es: "Vincula esta carta a Klaw.\nKlaw gana Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.",
  },
  "01120": {
    en: "Guard. (The engaged player cannot attack any villain.)\nToughness. (Give this character a tough status card when it enters play.)",
    es: 'Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\nDureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)',
  },
  "01121": {
    en: "Surge. (When Revealed: Deal yourself 1 facedown encounter card.)\n[star] Boost: Put Weapons Runner into play engaged with you.",
    es: "Oleada. (Cuando se muestre esta carta: coge 1 carta de Encuentro boca abajo.)\n[star] Aumento: pon en juego al Traficante de armas enfrentado a ti.",
  },
  "01124": {
    en: "When Revealed (Alter-Ego): Klaw heals 4 damage. If no damage was healed this way, this card gains surge (deal yourself 1 facedown encounter card).\nWhen Revealed (Hero): Take 2 damage. Klaw heals 2 damage.",
    es: "Cuando se muestre esta carta (Alter ego): Klaw se cura 4 de Daño. Si no se cura Daño de este modo, esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).\nCuando se muestre esta carta (Héroe): sufres 2 de Daño. Klaw se cura 2 de Daño.",
  },
  "01125": {
    en: "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
    es: "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  },
  "01126": {
    en: "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
    es: "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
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
  "01135": {
    en: "[star] Forced Interrupt: When Ultron attacks you, put the top card of your deck into play facedown, engaged with you as a Drone minion. Until the end of this attack, Ultron gets +1 ATK for each Drone minion engaged with you (even if another player defends).",
    es: "[star] Interrupción obligada: cuando Ultrón te ataque, pon en juego la primera carta de tu mazo boca abajo y enfrentada a ti como un Esbirro Dron. Hasta el final de este ataque, Ultrón recibe +1 ATQ por cada Esbirro Dron que esté enfrentado a ti (aunque defienda otro jugador).",
  },
  "01136": {
    en: "Each Drone minion gets +1 ATK and +1 hit point. Ultron cannot take damage while a Drone minion is in play.\nWhen Revealed: Find the Ultron's Imperative side scheme (search each game area where it could be, such as the encounter deck and discard pile, then shuffle) and reveal it.",
    es: "Cada Esbirro Dron recibe +1 ATQ y +1 de Vida. Ultrón no puede sufrir Daño mientras haya en juego un Esbirro Dron.\nCuando se muestre esta carta: localiza el Plan secundario La Directriz Ultrón (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstralo.",
  },
  "01137": {
    en: "When Revealed: Each player puts the top card of their deck into play facedown, engaged with them as a Drone minion.\n(If this scheme has at least 3[per_hero] threat on it, advance to stage 2A.)",
    es: "Cuando se muestre esta carta: cada jugador pone en juego la primera carta de su mazo boca abajo y enfrentada a él como un Esbirro Dron.\n(Si este Plan tiene al menos 3[per_hero] de Amenaza, avanza a la etapa 2A.)",
  },
  "01143": {
    en: "Guard. (The engaged player cannot attack any villain.)\nForced Interrupt: When Advanced Ultron Drone is defeated, the engaged player puts the top card of their deck into play facedown, engaged with them as a Drone minion.",
    es: "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\nInterrupción obligada: cuando el Dron avanzado de Ultrón sea derrotado, el jugador al que estaba enfrentado pone en juego la primera carta de su mazo boca abajo y enfrentada a él como un Esbirro Dron.",
  },
  "01146": {
    en: "When Revealed: Ultron heals 2 damage for each Drone minion engaged with you. If no damage was healed this way, this card gains surge (deal yourself 1 facedown encounter card).\n★ Boost: Ultron heals 1 damage for each Drone minion engaged with you.",
    es: "Cuando se muestre esta carta: Ultrón se cura 2 de Daño por cada Esbirro Dron que esté enfrentado a ti. Si no se cura Daño de este modo, esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).\n★ Aumento: Ultrón se cura 1 de Daño por cada Esbirro Dron que esté enfrentado a ti.",
  },
  "01152": {
    en: "Attach to the villain.\nForced Response: After the villain takes damage, toughen it (give it a tough status card).\nHero Action: Exhaust your hero and spend [physical][physical] resources → discard this card.",
    es: "Vincula esta carta al Villano.\nRespuesta obligada: después de que el Villano sufra Daño, dale una carta de Estado “Duro”.\nAcción de Héroe: agota tu Héroe y gasta recursos [physical][physical] → descarta esta carta.",
  },
  "01153": {
    en: "Attach to the villain.\nThe villain gains retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\nHero Action: Exhaust your hero and spend [energy][energy] resources → discard this card.",
    es: "Vincula esta carta al Villano.\nEl Villano gana Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\nAcción de Héroe: agota tu Héroe y gasta recursos [energy][energy] → descarta esta carta.",
  },
  "01155": {
    en: "Give to the T'Challa player.\nYou may flip to alter-ego form. Choose:\n• Exhaust T'Challa → remove Affairs of State from the game.\n• Choose and discard a Black Panther upgrade you control. Discard this card.",
    es: "Dale esta carta al jugador que lleva a T'Challa.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a T'Challa → retira del juego Asuntos de estado.\n• Descarta una Mejora Pantera Negra de tu elección que controles. Descarta esta carta.",
  },
  "01157": {
    en: "Killmonger cannot take damage from Black Panther upgrades.\n(Black Panther's nemesis minion.)",
    es: "Killmonger no puede sufrir Daño causado por Mejoras Pantera Negra.\n(Esbirro archienemigo de Pantera Negra.)",
  },
  "01158": {
    en: "Surge.\nWhen Revealed: Toughen the villain and each minion engaged with you (give each of them a tough status card).\n★ Boost: Toughen the villain (give it a tough status card).",
    es: "Oleada.\nCuando se muestre esta carta: dales una carta de Estado “Duro” al Villano y a todos los Esbirros que estén enfrentados a ti.\n★ Aumento: dale al Villano una carta de Estado “Duro”.",
  },
  "01160": {
    en: "Give to the Jennifer Walters player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Jennifer Walters → remove Legal Work from the game.\n• Give the main scheme 1 acceleration token. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Jennifer Walters.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Jennifer Walters → retira del juego Trabajo jurídico.\n• Asigna 1 ficha de Aceleración al Plan principal. Descarta esta carta.",
  },
  "01161": {
    en: "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
    es: "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  },
  "01162": {
    en: "X is equal to Titania's remaining hit points.\n(She-Hulk's nemesis minion.)",
    es: "X es igual a la Vida restante de Titania.\n(Esbirro archienemigo de Hulka.)",
  },
  "01165": {
    en: "Give to the Peter Parker player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Peter Parker → remove Eviction Notice from the game.\n• Discard 1 card at random from your hand. This card gains surge. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Peter Parker.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Peter Parker → retira del juego Aviso de desahucio.\n• Descarta 1 carta de tu mano al azar. Esta carta gana Oleada. Descarta esta carta.",
  },
  "01167": {
    en: "Quickstrike. (After this minion engages a player in hero form, it attacks that player.)\n(Spider-Man's nemesis minion.)",
    es: "Ataque veloz. (Después de que este Esbirro se enfrente a un jugador en forma de Héroe, ataca a ese jugador.)\n(Esbirro archienemigo de Spiderman.)",
  },
  "01168": {
    en: "When Revealed: Stun your hero (give it a stunned status card). If Vulture is in play, this card gains surge.\n★ Boost: If this activation deals damage to a friendly character, stun that character (give it a stunned status card).",
    es: "Cuando se muestre esta carta: aturde a tu Héroe (dale una carta de Estado “Aturdido”). Si el Buitre está en juego, esta carta gana Oleada.\n★ Aumento: si esta activación inflige Daño a un personaje amigo, aturde a ese personaje (dale una carta de Estado “Aturdido”).",
  },
  "01170": {
    en: "Give to the Tony Stark player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Tony Stark → remove Business Problems from the game.\n• Exhaust each upgrade you control. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Tony Stark.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Tony Stark → retira del juego Problemas de negocios.\n• Agota todas las Mejoras que controles. Descarta esta carta.",
  },
  "01171": {
    en: "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
    es: "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  },
  "01172": {
    en: "Retaliate 1. (After this character is attacked, deal 1 damage to the attacker.)\n(Iron Man's nemesis minion.)",
    es: "Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\n(Esbirro archienemigo de Iron Man.)",
  },
  "01175": {
    en: "Give to the Carol Danvers player.\nYou may flip to alter-ego form. Choose:\n• Exhaust Carol Danvers → remove Family Emergency from the game.\n• You are stunned. This card gains surge. Discard this card.",
    es: "Dale esta carta al jugador que lleva a Carol Danvers.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Carol Danvers → retira del juego Emergencia familiar.\n• Quedas aturdido. Esta carta gana Oleada. Descarta esta carta.",
  },
  "01176": {
    en: "[star] Hinder 1[per_hero]. (This card enters play with 1[per_hero] additional threat on it.)",
    es: "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  },
  "01177": {
    en: "[star] Forced Response: After Yon-Rogg attacks, place 1 threat on The Psyche-Magnitron.\n(Captain Marvel's nemesis minion.)",
    es: "[star] Respuesta obligada: después de que Yon-Rogg ataque, coloca 1 de Amenaza sobre El psicomagnetrón.\n(Esbirro archienemigo de la Capitana Marvel.)",
  },
  "01178": {
    en: "Surge.\nWhen Revealed: Place 1 threat on the main scheme.\n★ Boost: If the villain is making an undefended attack, place 1 threat on the main scheme.",
    es: "Oleada.\nCuando se muestre esta carta: coloca 1 de Amenaza sobre el Plan principal.\n★ Aumento: si el Villano está efectuando un ataque no defendido, coloca 1 de Amenaza sobre el Plan principal.",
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
    en: "When Revealed: If M.O.D.O.K. is not in play, find him and put him into play engaged with you.",
    es: "Cuando se muestre esta carta: si MODOK no está en juego, localízalo y ponlo en juego enfrentado a ti.",
  },
  "01184": {
    en: "Retaliate 2. (After this character is attacked, deal 2 damage to the attacker.)",
    es: "Represalia 2. (Después de que se ataque a este personaje, inflige 2 de Daño al atacante.)",
  },
  "01185": {
    en: "Surge. (When Revealed: Deal yourself 1 facedown encounter card.)\nAttach to the minion with the highest printed hit points and without another Biomechanical Upgrades attached.\nForced Interrupt: When attached minion would be defeated, heal all damage from it instead, then discard this card.",
    es: "Oleada. (Cuando se muestre esta carta: coge 1 carta de Encuentro boca abajo.)\nVincula esta carta al Esbirro que tenga el valor impreso más alto de Vida y que no tenga ya vinculada otra carta de Mejoras biomecánicas.\nInterrupción obligada: cuando el Esbirro vinculado vaya a ser derrotado, en vez de eso cúrale todo el Daño y luego descarta esta carta.",
  },
  "01187": {
    en: "When Revealed (Alter-Ego): This card gains surge (deal yourself 1 facedown encounter card).\nWhen Revealed (Hero): The villain attacks you.",
    es: "Cuando se muestre esta carta (Alter ego): esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).\nCuando se muestre esta carta (Héroe): el Villano te ataca.",
  },
  "01188": {
    en: "When Revealed: Discard an upgrade or support you control. If no cards were discarded this way, this card gains surge (deal yourself 1 facedown encounter card).",
    es: "Cuando se muestre esta carta: descarta una Mejora o Apoyo que controles. Si no se descarta ninguna carta de este modo, esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).",
  },
  "01189": {
    en: "When Revealed (Alter-Ego): This card gains surge (deal yourself 1 facedown encounter card).\nWhen Revealed (Hero): The villain and each minion engaged with you attacks you.",
    es: "Cuando se muestre esta carta (Alter ego): esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).\nCuando se muestre esta carta (Héroe): el Villano y todos los Esbirros que estén enfrentados a ti te atacan.",
  },
  "01191": {
    en: "Surge. (When Revealed: Deal yourself 1 facedown encounter card.)\nWhen Revealed: Exhaust your identity card.",
    es: "Oleada. (Cuando se muestre esta carta: coge 1 carta de Encuentro boca abajo.)\nCuando se muestre esta carta: agota tu carta de Superhéroe.",
  },
  "01193": {
    en: "Surge. (When Revealed: Deal yourself 1 facedown encounter card.)\nWhen Revealed: Reveal the top card of the encounter deck.",
    es: "Oleada. (Cuando se muestre esta carta: coge 1 carta de Encuentro boca abajo.)\nCuando se muestre esta carta: muestra la primera carta del mazo de Encuentros.",
  },
};

/** The stem of the Core Set scan a V2-style picture stands in for, or null when the picture is not a V2 one. */
export function coreV2ScanOf(art: ArtSource | null): string | null {
  return art ? (/\/bundles\/cards\/(01\d{3}[a-z]?)-v2\.png$/.exec(art.url)?.[1] ?? null) : null;
}

/**
 * The V2 wording of the picture on screen in `lang` (English where the Spanish was not read), or null when the picture
 * is not a V2 scan or its wording is the original's.
 */
export function coreV2TextOf(art: ArtSource | null, lang: CardLanguage = BASE_CARD_LANGUAGE): string | null {
  const scan = coreV2ScanOf(art);
  return scan === null ? null : coreV2WordingOfScan(scan, lang);
}

/** The V2 wording in `lang` for the original scan `stem` (English where the Spanish was not read), whatever style is on. */
export function coreV2WordingOfScan(stem: string, lang: CardLanguage = BASE_CARD_LANGUAGE): string | null {
  const text = Object.hasOwn(CORE_V2_TEXT, stem) ? CORE_V2_TEXT[stem]! : null;
  return text === null ? null : lang === "es" ? (text.es ?? text.en) : text.en;
}
