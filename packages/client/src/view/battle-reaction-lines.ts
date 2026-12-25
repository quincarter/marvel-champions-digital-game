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
    villainHalf: [["villain", "A scratch. There will not be another.", "Un rasguño. No habrá otro."]],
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
    mainEdge: [["villain", "Alas, {you}, the clock is on my side.", "Hélas, {you}, el reloj está de mi parte."]],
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
    villainHalf: [["villain", "The crowd will still cheer for me.", "El público me seguirá aclamando a mí."]],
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
  // The Rise of Red Skull.
  Crossbones: {
    villainHalf: [["villain", "Good. A little pain keeps me sharp.", "Bien. Un poco de dolor me mantiene alerta."]],
    villainQuarter: [
      ["villain", "I've been left for dead by better than you.", "Gente mejor que tú ya me dio por muerto."],
    ],
    heroHalf: [
      ["villain", "Don't fold yet, {you}. I'm enjoying this.", "No te rindas aún, {you}. Me lo estoy pasando bien."],
    ],
    mainEdge: [["villain", "Move it! Hydra pays on delivery.", "¡Moveos! Hydra paga a la entrega."]],
  },
  "Absorbing Man": {
    villainHalf: [
      ["villain", "A dent? In me? Know how rare that is?", "¿Una abolladura? ¿A mí? ¿Sabes lo raro que es eso?"],
    ],
    villainQuarter: [
      [
        "villain",
        "Come on, Creel, get up. You've been a mountain before.",
        "Vamos, Creel, arriba. Has sido una montaña.",
      ],
    ],
    heroHalf: [
      [
        "villain",
        "You're soft, {you}. I'm whatever I want to be.",
        "Qué poco aguante, {you}. Yo soy lo que quiera ser.",
      ],
    ],
    mainEdge: [
      ["villain", "Wear yourself out. All I gotta do is stand here.", "Tú cánsate. A mí me basta con quedarme aquí."],
    ],
  },
  Taskmaster: {
    villainHalf: [
      ["villain", "Interesting. I'm learning a lot from this.", "Interesante. Estoy aprendiendo mucho de esto."],
    ],
    villainQuarter: [
      ["villain", "I memorized every move you have! How?", "¡Me sé de memoria todos tus movimientos! ¿Cómo?"],
    ],
    heroHalf: [
      [
        "villain",
        "You drop your guard on the left, {you}. Everybody does.",
        "Bajas la guardia por la izquierda, {you}. Como todo el mundo.",
      ],
    ],
    mainEdge: [
      ["villain", "Class is nearly over, and you're failing.", "La clase está a punto de acabar, y vas a suspender."],
    ],
  },
  Zola: {
    villainHalf: [
      ["villain", "Fascinating. I must write down how that felt.", "Fascinante. Tengo que anotar lo que se siente."],
    ],
    villainQuarter: [
      ["villain", "This chassis is replaceable. My mind is not!", "Este chasis se puede reemplazar. ¡Mi mente no!"],
    ],
    heroHalf: [["villain", "Do try to stay in one piece, {you}.", "Procura seguir de una pieza, {you}."]],
    mainEdge: [["villain", "The experiment is going beautifully.", "El experimento va de maravilla."]],
  },
  "Red Skull": {
    villainHalf: [["villain", "Someone will pay dearly for this insult.", "Alguien pagará muy cara esta afrenta."]],
    villainQuarter: [
      ["villain", "Cut off a head, and two more take its place!", "¡Corta una cabeza y otras dos ocuparán su lugar!"],
    ],
    heroHalf: [
      ["villain", "Weakness, {you}. The world has no use for it.", "Debilidad, {you}. Al mundo no le sirve de nada."],
    ],
    mainEdge: [
      ["villain", "The world is about to learn to kneel.", "El mundo está a punto de aprender a arrodillarse."],
    ],
  },
  // Sinister Motives.
  Sandman: {
    villainHalf: [["villain", "Sand don't bruise, pal.", "A la arena no le salen moratones."]],
    villainQuarter: [["villain", "Can't... hold my shape...", "No puedo... mantener la forma..."]],
    heroHalf: [
      [
        "villain",
        "Sand gets everywhere, {you}. Even in your lungs.",
        "La arena se mete en todas partes, {you}. Hasta en los pulmones.",
      ],
    ],
    mainEdge: [["villain", "Tide's coming in, and I'm the beach.", "Sube la marea, y yo soy la playa."]],
  },
  Venom: {
    villainHalf: [["villain", "We felt that. We will remember it.", "Lo hemos notado. Lo recordaremos."]],
    villainQuarter: [["villain", "We are not finished! We are never finished!", "¡No hemos acabado! ¡Nunca acabamos!"]],
    heroHalf: [["villain", "You smell like fear, {you}. Delicious.", "Hueles a miedo, {you}. Delicioso."]],
    mainEdge: [["villain", "This city belongs to us. Say it.", "Esta ciudad es nuestra. Dilo."]],
  },
  Mysterio: {
    villainHalf: [
      ["villain", "Marvelous! The audience loves a struggle.", "¡Magnífico! Al público le encanta un poco de lucha."],
    ],
    villainQuarter: [
      ["villain", "Cut! Cut! This is not in the script!", "¡Corten! ¡Corten! ¡Esto no está en el guion!"],
    ],
    heroHalf: [
      ["villain", "Did that hurt, {you}? Are you sure it was real?", "¿Te ha dolido, {you}? ¿Seguro que era real?"],
    ],
    mainEdge: [["villain", "Hush! We are coming to my favorite part.", "¡Silencio! Se acerca mi parte favorita."]],
  },
  "Doctor Octopus": {
    villainHalf: [["villain", "A calculated loss. I have arms to spare.", "Una pérdida calculada. Me sobran brazos."]],
    villainQuarter: [
      ["villain", "Impossible! My intellect is superior to yours!", "¡Imposible! ¡Mi intelecto es superior al tuyo!"],
    ],
    heroHalf: [["villain", "Predictable, {you}. Painfully so.", "Previsible, {you}. Dolorosamente previsible."]],
    mainEdge: [["villain", "Every variable is falling into place.", "Cada variable va encajando en su sitio."]],
  },
  // Fear No Evil's Electro says these too: the two share a card name.
  Electro: {
    villainHalf: [["villain", "Ow! Fine. Turning up the voltage.", "¡Ay! Vale. Subo el voltaje."]],
    villainQuarter: [["villain", "I'm shorting out... no, no, no!", "Me estoy cortocircuitando... ¡no, no, no!"]],
    heroHalf: [["villain", "Shocked, {you}? You should be.", "¿Te ha dado calambre, {you}? Era la idea."]],
    mainEdge: [
      ["villain", "Feel that hum? We're almost at full power.", "¿Notas ese zumbido? Estamos casi a plena potencia."],
    ],
  },
  Hobgoblin: {
    villainHalf: [
      ["villain", "Watch the cape! Do you know what this costs?", "¡Cuidado con la capa! ¿Sabes lo que cuesta?"],
    ],
    villainQuarter: [["villain", "This job isn't worth dying for. Almost.", "Este trabajo no vale una vida. Casi."]],
    heroHalf: [["villain", "Trick or treat, {you}!", "¡Truco o trato, {you}!"]],
    mainEdge: [["villain", "Payday's coming. I can smell it.", "Se acerca el día de cobro. Ya lo huelo."]],
  },
  "Kraven the Hunter": {
    villainHalf: [["villain", "At last, prey with teeth.", "Por fin, una presa con dientes."]],
    villainQuarter: [
      ["villain", "A wounded lion is the most dangerous kind.", "No hay león más peligroso que el herido."],
    ],
    heroHalf: [["villain", "You are leaving a trail, {you}.", "Estás dejando un rastro, {you}."]],
    mainEdge: [["villain", "The trap is about to close.", "La trampa está a punto de cerrarse."]],
  },
  Scorpion: {
    villainHalf: [
      [
        "villain",
        "A scratch on the suit?! Somebody's paying for that!",
        "¿Un rasguño en el traje? ¡Alguien me lo va a pagar!",
      ],
    ],
    villainQuarter: [["villain", "Stay back! This tail still stings!", "¡Atrás! ¡Esta cola todavía pica!"]],
    heroHalf: [["villain", "Feeling the sting yet, {you}?", "¿Ya notas el aguijón, {you}?"]],
    mainEdge: [["villain", "Nowhere left to crawl. This is happening.", "No queda dónde esconderse. Esto va a pasar."]],
  },
  Vulture: {
    villainHalf: [["villain", "Show some respect for your elders!", "¡Un respeto a tus mayores!"]],
    villainQuarter: [
      [
        "villain",
        "My wings! Do you know how long these took to build?",
        "¡Mis alas! ¿Sabes cuánto me costó construirlas?",
      ],
    ],
    heroHalf: [["villain", "I can circle all night, {you}.", "Puedo dar vueltas toda la noche, {you}."]],
    mainEdge: [
      [
        "villain",
        "I only have to wait. Vultures are good at that.",
        "Solo tengo que esperar. A los buitres se nos da bien.",
      ],
    ],
  },
  "Venom Goblin": {
    villainHalf: [["villain", "Ha! It tickles us!", "¡Ja! ¡Nos hace cosquillas!"]],
    villainQuarter: [
      ["villain", "Osborns do not lose! We do not lose!", "¡Los Osborn no pierden! ¡Nosotros no perdemos!"],
    ],
    heroHalf: [
      [
        "villain",
        "Hold still, {you}. There is room for you in here.",
        "No te muevas, {you}. Aquí dentro hay sitio para ti.",
      ],
    ],
    mainEdge: [
      [
        "villain",
        "Can you hear the city? It is starting to sound like us.",
        "¿Oyes la ciudad? Empieza a sonar como nosotros.",
      ],
    ],
  },
  // Mutant Genesis
  Sabretooth: {
    villainHalf: [["villain", "Now that's more like it. I was gettin' bored.", "Esto ya es otra cosa. Me aburría."]],
    villainQuarter: [["villain", "You think a little blood slows me down?", "¿Crees que un poco de sangre me frena?"]],
    heroHalf: [["villain", "I can smell it on you, {you}. That's fear.", "Lo huelo en ti, {you}. Eso es miedo."]],
    mainEdge: [["villain", "Run if you want. I like it when they run.", "Corre si quieres. Me gusta que corran."]],
  },
  Sentinel: {
    villainHalf: [
      ["villain", "STRUCTURAL DAMAGE DETECTED. PURSUIT CONTINUES.", "DAÑO ESTRUCTURAL. LA PERSECUCIÓN CONTINÚA."],
    ],
    villainQuarter: [["villain", "SYSTEMS FAILING. OBJECTIVE UNCHANGED.", "FALLO DE SISTEMAS. OBJETIVO SIN CAMBIOS."]],
    heroHalf: [
      ["villain", "TARGET WEAKENED: {you}. ADVISE SURRENDER.", "OBJETIVO DEBILITADO: {you}. SE ACONSEJA RENDICIÓN."],
    ],
    mainEdge: [["villain", "OPERATION NEARING COMPLETION.", "OPERACIÓN A PUNTO DE COMPLETARSE."]],
  },
  "Master Mold": {
    villainHalf: [["villain", "THIS UNIT CAN BE REPAIRED. YOU CANNOT.", "ESTA UNIDAD SE PUEDE REPARAR. TÚ NO."]],
    villainQuarter: [["villain", "ERROR. THE CREATOR CANNOT BE UNMADE.", "ERROR. EL CREADOR NO PUEDE SER DESTRUIDO."]],
    heroHalf: [["villain", "ORGANIC FAILURE IMMINENT: {you}.", "FALLO ORGÁNICO INMINENTE: {you}."]],
    mainEdge: [["villain", "PRODUCTION TARGET WITHIN REACH.", "OBJETIVO DE PRODUCCIÓN AL ALCANCE."]],
  },
  Avalanche: {
    villainHalf: [
      ["villain", "Feel the ground move? That's my temper.", "¿Notas cómo se mueve el suelo? Es mi mal genio."],
    ],
    villainQuarter: [["villain", "If I go down, the roof comes with me!", "¡Si caigo yo, el techo cae conmigo!"]],
    heroHalf: [["villain", "Shaky on your feet, {you}?", "¿Te tiemblan las piernas, {you}?"]],
    mainEdge: [["villain", "One more tremor and it all comes down.", "Un temblor más y todo se viene abajo."]],
  },
  Blob: {
    villainHalf: [["villain", "Hey! That almost tickled!", "¡Eh! ¡Eso casi me ha hecho cosquillas!"]],
    villainQuarter: [["villain", "Nobody moves the Blob! Nobody!", "¡Nadie mueve a la Mole! ¡Nadie!"]],
    heroHalf: [
      ["villain", "Aw, is {you} gettin' tired? I could eat.", "Ay, ¿se cansa {you}? Pues a mí me ha entrado hambre."],
    ],
    mainEdge: [["villain", "We're winnin', and I ain't even budged!", "¡Vamos ganando, y ni me he movido!"]],
  },
  Pyro: {
    villainHalf: [["villain", "Careful, mate. Poke a fire and it spits.", "Cuidado. Si hurgas en el fuego, escupe."]],
    villainQuarter: [
      ["villain", "I'm not out yet! There's always a spark!", "¡Aún no me he apagado! ¡Siempre queda una chispa!"],
    ],
    heroHalf: [["villain", "Feeling the heat, {you}?", "¿Notas el calor, {you}?"]],
    mainEdge: [["villain", "What a blaze this is going to make.", "Menuda hoguera va a salir de aquí."]],
  },
  Toad: {
    villainHalf: [["villain", "Ow! That's going to leave a mark!", "¡Ay! ¡Eso va a dejar marca!"]],
    villainQuarter: [
      ["villain", "Don't you dare laugh at me! Nobody laughs!", "¡Ni se te ocurra reírte de mí! ¡Que nadie se ría!"],
    ],
    heroHalf: [["villain", "Not so high and mighty now, are you, {you}?", "Ya no te das tantos aires, ¿eh, {you}?"]],
    mainEdge: [["villain", "Ha! Who's the loser now?", "¡Ja! ¿Quién va a perder ahora?"]],
  },
  Magneto: {
    villainHalf: [["villain", "I have survived far worse than you.", "He sobrevivido a cosas mucho peores que tú."]],
    villainQuarter: [
      ["villain", "I will not bend. Metal bends. I do not.", "No me doblego. El metal se dobla. Yo no."],
    ],
    heroHalf: [
      ["villain", "Stand down, {you}. I take no joy in this.", "Desiste, {you}. Esto no me produce ningún placer."],
    ],
    mainEdge: [
      ["villain", "The world is about to learn its place.", "El mundo está a punto de aprender cuál es su sitio."],
    ],
  },
  // NeXt Evolution
  Arclight: {
    villainHalf: [["villain", "Finally, somebody worth hitting.", "Por fin alguien a quien vale la pena pegar."]],
    villainQuarter: [["villain", "I'm still on my feet. That's your problem.", "Sigo en pie. Ese es tu problema."]],
    heroHalf: [["villain", "Hear your bones hum, {you}?", "¿Oyes cómo te zumban los huesos, {you}?"]],
    mainEdge: [["villain", "Brace yourself. Here comes the big one.", "Agárrate. Ahora viene la gorda."]],
  },
  Blockbuster: {
    villainHalf: [["villain", "A dent. I've had bigger dents.", "Una abolladura. Las he tenido mayores."]],
    villainQuarter: [["villain", "I don't fall! Things fall on me!", "¡Yo no caigo! ¡Las cosas me caen encima!"]],
    heroHalf: [["villain", "Break already, {you}!", "¡Rómpete de una vez, {you}!"]],
    mainEdge: [["villain", "Nearly through. Nothing left but rubble.", "Casi estamos. Solo quedarán escombros."]],
  },
  Chimera: {
    villainHalf: [["villain", "My dragons have teeth, sweetheart. Look.", "Mis dragones tienen dientes, cielo. Mira."]],
    villainQuarter: [["villain", "Wound me and the beasts get angry!", "¡Hiéreme y las bestias se enfadan!"]],
    heroHalf: [["villain", "The dragon smells weakness, {you}.", "El dragón huele la debilidad, {you}."]],
    mainEdge: [["villain", "All that treasure, almost in my claws.", "Tanto tesoro, casi en mis garras."]],
  },
  Greycrow: {
    villainHalf: [["villain", "That stings. Won't spoil my aim.", "Eso escuece. No me estropeará la puntería."]],
    villainQuarter: [
      ["villain", "I've walked away from worse. Always do.", "He salido vivo de cosas peores. Siempre salgo."],
    ],
    heroHalf: [["villain", "Nothing personal, {you}. It's a job.", "No es nada personal, {you}. Es trabajo."]],
    mainEdge: [["villain", "Job's about done. Shame about you.", "El trabajo está casi hecho. Una pena lo tuyo."]],
  },
  Harpoon: {
    villainHalf: [["villain", "Pain sharpens the hunter.", "El dolor afila al cazador."]],
    villainQuarter: [["villain", "A hunter does not die in a trap!", "¡Un cazador no muere en una trampa!"]],
    heroHalf: [["villain", "You leave a trail, {you}. I follow trails.", "Dejas un rastro, {you}. Yo sigo rastros."]],
    mainEdge: [["villain", "The hunt is nearly over.", "La caza casi ha terminado."]],
  },
  Riptide: {
    villainHalf: [
      ["villain", "Lost my rhythm. Give me one more spin.", "He perdido el ritmo. Una vuelta más y listo."],
    ],
    villainQuarter: [
      ["villain", "Faster! I only have to spin faster!", "¡Más rápido! ¡Solo tengo que girar más rápido!"],
    ],
    heroHalf: [["villain", "Dizzy, {you}? I never am.", "¿Te mareas, {you}? Yo nunca."]],
    mainEdge: [["villain", "Round and round, and down you go.", "Vueltas y más vueltas, y al suelo."]],
  },
  Vertigo: {
    villainHalf: [["villain", "How are you still keeping your balance?", "¿Cómo has logrado mantener el equilibrio?"]],
    villainQuarter: [
      ["villain", "No... the world spins for you, not for me!", "No... ¡el mundo da vueltas para ti, no para mí!"],
    ],
    heroHalf: [["villain", "Do lie down, {you}. The floor is lovely.", "Túmbate, {you}. El suelo es una maravilla."]],
    mainEdge: [["villain", "Everything is tilting my way.", "Todo se inclina a mi favor."]],
  },
  Juggernaut: {
    villainHalf: [["villain", "There goes the paint! Now I'm movin'!", "¡Adiós a la pintura! ¡Ahora sí que arranco!"]],
    villainQuarter: [
      ["villain", "Can't stop! Won't stop! I'm the Juggernaut!", "¡No puedo parar! ¡No voy a parar! ¡Soy Juggernaut!"],
    ],
    heroHalf: [["villain", "You're a speed bump, {you}!", "¡Eres un bache en mi camino, {you}!"]],
    mainEdge: [["villain", "Here I come, and there goes the wall!", "¡Allá voy, y adiós a la pared!"]],
  },
  "Mister Sinister": {
    villainHalf: [
      ["villain", "Fascinating. Do bleed on the slide, please.", "Fascinante. Si sangras, que sea en el portaobjetos."],
    ],
    villainQuarter: [["villain", "This body is a draft. I have others.", "Este cuerpo es un borrador. Tengo más."]],
    heroHalf: [
      [
        "villain",
        "Such fragile genes, {you}. I could fix that.",
        "Qué genes tan frágiles, {you}. Yo podría arreglarlo.",
      ],
    ],
    mainEdge: [["villain", "The experiment is all but complete.", "El experimento está prácticamente terminado."]],
  },
  Stryfe: {
    villainHalf: [["villain", "A mark on this armor? Unthinkable.", "¿Una marca en esta armadura? Inconcebible."]],
    villainQuarter: [
      ["villain", "I am the Chaos-Bringer! I do not lose!", "¡Soy el Portador del Caos! ¡Yo no pierdo!"],
    ],
    heroHalf: [["villain", "Your mind is cracking, {you}. I can hear it.", "Tu mente se resquebraja, {you}. Lo oigo."]],
    mainEdge: [["villain", "The future is mine, and it starts here.", "El futuro es mío, y empieza aquí."]],
  },
  // Fear No Evil.
  Hammerhead: {
    villainHalf: [
      [
        "villain",
        "That was a knock at the door, {you}. I go through doors.",
        "Eso ha sido llamar a la puerta, {you}. Yo las atravieso.",
      ],
    ],
    villainQuarter: [["villain", "So my ears are ringin'. So what?", "Me zumban los oídos. ¿Y qué?"]],
    heroHalf: [
      ["villain", "Go on, sit down a minute. Nobody'll laugh.", "Anda, siéntate un rato. Nadie se va a reír."],
    ],
    mainEdge: [["villain", "The boss is gonna love this.", "Al jefe le va a encantar esto."]],
  },
  Bullseye: {
    villainHalf: [
      ["villain", "Ha! Finally, something worth aiming at.", "¡Ja! Por fin algo a lo que merece la pena apuntar."],
    ],
    villainQuarter: [["villain", "I don't miss. I don't miss!", "Yo no fallo. ¡Yo no fallo!"]],
    heroHalf: [["villain", "Hold that pose, {you}. It's perfect.", "No cambies de postura, {you}. Es perfecta."]],
    mainEdge: [
      ["villain", "Almost lined up. Nobody breathe.", "Ya casi lo tengo en el punto de mira. Que nadie respire."],
    ],
  },
  "Purple Man": {
    villainHalf: [["villain", "Stop that. Did you hear me? I said stop.", "Para. ¿Me has oído? He dicho que pares."]],
    villainQuarter: [
      [
        "villain",
        "Why aren't you listening? Everyone listens!",
        "¿Por qué no me haces caso? ¡Todo el mundo me hace caso!",
      ],
    ],
    heroHalf: [["villain", "You look tired, {you}. Lie down. Go on.", "Se te ve con sueño, {you}. Túmbate. Vamos."]],
    mainEdge: [
      [
        "villain",
        "Such a well-behaved city. All it needed was a kind word.",
        "Qué ciudad tan obediente. Solo hacía falta una palabra amable.",
      ],
    ],
  },
  "Bloody Mary": {
    villainHalf: [["villain", "That one was for her. This one's all mine.", "Ese era para ella. Este es todo mío."]],
    villainQuarter: [
      [
        "villain",
        "It's getting crowded in here. Somebody has to leave.",
        "Aquí dentro ya somos demasiadas. Alguien tiene que irse.",
      ],
    ],
    heroHalf: [
      ["villain", "Poor {you}. One of us almost feels bad.", "Pobre {you}. A una de nosotras casi le da pena."],
    ],
    mainEdge: [["villain", "Shh. We're nearly there. All of us.", "Chis. Ya casi estamos. Todas."]],
  },
  Kingpin: {
    villainHalf: [["villain", "This was a very expensive suit.", "Este traje era carísimo."]],
    villainQuarter: [
      ["villain", "I have crawled out of worse gutters than this!", "¡He salido de cloacas peores que esta!"],
    ],
    heroHalf: [
      [
        "villain",
        "Do you know how much a grave costs in this city, {you}? I set the price.",
        "¿Sabes cuánto cuesta una tumba en esta ciudad, {you}? El precio lo pongo yo.",
      ],
    ],
    mainEdge: [
      [
        "villain",
        "Patience. Everything in this city is mine in the end.",
        "Paciencia. En esta ciudad, al final, todo es mío.",
      ],
    ],
  },
  // Shadowland.
  Archpriestess: {
    villainHalf: [["villain", "Pain is only another prayer.", "El dolor no es más que otra plegaria."]],
    villainQuarter: [["villain", "The Beast will not let me fall!", "¡La Bestia no me dejará caer!"]],
    heroHalf: [["villain", "Kneel, {you}. It hurts less from there.", "Arrodíllate, {you}. Desde ahí duele menos."]],
    mainEdge: [["villain", "The last verse. Listen closely.", "El último verso. Escucha bien."]],
  },
  Daredevil: {
    villainHalf: [
      [
        "villain",
        "Your heartbeat changed. You thought that would stop me.",
        "Te ha cambiado el pulso. Creías que eso me detendría.",
      ],
    ],
    villainQuarter: [["villain", "I'm not done with this city!", "¡No he acabado con esta ciudad!"]],
    heroHalf: [
      [
        "villain",
        "You're favoring your left side, {you}. I can hear it.",
        "Proteges el lado izquierdo, {you}. Lo oigo.",
      ],
    ],
    mainEdge: [
      [
        "villain",
        "Hell's Kitchen will be quiet soon. I made sure of it.",
        "La Cocina del Infierno pronto quedará en silencio. Me he asegurado.",
      ],
    ],
  },
  Elektra: {
    villainHalf: [["villain", "Better. I was starting to get bored.", "Mejor. Empezaba a aburrirme."]],
    villainQuarter: [["villain", "I have died before. It didn't take.", "Ya me he muerto otras veces. No cuajó."]],
    heroHalf: [
      [
        "villain",
        "Your guard is slow, {you}. Your teacher should be ashamed.",
        "Tu guardia es lenta, {you}. Qué vergüenza para quien te enseñó.",
      ],
    ],
    mainEdge: [
      ["villain", "It is nearly finished. You won't even hear the end.", "Ya casi está. El final ni lo oirás."],
    ],
  },
  Gorgon: {
    villainHalf: [["villain", "Look at me, {you}. Do not turn away now.", "Mírame, {you}. No apartes la vista ahora."]],
    villainQuarter: [["villain", "No! I am more than any of you!", "¡No! ¡Soy más de lo que nadie será jamás!"]],
    heroHalf: [
      ["villain", "You keep looking away, {you}. Sensible.", "Sigues apartando la mirada, {you}. Muy sensato."],
    ],
    mainEdge: [
      [
        "villain",
        "Hold still. Stone has all the time in the world.",
        "No te muevas. La piedra tiene todo el tiempo del mundo.",
      ],
    ],
  },
  "Lady Bullseye": {
    villainHalf: [["villain", "Lucky. I don't believe in luck.", "Qué suerte. Yo no creo en la suerte."]],
    villainQuarter: [
      ["villain", "I will not be beaten by an amateur!", "¡No voy a perder contra alguien que está empezando!"],
    ],
    heroHalf: [
      ["villain", "Every scar is a lesson, {you}. Take notes.", "Cada cicatriz es una lección, {you}. Toma nota."],
    ],
    mainEdge: [["villain", "Everything is where I want it. Including you.", "Todo está donde yo quiero. Tú también."]],
  },
  "White Tiger": {
    villainHalf: [["villain", "That only made the tiger angry.", "Con eso solo has enfadado al tigre."]],
    villainQuarter: [["villain", "The amulets won't let me stop!", "¡Los amuletos no me dejan parar!"]],
    heroHalf: [
      [
        "villain",
        "Stay down, {you}. Please. I can't hold it back.",
        "No te levantes, {you}. Por favor. No puedo contenerlo.",
      ],
    ],
    mainEdge: [["villain", "Do you hear it purring? It knows.", "¿Lo oyes ronronear? Lo sabe."]],
  },
  "Shifting Corridors": {
    heroHalf: [
      [
        "villain",
        "Left. Or was it right, {you}? Left, then.",
        "A la izquierda. ¿O era a la derecha, {you}? A la izquierda, pues.",
      ],
    ],
    mainEdge: [["villain", "Every door you pass forgets you.", "Cada puerta que cruzas te olvida."]],
  },
  Krahllak: {
    villainHalf: [
      [
        "villain",
        "A shadow can be cut. The dark is still here.",
        "Una sombra se puede cortar. La oscuridad sigue aquí.",
      ],
    ],
    villainQuarter: [
      [
        "villain",
        "I was old when your gods were afraid of the night!",
        "¡Yo ya era viejo cuando tus dioses temían a la noche!",
      ],
    ],
    heroHalf: [["villain", "Something in you is opening, {you}. Let it.", "Algo se abre dentro de ti, {you}. Déjalo."]],
    mainEdge: [["villain", "Can you smell it? The flower is in bloom.", "¿Lo hueles? La flor se ha abierto."]],
  },
  // MojoMania.
  MaGog: {
    villainHalf: [["villain", "MaGog hurt? MaGog LIKE hurt!", "¿MaGog herido? ¡A MaGog le GUSTA!"]],
    villainQuarter: [
      ["villain", "Crowd go quiet. MaGog not like quiet!", "Público callado. ¡A MaGog no gustar silencio!"],
    ],
    heroHalf: [["villain", "Little {you} wobble! Funny!", "¡{you} se tambalea! ¡Gracioso!"]],
    mainEdge: [["villain", "Crowd scream for MaGog! LOUDER!", "¡Público gritar por MaGog! ¡MÁS FUERTE!"]],
  },
  Spiral: {
    villainHalf: [
      ["villain", "Careful. I still have five good arms.", "Cuidado. Todavía me quedan cinco brazos buenos."],
    ],
    villainQuarter: [
      ["villain", "The dance does not end until I say it does!", "¡El baile no acaba hasta que yo lo diga!"],
    ],
    heroHalf: [["villain", "You missed a step, {you}. I never do.", "Has perdido el paso, {you}. Yo, nunca."]],
    mainEdge: [["villain", "Three, two, one. And we turn.", "Tres, dos, uno. Y giramos."]],
  },
  Mojo: {
    villainHalf: [["villain", "Ow! Tell me we got that on camera.", "¡Ay! Decidme que eso lo hemos grabado."]],
    villainQuarter: [
      [
        "villain",
        "Cut the feed! Cut the feed! Nobody sees me like this!",
        "¡Cortad la emisión! ¡Cortadla! ¡Que nadie me vea así!",
      ],
    ],
    heroHalf: [
      [
        "villain",
        "Oh, suffer a little more to the left, {you}. Gorgeous.",
        "Oh, sufre un poquito más a la izquierda, {you}. Divino.",
      ],
    ],
    mainEdge: [
      [
        "villain",
        "The ratings! Look at the ratings! Don't you dare change the channel!",
        "¡La audiencia! ¡Mirad qué audiencia! ¡Ni se te ocurra cambiar de canal!",
      ],
    ],
  },
};
