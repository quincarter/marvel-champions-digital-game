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
  // The Rise of Red Skull.
  Crossbones: {
    villainHalf: [["villain", "Good. A little pain keeps me sharp.", "Bien. Un poco de dolor me mantiene alerta."]],
    villainQuarter: [
      ["villain", "I've been left for dead by better than you.", "Gente mejor que tú ya me dio por muerto."],
    ],
    heroHalf: [
      ["villain", "Don't fold yet, {you}. I'm enjoying this.", "No te rindas aún, {you}. Me lo estoy pasando bien."],
    ],
    mainEdge: [
      ["villain", "Almost done here. Hydra pays on delivery.", "Esto está casi hecho. Hydra paga a la entrega."],
    ],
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
      [
        "villain",
        "Keep swinging. All I gotta do is stand here.",
        "Sigue dando golpes. A mí me basta con quedarme aquí.",
      ],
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
    mainEdge: [["villain", "The experiment is nearly complete.", "El experimento está casi completo."]],
  },
  "Red Skull": {
    villainHalf: [["villain", "You will pay dearly for this insult.", "Pagarás muy cara esta afrenta."]],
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
      ["villain", "A scratch on the suit?! You'll pay for that!", "¿Un rasguño en el traje? ¡Me las pagarás!"],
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
};
