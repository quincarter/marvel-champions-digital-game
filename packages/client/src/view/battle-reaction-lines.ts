/**
 * What the villain and the heroes say as a fight turns (#1681, `view/battle-reactions-model.ts`): original lines, data
 * only. Each is `[who, English, Spanish]`. A line never states a rule, a number or a promise, and never looks back at
 * another game, so it is true in a one-off battle as much as in a campaign's. It also claims nothing the moment does not
 * say: not who did the damage (a minion or a cost may have), not that anyone attacked, not that a stage is the last one,
 * not what a pile on the table holds. A hero speaks Spanish in impersonal forms or the singular: there may be only one.
 */

/** `hero` is the hero the moment is about, or whoever is acting; `friend` another hero speaking to them. */
export type ReactionRole = "villain" | "hero" | "friend";

export type ReactionLine = readonly [ReactionRole, en: string, es: string];

export type ReactionKind =
  | "villainHalf"
  | "villainQuarter"
  | "heroHalf"
  | "heroQuarter"
  | "sideCleared"
  | "bigThwart"
  | "mainEdge"
  | "mainSaved"
  | "heroStunned"
  | "heroConfused"
  | "heroTough"
  | "villainStunned"
  | "villainConfused"
  | "villainTough"
  | "heroAttached"
  | "villainAttached";

/**
 * Tokens: `{you}` is the speaker's or the named hero, `{friend}` another hero (in a `friend` line, the one the moment is
 * about), `{villain}`, `{card}` and `{scheme}`. A line is only picked when every token it has can be filled.
 */
export const SHARED_LINES: Readonly<Record<ReactionKind, readonly ReactionLine[]>> = {
  villainHalf: [
    ["villain", "You have my attention now.", "Ahora sí tienes mi atención."],
    ["villain", "Is that all your effort buys you? A bruise?", "¿Eso es todo tu esfuerzo? ¿Un moratón?"],
    ["villain", "Enough. I was being patient.", "Basta. Estaba teniendo paciencia."],
    ["hero", "That one landed, {villain}. You felt it.", "Ese ha entrado, {villain}. Lo has notado."],
    ["hero", "Not so tall now, are you?", "Ya no pareces tan grande."],
    ["hero", "Keep the pressure on. It's working.", "No hay que aflojar. Está funcionando."],
  ],
  villainQuarter: [
    ["villain", "No. This is not how it goes.", "No. Así no es como acaba."],
    [
      "villain",
      "You think I'm finished? Come closer and see.",
      "¿Crees que esto se ha acabado? Acércate y compruébalo.",
    ],
    ["villain", "I will not fall to the likes of you!", "¡No caeré ante alguien como tú!"],
    ["hero", "You're barely standing, {villain}.", "Apenas te tienes en pie, {villain}."],
    ["hero", "Don't let up now. Not an inch.", "Ahora no hay que ceder. Ni un paso."],
    ["hero", "Look at that. {villain} is worried.", "Fíjate. {villain} empieza a preocuparse."],
  ],
  heroHalf: [
    ["villain", "Slowing down, {you}?", "¿Te vas cansando, {you}?"],
    ["villain", "That looked painful. Good.", "Eso ha tenido que doler. Bien."],
    ["villain", "Give up, {you}. It's kinder.", "Ríndete, {you}. Es lo más amable."],
    ["hero", "I've had worse mornings.", "He tenido mañanas peores."],
    ["hero", "Okay. That one hurt.", "Vale. Ese ha dolido."],
    ["friend", "You all right, {friend}?", "¿Estás bien, {friend}?"],
    ["friend", "Stay with me, {friend}.", "No te me vayas, {friend}."],
  ],
  heroQuarter: [
    ["villain", "You have very little left in you, {you}.", "Ya te queda muy poco, {you}."],
    ["villain", "Look at you. Held together by stubbornness.", "Mírate. Solo te sostiene la terquedad."],
    ["villain", "Say goodnight, {you}.", "Da las buenas noches, {you}."],
    ["hero", "Still standing. Somehow.", "Sigo en pie. No sé cómo."],
    ["hero", "I can't take much more of that.", "No aguanto muchos más así."],
    ["friend", "{friend}, fall back! I've got this one.", "¡{friend}, atrás! De este me encargo yo."],
    ["friend", "Don't you dare quit on us, {friend}.", "Ni se te ocurra dejarnos ahora, {friend}."],
  ],
  sideCleared: [
    ["hero", "{scheme} is done. Next.", "{scheme}, resuelto. Siguiente."],
    ["hero", "So much for {scheme}.", "Adiós a {scheme}."],
    ["hero", "One less thing to worry about.", "Una preocupación menos."],
    ["villain", "A side matter. Keep it.", "Un asunto menor. Quédatelo."],
    ["villain", "You tidy up so nicely. It won't matter.", "Qué bien recoges. No servirá de nada."],
  ],
  bigThwart: [
    ["hero", "That sets them back a long way.", "Eso les hace retroceder mucho."],
    ["hero", "Their plan just sprang a serious leak.", "Su plan acaba de hacer aguas."],
    ["hero", "Look at that plan come apart.", "Ese plan se está desmoronando."],
    ["villain", "Do you know how long that took to arrange?", "¿Sabes cuánto costó preparar eso?"],
    ["villain", "Meddler.", "Siempre metiendo las narices."],
  ],
  mainEdge: [
    ["hero", "We're running out of time!", "¡Se nos acaba el tiempo!"],
    ["hero", "That plan is about to come together. Move!", "Ese plan está a punto de cuajar. ¡Hay que moverse!"],
    ["hero", "Everything else can wait. That scheme can't!", "Lo demás puede esperar. ¡Hay que parar ese plan!"],
    ["villain", "Do you hear that? That is me winning.", "¿Oyes eso? Es mi victoria."],
    ["villain", "So close. You can almost taste it, can't you?", "Qué cerca. Casi puedes saborearlo, ¿verdad?"],
    ["villain", "Take your time. Please. The clock is mine.", "Tómate tu tiempo. Por favor. El reloj es mío."],
  ],
  mainSaved: [
    ["hero", "Pulled it back from the edge. Breathe.", "Lo hemos frenado al borde. Por fin un respiro."],
    ["hero", "Not today, {villain}.", "Hoy no, {villain}."],
    ["hero", "That was far too close.", "Ha faltado muy poco."],
    ["villain", "I had it in my hand!", "¡Lo tenía en la mano!"],
    ["villain", "A delay. Nothing more.", "Un retraso. Nada más."],
  ],
  heroStunned: [
    ["hero", "My ears are ringing...", "Me pitan los oídos..."],
    ["hero", "Give me a second. The room is spinning.", "Un segundo. Todo da vueltas."],
    ["villain", "Sit this one out, {you}.", "Este te lo vas a perder, {you}."],
    ["friend", "Shake it off, {friend}!", "¡Espabila, {friend}!"],
    ["hero", "{card}... that knocked the sense out of me.", "{card}... me ha dejado viendo las estrellas."],
    ["villain", "{card}, was it? You look dazed, {you}.", "{card}, ¿no? Se te ve en las nubes, {you}."],
  ],
  heroConfused: [
    ["hero", "Wait. What was I doing?", "Un momento. ¿Qué estaba haciendo?"],
    ["hero", "Nothing adds up all of a sudden.", "De pronto nada me cuadra."],
    ["villain", "Lost, {you}? Let me point you nowhere.", "¿Te has perdido, {you}? Yo no pienso orientarte."],
    ["friend", "Focus, {friend}. Look at me.", "Concéntrate, {friend}. Mírame."],
    ["hero", "{card} has my head in knots.", "{card} me ha liado la cabeza."],
    ["villain", "{card} suits you. Such a lovely blank stare.", "{card} te sienta bien. Qué mirada tan vacía."],
  ],
  heroTough: [
    ["hero", "Go on. Hit me.", "Venga. Pégame."],
    ["hero", "Braced and ready.", "En guardia."],
    ["villain", "Armor up all you like.", "Protégete todo lo que quieras."],
    ["friend", "Looking sturdy, {friend}.", "Se te ve firme, {friend}."],
    ["hero", "{card}. Now I like my chances.", "{card}. Así me gusta más la cosa."],
    ["villain", "You hide behind {card}? How brave.", "¿Te escondes tras {card}? Qué valor."],
  ],
  villainStunned: [
    ["villain", "My head... who dared?", "Mi cabeza... ¿quién se ha atrevido?"],
    ["villain", "A lucky trick. Nothing more.", "Un truco con suerte. Nada más."],
    ["hero", "Seeing stars, {villain}?", "¿Ves las estrellas, {villain}?"],
    ["hero", "{villain} is reeling. Make it count!", "{villain} se tambalea. ¡Hay que aprovecharlo!"],
    ["hero", "Courtesy of {card}. You're welcome.", "Cortesía de {card}. De nada."],
    ["villain", "{card}? You insult me with this.", "¿{card}? Me insultas con eso."],
  ],
  villainConfused: [
    ["villain", "What... where was I going with this?", "¿Qué...? ¿Por dónde iba?"],
    ["villain", "Silence! I am thinking.", "¡Silencio! Estoy pensando."],
    ["hero", "Lost your train of thought?", "¿Se te ha ido el santo al cielo?"],
    ["hero", "{villain} doesn't know which way is up.", "{villain} no sabe ni dónde está."],
    ["hero", "How do you like {card}, {villain}?", "¿Qué te parece {card}, {villain}?"],
    ["villain", "{card} muddles nothing. Nothing!", "{card} no confunde a nadie. ¡A nadie!"],
  ],
  villainTough: [
    ["villain", "Try harder. Much harder.", "Esfuérzate más. Mucho más."],
    ["villain", "You will break your hand on me.", "Te vas a romper la mano conmigo."],
    ["hero", "Great. Now there's more to chew through.", "Genial. Ahora cuesta más hincarle el diente."],
    ["hero", "That shell will crack. Hit it!", "Esa coraza se romperá. ¡A golpes con ella!"],
    ["villain", "{card}. Strike me now, if you dare.", "{card}. Golpéame ahora, si te atreves."],
    ["hero", "{card} has {villain} dug in.", "Con {card}, {villain} se ha atrincherado."],
  ],
  heroAttached: [
    ["hero", "{card}? Get this thing off me.", "¿{card}? Que alguien me quite esto de encima."],
    ["hero", "I really don't need {card} right now.", "Lo que menos necesito ahora es {card}."],
    ["villain", "{card} looks good on you, {you}.", "{card} te queda muy bien, {you}."],
    ["villain", "Enjoy {card}. Consider it a gift.", "Disfruta de {card}. Considéralo un regalo."],
    ["friend", "Careful, {friend}. That's {card}.", "Cuidado, {friend}. Eso es {card}."],
  ],
  villainAttached: [
    ["villain", "{card}. Now we do this properly.", "{card}. Ahora vamos en serio."],
    ["villain", "Do you see {card}? Be afraid.", "¿Ves {card}? Ten miedo."],
    ["hero", "Heads up, {villain} has {card}.", "Cuidado, {villain} tiene {card}."],
    ["hero", "{card}. That can't be good.", "{card}. Eso no pinta bien."],
    ["hero", "Watch out for {card}.", "Ojo con {card}."],
  ],
};

/**
 * A villain's own words, by the villain card's English name. Where one has lines for a moment, they take the place of
 * the shared villain lines there; the heroes' lines stay.
 */
export const VILLAIN_LINES: Readonly<Record<string, Partial<Record<ReactionKind, readonly ReactionLine[]>>>> = {
  Rhino: {
    villainHalf: [
      ["villain", "Ha! Now you've made me mad!", "¡Ja! ¡Ahora sí que me has cabreado!"],
      ["villain", "You tickle harder than most.", "Haces más cosquillas que la mayoría."],
    ],
    villainQuarter: [["villain", "Rhino don't stop! Rhino don't ever stop!", "¡Rhino no para! ¡Rhino nunca para!"]],
    heroHalf: [["villain", "Stand still and get flattened!", "¡No te muevas y déjate aplastar!"]],
    mainEdge: [["villain", "Outta my way. Job's almost done!", "Fuera de mi camino. ¡El trabajo está casi hecho!"]],
  },
  Klaw: {
    villainHalf: [
      ["villain", "You have put a flaw in my harmony.", "Has puesto una nota falsa en mi armonía."],
      ["villain", "Such crude noise you make.", "Qué ruido tan tosco haces."],
    ],
    villainQuarter: [["villain", "I am sound itself. You cannot silence me!", "Soy el sonido. ¡No puedes acallarme!"]],
    heroHalf: [["villain", "Hear that hum? Only the overture.", "¿Oyes ese zumbido? Es solo la obertura."]],
    mainEdge: [["villain", "Listen. The final note approaches.", "Escucha. Se acerca la nota final."]],
  },
  Ultron: {
    villainHalf: [
      ["villain", "Damage noted. Adjusting.", "Daño registrado. Ajustando."],
      ["villain", "You break a shell and call it progress.", "Rompes una carcasa y lo llamas avance."],
    ],
    villainQuarter: [["villain", "This body is nothing. I am everywhere.", "Este cuerpo no es nada. Estoy en todo."]],
    heroHalf: [["villain", "Flesh is such a poor design.", "La carne es un diseño pésimo."]],
    mainEdge: [["villain", "Humanity's hour is nearly over.", "La hora de la humanidad casi ha pasado."]],
  },
  "Ebony Maw": {
    villainHalf: [["villain", "How impolite. I was still speaking.", "Qué descortesía. Aún estaba hablando."]],
    villainQuarter: [["villain", "Listen to me. You want to stop. Stop.", "Escúchame. Quieres parar. Para."]],
    heroHalf: [["villain", "Hush now, {you}. Yield to the inevitable.", "Calla, {you}. Ríndete a lo inevitable."]],
    mainEdge: [["villain", "My master will be so pleased with me.", "Mi señor quedará encantado conmigo."]],
  },
  "Proxima Midnight": {
    villainHalf: [["villain", "So you can draw blood. Savor it.", "Así que sabes hacer sangre. Saboréalo."]],
    villainQuarter: [["villain", "A warrior of the Order dies on her feet.", "Una guerrera de la Orden muere en pie."]],
    heroHalf: [["villain", "My spear never tires, {you}.", "Mi lanza no se cansa, {you}."]],
    mainEdge: [
      ["villain", "Your time runs out while you flail.", "Se te acaba el tiempo mientras das palos de ciego."],
    ],
  },
  "Corvus Glaive": {
    villainHalf: [["villain", "Cut me. It only amuses me.", "Córtame. Solo me divierte."]],
    villainQuarter: [["villain", "While my blade holds, so do I.", "Mientras mi hoja aguante, aguanto yo."]],
    heroHalf: [["villain", "You bleed like any other, {you}.", "Sangras como cualquiera, {you}."]],
    mainEdge: [["villain", "The tower is as good as ours.", "La torre ya es casi nuestra."]],
  },
  Thanos: {
    villainHalf: [
      ["villain", "Impressive. Futile, but impressive.", "Impresionante. Inútil, pero impresionante."],
      ["villain", "You fight for moments. I plan for ages.", "Lucháis por instantes. Yo planeo para eras."],
    ],
    villainQuarter: [
      ["villain", "I have stared down death itself. You are less.", "He mirado a la muerte. Eres menos."],
    ],
    heroHalf: [["villain", "Kneel, {you}. It will hurt less.", "Arrodíllate, {you}. Dolerá menos."]],
    mainEdge: [["villain", "Balance is at hand.", "El equilibrio está al alcance."]],
  },
  Hela: {
    villainHalf: [["villain", "You wound a queen. Mind your manners.", "Hieres a una reina. Cuida tus modales."]],
    villainQuarter: [["villain", "Death does not die, little mortal.", "La muerte no muere, simple mortal."]],
    heroHalf: [["villain", "I am saving you a seat in my realm.", "Te guardo un sitio en mi reino."]],
    mainEdge: [["villain", "All the realms will answer to me.", "Todos los reinos me obedecerán."]],
  },
  Loki: {
    villainHalf: [["villain", "Oh, well struck. Or was that even me?", "Buen golpe. ¿O ni siquiera era yo?"]],
    villainQuarter: [
      ["villain", "Let's be reasonable. You and I could deal.", "Seamos razonables. Podemos hacer un trato."],
    ],
    heroHalf: [
      ["villain", "You look tired. Which of me will you swing at?", "Se te ve sin fuerzas. ¿A cuál de mí pegarás?"],
    ],
    mainEdge: [["villain", "And for my next trick, I win.", "Y en mi próximo truco, gano yo."]],
  },
  Drang: {
    villainHalf: [
      ["villain", "Good! The Badoon respect a real fight.", "¡Bien! Los badoon respetamos una buena pelea."],
    ],
    villainQuarter: [["villain", "A commander does not retreat!", "¡Un comandante no se retira!"]],
    heroHalf: [["villain", "Soft, like all your kind.", "Qué poco aguante, como todos los tuyos."]],
    mainEdge: [
      ["villain", "The fleet is nearly ready. Hear the engines?", "La flota casi está lista. ¿Oyes los motores?"],
    ],
  },
  Collector: {
    villainHalf: [["villain", "Careful! I am an irreplaceable piece.", "¡Cuidado! Soy una pieza irreemplazable."]],
    villainQuarter: [
      ["villain", "Take something. Anything. Not the collector!", "Llévate algo. Lo que sea. ¡A mí no!"],
    ],
    heroHalf: [["villain", "Hold still. Damaged specimens lose value.", "No te muevas. Lo dañado pierde valor."]],
    mainEdge: [["villain", "Oh, you will look splendid on a shelf.", "Vas a quedar de maravilla en una vitrina."]],
  },
  Nebula: {
    villainHalf: [["villain", "I've been rebuilt from worse than this.", "Me han reconstruido tras cosas peores."]],
    villainQuarter: [["villain", "You don't get to beat me. Nobody does!", "Tú no vas a vencerme. ¡Nadie lo hará!"]],
    heroHalf: [["villain", "Pain teaches. Learn something.", "El dolor enseña. Aprende algo."]],
    mainEdge: [["villain", "The prize is mine. Watch me take it.", "El premio es mío. Mira cómo me lo llevo."]],
  },
  "Ronan the Accuser": {
    villainHalf: [
      ["villain", "Striking an Accuser only adds to the charge.", "Golpear a un Acusador agrava el cargo."],
    ],
    villainQuarter: [["villain", "I am Kree law. The law does not kneel.", "Soy la ley kree. La ley no se arrodilla."]],
    heroHalf: [
      ["villain", "Guilty, {you}. The sentence is underway.", "Culpable, {you}. La sentencia está en marcha."],
    ],
    mainEdge: [["villain", "Judgment is about to fall.", "El juicio está a punto de caer."]],
  },
  // Age of Apocalypse.
  Unus: {
    villainHalf: [
      ["villain", "You found the one gap. You will not find another.", "Has encontrado el único hueco. No habrá otro."],
    ],
    villainQuarter: [["villain", "Nobody touches me. Nobody!", "A mí nadie me toca. ¡Nadie!"]],
    heroHalf: [
      ["villain", "Tired, {you}? I could stand here all day.", "¿Te cansas, {you}? Yo podría seguir aquí todo el día."],
    ],
    mainEdge: [
      [
        "villain",
        "The weak are nearly sorted, {you}. You are next.",
        "Los débiles ya casi están contados, {you}. Ahora te toca a ti.",
      ],
    ],
  },
  War: {
    villainHalf: [["villain", "Good. I was starting to get bored.", "Bien. Empezaba a aburrirme."]],
    villainQuarter: [["villain", "Fall? I am War. I do not end.", "¿Caer? Soy Guerra. Yo no termino nunca."]],
    heroHalf: [
      [
        "villain",
        "Stay on your feet, {you}. There is so much left to break.",
        "Aguanta en pie, {you}. Queda mucho por romper.",
      ],
    ],
    mainEdge: [["villain", "Do you hear the drums? They beat for us.", "¿Oyes los tambores? Suenan por nosotros."]],
  },
  Famine: {
    villainHalf: [["villain", "You only make me hungrier.", "Solo consigues darme más hambre."]],
    villainQuarter: [
      [
        "villain",
        "There is always an empty plate, and I am always at it.",
        "Siempre hay un plato vacío, y yo siempre estoy ante él.",
      ],
    ],
    heroHalf: [["villain", "I can taste how tired you are, {you}.", "Puedo saborear tu cansancio, {you}."]],
    mainEdge: [["villain", "Soon there will be nothing left to share.", "Pronto no quedará nada que repartir."]],
  },
  Pestilence: {
    villainHalf: [["villain", "A little fever. It will pass to you.", "Un poco de fiebre. Ya se te pegará."]],
    villainQuarter: [["villain", "Cut me down and I only spread.", "Si me abates, solo me propago."]],
    heroHalf: [["villain", "You look pale, {you}. Do lie down.", "Qué mala cara, {you}. Échate un rato."]],
    mainEdge: [["villain", "The whole world is coming down with something.", "El mundo entero está incubando algo."]],
  },
  Death: {
    villainHalf: [
      ["villain", "You cannot wound what waits for everyone.", "No se puede herir a quien espera a todos."],
    ],
    villainQuarter: [["villain", "I will be back for you. I always am.", "Volveré a por ti. Siempre vuelvo."]],
    heroHalf: [["villain", "Shh, {you}. It gets quieter from here.", "Calla, {you}. Desde aquí todo es silencio."]],
    mainEdge: [["villain", "The hour is close. Listen.", "La hora se acerca. Escucha."]],
  },
  Apocalypse: {
    villainHalf: [["villain", "At last, someone worth the trouble.", "Por fin, alguien que merece la molestia."]],
    villainQuarter: [
      ["villain", "I have outlived empires. I will outlive you.", "He sobrevivido a imperios. También a ti."],
    ],
    heroHalf: [
      ["villain", "Only the strong survive, {you}. Are you strong?", "Solo sobreviven los fuertes, {you}. ¿Lo eres?"],
    ],
    mainEdge: [["villain", "A new age is dawning, and it has my name.", "Amanece una nueva era, y lleva mi nombre."]],
  },
  "Dark Beast": {
    villainHalf: [
      [
        "villain",
        "Ow! Fascinating. Hold still while I write that down.",
        "¡Ay! Fascinante. No te muevas mientras lo apunto.",
      ],
    ],
    villainQuarter: [
      [
        "villain",
        "This result is unacceptable. I demand another trial!",
        "Este resultado es inaceptable. ¡Exijo repetir el ensayo!",
      ],
    ],
    heroHalf: [
      [
        "villain",
        "Still breathing, {you}? Remarkable. I must see how.",
        "¿Aún respiras, {you}? Asombroso. Tengo que ver cómo.",
      ],
    ],
    mainEdge: [
      [
        "villain",
        "The experiment is nearly done. Try not to spoil it.",
        "El experimento casi ha terminado. No lo estropees.",
      ],
    ],
  },
  // Agents of S.H.I.E.L.D.
  "Black Widow": {
    villainHalf: [
      ["villain", "You surprised me. I will not allow it twice.", "Me has sorprendido. No lo permitiré dos veces."],
    ],
    villainQuarter: [
      ["villain", "I always have a way out, {you}. Do you?", "Yo siempre tengo una salida, {you}. ¿Y tú?"],
    ],
    heroHalf: [["villain", "You telegraph everything, {you}.", "Se te ve venir en todo, {you}."]],
    mainEdge: [["villain", "The web is almost closed.", "La red está casi cerrada."]],
  },
  Batroc: {
    villainHalf: [["villain", "Magnifique! A real fight at last!", "¡Magnifique! ¡Por fin un combate de verdad!"]],
    villainQuarter: [
      ["villain", "Batroc does not fall. He makes the dramatic pause!", "Batroc no cae. ¡Hace una pausa dramática!"],
    ],
    heroHalf: [
      [
        "villain",
        "You are out of breath, {you}? I have not even stretched!",
        "¿Sin aliento, {you}? ¡Si yo ni he calentado!",
      ],
    ],
    mainEdge: [
      ["villain", "Alas, mon ami, the clock is on my side.", "Lo siento, mon ami, el reloj está de mi parte."],
    ],
  },
  "M.O.D.O.K.": {
    villainHalf: [
      ["villain", "Error. That outcome had a probability of zero!", "Error. ¡Ese resultado tenía probabilidad cero!"],
    ],
    villainQuarter: [
      ["villain", "Impossible! My mind is perfect! PERFECT!", "¡Imposible! ¡Mi mente es perfecta! ¡PERFECTA!"],
    ],
    heroHalf: [
      [
        "villain",
        "Your weakness was in my first calculation, {you}.",
        "Tu debilidad estaba en mi primer cálculo, {you}.",
      ],
    ],
    mainEdge: [["villain", "All variables converge. I win.", "Todas las variables convergen. Gano yo."]],
  },
  "Citizen V": {
    villainHalf: [
      [
        "villain",
        "A fair hit. The crowd will still cheer for me.",
        "Buen golpe. El público me seguirá aclamando a mí.",
      ],
    ],
    villainQuarter: [["villain", "You are making a terrible mistake about me!", "¡Te equivocas por completo conmigo!"]],
    heroHalf: [["villain", "Surrender, {you}, and I will speak well of you.", "Ríndete, {you}, y hablaré bien de ti."]],
    mainEdge: [
      ["villain", "Victory is close, citizens! Stand with me!", "¡La victoria está cerca, ciudadanos! ¡Conmigo!"],
    ],
  },
  "Baron Zemo": {
    villainHalf: [
      [
        "villain",
        "You fight well. It will make a better story when I win.",
        "Luchas bien. Así mi victoria se contará mejor.",
      ],
    ],
    villainQuarter: [["villain", "A Zemo does not beg. A Zemo remembers.", "Un Zemo no suplica. Un Zemo recuerda."]],
    heroHalf: [["villain", "Doubt suits you, {you}.", "La duda te sienta bien, {you}."]],
    mainEdge: [["villain", "Every piece is where I put it.", "Cada pieza está donde yo la puse."]],
  },
};
