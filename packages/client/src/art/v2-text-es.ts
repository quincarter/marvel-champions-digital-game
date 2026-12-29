/**
 * The Spanish wording of every V2-style scan whose rules text differs from the official printing in either language,
 * by the V2 scan's file name (`art/v2-scans.ts`): bluefireF5ran's own list (issue #1539). A scan filed twice under two
 * codes is listed once, under the one the game draws. Data only, loaded on demand: `art/v2-text.ts` says how it is used.
 */
export const V2_TEXT_ES: Readonly<Record<string, string>> = {
  "01002":
    "Cuando se juegue esta carta: descarta las 2 primeras cartas de tu mazo. Añade a tu mano todas las cartas con un recurso [mental] impreso que hayas descartado de este modo.",
  "01007":
    "Cuando se juegue esta carta: vincula esta carta a un Esbirro.\nInterrupción obligada: cuando el Esbirro vinculado sea derrotado, quita 3 de Amenaza de un Plan.",
  "01008":
    "Usos (3 contadores de Telaraña). (Entra en juego con 3 contadores. Cuando se acaben, descarta esta carta.)\nRecurso de Héroe: agota los Lanzarredes y quítales 1 contador de Telaraña → genera un recurso [wild].",
  "01009":
    "Requiere (identidad de Héroe).\nCuando se juegue esta carta: vincula esta carta a un enemigo que no tenga ya una copia vinculada.\n[star] Interrupción obligada: cuando el enemigo vinculado vaya a atacar, en vez de eso descarta esta carta. Luego aturde a ese enemigo.",
  "01010a":
    "Redirigir energía — Acción: gasta un recurso [energy] y cura 1 de Daño a la Capitana Marvel → roba 1 carta. (Límite de una vez por ronda.) (No puedes pagar este coste si no tiene Daño.)",
  "01011": 'Cuando se juegue esta carta: puedes confundir al Villano (dale una carta de Estado "Confundido").',
  "01013":
    "Acción de Héroe (ataque): inflige 5 de Daño a un enemigo. Si has pagado el coste de esta carta usando al menos 1 [energy], roba 1 carta.",
  "01016": "+1 DEF.\n[star] Mientras tengas el rasgo AÉREO, la Capitana Marvel recibe +2 DEF en lugar de +1.",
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
    "[star] Respuesta obligada: después de que Hulk (este Aliado) ataque, descarta la primera carta de tu mazo. Si su recurso impreso tiene:\n[physical] – Inflige 2 de Daño a un enemigo.\n[energy] – Inflige 1 de Daño a cada personaje.\n[mental] – Descarta a Hulk.\n[wild] – Todo lo anterior.",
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
    "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)\n(Icono de Riesgo: durante la fase del Villano, reparte 1 carta de Encuentro adicional en total, no 1 por jugador.)",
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
    "Killmonger no puede sufrir Daño causado por Mejoras Pantera Negra.\n(Esbirro Archienemigo de Pantera Negra.)",
  "01158":
    'Oleada.\nCuando se muestre esta carta: dales una carta de Estado "Duro" al Villano y a todos los Esbirros que estén enfrentados a ti.\n[star] Aumento: dale al Villano una carta de Estado "Duro".',
  "01160":
    "Dale esta carta al jugador que lleva a Jennifer Walters.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Jennifer Walters → retira del juego Trabajo jurídico.\n• Asigna 1 ficha de Aceleración al Plan principal. Descarta esta carta.",
  "01161": "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  "01162": "[star] Titania recibe +X ATQ, siendo X igual a su Vida restante.\n(Esbirro Archienemigo de Hulka.)",
  "01163":
    "Vincula esta carta al Esbirro que tenga el valor impreso más alto de Vida. Si no hay Esbirros en juego, esta carta gana Oleada.\nEl Esbirro vinculado recibe +3 de Vida.",
  "01165":
    "Dale esta carta al jugador que lleva a Peter Parker.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Peter Parker → retira del juego Aviso de desahucio.\n• Descarta 1 carta de tu mano al azar. Esta carta gana Oleada. Descarta esta carta.",
  "01166":
    "Cuando se muestre esta carta: cada jugador coloca aquí boca abajo una carta al azar de su mano.\nCuando se derrote esta carta: devuelve cada carta boca abajo de aquí a la mano de su propietario.",
  "01167":
    "Ataque veloz. (Después de que este Esbirro se enfrente a un jugador con la identidad de Héroe, lo ataca.)\n(Esbirro Archienemigo de Spiderman.)",
  "01168":
    'Cuando se muestre esta carta: aturde a tu Héroe (dale una carta de Estado "Aturdido"). Si el Buitre está en juego, esta carta gana Oleada.\n[star] Aumento: si esta activación inflige Daño a un personaje amigo, aturde a ese personaje (dale una carta de Estado "Aturdido").',
  "01170":
    "Dale esta carta al jugador que lleva a Tony Stark.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Tony Stark → retira del juego Problemas de negocios.\n• Agota todas las Mejoras que controles. Descarta esta carta.",
  "01171": "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  "01172":
    "Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\n(Esbirro Archienemigo de Iron Man.)",
  "01175":
    "Dale esta carta al jugador que lleva a Carol Danvers.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Carol Danvers → retira del juego Emergencia familiar.\n• Quedas aturdido. Esta carta gana Oleada. Descarta esta carta.",
  "01176": "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  "01177":
    "[star] Respuesta obligada: después de que Yon-Rogg ataque, coloca 1 de Amenaza sobre El psicomagnetrón.\n(Esbirro Archienemigo de la Capitana Marvel.)",
  "01178":
    "Oleada.\nCuando se muestre esta carta: coloca 1 de Amenaza sobre el Plan principal.\n[star] Aumento: si el Villano está efectuando un ataque no defendido, coloca 1 de Amenaza sobre el Plan principal.",
  "01180":
    "Cuando se muestre esta carta: si Madame Hydra no está en juego, localízala y ponla en juego enfrentada a ti. Coloca 2 de Amenaza adicional sobre esta carta por cada enemigo Hydra que haya en juego.",
  "01182":
    "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\nCuando se derrote esta carta: reparte una carta de Encuentro al jugador enfrentado.",
  "01183": "Cuando se muestre esta carta: si MODOK no está en juego, localízalo y ponlo en juego enfrentado a ti.",
  "01184": "Represalia 2. (Después de que se ataque a este personaje, inflige 2 de Daño al atacante.)",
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
    "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nEmpresa criminal entra en juego con 2[per_hero] contadores de Infamia. Si no hay contadores de Infamia sobre esta carta, dales la vuelta a Norman Osborn y a Empresa criminal.",
  "02006b":
    "Permanente.\nEstado de locura entra en juego con 2[per_hero] contadores de Locura. Si no hay contadores de Locura sobre esta carta, dales la vuelta al Duende Verde y a Estado de locura. (Si esto ocurre durante un ataque del Duende Verde, Norman Osborn termina ese ataque con 0 de ATQ más los iconos de Aumento.)",
  "02008":
    "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\n[star] Aumento: coloca 1 contador de Infamia sobre Empresa criminal. Si no puedes hacerlo, quita 1 contador de Locura de Estado de locura.",
  "02010":
    "Si el Villano es Norman Osborn, este Plan gana Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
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
    "Leyenda viviente — Reduce en 1 el coste del primer Aliado que se juegue en cada ronda (sin efecto si ya se ha jugado uno en esta ronda).\nPreparación: busca en tu mazo y tu pila de descartes la Mejora Escudo del Capitán América y añádela a tu mano. (Baraja el mazo.)",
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
  "03027":
    "Cuando se muestre esta carta: siguiendo el orden de jugadores, cada jugador descarta la primera carta del mazo de Encuentros y sufre 1 de Daño por cada icono de Aumento descartado de este modo.",
  "03028":
    "Ataque veloz. (Después de que este Esbirro se enfrente a un jugador con la identidad de Héroe, lo ataca.)\nMientras el Barón Zemo esté enfrentado a ti, no puedes intervenir.\n(Esbirro Archienemigo del Capitán América.)",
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
    '[star] El ataque básico del Caballero Negro (este Aliado) gana Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  "04013":
    "Acción: Goliat (este Aliado) recibe +4 ATQ hasta el final de la fase. Al final de la fase, descarta a Goliat. (Máximo de una vez por fase.)",
  "04014": "Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)",
  "04015":
    "Cuando se juegue esta carta: vincula esta carta a un Aliado VENGADOR que no tenga ya vinculada una copia de Aeromoto.\nEl Aliado vinculado gana el rasgo AÉREO.\nAcción: agota la Aeromoto → prepara al Aliado vinculado.",
  "04017": 'Acción de Héroe: dale una carta de Estado "Duro" a un Aliado que controles.',
  "04020":
    "Dureza.\n[star] El ataque básico de Máquina de Guerra (este Aliado) gana A distancia. (Los ataques A distancia ignoran Guardia y Represalia.)",
  "04026":
    "Dale esta carta al jugador que lleva a Clint Barton.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Clint Barton → retira del juego Pasado criminal.\n• Descarta del juego el Arco de Ojo de Halcón. Descarta esta carta.",
  "04027":
    'Ataque veloz.\n[star] Los ataques de Fuego Cruzado ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)\n(Esbirro Archienemigo de Ojo de Halcón.)\n[star] Aumento: si esta carta se resuelve durante un ataque, ese ataque gana Penetrante.',
  "04028":
    "Cuando se muestre esta carta: el jugador que lleva a Clint Barton busca a Pájaro Burlón en su mano, su mazo, su pila de descartes y su zona de juego, y la coloca boca arriba debajo de esta carta. Cuando se derrote este Plan, devuelve a Pájaro Burlón a la mano de su propietario.",
  "04029":
    "Vincula esta carta a Fuego Cruzado si es posible. Si no es posible, vincula esta carta al Villano.\n[star] Los ataques del enemigo vinculado ganan A distancia. (Los ataques A distancia ignoran la Represalia.)\nAcción de Héroe: agota tu Héroe y gasta un recurso [wild] → descarta el Fusil de Fuego Cruzado.",
  "04030":
    "Cuando se muestre esta carta (Alter ego): coloca 3 de Amenaza sobre el Plan principal.\nCuando se muestre esta carta (Héroe): inflige 3 de Daño a tu Héroe.",
  "04031a":
    "Agilidad sobrehumana — Interrupción: cuando juegues una carta de Aspecto, Spiderwoman recibe +1 INT, +1 ATQ y +1 DEF hasta el final de la ronda. (Límite de una vez por ronda para cada aspecto.)",
  "04032": "[star] Respuesta: después de que la Capitana Marvel (este Aliado) use un atributo básico, roba 1 carta.",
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
  "04047":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Investigador sagaz.\nRespuesta de Héroe: después de que se derrote un Plan secundario, agota Investigador sagaz → roba 1 carta.",
  "04053":
    "Dale esta carta al jugador que lleva a Jessica Drew.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Jessica Drew → retira del juego Lealtad dudosa.\n• Coloca 3 de Amenaza sobre el Plan principal. Descarta esta carta.",
  "04055": "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)",
  "04057":
    "Cuando se muestre esta carta: cada Esbirro Hydra que esté enfrentado a un Héroe ataca a ese Héroe. Cada jugador que no sea atacado de este modo localiza un Esbirro Hydra (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y lo pone en juego enfrentado a él.",
  "04058":
    '[star] Mientras Calavera tenga un Accesorio Arma, sus ataques ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  "04059":
    "[star] Mientras Calavera tenga un Accesorio Arma, sus ataques ganan Penetrante.\nCuando se muestre esta carta: localiza la Ametralladora de Calavera (búscala en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y vincúlala a Calavera.",
  "04060":
    '[star] Mientras Calavera tenga un Accesorio Arma, sus ataques ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)\nCuando se muestre esta carta: muestra la primera carta del mazo de Armas experimentales.',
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
    "El Hombre Absorbente gana el rasgo de todo Entorno que haya en juego.\nCuando se muestre esta carta: si está en juego Poder de absorción superior, dale 1 carta de Encuentro a cada jugador. De no ser así, localiza Poder de absorción superior (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstralo.",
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
    'Cuando se muestre esta carta: si el Hombre Absorbente tiene el rasgo:\n• Hielo, agota tu Superhéroe.\n• Metal, dale al Hombre Absorbente una carta de Estado "Duro" y cúrale 1 de Daño.\n• Piedra, dale al Hombre Absorbente 1 carta de aumento boca abajo.\n• Madera, descarta 1 carta de tu mano al azar.',
  "04090":
    'Cuando se muestre esta carta: quedas aturdido. Si el Hombre Absorbente tiene el rasgo Hielo, sufres 2 de Daño indirecto.\n[star] Aumento: si el Hombre Absorbente tiene el rasgo Hielo o Metal, dale una carta de Estado "Duro".',
  "04091":
    "Cuando se muestre esta carta: cada jugador debe elegir entre gastar un recurso [energy] o bien sufrir 2 de Daño indirecto (3 de Daño indirecto si hay al menos 5 contadores de Demora sobre el Plan principal).",
  "04092": "El Hombre Absorbente gana los rasgos Hielo, Madera, Metal y Piedra.\n[star] Aumento: muestra esta carta.",
  "04096b":
    "Contenido: Supervisor (I) y Supervisor (II). Conjuntos de Encuentros del Supervisor, Patrulla de Hydra y Normal. Un conjunto de Encuentros modular (Maestro de armas).\nPreparación: aparta todos los Aliados Cautivo a un lado, fuera del juego. Localiza Patrulla de Hydra (búscala en el mazo de Encuentros y luego baraja) y ponla en juego.",
  "04097":
    "Respuesta: después de que juegues al Caballero Luna (este Aliado) desde tu mano, gasta un recurso [wild] → roba 2 cartas.",
  "04098":
    "Respuesta: después de que juegues a Shang-Chi (este Aliado) desde tu mano, gasta un recurso [energy] → aturde a un enemigo.",
  "04099":
    "Respuesta: después de que juegues a Tigre Blanco (este Aliado) desde tu mano, gasta un recurso [mental] → quita 3 de Amenaza de un Plan.",
  "04100":
    "Respuesta: después de que juegues a Elektra (este Aliado) desde tu mano, gasta un recurso [physical] → inflige 3 de Daño a un enemigo.",
  "04101":
    "[star] Los ataques del Cazador de Hydra ganan A distancia y Penetrante. (Los ataques A distancia ignoran la Represalia.)\n[star] Aumento: si tienes adoptada tu identidad de Héroe, sufres 1 de Daño. De no ser así, coloca 1 de Amenaza sobre el Plan principal.",
  "04102":
    'Vincula esta carta al Supervisor.\n[star] Los ataques del Supervisor ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)\nAcción de Héroe: agota tu Héroe y gasta recursos [mental] [physical] → descarta esta carta.',
  "04103":
    "Vincula esta carta al Supervisor.\nEl Supervisor gana Represalia 1.\nAcción de Héroe: agota tu Héroe y gasta recursos [mental] [physical] → descarta esta carta.",
  "04104":
    "Vincula esta carta al Supervisor.\nInterrupción obligada: cuando un jugador ataque al Supervisor, se evita todo el Daño que vaya a sufrir el Supervisor y en vez de eso se inflige esa misma cantidad de Daño a la carta de Superhéroe de ese jugador. Luego descarta Reflejos fotográficos. (Máximo de una vez por ataque.)",
  "04105":
    "Cuando se muestre esta carta (Alter ego): descarta las 5 primeras cartas de tu mazo. Si se ha descartado de este modo una carta Intervención, el Supervisor ejecuta el Plan.\nCuando se muestre esta carta (Héroe): descarta las 5 primeras cartas de tu mazo. Si se ha descartado de este modo una carta Ataque, el Supervisor te ataca.",
  "04107":
    "Cuando se muestre esta carta: coloca boca abajo debajo de este Plan 1 Aliado Cautivo al azar que esté apartado. Cuando se derrote este Plan, el jugador que lo haya derrotado añade ese Aliado a su mano y retira del juego este Plan.",
  "04108": 'Respuesta obligada: después de que entre en juego un Esbirro, dale una carta de Estado "Duro".',
  "04109": "Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)",
  "04110":
    "Represalia 1.\nCuando se muestre esta carta: localiza el Plan secundario Sujetos de prueba (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstralo.",
  "04111":
    "Represalia 1.\nCuando se muestre esta carta: cada jugador localiza un Esbirro (búscalo en el mazo y la pila de descartes de Encuentros, y luego baraja) y lo muestra.",
  "04112b":
    "Contenido: Zola (I) y Zola (II). Conjuntos de Encuentros de Zola y Normal. Un conjunto de Encuentros modular (Civiles en peligro).\nPreparación: localiza Prisión de Hydra (búscala en el mazo de Encuentros y luego baraja) y muéstrala. Cada jugador localiza una copia del Biosiervo definitivo (del mismo modo) y la pone en juego enfrentada a él.",
  "04113":
    "[star] Respuesta obligada: después de resolver el paso uno de la fase del Villano, coloca 1 contador de Prueba sobre esta carta. Luego, si hay al menos 3 contadores de Prueba sobre esta carta, descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Esbirro. Pon en juego ese Esbirro enfrentado al jugador inicial y quita 3 contadores de Prueba de este Plan.\nSi se completa esta etapa, los jugadores pierden la partida.",
  "04113b":
    "Cuando se muestre esta carta: cada jugador localiza un Esbirro (búscalo en el mazo y la pila de descartes de Encuentros, y luego baraja) y lo muestra.",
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
  "04131":
    'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)\n[star] Aumento: dale al Villano una carta de Estado "Duro" y otra carta de aumento.',
  "04132":
    "Vincula esta carta a Cráneo Rojo.\n[star] Los ataques de Cráneo Rojo ganan A distancia y Penetrante. (Los ataques A distancia ignoran la Represalia.)\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.\n[star] Aumento: vincula esta carta a Cráneo Rojo.",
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
  "04139":
    "Cráneo Rojo no puede sufrir Daño.\nInterrupción: cuando un personaje intervenga contra este Plan secundario, puede usar su ATQ en vez de su INT. (Un personaje con INT «–» no puede intervenir contra este Plan.)",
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
  "04153":
    "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\nCuando se derrote esta carta: reparte una carta de Encuentro al jugador enfrentado.",
  "04154":
    "Cuando se derrote esta carta: cada jugador localiza un Esbirro Hydra (búscalo en el mazo y la pila de descartes de Encuentros, y luego baraja) y lo pone en juego enfrentado a él.",
  "04155":
    "Inicio. (Esta carta empieza la partida en juego.)\nAcción de Héroe: descarta esta carta y quítala de la hoja de campaña → prepara tu Héroe y cúrale 5 de Daño.",
  "04156":
    "Inicio. (Esta carta empieza la partida en juego.)\nAcción de Héroe: descarta esta carta y quítala de la hoja de campaña → roba 5 cartas.",
  "04157":
    'Inicio. (Esta carta empieza la partida en juego.)\nAcción de Héroe: descarta esta carta y quítala de la hoja de campaña → busca un Aliado en tu mazo y tu pila de descartes, ponlo en juego y dale una carta de Estado "Duro". (Baraja el mazo.)',
  "04158":
    "Inicio. (Esta carta empieza la partida en juego.)\nAcción de Héroe: descarta esta carta y quítala de la hoja de campaña → inflige 5 de Daño al Villano y a cada enemigo que esté enfrentado a ti.",
  "04159a":
    "+1 INT.\nPermanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +2 de Vida.",
  "04159b":
    "+1 INT.\nPermanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +2 de Vida.\n[star] Respuesta: después de que derrotes un Plan secundario, agota esta carta → roba 1 carta.",
  "04160a":
    "+1 ATQ.\nPermanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +1 de Vida.",
  "04160b":
    "+1 ATQ.\nPermanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +1 de Vida.\n[star] Respuesta de Héroe: después de que derrotes a un Esbirro, agota esta carta → roba 1 carta.",
  "04161a":
    "+1 DEF.\nPermanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +3 de Vida.",
  "04161b":
    "+1 DEF.\nPermanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +3 de Vida.\n[star] Respuesta de Héroe: después de que te defiendas contra un ataque, agota esta carta → roba 1 carta.",
  "04162a":
    "+1 REC.\nPermanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +4 de Vida.",
  "04162b":
    "+1 REC.\nPermanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nRecibes +4 de Vida.\n[star] Respuesta: después de que uses tu REC, agota esta carta → roba 1 carta.",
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
    "Interrupción: cuando un enemigo inicie un ataque contra ti, gasta un recurso [energy] → inflige 2 de Daño a ese enemigo. (Si ese enemigo es derrotado, su ataque termina y no inflige Daño.)",
  "05014":
    "Interrupción de Héroe (defensa): cuando se ponga boca arriba una carta de aumento mientras el Villano ataca, anula todos los iconos de Aumento ([boost]) de esa carta. Luego inflige 1 de Daño al Villano por cada icono de Aumento que se haya anulado de este modo.",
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
  "06005":
    "Acción de Héroe (ataque): agota Mjolnir → inflige 8 de Daño a un enemigo y devuelve Mjolnir a tu mano. Este ataque gana Brutalidad. (El Daño sobrante de este ataque se inflige al Villano.)",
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
    "Interrupción obligada: cuando Loki vaya a ser derrotado, descarta la primera carta del mazo de Encuentros. Si esa carta es una Perfidia, en vez de eso Loki se cura todo el Daño.\n(Esbirro Archienemigo de Thor.)",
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
    'Respuesta de Héroe (ataque): después de que entre en juego un Esbirro (Ataque veloz se resuelve antes), descarta la Picadura de Viuda → inflige 2 de Daño a ese Esbirro y atúrdelo (dale una carta de Estado "Aturdido").',
  "08011":
    "Cuando se juegue esta carta: puedes buscar una carta de PLANIFICACIÓN en tu mazo y en tu pila de descartes y añadirla a tu mano. (Baraja el mazo.)",
  "08012":
    "Respuesta: después de que un Esbirro ejecute el Plan, agota a Temblor (este Aliado) → inflige 2 de Daño a ese Esbirro.",
  "08023":
    "Requiere (VENGADOR). (Juega esta carta sólo si tu Superhéroe tiene el rasgo VENGADOR.)\nRecurso: agota el Quintransporte → genera un recurso [wild].",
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
  "09016":
    "Acción de Héroe (ataque): cura 2 de Daño a tu Héroe → inflige 2 de Daño a un enemigo. (No puedes pagar este coste si tu Héroe tiene menos de 2 de Daño.)",
  "09019":
    "Usos (3 contadores de Medicina).\nAcción: agota a La Enfermera de Noche y quítale 1 contador de Medicina → cura 1 de Daño a un Héroe y descarta 1 carta de Estado (de cualquier tipo) que tenga asignada.",
  "09020":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Imperturbable.\nRespuesta: después de que defiendas contra un ataque y no sufras Daño (sin contar el Daño de las capacidades de Aumento), agota Imperturbable → roba 1 carta.",
  "09021": "Interrupción: cuando un Héroe vaya a sufrir cualquier cantidad de Daño, reduce esa cantidad en 1.",
  "09026":
    "Requiere (MÍSTICO). (Juega esta carta sólo si tu Superhéroe tiene el rasgo MÍSTICO.)\nRecibes +1 al tamaño de tu mano mientras tengas adoptada tu identidad de Héroe.",
  "09027":
    "Dale esta carta al jugador que lleva a Stephen Extraño.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Stephen Extraño → retira del juego Desgaste físico.\n• El próximo Evento que juegues costará 3 recursos adicionales. Después de jugarlo, descarta esta carta.",
  "09028":
    "[star] Interrupción obligada: cuando el Barón Mordo te ataque, descarta la primera carta de tu mazo. Si el recurso impreso de esa carta tiene:\n[physical] – Quedas aturdido.\n[energy] – Sufres 2 de Daño.\n[mental] – Quedas confundido.\n[wild] – Todo lo anterior.\n(Esbirro Archienemigo del Doctor Extraño.)",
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
  "10002":
    "Sólo puedes gastar recursos [physical] para pagar el coste de esta carta (ninguno si su coste se reduce a 0).\nAcción de Héroe (ataque): inflige tanto Daño a un enemigo como tu ATQ.",
  "10006":
    "Acción de Héroe: prepara a Hulk. Si has pagado el coste de esta carta exclusivamente con recursos [physical] (al menos 1), roba 1 carta.",
  "10007": "Gasta esta carta sólo si tienes adoptada tu identidad de Héroe.",
  "10009":
    "+1 ATQ.\nRequiere (identidad de Héroe). (Juega esta carta sólo si tienes adoptada tu identidad de Héroe.)\nRespuesta obligada: después de que cambies de identidad, descarta esta carta.",
  "10010":
    "Recibes +4 de Vida. (Esto aumenta tu Vida máxima y tu Vida restante.)\nHulk gana Represalia 1. (Después de que se le ataque, inflige 1 de Daño al atacante.)",
  "10011": "[star] Respuesta: después de que Vigor (este Aliado) ataque, quita 1 de Amenaza de un Plan.",
  "10012":
    "Respuesta obligada: después de que El Vigía (este Aliado) entre en juego controlado por ti, coge 1 carta de Encuentro boca abajo.",
  "10013": "[star] Hulka (este Aliado) recibe +1 ATQ por cada ficha de Daño que haya sobre esta carta.",
  "10014":
    'Acción de Héroe (ataque): inflige 4 de Daño a un enemigo. Si has pagado el coste de esta carta exclusivamente con recursos [physical], aturde a ese enemigo (dale una carta de Estado "Aturdido") y roba 1 carta.',
  "10015":
    "Acción de Héroe (ataque): elige un enemigo. Ese enemigo te ataca. Inflige 5 de Daño a ese enemigo. (Resuelve ese ataque antes de infligir este Daño.)",
  "10016":
    "Respuesta de Héroe (intervención): después de que el Villano te ataque, quita tanta Amenaza de un Plan como la cantidad de Daño que hayas sufrido a consecuencia de ese ataque (hasta un máximo de 5).",
  "10018":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Destreza marcial.\nRecurso: agota Destreza marcial → genera un recurso [physical] para un Evento que tenga el rasgo ATAQUE.",
  "10025":
    "Dale esta carta al jugador que lleva a Bruce Banner.\nCambia de identidad (dale la vuelta a tu carta de Superhéroe).\n• Si eres Bruce Banner, descarta 2 cartas de tu mano. Descarta esta carta.\n• Si eres Hulk, agota tu Héroe. Descarta esta carta.",
  "10026":
    "[star] Respuesta obligada: después de que la Abominación te ataque, descarta la primera carta de tu mazo. Si se ha descartado un recurso [physical] de este modo, sufres 2 de Daño.\n(Esbirro Archienemigo de Hulk.)",
  "10028":
    "Cuando se muestre esta carta: el enemigo que tenga la puntuación más alta de ATQ ataca al Héroe o Aliado que tenga la puntuación más alta de ATQ (en caso de empate, decide el jugador inicial; si nadie defiende al Aliado, éste sufre el Daño). Si no se produce ningún ataque de este modo, esta carta gana Oleada.",
  "10030":
    "Requiere (VENGADOR). (Juega esta carta sólo si tu Superhéroe tiene el rasgo VENGADOR.)\nAcción de Héroe: cura 1 de Daño a un Aliado y prepáralo.",
  "10031":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Armadura electrostática.\nRespuesta: después de que defiendas contra un ataque, inflige 1 de Daño al personaje atacante.",
  "11001":
    "Dureza.\n[star] Interrupción obligada: cuando Kang te ataque, elige entre colocar 1 de Amenaza sobre el Plan principal o que Kang reciba +2 ATQ para este ataque.\nCuando se derrote esta carta: el Plan principal avanza a la etapa 2 al final de la fase.",
  "11005":
    'Dureza.\n[star] Los ataques de este Villano ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)\nCuando se derrote esta carta: retira del juego La actual guerra del futuro. Al final de la fase, únete a otra zona de partida.',
  "11006":
    "Dureza.\n[star] Interrupción obligada: cuando Kang te ataque, elige entre colocar 1 de Amenaza sobre el Plan principal o que Kang reciba +2 ATQ para este ataque.\nCuando se derrote esta carta: los jugadores ganan la partida.",
  "11007a":
    'Contenido: Kang (I), todos los Kang (II) y Kang (III). Conjuntos de Encuentros de Kang y Normal. Un conjunto de Encuentros modular (recomendado: Temporal).\nPreparación: aparta a un lado todas las cartas de Kang (II), Kang (III) y todas las copias del Plan secundario "El dominio de Kang". Retira del juego las cartas de Obligación de cada jugador. Baraja el mazo de Encuentros.',
  "11008":
    "Interrupción obligada: cuando vaya a colocarse una ficha de Aceleración sobre otro Plan, en vez de eso se coloca sobre esta carta.\nNingún jugador puede unirse a esta zona de partida a menos que sea la única que queda. Cuando todos los jugadores se hayan unido a esta zona de partida, este Plan avanza a la etapa 4A.",
  "11008a":
    "Cuando se muestre esta carta: coloca 1 ficha de Aceleración sobre esta carta por cada Plan secundario que haya en juego, luego descarta todos los Planes secundarios. Cada jugador muestra una etapa 3A al azar, siguiendo el orden de jugadores. Retira del juego todos los Planes de etapa 3 que no se hayan utilizado.",
  "11009":
    "Respuesta obligada: después de que se complete esta etapa, coloca 1 copia apartada de El dominio de Kang boca abajo debajo de la etapa 4A. Al final de la fase, retira del juego a Kang (Inmortus) y esta etapa, y combina tu zona de partida con otra zona de partida.\nSi todos los jugadores presentes en esta etapa son derrotados, esta etapa se completa.",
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
  "11013b":
    "Cuando se muestre esta carta: cada jugador localiza su Esbirro Archienemigo (búscalo en el mazo y la pila de descartes de Encuentros y en la zona apartada, y luego baraja) y lo pone en juego enfrentado a él.\nSi se completa esta etapa, los jugadores pierden la partida.",
  "11015":
    "Vincula esta carta a Kang.\n[star] Interrupción obligada: cuando Kang ataque, su ataque gana Brutalidad. Si este ataque inflige Daño a un Héroe, éste queda aturdido. Después de este ataque, descarta Arma del futuro.",
  "11017": 'Guardia. Represalia 1.\n[star] Aumento: dale a Kang una carta de Estado "Duro".',
  "11018":
    "Respuesta obligada: después de que uses un atributo básico de Héroe, sufres 1 de Daño.\nAcción de Alter ego: descarta un recurso [physical] de tu mano → descarta esta carta.",
  "11019":
    "Cuando se muestre esta carta: coloca las 8 primeras cartas de tu mazo boca abajo debajo de esta carta (no puedes mirarlas).\nAcción de Alter ego: descarta un recurso [mental] de tu mano → descarta esta carta. (Todas las cartas que haya boca abajo debajo de esta Obligación se descartan.)",
  "11020":
    "No puedes jugar cartas específicas de Héroes. (Resolver una carta o ponerla en juego no es jugarla.)\nAcción de Alter ego: descarta una carta específica de un Héroe de tu mano → descarta esta carta.",
  "11021":
    "Cuando se muestre esta carta: descarta la carta de mayor coste que controles y luego colócala boca abajo debajo de esta carta.\nAcción de Alter ego: descarta un recurso [energy] de tu mano → descarta esta carta. (Todas las cartas que haya boca abajo debajo de esta Obligación se descartan.)",
  "11022":
    'Los jugadores no pueden aplicar las capacidades de tipo "Acción de Alter ego" que haya en las cartas de Obligación.\nCuando se muestre esta carta: cada jugador debe elegir entre descartar 1 carta al azar de su mano o bien colocar 2 de Amenaza sobre esta carta.',
  "11029":
    "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)\nCuando se muestre esta carta: cada jugador localiza una Obligación distinta (búscala en el mazo y la pila de descartes de Encuentros, y luego baraja) y la muestra.",
  "11030":
    "Ataque veloz. (Después de que este Esbirro se enfrente a un jugador con la identidad de Héroe, lo ataca.)\n[star] Aumento: quedas aturdido.",
  "11032":
    'Dureza.\n[star] Los ataques del Tiranosaurio rex ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  "11034":
    "Dureza.\n[star] Interrupción obligada: cuando Kang te ataque, elige entre colocar 1 de Amenaza sobre el Plan principal o que Kang reciba +2 ATQ para este ataque.\nCuando se derrote esta carta: el Plan principal avanza a la etapa 2 al final de la fase.",
  "11038":
    'Dureza.\n[star] Los ataques de este Villano ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)\nCuando se derrote esta carta: retira del juego La actual guerra del futuro. Al final de la fase, únete a otra zona de partida.',
  "11039":
    "Dureza.\n[star] Interrupción obligada: cuando Kang te ataque, elige entre colocar 1 de Amenaza sobre el Plan principal o que Kang reciba +2 ATQ para este ataque.\nCuando se derrote esta carta: los jugadores ganan la partida.",
  "11041":
    'Dureza. Infame. (Cuando este Esbirro se active, dale una carta de aumento.)\n[star] Aumento: dale a este enemigo una carta de Estado "Duro" y otra carta de aumento.',
  "11043":
    'Ataque veloz.\n[star] Los ataques de Terminatrix ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)\n[star] Aumento: dale otras 2 cartas de aumento a este enemigo.',
  "11046":
    "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)\nCuando se muestre esta carta: descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Esbirro Temporal. Muestra ese Esbirro.",
  "11047":
    "Dureza. Infame. (Cuando este Esbirro se active, dale una carta de aumento.)\n[star] Kang (Amo del tiempo) recibe +1 PLA y +1 ATQ por cada Obligación que haya en tu zona de juego.",
  "11048":
    "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.) Oleada.\n[star] Aumento: coge 1 carta de Encuentro boca abajo.",
  "11049":
    "No puedes atacar a Kang.\nAcción de Alter ego: descarta una carta al azar de tu mano → descarta esta carta.",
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
    "Requiere (VENGADOR). (Juega esta carta sólo si tu Superhéroe tiene el rasgo VENGADOR.)\nAguijón (este Aliado) no se cuenta de cara a tu límite de Aliados.",
  "12016":
    "Respuesta de Héroe: después de que cambies de identidad, tu Héroe recibe +1 INT, +1 ATQ y +1 DEF hasta el final de la ronda.",
  "12017":
    "+0 INT. +0 ATQ.\nCuando se juegue esta carta: vincula esta carta a un Aliado VENGADOR sin otros Guanteletes de energía.\n[star] Respuesta: después de que el Aliado vinculado ataque o intervenga, inflige 1 de Daño a un enemigo.",
  "12018":
    "Cuando se juegue esta carta: vincula esta carta a un Aliado que no tenga ya vinculada una copia de Traje reforzado.\nEl Aliado vinculado recibe +2 de Vida (máxima y restante).",
  "12025":
    "Dale esta carta al jugador que lleva a Scott Lang.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Scott Lang → retira del juego Cuidar de Cassie.\n• Descarta 1 carta de tu mano. No puedes cambiar de identidad hasta que acabe tu próximo turno. Descarta esta carta.",
  "12027":
    "Mientras tu identidad de Héroe sea Gigante, Chaqueta Amarilla gana el rasgo Gigante y Represalia 1.\n[star] Mientras tu identidad de Héroe sea Diminuto, Chaqueta Amarilla gana el rasgo Diminuto y recibe +1 ATQ.\n(Esbirro Archienemigo del Hombre Hormiga.)",
  "12028":
    "Vincula esta carta a Chaqueta Amarilla si es posible. Si no es posible, vincula esta carta al Villano.\nUsos (3 contadores de Tamaño).\n[star] Respuesta obligada: después de que el enemigo vinculado se active, quita 1 contador de Tamaño de esta carta.",
  "12031":
    "Respuesta de Héroe (intervención): después de que cambies de identidad, quita 3 de Amenaza de un Plan (4 de Amenaza si has pagado el coste de esta carta usando al menos 1 [mental]).",
  "12032":
    'Requiere (VENGADOR).\nAcción de Héroe: dale una carta de Estado "Duro" a no más de X personajes amigos (hasta un máximo de 3 personajes), siendo X igual al número de la etapa del Villano.',
  "13001c":
    "[star] La Amenaza que quites usando tu INT básica puede repartirse como elijas entre varios Planes.\n[star] El Daño que inflijas usando tu ATQ básico puede repartirse como elijas entre varios enemigos.",
  "13002":
    "[star] Mientras tu identidad de Héroe sea GIGANTE, el Hombre Hormiga (este Aliado) gana el rasgo GIGANTE y recibe +1 ATQ.\n[star] Mientras tu identidad de Héroe sea DIMINUTO, el Hombre Hormiga gana el rasgo DIMINUTO y recibe +1 INT.",
  "13005":
    "Interrupción de Héroe: cuando uses uno de los atributos básicos de tu Héroe (INT, ATQ o DEF), cambia a tu identidad de Héroe Gigante y recibe +2 a ese atributo para este uso. (Usa el valor impreso en tu identidad Gigante.)",
  "13006":
    "Acción de Héroe (ataque): si tu identidad de Héroe es Gigante, inflige un total de 4 de Daño repartido entre enemigos de tu elección.\nAcción de Héroe (ataque): si tu identidad de Héroe es Diminuto, inflige 5 de Daño a un enemigo.",
  "13008":
    '+0 ATQ.\nMientras tu identidad de Héroe sea GIGANTE, ganas Represalia 1.\n[star] Mientras tu identidad de Héroe sea DIMINUTO, tus ataques básicos ganan Penetrante. (Descarta antes las cartas de Estado "Duro" del objetivo.)',
  "13010":
    "+0 INT. +0 ATQ.\n[star] Mientras tu identidad de Héroe sea Gigante, recibes +1 INT.\n[star] Mientras tu identidad de Héroe sea Diminuto, recibes +1 ATQ.",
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
    "Guardia.\nInterrupción obligada: cuando la Escarabajo sea derrotada, el jugador que la haya derrotado elige entre gastar un recurso [physical] o bien añadir la Escarabajo al mazo de Encuentros y barajarlo.\n(Esbirro Archienemigo de la Avispa.)",
  "13031":
    "Requiere (VENGADOR).\nAcción de Héroe (intervención): quita 2 de Amenaza del Plan principal. Quita X de Amenaza adicional del Plan principal (hasta un máximo de 3), siendo X igual al número de la etapa del Villano.",
  "13033": 'Respuesta de Héroe: después de que cambies de identidad, dale a tu Héroe una carta de Estado "Duro".',
  "14001a":
    '[star] Supervelocidad — Respuesta: después de que uses uno de los atributos básicos de Mercurio (INT, ATQ o DEF), prepáralo. (Límite de una vez por fase.) (Quitarse en su lugar una carta de Estado "Aturdido" o "Confundido" no cuenta.)',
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
    "Dale esta carta al jugador que lleva a Pietro Maximoff.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Pietro Maximoff → retira del juego Vivir con prisa.\n• Agota tu Superhéroe. No puedes prepararlo hasta que termine tu próximo turno. Descarta esta carta.",
  "14025": "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)",
  "14026":
    "Incitar 2. (Cuando se muestre esta carta, coloca 2 de Amenaza sobre el Plan principal.)\nCuando se muestre esta carta: cada jugador debe elegir entre sufrir 2 de Daño indirecto o agotar su carta de Superhéroe.\n(Esbirro Archienemigo de Mercurio.)",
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
    "Requiere (MÍSTICO). (Juega esta carta sólo si tu Superhéroe tiene el rasgo MÍSTICO.)\nAcción: roba 2 cartas. Elige 1 carta de tu mano y descártala.",
  "15023":
    "Dale esta carta al jugador que lleva a Wanda Maximoff.\nPuedes adoptar la identidad de tu Alter ego. Elige:\n• Agota a Wanda Maximoff → retira del juego Al borde de la locura.\n• Descarta las 5 primeras cartas del mazo de Encuentros. Coloca 1 de Amenaza sobre el Plan principal por cada icono [star] de Aumento descartado así. Descarta esta carta.",
  "15024":
    "Incrementa en 1 el número de iconos de Aumento de cada carta de Encuentro. (Se aplica siempre que se cuenten iconos de Aumento, no sólo durante las activaciones.)",
  "15025":
    "[star] Respuesta obligada: después de que Luminosa se active contra ti, descarta la primera carta del mazo de Encuentros. Si se han descartado al menos 2 iconos de Aumento de este modo, coge 1 carta de Encuentro.\n(Esbirro Archienemigo de la Bruja Escarlata.)",
  "15027":
    "Cuando se muestre esta carta: localiza a Luminosa y ponla en juego enfrentada a ti (búscala en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja). Descarta la primera carta del mazo de Encuentros. Si se han descartado al menos 2 iconos de Aumento de este modo, Luminosa se activa contra ti.",
  "15028":
    "Requiere (VENGADOR).\nAcción de Héroe (ataque): inflige 2 de Daño al Villano. Inflige X de Daño adicional al Villano (hasta un máximo de 3), siendo X igual al número de la etapa del Villano.",
  "15029":
    "Interrupción de Héroe: cuando un Aliado controlado por ti ataque, recibe +3 ATQ para ese ataque. Después de resolver ese ataque, descarta a ese Aliado (antes de que sufra el Daño derivado).",
  "16001b":
    "Crecimiento súbito — Acción: coloca 2 contadores de Crecimiento sobre Groot (hasta un máximo de 10). (Límite de una vez por ronda.)",
  "16006":
    'Acción de Héroe: quita hasta 4 contadores de Crecimiento de Groot → elige ese mismo número de personajes amigos. Dale una carta de Estado "Duro" a cada uno de esos personajes.',
  "16008":
    "+0 INT.\n[star] Interrupción de Héroe: cuando Groot realice una intervención básica, quítale 1 contador de Crecimiento y agota Enredaderas → Groot recibe +2 INT para esa intervención.",
  "16009":
    "+0 INT. +0 ATQ. +0 DEF.\n[star] Respuesta de Héroe: después de que Groot use un atributo básico, quítale 2 contadores de Crecimiento y agota Lianas lacerantes → prepara a Groot.",
  "16010":
    "+0 DEF.\n[star] Interrupción de Héroe: cuando Groot defienda contra un ataque, quítale 1 contador de Crecimiento y agota Escudo de lianas → Groot recibe +3 DEF para ese ataque.",
  "16011":
    "+0 ATQ.\n[star] Interrupción de Héroe: cuando Groot realice un ataque básico, quítale 1 contador de Crecimiento y agota Lianas puntiagudas → Groot recibe +2 ATQ para ese ataque.",
  "16012":
    "Interrupción: cuando Halcón Estelar (este Aliado) sufra una cantidad de Daño exactamente igual a su Vida restante, devuélvelo a tu mano.",
  "16016":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Intrépido.\nMientras la Vida restante de tu Héroe sea igual o superior a su Vida inicial, tu Héroe gana Represalia 1.",
  "16017":
    "Respuesta de Héroe: después de que tu Héroe defienda contra un ataque y no sufra Daño, agota Difícil de ignorar → quita 1 de Amenaza del Plan principal.",
  "16019":
    "Requiere (Guardián). (Juega esta carta sólo si tu Superhéroe tiene el rasgo Guardián.)\n[star] Interrupción: cuando Mapache Cohete (este Aliado) ataque a un Esbirro, recibe +3 ATQ para ese ataque. Ese ataque gana Brutalidad.",
  "16025":
    "Dale esta carta al jugador que lleva a Groot.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota tu Alter ego → retira del juego Marchitamiento.\n• Quita 3 contadores de Crecimiento a Groot. Si no se quita ninguno de este modo, esta carta gana Oleada. Descarta esta carta.",
  "16029a": '"¡Estás muerto!" — Respuesta: después de que inflijas Daño sobrante a un enemigo, roba 1 carta.',
  "16034":
    "Cuando se juegue esta carta: coloca 2 contadores de Carga sobre esta carta.\nAcción: agota la Batería auxiliar → traslada un contador de Carga desde esta carta hasta otra Mejora Tecnología que controles.",
  "16035": "+1 ATQ.\nRecibes +3 de Vida.",
  "16036":
    "Restringida.\nCuando se juegue esta carta: coloca 2 contadores de Carga sobre esta carta.\nAcción de Héroe (ataque): agota el Cañón de partículas y quítale 1 contador de Carga → inflige 4 de Daño a un enemigo. Este ataque gana A distancia y Brutalidad.",
  "16037":
    "Restringida.\nCuando se juegue esta carta: coloca 2 contadores de Carga sobre esta carta.\nAcción de Héroe: agota el Lanzacohetes y quítale 1 contador de Carga → elige un jugador. Inflige 2 de Daño al Villano y a cada Esbirro que esté enfrentado a ese jugador.",
  "16038":
    "Restringida.\nCuando se juegue esta carta: coloca 3 contadores de Carga sobre esta carta.\nAcción de Héroe (ataque): agota la Pistola de Cohete y quítale 1 contador de Carga → inflige 2 de Daño a un enemigo.",
  "16039": "+1 INT.\nMientras tenga adoptada su identidad de Héroe, Mapache Cohete gana el rasgo Aéreo.",
  "16040":
    "Respuesta de Héroe: después de que tu Héroe realice un ataque básico, cura 1 de Daño a Bicho (este Aliado).",
  "16046":
    "+0 ATQ.\nRestringida. Usos (3 contadores de Carga).\n[star] Interrupción de Héroe: cuando tu Héroe realice un ataque básico, agota el Pistolón y quítale 1 contador de Carga → tu Héroe recibe +2 ATQ para ese ataque. Ese ataque gana Brutalidad.",
  "16047":
    "Requiere (Guardián). (Juega esta carta sólo si tu Superhéroe tiene el rasgo Guardián.)\nRespuesta: después de que Groot (este Aliado) defienda contra un ataque, cúrale 2 de Daño.",
  "16052":
    "Requiere (Guardián). Máximo de 1 por jugador.\nInterrupción de Héroe: cuando vayas a sufrir cualquier cantidad de Daño a consecuencia de un ataque, agota las Botas impulsoras y descarta la primera carta de tu mazo → evita 1 de ese Daño.",
  "16053":
    "Dale esta carta al jugador que lleva a Mapache Cohete.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota tu Alter ego → retira del juego Crisis en Medio Mundo.\n• Descarta la Mejora con el coste más alto que controles. Si no descartas ninguna, esta carta gana Oleada. Descarta esta carta.",
  "16056":
    "Vincula esta carta a Blackjack O'Hare. Si no es posible, vincula esta carta al Villano.\nAcción de Héroe: gasta recursos [mental] [mental] [mental] → descarta esta carta.",
  "16057":
    'Cuando se muestre esta carta: descarta cartas de la parte superior del mazo de Encuentros hasta que descartes un Esbirro. Muestra ese Esbirro y luego dale una carta de Estado "Duro".',
  "16059":
    'Cuando se muestre esta carta: si la Lanza de Drang está en juego, dale a Drang 1 carta de aumento boca abajo. Si no lo está, localiza la Lanza de Drang (búscala en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstrala.\n[star] Respuesta obligada: después de que Drang ejecute el Plan, resuelve la capacidad "Cargar los cañones" de la Nave badoon.',
  "16061a":
    "Contenido: Drang (I) y Drang (II). (Drang (II) y Drang (III) para jugar en modo Experto.) Conjuntos de Encuentros Hermandad de los Badoon, Nave espacial y Normal. Un conjunto de Encuentros modular (Banda badoon).\nPreparación: pon en juego el Entorno Nave badoon y el Apoyo Milano.",
  "16064":
    "Vincula esta carta a Drang.\nDrang gana Firmeza. (No puede quedar aturdido ni confundido.)\nAcción de Héroe: gasta recursos [mental] [physical] [physical] → descarta esta carta.",
  "16066":
    "[star] Complicación 2[per_hero]. (Esta carta entra en juego con 2[per_hero] de Amenaza adicional.)\nAcción del jugador inicial: agota la Milano → quita 3 de Amenaza de este Plan.",
  "16068":
    "[star] Complicación 3[per_hero]. (Esta carta entra en juego con 3[per_hero] de Amenaza adicional.)\nAcción del jugador inicial: agota la Milano → quita 3 de Amenaza de este Plan.",
  "16071":
    "Cuando se muestre esta carta: siguiendo el orden de jugadores, cada jugador debe elegir entre coger la primera carta de su mazo y colocarla boca arriba en la Colección, o bien sufrir 3 de Daño.\nInterrupción obligada: cuando una carta que esté en juego vaya a colocarse en una pila de descartes, en vez de eso colócala boca arriba en la Colección.",
  "16077":
    "Cuando se muestre esta carta: elige una opción:\n• Coloca boca arriba en la Colección la carta de tu mano que tenga el coste más alto.\n• Descarta la carta de tu mano que tenga el coste más alto y luego coloca tanta Amenaza sobre el Plan principal como su coste impreso.",
  "16078":
    "Cuando se muestre esta carta (Alter ego): elige entre gastar recursos [physical] [physical] o bien coger la primera carta de tu mazo y colocarla boca arriba en la Colección.\nCuando se muestre esta carta (Héroe): El Coleccionista te ataca con +1 ATQ. Si sufres cualquier cantidad de Daño a consecuencia de este ataque, coge la primera carta de tu mazo y colócala boca arriba en la Colección.",
  "16082a":
    "Contenido: El Coleccionista (A1) (El Coleccionista (B1) para jugar en modo Experto). Conjuntos de Encuentros Artefactos galácticos, Huida del museo, Nave espacial y Normal. Un conjunto de Encuentros modular (Bestiario galáctico).\nPreparación: pon en juego la carta de Entorno Biblioteca laberíntica. Aparta a un lado el conjunto de Encuentros modular Nave espacial.",
  "16085b":
    '"¡Agarraos los traseros!" — Interrupción obligada: cuando empiece la fase del Villano, elige una opción:\n• Agota la Milano → reparte 2[per_hero] de Daño indirecto entre los jugadores.\n• Reparte 3[per_hero] de Daño indirecto entre los jugadores.',
  "16086":
    'Cuando se muestre esta carta (Alter ego): agota tu carta de Superhéroe. El Coleccionista ejecuta el Plan.\nCuando se muestre esta carta (Héroe): quedas aturdido. El Coleccionista te ataca.\n[star] Aumento: dale a El Coleccionista una carta de Estado "Duro".',
  "16087":
    "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.)\nCuando se muestre esta carta: quedas confundido. Si ya estabas confundido, descarta 1 carta que controles de tu elección.",
  "16088":
    'El primer Accesorio Técnica mostrado en cada ronda gana Oleada.\n[star] Interrupción obligada: cuando Nébula inicie una activación contra ti, resuelve la capacidad "Especial" de todos los Accesorios Técnica que haya en juego, luego descarta esos Accesorios.',
  "16089":
    'El primer Accesorio Técnica que muestre cada jugador en cada ronda gana Oleada.\n[star] Interrupción obligada: cuando Nébula inicie una activación contra ti, resuelve la capacidad "Especial" de todos los Accesorios Técnica que haya en juego, luego elige y descarta 1 de esos Accesorios.',
  "16090":
    'El primer Accesorio Técnica que muestre cada jugador en cada ronda gana Oleada.\n[star] Interrupción obligada: cuando Nébula inicie una activación contra ti, resuelve la capacidad "Especial" de todos los Accesorios Técnica que haya en juego. Luego puedes retirar del juego la primera carta de tu mazo para elegir y descartar 1 de esos Accesorios.',
  "16096":
    'Vincula esta carta a Nébula.\nNébula gana Firmeza.\nEspecial: dale a Nébula una carta de Estado "Duro". Si Nébula ya tenía una carta de Estado "Duro", dale 1 carta de aumento boca abajo.\n[star] Aumento: después de que termine esta activación, vincula esta carta a Nébula y resuelve su capacidad "Especial".',
  "16100":
    "Incitar 1. (Cuando se muestre esta carta, coloca 1 de Amenaza sobre el Plan principal.) Oleada.\nCuando se muestre esta carta: coloca 1 contador de Evasión sobre la Nave de Nébula.\n[star] Aumento: coloca 1 contador de Evasión sobre la Nave de Nébula.",
  "16103":
    "Dureza.\n[star] Interrupción obligada: cuando Ronan el Acusador se active contra ti, dale 1 carta de aumento adicional si controlas la Gema del Poder.",
  "16104":
    'Dureza.\nCuando se muestre esta carta: localiza el Plan secundario "Corte de energía" (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstralo.\n[star] Interrupción obligada: cuando Ronan el Acusador se active contra ti, dale 1 carta de aumento adicional si controlas la Gema del Poder.',
  "16105":
    'Represalia 1. Dureza.\nCuando se muestre esta carta: localiza el Plan secundario "Superioridad táctica" (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstralo.\n[star] Interrupción obligada: cuando Ronan el Acusador se active contra ti, dale 1 carta de aumento adicional si controlas la Gema del Poder.',
  "16107a":
    "Cuando se muestre esta carta: vincula la Gema del Poder a Ronan el Acusador. Si ya estaba vinculada a él, dale 1 carta de aumento boca abajo.",
  "16108":
    'Interrupción del jugador inicial: cuando se muestre una carta de Perfidia del mazo de Encuentros, agota la Milano y gasta 1 recurso de cualquier tipo → anula los efectos de "Cuando se muestre esta carta" de esa carta.',
  "16110":
    "Oleada.\nVincula esta carta a Ronan el Acusador. Usos (1 contador de Furia, más 1[per_hero] contadores de Furia adicionales).\n[star] Interrupción obligada: cuando Ronan el Acusador te ataque, ese ataque gana Brutalidad y Penetrante. Al final de ese ataque, quita 1 contador de Furia de esta carta.",
  "16112":
    "[star] Complicación 2[per_hero]. (Esta carta entra en juego con 2[per_hero] de Amenaza adicional.)\nAcción del jugador inicial: agota la Milano → quita 3 de Amenaza de este Plan.",
  "16115":
    'Oleada.\nCuando se muestre esta carta: dale a Ronan el Acusador una carta de Estado "Duro". Si ya tenía una carta de Estado "Duro", sufres 1 de Daño.',
  "16117":
    "[star] Respuesta obligada: después de que el Asesino badoon se enfrente a tu Héroe, te ataca con +2 ATQ.\n[star] Aumento: si esta activación es un ataque, gana A distancia, Brutalidad y Penetrante.",
  "16118":
    "Respuesta obligada: después de que la Infantería badoon se enfrente a ti, si no hay ningún otro Esbirro enfrentado a ti, coge 1 carta de Encuentro boca abajo.\n[star] Aumento: pon en juego la Infantería badoon enfrentada a ti.",
  "16120":
    'Represalia 1.\n[star] Aumento: dale al Villano una carta de Estado "Duro". Si el Villano ya tenía una carta de Estado "Duro", esta carta recibe +2 iconos de Aumento ([boost][boost]) para esta activación.',
  "16121":
    "[star] Los ataques del Caudillo badoon ganan Brutalidad.\n[star] Aumento: si esta activación es un ataque, esta carta recibe +2 iconos de Aumento ([boost][boost]) para esta activación.",
  "16122":
    "Vincula esta carta al enemigo que tenga la puntuación más baja de ATQ.\nAcción de Héroe: gasta recursos [physical] [physical] [physical] → descarta esta carta.",
  "16123":
    "Vincula esta carta a tu Superhéroe.\nEl personaje vinculado recibe –1 INT, –1 ATQ y –1 DEF.\nAcción de Héroe: sufre 1 de Daño y gasta recursos [mental] [mental] → descarta esta carta. Cualquier jugador puede hacer esto.",
  "16124":
    "Vincula esta carta al enemigo que tenga la puntuación más alta de PLA.\nAcción de Héroe: coloca 2 de Amenaza sobre el Plan principal y gasta 2 recursos del mismo tipo → descarta esta carta.",
  "16125":
    "Vincula esta carta a tu Superhéroe.\nInterrupción obligada: cuando empiece tu turno, coloca 1 contador de Veneno sobre esta carta; luego sufres 1 de Daño por cada contador de Veneno que haya sobre esta carta.\nAcción de Héroe: gasta 3 recursos de distintos tipos → descarta esta carta. Cualquier jugador puede hacer esto.",
  "16126":
    "Vincula esta carta al enemigo que tenga la puntuación más baja de PLA.\nAcción de Héroe: gasta recursos [energy] [energy] [energy] → descarta esta carta.",
  "16127":
    "[star] Complicación 2[per_hero]. (Esta carta entra en juego con 2[per_hero] de Amenaza adicional.) Victoria 0.\nCuando se derrote esta carta: el jugador que haya derrotado este Plan puede preparar su carta de Superhéroe.",
  "16128":
    "[star] Complicación 2[per_hero]. (Esta carta entra en juego con 2[per_hero] de Amenaza adicional.) Victoria 0.\nCuando se derrote esta carta: el jugador que haya derrotado este Plan puede curar 4 de Daño a su Superhéroe.",
  "16129":
    "[star] Complicación 2[per_hero]. (Esta carta entra en juego con 2[per_hero] de Amenaza adicional.) Victoria 0.\nCuando se derrote esta carta: el jugador que haya derrotado este Plan puede robar 2 cartas.",
  "16130":
    "[star] Complicación 2[per_hero]. (Esta carta entra en juego con 2[per_hero] de Amenaza adicional.) Victoria 0.\nCuando se derrote esta carta: el jugador que haya derrotado este Plan puede jugar una carta desde su mano, reduciendo en 3 su coste en recursos.",
  "16132":
    "Patrulla. (Mientras este Esbirro esté enfrentado a ti, no podrás intervenir en el Plan principal.)\n[star] Aumento: si esta activación es un ataque, este ataque gana Penetrante.",
  "16133":
    "Guardia. Firmeza. (Este personaje no puede quedar aturdido ni confundido.)\n[star] Aumento: si esta activación es un ataque, esta carta recibe +3 iconos de Aumento ([boost][boost][boost]) para esta activación.",
  "16134":
    "Ataque veloz. (Después de que este Esbirro se enfrente a un jugador con la identidad de Héroe, lo ataca.)\n[star] Aumento: si esta activación es un ataque, este ataque gana Brutalidad. (Si este ataque derrota a un Aliado, inflige el Daño sobrante al Superhéroe del jugador que controla ese Aliado.)",
  "16136":
    "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.) Patrulla. (Mientras este Esbirro esté enfrentado a ti, no podrás intervenir en el Plan principal.)",
  "16141":
    'Cuando se muestre esta carta: descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Esbirro Criminal. Muestra ese Esbirro, luego dale a ese Esbirro una carta de Estado "Duro" y dale al Villano 1 carta de aumento boca abajo.',
  "16142":
    "Permanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nEl jugador inicial controla la Milano.\nPilotaje — Recurso: agota la Milano → genera un recurso [wild] para cualquier jugador.",
  "16144":
    "[star] Complicación 3[per_hero]. (Esta carta entra en juego con 3[per_hero] de Amenaza adicional.)\nAcción del jugador inicial: agota la Milano → quita 3 de Amenaza de este Plan.",
  "16145":
    "Peligro. (Mientras estés resolviendo esta carta, los demás jugadores no podrán ayudarte.)\nCuando se muestre esta carta: elige una opción:\n• Agota la Milano.\n• Gasta recursos [physical] [physical].\n• Aturde al jugador inicial.",
  "16146":
    "Peligro. (Mientras estés resolviendo esta carta, los demás jugadores no podrán ayudarte.)\nCuando se muestre esta carta: elige una opción:\n• Agota la Milano.\n• Gasta recursos [mental] [mental].\n• Inflige 3 de Daño al jugador inicial.",
  "16147":
    "Peligro. (Mientras estés resolviendo esta carta, los demás jugadores no podrán ayudarte.)\nCuando se muestre esta carta: elige una opción:\n• Agota la Milano.\n• Gasta recursos [energy] [energy].\n• Descarta 1 carta al azar de la mano del jugador inicial.",
  "16148":
    "Cuando se muestre esta carta (Alter ego): puedes agotar la Milano. Si no lo haces, el Villano ejecuta el Plan con +1 PLA.\nCuando se muestre esta carta (Héroe): puedes agotar la Milano. Si no lo haces, el Villano te ataca con +1 ATQ.",
  "16149":
    "Inicio. Vincula esta carta al Villano.\nPermanente.\nRespuesta obligada: después de que un Héroe o Villano inflija al menos 3 de Daño al personaje vinculado con un solo ataque, vincula la Gema del Poder al Héroe o Villano atacante.",
  "16150":
    "Coste en créditos: 1.\nAcción de Héroe (intervención): nombra un tipo de carta y luego mira la primera carta de tu mazo. Si esa carta es del tipo que has nombrado, quita 3 de Amenaza del Plan principal. Coloca esa carta en la parte superior o inferior de tu mazo y luego roba 1 carta.",
  "16151":
    "Coste en créditos: 1.\nAcción de Héroe (ataque): coloca 2 de Amenaza sobre el Plan principal. Inflige 3 de Daño al Villano. Roba 1 carta.",
  "16153":
    "Coste en créditos: 1.\nInterrupción de Héroe: cuando un Superhéroe vaya a sufrir cualquier cantidad de Daño a consecuencia de un ataque, evita 2 de ese Daño. Roba 1 carta.",
  "16155":
    "Coste en créditos: 2.\nAcción de Héroe: roba 1 carta y quítale una carta de Estado a cualquier personaje. Si la carta de Estado que se ha quitado de este modo es:\n• Duro – Inflige 3 de Daño a un enemigo.\n• Aturdido – Quita 3 de Amenaza de un Plan.\n• Confundido – Cura 3 de Daño a un Superhéroe.",
  "16159":
    "Coste en créditos: 3.\nAcción de Héroe (ataque): inflige 5 de Daño a un enemigo y descarta la primera carta del mazo de Encuentros. Sufres 1 de Daño por cada icono de Aumento ([boost]) que se haya descartado de este modo.",
  "16165":
    "Coste en créditos: 4.\nAcción de Héroe: agota el Núcleo del reactor y descarta las 2 primeras cartas de tu mazo (sólo la primera carta si controlas la Milano) → reduce en 1 el coste en recursos del próximo Evento que juegues en este turno.",
  "16168":
    'Coste en créditos: 5.\nAcción de Héroe: dale una carta de Estado "Duro" a un máximo de 2 personajes amigos. Roba 1 carta.',
  "16178a":
    "Sólo en modo Normal.\n[star] Complicación 3[per_hero]. (Esta carta entra en juego con 3[per_hero] de Amenaza adicional.)\nVictoria 1. (Cuando esta carta sea derrotada, añádela a la zona de victoria.)\nCuando se derrote esta carta: cada jugador puede robar 1 carta.",
  "16178b":
    "Sólo en modo Experto.\n[star] Complicación 4[per_hero]. (Esta carta entra en juego con 4[per_hero] de Amenaza adicional.) Victoria 1.\nCuando se derrote esta carta: cada jugador debe elegir 1 carta de su mano y descartarla.",
  "16179a":
    "Sólo en modo Normal.\n[star] Complicación 3[per_hero]. (Esta carta entra en juego con 3[per_hero] de Amenaza adicional.) Victoria 1.\nCuando se derrote esta carta: coge la primera carta del mazo de cada jugador y colócala boca arriba en la Colección.",
  "16179b":
    "Sólo en modo Experto.\n[star] Complicación 4[per_hero]. (Esta carta entra en juego con 4[per_hero] de Amenaza adicional.) Victoria 1.\nCuando se derrote esta carta: cada jugador debe coger 1 carta de su mano al azar y colocarla boca arriba en la Colección.",
  "16180a":
    "Sólo en modo Normal.\n[star] Complicación 3[per_hero]. (Esta carta entra en juego con 3[per_hero] de Amenaza adicional.) Victoria 1.\nCuando se derrote esta carta: inflige 1 de Daño a cada jugador.",
  "16180b":
    "Sólo en modo Experto.\n[star] Complicación 4[per_hero]. (Esta carta entra en juego con 4[per_hero] de Amenaza adicional.) Victoria 1.\nCuando se derrote esta carta: inflige 2 de Daño a cada jugador.",
  "16181a":
    "Sólo en modo Normal.\n[star] Complicación 3[per_hero]. (Esta carta entra en juego con 3[per_hero] de Amenaza adicional.) Victoria 1.\nCuando se derrote esta carta: coloca 2 contadores de Evasión sobre la Nave de Nébula.",
  "16181b":
    "Sólo en modo Experto.\n[star] Complicación 4[per_hero]. Victoria 1.\nCuando se derrote esta carta: coloca 3 contadores de Evasión sobre la Nave de Nébula.",
  "16182a":
    "Sólo en modo Normal.\n[star] Complicación 3[per_hero]. (Esta carta entra en juego con 3[per_hero] de Amenaza adicional.) Victoria 1.",
  "16182b":
    "Sólo en modo Experto.\n[star] Complicación 4[per_hero]. (Esta carta entra en juego con 4[per_hero] de Amenaza adicional.) Victoria 1.",
  "16183":
    "Victoria 2. (Cuando esta carta sea derrotada, añádela a la zona de victoria.)\nInfame. (Cuando este Esbirro se active, dale una carta de aumento.)\n[star] Aumento: pon en juego al Cazador de cabezas badoon enfrentado a ti.",
  "16186":
    "Oleada.\nPatrulla. (Mientras este Esbirro esté enfrentado a ti, no podrás intervenir en el Plan principal.)",
  "16187":
    "Oleada.\n[star] Complicación 3[per_hero]. (Esta carta entra en juego con 3[per_hero] de Amenaza adicional.)",
  "17001a":
    'Todos los Aliados que controles ganan el rasgo Guardián.\n"¿Qué podría salir mal?" — Interrupción: cuando juegues una carta desde tu mano, coge 1 carta de Encuentro boca abajo → reduce en 3 el coste en recursos para jugar esa carta. (Límite de una vez por ronda.)',
  "17001b":
    "Preparación: busca una copia de la Mejora Pistola elemental en tu mazo y en tu pila de descartes y añádela a tu mano. (Baraja el mazo.)\nLabia — Acción: elige una carta de tu mano. Intercambia esa carta por la primera carta de tu mazo. (Límite de una vez por ronda.)",
  "17002": "Cuando se juegue esta carta: puedes derrotar a un Esbirro que no sea Élite.",
  "17007":
    "Restringida. (Máximo de 2 cartas Restringidas por personaje.)\nAcción de Héroe (ataque): agota la Pistola elemental y gasta 1 recurso de cualquier tipo → inflige 3 de Daño a un enemigo. Este ataque gana Penetrante.",
  "17011":
    "[star] Respuesta: después de que Adam Warlock (este Aliado) ataque o intervenga, descarta 1 carta de tu mano al azar. Si su recurso impreso tiene:\n[physical] – Quita 3 de Amenaza de un Plan.\n[energy] – Cura 3 de Daño a un Superhéroe.\n[mental] – Inflige 3 de Daño a un enemigo.\n[wild] – Elige una de las opciones anteriores.",
  "17012":
    "[star] Respuesta: después de que Bill Rayos Beta (este Aliado) ataque y derrote a un Esbirro, quita 2 de Amenaza del Plan principal.",
  "17013":
    "[star] Los ataques de Yondu (este Aliado) ganan A distancia. (Los ataques con A distancia ignoran la Guardia y la Represalia.)",
  "17017":
    "Interrupción: cuando un Aliado que tenga una Mejora Arma realice un ataque, descarta Prácticas de tiro → ese Aliado recibe +2 ATQ para ese ataque.",
  "17019":
    "+1 ATQ.\nCuando se juegue esta carta: vincula esta carta a un Aliado Guardián que no tenga ya vinculada una copia de Pistola láser.\n[star] Los ataques del Aliado vinculado ganan Brutalidad.",
  "17020":
    "[star] Interrupción: cuando Cosmo (este Aliado) ataque o intervenga, nombra un tipo de carta y luego descarta la primera carta del mazo de un jugador o del mazo de Encuentros. Si esa carta es del tipo nombrado, Cosmo no sufre Daño derivado con este uso.",
  "17022":
    "Requiere (Guardián).\nTu límite de Aliados se incrementa en 1.\nRespuesta: después de que un jugador juegue un Aliado Guardián, agota Sapiencial → ese jugador roba 1 carta.",
  "17023":
    "Acción de Héroe (ataque): descarta la Granada de pulsos y elige un enemigo → descarta las 2 primeras cartas del mazo de Encuentros. Inflige 1 de Daño al enemigo elegido por cada icono de Aumento ([boost]) que se haya descartado de este modo.",
  "17024":
    "Dale esta carta al jugador que lleva a Peter Quill.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota a Peter Quill → retira del juego Destierro.\n• Descarta una Pistola elemental que esté en juego. Si no puedes, coloca 3 de Amenaza sobre el Plan principal. Descarta esta carta.",
  "17025": "[star] Complicación 2[per_hero]. (Esta carta entra en juego con 2[per_hero] de Amenaza adicional.)",
  "17026":
    "Represalia 1.\nLa primera carta de Perfidia que muestre el jugador enfrentado en cada fase del Villano gana Oleada. (“Una sombra del pasado” no la gana si es la que pone en juego al Señor Cuchillo.)\n(Esbirro Archienemigo de Starlord.)",
  "17028":
    "Requiere (Aéreo). (Juega esta carta sólo si tu Superhéroe tiene el rasgo Aéreo.)\nAcción de Héroe (ataque): inflige 7 de Daño a un enemigo. Inflige 1 de Daño a todos los demás enemigos.",
  "17029":
    "Requiere (Aéreo). (Juega esta carta sólo si tu Superhéroe tiene el rasgo Aéreo.)\nAcción de Héroe (intervención): quita un total máximo de 5 de Amenaza de diversos Planes (a tu elección).",
  "17030":
    "Requiere (Aéreo). (Juega esta carta sólo si tu Superhéroe tiene el rasgo Aéreo.)\nAcción de Héroe: prepara tu Héroe y quita 2 de Amenaza del Plan principal.",
  "18001a":
    "Sutileza — Respuesta: después de que juegues un Evento Ataque, quita 1 de Amenaza de un Plan. (Límite de una vez por fase.)\nPrecisión — Respuesta: después de que juegues un Evento Intervención, inflige 1 de Daño a un enemigo. (Límite de una vez por fase.)",
  "18002":
    "Cuando se juegue esta carta: puedes buscar en tu mazo un Evento Ataque o Intervención y añadirlo a tu mano. (Baraja el mazo.)",
  "18007":
    "Acción de Héroe (intervención): quita 3 de Amenaza de un Plan (5 de Amenaza si has jugado un Evento Ataque en este turno).",
  "18010":
    "Restringida. (Máximo de 2 cartas Restringidas por personaje.)\nRespuesta: después de que juegues un Evento Ataque, inflige 1 de Daño a un enemigo.",
  "18011":
    "Respuesta obligada: después de que Angela (este Aliado) entre en juego controlada por ti, busca un Esbirro entre las 10 primeras cartas del mazo de Encuentros y ponlo en juego enfrentado a ti. Baraja el mazo de Encuentros. Si no se pone en juego un Esbirro de este modo, descarta a Angela.",
  "18012":
    "Acción de Héroe (ataque): inflige 3 de Daño a un enemigo. Si ésta es la primera carta que has jugado en la ronda actual, devuélvela a tu mano.",
  "18013":
    "Acción: busca un Evento Ataque entre las 4 primeras cartas de tu mazo (las 7 primeras si tienes adoptada tu identidad de Alter ego) y añádelo a tu mano. (Baraja el mazo.)",
  "18016":
    "Acción de Héroe (intervención): quita 3 de Amenaza del Plan principal. Si ésta es la primera carta que has jugado en la ronda actual, devuélvela a tu mano.",
  "18018":
    "+0 ATQ.\nRestringida. (Máximo de 2 cartas Restringidas por personaje.)\n[star] Interrupción de Héroe: cuando tu Héroe realice un ataque básico contra un enemigo único ([unique]), agota Matadioses → tu Héroe recibe +2 ATQ para ese ataque.",
  "18019":
    "Requiere (Guardián). (Juega esta carta sólo si tu Superhéroe tiene el rasgo Guardián.)\nDrax (este Aliado) no puede atacar a Esbirros.",
  "18024":
    "Dale esta carta al jugador que lleva a Gamora.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota tu Alter ego → retira del juego Destino inconcluso.\n• Elige 2 Eventos de tu mano y descártalos. Descarta esta carta.",
  "18025":
    "Ningún jugador que no lleve a Gamora puede quitar Amenaza de Rivalidad entre hermanas.\nRespuesta obligada: después de que empiece la fase del Villano, dale 1 carta de Encuentro boca abajo a Gamora.",
  "18026":
    "Represalia 2. (Después de que se ataque a este personaje, inflige 2 de Daño al atacante.)\nInterrupción obligada: cuando este Esbirro vaya a entrar en juego, descarta del juego la carta de Aliado de Nébula.\n(Esbirro Archienemigo de Gamora.)",
  "18027":
    "Vincula esta carta a Gamora.\nEl texto de reglas impreso de Gamora se trata como si estuviese en blanco (a excepción de los Rasgos).\nAcción de Héroe: elige y descarta un Evento Ataque de tu mano e inflige 1 de Daño a Gamora → descarta esta carta.",
  "18030":
    "+1 INT.\nCuando se juegue esta carta: vincula esta carta a un Aliado Guardián que no tenga ya vinculada una copia de Comunicador implantado.\nEl Aliado vinculado recibe +1 de Vida (máxima y restante).",
  "19001a":
    "[star] Drax recibe +1 ATQ por cada contador de Venganza que tenga.\nRespuesta: después de que el Villano ataque a Drax, coloca 1 contador de Venganza sobre esta carta (hasta un máximo de 3). Si no es posible, roba 1 carta.",
  "19002": "Acción: agota a Mantis (este Aliado) e inflígele 1 de Daño → cura 3 de Daño a un Superhéroe.",
  "19005":
    "[star] El coste para jugar esta carta se reduce en 1 por cada contador de Venganza que haya sobre Drax.\nInterrupción de Héroe: cuando realices un ataque básico, recibes +5 ATQ para ese ataque. Ese ataque gana Brutalidad y Penetrante.",
  "19008": "+1 ATQ.\nRestringida. (Máximo de 2 cartas Restringidas por personaje.)",
  "19009":
    "Restringida. (Máximo de 2 cartas Restringidas por personaje.)\nMientras tenga adoptada su identidad de Héroe, Drax gana Represalia 1.",
  "19010": "+0 ATQ.\n[star] Respuesta de Héroe: después de que Drax realice un ataque básico, roba 1 carta.",
  "19012":
    '[star] Respuesta: después de que Mártir (este Aliado) sufra Daño derivado al realizar un ataque, si dicho ataque ha derrotado a un enemigo, dale una carta de Estado "Duro".',
  "19013":
    "Acción: agota y descarta a Dragón Lunar (este Aliado) → elige un Esbirro. Ese Esbirro ataca a otro enemigo de tu elección.",
  "19016":
    'Acción de Héroe (ataque): inflige 4 de Daño a un enemigo. Si este ataque derrota a ese enemigo, dale a tu Héroe una carta de Estado "Duro".',
  "19017":
    "Interrupción de Héroe: cuando tu Héroe realice un ataque básico, descarta la primera carta del mazo de Encuentros → el ATQ de tu Héroe para ese ataque se reduce en tantos puntos como el número de iconos de Aumento que haya impresos en esa carta. Si aun así el ataque inflige Daño, prepara tu Héroe.",
  "19020":
    "Requiere (Guardián).\n[star] Respuesta de Héroe: después de que Gamora (este Aliado) ataque o intervenga, descarta cartas de la parte superior de tu mazo hasta que descartes un Evento, luego añade esa carta a tu mano.",
  "19025":
    "Dale esta carta al jugador que lleva a Drax.\nPuedes adoptar la identidad de tu Alter ego. Elige una opción:\n• Agota tu Alter ego → retira del juego Recuerdos de otra vida.\n• Quedas aturdido. Si ya estabas aturdido, esta carta gana Oleada. Descarta esta carta.",
  "19027":
    "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.) Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\n(Esbirro Archienemigo de Drax.)",
  "19031":
    "Requiere (Guardián). (Juega esta carta sólo si tu Superhéroe tiene el rasgo Guardián.)\nAcción de Héroe: sufres 1 de Daño. Confunde al Villano.",
  "19032":
    "Interrupción: cuando un Aliado sea derrotado por un ataque enemigo, devuélvelo a la mano de su propietario en vez de descartarlo.\nInterrupción obligada: cuando termine la ronda, descarta esta carta.",
  "20001a":
    "Puedes controlar 1 Mejora adicional que tenga la palabra clave Restringida.\nUnión simbiótica — Recurso: sufre 1 de Daño → genera un recurso [wild]. (Límite de una vez por fase.)",
  "20004": "Acción: busca en tu mazo una Mejora Arma y añádela a tu mano. (Baraja el mazo.)",
  "20008":
    "Restringida.\nAcción de Héroe: agota el Multicañón → elige una opción:\n• Inflige 2 de Daño a un enemigo.\n• Elige un jugador. Inflige 1 de Daño a cada Esbirro que esté enfrentado a ese jugador.\n• Quita 2 de Amenaza de un Plan.",
  "20010":
    "+0 INT. +0 ATQ. +0 DEF.\nRestringida.\n[star] Interrupción de Héroe: cuando uses uno de los atributos básicos de Veneno, agota la Pistola de Veneno → Veneno suma +1 a ese atributo para este uso.",
  "20011":
    "[star] Respuesta: después de que Jack Bandera (este Aliado) intervenga, colócale encima 1 contador de Munición.\nAcción de Héroe: agota a Jack Bandera y quítale 1 contador de Munición → inflige 2 de Daño a un enemigo.",
  "20016":
    "[star] Los ataques de Starlord ganan A distancia. (Los ataques con A distancia ignoran la Guardia y la Represalia.)\nRespuesta obligada: después de que Starlord (este Aliado) entre en juego controlado por ti, coge 1 carta de Encuentro boca abajo.",
  "20021":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Pistolera de cinto.\nPuedes controlar 1 Mejora Arma adicional que tenga la palabra clave Restringida.",
  "20022":
    "Restringida. (Máximo de 2 cartas Restringidas por personaje.)\nUsos (3 contadores de Carga).\nAcción de Héroe: agota la Pistola de plasma y quítale 1 contador de Carga → inflige 1 de Daño a un enemigo.",
  "20023":
    "Dale esta carta al jugador que lleva a Flash Thompson.\nPuedes adoptar la identidad de tu Alter ego. Elige:\n• Agota a Flash Thompson y sufre 2 de Daño → descarta esta carta.\n• Pon en juego 1 copia apartada de Simbionte rabioso enfrentada al jugador inicial. Si no puedes, esta carta gana Oleada. Descarta esta carta.",
  "20025":
    "Guardia. Patrulla. (Mientras este Esbirro esté enfrentado a ti, no podrás intervenir en el Plan principal.)\n(Esbirro Archienemigo de Veneno.)\n[star] Aumento: pon en juego al Simbionte rabioso enfrentado a ti.",
  "20027":
    "Requiere (Guardián). (Juega esta carta sólo si tu Superhéroe tiene el rasgo Guardián.) Máximo de 1 por ronda.\nAcción de Héroe: reduce en 2 el coste en recursos del próximo Aliado que se juegue en esta fase.",
  "20028":
    'Respuesta de Héroe: después de que un personaje Guardián sufra cualquier cantidad de Daño a consecuencia de un ataque, dale a ese personaje una carta de Estado "Duro".',
  "21001b":
    "Preparación: pon en juego boca abajo las 3 Mejoras de identidad de energía.\nAhorro de energía — Respuesta obligada: después de que cambies a esta identidad, pon boca abajo tus Mejoras de identidad de energía.",
  "21002":
    "+2 ATQ.\nIdentidad de energía. Permanente.\nRespuesta de Héroe: después de que cambies a esta identidad de energía, inflige 1 de Daño a un enemigo.",
  "21003":
    "+2 INT.\nIdentidad de energía. Permanente.\nRespuesta de Héroe: después de que cambies a esta identidad de energía, quita 1 de Amenaza de un Plan.",
  "21004":
    "+2 DEF.\nIdentidad de energía. Permanente.\nRespuesta de Héroe: después de que cambies a esta identidad de energía, cura 1 de Daño a Spectrum.",
  "21005": "Cuando se juegue esta carta: si tienes la identidad de Héroe, puedes cambiar de identidad de energía.",
  "21008":
    "Acción de Héroe (intervención): cambia a tu identidad de energía Fotones y quita 4 de Amenaza de un Plan. Si ya tenías adoptada la identidad de energía Fotones, ignora el icono de Crisis ([crisis]) durante esta intervención.",
  "21011":
    "Dureza.\n[star] El coste para jugar al Capitán América (este Aliado) se reduce en 1 por cada personaje Vengador que controles.",
  "21012":
    "Cuando se juegue esta carta: coloca sobre ella 2 contadores de Chi.\n[star] Acción: descarta cualquier número de contadores de Chi de Power Man (este Aliado) → Power Man recibe +2 ATQ hasta el final de la fase por cada contador de Chi descartado de este modo.",
  "21013":
    "Cuando se juegue esta carta: puedes robar X cartas (hasta un máximo de 3), siendo X igual al número de la etapa del Villano. Si el Villano no tiene número de etapa, roba 1 carta.",
  "21014":
    "Cuando se juegue esta carta: puedes buscar un Evento entre las 5 primeras cartas de tu mazo y añadirlo a tu mano. (Baraja el mazo.)",
  "21015":
    "Juega esta carta poniéndola bajo el control de cualquier jugador. Máximo de 1 carta de Grupo por jugador.\nSi todos tus personajes tienen el rasgo Vengador, todos los Aliados que controles reciben +1 INT y +1 ATQ.",
  "21018":
    "Esta carta genera [wild] por cada Aliado que controles (hasta un máximo de 3). (Si no controlas ningún Aliado, no genera recursos.)",
  "21019":
    "[star] Respuesta obligada: después de que Blade (este Aliado) intervenga o ataque, elige entre gastar un recurso [physical] de tu mano o descartar a Blade.",
  "21022":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de En pie de guerra.\nRespuesta de Héroe: después de que cambies de identidad, descarta esta carta → prepara a tu Héroe.",
  "21026":
    "Dale esta carta al jugador que lleva a Monica Rambeau.\nNo puedes cambiar de identidad de energía.\nAcción de Alter ego: agota a Monica Rambeau → retira del juego Pérdida de control.",
  "21027":
    "[star] Respuesta obligada: después de que el Hombre Radiactivo se active contra ti, inflige 1 de Daño a cada personaje que controles.\n(Esbirro Archienemigo de Spectrum.)\n[star] Aumento: inflige 1 de Daño a cada personaje que controles.",
  "21028": "Cuando se derrote esta carta: inflige 1 de Daño a cada personaje amigo.",
  "21029":
    "Vincula esta carta a tu Superhéroe.\nRespuesta obligada: después de que termine tu turno, sufres 1 de Daño.\nAcción de Alter ego: gasta recursos [energy] [energy] → descarta esta carta.",
  "21031a":
    "Magia de combate — Acción: descarta 1 carta de tu mano. (Límite de una vez por fase.) Si es de:\n• Agresividad – Inflige 2 de Daño a un enemigo.\n• Justicia – Quita 2 de Amenaza de un Plan.\n• Protección – Cura 1 de Daño a un Aliado.\n• Liderazgo – Dale a un Héroe +1 INT, +1 ATQ y +1 DEF hasta el final de la ronda.",
  "21032":
    'Dureza.\nMientras Pip el Troll (este Aliado) esté en tu mano, gana: "Interrupción: cuando un jugador sea atacado, gasta recursos [energy] [mental] → pon en juego a Pip el Troll controlado por ese jugador".',
  "21036":
    'Interrupción obligada: cuando muestres una carta de Perfidia, anula sus efectos de "Cuando se muestre esta carta" y descártala. Luego descarta Salvaguardia cósmica.',
  "21038":
    "Acción de Héroe (ataque): inflige 4 de Daño a un enemigo y descarta hasta 4 cartas de la parte superior de tu mazo → inflige 1 de Daño adicional a ese enemigo por cada aspecto distinto que hayas descartado de este modo (Agresividad, Justicia, Liderazgo y Protección).",
  "21039":
    "Acción de Héroe (intervención): quita 3 de Amenaza de un Plan y descarta hasta 4 cartas de la parte superior de tu mazo → quita 1 de Amenaza adicional de ese Plan por cada aspecto distinto que hayas descartado de este modo (Agresividad, Justicia, Liderazgo y Protección).",
  "21041":
    "[star] Interrupción: cuando Marvel Boy (este Aliado) ataque, gasta un recurso [physical] → este ataque gana A distancia y Penetrante.",
  "21042":
    "Acción: añade esta carta al mazo de Encuentros y barájalo (sin mirar). (Si se usa como carta de aumento, después ponla en la pila de descartes de Encuentros.)\nCuando se muestre esta carta: inflige 2 de Daño al Villano y retira esta carta del juego. Este efecto no puede anularse.",
  "21043":
    "Requiere (Místico). Máximo de 1 por mazo.\nAcción de Héroe (ataque): elige un enemigo y descarta hasta 5 cartas de la parte superior de tu mazo → inflige 1 de Daño a ese enemigo por cada carta descartada de este modo.",
  "21047": "Cuando se juegue esta carta: puedes quitar 1 de Amenaza de cada Plan.",
  "21048":
    "Acción: añade esta carta al mazo de Encuentros y barájalo (sin mirar). (Si se usa como carta de aumento, después ponla en la pila de descartes de Encuentros.)\nCuando se muestre esta carta: quita 2 de Amenaza del Plan principal y retira esta carta del juego. Este efecto no puede anularse.",
  "21050":
    "Requiere (Místico). Máximo de 1 por mazo.\nAcción de Héroe (intervención): elige un Plan y descarta hasta 4 cartas de la parte superior de tu mazo → quita 1 de Amenaza de ese Plan por cada carta descartada de este modo.",
  "21053":
    "Interrupción: cuando el Mayor Victoria (este Aliado) sea derrotado, elige un personaje Guardián amigo → prepara a ese personaje.",
  "21054":
    "Acción: añade esta carta al mazo de Encuentros y barájalo (sin mirar). (Si se usa como carta de aumento, después ponla en la pila de descartes de Encuentros.)\nCuando se muestre esta carta: roba 1 carta y retira esta carta del juego. Este efecto no puede anularse.",
  "21055":
    "Requiere (Místico). Máximo de 1 por mazo.\nAcción de Héroe: descarta cartas de la parte superior de tu mazo hasta que descartes un Aliado → pon en juego ese Aliado controlado por ti.",
  "21059":
    'Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\nDureza. (Este personaje entra en juego con una carta de Estado "Duro".)',
  "21060":
    "Acción: añade esta carta al mazo de Encuentros y barájalo (sin mirar). (Si se usa como carta de aumento, después ponla en la pila de descartes de Encuentros.)\nCuando se muestre esta carta: cura 2 de Daño a tu Superhéroe y retira esta carta del juego. Este efecto no puede anularse.",
  "21061":
    "Requiere (Místico). Máximo de 1 por mazo.\nInterrupción de Héroe (defensa): cuando vayas a sufrir cualquier cantidad de Daño a consecuencia de un ataque, descarta ese mismo número de cartas de la parte superior de tu mazo → evita todo el Daño de este ataque.",
  "21065":
    "[star] El coste para jugar a Martinex (este Aliado) se reduce en 1 si tu Superhéroe tiene el rasgo Guardián.",
  "21066":
    "Dale esta carta al jugador que lleva a Adam Warlock.\nPuedes adoptar la identidad de tu Alter ego. Elige:\n• Agota tu Alter ego → retira del juego Ciclo de regeneración.\n• Descarta las 5 primeras cartas de tu mazo. Coloca 1 de Amenaza sobre el Plan principal por cada aspecto distinto descartado así. Descarta esta carta.",
  "21068":
    "Respuesta obligada: después de que un jugador restablezca su mazo, agota al Superhéroe de ese jugador y atúrdelo.\n[star] Aumento: muestra esta carta.",
  "21070":
    'Incitar 2.\nCuando se muestre esta carta: si está en juego el Plan secundario "Iglesia Universal de la Verdad", descarta las 10 primeras cartas de tu mazo. De no ser así, localiza la Iglesia Universal de la Verdad y muéstrala. (Baraja el mazo.)',
  "21071":
    "[star] Interrupción obligada: cuando Fauces Negras se active contra ti, quita 1 contador de Invocación de cada carta Hechizo que haya en tu zona de juego.",
  "21072":
    "[star] Interrupción obligada: cuando Fauces Negras se active contra ti, quita 1 contador de Invocación de cada carta Hechizo que haya en tu zona de juego.\nCuando se muestre esta carta: cada jugador descarta cartas de la parte superior del mazo de Encuentros hasta que descarte un Hechizo, y pone en juego esa carta en su zona de juego.",
  "21073":
    "[star] Interrupción obligada: cuando Fauces Negras se active contra ti, quita 1 contador de Invocación de cada carta Hechizo que haya en tu zona de juego.\nCuando se muestre esta carta: cada jugador descarta cartas de la parte superior del mazo de Encuentros hasta que descarte un Hechizo, y pone en juego esa carta en su zona de juego.",
  "21074":
    "Contenido: Fauces Negras (I) y Fauces Negras (II). (Fauces Negras (II) y Fauces Negras (III) para jugar en modo Experto.) Conjuntos de Encuentros de Fauces Negras y Normal. Dos conjuntos de Encuentros modulares (Ejércitos de Titán y Orden Negra).",
  "21074b":
    "Cuando se muestre esta carta: cada jugador descarta cartas de la parte superior del mazo de Encuentros hasta que descarte un Entorno Hechizo, y pone en juego esa carta en su zona de juego. Baraja el mazo de Encuentros junto con su pila de descartes.",
  "21075":
    "Cuando se muestre esta carta: baraja el mazo de Encuentros junto con su pila de descartes. Cada jugador descarta cartas de la parte superior del mazo de Encuentros hasta que descarte un Entorno Hechizo, y pone en juego esa carta en su zona de juego.",
  "21080":
    "Cuando se muestre esta carta (Alter ego): coloca 1 de Amenaza sobre el Plan principal por cada Entorno Hechizo en tu zona de juego. Si no colocas Amenaza de este modo, esta carta gana Oleada.\nCuando se muestre esta carta (Héroe): inflige 1 de Daño a tu Héroe por cada Entorno Hechizo en tu zona de juego. Si no sufres Daño de este modo, esta carta gana Oleada.",
  "21083":
    "Vincula esta carta al personaje amigo que tenga la puntuación más alta de ATQ y agótalo.\nEl personaje vinculado no puede prepararse.\nAcción de Héroe: gasta recursos [energy] [physical] → descarta esta carta.",
  "21085": "[star] Los ataques de Enano Negro ganan Brutalidad.",
  "21086":
    "Ataque veloz.\n[star] Respuesta obligada: después de que Supergiganta ataque a un personaje y le cause Daño, ese personaje queda aturdido.",
  "21087": "Mientras haya en juego un Esbirro Orden Negra, no podrá quitarse Amenaza de este Plan.",
  "21088":
    "Cuando se muestre esta carta: cada Esbirro que esté enfrentado a un jugador se activa contra ese jugador. Cada jugador que no esté enfrentado a un Esbirro localiza un Esbirro Orden Negra (en el mazo y la pila de descartes de Encuentros; luego baraja) y lo pone en juego enfrentado a él.",
  "21089":
    'Guardia.\nCuando se derrote esta carta: dale al Villano una carta de Estado "Duro".\n[star] Aumento: dale al Villano una carta de Estado "Duro".',
  "21092":
    "[star] Interrupción obligada: cuando Medianoche Próxima te ataque, elige entre infligir 1 de Daño a la Torre de los Vengadores o dar a Medianoche Próxima +2 ATQ para este ataque.\nMedianoche Próxima no puede ser derrotada mientras a Corvus Glaive le quede Vida.",
  "21093":
    "[star] Interrupción obligada: cuando Medianoche Próxima te ataque, elige entre infligir 1 de Daño a la Torre de los Vengadores o dar a Medianoche Próxima +2 ATQ para este ataque.\nMedianoche Próxima no puede ser derrotada mientras a Corvus Glaive le quede Vida.",
  "21094":
    "[star] Interrupción obligada: cuando Medianoche Próxima te ataque, elige entre infligir 1 de Daño a la Torre de los Vengadores o dar a Medianoche Próxima +2 ATQ para este ataque.\nMedianoche Próxima no puede ser derrotada mientras a Corvus Glaive le quede Vida.",
  "21095":
    "[star] Respuesta obligada: después de que Corvus Glaive realice un ataque no defendido, descarta la primera carta de la parte superior del mazo de Encuentros → inflige 1 de Daño a la Torre de los Vengadores por cada icono de Aumento ([boost]) que haya en esa carta.\nCorvus Glaive no puede ser derrotado mientras a Medianoche Próxima le quede Vida.",
  "21096":
    "[star] Respuesta obligada: después de que Corvus Glaive realice un ataque no defendido, descarta la primera carta de la parte superior del mazo de Encuentros → inflige 1 de Daño a la Torre de los Vengadores por cada icono de Aumento ([boost]) que haya en esa carta.\nCorvus Glaive no puede ser derrotado mientras a Medianoche Próxima le quede Vida.",
  "21097":
    "[star] Respuesta obligada: después de que Corvus Glaive realice un ataque no defendido, descarta la primera carta de la parte superior del mazo de Encuentros → inflige 1 de Daño a la Torre de los Vengadores por cada icono de Aumento ([boost]) que haya en esa carta.\nCorvus Glaive no puede ser derrotado mientras a Medianoche Próxima le quede Vida.",
  "21098":
    "Contenido: Medianoche Próxima (I) y Medianoche Próxima (II), Corvus Glaive (I) y Corvus Glaive (II). (Etapas (II) y (III) para jugar en modo Experto.) Conjuntos de Encuentros Defender la Torre y Normal. Un conjunto de Encuentros modular (Ejércitos de Titán).\nPreparación: muestra la etapa 2A y ponla en juego junto a esta etapa de modo que haya dos Planes principales y dos Villanos en juego.",
  "21098b":
    "Plan de Medianoche Próxima.\nInterrupción obligada: cuando vaya a completarse esta etapa, en vez de eso quita toda la Amenaza que haya sobre esta etapa. Luego inflige 6[per_hero] de Daño a la Torre de los Vengadores.",
  "21099":
    "Cuando se muestre esta carta: pon en juego el Entorno Torre de los Vengadores con la cara de Fortaleza boca arriba. Pon en juego el Accesorio Defensa tenaz vinculado a esta etapa. Cada jugador localiza una copia de Tropa de asedio de la Orden Negra (búscala en el mazo de Encuentros y luego baraja) y la pone en juego enfrentada a él.",
  "21099b":
    "Plan de Corvus Glaive.\nInterrupción obligada: cuando vaya a completarse esta etapa, en vez de eso quita toda la Amenaza que haya sobre esta etapa. Luego dale a cada jugador 1 carta de Encuentro boca abajo.",
  "21101":
    "Permanente.\nEl Villano correspondiente al Plan vinculado es el Villano activo. (La Amenaza de los Esbirros que ejecuten el Plan se coloca sobre este Plan.)\nRespuesta obligada: después de que termine la fase de Jugadores, vincula esta carta al otro Plan principal.",
  "21103":
    "Vincula esta carta a Medianoche Próxima.\n[star] Los ataques de Medianoche Próxima ganan Brutalidad y Penetrante.\nAcción de Héroe: sufre 1 de Daño y gasta recursos [energy] [mental] → descarta esta carta.",
  "21104":
    "Vincula esta carta a Corvus Glaive.\nCorvus Glaive gana Represalia 1.\nAcción de Héroe: sufre 1 de Daño y gasta recursos [energy] [physical] → descarta esta carta.",
  "21105":
    "Vincula esta carta al Villano que no sea el Villano activo.\n[star] Interrupción obligada: cuando el Villano vinculado ataque, ese ataque gana A distancia. Si ese ataque derrota a un Aliado, inflige 3 de Daño a la Torre de los Vengadores. Al final de ese ataque, descarta Asalto directo.",
  "21108":
    'Cuando se muestre esta carta: cura 2 de Daño a cada Villano. Dale a cada Villano una carta de Estado "Duro".\n[star] Aumento: cura 2 de Daño al Villano activo y dale una carta de Estado "Duro".',
  "21110":
    "[star] Complicación 1[per_hero].\nCuando se derrote esta carta: el jugador que haya derrotado este Plan roba 1 carta.",
  "21112":
    "Firmeza. Dureza.\nCuando se muestre esta carta: localiza el Casco de Thanos (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstralo.\nRespuesta obligada: después de que se acaben las cartas del mazo de Gema del infinito, dale a Thanos 1 carta de aumento boca abajo.",
  "21113":
    "Firmeza. Dureza.\nCuando se muestre esta carta: localiza la Armadura de Thanos (búscala en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstrala.\nRespuesta obligada: después de que se acaben las cartas del mazo de Gema del infinito, dale a Thanos 1 carta de aumento boca abajo.",
  "21114":
    "Contenido: Thanos (I) y Thanos (II). (Thanos (II) y Thanos (III) para jugar en modo Experto.) Conjuntos de Encuentros de Thanos, Guantelete del Infinito y Normal. Dos conjuntos de Encuentros modulares (Hijos de Thanos y Orden Negra). (Las reglas del Guantelete del Infinito están en el cuaderno.)",
  "21114b":
    'Cuando se muestre esta carta: pon en juego la primera carta de la parte superior del mazo de Gema del infinito. Localiza el Plan secundario "Santuario" y muéstralo. (Baraja el mazo.)',
  "21115":
    "Cuando se muestre esta carta: cada jugador devuelve su pila de descartes a su mazo y lo baraja. Cada jugador retira del juego la mitad superior de su mazo (redondeando hacia abajo).",
  "21115b": "Si se completa esta etapa, los jugadores pierden la partida.",
  "21116":
    '[star] Complicación 1[per_hero]. Victoria 1.\nThanos no puede sufrir Daño de cartas de Jugador.\nCuando se derrote esta carta: cada jugador puede gastar hasta 3 recursos [physical] de su mano. Inflige 2 de Daño a Thanos por cada recurso [physical] que se haya gastado de este modo. Este Daño ignora las cartas de Estado "Duro".',
  "21117":
    "Vincula esta carta a Thanos.\nInterrupción obligada: cuando Thanos vaya a sufrir cualquier cantidad de Daño, reduce esa cantidad en 1.\nRespuesta de Héroe: después de que un Héroe realice un ataque básico contra Thanos, gasta recursos [energy] [physical] → descarta esta carta.",
  "21118":
    "Vincula esta carta a Thanos.\nThanos gana Represalia 1.\nRespuesta de Héroe: después de que un Héroe realice un ataque básico contra Thanos, gasta recursos [mental] [physical] → descarta esta carta.",
  "21121":
    'Incitar 1.\nCuando se muestre esta carta: dale a Thanos una carta de Estado "Duro". Si no puedes hacerlo, coloca 2 de Amenaza sobre el Plan principal.\n[star] Aumento: dale a Thanos una carta de Estado "Duro".',
  "21122":
    "Cuando se muestre esta carta: dale a Thanos 1 carta de aumento boca abajo.\n[star] Aumento: descarta la primera carta de la parte superior del mazo de Gema del infinito. Aplica sus iconos de Aumento ([boost]) en esta activación como si fuese 1 carta de aumento.",
  "21124": "Cuando se derrote esta carta: elige una Gema del infinito y descártala del juego.",
  "21127":
    "Infame. (Cuando este Esbirro se active, dale 1 carta de aumento.)\n[star] Aumento: dale a este enemigo 1 carta de aumento adicional.",
  "21128":
    "Cuando se derrote esta carta: dale 1 carta de Encuentro boca abajo al jugador que haya derrotado este Plan.",
  "21129":
    'Permanente. Inicio.\nVincula esta carta al Villano.\n[star] Respuesta obligada: después de que el Villano vinculado se active contra ti, resuelve la capacidad "Especial" de cada Gema del infinito que haya en juego. De no ser así, pon en juego la primera carta de la parte superior del mazo de Gema del infinito.',
  "21133":
    "Especial: cura 3 de Daño al Villano y dale 1 carta de aumento boca abajo. Coloca esta carta en la pila de descartes del mazo de Gema del infinito.",
  "21134":
    "Especial: descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Esbirro. Pon en juego ese Esbirro enfrentado a ti. Coloca esta carta en la pila de descartes del mazo de Gema del infinito.",
  "21136a":
    "[star] Hela recibe +1 PLA, +1 ATQ y +2[per_hero] de Vida por cada Plan secundario que haya en la zona de victoria.\nCuando Hela sea derrotada, si Odín no está vinculado al Plan principal, los jugadores ganan la partida.",
  "21137a":
    "[star] Hela recibe +1 PLA, +1 ATQ y +3[per_hero] de Vida por cada Plan secundario que haya en la zona de victoria.\nCuando Hela sea derrotada, si Odín no está vinculado al Plan principal, los jugadores ganan la partida.",
  "21138":
    "Contenido: Hela (A1). (Hela (B1) para jugar en modo Experto.) Conjuntos de Encuentros de Hela y Normal. Dos conjuntos de Encuentros modulares (Legiones de Hel y Gigantes de hielo).\nPreparación: vincula a Odín al Plan principal con la cara de Cautivo boca arriba. Muestra Gnipahellir y a Garm. Aparta Gjallerbru, Skurge, Salón de Nastrond y Nidhogg, fuera del juego. Baraja el mazo de Encuentros.",
  "21138b":
    "Interrupción obligada: cuando Hela vaya a ser derrotada, si Odín está vinculado a este Plan, en vez de eso descarta todos los Accesorios vinculados a Hela y dale la vuelta para poner boca arriba su cara de Herido.\nSi se completa esta etapa, los jugadores pierden la partida.",
  "21139a":
    'Mientras Odín no esté vinculado al Plan principal, gana: "El jugador inicial toma el control de Odín. No se pueden vincular cartas a Odín, y tampoco cuenta de cara al límite de Aliados".\nSi Odín abandona el juego, los jugadores pierden la partida.',
  "21140":
    "[star] Complicación 1[per_hero]. Victoria 2.\nCuando se derrote esta carta: el jugador inicial muestra Gjallerbru y a Skurge, y los pone en juego. Dales a los demás jugadores 1 carta de Encuentro boca abajo a cada uno.",
  "21141":
    "[star] Complicación 1[per_hero]. Victoria 4.\nCuando se derrote esta carta: el jugador inicial desvincula a Odín del Plan principal y toma el control de él. Dale a cada jugador 1 carta de Encuentro boca abajo.",
  "21142":
    "[star] Complicación 1[per_hero]. Victoria 3.\nCuando se derrote esta carta: el jugador inicial muestra el Salón de Nastrond y a Nidhogg, y los pone en juego. Dales a los demás jugadores 1 carta de Encuentro boca abajo a cada uno.",
  "21147":
    "Vincula esta carta a Hela.\n[star] Respuesta obligada: después de que Hela ejecute el Plan, dale 1 carta de aumento boca abajo.\n[star] Aumento: vincula la Corona de Hela a Hela.",
  "21149":
    "Cuando se muestre esta carta: coloca 1 de Amenaza sobre el Plan principal. Coloca 1 de Amenaza adicional sobre el Plan principal por cada Plan secundario que haya en la zona de victoria.\n[star] Aumento: si el Daño causado por este ataque derrota a un Aliado, coloca 2 de Amenaza sobre el Plan principal.",
  "21153":
    "El Aliado vinculado se trata como si fuera un Esbirro No muerto con el texto de reglas en blanco. El PLA del Esbirro vinculado es igual a su INT impresa, y no sufre Daño derivado.\nCuando se muestre esta carta: descarta cartas de la parte superior de tu mazo hasta que descartes un Aliado. Pon en juego ese Aliado enfrentado a ti con Guerrero caído vinculado a su carta.",
  "21157":
    "Dureza.\n[star] Aumento: si esta activación es un ataque e inflige Daño a un personaje, aturde a ese personaje.",
  "21158":
    "Vincula esta carta a tu Superhéroe.\nEl Superhéroe vinculado no puede prepararse.\nAcción de Alter ego: gasta recursos [energy] [physical] → descarta esta carta.",
  "21160":
    "Victoria 1.\nLoki no puede sufrir Daño mientras haya en juego un Plan secundario.\nCuando se derrote esta carta: descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Plan secundario. Muestra ese Plan secundario.",
  "21165":
    "Contenido: Conjuntos de Encuentros de Loki, Guantelete del Infinito y Normal. Dos conjuntos de Encuentros modulares (Encantadora y Gigantes de hielo).\nPreparación: aparta todas las copias del Villano Loki, fuera del juego. Pon en juego el Plan secundario Guerra en Asgard. Baraja el mazo de Encuentros. Muestra al azar 1 de los Villanos Loki apartados. Muestra la primera carta del mazo de Gema del infinito.",
  "21165b":
    "Interrupción obligada: cuando Loki sea derrotado, se avanza a uno de los Villanos Loki apartados (elegido al azar).\nSi el número de Lokis que hay en la zona de victoria es igual a la condición de victoria, los jugadores ganan la partida (ver el cuaderno de reglas).\nSi se completa esta etapa, los jugadores pierden la partida.",
  "21166":
    "[star] Complicación 1[per_hero].\nCuando se derrote esta carta: muestra la primera carta de la parte superior del mazo de Gema del infinito. Intercambia a Loki por uno de los Villanos Loki apartados (elegido al azar).",
  "21167":
    "[star] Complicación 1[per_hero].\nCuando se derrote esta carta: muestra la primera carta de la parte superior del mazo de Gema del infinito. Intercambia a Loki por uno de los Villanos Loki apartados (elegido al azar).",
  "21168":
    "[star] Complicación 1[per_hero].\nCuando se derrote esta carta: muestra la primera carta de la parte superior del mazo de Gema del infinito. Intercambia a Loki por uno de los Villanos Loki apartados (elegido al azar).",
  "21169":
    "[star] Complicación 1[per_hero].\nCuando se derrote esta carta: muestra la primera carta de la parte superior del mazo de Gema del infinito. Intercambia a Loki por uno de los Villanos Loki apartados (elegido al azar).",
  "21170":
    "Vincula esta carta a Loki.\nRespuesta de Héroe: después de que realices un ataque básico contra Loki, gasta recursos [energy] [physical] → descarta esta carta.\n[star] Aumento: vincula esta carta a Loki.",
  "21171":
    "Vincula esta carta a Loki.\nRespuesta de Héroe: después de que realices un ataque básico contra Loki, gasta recursos [mental] [physical] → descarta esta carta.\n[star] Aumento: vincula esta carta a Loki.",
  "21172":
    'Vincula esta carta a Loki.\nRespuesta obligada: después de que Loki sea intercambiado por uno de los Villanos Loki apartados, dale una carta de Estado "Duro".\nRespuesta de Héroe: después de que realices un ataque básico contra Loki, gasta recursos [energy] [mental] → descarta esta carta.',
  "21174":
    "Cuando se muestre esta carta (Alter ego): quedas aturdido. Si ya estabas aturdido, coloca 2 de Amenaza sobre el Plan principal.\nCuando se muestre esta carta (Héroe): quedas aturdido. Si ya estabas aturdido, sufres 2 de Daño.",
  "21175":
    "Cuando se muestre esta carta: baraja el mazo de Gema del infinito junto con su pila de descartes y muestra la primera carta de la parte superior.\n[star] Aumento: descarta la primera carta de la parte superior del mazo de Gema del infinito. Aplica sus iconos de Aumento ([boost]) en esta activación como si fuese 1 carta de aumento.",
  "21176":
    'Cuando se muestre esta carta: intercambia a Loki por uno de los Villanos Loki apartados (elegido al azar). Loki se activa contra ti.\n[star] Aumento: dale a Loki 1 carta de aumento adicional y una carta de Estado "Duro".',
  "21177":
    "Cuando se muestre esta carta: localiza una copia de Seducido (búscala en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y vincúlala a tu Superhéroe.",
  "21178":
    "El Aliado vinculado se trata como si fuera un Esbirro Subyugado con el texto de reglas en blanco. El PLA del Esbirro vinculado es igual a su INT impresa, y no sufre Daño derivado.\nCuando se muestre esta carta: vincula esta carta al Aliado que tenga el coste más alto y que no tenga ya vinculada una copia de Hechizado. El Aliado vinculado se enfrenta al jugador que lo controla. Si no puedes hacerlo, esta carta gana Oleada.",
  "21179":
    "Vincula esta carta a tu Superhéroe.\nNo puedes realizar ataques básicos ni jugar Eventos de Ataque.\nAcción de Alter ego: gasta recursos [energy] [mental] → descarta esta carta.",
  "21180a":
    "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)\nCuando se derrote esta carta: dale la vuelta a esta carta.",
  "21181":
    "[star] Complicación 2[per_hero]. Victoria 2.\nCuando se muestre esta carta: cada jugador coge al azar una carta de su mano y la coloca boca abajo sobre esta carta.\nCuando se derrote esta carta: devuelve a la mano de su propietario las cartas que estén boca abajo sobre esta carta.",
  "21182a":
    "[star] Complicación 1[per_hero].\nCuando se derrote esta carta: cada jugador añade a su mazo 1 copia de Shawarma y lo baraja. Dale la vuelta a esta carta.",
  "21183": "Máximo de 1 por mazo.",
  "21184a":
    "[star] Complicación 1[per_hero].\nCuando se derrote esta carta: cada jugador busca 1 carta en su mazo y en su pila de descartes, la añade a su mano y baraja su mazo. Dale la vuelta a esta carta.",
  "21184b":
    "[star] Complicación 2[per_hero]. Victoria 2.\nInterrupción obligada: cuando termine la fase de Jugadores, coloca 1 contador de Bloqueo sobre esta carta. Si hay 2 contadores de Bloqueo sobre esta carta, cada jugador añade a su mano 1 copia de la Obligación Calambrazo. Retira esta carta del juego.",
  "21185":
    'No puedes descartar esta carta de tu mano por elección propia.\nMientras esta carta esté en tu mano, gana: "Acción de Alter ego: gasta un recurso [mental] → retira esta carta del juego".',
  "21186a":
    "No puede quitarse Amenaza de este Plan a menos que Hela tenga el rasgo Herido.\nCuando se derrote esta carta: cada jugador pone en juego una copia de la Mejora Piedra de las nornas, con la cara de Inicio boca arriba y controlada por él. Dale la vuelta a esta carta.",
  "21186b":
    "[star] Complicación 2[per_hero]. Victoria 1.\nNo puede quitarse Amenaza de este Plan a menos que el jugador inicial controle a Odín.\nCuando se derrote esta carta: cura todo el Daño a Odín y dale la vuelta a su carta para dejar boca arriba su cara de Rey.",
  "21187a":
    "+1 INT. +1 ATQ. +1 DEF.\nPermanente. Inicio. (Esta carta empieza la partida en juego y no puede salir del juego.)\nAcción de Héroe: prepara tu Héroe. Dale la vuelta a esta carta.",
  "21187b":
    "+1 INT. +1 ATQ. +1 DEF.\nPermanente.\nAcción de Alter ego: agota la Piedra de las nornas → cura 1 de Daño a tu Superhéroe.",
  "21188":
    "Peligro. Oleada.\nCuando se muestre esta carta: localiza tu Esbirro Archienemigo (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y ponlo en juego enfrentado a ti.",
  "21190": "Acción: gasta un recurso [physical] → prepara a la Dama Sif (este Aliado).",
  "21191":
    "[star] Mientras Fandral (este Aliado) realice una intervención básica, ignora los iconos de Crisis ([crisis]).",
  "21192":
    '[star] Los ataques de Hogun (este Aliado) ganan Penetrante. (Descarta las cartas de Estado "Duro" del objetivo antes de infligir el Daño.)',
  "21193":
    'Represalia 1. (Después de que se ataque a este personaje, inflige 1 de Daño al atacante.)\nDureza. (Este personaje entra en juego con una carta de Estado "Duro".)',
  "22001a":
    'Protocolos de combate — Respuesta obligada: después de que empiece tu turno, resuelve la capacidad "Especial" de cada Mejora Técnica que controles, luego descarta todas las Mejoras Técnica que se hayan resuelto de este modo.',
  "22002":
    'Cuando se juegue esta carta: puedes elegir una Mejora Técnica que controles y resolver su capacidad "Especial".',
  "22005":
    "Mientras tenga adoptada su identidad de Héroe, Nébula ignora la palabra clave Guardia, la palabra clave Patrulla y el icono de Crisis ([crisis]).\nEspecial: elige entre aturdir o confundir a un enemigo.",
  "22006":
    '+1 INT. +1 ATQ.\nMientras tenga adoptada su identidad de Héroe, Nébula gana Firmeza. (No puede ser aturdida ni confundida.)\nEspecial: dale a Nébula una carta de Estado "Duro".',
  "22008":
    "Mientras Nébula tenga adoptada su identidad de Héroe, la cantidad de Daño que reciba de cada ataque se reduce en 1.\nEspecial: mira las 3 primeras cartas del mazo de Encuentros. Descarta 1 de ellas y vuelve a colocar las demás en el orden que prefieras.",
  "22009":
    'Acción de Alter ego: elige una opción:\n• Añade a tu mazo hasta 2 Mejoras Técnica de tu pila de descartes y barájalo.\n• Descarta cartas de la parte superior de tu mazo hasta que descartes una Mejora Técnica. Pon en juego esa Mejora, luego resuelve su capacidad "Especial".',
  "22010":
    'Acción de Héroe: elige hasta X Mejoras Técnica que controles. Resuelve la capacidad "Especial" de cada una de ellas (en el orden que prefieras).',
  "22011":
    "Cuando se juegue esta carta: por cada [mental] con el que hayas pagado el coste de esta carta, puedes elegir un Esbirro y confundirlo.",
  "22012":
    'Interrupción de Héroe: cuando se ponga boca arriba una carta de aumento, agota a Fantasma (este Aliado) e inflígele 1 de Daño → anula el efecto de "Aumento" de esa carta.',
  "22013":
    "[star] Mientras no haya Amenaza sobre el Plan principal, todo el Daño derivado que reciba Veneno (este Aliado) se reduce en 1.",
  "22014":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Se ha hecho justicia.\nRespuesta de Héroe: después de que intervengas y quites la última Amenaza de un Plan, descarta Se ha hecho justicia → prepara a tu Héroe.",
  "22015":
    "Máximo de 1 por ronda.\nAcción de Héroe: localiza un Plan secundario (búscalo en el mazo de Encuentros y luego baraja) y muéstralo → roba 3 cartas.",
  "22027":
    "Dale esta carta al jugador que lleva a Nébula.\nPuedes adoptar la identidad de tu Alter ego. Elige:\n• Agota tu Alter ego → retira del juego Complejo de inferioridad.\n• Elige 2 Mejoras TÉCNICA que controles y descártalas. Si no se descarta ninguna de este modo, esta carta gana Oleada. Descarta esta carta.",
  "22028":
    "Interrupción obligada: cuando este Esbirro vaya a entrar en juego, descarta del juego la carta de Aliado de Gamora.\n[star] Respuesta obligada: después de que Gamora ataque y te inflija Daño, elige una Mejora que controles y descártala.\n(Esbirro Archienemigo de Nébula.)",
  "22030":
    "Vincula esta carta a Gamora. Si no es posible, vincula esta carta al Villano.\nAcción de Héroe: descarta una Mejora que controles → descarta este Accesorio.",
  "22031":
    "Cuando se muestre esta carta: Gamora te ataca. Si el Héroe o el Aliado Gamora está en juego, te ataca (resuelve su ATQ contra ti sin agotarla). Si no se realiza ningún ataque de este modo, esta carta gana Oleada.",
  "22032":
    "+2 ATQ.\nCuando se juegue esta carta: vincula esta carta a un Aliado Guardián que no tenga ya vinculada una copia de Lanza de energía.\n[star] Los ataques del Aliado vinculado ganan Penetrante.",
  "22034":
    "Máximo de 2 por mazo. Usos (2 contadores de Entrenamiento).\nAcción de Alter ego: agota esta carta y quítale 1 contador de Entrenamiento → elige un Evento de Protección (verde) que esté en tu pila de descartes, añádelo a tu mazo y barájalo.",
  "22035":
    "Requiere (Guardián).\nCuando se juegue esta carta: vincula esta carta a un personaje amigo que no tenga ya vinculada una copia de Guardián honorario.\nEl personaje vinculado recibe +1 de Vida y gana el rasgo Guardián.",
  "23001b":
    "Acción: elige una carta de Máquina de Guerra que esté en tu pila de descartes, añádela a tu mazo y barájalo. (Límite de una vez por fase.)\nRespuesta obligada: después de que cambies a esta identidad, descarta todos los contadores de Munición de tu Superhéroe.",
  "23002":
    "Cuando se juegue esta carta: puedes buscar en tu mazo y en tu pila de descartes una Mejora Tecnología y añadirla a tu mano. (Baraja el mazo.)",
  "23004":
    'Máquina de Guerra gana el rasgo aéreo.\nRespuesta de Héroe: después de que cambies a tu identidad de Héroe, agota el Chasis mejorado → dale a Máquina de Guerra una carta de Estado "Duro".',
  "23005":
    "Recurso: agota el Guantelete artillado → genera un recurso [wild] para un Evento de Máquina de Guerra y coloca 1 contador de Munición sobre Máquina de Guerra. (Úsalo sólo al pagar el coste de ese Evento.)",
  "23007":
    "Acción de Héroe (ataque): agota la Ametralladora dorsal → inflige 1 de Daño a un enemigo. Puedes quitar 1 contador de Munición a Máquina de Guerra para preparar la Ametralladora dorsal.",
  "23010": "Acción de Héroe: quítale 3 contadores de Munición a Máquina de Guerra → inflige 3 de Daño a cada enemigo.",
  "23012":
    "Puedes jugar el Evento vinculado a Pantera Negra (este Aliado) como si estuviera en tu mano.\nCuando se juegue esta carta: puedes elegir un Evento de Liderazgo (azul) que esté en tu pila de descartes y vincularlo boca abajo a Pantera Negra.",
  "23013":
    "Cuando se juegue esta carta: puedes descartar las 4 primeras cartas de tu mazo. Si descartas un recurso [energy] impreso, inflige 3 de Daño a un enemigo. Si descartas más de un recurso [energy] impreso, aturde también a ese enemigo.",
  "23016":
    "Usos (3 contadores de Mando).\nAcción: agota el Grupo de mando y quítale 1 contador de Mando → prepara a un Aliado.",
  "23018":
    "Acción de Héroe: descarta un Aliado que controles → quita tanta Amenaza de un Plan como el coste impreso de ese Aliado.",
  "23019":
    "Acción de Héroe: descarta un Aliado que controles → inflige tanto Daño a un enemigo como el coste impreso de ese Aliado.",
  "23024":
    "Equipo (Iron Man y Máquina de Guerra). Máximo de 1 por mazo.\nAcción de Héroe: busca en tu mazo una Mejora tecnología y ponla en juego. (Baraja el mazo.) Prepara a Iron Man y a Máquina de Guerra.",
  "23028":
    "Dale esta carta al jugador que lleva a James Rhodes.\nPuedes adoptar la identidad de tu Alter ego. Elige:\n• Agota a James Rhodes → retira del juego Equipo averiado.\n• Quítale a tu Superhéroe todos sus contadores de Munición. Si se quitan 2 o menos de este modo, esta carta gana Oleada. Descarta esta carta.",
  "23030":
    "[star] Complicación 1[per_hero]. (Esta carta entra en juego con 1[per_hero] de Amenaza adicional.)\nCuando se derrote esta carta: inflige 1 de Daño a cada Superhéroe.",
  "23031":
    "Cuando se muestre esta carta: descarta una Mejora que controles. Si no puedes hacerlo, esta carta gana Oleada.\n[star] Aumento: si esta activación es un ataque no defendido, descarta una Mejora que controles.",
  "23032":
    "Alianza. (Los jugadores pueden pagar entre todos el coste de esta carta.)\nAcción de Héroe (ataque): agota a un personaje Vengador y a un personaje Guardián → inflige X de Daño a un enemigo, siendo X el ATQ combinado de esos personajes. Este ataque gana Brutalidad.",
  "23033":
    "Máximo de 2 por mazo. Usos (2 contadores de Entrenamiento).\nAcción de Alter ego: agota esta carta y quítale 1 contador de Entrenamiento → elige un Evento de Justicia (amarillo) que esté en tu pila de descartes, añádelo a tu mazo y barájalo.",
  "23034":
    "Alianza.\nInterrupción de Héroe: cuando un personaje amigo vaya a sufrir cualquier cantidad de Daño a consecuencia de un ataque, agota a un personaje Vengador y a un personaje Guardián → evita todo ese Daño. Inflige esa misma cantidad de Daño al enemigo atacante.",
  "23035":
    "+1 ATQ.\nCuando se juegue esta carta: vincula esta carta a un Aliado que no tenga ya vinculada una copia de Arma secundaria.\n[star] Los ataques del Aliado vinculado ganan A distancia.",
  "24003":
    "Cuando se muestre esta carta: elige al azar 1 conjunto de Encuentros modular que esté apartado, luego añádelo al mazo de Encuentros y barájalo.\nJuego sucio — Especial: descarta las 2 primeras cartas del mazo de Encuentros. Quédate como cartas de Encuentro boca abajo todas las cartas descartadas de este modo que no pertenezcan al conjunto de Encuentros de El Encapuchado.",
  "24004a":
    "Contenido: El Encapuchado (I) y El Encapuchado (II). (El Encapuchado (II) y El Encapuchado (III) para jugar en modo Experto.) Conjuntos de Encuentros de El Encapuchado y Normal.\nPreparación: elige 7 conjuntos de Encuentros modulares y apártalos a un lado (puedes elegirlos al azar). Elige al azar 1 de esos conjuntos, añádelo al mazo de Encuentros y barájalo.",
  "24005b":
    'Cuando se muestre esta carta: cada jugador debe resolver la capacidad "Juego sucio" de El Encapuchado siguiendo el orden de jugadores. Por cada jugador que no haya recibido al menos 1 carta de Encuentro boca abajo de este modo, coloca 2 de Amenaza sobre esta carta.',
  "24006b":
    '[star] Respuesta obligada: después de resolver el primer paso de la fase del Villano, cada jugador debe resolver la capacidad "Juego sucio" de El Encapuchado siguiendo el orden de jugadores.\nSi se completa esta etapa, los jugadores pierden la partida.',
  "24008":
    "Vincula esta carta a El Encapuchado.\nEl Encapuchado gana Represalia 1 y Tesón. (Un personaje con Tesón requiere 2 cartas de Estado del mismo tipo para quedar aturdido o confundido.)\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.",
  "24009":
    "Vincula esta carta a El Encapuchado.\nAcción de Héroe: gasta recursos [mental] [physical] → descarta esta carta.\n[star] Aumento: muestra esta carta.",
  "24011":
    '[star] Complicación 2[per_hero]. (Esta carta entra en juego con 2[per_hero] de Amenaza adicional.)\nInterrupción obligada: cuando empiece la fase del Villano, cada jugador debe resolver la capacidad "Juego sucio" de El Encapuchado siguiendo el orden de jugadores.',
  "24018":
    "[star] Interrupción obligada: cuando los Hermanos Grimm se activen contra ti, descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Accesorio. Muestra esa carta.\n[star] Aumento: después de que termine esta activación, pon en juego a los Hermanos Grimm enfrentados al jugador inicial.",
  "24019":
    "Vincula esta carta a un Esbirro Místico. Si no es posible, vincula esta carta al Villano.\n[star] Respuesta obligada: después de que el enemigo vinculado se active contra ti, descarta esta carta → descarta 1 carta de tu mano al azar y coge 1 carta de Encuentro boca abajo.",
  "24020":
    "Vincula esta carta a un Esbirro Místico. Si no es posible, vincula esta carta al Villano.\n[star] Respuesta obligada: después de que el enemigo vinculado se active contra ti, descarta esta carta → sufre 3 de Daño indirecto y coge 1 carta de Encuentro boca abajo.",
  "24021":
    "Vincula esta carta a un Esbirro Místico. Si no es posible, vincula esta carta al Villano.\n[star] Respuesta obligada: después de que el enemigo vinculado se active contra ti, descarta esta carta → aturde a tu Superhéroe y coge 1 carta de Encuentro boca abajo.",
  "24022":
    "Vincula esta carta a un Esbirro Místico. Si no es posible, vincula esta carta al Villano.\n[star] Respuesta obligada: después de que el enemigo vinculado se active contra ti, descarta esta carta → elige y descarta 1 Aliado, Apoyo o Mejora que controles y coge 1 carta de Encuentro boca abajo.",
  "24026":
    "Ataque veloz.\n[star] Interrupción obligada: cuando Fuego Cruzado ataque, ataca al personaje amigo que tenga menos Vida restante. Ese ataque gana A distancia y Brutalidad.",
  "24027":
    "Como coste adicional para que el jugador enfrentado prepare un Héroe o Aliado que controle, ese jugador debe gastar un recurso [mental].\n[star] Aumento: descarta cartas de la parte superior de tu mazo hasta que descartes un Aliado.",
  "24028":
    "Cuando se muestre esta carta: descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Esbirro de la Banda de fuego cruzado. Muestra ese Esbirro. Sufres tanto Daño indirecto como el número de Esbirros de la Banda de fuego cruzado que haya en juego.",
  "24031":
    "Incitar 1. Peligro.\nCuando se muestre esta carta: localiza tu Esbirro Archienemigo (búscalo en cada zona de juego donde pueda estar, como la zona de cartas apartadas y el mazo y la pila de descartes de Encuentros, y luego baraja) y ponlo en juego enfrentado a ti.",
  "24033":
    "Cuando se muestre esta carta: localiza a Mr. Hyde (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstralo.\nInterrupción obligada: cuando un enemigo Bruto vaya a sufrir cualquier cantidad de Daño, en vez de eso quita esa misma cantidad de Amenaza de este Plan.",
  "24034":
    "Cuando se muestre esta carta: si Mr. Hyde está en juego, descarta esta carta → Mr. Hyde te ataca con +2 ATQ. Ese ataque gana Brutalidad.\nCuando se derrote esta carta: localiza a Mr. Hyde (búscalo en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y ponlo en juego enfrentado al jugador que estuviera enfrentado a Calvin Zabo.",
  "24035":
    'Cuando se muestre esta carta: si Calvin Zabo está enfrentado a un jugador, descarta a Calvin Zabo → Mr. Hyde se enfrenta a ese jugador. Dale a Mr. Hyde una carta de Estado "Duro" e inflige 1 de Daño a todos los Héroes y Aliados que estén en juego.',
  "24036":
    'Cuando se muestre esta carta: si Calvin Zabo está en juego, ejecuta el Plan con +3 PLA y luego sufre 4 de Daño. Si Mr. Hyde está en juego, dale una carta de Estado "Duro" y te ataca (incluso aunque tengas adoptada la identidad de tu Alter ego). Si ninguno de los dos está en juego, esta carta gana Oleada.',
  "24037":
    "Vincula esta carta al Esbirro que tenga más Vida restante. Si no es posible, localiza un Esbirro (búscalo en el mazo y la pila de descartes de Encuentros, y luego baraja), ponlo en juego enfrentado a ti y vincúlale esta carta.\n[star] Los ataques del Esbirro vinculado infligen Daño indirecto.",
  "24038":
    "Vincula esta carta al Esbirro que tenga más Vida restante. Si no es posible, localiza un Esbirro (búscalo en el mazo y la pila de descartes de Encuentros, y luego baraja), ponlo en juego enfrentado a ti y vincúlale esta carta.\nEl Esbirro vinculado recibe +4 de Vida y gana Represalia 2.",
  "24040":
    "Vincula esta carta al Esbirro que tenga más Vida restante. Si no es posible, esta carta gana Oleada.\nEl Esbirro vinculado recibe +3 de Vida.\n[star] Los ataques del Esbirro vinculado ganan Brutalidad.",
  "24041":
    'Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\nDureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)',
  "24042":
    "Cuando se muestre esta carta: busca un Esbirro Criminal en el mazo de Encuentros y ponlo en juego enfrentado a ti. (Baraja el mazo.) Si no se pone en juego ningún Esbirro de este modo, esta carta gana Oleada.",
  "24043":
    "[star] Respuesta obligada: después de que la Escarabajo ataque y te inflija Daño, descarta la Mejora de coste más bajo que controles.\n[star] Aumento: elige una Mejora que controles y descártala.",
  "24045":
    "Respuesta obligada: después de que el Conmocionador sea atacado, aturde al personaje atacante.\n[star] Aumento: aturde al personaje que controles que tenga la puntuación más alta de ATQ.",
  "24047":
    "[star] Interrupción obligada: cuando Coneja Blanca te ataque, descarta 1 carta de tu mano al azar.\n[star] Aumento: elige 1 carta de tu mano que sea específica de un Superhéroe y descártala.",
  "24049a":
    "Sólo en modo Normal.\nPermanente. Inicio.\nEl Villano gana Tesón. (Un personaje con Tesón requiere 2 cartas de Estado del mismo tipo para quedar aturdido o confundido.)",
  "24049b":
    "Sólo en modo Experto.\nPermanente. Inicio.\nTodos los enemigos ganan Tesón. (Un personaje con Tesón requiere 2 cartas de Estado del mismo tipo para quedar aturdido o confundido.)",
  "24051":
    "Cuando se muestre esta carta (Alter ego): descarta las 7 primeras cartas del mazo de Encuentros. Pon en juego enfrentado a ti al primer Esbirro descartado de este modo.\nCuando se muestre esta carta (Héroe): el Villano y todos los Esbirros que estén enfrentados a ti te atacan. Esta carta gana Oleada.",
  "24053":
    "Cuando se muestre esta carta: muestra tu Esbirro Archienemigo que está apartado y ponlo en juego enfrentado a ti. Muestra el Plan secundario de tu Archienemigo que está apartado y ponlo en juego. Mezcla el resto del conjunto de Encuentros apartado de tu Archienemigo con el mazo de Encuentros y barájalo. Si tu Esbirro Archienemigo no entra en juego de este modo, esta carta gana Oleada.",
  "24058":
    "Cuando se muestre esta carta: descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Esbirro, luego pon en juego ese Esbirro enfrentado a ti.",
  "24061":
    "Oleada.\nCuando se muestre esta carta: descarta todos los demás Entornos Ubicación que haya en juego.\nCada enemigo que esté en juego gana 1 icono de Aceleración ([acceleration]).\nCada Héroe y Aliado que esté en juego recibe +1 INT.",
  "24063":
    "Oleada.\nCuando se muestre esta carta: descarta todos los demás Entornos Ubicación que haya en juego.\nTodos los personajes que estén en juego ganan Tesón. (Un personaje con Tesón requiere 2 cartas de Estado del mismo tipo para quedar aturdido o confundido.)",
  "24064":
    "[star] Complicación 2[per_hero]. (Esta carta entra en juego con 2[per_hero] de Amenaza adicional.)\nEl Villano y todos los Esbirros Élite ganan Represalia 1.",
  "24065":
    "Infame. (Cuando este Esbirro se active, dale una carta de aumento.)\n[star] Mientras Destructor esté atacando, recibe +2 ATQ si es un ataque no defendido.",
  "24070":
    'Cuando se muestre esta carta: dale una carta de Estado "Duro" a cada enemigo Bruto que haya en juego. Si no se da ninguna carta de Estado "Duro" de este modo, descarta cartas de la parte superior del mazo de Encuentros hasta que se descarte un Esbirro Bruto y muestra ese Esbirro.',
  "25001b":
    'Preparación: aparta la Mejora Halo de muerte, fuera del juego. (Hazlo antes de barajar tu mazo.)\n"Hoy no." — Acción: desvincula Halo de muerte y apártala, fuera del juego.',
  "25002":
    "Cuando se juegue esta carta: vincula esta carta a un enemigo.\nInterrupción obligada: cuando el enemigo vinculado sea derrotado, aparta esta carta, fuera del juego. Si Valquiria ha derrotado a ese enemigo, prepárala.",
  "25003":
    "Acción de Alter ego: agota a Annabelle Riggs (este Aliado) → busca una carta de Valquiria entre las 5 primeras cartas de tu mazo y añádela a tu mano. (Baraja el mazo.)",
  "25005":
    "+1 DEF.\nRestringida. (Máximo de 2 cartas Restringidas por personaje.)\n[star] Mientras se defienda contra el enemigo que tenga vinculado Halo de muerte, Valquiria recibe +2 DEF en lugar de +1.",
  "25006":
    "+1 ATQ.\nRestringida.\n[star] Mientras ataque al enemigo que tenga vinculado Halo de muerte, Valquiria recibe +2 ATQ en lugar de +1.",
  "25007": "Recibes +4 de Vida y ganas el rasgo Aéreo.",
  "25010":
    "Acción de Héroe: localiza un Esbirro (búscalo en el mazo y en la pila de descartes de Encuentros y luego baraja) y ponlo en juego enfrentado a ti → roba 2 cartas.",
  "25011":
    "Interrupción de Héroe (defensa): cuando ataque el enemigo que tenga vinculado Halo de muerte, declara a Valquiria como defensora sin agotarla. Recibe +2 DEF para este ataque.",
  "25012":
    "Acción de Héroe (ataque): inflige 7 de Daño a un enemigo. Si ese enemigo tiene vinculado Halo de muerte, este ataque gana Brutalidad.",
  "25013":
    "Dureza.\n[star] Interrupción: cuando Thor (este Aliado) ataque a un Esbirro enfrentado a un jugador, gasta un recurso [energy] → resuelve este ataque contra cada Esbirro enfrentado a ese jugador (en el orden que prefieras).",
  "25014":
    'Cuando se juegue esta carta: si estás enfrentado a un Esbirro, puedes darle a Throg (este Aliado) una carta de Estado "Duro".',
  "25023":
    "Requiere (Asgard).\nAcción: agota El Bifrost → busca en tu mazo un Aliado Asgard y juégalo (pagando su coste). (Baraja el mazo.)",
  "25024":
    "Requiere (Asgard).\nAcción: cura 2 de Daño a tu Superhéroe. Puedes descartar una carta de Estado de tu Superhéroe.",
  "25028":
    "Dale esta carta al jugador que lleva a Brunilda.\nValquiria no puede atacar al enemigo que tenga vinculado Halo de muerte.\nAcción de Alter ego: gasta recursos [energy] [mental] → retira del juego Problemas en Otromundo.",
  "25029":
    "Cuando se muestre esta carta: localiza una copia de Seducido (búscala en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, y luego baraja) y vincúlala a tu Superhéroe.",
  "25030":
    "[star] Complicación 1[per_hero].\nLos jugadores no pueden descartar Accesorios que estén vinculados a personajes amigos.",
  "25031":
    "El Aliado vinculado se trata como si fuera un Esbirro Subyugado con el texto de reglas en blanco. El PLA del Esbirro vinculado es igual a su INT impresa, y no sufre Daño derivado.\nCuando se muestre esta carta: vincula esta carta al Aliado que tenga el coste más alto y que no tenga ya vinculada una copia de Hechizado. El Aliado vinculado se enfrenta al jugador que lo controla. Si no puedes hacerlo, esta carta gana Oleada.",
  "25032":
    "Vincula esta carta a tu Superhéroe.\nNo puedes realizar ataques básicos ni jugar Eventos de Ataque.\nAcción de Alter ego: gasta recursos [energy] [mental] → descarta esta carta.",
  "25033":
    "Alianza. (Los jugadores pueden pagar entre todos el coste de esta carta.)\nAcción de Héroe (intervención): agota a un personaje Vengador y a un personaje Guardián → quita X de Amenaza de cada Plan, siendo X la INT combinada de esos personajes.",
  "25034":
    "Máximo de 2 por mazo. Usos (2 contadores de Entrenamiento).\nAcción de Alter ego: agota esta carta y quítale 1 contador de Entrenamiento → elige un Evento de Liderazgo (azul) que esté en tu pila de descartes, añádelo a tu mazo y barájalo.",
  "25036":
    "Alianza. (Los jugadores pueden pagar entre todos el coste de esta carta.)\nAcción de Héroe: elige un personaje Vengador y un personaje Guardián → prepara todos esos personajes.",
  "26001b":
    "[star] Mientras tu identidad de masa sea Denso, recibes +2 REC.\nMientras tu identidad de masa sea Intangible, recibes +1 al tamaño de tu mano.\nPreparación: pon en juego tu Mejora de Identidad de masa con la cara de Intangible boca arriba.",
  "26002a":
    "Identidad de masa. Permanente.\nLa Visión no puede atacar ni defender (esto incluye las capacidades de (ataque) y (defensa)).\nLa cantidad de Daño que sufre La Visión de cada ataque se reduce en 2.",
  "26002b":
    "+2 ATQ. +2 DEF.\nIdentidad de masa. Permanente.\nRespuesta: después de que cambies a esta identidad de masa, roba 1 carta.",
  "26003":
    "[star] Mientras tu identidad de masa sea Intangible, Vivian (este Aliado) recibe +2 INT.\n[star] Mientras tu identidad de masa sea Denso, Vivian recibe +2 ATQ.",
  "26006":
    "Mientras tu identidad de masa sea Denso, ganas Represalia 1.\nMientras tu identidad de masa sea Intangible, ganas Firmeza.",
  "26009":
    "Requiere (identidad de masa Denso).\nAcción de Héroe (ataque): inflige 5 de Daño a un enemigo. Este ataque gana Penetrante.",
  "26010":
    "Requiere (identidad de masa Intangible).\nAcción de Héroe (intervención): quita 3 de Amenaza de un Plan, ignorando la palabra clave Patrulla y el icono de Crisis ([crisis]).",
  "26011":
    'Requiere (identidad de masa Intangible).\nAcción de Héroe: confunde a un enemigo. Elige un Accesorio vinculado a ese enemigo que contenga las palabras "Acción de Héroe" o "Respuesta de Héroe" y descarta dicho Accesorio.',
  "26012":
    "Requiere (identidad de masa Denso).\nInterrupción de Héroe (defensa): cuando La Visión defienda, evita todo el Daño infligido por ese ataque. Aturde al enemigo atacante después de resolver ese ataque.",
  "26013":
    "Puedes jugar el Evento vinculado a Yocasta (este Aliado) como si estuviera en tu mano.\nCuando se juegue esta carta: puedes elegir un Evento Defensa que esté en tu pila de descartes y vincularlo boca abajo a Yocasta.",
  "26014":
    "Interrupción: cuando la Protectora (este Aliado) vaya a sufrir cualquier cantidad de Daño, gasta un recurso [mental] → reduce en 1 esa cantidad. (Límite de una vez por ronda.)",
  "26015": "La cantidad de Daño que sufre Victor Mancha (este Aliado) de cada ataque se reduce en 1.",
  "26016":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Fluir como el agua.\nRespuesta: después de que juegues una carta Defensa, inflige 1 de Daño al enemigo atacante.",
  "26022":
    "[star] Interrupción: cuando el Hombre Máquina (este Aliado) ataque o intervenga, gasta hasta 3 recursos de cualquier tipo → el Hombre Máquina recibe +1 INT y +1 ATQ para este uso por cada recurso gastado de este modo.",
  "26030":
    "Cuando se muestre esta carta: localiza Drones de Ultrón y ponla en juego. (Baraja el mazo.) Cada jugador pone en juego la primera carta de su mazo boca abajo y enfrentada a él como un Esbirro Dron.",
  "26031":
    "Cada Esbirro Dron que esté enfrentado boca abajo a un jugador tiene un PLA básico de 1, un ATQ básico de 1 y una Vida básica de 1.\nRespuesta obligada: después de que un Esbirro Dron que esté boca abajo sea derrotado, coloca esa carta en la pila de descartes de su propietario.",
  "26032":
    "Cuando se muestre esta carta: si Drones de Ultrón está en juego, pon en juego las 2 primeras cartas de tu mazo boca abajo y enfrentadas a ti como Esbirros Dron. De no ser así, descarta 2 cartas de tu mano al azar.",
  "26033":
    "Máximo de 2 por mazo. Usos (2 contadores de Entrenamiento).\nAcción de Alter ego: agota esta carta y quítale 1 contador de Entrenamiento → elige un Evento de Agresividad (rojo) que esté en tu pila de descartes, añádelo a tu mazo y barájalo.",
  "26034":
    "Cuando se juegue esta carta: vincula esta carta a un Plan secundario que no tenga ya vinculada una copia de Encuentro fortuito.\nInterrupción: cuando se derrote el Plan secundario vinculado, busca un Aliado en tu mazo y en tu pila de descartes y añádelo a tu mano. (Baraja el mazo.)",
  "26035":
    "Alianza. (Los jugadores pueden pagar entre todos el coste de esta carta.)\nAcción de Héroe: los jugadores ponen en juego entre todos un total de 1 Aliado Vengador y 1 Aliado Guardián desde sus manos.",
  "27002":
    "Respuesta de Héroe (ataque): después de que Ghost-Spider use un atributo básico, inflige 6 de Daño a un enemigo. (Máximo de 1 por cada uso de un atributo básico.)",
  "27003":
    "Acción de Alter ego:\n• Si George Stacy está en juego, coge 1 Evento de tu mano o pila de descartes y vincúlalo boca abajo a George Stacy.\n• Si George Stacy no está en juego, búscalo en tu mazo y pila de descartes y añádelo a tu mano. (Baraja el mazo.)",
  "27005":
    'Interrupción de Héroe: cuando se muestre una carta del mazo de Encuentros, inflige tanto Daño al Villano como 1 más el número de iconos de Aumento ([boost]) que tenga esa carta. Anula sus efectos de "Cuando se muestre esta carta".',
  "27006":
    "Requisito ([mental]). (Al pagar el coste de esta carta, gasta los recursos indicados.)\nInterrupción de Héroe: cuando un enemigo vaya a activarse, anula esa activación. Si se anula la activación de un Esbirro de este modo, inflige 4 de Daño a ese Esbirro.",
  "27010":
    "Respuesta: después de que juegues a Seda (este Aliado) desde tu mano, si controlas otra carta Guerrero Araña, busca una carta de Perfidia en el mazo de Encuentros y descártala. (Baraja el mazo.)",
  "27011":
    "Respuesta: después de que juegues a Spiderman (este Aliado) desde tu mano, aturde y confunde a un enemigo si controlas al menos 3 cartas Guerrero Araña.",
  "27012":
    "Interrupción: cuando Spider-UK (este Aliado) defienda contra un ataque, inflige tanto Daño al enemigo atacante como el número de cartas Guerrero Araña que controles.",
  "27014":
    "Interrupción de Héroe (defensa): cuando vayas a sufrir cualquier cantidad de Daño, evita 2 de ese Daño. Si has pagado el coste de esta carta usando al menos 1 [energy], quita 2 de Amenaza del Plan principal.",
  "27015":
    "Acción de Héroe (ataque): descarta cartas de la parte superior del mazo de Encuentros hasta que descartes una carta de Perfidia. Muestra esa carta de Perfidia → inflige 5 de Daño al Villano.",
  "27016":
    "Requisito ([physical]). (Al pagar el coste de esta carta, gasta los recursos indicados.)\nAcción de Héroe: cura 2 de Daño a tu Héroe → prepara tu Héroe.",
  "27017":
    "Juega esta carta sólo si controlas una carta Guerrero Araña.\nInterrupción: cuando Spiderman (este Aliado) abandone el juego, descarta las 3 primeras cartas del mazo de Encuentros. Inflige tanto Daño al Villano como el número de iconos de Aumento ([boost]) que se hayan descartado de este modo.",
  "27024":
    "Cuando se juegue esta carta: vincula esta carta a un Superhéroe que no tenga ya vinculada una copia de Plan B.\nAcción de Héroe: agota Plan B y descarta 1 carta de tu mano al azar → inflige 2 de Daño a un enemigo.",
  "27025":
    "Dale esta carta al jugador que lleva a Gwen Stacy.\nBusca a George Stacy en tu mazo, mano, pila de descartes y zona de juego, y vincúlalo boca abajo a esta carta.\nAcción de Alter ego: agota a Gwen Stacy y retira esta Obligación de la partida → añade a George Stacy a tu mano.",
  "27028":
    "Vincula esta carta al Esbirro que tenga más Vida restante. Si no es posible, esta carta gana Oleada.\nEl Esbirro vinculado gana el rasgo Criatura y recibe +4 de Vida.",
  "27030a":
    'Rayo de veneno — Especial: inflige 2 de Daño a un enemigo. Aturde a ese enemigo.\nCamuflaje arácnido — Especial: dale a Spiderman una carta de Estado "Duro". Confunde a un enemigo.',
  "27031":
    'Acción de Héroe (ataque): inflige 2 de Daño a un enemigo. Si ese enemigo tiene una carta de Estado "Aturdido", inflígele 3 de Daño adicional. Si ese enemigo tiene una carta de Estado "Confundido", inflígele 3 de Daño adicional.',
  "27032":
    "Máximo de 1 por ronda.\nAcción: cambia de identidad. Si has pagado el coste de esta carta usando al menos 1 [physical], prepara tu Superhéroe.",
  "27033":
    'Acción de Héroe (intervención): quita 4 de Amenaza de un Plan. Si has pagado el coste de esta carta usando al menos 1 [mental], resuelve la capacidad "Camuflaje arácnido" de Spiderman.',
  "27034":
    'Acción de Héroe (ataque): inflige 4 de Daño a un enemigo. Si has pagado el coste de esta carta usando al menos 1 [energy], resuelve la capacidad "Rayo de veneno" de Spiderman.',
  "27037":
    '+0 INT. +0 ATQ. +0 DEF.\n[star] Respuesta de Héroe: después de que tu Héroe use un atributo básico, descarta Poder interior → resuelve la capacidad "Rayo de veneno" de Spiderman.',
  "27038":
    '+0 INT. +0 ATQ. +0 DEF.\n[star] Respuesta de Héroe: después de que tu Héroe use un atributo básico, descarta Mecanismo de defensa → resuelve la capacidad "Camuflaje arácnido" de Spiderman.',
  "27039":
    "Usos (3 contadores de Telaraña). (Entra en juego con 3 contadores. Cuando se acaben, descarta esta carta.)\nRecurso de Héroe: agota los Lanzarredes y quítales 1 contador de Telaraña → genera un recurso [wild].",
  "27040":
    "Respuesta: después de que Monica Chang (este Aliado) entre en juego, busca una copia de la carta de Apoyo Equipo de vigilancia en tu mazo, tu mano y tu pila de descartes, y ponla en juego. (Baraja el mazo.) Coloca 1 contador de Escucha sobre cada Equipo de vigilancia que controles.",
  "27041":
    "[star] El coste para jugar a Spiderwoman (este Aliado) se reduce en 1 por cada enemigo confundido que haya en juego.",
  "27046":
    "[star] Respuesta: después de que la Agente 13 (este Aliado) ataque o intervenga, elige un Apoyo S.H.I.E.L.D. → prepara ese Apoyo.",
  "27047":
    "[star] Interrupción: cuando uses uno de los atributos básicos de Dum Dum Dugan (este Aliado), agota hasta 3 cartas S.H.I.E.L.D. que controles. Por cada carta que agotes de este modo, Dum Dum Dugan suma +1 a ese atributo para este uso.",
  "27048":
    "Juega esta carta sólo si controlas una carta Guerrero Araña.\nInterrupción: cuando Ghost-Spider (este Aliado) abandone el juego, busca en tu mazo un Evento específico de un Superhéroe y añádelo a tu mano. (Baraja el mazo.)",
  "27049":
    "Requisito ([energy] [mental] [physical]). (Al pagar el coste de esta carta, gasta los recursos indicados.)\n[star] Respuesta: después de que Spiderman (este Aliado) ataque o intervenga, elige otro personaje Guerrero Araña → prepara ese personaje.",
  "27056":
    "Dale esta carta al jugador que lleva a Miles Morales.\nPuedes adoptar la identidad de tu Alter ego. Elige:\n• Agota a Miles Morales → retira de la partida Secretos guardados.\n• Descarta a Ganke Lee y Jefferson Davis del juego. Si no se descarta ninguno de este modo, esta carta gana Oleada. Descarta esta Obligación.",
  "27058":
    'Firmeza.\nCuando se muestre esta carta: si tienes adoptada la identidad de tu Alter ego, dale al Merodeador una carta de Estado "Duro".\n(Esbirro Archienemigo de Spiderman.)',
  "27060":
    "Cuando se muestre esta carta: el Merodeador ataca al jugador que tenga menos Vida restante (incluso aunque tenga adoptada la identidad de su Alter ego). Si el ataque derrota a un personaje o no se produce ningún ataque de este modo, esta carta gana Oleada.",
  "27061":
    'Chorro de arena — [star] Interrupción obligada: cuando el Hombre de Arena te ataque, su ataque inflige Daño indirecto. Si tu Superhéroe sufre Daño a consecuencia de ese ataque, resuelve la capacidad "Acumulación de arena" de Calles de la ciudad.\n(Si defiende otro jugador, no resuelvas "Acumulación de arena".)',
  "27064a":
    "Contenido: Hombre de Arena (I) y Hombre de Arena (II). (Hombre de Arena (II) y Hombre de Arena (III) para jugar en modo Experto.) Conjuntos de Encuentros del Hombre de Arena, Caos en la ciudad y Normal. Un conjunto de Encuentros modular (Con los pies en la tierra).\nPreparación: localiza el Entorno Calles de la ciudad y ponlo en juego. Colócale encima 4 contadores de Arena.",
  "27066":
    'Vincula esta carta al Hombre de Arena.\nInterrupción obligada: cuando vayas a infligir cualquier cantidad de Daño al Hombre de Arena, en vez de eso descarta Forma arenosa → resuelve la capacidad "Acumulación de arena" de Calles de la ciudad.\n[star] Aumento: muestra esta carta.',
  "27073":
    'Dureza. (Dale a este personaje una carta de Estado "Duro" cuando entre en juego.)\nVenganza — Respuesta obligada: después de que tú o un Aliado que controles ataquéis e inflijáis Daño a Veneno, coloca 1 carta de aumento boca abajo sobre tu Superhéroe.',
  "27074":
    "Dureza. Tesón.\nCuando se muestre esta carta: localiza el Plan secundario Con uñas y dientes (búscalo en el mazo y en la pila de descartes de Encuentros y luego baraja) y ponlo en juego.\nVenganza — Respuesta obligada: después de que tú o un Aliado que controles ataquéis e inflijáis Daño a Veneno, coloca 1 carta de aumento boca abajo sobre tu Superhéroe.",
  "27075":
    "Dureza. Represalia 1. Tesón.\nCuando se muestre esta carta: coloca 2 cartas de aumento boca abajo sobre cada Superhéroe.\nRetribución — Respuesta obligada: después de que tú o un Aliado que controles ataquéis e inflijáis Daño a Veneno, coloca 1 carta de aumento boca abajo sobre tu Superhéroe (2 cartas de aumento boca abajo si éste ha sido el primer ataque del turno).",
  "27076a":
    "Contenido: Veneno (I) y Veneno (II). (Veneno (II) y Veneno (III) para jugar en modo Experto.) Conjuntos de Encuentros de Veneno, Fuerza simbiótica y Normal. Un conjunto de Encuentros modular (Con los pies en la tierra).\nPreparación: pon en juego la carta de Entorno Campanario, con la cara de En silencio boca arriba.",
  "27076b":
    "Interrupción obligada: cuando Veneno se active contra ti, trasládale todas las cartas de aumento que haya boca abajo sobre tu Superhéroe.\nSi se completa esta etapa, los jugadores pierden la partida.",
  "27082":
    "Cuando se muestre esta carta: Veneno se activa contra ti. Cada carta de aumento que se ponga boca arriba durante esa activación recibe +1 icono de Aumento ([boost]).\n[star] Aumento: quita 1 contador de Campanada del Campanario.",
  "27083":
    'Cuando se muestre esta carta: quita 2 contadores de Campanada del Campanario. Si el Campanario tiene boca arriba su cara de En silencio, sufres 1 de Daño. Si tiene boca arriba su cara de sonando, quita 1 de Amenaza del Plan principal.\n[star] Aumento: resuelve la capacidad "Cuando se muestre esta carta" de esta carta.',
  "27084":
    "Miedo incipiente — [star] Respuesta obligada: después de que resuelvas una carta de aumento durante la activación de Mysterio, coloca esa carta en tu pila de descartes si tiene el rasgo ilusión.",
  "27087a":
    "Contenido: Mysterio (I) y Mysterio (II). (Mysterio (II) y Mysterio (III) para jugar en modo Experto.) Conjuntos de Encuentros de Mysterio, Pesadilla personal y Normal. Un conjunto de Encuentros modular (Susurros paranoides).\nPreparación: pon en juego un Esbirro Aparición omnipresente enfrentado a cada jugador. (Baraja el mazo.)",
  "27087b":
    "Interrupción obligada: cuando vayas a robar o descartar una carta de Encuentro de tu mazo, quédatela como carta de Encuentro boca abajo → roba 1 carta.",
  "27088a":
    "Cuando se muestre esta carta: siguiendo el orden de jugadores, añade las 2 primeras cartas del mazo de Encuentros al mazo de cada jugador y barájalo.",
  "27088b":
    "Interrupción obligada: cuando vayas a robar o descartar una carta de Encuentro de tu mazo, quédatela como carta de Encuentro boca abajo → roba 1 carta.\nSi se completa esta etapa, los jugadores pierden la partida.",
  "27090":
    "Vincula esta carta a Mysterio.\nInterrupción obligada: cuando vayas a infligir cualquier cantidad de Daño a Mysterio, en vez de eso descarta las 4 primeras cartas de la parte superior de tu mazo. Descarta esta carta.\n[star] Aumento: dale a Mysterio 1 carta de aumento adicional para esta activación.",
  "27091":
    "Guardia. (El jugador enfrentado a este Esbirro no puede atacar a ningún Villano.)\nCuando se derrote esta carta: si se ha derrotado a este Esbirro infligiéndole Daño sobrante, el jugador que lo ha derrotado coge la primera carta del mazo de Encuentros, la añade a su mazo y lo baraja.",
  "27093":
    "Oleada.\nCuando se muestre esta carta: descarta tu mano de cartas. Roba cartas hasta restablecer el tamaño de tu mano.\n[star] Aumento: elige entre gastar recursos [mental] [mental] o bien quedarte esta carta como carta de Encuentro boca abajo.",
  "27099":
    "[star] Respuesta obligada: después de que el Buitre ataque y te inflija Daño, elige 1 carta de tu mano y descártala. Traslada el contador de Villano activo al siguiente Villano en el orden de activación.\nCuando se derrote esta carta: quita 4 de Amenaza de un Plan secundario (7 de Amenaza si no hay ningún otro Villano en juego). Aparta este Villano a un lado.",
  "27100a":
    "Contenido: Doctor Octopus, Electro, Duende, Kraven el Cazador, Escorpión y Buitre. Conjuntos de Encuentros de Los seis siniestros, Tácticas de guerrilla y Normal.\nPreparación: elige X Villanos al azar, siendo X el número de jugadores más 1. Pon en juego esos Villanos, coloca el contador de Villano activo sobre el Villano con el orden de activación más bajo y aparta los demás. Pon en juego el Plan secundario La luz al final del túnel, con la cara de ¡trampa! boca arriba.",
  "27100b":
    '¡Emboscada! — Especial: elige al azar un Villano que esté apartado, ponlo en juego y colócale encima el contador de Villano activo. (En modo Experto, coloca 2 de Amenaza sobre La luz al final del túnel.)\nInterrupción obligada: cuando vaya a activarse un Villano, si no hay ninguno en juego, resuelve la capacidad "¡Emboscada!" de esta carta. Reanuda esa activación.',
  "27101a":
    "Cuando se muestre esta carta: elige al azar un Villano que esté apartado, ponlo en juego y colócale encima el contador de Villano activo (incluso aunque otro Villano tenga el contador en este momento). Si no se pone en juego ningún Villano de este modo, o si es una partida en modo Experto, dale al jugador inicial 1 carta de Encuentro boca abajo.",
  "27101b":
    '¡Emboscada! — Especial: elige al azar un Villano apartado, ponlo en juego y colócale encima el contador de Villano activo. (En modo Experto, coloca 2 de Amenaza sobre La luz al final del túnel.)\nInterrupción obligada: cuando vaya a activarse un Villano, si no hay ninguno en juego, resuelve la capacidad "¡Emboscada!" de esta carta. Reanuda esa activación.\nSi se completa esta etapa, los jugadores pierden la partida.',
  "27102a":
    '[star] Complicación 10[per_hero]. Permanente.\nLos jugadores no pueden ganar a menos que logren escapar.\nInterrupción obligada: cuando se quite la última ficha de Amenaza de este Plan, resuelve la capacidad "¡Emboscada!" del Plan principal. Dale la vuelta a esta carta. (Los jugadores podrán escapar por la otra cara.)',
  "27102b":
    "[star] Complicación 10[per_hero]. Permanente.\nLos jugadores no pueden ganar a menos que logren escapar.\nInterrupción obligada: cuando se quite la última ficha de Amenaza de este Plan, los jugadores logran escapar y ganan la partida.",
  "27104":
    'Vincula esta carta al Villano que tenga más Vida restante. Si no es posible, resuelve la capacidad "¡Emboscada!" del Plan principal y luego vincula esta carta al Villano activo.\nNo puede quitarse Amenaza de La luz al final del túnel.',
  "27105":
    'Vincula esta carta al Villano que tenga la puntuación más baja dentro del orden de activación. Si no es posible, resuelve la capacidad "¡Emboscada!" del Plan principal y luego vincula esta carta al Villano activo.',
  "27106":
    'Vincula esta carta al Villano que tenga la puntuación más alta de ATQ. Si no es posible, resuelve la capacidad "¡Emboscada!" del Plan principal y luego vincula esta carta al Villano activo.\nNo puedes atacar a Villanos que no tengan vinculada una copia de Sacrificio por el equipo.',
  "27111":
    "Cuando se muestre esta carta (Alter ego): el Villano con el orden de activación más bajo ejecuta el Plan con +X PLA, siendo X la suma del PLA de todos los demás Villanos en juego.\nCuando se muestre esta carta (Héroe): el Villano con el orden de activación más alto te ataca con +X ATQ, siendo X la suma del ATQ de todos los demás Villanos en juego.",
  "27112":
    'En modo Experto, esta carta gana Oleada y no puede anularse.\nCuando se muestre esta carta: resuelve la capacidad "¡Emboscada!" del Plan principal. Si no se pone en juego ningún Villano de este modo, coloca 3 de Amenaza sobre La luz al final del túnel.',
  "27114":
    'Dureza. Tesón.\nCuando se muestre esta carta: reparte 2 cartas de Encuentro boca abajo a cada jugador.\nReclamar el trono — [star] Respuesta obligada: después de que el Duende Veneno se active contra ti, traslada el contador de Planeador al Plan principal que tenga menos Amenaza. Resuelve su capacidad "Especial".',
  "27115":
    'Represalia 1. Firmeza. Dureza.\nCuando se muestre esta carta: reparte 3 cartas de Encuentro boca abajo a cada jugador.\nReinado de terror — [star] Respuesta obligada: después de que el Duende Veneno se active contra ti, traslada el contador de Planeador al Plan principal que tenga menos Amenaza. Coloca 1 de Amenaza sobre ese Plan y resuelve su capacidad "Especial".',
  "27116a":
    "Contenido: Duende Veneno (I) y Duende Veneno (II). (Duende Veneno (II) y Duende Veneno (III) para jugar en modo Experto.) Conjuntos de Encuentros del Duende Veneno, Fuerza simbiótica y Normal. Un conjunto de Encuentros modular (Artilugios de duende).\nPreparación: pon en juego los Planes principales Lower Manhattan, Midtown Manhattan y Upper Manhattan. Coloca el contador de Planeador sobre Midtown Manhattan. Dale la vuelta a esta carta y apártala.",
  "27116b":
    "• Las cartas de Jugador que afecten al Plan principal pueden aplicarse a cualquier Plan principal.\n• Las cartas de Encuentro que afecten al Plan principal sólo se aplican al Plan que tenga asignado el contador de Planeador (esto incluye la colocación de fichas de Aceleración).\n• Cada Plan principal acumula Amenaza cada ronda en función de su valor de Aceleración y de las fichas de Aceleración que tenga encima.",
  "27120":
    "Vincula esta carta al Duende Veneno.\nAcción de Héroe: gasta recursos impresos [energy] [mental] [physical] → descarta esta carta.",
  "27122":
    "Dureza. Represalia 1. Tesón.\n[star] Mientras haya en juego un Entorno simbionte, la Monstruosidad simbiótica recibe +3 de Vida.\n[star] Aumento: si esta activación es un ataque, inflige Daño indirecto.",
  "27125":
    '[star] Complicación 2[per_hero]. (Esta carta entra en juego con 2[per_hero] de Amenaza adicional.)\nCuando se muestre esta carta: traslada el contador de Planeador al Plan principal que tenga más Amenaza. Resuelve la capacidad "Especial" de ese Plan.',
  "27126":
    'Oleada.\nCuando se muestre esta carta: resuelve la capacidad "Especial" del Plan que tenga asignado el contador de Planeador.\n[star] Aumento: resuelve la capacidad "Especial" del Plan que tenga asignado el contador de Planeador.',
  "27128":
    "Tesón. (Un personaje con Tesón requiere 2 cartas de Estado del mismo tipo para quedar aturdido o confundido.)\n[star] Los ataques del Rino ganan Brutalidad y Penetrante.",
  "27129":
    "Cuando se muestre esta carta: el Rino ejecuta el Plan con +2 PLA. Si el Rino no está en juego, localiza al Esbirro Rino (búscalo en el mazo y en la pila de descartes de Encuentros y luego baraja) y ponlo en juego enfrentado a ti.",
  "27130":
    "Peligro.\nCuando se muestre esta carta: elige una opción:\n• Coloca 1 ficha de Aceleración sobre el Plan principal.\n• Agota un personaje que controles y gasta 1 recurso de cualquier tipo.",
  "27134":
    "Cuando se muestre esta carta: puedes cambiar de identidad. Si tienes adoptada tu identidad de Héroe, coloca 2 de Amenaza sobre el Plan principal. Si tienes adoptada la identidad de tu Alter ego, no podrás cambiar de identidad durante tu próximo turno.",
  "27135":
    "Cuando se muestre esta carta: localiza una copia de tu Obligación (búscala en cada zona de juego donde pueda estar, como el mazo y la pila de descartes de Encuentros, la zona de cartas apartadas y la de cartas retiradas de la partida, y luego baraja) y muéstrala. Al mostrarla, si cambias a la identidad de tu Alter ego, descarta 1 carta de tu mano al azar. Si tu Obligación no se ha mostrado de este modo, esta carta gana Oleada.",
  "27136":
    "Vincula esta carta al Villano.\nRespuesta obligada: después de que el Villano vinculado se active contra ti, vuelve a activarse contra ti. (Límite de una vez por ronda y jugador.)\nAcción de Héroe: descarta cualquier número de cartas de ataque de tu mano que sumen entre todas un coste en recursos de 3 o más → descarta esta carta.",
  "27137":
    "Vincula esta carta al Villano.\nUsos (2 contadores de Bomba).\n[star] Respuesta obligada: después de que el Villano te ataque, quita 1 contador de Bomba de esta carta → agota 1 Mejora y 1 Apoyo que controles.",
  "27138":
    "Vincula esta carta al Villano.\nUsos (2 contadores de Bomba).\n[star] Respuesta obligada: después de que el Villano te ataque, quita 1 contador de Bomba de esta carta → sufres 2 de Daño indirecto.",
  "27139":
    "Vincula esta carta al Villano.\nUsos (2 contadores de Bomba).\n[star] Respuesta obligada: después de que el Villano te ataque, quita 1 contador de Bomba de esta carta → descarta 1 Evento de tu mano que tenga el coste más bajo.",
  "27141":
    "Cuando se muestre esta carta: si está en juego el Planeador avanzado, el Villano se activa contra ti. Si no está en juego, localiza el Planeador avanzado (búscalo en el mazo y en la pila de descartes de Encuentros y luego baraja) y muéstralo.\n[star] Aumento: dale al Villano 2 cartas de aumento adicionales para esta activación.",
  "27142":
    "En modo Experto, el Señuelo en tamaño real gana Dureza.\nEl jugador enfrentado no puede intervenir contra Planes secundarios.\n[star] Aumento: pon en juego este Esbirro enfrentado a ti.",
  "27144":
    "Cada enemigo gana 1 icono de Riesgo ([hazard]).\n[star] Aumento: inflige 1 de Daño indirecto a cada jugador. (En modo Experto, inflige 1 de Daño indirecto adicional al jugador inicial.)",
  "27145":
    "Cada enemigo recibe +1 PLA y +1 ATQ.\n[star] Aumento: en modo Experto, esta carta recibe +2 iconos de Aumento ([boost][boost]) para esta activación.",
  "27146":
    "En modo Experto, esta carta gana Oleada.\nCuando se muestre esta carta: coloca 1 de Amenaza sobre el Plan principal por cada enemigo que haya en juego.",
  "27148":
    "Oleada.\nVincula esta carta al Villano.\n[star] Respuesta obligada: después de que el Villano vinculado ataque e inflija Daño a tu Superhéroe, coloca 2 de Amenaza sobre el Plan principal.\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.",
  "27150":
    'Oleada.\nVincula esta carta al Villano.\nReduce en 1 el Daño que sufre el Villano vinculado en cada ataque.\nAcción de Héroe: dale al Villano una carta de Estado "Duro" y 1 carta de aumento boca abajo → descarta esta carta.',
  "27151":
    "Oleada.\nVincula esta carta al Villano.\nAcción de Héroe: el Villano te ataca. Después de que termine ese ataque, si tu Superhéroe no ha sufrido Daño a consecuencia del mismo, descarta esta carta.",
  "27153":
    "Vincula esta carta a tu Superhéroe.\nNo puedes resolver las capacidades aplicadas impresas en el texto de reglas de tu Héroe. (Las capacidades aplicadas son las que tienen un encabezado en negrita que señala el momento en que se aplican.)\nAcción de Alter ego: descarta de tu mano 1 carta al azar que sea específica de un Superhéroe → descarta esta carta.",
  "27154":
    "[star] El Doble malvado recibe +X PLA y +X ATQ, siendo X igual al número de cartas específicas de Superhéroes que haya en la mano del jugador enfrentado.\n[star] Aumento: roba 3 cartas. Descarta 3 cartas de tu mano al azar.",
  "27157":
    "Peligro.\nCuando se muestre esta carta: descarta tantas cartas de la parte superior de tu mazo como el número de cartas que tengas en la mano. Si se descarta de este modo al menos 1 carta específica de un Superhéroe, coloca 1 de Amenaza sobre el Plan principal. Si no se descarta ninguna carta específica de un Superhéroe, sufres 1 de Daño.",
  "27158":
    "Incitar 2. Infame.\n[star] Respuesta obligada: después de que el Doctor Octopus se active contra ti, coloca 1 de Amenaza sobre cada Plan.",
  "27159":
    "Represalia 1. Infame.\n[star] Respuesta obligada: después de que Electro se enfrente a ti o se active contra ti, descarta cartas de la parte superior de tu mazo hasta que descartes un recurso [energy] o [wild].",
  "27164":
    "Vincula esta carta al Villano.\nAcción de Héroe: gasta recursos [energy] [mental] [physical] → descarta esta carta.",
  "27167": "Guardia. Patrulla.\n[star] Aumento: pon en juego al Simbionte rabioso enfrentado a ti.",
  "27170":
    "Vincula esta carta a tu Superhéroe.\nNo puedes preparar Aliados ni tampoco Apoyos individuo que controles.\nAcción de Alter ego: descarta un Aliado o un Apoyo individuo que controles → descarta esta carta.\n[star] Aumento: si este ataque derrota a un Aliado, sufres tanto Daño indirecto como el coste impreso de ese Aliado.",
  "27171":
    "El Aliado vinculado se trata como si fuera un Esbirro con el texto de reglas impreso en blanco (a excepción de los rasgos). La puntuación de PLA del Esbirro vinculado es igual a su puntuación impresa de INT, y no sufre Daño derivado.\nCuando se muestre esta carta: vincula esta carta al Aliado controlado por ti que tenga el coste más bajo. El Aliado vinculado se enfrenta al jugador que lo controla. Si no puedes vincular esta carta, gana Oleada.",
  "27172":
    "El Esbirro vinculado recibe +1 de Vida.\nCuando se muestre esta carta: localiza tu Esbirro Archienemigo (búscalo en cada zona de juego donde pueda estar, como la zona de cartas apartadas y el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstralo. Vincúlale la Vieja rencilla.\n[star] Aumento: inflige 1 de Daño a cada personaje que controles.",
  "27173":
    "Cuando se muestre esta carta: localiza el Plan secundario de tu Archienemigo (búscalo en cada zona de juego donde pueda estar, como la zona de cartas apartadas y el mazo y la pila de descartes de Encuentros, y luego baraja) y muéstralo. Coloca X de Amenaza adicional sobre esta carta, siendo X igual a la cantidad de Amenaza que haya sobre ese Plan secundario.",
  "27176":
    "Oleada.\nVictoria 1. (Cuando esta carta sea derrotada, añádela a la zona de victoria.)\nRespuesta obligada: después de que intervengas contra este Plan, elige entre gastar 1 recurso [physical] o bien descartar 1 carta de tu mano al azar.",
  "27177":
    "Oleada.\nVictoria 1. (Cuando esta carta sea derrotada, añádela a la zona de victoria.)\nComo coste adicional para intervenir contra este Plan, sufres 2 de Daño indirecto.",
  "27178":
    "Oleada.\nVictoria 1. (Cuando esta carta sea derrotada, añádela a la zona de victoria.)\nRespuesta obligada: después de que se quite cualquier cantidad de Amenaza de este Plan, coloca esa misma cantidad de Amenaza sobre el Plan principal.",
  "27179":
    "Oleada.\nVictoria 1. (Cuando esta carta sea derrotada, añádela a la zona de victoria.)\nInterrupción obligada: cuando empiece la fase del Villano, coloca 1 contador de Velocidad sobre esta carta. Si hay al menos 2 contadores de Velocidad sobre esta carta, retírala de la partida y descarta las 3 primeras cartas del mazo de cada jugador.",
  "27180":
    "Oleada.\nVictoria 1. (Cuando esta carta sea derrotada, añádela a la zona de victoria.)\nInterrupción: cuando un personaje realice una intervención básica contra este Plan, puede usar su ATQ en vez de su INT.",
  "27182a":
    "Permanente. Inicio.\nRespuesta de Héroe: después de que tu Héroe ataque, quita 1 contador de Dardos de esta carta → inflige 1 de Daño a un enemigo.\nAcción de Alter ego: gasta 1 recurso de cualquier tipo → coloca aquí 3 contadores de Dardos. (Límite de una vez por ronda.)",
  "27182b":
    "Permanente.\nRespuesta de Héroe: después de que tu Héroe ataque, quita 1 contador de Dardos de esta carta → inflige 1 de Daño a un máximo de 2 enemigos distintos.\nAcción de Alter ego: gasta 1 recurso de cualquier tipo → coloca aquí 3 contadores de Dardos. (Límite de una vez por ronda.)",
  "27183a":
    "Permanente. Inicio.\nTu Superhéroe recibe +2 de Vida.\nInterrupción de Héroe: cuando empiece la fase del Villano, gasta 1 recurso de cualquier tipo → hasta el final de la fase, se reduce en 1 la cantidad de Daño que sufra tu Héroe de cada ataque enemigo.",
  "27184a": "–1 INT. +1 ATQ.\nPermanente. Inicio.\n[star] Los ataques básicos de tu Héroe ganan Brutalidad.",
  "27184b": "–1 INT. +2 ATQ.\nPermanente.\n[star] Los ataques básicos de tu Héroe ganan Brutalidad y Penetrante.",
  "27185a":
    "Permanente. Inicio.\nAcción de Héroe: agota el Guantelete propulsor y sufre 2 de Daño indirecto → prepara tu Héroe.",
  "27186a":
    "+1 INT.\nPermanente. Inicio.\n[star] El atributo básico de intervención de tu Héroe (INT) sólo puede quitar Amenaza del Plan que tenga más Amenaza.\n[star] Las intervenciones básicas de tu Héroe ignoran el icono de Crisis ([crisis]).",
  "27186b":
    "+2 INT.\nPermanente.\n[star] El atributo básico de intervención de tu Héroe (INT) sólo puede quitar Amenaza del Plan que tenga más Amenaza.\n[star] Las intervenciones básicas de tu Héroe ignoran el icono de Crisis ([crisis]) y la palabra clave Patrulla.",
  "27187a":
    "+0 ATQ.\nPermanente. Inicio.\n[star] Respuesta de Héroe: después de que tu Héroe realice un ataque básico contra un enemigo, descarta la primera carta del mazo de Encuentros. Si no se ha descartado ningún icono de Aumento ([boost]) de este modo, aturde a ese enemigo.",
  "27187b":
    "+1 ATQ.\nPermanente.\n[star] Respuesta de Héroe: después de que tu Héroe realice un ataque básico contra un enemigo, descarta la primera carta del mazo de Encuentros. Si se ha descartado como máximo 1 icono de Aumento ([boost]) de este modo, aturde a ese enemigo.",
  "27188a": "–1 ATQ. +1 DEF.\nPermanente. Inicio.\nTu Héroe gana Represalia 1 y Tesón.",
  "27188b": "–1 ATQ. +2 DEF.\nPermanente.\nTu Héroe gana Represalia 1 y Firmeza.",
  "27189a":
    "Permanente. Inicio.\nRespuesta obligada: después de que entre en juego un Esbirro o Plan secundario, vincúlale el Rastreador de muñeca.\nInterrupción: cuando la carta vinculada sea derrotada, roba 1 carta. (Devuelve esta carta a tu zona de juego.)",
  "27190":
    "Respuesta: después de que muestres una carta de Encuentro, inflige 1 de Daño a Veneno (este Aliado) → inflige tanto Daño a un enemigo como el número de iconos ([star] y [boost]) que haya en el recuadro de aumentos de esa carta.",
  "27191":
    "+1 INT. +1 ATQ. +1 DEF.\nMáximo de 1 por mazo.\nTu Superhéroe recibe +1 REC, +1 al tamaño de su mano y +10 de Vida.",
  "28001a":
    "[star] Respuesta: después de que uses uno de los atributos básicos de Nova (INT, ATQ o DEF), prepara el Casco de Supernova.",
  "28001b":
    "Acción de Alter ego: gasta 1 recurso de cualquier tipo → busca el Casco de Supernova en tu mazo y pila de descartes. Añádelo a tu mano (o ponlo en juego si has pagado el coste de esta capacidad usando al menos 1 [wild]). (Baraja el mazo.)",
  "28002":
    "Respuesta de Héroe: después de que juegues un Evento, agota a Ms. Marvel (este Aliado) e inflígele 1 de Daño → devuelve ese Evento de tu pila de descartes a tu mano.",
  "28003":
    "Interrupción de Héroe: cuando un personaje amigo vaya a sufrir cualquier cantidad de Daño a consecuencia de un ataque, evita 3 de ese Daño. Si has pagado el coste de esta carta usando al menos 1 [wild], inflige 3 de Daño a un enemigo.",
  "28004":
    "[star] Duplica el número de recursos [wild] generados al pagar el coste de esta carta.\nAcción de Héroe (intervención): quita 3 de Amenaza de un Plan.",
  "28005":
    "[star] Duplica el número de recursos [wild] generados al pagar el coste de esta carta.\nAcción de Héroe (ataque): inflige 4 de Daño a un enemigo.",
  "28007": "Esta carta no se cuenta de cara al tamaño de tu mano.",
  "28010":
    "Requiere (Campeón).\nRespuesta de Héroe: después de que la Langosta (este Aliado) entre en juego, coge 1 Evento de Agresividad (rojo) de tu pila de descartes y añádelo a tu mano.",
  "28012":
    "Requiere (Aéreo).\nRespuesta de Héroe (ataque): después de que tu Héroe ataque, inflige 4 de Daño a un enemigo.",
  "28016":
    "Respuesta de Héroe: después de que juegues un Evento Ataque, agota esta carta → tu Héroe recibe +1 ATQ hasta el final de la fase. (Máximo de 1 por Evento Ataque.)",
  "28017":
    "Requisito ([mental][mental]). Máximo de 1 por jugador.\nInterrupción: cuando juegues un Evento Ataque de Agresividad (rojo), si has pagado su coste usando al menos 1 [mental], la cantidad de Daño que inflija ese Evento aumenta en tantos puntos como su coste impreso.",
  "28018":
    "Requiere (Campeón o Genio).\nRespuesta: después de que juegues a Moon Girl (este Aliado) desde tu mano, roba 1 carta por cada recurso [mental] que hayas usado para pagar su coste. (Los recursos pagados de más no cuentan.)",
  "28019":
    'Mientras tu Superhéroe tenga el rasgo Civil, esta carta podrá gastarse en beneficio de cualquier jugador y gana este texto de reglas: "Respuesta: después de que gastes esta carta en beneficio de un jugador, cura 1 de Daño al Superhéroe de ese jugador."',
  "28021":
    "Dale esta carta al jugador que lleva a Sam Alexander.\nMientras esta carta esté en juego, el Casco de Supernova no podrá prepararse.\nAcción de Alter ego: agota a Sam Alexander → retira de la partida El peso del mundo.",
  "28022":
    "Cuando se muestre esta carta: cada jugador descarta 1 carta que controle y que tenga un recurso [wild] impreso. Por cada carta que se haya descartado de este modo, coloca 1 de Amenaza sobre esta carta.",
  "28026":
    "Requiere (Aéreo).\nRespuesta de Héroe (intervención): después de que tu Héroe intervenga, quita 3 de Amenaza de un Plan.",
  "28029":
    'Dureza.\nArmadillo puede tener cualquier cantidad de cartas de Estado "Duro".\n[star] Respuesta obligada: después de que Armadillo se active contra ti, dale una carta de Estado "Duro".',
  "28030":
    'Vincula esta carta a Armadillo. Si Armadillo no está en juego, localízalo (búscalo en el mazo y en la pila de descartes de Encuentros y luego baraja), ponlo en juego enfrentado a ti y vincúlale esta carta.\n[star] Mientras Armadillo tenga una carta de Estado "Duro", ningún personaje podrá defender contra sus ataques.',
  "28031":
    'Cuando se muestre esta carta (Alter ego): todo enemigo con una carta de Estado "Duro" ejecuta el Plan. Si no se activa ningún enemigo de este modo, esta carta gana Oleada.\nCuando se muestre esta carta (Héroe): todo enemigo con una carta de Estado "Duro" te ataca. Si no se activa ningún enemigo de este modo, esta carta gana Oleada.',
  "28032":
    'Cuando se muestre esta carta: dale a Armadillo y al Villano sendas cartas de Estado "Duro". Si no se da más de 1 carta de Estado "Duro" de este modo, esta carta gana Oleada.',
  "29002a":
    '¡Subida de nivel! — Acción: quita 6 contadores de Progreso de Ironheart → prepárala, dale una carta de Estado "Duro" e intercámbiala por la Versión 3 de Ironheart.',
  "29003b":
    "Joven prodigio — Acción: gasta 1 recurso de cualquier tipo → coloca 1 contador de Progreso sobre Riri Williams. (Límite de una vez por ronda.)",
  "29004":
    'Mientras Vigor (este Aliado) esté agotado, gana: "Recurso: genera un recurso [mental]. (Límite de una vez por fase.)"',
  "29006":
    "Acción de Héroe (ataque): inflige 4 de Daño a un enemigo y coloca 1 contador de Progreso sobre Ironheart (2 contadores de Progreso si se derrota a ese enemigo con este ataque).",
  "29007":
    'Acción de Héroe: elige X opciones distintas, siendo X igual al número de Versión de Ironheart:\n• Busca una carta de Ironheart en tu mazo y añádela a tu mano. (Baraja el mazo.)\n• Dale a Ironheart una carta de Estado "Duro".\n• Prepara a Ironheart.',
  "29008":
    "[star] El coste para jugar esta carta se reduce en X, siendo X igual al número de Versión de Ironheart.\nAcción de Héroe: hasta el final de la ronda, puedes mirar en cualquier momento la primera carta del mazo de Encuentros.",
  "29009":
    "Respuesta: después de que gastes esta carta, coloca 1 contador de Progreso sobre tu Superhéroe y roba 1 carta.",
  "29010":
    "Acción de Alter ego: agota a Ronnie Williams → elige una opción:\n• Cura 2 de Daño a Riri Williams.\n• Coloca 1 contador de Progreso sobre Riri Williams.",
  "29014":
    "Acción de Héroe: agota a Nube 9 (este Aliado) → elige un jugador. Hasta el final de la fase, todo personaje Aéreo controlado por ese jugador recibe +1 INT.",
  "29015":
    "[star] Respuesta de Héroe: después de que el Halcón (este Aliado) ataque o intervenga, gasta un recurso [energy] → prepara otro personaje Campeón que controles.",
  "29016":
    "Respuesta de Héroe: después de que Patriota (este Aliado) entre en juego, elige un personaje Campeón → ese personaje recibe +1 a todos sus atributos básicos hasta el final de la ronda.",
  "29017":
    "Requisito ([energy]). (Al pagar el coste de esta carta, gasta los recursos indicados.)\nAcción de Héroe (ataque): agota tu Héroe → inflige tanto Daño a un enemigo como la suma total de tus puntuaciones de INT, ATQ y DEF.",
  "29018":
    "Requisito ([mental]). (Al pagar el coste de esta carta, gasta los recursos indicados.)\nAcción de Héroe (intervención): agota tu Héroe → quita tanta Amenaza de un Plan como la suma total de tus puntuaciones de INT, ATQ y DEF.",
  "29020":
    "Requisito ([mental][mental]). Usos (3 contadores de Investigación).\nAcción de Héroe: agota el Centro de I+D y quítale 1 contador de Investigación → elige un personaje amigo que esté en juego. Ese personaje recibe +1 INT y +1 ATQ hasta el final de la fase.",
  "29023":
    "[star] Respuesta: después de que Guardia Nevada (este Aliado) entre en juego, coloca hasta 3 contadores de Cambio sobre esta carta. Mientras tenga (X) contadores de Cambio, recibe:\n(1) +3 ATQ y sus ataques ganan Brutalidad.\n(2) +3 INT y gana el rasgo Aéreo.\n(3) +5 de Vida y gana Represalia 1.",
  "29024":
    "Respuesta de Héroe: después de que Vivian (este Aliado) entre en juego, elige un Accesorio, un Esbirro que no sea de Élite o un Plan secundario que no sea Permanente. Hasta el final de la ronda, el texto de reglas impreso de esa carta se trata como si estuviese en blanco (a excepción de los Rasgos).",
  "29025":
    'Requiere (Campeón). Máximo de 1 por mazo.\nAcción de Héroe: retira de la partida "¡Adelante, Campeones!" → ningún personaje Campeón que esté en juego podrá sufrir Daño hasta el final de la ronda.',
  "29027": "Requiere (Genio). Máximo de 1 por jugador.\nRecurso: agota Inventiva → genera un recurso [mental].",
  "29028":
    "Dale esta carta al jugador que lleva a Riri Williams.\nQuita 1 contador de Progreso de tu carta de Superhéroe, luego descarta esta carta. Si no se ha quitado ningún contador de Progreso de este modo, date a ti mismo 1 carta de Encuentro boca abajo, luego añade esta carta al mazo de Encuentros y barájalo.",
  "29029":
    "Mientras Lucia von Bardas esté en juego, esta carta gana un icono de Riesgo ([hazard]).\nMientras Lucia von Bardas no esté en juego, esta carta gana un icono de Aceleración ([acceleration]).",
  "29030":
    '[star] Mientras Lucia von Bardas tenga una carta de Estado "Duro", recibe +1 PLA y +1 ATQ.\nRespuesta obligada: después de que termine la fase del Villano, dale a Lucia von Bardas una carta de Estado "Duro".\n(Esbirro Archienemigo de Ironheart.)',
  "29033":
    "Requiere (Campeón).\n[star] El Daño infligido por el ataque de Bomba (este Aliado) se reparte entre todos los enemigos lo más equitativamente posible.",
  "29034":
    "Requiere (Campeón).\n[star] La Avispa (este Aliado) ignora el icono de Crisis ([crisis]) y las palabras clave Guardia y Patrulla.",
  "29035":
    "Requiere (Campeón).\nInterrupción de Héroe: cuando una carta de Jugador que esté en juego vaya a colocarse en la pila de descartes, agota a Precisión (este Aliado) → en vez de eso, devuelve esa carta al mazo de su propietario y barájalo.",
  "29036":
    "Cuando se muestre esta carta: cada jugador debe colocar tanta Amenaza sobre esta carta como el número total de recursos [energy] que haya en las cartas de su mano y en las cartas que controle.",
  "29037":
    "[star] Zzzax recibe +X ATQ y +X de Vida, siendo X igual al número total de recursos [energy] que haya en las cartas controladas por el jugador enfrentado.\n[star] Aumento: si tienes al menos [energy] [energy] entre los recursos de las cartas de tu mano, pon en juego a Zzzax enfrentado a ti.",
  "30001a":
    "Cada contador de Dibujo animado sobre Spiderham puede gastarse como si fuera un recurso [wild].\nSinsentido arácnido — Respuesta: después de que Spiderham sufra cualquier cantidad de Daño, colócale encima 1 contador de Dibujo animado.",
  "30002":
    'Respuesta: después de que el Gaticán América (este Aliado) entre en juego, saluda a alguien con un "¡choca esos cinco!". Coloca 1 contador de Dibujo animado sobre tu Superhéroe y baraja en tu mazo 1 carta de Spiderham de tu pila de descartes.',
  "30010":
    "+1 ATQ.\n[star] Interrupción de Héroe: cuando Spiderham realice un ataque básico, agota el Mazo de madera enorme y quítale 1 contador de Dibujo animado a Spiderham → Spiderham recibe +2 ATQ para ese ataque. Ese ataque gana Brutalidad.",
  "30011":
    "+1 INT.\nAcción de Héroe: agota los Lanzarredes orgánicos y quítale 1 contador de Dibujo animado a Spiderham → prepara a Spiderham. Gana el rasgo Aéreo hasta el final de la fase.",
  "30012":
    "[star] Respuesta: después de que Lady Spider (este Aliado) intervenga y quite Amenaza de un Plan, si controlas otra carta Guerrero Araña, quita esa misma cantidad de Amenaza de un Plan diferente.",
  "30013":
    "Respuesta: después de que Spiderman (este Aliado) entre en juego, quita 1 de Amenaza de un Plan por cada carta Guerrero Araña que controles (incluido Spiderman).",
  "30014":
    "Requisito ([energy]). (Al pagar el coste de esta carta, gasta los recursos indicados.)\nAcción de Héroe (intervención): quita 1[per_hero] de Amenaza de cada Plan secundario. Inflige 1 de Daño al Villano por cada Plan secundario que se haya derrotado de este modo.",
  "30019":
    "Cuando se juegue esta carta: vincula esta carta a un Plan que no tenga ya vinculada una copia de Vigilar de cerca.\nInterrupción de Héroe: cuando se quite cualquier cantidad de Amenaza del Plan vinculado mediante una intervención, descarta esta carta → quita esa misma cantidad de Amenaza de un Plan diferente.",
  "30020":
    "Juega esta carta sólo si controlas una carta Guerrero Araña.\nInterrupción: cuando vayas a mostrar una carta de Encuentro, nombra un tipo de carta y luego mira la que vas a mostrar. Si la carta es del tipo que has nombrado, inflige 1 de Daño a la Araña Escarlata (este Aliado) y roba 1 carta.",
  "30021":
    "Juega esta carta sólo si controlas una carta Guerrero Araña.\nCuando se derrote esta carta: añade SP//dr (este Aliado) a tu mano si ha sido derrotada con Daño derivado sobrante.",
  "30024":
    'Dale esta carta al jugador que lleva a Peter Porker.\nPuedes adoptar la identidad de tu Alter ego. Elige:\n• Agota a Peter Porker y quítale 1 contador de Dibujo animado → retira de la partida "¡Quiero un perrito caliente!".\n• Quedas aturdido. Si ya lo estabas, esta carta gana Oleada. Descarta esta Obligación.',
  "30025":
    "Cuando se derrote esta carta: el Pavo Verde ataca al jugador que haya derrotado este Plan. Si el Pavo Verde no está en juego, localízalo (búscalo en el mazo y en la pila de descartes de Encuentros y luego baraja) y ponlo en juego enfrentado al jugador que haya derrotado este Plan.",
  "30027":
    "Oleada.\nVincula esta carta al Pavo Verde. Si no es posible, vincula esta carta a un Esbirro.\nEl Esbirro vinculado gana el rasgo Aéreo.",
  "30028":
    "Cuando se muestre esta carta: sufres 2 de Daño. Quedas confundido. Si ya estabas confundido, esta carta gana Oleada.",
  "30029":
    'Cuando se juegue esta carta: vincula esta carta a un personaje con "Spider" o "Araña" en su nombre y sin otra copia ya vinculada.\nEse personaje gana el rasgo Guerrero Araña.\nRespuesta: después de que un Aliado Guerrero Araña abandone el juego, el personaje vinculado recibe +1 ATQ hasta el final de la fase.',
  "30034":
    'Cada Esbirro Heredero gana Guardia.\nCuando se muestre esta carta: si hay en juego algún personaje Guerrero Araña, dale a Jennix una carta de Estado "Duro".',
  "30035":
    "[star] Todos los ataques de Esbirros Heredero ganan Brutalidad y Penetrante.\nCuando se muestre esta carta: si hay en juego algún personaje Guerrero Araña, descarta una Mejora o Apoyo que controles.",
  "30036":
    "[star] Cada Esbirro Heredero recibe +1 ATQ.\nCuando se muestre esta carta: si hay en juego algún personaje Guerrero Araña, sufres 2 de Daño.",
  "31001b":
    "Permanente. El texto de reglas impreso de esta carta no puede tratarse como en blanco.\nRegresar a la base — Interrupción obligada: cuando pongas esta cara boca arriba, dale la vuelta a SP//dr para poner a Peni Parker boca arriba. Desvincúlala y trasládale todos los contadores y cartas vinculadas que tenga esta carta.",
  "31002b":
    "Permanente. El texto de reglas impreso de esta carta no puede tratarse como en blanco.\n¡Toma los mandos! — Interrupción obligada: cuando pongas esta cara boca arriba, dale la vuelta al Robot SP//dr a su cara de Activo. Vincúlale esta carta y trasládale todos los contadores y cartas vinculadas que tenga esta.",
  "31003":
    '[star] VEN#m (este Aliado) recibe +1 INT y +1 ATQ por cada contador de Sym que tenga encima.\nRespuesta de Héroe: después de que VEN#m entre en juego, colócale encima 1 contador de Sym por cada recurso que generase la capacidad "Tasa de sincronización" del Robot SP//dr a fin de pagar el coste de VEN#m.',
  "31004":
    "Acción de Héroe: elige una opción:\n• Prepara todas las Mejoras Interfaz que controles.\n• Busca una Mejora Interfaz en tu mazo y tu pila de descartes, y añádela a tu mano. (Baraja el mazo.)",
  "31007":
    "Acción: agota a Tía May y tío Ben y descarta las 2 primeras cartas de la parte superior de tu mazo (las 3 primeras cartas si tienes adoptada la identidad de tu Alter ego) → añade a tu mano todas las cartas específicas de SP//dr que hayas descartado de este modo.",
  "31008":
    'Acción de Héroe: descarta el Protocolo de eyección → agota todas las Mejoras Interfaz que controles, fija tu medidor de Vida en 6, dale a tu Superhéroe una carta de Estado "Duro" y cambia a la identidad de tu Alter ego.',
  "31009":
    "Acción de Héroe: agota el Centro de mando de SP//dr y una Mejora Interfaz → roba 1 carta.\nAcción de Héroe: agota el Centro de mando de SP//dr y descarta 1 carta de tu mano → prepara una Mejora Interfaz.",
  "31011":
    "+0 INT.\n[star] Interrupción de Héroe: cuando el Robot SP//dr realice una intervención básica, agota el Enlace psíquico → recibe +2 INT para esa intervención.",
  "31012":
    "+0 DEF.\n[star] Interrupción de Héroe: cuando el Robot SP//dr defienda contra un ataque, agota Aleación de speed-metal → el Robot SP//dr recibe +2 DEF para esa defensa.",
  "31013":
    "+0 ATQ.\n[star] Interrupción de Héroe: cuando el Robot SP//dr realice un ataque básico, agota el Compresor de fluido arácnido → el Robot SP//dr recibe +2 ATQ para ese ataque.",
  "31014":
    "Respuesta: después de que Daredevil (este Aliado) defienda contra un ataque, traslada 1 de Daño desde su carta hasta la del enemigo atacante.",
  "31015":
    "[star] X es igual al número de cartas vinculadas boca abajo a Spiderman Noir (este Aliado).\nRespuesta: después de que resuelvas una carta de Perfidia, si controlas otra carta Guerrero Araña, vincula esa carta de Perfidia boca abajo a Spiderman Noir (hasta un máximo de 3 cartas).",
  "31021":
    "Juega esta carta sólo si controlas una carta Guerrero Araña.\n[star] Respuesta obligada: después de que Spiderham (este Aliado) ataque o intervenga, descarta la primera carta del mazo de Encuentros. Por cada icono de Aumento ([boost]) descartado de este modo, inflige 1 de Daño a Spiderham.",
  "31022":
    "Juega esta carta sólo si controlas una carta Guerrero Araña.\nRespuesta: después de que juegues a Spiderman (este Aliado) desde tu mano, prepara una Mejora que controles. Si esa Mejora tiene el rasgo Tecnología, roba 1 carta.",
  "31024":
    "Juega esta carta sólo si tu Superhéroe tiene una Vida impresa mínima de 14.\nTu Superhéroe gana Tesón. (Un personaje con Tesón requiere 2 cartas de Estado del mismo tipo para quedar aturdido o confundido.)",
  "31027":
    "Respuesta obligada: después de que el jugador enfrentado genere cualquier cantidad de recursos, inflige esa misma cantidad de Daño al Héroe de ese jugador.\n(Esbirro Archienemigo de SP//dr.)",
  "31028":
    "Cuando se muestre esta carta (Alter ego): elige entre gastar recursos [energy] [energy] o agotar tu carta de Superhéroe.\nCuando se muestre esta carta (Héroe): elige entre gastar recursos [energy] [energy] o sufrir 3 de Daño.",
  "31029":
    "Cuando se juegue esta carta: vincula esta carta a un personaje amigo que no tenga ya vinculada una copia de Propósito claro.\nRecurso de Héroe: agota esta carta e inflige 1 de Daño al personaje vinculado → genera un recurso [wild].",
  "31031":
    "[star] El Daño causado por el ataque de Bomba se reparte lo más equitativamente posible entre todos los personajes controlados por el jugador atacado.\n[star] Aumento: inflige 1 de Daño indirecto a cada jugador. Agota a todos los personajes que hayan resultado dañados de este modo.",
  "90001":
    "Dureza.\nRonan el Acusador no puede quedar aturdido.\nInterrupción obligada: cuando empiece la fase del Villano, Ronan el Acusador se enfrenta al Héroe que tenga menos Vida restante.\n[star] Aumento: pon en juego a Ronan el Acusador enfrentado a ti.",
  "90003":
    "Vincula esta carta a tu Superhéroe.\nInterrupción obligada: cuando un enemigo inicie un ataque contra el Superhéroe vinculado, ese enemigo recibe +1 ATQ para ese ataque.\nRespuesta obligada: después de que Ronan el Acusador sea derrotado, descarta esta carta.\n[star] Aumento: vincula esta carta a tu Superhéroe.",
};
