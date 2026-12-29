/**
 * The Spanish wording of every V2-style scan whose rules text differs from the official printing in either language,
 * by the V2 scan's file name (`art/v2-scans.ts`): bluefireF5ran's own list (issue #1539). A scan filed twice under two
 * codes is listed once, under the one the game draws. Data only, loaded on demand: `art/v2-text.ts` says how it is used.
 */
export const V2_TEXT_ES: Readonly<Record<string, string>> = {
  "10002":
    "Sólo puedes gastar recursos [physical] para pagar el coste de esta carta (ninguno si su coste se reduce a 0).\nAcción de Héroe (ataque): inflige tanto Daño a un enemigo como tu ATQ.",
  "10006":
    "Acción de Héroe: prepara a Hulk. Si has pagado el coste de esta carta exclusivamente con recursos [physical] (al menos 1), roba 1 carta.",
  "10009":
    "+1 ATQ.\nRequiere (identidad de Héroe).\nRespuesta obligada: después de que cambies de identidad, descarta esta carta.",
  "10010":
    "Recibes +4 de Vida. (Esto aumenta tu Vida máxima y tu Vida restante.)\nHulk gana Represalia 1. (Después de que se le ataque, inflige 1 de Daño al atacante.)",
  "10011": "[star] Respuesta: después de que Vigor (este Aliado) ataque, quita 1 de Amenaza de un Plan.",
  "10012":
    "Respuesta obligada: después de que El Vigía (este Aliado) entre en juego controlado por ti, coge 1 carta de Encuentro boca abajo.",
  "10013": "Hulka (este Aliado) recibe +1 ATQ por cada ficha de Daño que haya sobre esta carta.",
  "10014":
    'Acción de Héroe (ataque): inflige 4 de Daño a un enemigo. Si has pagado el coste de esta carta exclusivamente con recursos [physical], aturde a ese enemigo (dale una carta de Estado "Aturdido") y roba 1 carta.',
  "10016":
    "Respuesta de Héroe (intervención): después de que el Villano te ataque, quita tanta Amenaza de un Plan como la cantidad de Daño que hayas sufrido a consecuencia de ese ataque (hasta un máximo de 5).",
  "10018":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Destreza marcial.\nRecurso: agota Destreza marcial → genera un recurso [physical] para un Evento que tenga el rasgo ATAQUE.",
  "10025":
    "Dale esta carta al jugador que lleva a Bruce Banner.\nCambia de identidad (dale la vuelta a tu carta de Superhéroe).\n• Si eres Bruce Banner, descarta 2 cartas de tu mano. Descarta esta carta.\n• Si eres Hulk, agota tu Héroe. Descarta esta carta.",
  "10026":
    "[star] Respuesta obligada: después de que la Abominación te ataque, descarta la primera carta de tu mazo. Si se ha descartado un recurso [physical] de este modo, sufres 2 de Daño.\n(Esbirro archienemigo de Hulk.)",
  "10028":
    "Cuando se muestre esta carta: el enemigo que tenga la puntuación más alta de ATQ ataca al Héroe o Aliado que tenga la puntuación más alta de ATQ (en caso de empate, decide el jugador inicial; si nadie defiende al Aliado, éste sufre el Daño). Si no se produce ningún ataque de este modo, esta carta gana Oleada.",
  "10030":
    "Requiere (VENGADOR). (Juega esta carta sólo si tu identidad tiene el rasgo VENGADOR.)\nAcción de Héroe: cura 1 de Daño a un Aliado y prepáralo.",
  "10031":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Armadura electrostática.\nRespuesta: después de que defiendas contra un ataque, inflige 1 de Daño al personaje atacante.",
  "11001":
    "Dureza.\n[star] Interrupción obligada: cuando Kang te ataque, elige entre colocar 1 de Amenaza sobre el Plan principal o que Kang reciba +2 ATQ para este ataque.\nCuando se derrote esta carta: el Plan principal avanza a la etapa 2 al final de la fase.",
  "11005":
    "Dureza.\n[star] Los ataques de este Villano ganan Penetrante.\nCuando se derrote esta carta: retira del juego La actual guerra del futuro. Al final de la fase, únete a otra zona de partida.",
  "11008":
    "Interrupción obligada: cuando vaya a colocarse una ficha de Aceleración sobre otro Plan, en vez de eso se coloca sobre esta carta.\nNingún jugador puede unirse a esta zona de partida a menos que sea la única que queda. Cuando todos los jugadores se hayan unido a esta zona de partida, este Plan avanza a la etapa 4A.",
  "11009":
    "Respuesta obligada: después de que se complete esta etapa, coloca 1 copia apartada de El dominio de Kang boca abajo debajo de la etapa 4A. Al final de la fase, retira del juego a Kang (Inmortus) y esta etapa, y combina tu zona de partida con otra zona de partida.\nSi todos los jugadores presentes en esta etapa son derrotados, esta etapa se completa.",
  "11015":
    "Vincula esta carta a Kang.\n[star] Interrupción obligada: cuando Kang ataque, su ataque gana Brutalidad. Si este ataque inflige Daño a un Héroe, éste queda aturdido. Después de este ataque, descarta Arma del futuro.",
  "11017": 'Guardia. Represalia 1.\n[star] Aumento: dale a Kang una carta de Estado "Duro".',
  "11019":
    "Cuando se muestre esta carta: coloca las 8 primeras cartas de tu mazo boca abajo debajo de esta carta (no puedes mirarlas).\nAcción de Alter ego: descarta un recurso [mental] de tu mano → descarta esta Obligación. (Todas las cartas que haya boca abajo debajo de esta Obligación se descartan.)",
  "11020":
    "No puedes jugar cartas específicas de Héroes. (Sí puedes usar el mazo de Invocaciones.)\nAcción de Alter ego: descarta una carta específica de un Héroe de tu mano → descarta esta Obligación.",
  "11021":
    "Cuando se muestre esta carta: descarta la carta de mayor coste que controles y luego colócala boca abajo debajo de esta carta.\nAcción de Alter ego: descarta un recurso [energy] de tu mano → descarta esta Obligación. (Todas las cartas que haya boca abajo debajo de esta Obligación se descartan.)",
  "11022":
    'Los jugadores no pueden aplicar las capacidades de tipo "Acción de Alter ego" que haya en las cartas de Obligación.\nCuando se muestre esta carta: cada jugador debe elegir entre descartar 1 carta al azar de su mano o bien colocar 2 de Amenaza sobre esta carta.',
  "11029":
    "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)\nCuando se muestre esta carta: cada jugador busca una Obligación distinta en el mazo y la pila de descartes de Encuentros y la muestra. Baraja el mazo de Encuentros.",
  "11032":
    'Dureza.\n[star] Los ataques del Tiranosaurio rex ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  "11039":
    "Dureza.\n[star] Interrupción obligada: cuando Kang te ataque, elige entre colocar 1 de Amenaza sobre el Plan principal o que Kang reciba +2 ATQ para este ataque.\nCuando se derrote esta carta: los jugadores ganan la partida.",
  "11041":
    'Dureza. Infame. (Cuando este Esbirro se active, dale una carta de aumento.)\n[star] Aumento: dale a este enemigo una carta de Estado "Duro" y otra carta de aumento.',
  "11046":
    "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)\nCuando se muestre esta carta: descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Esbirro Temporal. Muestra ese Esbirro.",
  "11047":
    "Dureza. Infame. (Cuando este Esbirro se active, dale una carta de aumento.)\n[star] Kang (Amo del tiempo) recibe +1 PLA y +1 ATQ por cada Obligación que haya en tu zona de juego.",
  "11048":
    "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.) Oleada.\n[star] Aumento: coge 1 carta de Encuentro boca abajo.",
  "11051":
    "Cuando se muestre esta carta: Kang (Amo del tiempo) se activa contra ti. Si Kang (Amo del tiempo) no está en juego, localízalo (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y ponlo en juego enfrentado a ti.",
  "12002":
    "Cuando se juegue esta carta: puedes infligir 2 de Daño a un enemigo si tu identidad de Héroe es GIGANTE, o quitar 2 de Amenaza de un Plan si tu identidad de Héroe es DIMINUTO.",
  "12003":
    "Requiere (identidad de Héroe GIGANTE). (Juega esta carta sólo si tu identidad de Héroe es GIGANTE.)\nAcción de Héroe (ataque): inflige 1 de Daño a cada Esbirro. Inflige 8 de Daño a un enemigo.",
  "12004":
    'Requiere (identidad de Héroe DIMINUTO). (Juega esta carta sólo si tu identidad de Héroe es DIMINUTO.)\nAcción de Héroe (intervención): quita 2 de Amenaza de un Plan. Quita 1 de Amenaza adicional de ese Plan por cada Apoyo "Ejército de hormigas" que controles.',
  "12010":
    "Acción de Héroe: si tu identidad de Héroe es GIGANTE, agota esta carta y gasta recursos [physical][physical] → aturde a un enemigo.\nAcción de Héroe: si tu identidad de Héroe es DIMINUTO, agota esta carta y gasta recursos [energy][energy] → confunde a un enemigo.",
  "12011":
    "[star] El Hombre Hormiga (este Aliado) recibe +1 de Vida por cada contador Pym que tenga encima.\nInterrupción: cuando el Hombre Hormiga entre en juego, coloca sobre él 1 contador Pym (hasta un máximo de 4) por cada recurso que hayas pagado de más.",
  "12012": "[star] El Hombre Gigante (este Aliado) recibe +2 ATQ mientras tenga al menos 3 de Vida restante.",
  "12013": "[star] Ronin (este Aliado) recibe +1 INT y +1 ATQ mientras tenga vinculada una Mejora.",
  "12014":
    "Requiere (VENGADOR). (Juega esta carta sólo si tu identidad tiene el rasgo VENGADOR.)\nAguijón (este Aliado) no se cuenta de cara a tu límite de Aliados.",
  "12016":
    "Respuesta de Héroe: después de que cambies de identidad, tu Héroe recibe +1 INT, +1 ATQ y +1 DEF hasta el final de la ronda.",
  "12017":
    "Cuando se juegue esta carta: vincula esta carta a un Aliado VENGADOR que no tenga ya vinculada una copia de Guanteletes de energía.\nRespuesta: después de que el Aliado vinculado ataque o intervenga, inflige 1 de Daño a un enemigo.",
  "12018":
    "Cuando se juegue esta carta: vincula esta carta a un Aliado que no tenga ya vinculada una copia de Traje reforzado.\nEl Aliado vinculado recibe +2 de Vida (máxima y restante).",
  "12025":
    "Dale esta carta al jugador que lleva a Scott Lang.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Scott Lang → retira del juego Cuidar de Cassie.\n• Descarta 1 carta de tu mano. No puedes cambiar de identidad hasta que acabe tu próximo turno. Descarta esta carta.",
  "12027":
    "Mientras tu identidad de Héroe sea Gigante, Chaqueta Amarilla gana el rasgo Gigante y Represalia 1.\n[star] Mientras tu identidad de Héroe sea Diminuto, Chaqueta Amarilla gana el rasgo Diminuto y recibe +1 ATQ.\n(Esbirro archienemigo del Hombre Hormiga.)",
  "12028":
    "Vincula esta carta a Chaqueta Amarilla si es posible. Si no es posible, vincula esta carta al Villano.\nUsos (3 contadores de Tamaño).\n[star] Respuesta obligada: después de que el enemigo vinculado se active, quita 1 contador de Tamaño de esta carta.",
  "12031":
    "Respuesta de Héroe (intervención): después de que cambies de identidad, quita 3 de Amenaza de un Plan (4 de Amenaza si has pagado el coste de esta carta usando al menos 1 [mental]).",
  "12032":
    'Requiere (VENGADOR).\nAcción de Héroe: dale una carta de Estado "Duro" a no más de X personajes amigos (hasta un máximo de 3 personajes), siendo X igual al número de la etapa del Villano.',
  "13002":
    "[star] Mientras tu identidad de Héroe sea GIGANTE, el Hombre Hormiga (este Aliado) gana el rasgo GIGANTE y recibe +1 ATQ.\n[star] Mientras tu identidad de Héroe sea DIMINUTO, el Hombre Hormiga gana el rasgo DIMINUTO y recibe +1 INT.",
  "13006":
    "Acción de Héroe (ataque): si tu identidad de Héroe es Gigante, inflige un total de 4 de Daño repartido entre enemigos de tu elección.\nAcción de Héroe (ataque): si tu identidad de Héroe es Diminuto, inflige 5 de Daño a un enemigo.",
  "13008":
    'Mientras tu identidad de Héroe sea GIGANTE, ganas Represalia 1. (Después de que se te ataque, inflige 1 de Daño al atacante.)\nMientras tu identidad de Héroe sea DIMINUTO, tus ataques básicos ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  "13011":
    "Cuando se juegue esta carta: puedes infligir 2 de Daño al Villano (3 de Daño si has pagado el coste de esta carta usando al menos 1 [physical]).",
  "13012":
    "[star] La Avispa (este Aliado) recibe +1 de Vida por cada contador Pym que tenga encima.\nInterrupción: cuando la Avispa entre en juego, coloca sobre ella 1 contador Pym (hasta un máximo de 3) por cada recurso [energy] que hayas pagado de más.",
  "13014":
    "Respuesta de Héroe (ataque): después de que cambies de identidad, inflige 3 de Daño a un enemigo (4 de Daño si has pagado el coste de esta carta usando al menos 1 [physical]).",
  "13018": "Cuando se juegue esta carta: puedes robar 1 carta.",
  "13019":
    "Cuando se juegue esta carta: puedes elegir entre INT o ATQ. Spiderman (este Aliado) recibe +2 para el atributo elegido hasta el final de la fase.",
  "13026":
    "Dale esta carta al jugador que lleva a Nadia Van Dyne.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Nadia Van Dyne → retira del juego Sueños rojos.\n• Descarta de tu mano cada carta con un recurso [mental] impreso y sufre 1 de Daño. Descarta esta carta.",
  "13028":
    "Guardia.\nInterrupción obligada: cuando la Escarabajo sea derrotada, el jugador que la haya derrotado elige entre gastar un recurso [physical] o bien añadir la Escarabajo al mazo de Encuentros y barajarlo.\n(Esbirro archienemigo de la Avispa.)",
  "13031":
    "Requiere (VENGADOR).\nAcción de Héroe (intervención): quita 2 de Amenaza del Plan principal. Quita X de Amenaza adicional del Plan principal (hasta un máximo de 3), siendo X igual al número de la etapa del Villano.",
  "13033": 'Respuesta de Héroe: después de que cambies de identidad, dale a tu Héroe una carta de Estado "Duro".',
  "14002":
    "[star] Interrupción: cuando uses uno de los atributos básicos de la Bruja Escarlata (este Aliado), descarta la primera carta del mazo de Encuentros. Por cada icono de Aumento que se descarte de este modo, la Bruja Escarlata recibe +1 a ese atributo para este uso.",
  "14004":
    "Acción de Héroe: elige dos de las siguientes opciones (puedes elegir la misma dos veces):\n• Inflige 2 de Daño a un enemigo.\n• Quita 2 de Amenaza de un Plan.",
  "14006": 'Acción de Héroe: aturde a X enemigos (dale a cada uno una carta de Estado "Aturdido").',
  "14007":
    "Acción de Alter ego: agota Industrias Serval → coge 2 cartas de Mercurio de tu pila de descartes, añádelas a tu mazo y barájalo.",
  "14008": "+1 DEF.",
  "14010": "+1 INT.",
  "14011": "+1 ATQ.",
  "14012":
    "Respuesta: después de que el Hombre Múltiple (este Aliado) entre en juego, busca en tu mazo y tu mano una copia del Hombre Múltiple y ponla en juego. (Si has buscado en tu mazo, barájalo.)",
  "14013": "Acción: gasta un recurso [mental] → cura hasta 2 de Daño a Warlock (este Aliado).",
  "14014":
    'Interrupción de Héroe (defensa): cuando defiendas contra un ataque, recibes +2 DEF para este ataque. Si el ataque no te inflige Daño, aturde al enemigo atacante (dale una carta de Estado "Aturdido").',
  "14015":
    "Interrupción de Héroe (defensa): cuando vayas a sufrir cualquier cantidad de Daño, evita 3 de ese Daño. Si has pagado el coste de esta carta usando al menos 1 [energy], inflige 1 de Daño a un enemigo.",
  "14017":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Nervios de acero.\nRecurso: agota Nervios de acero → genera un recurso [energy] para un Evento que tenga el rasgo DEFENSA.",
  "14024":
    "Dale esta carta al jugador que lleva a Pietro Maximoff.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Pietro Maximoff → retira del juego Vivir con prisa.\n• Agota tu identidad. No puedes prepararla hasta que termine tu próximo turno. Descarta esta carta.",
  "14025": "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)",
  "14026":
    "Incitar 2. (Cuando se muestre esta carta, coloca 2 de Amenaza sobre el Plan principal.)\nCuando se muestre esta carta: cada jugador debe elegir entre sufrir 2 de Daño indirecto o agotar su carta de Superhéroe.\n(Esbirro archienemigo de Mercurio.)",
  "14028":
    "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)\nCuando se muestre esta carta: descarta 2 cartas de tu mano y agota tu carta de Superhéroe.\n[star] Aumento: elige entre gastar recursos [physical] [physical] o agotar tu carta de Superhéroe.",
  "14029":
    '+1 ATQ.\nTus ataques básicos ganan Penetrante. (Descarta las cartas de Estado "Duro" del objetivo antes de infligir el Daño.)\nRespuesta obligada: después de que realices un ataque básico, descarta Fuerza bruta.',
  "14030":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Sentido de la justicia.\nRecurso: agota Sentido de la justicia → genera un recurso [mental] para un Evento que tenga el rasgo INTERVENCIÓN.",
  "14031":
    "Requiere (VENGADOR).\nAcción de Héroe: cura 1 de Daño a no más de X personajes amigos (hasta un máximo de 3 personajes), siendo X igual al número de la etapa del Villano.",
  "15002": "Acción: prepara a Mercurio (este Aliado). (Límite de una vez por fase.)",
  "15004":
    "Acción de Héroe: descarta las 3 primeras cartas del mazo de Encuentros. Luego, según los iconos de Aumento de cada una:\n• 0, inflige 2 de Daño a un enemigo.\n• 1, quita 2 de Amenaza de un Plan.\n• 2, roba 1 carta.\n• 3+, coloca una carta de Estado sobre un personaje.",
  "15010": "[star] Respuesta: después de que Veloz (este Aliado) intervenga, prepáralo. (Límite de una vez por ronda.)",
  "15011":
    "[star] Respuesta: después de que Wiccan (este Aliado) intervenga, descarta la primera carta del mazo de Encuentros. Por cada icono de Aumento que se haya descartado de este modo, inflige 1 de Daño a un enemigo.",
  "15012":
    "Acción de Héroe (intervención): quita 6 de Amenaza del Plan principal. Si has pagado el coste de esta carta usando al menos 1 [mental], esta intervención ignora el icono de Crisis ([crisis]).",
  "15013":
    "Acción de Héroe (intervención): quita 2 de Amenaza de un Plan. Si has pagado el coste de esta carta usando al menos 1 [mental], quita 2 de Amenaza de un Plan distinto.",
  "15019":
    "Requiere (MÍSTICO). (Juega esta carta sólo si tu identidad tiene el rasgo MÍSTICO.)\nAcción: roba 2 cartas. Elige 1 carta de tu mano y descártala.",
  "15023":
    "Dale esta carta al jugador que lleva a Wanda Maximoff.\nPuedes adoptar la identidad de tu Alter ego. Elige:\n• Agota a Wanda Maximoff → retira del juego Al borde de la locura.\n• Descarta las 5 primeras cartas del mazo de Encuentros. Coloca 1 de Amenaza sobre el Plan principal por cada icono [star] de Aumento descartado así. Descarta esta carta.",
  "15024":
    "Incrementa en 1 el número de iconos de Aumento de cada carta de Encuentro. (Se aplica siempre que se cuenten iconos de Aumento, no solo durante las activaciones.)",
  "15025":
    "[star] Respuesta obligada: después de que Luminosa se active contra ti, descarta la primera carta del mazo de Encuentros. Si se han descartado al menos 2 iconos de Aumento de este modo, coge 1 carta de Encuentro.\n(Esbirro archienemigo de la Bruja Escarlata.)",
  "15027":
    "Cuando se muestre esta carta: localiza a Luminosa y ponla en juego enfrentada a ti (búscala en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja). Descarta la primera carta del mazo de Encuentros. Si se han descartado al menos 2 iconos de Aumento de este modo, Luminosa se activa contra ti.",
  "15028":
    "Requiere (VENGADOR).\nAcción de Héroe (ataque): inflige 2 de Daño al Villano. Inflige X de Daño adicional al Villano (hasta un máximo de 3), siendo X igual al número de la etapa del Villano.",
  "15029":
    "Interrupción de Héroe: cuando un Aliado controlado por ti ataque, recibe +3 ATQ para ese ataque. Después de resolver ese ataque, descarta a ese Aliado (antes de que sufra el Daño derivado).",
  "90001":
    'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)\nRonan el Acusador no puede quedar aturdido.\nInterrupción obligada: cuando empiece la fase del Villano, Ronan el Acusador se enfrenta al Héroe que tenga menos Vida restante.\n[star] Aumento: pon en juego a Ronan el Acusador enfrentado a ti.',
  "90003":
    "Vincula esta carta a tu Superhéroe.\nInterrupción obligada: cuando un enemigo inicie un ataque contra el Superhéroe vinculado, ese enemigo recibe +1 ATQ para ese ataque.\nRespuesta obligada: después de que Ronan el Acusador sea derrotado, descarta esta carta.\n[star] Aumento: vincula esta carta a tu Superhéroe.",
  "01002":
    "Cuando se juegue esta carta: descarta las 2 primeras cartas de tu mazo. Añade a tu mano todas las cartas con un recurso [mental] impreso que hayas descartado de este modo.",
  "01007":
    "Cuando se juegue esta carta: vincula esta carta a un Esbirro.\nInterrupción obligada: cuando el Esbirro vinculado sea derrotado, quita 3 de Amenaza de un Plan.",
  "01008":
    "Usos (3 contadores de Telaraña). (Entra en juego con 3 contadores. Cuando se acaben, descarta esta carta.)\nRecurso de Héroe: agota los Lanzarredes y quítales 1 contador de Telaraña → genera un recurso [wild].",
  "01009":
    "Requiere (identidad de Héroe).\nCuando se juegue esta carta: vincula esta carta a un enemigo que no tenga ya una copia vinculada.\n[star] Interrupción obligada: cuando el enemigo vinculado vaya a atacar, en vez de eso descarta esta carta. Luego aturde a ese enemigo.",
  "01011": 'Cuando se juegue esta carta: puedes confundir al Villano (dale una carta de Estado "Confundido").',
  "01013":
    "Acción de Héroe (ataque): inflige 5 de Daño a un enemigo. Si has pagado el coste de esta carta usando al menos 1 [energy], roba 1 carta.",
  "01016": "+1 DEF.\n[star] Si tienes el rasgo AÉREO, esta carta te otorga +1 DEF adicional (hasta +2 DEF).",
  "01018":
    "Máximo de 1 por jugador.\nAcción: gasta X recursos [energy] → coloca X contadores de Energía sobre esta carta.\nAcción de Héroe (ataque): descarta esta carta → inflige 2 de Daño a un enemigo por cada contador de Energía que tenga (hasta un máximo de 10).",
  "01020": "Acción: devuelve a Gata Infernal (este Aliado) a tu mano.",
  "01026":
    "Acción de Alter ego: agota la División de Derecho Superhumano y gasta un recurso [mental] → quita 2 de Amenaza de un Plan.",
  "01027":
    "Acción de Héroe: agota la Furia concentrada y sufre 1 de Daño → roba 1 carta. (Sólo robas la carta si sufres ese Daño.)",
  "01028":
    '+2 ATQ.\n[star] Respuesta obligada: después de que Hulka ataque, descarta la Fuerza sobrehumana → aturde al enemigo atacado (dale una carta de Estado "Aturdido"). (Si ese enemigo no puede ser aturdido, la Fuerza sobrehumana no se descarta.)',
  "01029a":
    "Recibes +1 al tamaño de tu mano por cada Mejora TECNOLOGÍA que controles (hasta un máximo de +6 al tamaño de tu mano).",
  "01030": "Acción: agota a Máquina de Guerra (este Aliado) e inflígele 2 de Daño → inflige 1 de Daño a cada enemigo.",
  "01036": "Recibes +6 de Vida. (Esto aumenta tu Vida máxima y tu Vida restante.)",
  "01039":
    "Recibes +1 de Vida. (Esto aumenta tu Vida máxima y tu Vida restante.)\nAcción de Héroe: agota las Botas propulsoras y gasta un recurso [mental] → ganas el rasgo AÉREO hasta el final de la fase.",
  "01040a": "Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)",
  "01040b": "Previsión — Preparación: busca en tu mazo una Mejora PANTERA NEGRA y añádela a tu mano. (Baraja el mazo.)",
  "01041": "Cuando se juegue esta carta: puedes buscar una Mejora en tu mazo y añadirla a tu mano. (Baraja el mazo.)",
  "01043a":
    'Acción de Héroe: resuelve la capacidad "Especial" de todas las Mejoras PANTERA NEGRA que controles (en el orden que prefieras). (Resolver cada capacidad es un paso dentro de esta secuencia.)',
  "01043b":
    'Acción de Héroe: resuelve la capacidad "Especial" de todas las Mejoras PANTERA NEGRA que controles (en el orden que prefieras). (Resolver cada capacidad es un paso dentro de esta secuencia.)',
  "01043c":
    'Acción de Héroe: resuelve la capacidad "Especial" de todas las Mejoras PANTERA NEGRA que controles (en el orden que prefieras). (Resolver cada capacidad es un paso dentro de esta secuencia.)',
  "01043d":
    'Acción de Héroe: resuelve la capacidad "Especial" de todas las Mejoras PANTERA NEGRA que controles (en el orden que prefieras). (Resolver cada capacidad es un paso dentro de esta secuencia.)',
  "01050":
    "[star] Respuesta obligada: después de que Hulk ataque, descarta la primera carta de tu mazo. Si su recurso impreso tiene:\n[physical] – Inflige 2 de Daño a un enemigo.\n[energy] – Inflige 1 de Daño a cada personaje.\n[mental] – Descarta a Hulk.\n[wild] – Todo lo anterior.",
  "01051":
    "[star] Respuesta: después de que Tigra (este Aliado) ataque y derrote a un Esbirro, se cura 1 de Daño (antes de sufrir el Daño derivado).",
  "01053":
    "Acción de Héroe (ataque): inflige 5 de Daño a un Esbirro. Si has pagado el coste de esta carta usando al menos 1 [physical], este ataque gana Brutalidad. (El Daño sobrante de este ataque se inflige al Villano.)",
  "01055":
    "Máximo de 2 por mazo.\nEl número de recursos generados por esta carta se duplica al pagar el coste de una carta de Agresividad (roja).",
  "01056":
    "Usos (3 contadores de Ataque). (Entra en juego con 3 contadores. Cuando se acaben, descarta esta carta.)\nAcción: agota la Unidad táctica y quítale 1 contador de Ataque → inflige 2 de Daño a un enemigo.",
  "01057":
    "+1 ATQ.\nCuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Entrenamiento de combate.",
  "01058": "[star] Respuesta: después de que Daredevil (este Aliado) intervenga, inflige 1 de Daño a un enemigo.",
  "01059": "[star] Jessica Jones (este Aliado) recibe +1 INT por cada Plan secundario que haya en juego.",
  "01060":
    "Acción de Héroe (intervención): quita 3 de Amenaza de un Plan (4 de Amenaza si has pagado el coste de esta carta usando al menos 1 [mental]).",
  "01064":
    "Usos (3 contadores de Escucha). (Entra en juego con 3 contadores. Cuando se acaben, descarta esta carta.)\nAcción: agota el Equipo de vigilancia y quítale 1 contador de Escucha → quita 1 de Amenaza de un Plan.",
  "01065":
    "+1 INT.\nCuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Intuición heroica.",
  "01066":
    "Cuando se juegue esta carta: coloca 4 contadores de Flechas sobre esta carta.\nRespuesta: después de que entre en juego un Esbirro, quítale 1 contador de Flechas a Ojo de Halcón (este Aliado) → inflige 2 de Daño a ese Esbirro.",
  "01067": "Cuando se juegue esta carta: cada jugador roba 1 carta.",
  "01068":
    "Acción: gasta un recurso [energy] → elige entre INT o ATQ. Hasta el final de la fase, La Visión (este Aliado) recibe un +2 para el atributo elegido. (Límite de una vez por ronda.)",
  "01074":
    "+1 INT. +1 ATQ.\nCuando se juegue esta carta: vincula esta carta a un Aliado que no tenga ya vinculada una copia de Inspiración.",
  "01075":
    "Interrupción: cuando se muestre una carta del mazo de Encuentros, agota a la Viuda Negra (este Aliado) y gasta un recurso [mental] → anula los efectos de esa carta y descártala. Luego muestra otra carta del mazo de Encuentros.",
  "01076": 'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)',
  "01081":
    "+1 DEF.\nCuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Chaleco blindado.",
  "01083": 'Cuando se juegue esta carta: puedes aturdir a un enemigo (dale una carta de Estado "Aturdido").',
  "01084":
    "Cuando se juegue esta carta: elige una de estas opciones: quita 2 de Amenaza de un Plan, roba 3 cartas o inflige 4 de Daño a un enemigo. Al final de la ronda, si Nick Furia (este Aliado) aún sigue en juego, descártalo.",
  "01094": "(Recuerda fijar el medidor de Vida del Rino en 14 de Vida por jugador.)",
  "01095":
    "Cuando se muestre esta carta: localiza el Plan secundario Arramblar con todo (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstralo. (Recuerda fijar el medidor de Vida del Rino en 15 de Vida por jugador.)",
  "01096":
    'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)\nCuando se muestre esta carta: aturde a todos los Héroes (dales una carta de Estado "Aturdido").',
  "01097b":
    "Contenido: Rino (I) y Rino (II). (Rino (II) y Rino (III) para jugar en modo Experto.) Conjuntos de Encuentros normales y del Rino. Un conjunto de Encuentros modular (recomendado: Amenaza de bomba).\nPreparación: avanza a la etapa 1B.",
  "01098":
    'Vincula esta carta al Rino.\nInterrupción obligada: cuando vaya a infligirse cualquier cantidad de Daño al Rino, en vez de eso coloca ese Daño sobre esta carta (si el Rino tiene una carta de Estado "Duro", la conserva). Luego, si hay al menos 5 de Daño sobre esta carta, descarta la Piel blindada del Rino.',
  "01099":
    "Vincula esta carta al Rino.\n[star] Interrupción obligada: cuando el Rino ataque, su ataque gana Brutalidad. (Si este ataque derrota a un Aliado, inflige el Daño sobrante al Superhéroe del jugador que controla ese Aliado.) Al final de este ataque, descarta la Embestida.",
  "01101": "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)",
  "01102": 'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)',
  "01104":
    "Cuando se muestre esta carta: el Rino se cura 4 de Daño. Si no se cura Daño de este modo, esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).",
  "01105":
    'Cuando se muestre esta carta: dale al Rino una carta de Estado "Duro". Si el Rino ya tiene una carta de Estado "Duro", esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).',
  "01106":
    'Cuando se muestre esta carta (Alter ego): esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).\nCuando se muestre esta carta (Héroe): el Rino te ataca. Si un personaje sufre Daño por este ataque, aturde a ese personaje (dale una carta de Estado "Aturdido").',
  "01107":
    "[star] Complicación 1[per_hero].\n(Icono de Riesgo: durante la fase del Villano, reparte 1 carta de Encuentro adicional en total, no 1 por jugador.)",
  "01108": "(Icono de Crisis: las cartas de jugador no pueden quitar Amenaza del Plan principal.)",
  "01109":
    "[star] Complicación 1[per_hero].\n(Icono de Aceleración: durante el paso de colocar Amenaza de la fase del Villano, coloca 1 de Amenaza adicional sobre el Plan principal.)",
  "01111":
    "Cuando se muestre esta carta: si está en juego la Amenaza de bomba, reparte X de Daño entre Héroes y Aliados, siendo X la cantidad de Amenaza que haya sobre la Amenaza de bomba. Si la Amenaza de bomba no está en juego, esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).",
  "01112":
    'Cuando se muestre esta carta: quedas confundido (dale a tu Superhéroe una carta de Estado "Confundido"). Si ya estabas confundido, esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).',
  "01114":
    'Cuando se muestre esta carta: localiza Klaw "el inmortal" (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstralo.\n[star] Interrupción obligada: cuando Klaw ataque, dale 1 carta de aumento adicional para esta activación.',
  "01115":
    'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)\n[star] Interrupción obligada: cuando Klaw ataque, dale 1 carta de aumento adicional para esta activación.',
  "01116":
    "Cuando se muestre esta carta: descarta cartas del mazo de Encuentros hasta que se descarte un Esbirro. Pon en juego ese Esbirro enfrentado al jugador inicial.\n(Si este Plan tiene al menos 6[per_hero] de Amenaza, avanza a la etapa 2A.)",
  "01116b":
    "Contenido: Klaw (I) y Klaw (II). (Klaw (II) y Klaw (III) para jugar en modo Experto.) Conjuntos de Encuentros normales y de Klaw. Un conjunto de Encuentros modular (recomendado: Señores del Mal).\nPreparación: localiza el Plan secundario Red de defensa (búscalo en el mazo de Encuentros y luego baraja) y muéstralo. Avanza a la etapa 1B.",
  "01118":
    'Vincula esta carta a Klaw.\n[star] Respuesta obligada: después de que Klaw ataque y cause Daño a un personaje, aturde a ese personaje (dale una carta de Estado "Aturdido").\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.',
  "01119":
    "Vincula esta carta a Klaw.\nKlaw gana Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.",
  "01120":
    'Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\nDureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)',
  "01121":
    "Oleada. (Cuando se muestre esta carta: coge 1 carta de Encuentro boca abajo.)\n[star] Aumento: pon en juego al Traficante de armas enfrentado a ti.",
  "01122":
    "Cuando se muestre esta carta (Alter ego): descarta 1 carta de tu mano al azar.\nCuando se muestre esta carta (Héroe): Klaw te ataca. Si este ataque inflige Daño, coloca 1 de Amenaza sobre el Plan principal.",
  "01123":
    "Cuando se muestre esta carta: elige entre gastar recursos [energy] [mental] [physical] o bien agotar todos los personajes que controles.\n[star] Aumento: si esta activación te inflige Daño, agota a tu Héroe.",
  "01124":
    "Cuando se muestre esta carta (Alter ego): Klaw se cura 4 de Daño. Si no se cura Daño de este modo, esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).\nCuando se muestre esta carta (Héroe): sufres 2 de Daño. Klaw se cura 2 de Daño.",
  "01125": "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  "01126": "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  "01127": "Klaw recibe +10 de Vida. (Cuando se derrote este Plan, Klaw pierde esta Vida adicional.)",
  "01130":
    "[star] Interrupción obligada: cuando Torbellino te ataque, resuelve su ataque también contra todos los demás Héroes (cada ataque es independiente y puede tener su propio defensor).\n[star] Aumento: inflige 1 de Daño a cada Héroe.",
  "01131":
    '[star] Respuesta obligada: después de que Tiburón Tigre ataque, dale una carta de Estado "Duro".\n[star] Aumento: dale al Villano una carta de Estado "Duro".',
  "01133":
    "Cuando se muestre esta carta: cada Esbirro Señores del Mal ataca al Héroe con el que esté enfrentado. Si no se efectúa ningún ataque de este modo, localiza un Esbirro Señores del Mal (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y ponlo en juego enfrentado a ti.",
  "01134":
    "[star] Respuesta obligada: después de que Ultrón te ataque, elige entre colocar 1 de Amenaza sobre el Plan principal o bien poner en juego la primera carta de tu mazo boca abajo y enfrentada a ti como un Esbirro Dron.",
  "01135":
    "[star] Interrupción obligada: cuando Ultrón te ataque, pon en juego la primera carta de tu mazo boca abajo y enfrentada a ti como un Esbirro Dron. Hasta el final de este ataque, Ultrón recibe +1 ATQ por cada Esbirro Dron que esté enfrentado a ti (aunque defienda otro jugador).",
  "01136":
    "Cada Esbirro Dron recibe +1 ATQ y +1 de Vida. Ultrón no puede sufrir Daño mientras haya en juego un Esbirro Dron.\nCuando se muestre esta carta: localiza el Plan secundario La Directriz Ultrón (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstralo.",
  "01137":
    "Cuando se muestre esta carta: cada jugador pone en juego la primera carta de su mazo boca abajo y enfrentada a él como un Esbirro Dron.\n(Si este Plan tiene al menos 3[per_hero] de Amenaza, avanza a la etapa 2A.)",
  "01137b":
    "Contenido: Ultrón (I) y Ultrón (II). (Ultrón (II) y Ultrón (III) para jugar en modo Experto.) Conjuntos de Encuentros normales y de Ultrón. Un conjunto de Encuentros modular (recomendado: Civiles en peligro).\nPreparación: pon en juego la carta de Entorno Drones de Ultrón. Baraja el mazo de Encuentros. Avanza a la etapa 1B.",
  "01140":
    "Cada Esbirro Dron que esté enfrentado boca abajo a un jugador tiene un PLA básico de 1, un ATQ básico de 1 y una Vida básica de 1.\nRespuesta obligada: después de que un Esbirro Dron que esté boca abajo sea derrotado, coloca esa carta en la pila de descartes de su propietario.",
  "01143":
    "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\nInterrupción obligada: cuando el Dron avanzado de Ultrón sea derrotado, el jugador al que estaba enfrentado pone en juego la primera carta de su mazo boca abajo y enfrentada a él como un Esbirro Dron.",
  "01144a":
    "Cuando se muestre esta carta: cada jugador pone en juego la primera carta de su mazo boca abajo y enfrentada a él como un Esbirro Dron.\n[star] Aumento: elige entre gastar un recurso [energy] o bien poner en juego la primera carta de tu mazo boca abajo y enfrentada a ti como un Esbirro Dron.",
  "01144b":
    "Cuando se muestre esta carta: cada jugador pone en juego la primera carta de su mazo boca abajo y enfrentada a él como un Esbirro Dron.\n[star] Aumento: elige entre gastar un recurso [mental] o bien poner en juego la primera carta de tu mazo boca abajo y enfrentada a ti como un Esbirro Dron.",
  "01144c":
    "Cuando se muestre esta carta: cada jugador pone en juego la primera carta de su mazo boca abajo y enfrentada a él como un Esbirro Dron.\n[star] Aumento: elige entre gastar un recurso [physical] o bien poner en juego la primera carta de tu mazo boca abajo y enfrentada a ti como un Esbirro Dron.",
  "01145":
    "Cuando se muestre esta carta (Alter ego): Ultrón ejecuta el Plan. Descarta tantas cartas de la parte superior de tu mazo como la cantidad de Amenaza que se coloque de este modo.\nCuando se muestre esta carta (Héroe): Ultrón te ataca. Descarta tantas cartas de la parte superior de tu mazo como la cantidad de Daño que inflija este ataque.",
  "01146":
    "Cuando se muestre esta carta: Ultrón se cura 2 de Daño por cada Esbirro Dron que esté enfrentado a ti. Si no se cura Daño de este modo, esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).\n[star] Aumento: Ultrón se cura 1 de Daño por cada Esbirro Dron que esté enfrentado a ti.",
  "01147":
    "Cuando se muestre esta carta: cada Esbirro Dron que esté enfrentado a tu Héroe ataca. Si no se efectúa ningún ataque de este modo, pon en juego la primera carta de tu mazo boca abajo y enfrentada a ti como un Esbirro Dron.",
  "01148":
    "Cuando se muestre esta carta: cada jugador pone en juego la primera carta de su mazo boca abajo y enfrentada a él como un Esbirro Dron. Coloca 1 de Amenaza sobre esta carta por cada Esbirro Dron que haya en juego.",
  "01152":
    'Vincula esta carta al Villano.\nRespuesta obligada: después de que el Villano sufra Daño, dale una carta de Estado "Duro".\nAcción de Héroe: agota tu Héroe y gasta recursos [physical] [physical] → descarta esta carta.',
  "01153":
    "Vincula esta carta al Villano.\nEl Villano gana Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\nAcción de Héroe: agota tu Héroe y gasta recursos [energy] [energy] → descarta esta carta.",
  "01155":
    "Dale esta carta al jugador que lleva a T'Challa.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a T'Challa → retira del juego Asuntos de estado.\n• Elige y descarta una Mejora Pantera Negra que controles. Descarta esta carta.",
  "01157":
    "Killmonger no puede sufrir Daño causado por Mejoras Pantera Negra.\n(Esbirro archienemigo de Pantera Negra.)",
  "01158":
    'Oleada.\nCuando se muestre esta carta: dales una carta de Estado "Duro" al Villano y a todos los Esbirros que estén enfrentados a ti.\n[star] Aumento: dale al Villano una carta de Estado "Duro".',
  "01160":
    "Dale esta carta al jugador que lleva a Jennifer Walters.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Jennifer Walters → retira del juego Trabajo jurídico.\n• Asigna 1 ficha de Aceleración al Plan principal. Descarta esta carta.",
  "01161": "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  "01162": "X es igual a la Vida restante de Titania.\n(Esbirro archienemigo de Hulka.)",
  "01163":
    "Vincula esta carta al Esbirro que tenga el valor impreso más alto de Vida. Si no hay Esbirros en juego, esta carta gana Oleada.\nEl Esbirro vinculado recibe +3 de Vida.",
  "01165":
    "Dale esta carta al jugador que lleva a Peter Parker.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Peter Parker → retira del juego Aviso de desahucio.\n• Descarta 1 carta de tu mano al azar. Esta carta gana Oleada. Descarta esta carta.",
  "01166":
    "Cuando se muestre esta carta: cada jugador coloca aquí boca abajo una carta al azar de su mano.\nCuando se derrote esta carta: devuelve cada carta boca abajo de aquí a la mano de su propietario.",
  "01167":
    "Ataque veloz. (Después de que este Esbirro se enfrente a un jugador con la identidad de Héroe, lo ataca.)\n(Esbirro archienemigo de Spiderman.)",
  "01168":
    'Cuando se muestre esta carta: aturde a tu Héroe (dale una carta de Estado "Aturdido"). Si el Buitre está en juego, esta carta gana Oleada.\n[star] Aumento: si esta activación inflige Daño a un personaje amigo, aturde a ese personaje (dale una carta de Estado "Aturdido").',
  "01170":
    "Dale esta carta al jugador que lleva a Tony Stark.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Tony Stark → retira del juego Problemas de negocios.\n• Agota todas las Mejoras que controles. Descarta esta carta.",
  "01171": "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  "01172":
    "Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\n(Esbirro archienemigo de Iron Man.)",
  "01175":
    "Dale esta carta al jugador que lleva a Carol Danvers.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Carol Danvers → retira del juego Emergencia familiar.\n• Quedas aturdido. Esta carta gana Oleada. Descarta esta carta.",
  "01176": "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  "01177":
    "[star] Respuesta obligada: después de que Yon-Rogg ataque, coloca 1 de Amenaza sobre El psicomagnetrón.\n(Esbirro archienemigo de la Capitana Marvel.)",
  "01178":
    "Oleada.\nCuando se muestre esta carta: coloca 1 de Amenaza sobre el Plan principal.\n[star] Aumento: si el Villano está efectuando un ataque no defendido, coloca 1 de Amenaza sobre el Plan principal.",
  "01180":
    "Cuando se muestre esta carta: si Madame Hydra no está en juego, localízala y ponla en juego enfrentada a ti. Coloca 2 de Amenaza adicional sobre esta carta por cada enemigo Hydra que haya en juego.",
  "01182":
    "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\nCuando se derrote esta carta: reparte una carta de Encuentro al jugador enfrentado.",
  "01183":
    "Cuando se muestre esta carta: si MODOK no está en juego, localízalo (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y ponlo en juego enfrentado a ti.",
  "01184": "Represalia 2. (Después de que se ataque a este personaje, inflige 2 de Daño al atacante.)",
  "01185":
    "Oleada. (Cuando se muestre esta carta: coge 1 carta de Encuentro boca abajo.)\nVincula esta carta al Esbirro que tenga el valor impreso más alto de Vida y que no tenga ya vinculada otra carta de Mejoras biomecánicas.\nInterrupción obligada: cuando el Esbirro vinculado vaya a ser derrotado, en vez de eso cúrale todo el Daño y luego descarta esta carta.",
  "01187":
    "Cuando se muestre esta carta (Alter ego): esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).\nCuando se muestre esta carta (Héroe): el Villano te ataca.",
  "01188":
    "Cuando se muestre esta carta: descarta una Mejora o Apoyo que controles. Si no se descarta ninguna carta de este modo, esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).",
  "01189":
    "Cuando se muestre esta carta (Alter ego): esta carta gana Oleada (coge 1 carta de Encuentro boca abajo).\nCuando se muestre esta carta (Héroe): el Villano y todos los Esbirros que estén enfrentados a ti te atacan.",
  "01190":
    "Cuando se muestre esta carta: muestra tu Esbirro Archienemigo apartado y ponlo en juego enfrentado a ti. Muestra tu Plan secundario de Archienemigo apartado y ponlo en juego. Baraja el resto de tu conjunto de Encuentros de Archienemigo apartado en el mazo de Encuentros. Si tu Esbirro Archienemigo no entra en juego de este modo, esta carta gana Oleada.",
  "01191":
    "Oleada. (Cuando se muestre esta carta: coge 1 carta de Encuentro boca abajo.)\nCuando se muestre esta carta: agota tu carta de Superhéroe.",
  "01193":
    "Oleada. (Cuando se muestre esta carta: coge 1 carta de Encuentro boca abajo.)\nCuando se muestre esta carta: muestra la primera carta del mazo de Encuentros.",
  "02001a":
    "[star] Interrupción obligada: cuando Norman Osborn vaya a atacar, en vez de eso coloca 1 contador de Infamia sobre Empresa criminal (si está aturdido, retira esa carta de Estado en su lugar).\nInterrupción obligada: cuando Norman Osborn vaya a sufrir Daño, en vez de eso quita esa cantidad de contadores de Infamia de Empresa criminal.",
  "02002a":
    "[star] Interrupción obligada: cuando Norman Osborn vaya a atacar, en vez de eso coloca 2 contadores de Infamia sobre Empresa criminal (si está aturdido, retira esa carta de Estado en su lugar).\nInterrupción obligada: cuando Norman Osborn vaya a sufrir Daño, en vez de eso quita esa cantidad de contadores de Infamia de Empresa criminal.",
  "02002b":
    "Cuando se muestre esta carta: inflige 4 de Daño indirecto a cada jugador.\n[star] Interrupción obligada: cuando el Duende Verde vaya a ejecutar el Plan, en vez de eso quita 1 contador de Locura de Estado de locura.",
  "02003a":
    "[star] Interrupción obligada: cuando Norman Osborn vaya a atacar, en vez de eso coloca 3 contadores de Infamia sobre Empresa criminal (si está aturdido, retira esa carta de Estado en su lugar).\nInterrupción obligada: cuando Norman Osborn vaya a sufrir Daño, en vez de eso quita esa cantidad de contadores de Infamia de Empresa criminal.",
  "02003b":
    "Cuando se muestre esta carta: inflige 4 de Daño a cada jugador (este Daño no es indirecto).\n[star] Interrupción obligada: cuando el Duende Verde vaya a ejecutar el Plan, en vez de eso quita 2 contadores de Locura de Estado de locura.",
  "02004a":
    "Contenido: Norman Osborn (I) y Norman Osborn (II). (Norman Osborn (II) y Norman Osborn (III) para jugar en modo Experto.) Conjuntos de Encuentros normales y de Negocios arriesgados. Un conjunto de Encuentros modular (recomendado: Trucos de duende).\nPreparación: pon en juego la carta de Entorno Empresa criminal. Baraja el mazo de Encuentros. Avanza a la etapa 1B.",
  "02006a":
    "Empresa criminal entra en juego con 2[per_hero] contadores de Infamia. Si no hay contadores de Infamia sobre esta carta, dales la vuelta a Norman Osborn y a Empresa criminal.",
  "02006b":
    "Estado de locura entra en juego con 2[per_hero] contadores de Locura. Si no hay contadores de Locura sobre esta carta, dales la vuelta al Duende Verde y a Estado de locura. (Si esto ocurre durante un ataque del Duende Verde, Norman Osborn termina ese ataque con 0 de ATQ más los iconos de Aumento.)",
  "02008":
    "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\n[star] Aumento: coloca 1 contador de Infamia sobre Empresa criminal. Si no puedes hacerlo, quita 1 contador de Locura de Estado de locura.",
  "02013":
    "Cuando se muestre esta carta (Duende Verde): el Duende Verde ataca al Héroe que tenga menos Vida restante. Si no se produce ningún ataque de este modo, esta carta gana Oleada.\nCuando se muestre esta carta (Norman Osborn): descarta tantas cartas de la parte superior de tu mazo como el número de contadores de Infamia que haya sobre Empresa criminal.",
  "02014":
    "[star] Respuesta obligada: después de que el Duende Verde ataque y te inflija Daño, coloca 1 de Amenaza sobre el Plan principal.",
  "02017a":
    "Contenido: Duende Verde (I) y Duende Verde (II). (Duende Verde (II) y Duende Verde (III) para jugar en modo Experto.) Conjuntos de Encuentros normales y de La fórmula mutagénica. Un conjunto de Encuentros modular (recomendado: Trucos de duende).\nPreparación: pon en juego un Esbirro Esclavo duende enfrentado a cada jugador. Baraja el mazo de Encuentros. Avanza a la etapa 1B.",
  "02024":
    "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\n[star] Aumento: pon en juego al Esclavo duende enfrentado a ti.",
  "02025":
    'Cuando se muestre esta carta: quedas aturdido (dale a tu Superhéroe una carta de Estado "Aturdido"). Si ya estabas aturdido, sufres 2 de Daño.\n[star] Aumento: después de que termine esta activación, devuelve esta carta al mazo de Encuentros y barájalo.',
  "02027":
    "Todos los enemigos Duende (incluido el Duende Verde) reciben +1 ATQ.\n[star] Aumento: pon en juego Nación duende.",
  "02028":
    "Cuando se derrote esta carta: siguiendo el orden de jugadores, cada jugador debe descartar 2 cartas del mazo de Encuentros y poner en juego enfrentados a él todos los Esbirros Duende que haya descartado de este modo.",
  "02030":
    "Cuando se muestre esta carta: el Duende Verde te ataca. Si tienes adoptada la forma de tu Alter ego, no des al Villano una carta de aumento para esta activación.\n[star] Aumento: esta carta recibe +1 icono de Aumento ([boost]) si hay al menos un Esbirro Duende enfrentado a ti.",
  "02031":
    "Cuando se muestre esta carta (Alter ego): el Duende Verde ejecuta el Plan. Si se han colocado al menos 3 de Amenaza con esta activación, esta carta gana Oleada.\nCuando se muestre esta carta (Héroe): el Duende Verde te ataca. Si se han infligido al menos 3 de Daño con esta activación, esta carta gana Oleada.",
  "02035":
    "Cuando se muestre esta carta: elige entre gastar 2 recursos de cualquier tipo o darle al Villano 1 carta de aumento boca abajo.\n[star] Aumento: dale al Villano 1 carta de aumento adicional para esta activación.",
  "02038":
    'Ataque veloz. (Después de que este Esbirro se enfrente a un jugador con la identidad de Héroe, lo ataca.)\n[star] Respuesta obligada: después de que el Escorpión ataque y cause Daño a un personaje, aturde a ese personaje (dale una carta de Estado "Aturdido").',
  "02040":
    'Cuando se muestre esta carta: el Escorpión ataca a tu Héroe. Si no se efectúa ningún ataque de este modo, quedas aturdido (dale a tu Superhéroe una carta de Estado "Aturdido").\n[star] Aumento: quedas aturdido.',
  "02046":
    "Cuando se muestre esta carta: cada jugador debe elegir entre gastar recursos [mental] [physical] o bien colocar 2 de Amenaza sobre esta carta.",
  "02049":
    'Vincula esta carta a tu carta de Superhéroe.\nResuelve 1 vez adicional cada capacidad de "Cuando se muestre esta carta" que muestres (una nueva etapa del Villano no la muestras tú).\nAcción de Alter ego: gasta un recurso [mental] → descarta esta carta.',
  "03001b":
    "Leyenda viviente — Reduce en 1 el coste del primer Aliado que se juegue en cada ronda (no tiene efecto si ya se ha jugado un Aliado en esta ronda).\nPreparación: busca en tu mazo y tu pila de descartes la Mejora Escudo del Capitán América y añádela a tu mano. (Baraja el mazo.)",
  "03002": "Cuando se juegue esta carta: puedes quitar 2 de Amenaza de un Plan.",
  "03004":
    'Acción de Héroe (ataque): inflige 6 de Daño a un enemigo. Si has pagado el coste de esta carta usando al menos 1 [physical], aturde a ese enemigo (dale una carta de Estado "Aturdido").',
  "03009":
    "+1 DEF.\nRestringida. (Máximo de 2 cartas Restringidas por personaje.)\nEl Capitán América gana Represalia 1. (Después de que se le ataque, inflige 1 de Daño al atacante.)",
  "03011":
    "Cuando se juegue esta carta: puedes mirar las 3 primeras cartas del mazo de Encuentros. Por cada carta de Perfidia que mires de este modo, quita 1 de Amenaza de un Plan.",
  "03013": "Cuando se juegue esta carta: puedes infligir 1 de Daño a cada enemigo.",
  "03014":
    "[star] Como coste adicional para que el Hombre Maravilla (este Aliado) ataque, debes descartar 1 carta de tu mano.",
  "03019":
    "Respuesta: después de que empiece tu turno, coloca 1 contador de Tiempo sobre esta carta.\nAcción: pon en juego desde tu mano un Aliado Vengador cuyo coste impreso sea igual o inferior al número de contadores de Tiempo que haya sobre esta carta. Luego descarta el Quinjet.",
  "03025":
    "Requiere (Vengador).\nCuando se juegue esta carta: vincula esta carta a un personaje amigo que no tenga ya una copia vinculada.\nEl personaje vinculado recibe +1 de Vida y gana el rasgo Vengador.",
  "03026":
    "Dale esta carta al jugador que lleva a Steve Rogers.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Steve Rogers → retira del juego El hombre fuera del tiempo.\n• Descarta la mitad de tu mano (redondeando hacia abajo). Descarta esta carta.",
  "03028":
    "Ataque veloz. (Después de que este Esbirro se enfrente a un jugador con la identidad de Héroe, lo ataca.)\nMientras el Barón Zemo esté enfrentado a ti, no puedes intervenir.\n(Esbirro archienemigo del Capitán América.)",
  "03029":
    "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\nCuando se derrote esta carta: reparte una carta de Encuentro al jugador enfrentado.",
  "03030":
    "Cuando se muestre esta carta: cada Esbirro Hydra que esté enfrentado a un Héroe ataca a ese Héroe. Cada jugador que no sea atacado de este modo localiza un Esbirro Hydra (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y lo pone en juego enfrentado a él.",
  "03031":
    "+2 ATQ.\nCuando se juegue esta carta: vincula esta carta a un Aliado que no tenga ya vinculada una copia de Enfurecido.\n[star] El Aliado vinculado sufre +1 de Daño derivado después de atacar.",
  "03032":
    "Cuando se juegue esta carta: vincula esta carta a un Plan secundario que no tenga ya vinculada una copia de Seguimiento.\nInterrupción: cuando se derrote el Plan vinculado, inflige 4 de Daño a un enemigo.",
  "03034":
    "Usos (3 contadores Mentales). (Entra en juego con 3 contadores. Cuando se acaben, descarta esta carta.)\nRecurso de Héroe: agota la Consciencia mejorada y quítale 1 contador Mental → genera un recurso [mental].",
  "04001a": "Desenfundado rápido — Acción: agota a Ojo de Halcón → prepara el Arco de Ojo de Halcón.",
  "04001b":
    "Arma predilecta — Acción: gasta 1 recurso de cualquier tipo → busca el Arco de Ojo de Halcón en tu mazo y tu pila de descartes y añádelo a tu mano. (Baraja el mazo.) (Límite de una vez por fase.)",
  "04002":
    "+1 ATQ.\nRestringida. (Máximo de 2 cartas Restringidas por personaje.)\nTodos tus ataques de FLECHA ganan A distancia. (Los ataques A distancia ignoran Guardia y Represalia.)",
  "04003":
    "Puedes jugar Eventos FLECHA vinculados a esta carta como si estuvieran en tu mano.\nAcción de Héroe: agota el Carcaj de Ojo de Halcón → busca un Evento FLECHA entre las 5 primeras cartas de tu mazo y vincúlalo a esta carta boca arriba. (Baraja el mazo.)",
  "04004":
    "Interrupción: cuando el Villano inicie un ataque contra ti, gasta 1 recurso de cualquier tipo y devuelve a Pájaro Burlón (este Aliado) a tu mano → evita todo el Daño de este ataque.",
  "04005":
    'Acción de Héroe (ataque): agota el Arco de Ojo de Halcón → confunde a un enemigo (dale una carta de Estado "Confundido") e inflígele 3 de Daño (5 de Daño si ya estaba confundido).',
  "04007":
    'Acción de Héroe (ataque): agota el Arco de Ojo de Halcón → aturde a un enemigo (dale una carta de Estado "Aturdido") e inflígele 3 de Daño (5 de Daño si ya estaba aturdido).',
  "04008":
    "Acción de Héroe (intervención): agota el Arco de Ojo de Halcón → quita 3 de Amenaza de un Plan, ignorando los iconos de Crisis ([crisis]) que haya en juego.",
  "04009":
    'Acción de Héroe (ataque): agota el Arco de Ojo de Halcón → inflige 6 de Daño a un enemigo. Este ataque gana Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  "04012":
    '[star] El ataque básico del Caballero Negro gana Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  "04013":
    "Acción: Goliat (este Aliado) recibe +4 ATQ hasta el final de la fase. Al final de la fase, descarta a Goliat. (Máximo de una vez por fase.)",
  "04014": "Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)",
  "04015":
    "Cuando se juegue esta carta: vincula esta carta a un Aliado VENGADOR que no tenga ya vinculada una copia de Aeromoto.\nEl Aliado vinculado gana el rasgo AÉREO.\nAcción: agota la Aeromoto → prepara al Aliado vinculado.",
  "04017": 'Acción de Héroe: dale una carta de Estado "Duro" a un Aliado que controles.',
  "04020":
    'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)\n[star] El ataque básico de Máquina de Guerra gana A distancia. (Los ataques A distancia ignoran Guardia y Represalia.)',
  "04026":
    "Dale esta carta al jugador que lleva a Clint Barton.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Clint Barton → retira del juego Pasado criminal.\n• Descarta del juego el Arco de Ojo de Halcón. Descarta esta carta.",
  "04027":
    'Ataque veloz.\n[star] Los ataques de Fuego Cruzado ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)\n(Esbirro archienemigo de Ojo de Halcón.)\n[star] Aumento: si esta carta se resuelve durante un ataque, ese ataque gana Penetrante.',
  "04028":
    "Cuando se muestre esta carta: el jugador que lleva a Clint Barton busca a Pájaro Burlón en su mano, su mazo, su pila de descartes y su zona de juego, y la coloca boca arriba debajo de esta carta. (Baraja el mazo.) Cuando se derrote este Plan, devuelve esa Pájaro Burlón a la mano de su propietario.",
  "04029":
    "Vincula esta carta a Fuego Cruzado si es posible. Si no es posible, vincula esta carta al Villano.\n[star] Los ataques del enemigo vinculado ganan A distancia. (Los ataques A distancia ignoran la Represalia.)\nAcción de Héroe: agota tu Héroe y gasta un recurso [wild] → descarta el Fusil de Fuego Cruzado.",
  "04030":
    "Cuando se muestre esta carta (Alter ego): coloca 3 de Amenaza sobre el Plan principal.\nCuando se muestre esta carta (Héroe): inflige 3 de Daño a tu Héroe.",
  "04031a":
    "Agilidad sobrehumana — Interrupción: cuando juegues una carta de Aspecto, Spiderwoman recibe +1 INT, +1 ATQ y +1 DEF hasta el final de la ronda. (Límite de una vez por ronda para cada aspecto.)",
  "04033":
    "Recurso de Héroe: agota Sutileza → genera un recurso [wild] para una carta de Aspecto (su coste en recursos o un coste de su capacidad).",
  "04034":
    "Acción de Alter ego: agota el Apartamento de Jessica Drew → busca una carta de Aspecto entre las 5 primeras cartas de tu mazo y añádela a tu mano. (Baraja el mazo.)",
  "04035":
    "Acción de Héroe (ataque): inflige 5 de Daño a un enemigo.\n(Esta carta es de Spiderwoman y también de Agresividad.)",
  "04036": "Acción de Héroe: aturde y confunde a un enemigo.\n(Esta carta es de Spiderwoman y también de Liderazgo.)",
  "04037":
    'Acción de Héroe: cura 3 de Daño a Spiderwoman y dale una carta de Estado "Duro".\n(Esta carta es de Spiderwoman y también de Protección.)',
  "04038":
    "Acción de Héroe (intervención): quita un total de 3 de Amenaza de entre todos los Planes que haya en juego.\n(Esta carta es de Spiderwoman y también de Justicia.)",
  "04039": "Acción de Héroe: prepara a Spiderwoman. Gana el rasgo AÉREO hasta el final de la ronda.",
  "04040":
    'Cuando se juegue esta carta: puedes aturdir y confundir a un Esbirro (dale una carta de Estado "Aturdido" y otra "Confundido").',
  "04044":
    'Acción de Héroe (ataque): inflige 3 de Daño a un enemigo. Este ataque gana Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  "04045": "Cuando se juegue esta carta: puedes quitar 3[per_hero] de Amenaza de un Plan secundario.",
  "04053":
    "Dale esta carta al jugador que lleva a Jessica Drew.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Jessica Drew → retira del juego Lealtad dudosa.\n• Coloca 3 de Amenaza sobre el Plan principal. Descarta esta carta.",
  "04055": "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  "04057":
    "Cuando se muestre esta carta: cada Esbirro Hydra que esté enfrentado a un Héroe ataca a ese Héroe. Cada jugador que no sea atacado de este modo localiza un Esbirro Hydra (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y lo pone en juego enfrentado a él.",
  "04058":
    '[star] Mientras Calavera tenga un Accesorio Arma, sus ataques ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  "04059":
    "[star] Mientras Calavera tenga un Accesorio Arma, sus ataques ganan Penetrante.\nCuando se muestre esta carta: busca la Ametralladora de Calavera en el mazo y la pila de descartes de Encuentros y vincúlala a Calavera. (Baraja el mazo.)",
  "04060":
    "[star] Mientras Calavera tenga un Accesorio Arma, sus ataques ganan Penetrante.\nCuando se muestre esta carta: muestra la primera carta del mazo de Armas experimentales.",
  "04061": "Cuando se muestre esta carta: muestra la primera carta del mazo de Armas experimentales.",
  "04061b":
    "Contenido: Calavera (I) y Calavera (II). Conjuntos de Encuentros de Calavera, Armas experimentales y Normal. Tres conjuntos de Encuentros modulares (Asalto de Hydra, Maestro de armas y Legiones de Hydra).\nPreparación: crea el mazo de Armas experimentales y colócalo junto al mazo del Plan principal (baraja el conjunto Armas experimentales; ver página 5 del cuaderno de reglas).",
  "04064":
    "Vincula esta carta a Calavera. Usos (2[per_hero] contadores de Munición).\n[star] Interrupción obligada: cuando Calavera te ataque, quita 1 contador de Munición de esta carta y descarta la primera carta del mazo de Encuentros → sufres tanto Daño indirecto como iconos de Aumento haya en la carta descartada.",
  "04067":
    "Cuando se muestre esta carta (Alter ego): esta carta gana Oleada.\nCuando se muestre esta carta (Héroe): descarta X cartas de la parte superior del mazo de Encuentros, siendo X el ATQ de Calavera. Sufres 1 de Daño indirecto por cada icono de Aumento que se haya descartado de este modo.",
  "04068":
    'Cuando se muestre esta carta: dale al Villano una carta de Estado "Duro". Si no puedes, en vez de eso cúrale 3 de Daño.\n[star] Aumento: dale al Villano una carta de Estado "Duro". Si no puedes, en vez de eso cúrale 3 de Daño.',
  "04071":
    "Cuando se muestre esta carta: descarta 1[per_hero] cartas de la parte superior del mazo de Encuentros. Coloca 1 de Amenaza adicional sobre esta carta por cada icono de Aumento que haya en las cartas descartadas de este modo.",
  "04072":
    "Vincula esta carta al Villano.\n[star] Los ataques del Villano vinculado ganan A distancia. (Los ataques A distancia ignoran la Represalia.)\nAcción de Héroe: gasta recursos [energy] [physical] → descarta esta carta.",
  "04073":
    "Vincula esta carta al Villano.\nEl Villano vinculado gana Represalia 1.\nAcción de Héroe: gasta recursos [energy] [mental] → descarta esta carta.",
  "04074":
    "Vincula esta carta al Villano.\n[star] Respuesta obligada: después de que el Villano vinculado te ataque y te inflija Daño, descarta 1 carta de tu mano.\nAcción de Héroe: gasta recursos [mental] [physical] → descarta esta carta.",
  "04075":
    "Vincula esta carta al Villano.\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.",
  "04077":
    "El Hombre Absorbente gana el rasgo de todo Entorno que haya en juego.\nCuando se muestre esta carta: si está en juego Poder de absorción superior, dale 1 carta de Encuentro a cada jugador. De no ser así, busca Poder de absorción superior en el mazo y la pila de descartes de Encuentros y muéstralo. (Baraja el mazo.)",
  "04078":
    "El Hombre Absorbente gana el rasgo de todo Entorno que haya en juego.\n[star] Respuesta obligada: después de que el Hombre Absorbente se active contra ti, si tiene el rasgo:\n• Hielo o Piedra, coloca 1 de Amenaza sobre el Plan principal.\n• Metal o Madera, sufres 1 de Daño indirecto.",
  "04079":
    "[star] Respuesta obligada: después de resolver el paso uno de la fase del Villano, coloca 1 contador de Demora sobre esta carta.\nInterrupción obligada: cuando entre en juego un Entorno, descarta todos los demás Entornos que haya en juego.\nSi se completa esta etapa, los jugadores pierden la partida.",
  "04083":
    "Oleada.\nRespuesta obligada: después de que el Hombre Absorbente realice un ataque no defendido contra ti, descarta 1 icono de recurso de tu mano (2 iconos de recurso si hay al menos 5 contadores de Demora sobre el Plan principal).\n[star] Aumento: pon en juego esta carta.",
  "04086":
    "Cuando se muestre esta carta (Alter ego): el Hombre Absorbente ejecuta el Plan. Si el Hombre Absorbente tiene el rasgo Piedra, recibe +1 PLA para esta activación.\nCuando se muestre esta carta (Héroe): el Hombre Absorbente te ataca. Si el Hombre Absorbente tiene el rasgo Piedra, recibe +1 ATQ para esta activación.",
  "04087":
    "Cuando se muestre esta carta (Alter ego): coloca 2 de Amenaza sobre el Plan principal (3 de Amenaza si el Hombre Absorbente tiene el rasgo Metal).\nCuando se muestre esta carta (Héroe): sufres 3 de Daño indirecto (4 de Daño indirecto si el Hombre Absorbente tiene el rasgo Metal).",
  "04088":
    "Cuando se muestre esta carta: descarta 1 carta de tu mano al azar. Si el Hombre Absorbente tiene el rasgo Madera, descarta 1 carta que controles.\n[star] Aumento: si el Hombre Absorbente tiene el rasgo Piedra o Madera, quedas aturdido.",
  "04089":
    'Cuando se muestre esta carta: si el Hombre Absorbente tiene el rasgo:\n• Hielo, agota tu identidad.\n• Metal, dale al Hombre Absorbente una carta de Estado "Duro" y cúrale 1 de Daño.\n• Piedra, dale al Hombre Absorbente 1 carta de aumento boca abajo.\n• Madera, descarta 1 carta de tu mano al azar.',
  "04090":
    'Cuando se muestre esta carta: quedas aturdido. Si el Hombre Absorbente tiene el rasgo Hielo, sufres 2 de Daño indirecto.\n[star] Aumento: si el Hombre Absorbente tiene el rasgo Hielo o Metal, dale una carta de Estado "Duro".',
  "04091":
    "Cuando se muestre esta carta: cada jugador debe elegir entre gastar un recurso [energy] o bien sufrir 2 de Daño indirecto (3 de Daño indirecto si hay al menos 5 contadores de Demora sobre el Plan principal).",
  "04092": "El Hombre Absorbente gana los rasgos Hielo, Madera, Metal y Piedra.\n[star] Aumento: muestra esta carta.",
  "04099":
    "Respuesta: después de que juegues a Tigre Blanco desde tu mano, gasta un recurso [mental] → quita 3 de Amenaza de un Plan.",
  "04101":
    "[star] Los ataques del Cazador de Hydra ganan A distancia y Penetrante.\n[star] Aumento: si tienes adoptada tu identidad de Héroe, sufres 1 de Daño. De no ser así, coloca 1 de Amenaza sobre el Plan principal.",
  "04102":
    'Vincula esta carta al Supervisor.\n[star] Los ataques del Supervisor ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)\nAcción de Héroe: agota tu Héroe y gasta recursos [mental] [physical] → descarta esta carta.',
  "04103":
    "Vincula esta carta al Supervisor.\nEl Supervisor gana Represalia 1.\nAcción de Héroe: agota tu Héroe y gasta recursos [mental] [physical] → descarta esta carta.",
  "04104":
    "Vincula esta carta al Supervisor.\nInterrupción obligada: cuando un jugador ataque al Supervisor, se evita todo el Daño que vaya a sufrir el Supervisor y en vez de eso se inflige esa misma cantidad de Daño a la identidad de ese jugador. Luego descarta Reflejos fotográficos. (Máximo de una vez por ataque.)",
  "04105":
    "Cuando se muestre esta carta (Alter ego): descarta las 5 primeras cartas de tu mazo. Si se ha descartado de este modo una carta Intervención, el Supervisor ejecuta el Plan.\nCuando se muestre esta carta (Héroe): descarta las 5 primeras cartas de tu mazo. Si se ha descartado de este modo una carta Ataque, el Supervisor te ataca.",
  "04107":
    "Cuando se muestre esta carta: coloca boca abajo debajo de este Plan 1 Aliado Cautivo al azar que esté apartado. Cuando se derrote este Plan, el jugador que lo haya derrotado añade ese Aliado a su mano y retira del juego este Plan.",
  "04108": 'Respuesta obligada: después de que entre en juego un Esbirro, dale una carta de Estado "Duro".',
  "04110":
    "Represalia 1.\nCuando se muestre esta carta: busca el Plan secundario Sujetos de prueba en el mazo y la pila de descartes de Encuentros y muéstralo. (Baraja el mazo.)",
  "04111":
    "Represalia 1.\nCuando se muestre esta carta: cada jugador busca un Esbirro en el mazo y la pila de descartes de Encuentros y lo muestra. (Baraja el mazo.)",
  "04113":
    "[star] Respuesta obligada: después de resolver el paso uno de la fase del Villano, coloca 1 contador de Prueba sobre esta carta. Luego, si hay al menos 3 contadores de Prueba sobre esta carta, descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Esbirro. Pon en juego ese Esbirro enfrentado al jugador inicial y quita 3 contadores de Prueba de este Plan.\nSi se completa esta etapa, los jugadores pierden la partida.",
  "04114":
    'Dureza.\n[star] El Biosiervo definitivo recibe +1 ATQ por cada Accesorio que tenga vinculado.\n[star] Aumento: dale al Villano una carta de Estado "Duro".',
  "04115":
    "Cuando se muestre esta carta: descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Accesorio Tecnología. Vincula esa carta al Mutado de Zola (sin tener en cuenta a qué dice que se vincula).\n[star] Aumento: añade el Mutado de Zola al mazo de Encuentros y barájalo.",
  "04117":
    "Vincula esta carta al Esbirro que tenga más Vida restante y que no tenga ya vinculada una copia de Programación defensiva. Si no puedes, esta carta gana Oleada.\nEl Esbirro vinculado recibe +2 de Vida y gana Guardia.",
  "04118":
    "Vincula esta carta al Esbirro que tenga más Vida restante y que no tenga ya vinculada una copia de Inhibidores del dolor. Si no puedes, esta carta gana Oleada.\nEl Esbirro vinculado recibe +2 de Vida y gana Represalia 1.",
  "04119":
    "Vincula esta carta al Esbirro que tenga más Vida restante y que no tenga ya vinculada una copia de Implantes neurológicos. Si no puedes, esta carta gana Oleada.\nEl Esbirro vinculado recibe +2 de Vida.",
  "04121":
    "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)\nCuando se muestre esta carta: coloca 1 contador de Prueba sobre el Plan principal.\n[star] Aumento: coloca 1 contador de Prueba sobre el Plan principal.",
  "04122":
    "Cuando se muestre esta carta: cada jugador busca en su mano, su mazo y su pila de descartes un Aliado específico de su Héroe y lo coloca boca abajo debajo de este Plan. (Baraja el mazo.) Coloca X de Amenaza sobre esta carta, siendo X el coste total de los Aliados que tenga debajo.\nCuando se derrote esta carta: retira del juego este Plan y devuelve cada Aliado que tenga debajo a la mano de su propietario.",
  "04123":
    "Cuando se derrote esta carta: el jugador inicial descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Esbirro. Muestra ese Esbirro.",
  "04128":
    "[star] Respuesta obligada: después de resolver el paso uno de la fase del Villano, muestra la primera carta del mazo de Planes secundarios y ponla en juego.",
  "04128b":
    "Contenido: Cráneo Rojo (I) y Cráneo Rojo (II). Conjuntos de Encuentros de Cráneo Rojo y Normal. Dos conjuntos de Encuentros modulares (Asalto de Hydra y Patrulla de Hydra).\nPreparación: pon en juego La Casa Roja. Añade todos los demás Planes secundarios de Encuentros al mazo de Planes secundarios, barájalo y colócalo junto al mazo de Encuentros (ver cuaderno de reglas). Aparta El Durmiente a un lado, fuera del juego.",
  "04129":
    "[star] Respuesta obligada: después de resolver el paso uno de la fase del Villano, muestra la primera carta del mazo de Planes secundarios y ponla en juego.\nSi se completa esta etapa, los jugadores pierden la partida.",
  "04131": 'Dureza.\n[star] Aumento: dale al Villano una carta de Estado "Duro" y otra carta de aumento.',
  "04132":
    "Vincula esta carta a Cráneo Rojo.\n[star] Los ataques de Cráneo Rojo ganan A distancia y Penetrante.\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.\n[star] Aumento: vincula esta carta a Cráneo Rojo.",
  "04133":
    "Vincula esta carta a Cráneo Rojo.\nCráneo Rojo gana Represalia 1.\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.",
  "04134":
    "Vincula esta carta a Cráneo Rojo.\n[star] Interrupción obligada: cuando Cráneo Rojo se active, dale una carta de aumento adicional por cada Plan secundario que haya en juego. Luego descarta esta carta. (Máximo de una vez por activación.)",
  "04135":
    "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)\nVincula esta carta a un Plan secundario.\nInterrupción obligada: cuando el Plan secundario vinculado sea derrotado, dale una carta de Encuentro al jugador inicial.",
  "04136":
    "Cuando se muestre esta carta: por cada Plan secundario que haya en juego, elige un personaje que controles y agótalo.\n[star] Aumento: elige un personaje que controles y agótalo.",
  "04137":
    'Cuando se muestre esta carta: coloca 2 de Amenaza sobre cada Plan que haya en juego.\n[star] Aumento: dale a Cráneo Rojo una carta de Estado "Duro".',
  "04138":
    'Cuando se muestre esta carta (Alter ego): dale a Cráneo Rojo una carta de Estado "Duro". Cráneo Rojo ejecuta el Plan.\nCuando se muestre esta carta (Héroe): dale a Cráneo Rojo una carta de Estado "Duro". Cráneo Rojo te ataca.',
  "04147":
    "Cuando se muestre esta carta: cada Esbirro Hydra que esté enfrentado a un Héroe ataca a ese Héroe. Cada jugador que no sea atacado de este modo localiza un Esbirro Hydra (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y lo pone en juego enfrentado a él.",
  "04148":
    'Vincula esta carta al Villano.\n[star] Los ataques del Villano vinculado ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)\nAcción de Héroe: gasta recursos [mental] [physical] → descarta esta carta.',
  "04149":
    "Vincula esta carta al Villano.\n[star] Los ataques del Villano vinculado ganan A distancia. (Los ataques A distancia ignoran la Represalia.)\nAcción de Héroe: gasta recursos [mental] [physical] → descarta esta carta.",
  "04150":
    "Cuando se muestre esta carta (Alter ego): el Villano ejecuta el Plan. Si tiene un Accesorio Arma, esta carta gana Oleada.\nCuando se muestre esta carta (Héroe): el Villano te ataca. Si tiene un Accesorio Arma, esta carta gana Oleada.",
  "04151":
    "Cuando se muestre esta carta (Alter ego): quedas confundido. Coloca 1 de Amenaza sobre el Plan principal (2 de Amenaza si ya estabas confundido).\nCuando se muestre esta carta (Héroe): quedas aturdido. Inflige 1 de Daño a tu Héroe (2 de Daño si ya estabas aturdido).",
  "04153": "Guardia.\nCuando se derrote esta carta: reparte una carta de Encuentro al jugador enfrentado.",
  "04154":
    "Cuando se derrote esta carta: cada jugador busca un Esbirro Hydra en el mazo y la pila de descartes de Encuentros y lo pone en juego enfrentado a él. (Baraja el mazo.)",
  "04155":
    "Inicio. (Esta carta empieza la partida en juego.)\nAcción de Héroe: descarta esta carta y quítala de la hoja de campaña → prepara tu Héroe y cúrale 5 de Daño.",
  "04156":
    "Inicio. (Esta carta empieza la partida en juego.)\nAcción de Héroe: descarta esta carta y quítala de la hoja de campaña → roba 5 cartas.",
  "04157":
    'Inicio. (Esta carta empieza la partida en juego.)\nAcción de Héroe: descarta esta carta y quítala de la hoja de campaña → busca un Aliado en tu mazo y tu pila de descartes, ponlo en juego y dale una carta de Estado "Duro". (Baraja el mazo.)',
  "04158":
    "Inicio. (Esta carta empieza la partida en juego.)\nAcción de Héroe: descarta esta carta y quítala de la hoja de campaña → inflige 5 de Daño al Villano y a cada enemigo que esté enfrentado a ti.",
  "04159a":
    "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +2 de Vida.\nTu Héroe recibe +1 INT.",
  "04159b":
    "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +2 de Vida. Tu Héroe recibe +1 INT.\nRespuesta: después de que derrotes un Plan secundario, agota esta carta → roba 1 carta.",
  "04160a":
    "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +1 de Vida.\nTu Héroe recibe +1 ATQ.",
  "04160b":
    "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +1 de Vida. Tu Héroe recibe +1 ATQ.\nRespuesta de Héroe: después de que derrotes a un Esbirro, agota esta carta → roba 1 carta.",
  "04161a":
    "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +3 de Vida.\nTu Héroe recibe +1 DEF.",
  "04161b":
    "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +3 de Vida. Tu Héroe recibe +1 DEF.\nRespuesta de Héroe: después de que te defiendas contra un ataque, agota esta carta → roba 1 carta.",
  "04162a":
    "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +4 de Vida.\nTu Alter ego recibe +1 REC.",
  "04162b":
    "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +4 de Vida.\nTu Alter ego recibe +1 REC.\nRespuesta: después de que uses tu REC, agota esta carta → roba 1 carta.",
  "05001a":
    "Morfogenética — Respuesta: después de que juegues un Evento de ATAQUE, INTERVENCIÓN o DEFENSA, agota a Ms. Marvel → devuelve ese Evento a tu mano.",
  "05002":
    "Interrupción: cuando Puñal Rojo (este Aliado) sea derrotado, gasta 2 recursos de distintos tipos → inflige 2 de Daño a un enemigo y devuelve Puñal Rojo a tu mano.",
  "05007":
    "Acción de Alter ego: agota a Bruno Carrelli → vincula 1 carta de tu mano boca abajo a esta carta.\nAcción: agota a Bruno Carrelli → añade a tu mano un máximo de 3 cartas que estén vinculadas a esta carta.",
  "05010":
    "Interrupción de Héroe: cuando juegues un Evento de ATAQUE, agota ¡Agrandar! → incrementa en 2 cada instancia de Daño que inflija ese Evento.",
  "05011":
    "Interrupción de Héroe: cuando juegues un Evento de INTERVENCIÓN, agota Encoger → incrementa en 2 cada instancia de Amenaza que quite ese Evento.",
  "05012":
    "Interrupción: cuando un enemigo inicie un ataque contra ti, gasta un recurso [energy] → inflige 2 de Daño a ese enemigo. (Si es derrotado, su ataque termina.)",
  "05014":
    "Interrupción de Héroe (defensa): cuando se ponga boca arriba una carta de Aumento mientras el Villano ataca, anula todos los iconos de Aumento ([boost]) de esa carta. Luego inflige 1 de Daño al Villano por cada icono de Aumento que se haya anulado de este modo.",
  "05015":
    'Acción de Héroe (ataque): aturde a un enemigo (dale una carta de Estado "Aturdido"). Si has pagado el coste de esta carta usando al menos 1 [physical], inflige 3 de Daño a ese enemigo.',
  "05018":
    "[star] Puedes jugar a Mandíbulas (este Aliado) desde tu pila de descartes durante tu turno (pagando su coste en recursos).",
  "05023":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Aguante.\nEl Superhéroe vinculado recibe +3 de Vida. (Esto aumenta la Vida máxima y la Vida restante de ese Superhéroe.)",
  "05024":
    "Usos (3 contadores de Energía). (Entra en juego con 3 contadores. Cuando se acaben, descarta esta carta.)\nRecurso de Héroe: agota Reflejos mejorados y quítale 1 contador de Energía → genera un recurso [energy].",
  "05025":
    "Dale esta carta al jugador que lleva a Kamala Khan.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Kamala Khan → retira del juego En casa de madrugada.\n• Descarta 1 Apoyo Individuo que controles. Si no puedes, esta carta gana Oleada. Descarta esta carta.",
  "05026":
    "Cuando se muestre esta carta: descarta la primera carta del mazo de cada jugador por cada Apoyo Individuo y cada Aliado que haya en juego.",
  "05029":
    "Cuando se muestre esta carta: agota todos los Apoyos Individuo que haya en juego. Por cada Apoyo que se agote de este modo, el Villano se cura 1 de Daño. Si no se agota ningún Apoyo Individuo de este modo, esta carta gana Oleada.",
  "05030":
    "Acción de Héroe (ataque): inflige 3 de Daño a un enemigo. Inflige 3 de Daño a otro enemigo (ambos forman parte del mismo ataque).",
  "05031":
    'Acción de Héroe (ataque): confunde a un enemigo (dale una carta de Estado "Confundido"). Si has pagado el coste de esta carta usando al menos 1 [physical], inflige 3 de Daño a ese enemigo.',
  "05033":
    "+2 REC.\nCuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Tomarse un respiro.",
  "06001b":
    "Digno — Acción: busca en tu mazo y tu pila de descartes la Mejora Mjolnir y añádela a tu mano. (Baraja el mazo.) (Límite de una vez por ronda.)",
  "06002": "Cuando se juegue esta carta: puedes preparar a Thor o a Odinson.",
  "06004":
    "Acción de Alter ego: busca en tu mazo y tu pila de descartes una carta que tenga el rasgo Asgard y añádela a tu mano. (Baraja el mazo.)",
  "06006":
    'Acción de Héroe: gasta X recursos [energy] → inflige X de Daño al Villano y a cada Esbirro que esté enfrentado a ti. Este Daño ignora las cartas de Estado "Duro" si tienes el rasgo AÉREO.',
  "06009": "+1 ATQ.\nRestringida. (Máximo de 2 cartas Restringidas por personaje.)\nThor gana el rasgo AÉREO.",
  "06010": "Recibes +5 de Vida. (Esto aumenta tu Vida máxima y tu Vida restante.)",
  "06011":
    "[star] El coste para jugar a Hércules (este Aliado) se reduce en 1 por cada Esbirro que esté enfrentado a ti.",
  "06012":
    "Cuando se juegue esta carta: puedes infligir 2 de Daño a un Esbirro (3 de Daño si has pagado el coste de esta carta usando al menos 1 [energy]).",
  "06018":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Furia de combate.\nRespuesta: después de que tu Héroe ataque y derrote a un Esbirro, inflige 1 de Daño a tu Héroe y descarta Furia de combate → prepara a tu Héroe.",
  "06019":
    "Restringida. (Máximo de 2 cartas Restringidas por personaje.)\nRespuesta: después de que tu Héroe ataque a un enemigo (con un ataque básico o una capacidad de (ataque)), gasta un recurso [physical] → inflige 2 de Daño a un enemigo.",
  "06020":
    "Cuando se juegue esta carta: puedes mirar las 3 primeras cartas del mazo de Encuentros. Descarta 1 de ellas y vuelve a colocar las demás en el orden que prefieras.",
  "06021": 'Acción de Héroe: dale a tu Héroe una carta de Estado "Duro".',
  "06026":
    "Dale esta carta al jugador que lleva a Odinson.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Odinson → retira del juego La ira de Odín.\n• Descarta Mjolnir de tu mano o del juego. Quedas aturdido. Descarta esta carta.",
  "06028":
    "Interrupción obligada: cuando Loki vaya a ser derrotado, descarta la primera carta del mazo de Encuentros. Si esa carta es una Perfidia, en vez de eso Loki se cura todo el Daño.\n(Esbirro archienemigo de Thor.)",
  "06029":
    'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)\n[star] Aumento: si el Villano está atacando y este ataque inflige Daño a un personaje, aturde a ese personaje (dale una carta de Estado "Aturdido").',
  "06031":
    "Cuando se juegue esta carta: vincula esta carta al Plan principal si no tiene ya vinculada una copia de Bajo vigilancia.\nEl umbral de Amenaza del Plan vinculado se incrementa en 4.",
  "06033":
    "Acción: cura 4 de Daño a una carta de Superhéroe (5 de Daño si has pagado el coste de esta carta usando al menos 1 [mental]).",
  "06034":
    "Usos (3 contadores Físicos). (Entra en juego con 3 contadores. Cuando se acaben, descarta esta carta.)\nRecurso de Héroe: agota Vigor mejorado y quítale 1 contador Físico → genera un recurso [physical].",
  "07001":
    "[star] Respuesta obligada: después del paso uno de la fase del Villano, coloca 1 de Amenaza sobre cada Plan secundario. Traslada el contador de Villano activo al Villano cuyo Plan tenga más Amenaza. (En caso de empate, decide el jugador inicial.)\nSi se completa esta etapa, los jugadores pierden la partida.",
  "07005":
    "Vincula esta carta al Plan secundario del Villano activo.\nNo puede quitarse Amenaza del Plan vinculado mediante una intervención.\nAcción de Héroe: el Villano correspondiente al Plan secundario vinculado te ataca. Luego descarta esta carta.",
  "07008": "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)",
  "07009":
    "Oleada.\n[star] Aumento: traslada el contador de Villano activo al Villano cuyo Plan secundario tenga menos Amenaza. Si tienes adoptada tu identidad de Héroe, ese Villano te ataca después de este ataque. Ese ataque no recibe una carta de aumento.",
  "07011":
    "Cuando se muestre esta carta: elige entre descartar una Mejora que controles o bien colocar 1 de Amenaza sobre el Plan secundario del Villano activo por cada Mejora que controles. Si no controlas ninguna Mejora (aunque acabes de descartar la última), esta carta gana Oleada.\n[star] Aumento: si este ataque no es defendido, descarta una Mejora que controles.",
  "07012":
    "Cuando se muestre esta carta (Alter ego): Destructor ejecuta el Plan. Luego traslada el contador de Villano activo al Villano cuyo Plan secundario tenga menos Amenaza.\nCuando se muestre esta carta (Héroe): Destructor te ataca. Luego traslada el contador de Villano activo al Villano cuyo Plan secundario tenga menos Amenaza.",
  "07014":
    'Cuando se muestre esta carta: el Villano activo se cura 3 de Daño. Dale a ese Villano una carta de Estado "Duro".\n[star] Aumento: traslada el contador de Villano activo al Villano cuyo Plan secundario tenga menos Amenaza. Ese Villano ejecuta el Plan (después de esta activación).',
  "07019":
    'Plan secundario de Bola de Trueno.\nEsta carta no puede abandonar el juego mientras Bola de Trueno esté en juego.\nEstallido gamma — Respuesta obligada: después de que se coloque Amenaza sobre esta carta, si hay al menos 10 de Amenaza sobre ella, aturde a todos los personajes amigos (dales una carta de Estado "Aturdido"). Retira toda la Amenaza de este Plan excepto 3.',
  "07023": "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)",
  "07026":
    "Cuando se muestre esta carta: elige entre descartar una Mejora que controles o bien colocar 1 de Amenaza sobre el Plan secundario del Villano activo por cada Mejora que controles. Si no controlas ninguna Mejora (aunque acabes de descartar la última), esta carta gana Oleada.\n[star] Aumento: si este ataque no es defendido, descarta una Mejora que controles.",
  "07029":
    'Cuando se muestre esta carta: el Villano activo se cura 3 de Daño. Dale a ese Villano una carta de Estado "Duro".\n[star] Aumento: traslada el contador de Villano activo al Villano cuyo Plan secundario tenga menos Amenaza. Ese Villano ejecuta el Plan (después de esta activación).',
  "07032":
    "Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\n[star] Cuando Martinete ejecuta el Plan, la Amenaza se coloca sobre su Plan secundario en vez del Plan principal.",
  "07033":
    "Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\n[star] Cuando Martinete ejecuta el Plan, la Amenaza se coloca sobre su Plan secundario en vez del Plan principal.",
  "07034":
    "Plan secundario de Martinete.\nEsta carta no puede abandonar el juego mientras Martinete esté en juego.\nMartillo pilón — Respuesta obligada: después de que se coloque Amenaza sobre esta carta, si hay al menos 10 de Amenaza sobre ella, cada jugador descarta la Mejora o Apoyo que controle que tenga el coste más alto. Retira toda la Amenaza de este Plan excepto 3.",
  "07036":
    "Vincula esta carta al Plan secundario del Villano activo.\nNo puede quitarse Amenaza del Plan vinculado mediante una intervención.\nAcción de Héroe: el Villano correspondiente al Plan secundario vinculado te ataca. Luego descarta esta carta.",
  "07037": "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)",
  "07041":
    'Cuando se muestre esta carta: el Villano activo se cura 3 de Daño. Dale a ese Villano una carta de Estado "Duro".\n[star] Aumento: traslada el contador de Villano activo al Villano cuyo Plan secundario tenga menos Amenaza. Ese Villano ejecuta el Plan (después de esta activación).',
  "07043":
    'Cuando se muestre esta carta: quedas confundido (dale a tu Superhéroe una carta de Estado "Confundido"). Si ya estabas confundido, Martinete ejecuta el Plan.\n[star] Aumento: dale al Villano activo una carta de Estado "Duro". Si ya tenía una carta de Estado "Duro", coloca 2 de Amenaza sobre su Plan.',
  "07044":
    'Cuando se muestre esta carta (Alter ego): Martinete ejecuta el Plan. Si Martinete tiene una carta de Estado "Duro", recibe +2 PLA para esta activación.\nCuando se muestre esta carta (Héroe): Martinete te ataca. Si Martinete tiene una carta de Estado "Duro", recibe +2 ATQ para esta activación.',
  "07045":
    'Cuando se muestre esta carta: retira todas las cartas de Estado "Aturdido" y "Confundido" de todos los Villanos. Si no se retira ninguna carta de Estado de este modo, esta carta gana Oleada.\n[star] Aumento: quedas confundido (dale a tu Superhéroe una carta de Estado "Confundido").',
  "07046":
    "[star] Cuando Bulldozer ejecuta el Plan, la Amenaza se coloca sobre su Plan secundario en vez del Plan principal.\n[star] Interrupción obligada: cuando Bulldozer ataca, su ataque gana Brutalidad. (Si este ataque derrota a un Aliado, inflige el Daño sobrante al Superhéroe del jugador que controla ese Aliado.)",
  "07047":
    "[star] Cuando Bulldozer ejecuta el Plan, la Amenaza se coloca sobre su Plan secundario en vez del Plan principal.\n[star] Interrupción obligada: cuando Bulldozer ataca, su ataque gana Brutalidad. (Si este ataque derrota a un Aliado, inflige el Daño sobrante al Superhéroe del jugador que controla ese Aliado.)",
  "07050":
    "Vincula esta carta al Plan secundario del Villano activo.\nNo puede quitarse Amenaza del Plan vinculado mediante una intervención.\nAcción de Héroe: el Villano correspondiente al Plan secundario vinculado te ataca. Luego descarta esta carta.",
  "07052": "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)",
  "07056":
    "Cuando se muestre esta carta: elige entre descartar una Mejora que controles o bien colocar 1 de Amenaza sobre el Plan secundario del Villano activo por cada Mejora que controles. Si no controlas ninguna Mejora (aunque acabes de descartar la última), esta carta gana Oleada.\n[star] Aumento: si este ataque no es defendido, descarta una Mejora que controles.",
  "07058":
    "Cuando se muestre esta carta: descarta 1 carta de tu mano al azar. Si tienes adoptada tu identidad de Héroe, sufres tanto Daño como el coste impreso de esa carta. Si tienes adoptada tu identidad de Alter ego, coloca tanta Amenaza sobre el Plan secundario de Bulldozer como el coste impreso de esa carta.",
  "07059":
    "Cuando se muestre esta carta: descarta las X primeras cartas de tu mazo, siendo X el valor de ATQ de Bulldozer. Coloca 1 de Amenaza sobre el Plan secundario de Bulldozer por cada tipo de carta distinto que se haya descartado de este modo.",
  "08001a":
    "Hacedora de viudas — Respuesta: después de que resuelvas la capacidad de una carta de PLANIFICACIÓN que controles, inflige 1 de Daño a un enemigo.",
  "08002":
    "[star] El coste para jugar al Soldado de Invierno (este Aliado) se reduce en 1 por cada carta de PLANIFICACIÓN que controles.",
  "08003":
    'Acción (intervención): quita 4 de Amenaza de un Plan. Confunde al Villano (dale una carta de Estado "Confundido").',
  "08004":
    "Acción de Héroe: efectúa los 3 ataques siguientes por orden (cada uno es un ataque distinto):\n• Inflige 1 de Daño a un enemigo.\n• Inflige 2 de Daño a un enemigo.\n• Inflige 3 de Daño a un enemigo.",
  "08006":
    "Interrupción de Héroe (ataque): cuando se ponga boca arriba una carta de aumento, descarta Combate acrobático → anula los iconos de Aumento de esa carta (debe tener al menos 1). Inflige 1 de Daño al Villano por cada icono de Aumento que se haya anulado de este modo.",
  "08009":
    "+1 DEF.\nRespuesta de Héroe: después de que resuelvas la capacidad de una carta de PLANIFICACIÓN que controles, agota el Traje sintético → prepara a la Viuda Negra.",
  "08010":
    'Respuesta de Héroe (ataque): después de que entre en juego un Esbirro (ataque veloz se resuelve antes), descarta la Picadura de Viuda → inflige 2 de Daño a ese Esbirro y atúrdelo (dale una carta de Estado "Aturdido").',
  "08011":
    "Cuando se juegue esta carta: puedes buscar una carta de PLANIFICACIÓN en tu mazo y en tu pila de descartes y añadirla a tu mano. (Baraja el mazo.)",
  "08012":
    "Respuesta: después de que un Esbirro ejecute el Plan, agota a Temblor (este Aliado) → inflige 2 de Daño a ese Esbirro.",
  "08023":
    "Requiere (VENGADOR). (Juega esta carta sólo si tu identidad tiene el rasgo VENGADOR.)\nRecurso: agota el Quintransporte → genera un recurso [wild].",
  "08025":
    "Dale esta carta al jugador que lleva a Natasha Romanoff.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Natasha Romanoff → retira del juego En la lista negra.\n• Descarta la carta de Planificación que controles de mayor coste. Si no puedes, esta carta gana Oleada. Descarta esta carta.",
  "08027": "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  "08028": "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)",
  "09001a":
    'Dominio de la magia — Acción: agota al Doctor Extraño y paga el coste de la primera carta del mazo de INVOCACIÓN → resuelve la capacidad "Especial" de esa carta.',
  "09002":
    "Acción: agota a Wong (este Aliado) → elige entre curar 1 de Daño a tu carta de Superhéroe o bien descartar la primera carta del mazo de INVOCACIÓN.",
  "09006":
    "Acción de Alter ego: busca una carta del Doctor Extraño en tu mazo y en tu pila de descartes y añádela a tu mano. (Baraja el mazo.)",
  "09010":
    "+1 INT. +1 ATQ. +1 DEF.\nTemporal. (Descarta esta carta al final de la ronda.)\nCuando se juegue esta carta: vincula esta carta a un Superhéroe.",
  "09012":
    "Cuando se juegue esta carta: puedes buscar una carta de Evento entre las 5 primeras cartas de tu mazo y añadirla a tu mano. (Baraja el mazo.)",
  "09013": "Interrupción: cuando Clea (este Aliado) sea derrotada, devuélvela al mazo de su propietario y barájalo.",
  "09014":
    "Cuando se juegue esta carta: coloca 2 contadores Místicos sobre esta carta.\n[star] Interrupción: cuando Puño de Hierro (este Aliado) ataque a un enemigo, quítale 1 contador Místico → aturde a ese enemigo e inflígele 1 de Daño.",
  "09019":
    "Usos (3 contadores de Medicina).\nAcción: agota a La Enfermera de Noche y quítale 1 contador de Medicina → cura 1 de Daño a un Héroe y descarta 1 carta de Estado (de cualquier tipo) que tenga asignada.",
  "09020":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Imperturbable.\nRespuesta: después de que defiendas contra un ataque y no sufras Daño (sin contar el Daño de las capacidades de Aumento), agota Imperturbable → roba 1 carta.",
  "09021": "Interrupción: cuando un Héroe vaya a sufrir cualquier cantidad de Daño, reduce esa cantidad en 1.",
  "09026":
    "Requiere (MÍSTICO). (Juega esta carta sólo si tu identidad tiene el rasgo MÍSTICO.)\nRecibes +1 al tamaño de tu mano mientras tengas adoptada tu identidad de Héroe.",
  "09027":
    "Dale esta carta al jugador que lleva a Stephen Extraño.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Stephen Extraño → retira del juego Desgaste físico.\n• El próximo Evento que juegues costará 3 recursos adicionales. Después de jugarlo, descarta esta carta.",
  "09028":
    "[star] Interrupción obligada: cuando el Barón Mordo te ataque, descarta la primera carta de tu mazo. Si el recurso impreso de esa carta tiene:\n[physical] – Quedas aturdido.\n[energy] – Sufres 2 de Daño.\n[mental] – Quedas confundido.\n[wild] – Todo lo anterior.\n(Esbirro archienemigo del Doctor Extraño.)",
  "09030":
    "Vincula esta carta a tu Héroe. (Si tienes adoptada la identidad de tu Alter ego, descarta esta carta.)\nInterrupción obligada: cuando juegues un Evento, anula sus efectos y descártalo. Luego descarta esta carta.",
  "09031":
    "Cuando se muestre esta carta (Alter ego): descarta una carta de tu mano que tenga el coste más alto. Coloca tanta Amenaza sobre el Plan principal como el coste impreso de esa carta.\nCuando se muestre esta carta (Héroe): descarta una carta de tu mano que tenga el coste más alto. Sufres tanto Daño como el coste impreso de esa carta.",
  "09032":
    'Especial: aturde a un enemigo (dale una carta de Estado "Aturdido") e inflígele 7 de Daño. Coloca esta carta en la pila de descartes del mazo de INVOCACIÓN.',
  "09033":
    'Especial: confunde al Villano (dale una carta de Estado "Confundido") y quita 4 de Amenaza de un Plan. Coloca esta carta en la pila de descartes del mazo de INVOCACIÓN.',
  "09034":
    'Especial: dale una carta de Estado "Duro" a un máximo de 3 personajes. Coloca esta carta en la pila de descartes del mazo de INVOCACIÓN.',
  "09037": "Interrupción: cuando tu Héroe realice un ataque básico, recibe +2 ATQ para ese ataque.",
  "09039": "Reduce en 1 el coste de cada Mejora que se juegue sobre Iron Man (este Aliado).",
  "10001a": "Enfurecido — Interrupción obligada: cuando termine tu turno, descarta tu mano.",
  "11007a":
    'Contenido: Kang (I), todos los Kang (II) y Kang (III). Conjuntos de Encuentros de Kang y Normal. Un conjunto de Encuentros modular (recomendado: Temporal).\nPreparación: aparta a un lado todas las cartas de Kang (II), Kang (III) y todas las copias del Plan secundario "El dominio de Kang". Retira del juego las cartas de Obligación de cada jugador. Baraja el mazo de Encuentros.',
  "11008a":
    "Cuando se muestre esta carta: coloca 1 ficha de Aceleración sobre esta carta por cada Plan secundario que haya en juego, luego descarta todos los Planes secundarios. Cada jugador muestra una etapa 3A al azar, siguiendo el orden de jugadores. Retira del juego todos los Planes de etapa 3 que no se hayan utilizado.",
  "11009a":
    "Cuando se muestre esta carta: crea tu propia zona de partida y coloca este Plan en ella. Añade a Kang (Inmortus) a la zona de partida y coge una carta de Encuentro.\n(Se considera que las cartas de Entorno están en todas las zonas de partida.)",
  "11010a":
    "Cuando se muestre esta carta: crea tu propia zona de partida y coloca este Plan en ella. Añade a Kang (Iron Lad) a la zona de partida y coge una carta de Encuentro.\n(Se considera que las cartas de Entorno están en todas las zonas de partida.)",
  "11010b":
    "Respuesta obligada: después de que se complete esta etapa, coloca 1 copia apartada de El dominio de Kang boca abajo debajo de la etapa 4A. Al final de la fase, retira del juego a Kang (Iron Lad) y esta etapa, y combina tu zona de partida con otra zona de partida.\nSi todos los jugadores presentes en esta etapa son derrotados, esta etapa se completa.",
  "11011a":
    "Cuando se muestre esta carta: crea tu propia zona de partida y coloca este Plan en ella. Añade a Kang (Rama-Tut) a la zona de partida y coge una carta de Encuentro.\n(Se considera que las cartas de Entorno están en todas las zonas de partida.)",
  "11012a":
    "Cuando se muestre esta carta: crea tu propia zona de partida y coloca este Plan en ella. Añade a Kang (Centurión Escarlata) a la zona de partida y coge una carta de Encuentro.\n(Se considera que las cartas de Entorno están en todas las zonas de partida.)",
  "11013a":
    "Cuando se muestre esta carta: muestra a Kang (III) y añádelo a la zona de partida. Muestra todas las copias de El dominio de Kang que estén boca abajo debajo de esta etapa.",
  "13001c":
    "[star] La Amenaza que quites usando tu INT básica puede repartirse como elijas entre varios Planes.\n[star] El Daño que inflijas usando tu ATQ básico puede repartirse como elijas entre varios enemigos.",
  "14001a":
    'Supervelocidad — Respuesta: después de que uses uno de los atributos básicos de Mercurio (INT, ATQ o DEF), prepáralo. (Límite de una vez por fase.) (Quitarse en su lugar una carta de Estado "Aturdido" o "Confundido" no cuenta.)',
};
