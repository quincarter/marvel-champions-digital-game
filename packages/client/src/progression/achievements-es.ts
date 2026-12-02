/**
 * The achievements' Spanish names and descriptions, keyed by achievement id, with an English fallback.
 *
 * Fixed achievements have a row in `FIXED_ES`. The generated families (a hero, a villain, a box, a campaign, a pair of
 * heroes) are worded from templates over the proper names they hold, and those names come from the Spanish card data
 * (`view/card-names.ts`, `view/card-text.ts`) and the `unlock.name.*` product names, never from a table kept here.
 * Titles of songs and stories stay English. A pack's own achievements are the pack's text and are not translated.
 *
 * Read through `achievementTextIn`, wherever a name shows: the popup, the Trophy Room, the Extras hints.
 */
import type { CardLanguage } from "../art/card-language.js";
import { CARDS_BY_ID } from "../content/pool.js";
import { localizedNameOf, cardNamesReady } from "../view/card-names.js";
import { cardTextReady, localizedFaceOf } from "../view/card-text.js";
import { SET_NAMES_ES } from "../content/set-names-es.js";
import { unlockNameIn } from "./unlock-names.js";

/** What the translators need of a definition (`AchievementDef` has all of it). */
export interface AchievementTextSource {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly pack?: unknown;
}

export interface AchievementText {
  readonly name: string;
  readonly description: string;
}

/** `[name, description]` for each fixed achievement. */
const FIXED_ES: Readonly<Record<string, readonly [string, string]>> = {
  "wins-1": ["Primera sangre", "Gana tu primera partida."],
  "wins-5": ["Le vas cogiendo el truco", "Gana 5 partidas."],
  "wins-10": ["Dos dígitos", "Gana 10 partidas."],
  "wins-25": ["Héroe habitual", "Gana 25 partidas."],
  "wins-50": ["Cincuenta formas de ganar", "Gana 50 partidas."],
  "wins-100": ["Centurión de la justicia", "Gana 100 partidas."],
  "wins-250": ["¿Queda alguien a quien pegar?", "Gana 250 partidas."],
  "first-expert": ["Modo difícil, desbloqueado", "Gana una partida en Experto."],
  "first-heroic": ["Subido hasta el once", "Gana una partida Heroica."],
  "feat-fast-win": ["Listo en sesenta segundos", "Gana en la ronda 1 o 2."],
  "feat-how-to-play": [
    "Estudiando como el Doctor Extraño",
    "Termina todo Aprende a jugar: las cinco lecciones básicas y la prueba de cada aspecto.",
  ],
  "iron-man-thanos": ["Te quiero 3000", "Asesta el golpe final a Thanos como Iron Man."],
  "feat-four-players": ["Demasiados cocineros", "Gana una partida de cuatro jugadores."],
  "feat-one-hit-point": ["Por los pelos", "Gana con un héroe con exactamente 1 punto de vida."],
  "feat-no-allies": ["Yo trabajo solo", "Gana sin jugar ni un solo aliado."],
  "deck-built": ["Montaje requerido", "Crea un mazo en el constructor de mazos y guárdalo."],
  "deck-played-built": ["A probarlo", "Reparte una partida con un mazo que hayas creado."],
  "deck-edited": [
    "Mark II",
    "Cambia un mazo que ya habías guardado y vuelve a guardarlo. (Toda armadura necesita un segundo borrador.)",
  ],
  "seats-1": ["Un solo artista", "Termina una partida con un asiento ocupado."],
  "seats-2": ["Dúo dinámico", "Termina una partida con dos asientos ocupados."],
  "seats-3": ["Tres son multitud", "Termina una partida con tres asientos ocupados."],
  "seats-4": ["¡Vengadores, reuníos!", "Termina una partida con los cuatro asientos ocupados."],
  "losses-10": ["Amante del castigo", "Pierde 10 partidas."],
  "losses-50": ["Saco de boxeo profesional", "Pierde 50 partidas."],
  "losses-100": ["Thanos te manda recuerdos", "Pierde 100 partidas."],
  "unlock-everything": [
    "Hay que correr antes de andar",
    "Activa «Desbloquear todo» en Opciones y sáltate la escalada. (Tony Stark)",
  ],
  "round-one-loss": ["Carrera de velocidad (en dirección contraria)", "Pierde en la ronda 1."],
  "defeated-25": ["Reaparición pendiente", "Que derroten a tus héroes 25 veces."],
  "defeated-100": ["Reaparición pendiente II: La reaparición", "Que derroten a tus héroes 100 veces."],
  "scheme-losses-10": ["Lee el ambiente", "Pierde 10 veces porque se complete el plan principal."],
  "hulk-one-hit-point": ["Sobredosis de rayos gamma", "Gana con Hulk con 1 punto de vida."],
  "room-four-players": ["¡Reuníos!", "Gana una partida en una sala con cuatro jugadores."],
  "room-tag-team-10": ["Pareja de lucha", "Gana 10 partidas de sala con el mismo amigo."],
  "room-takeover-away": [
    "Nadie se queda atrás",
    "Gana una partida de sala tras ocupar el asiento de un jugador que se había ausentado.",
  ],
  "room-takeover-left": [
    "Yo me encargo",
    "Gana una partida de sala tras ocupar el asiento de un jugador que salió de la sala.",
  ],
  "room-chat-50": ["Hablando se entiende la gente", "Envía 50 mensajes de chat en partidas de sala."],
  "room-strict-5": ["Club de las reglas estrictas", "Gana 5 partidas de sala jugadas con reglas estrictas."],
  "together-avenge-me": ["¡Vengadme!", "Gana una partida después de que derroten a uno de tus héroes."],
  "together-upgrade-given": ["Es peligroso ir solo", "Juega una mejora sobre el héroe de otro jugador."],
  "together-oops": ["Ups, ese es tuyo", "Pon en juego un esbirro que luego ataque al héroe de otro jugador."],
  "together-get-behind-me": ["¡Detrás de mí!", "Anula una Perfidia revelada para otro jugador."],
  "together-human-shield": ["Escudo humano", "Defiende a otro jugador tres veces en una partida."],
  "together-combat-medic": ["Médico de campaña", "Cura 6 de Daño a los héroes de otros jugadores en una partida."],
  "together-alliance-paid": [
    "Juntemos los monederos",
    "Juega una carta que dos o más jugadores hayan pagado entre todos.",
  ],
  "together-kill-steal": ["Robo de presa", "Derrota a un esbirro que esté enfrentado con otro jugador."],
  "together-care-package": ["Paquete de ayuda", "Haz que otros jugadores roben 5 cartas en una partida."],
  "together-sticky-fingers": ["Dedos pegajosos", "Toma una carta del mazo o del descarte de otro jugador."],
  "together-friendly-fire": [
    "Fuego amigo",
    "Derrota un plan secundario cuyo Daño caiga sobre el héroe de un amigo que ya estaba bajo de vida.",
  ],
  "epic-finished": ["Gente de la vaina", "Termina una partida de Multijugador Épico."],
  "epic-loki-final-blow": [
    "Rompe la ilusión",
    "Sé la mesa que asesta el golpe final al Loki compartido en una partida de Multijugador Épico.",
  ],
  "epic-mangog-remote": [
    "Cazador de Mangog",
    "Derrota a Mangog con un ataque a distancia de otra mesa en una partida de Multijugador Épico.",
  ],
  "epic-door-remote": [
    "Tope de puerta",
    "Despeja una puerta con una intervención a distancia de otra mesa en una partida de Multijugador Épico.",
  ],
  "epic-three-tables": ["Cambio de mesas", "Gana una partida de Multijugador Épico con tres o más mesas en el grupo."],
  "competitive-both-sides": [
    "Elige bando",
    "Juega una partida de Civil War Competitivo en el bando del Registro y otra en el de la Resistencia.",
  ],
  "competitive-leader-down": ["Líder caído", "Derrota al líder enemigo en una partida de Civil War Competitivo."],
  "competitive-tie-break": ["Desempate", "Gana una partida de Civil War Competitivo que haya decidido el desempate."],
  "competitive-no-you-move": [
    "¡No, muévete tú!",
    "Consigue que el ataque del líder enemigo contra tu equipo pase al Capitán América en una partida de Civil War Competitivo.",
  ],
  "competitive-veteran": [
    "Veterano de Civil War",
    "Gana 5 partidas de Civil War Competitivo con cada uno de los cuatro líderes.",
  ],
  "watch-to-end": ["Asiento de primera fila", "Mira hasta el final la partida en directo de un amigo."],
  "host-10": ["Anfitrión de la noche de juegos", "Sé anfitrión de 10 partidas en línea terminadas."],
  "feat-full-health": ["Ni un rasguño", "Gana con uno de tus héroes con toda su vida."],
  "feat-over-printed-hp": [
    "Vida de sobra",
    "Gana con uno de tus héroes por encima de los puntos de vida impresos en su carta.",
  ],
  "feat-surrounded": ["Rodeado", "Ten a la vez 3 o más esbirros enfrentados con uno de tus héroes."],
  "feat-clean-sweep": ["Barrido limpio", "Gana sin esbirros en juego."],
  "feat-case-closed": ["Caso cerrado", "Gana sin planes secundarios en juego."],
  "feat-overkill-5": [
    "Sobreataque",
    "Inflige 5 o más de Daño por encima de lo que le quedaba a un enemigo en un solo golpe.",
  ],
  "feat-minions-8": ["Sediento de sangre", "Derrota a 8 o más esbirros en una partida."],
  "feat-trophy-case": ["Vitrina de trofeos", "Termina una partida con 3 o más cartas en la zona de victoria."],
  "chain-reaction": [
    "Reacción en cadena",
    "Revela 3 cartas de Encuentro seguidas, cada una con Oleada hacia la siguiente.",
  ],
  "feat-deck-reset-2": ["El mazo hace brrr", "Agota tu mazo y barájalo de nuevo dos veces en una partida."],
  "feat-stun-defeat": ["Para, tírate y golpea", "Aturde a un esbirro y derrótalo en el mismo turno."],
  "feat-pacifist": ["Pacifista", "Gana sin que tus héroes derroten a ni un solo esbirro."],
  "feat-big-spender": ["Derrochador", "Paga 6 o más recursos por una sola carta."],
  "feat-full-supports": ["Para más tarde", "Gana con 2 o más de tus apoyos conservando todos sus usos."],
  "feat-ally-final-blow": ["Matagigantes", "Gana con un aliado infligiendo el último Daño al Villano."],
  "feat-tough-as-nails": [
    "Duro como el acero",
    "Gana sin que ninguno de tus héroes baje de la mitad de sus puntos de vida.",
  ],
  "feat-villain-phase-win": ["A por mí, colega", "Gana durante la fase del Villano."],
  "feat-lucky-charm": [
    "Amuleto de la suerte",
    "Sufre 3 ataques seguidos en los que todas las cartas de Aumento estén en blanco.",
  ],
  "cursed-boosts": ["Maldito", "Que salgan contra ti 2 o más cartas de Aumento con 3 o más iconos en una partida."],
  "feat-own-obligation": ["Hoy no, vida", "Elimina del juego la Obligación de tu propio héroe."],
  "every-villain": ["Galería de villanos, cerrada", "Vence a todos los Villanos del juego."],
  "every-campaign": ["Maratón del multiverso", "Completa todas las campañas."],
  "campaign-gmw-balanced": [
    "La galaxia es injusta",
    "Completa la campaña Los más buscados de la galaxia con la regla de la casa Equilibrado.",
  ],
  "heroes-10": ["Diez capas", "Gana con 10 héroes distintos."],
  "heroes-25": ["Un armario lleno de capas", "Gana con 25 héroes distintos."],
  "heroes-all": ["Hazte con todos", "Gana con todos los héroes del juego."],
  "aspect-aggression": ["Puños primero", "Gana una partida con un mazo de Agresividad."],
  "aspect-justice": ["Orden en la sala", "Gana una partida con un mazo de Justicia."],
  "aspect-leadership": ["Líder nato", "Gana una partida con un mazo de Liderazgo."],
  "aspect-protection": ["Escudo en alto", "Gana una partida con un mazo de Protección."],
  "ultron-drone": ["Zumbido de dron", "Gana una partida contra Ultron."],
  "doppelganger-all": ["Sala de espejos", "Consigue todos los trofeos de Doble imagen."],
  "archenemy-all": ["Cuentas saldadas", "Consigue todos los demás trofeos de Archienemigo."],
  "teamup-first-card": ["Mejor juntos", "Juega tu primera carta de Team-Up (se cuenta al terminar la partida)."],
  "mods-install-1": ["Servicio al fan", "Instala tu primer mod desde la tienda de mods."],
  "mods-install-5": ["Acaparador de cómics", "Instala 5 mods."],
  "mods-install-10": ["Todo el cajón de números atrasados", "Instala 10 mods."],
  "mods-install-every-kind": [
    "Uno de cada, por favor",
    "Instala un mod de cada tipo: héroe, escenario, conjunto modular, campaña, ilustración y regla de la casa.",
  ],
  "mods-play-hero": ["Estrella invitada", "Termina una partida con un héroe de la comunidad en la mesa."],
  "mods-win-hero": ["Favorito de los fans", "Gana una partida con un héroe de la comunidad."],
  "mods-win-villain": ["El nuevo en la galería de villanos", "Vence al Villano de un escenario de la comunidad."],
  "mods-win-hero-vs-villain": [
    "Solo reparto original",
    "Gana con un héroe de la comunidad contra el Villano de un escenario de la comunidad.",
  ],
  "mods-win-campaign": ["Fan fiction, canon", "Gana una campaña de la comunidad."],
  "mods-two-heroes": ["Evento cruzado", "Termina una partida con dos héroes de la comunidad en la mesa."],
  "mods-house-rule": ["Rigen las reglas de la casa", "Termina una partida con una regla de la casa activada."],
  "mods-lost-traits-win": ["Perdido y encontrado", "Gana una partida con la regla de la casa Rasgos perdidos."],
  "mods-expert-win": [
    "Modo difícil, modo mod",
    "Gana en Experto con un héroe de la comunidad, o contra un escenario de la comunidad.",
  ],
  "mods-wins-5": [
    "Escuadrón mod",
    "Gana 5 partidas con contenido de la comunidad: un héroe de la comunidad o un escenario de la comunidad.",
  ],
  "mods-heroes-3": ["Plantilla ampliada", "Gana con 3 héroes distintos de la comunidad."],
};

/** The Spanish names of the team-up trophies, by slug (`team-up-trophies.ts`). */
const TEAMUP_NAME_ES: Readonly<Record<string, string>> = {
  "angel-psylocke": "Alas y cuchillas",
  "ant-man-wasp": "Charla pequeña",
  "black-panther-shuri-black-panther-t-challa": "Dos panteras, un trono",
  "black-widow-winter-soldier": "Novios de la Guerra Fría",
  "cable-deadpool": "Los peores compañeros de piso de cualquier línea temporal",
  "captain-america-winter-soldier": "Hasta el final del camino",
  "cindy-moon-peter-parker": "Picados por la misma araña",
  "colossus-shadowcat": "A través de las paredes, de dos maneras",
  "colossus-wolverine": "Bola rápida especial",
  "cyclops-phoenix": "Vacaciones de los Summers",
  "daredevil-echo": "Patrulla de Hell's Kitchen",
  "gambit-rogue": "Manos quietas, chère",
  "gamora-nebula": "Hermanas, con el tiempo",
  "groot-rocket-raccoon": "Somos Groot",
  "gwen-stacy-miles-morales": "Tierras distintas, misma telaraña",
  "hercules-thor": "El Olimpo se encuentra con Asgard",
  "iron-man-war-machine": "Dos armaduras, una cuenta",
  "jubilee-wolverine": "La rata de centro comercial y el viejo",
  "maria-hill-nick-fury": "Montaje del director",
  "phoenix-storm": "Noche de chicas de nivel Omega",
  "quicksilver-scarlet-witch": "Problemas de gemelos",
};

const ARCHENEMY_NAME_ES: Readonly<Record<string, string>> = {
  "archenemy-01001a": "A tierra, señor Osborn",
  "archenemy-01040a": "Una derrota sonora",
  "archenemy-01029a": "¿Has probado a apagarlo y encenderlo?",
  "archenemy-08001a": "Ajustando cuentas",
  "archenemy-54001a": "Bucky rompe huesos",
  "archenemy-18001a": "Rivalidad entre hermanas",
  "archenemy-19001a": "El Destructor cumple",
  "archenemy-06001a": "Pide ayuda",
  "archenemy-03001a": "Heil no",
  "archenemy-35001a": "Snikt pasa",
  "archenemy-40001a": "Que entren los clones",
  "archenemy-60001a": "La cocina está cerrada, Fisk",
};

/** The hero catchphrases that name the "played" trophies, by the identity's card id. */
const PLAYED_ES: Readonly<Record<string, string>> = {
  "played-01001a": "«Un gran poder conlleva una gran responsabilidad»",
  "played-01010a": "«Más alto, más lejos, más rápido»",
  "played-01019a": "«¡Protesto!»",
  "played-01029a": "«Yo soy Iron Man»",
  "played-01040a": "«¡Wakanda para siempre!»",
  "played-03001a": "«Puedo seguir así todo el día»",
  "played-05001a": "«¡Embiggen!»",
  "played-06001a": "«¡Otra!»",
  "played-08001a": "«Tengo rojo en mi libro de cuentas»",
  "played-09001a": "«Dormammu, vengo a negociar»",
  "played-10001a": "«¡Hulk aplasta!»",
  "played-04001a": "«Nunca fallo»",
  "played-04031a": "«¡Descarga de veneno!»",
  "played-12001a": "«¿Es muy tarde para cambiar el nombre?»",
  "played-13001a": "«¡Hora de picar!»",
  "played-14001a": "«¿No lo esperabas?»",
  "played-15001a": "«La magia del caos me obedece»",
  "played-16001a": "«Yo soy Groot»",
  "played-16029a": "«No hay nada como yo, salvo yo»",
  "played-17001a": "«Star-Lord, forajido legendario»",
  "played-18001a": "«La mujer más letal de la galaxia»",
  "played-19001a": "«Nada me pasa por encima de la cabeza»",
  "played-20001a": "«Somos Venom»",
  "played-21001a": "«Luz pura, poder puro»",
  "played-21031a": "«La Gema del Alma me guía»",
  "played-22001a": "«Solo quería una hermana»",
  "played-23001a": "«Artillería pesada, abran paso»",
  "played-26001a": "«Una cosa no es hermosa por durar»",
  "played-25001a": "«El Valhalla puede esperar»",
  "played-27001a": "«No todos pueden ser Spider-Man»",
  "played-27030a": "«Cualquiera puede llevar la máscara»",
  "played-28001a": "«Cuerpo Nova, presentándose»",
  "played-29001a": "«Una genio, no una ayudante»",
  "played-30001a": "«¡Eso es todo, amigos!»",
  "played-31001a": "«Sincronización completa»",
  "played-32001a": "«¡Bola rápida especial!»",
  "played-32030a": "«Las paredes son solo sugerencias»",
  "played-33001a": "«¡A mí, mis X-Men!»",
  "played-34001a": "«Soy el fuego y la vida encarnados»",
  "played-35001a": "«Soy el mejor en lo que hago»",
  "played-36001a": "«¿Sabes qué le pasa a un sapo cuando le cae un rayo?»",
  "played-37001a": "«El cajún furioso reparte las cartas»",
  "played-38001a": "«Cariño, no quieres tocarme»",
  "played-40001a": "«No volví en el tiempo para perder»",
  "played-40037a": "«Qué suerte la mía»",
  "played-41001a": "«Conoce mi cuchillo psíquico»",
  "played-42001a": "«Alas de arcángel»",
  "played-43001a": "«Garras fuera»",
  "played-44001a": "«¡Máximo esfuerzo!»",
  "played-45001a": "«Vine del futuro para detener esto»",
  "played-45030a": "«Bienvenido al Limbo»",
  "played-46001a": "«Enfría esos ánimos»",
  "played-47001a": "«¡Hora de los fuegos artificiales!»",
  "played-48001a": "«¡Bamf!»",
  "played-49001a": "«Magneto tenía razón»",
  "played-50001a": "«Agentes, informen»",
  "played-50034a": "«La Iniciativa Vengadores»",
  "played-51001a": "«¿¡Qué son esas!?»",
  "played-52001a": "«Sentido arácnido, por dos»",
  "played-53001a": "«A tu izquierda»",
  "played-54001a": "«Hasta el final del camino»",
  "played-56001a": "«Gata equivocada»",
  "played-56029a": "«Kree, Skrull y todo héroe»",
  "played-58001a": "«¡Luces, cámara, acción iónica!»",
  "played-59001a": "«¡Ha llegado el Príncipe del Poder!»",
  "played-60001a": "«El hombre sin miedo»",
  "played-60037a": "«Veo lo que vas a hacer»",
  "played-61001a": "«Alias Investigaciones»",
  "played-62001a": "«¡Santa Navidad!»",
  "played-63001a": "«Instinto asesino»",
  "played-64001a": "«Soy el inmortal Puño de Hierro»",
};

/** English name -> Spanish name, from the Spanish card data (names and text tables). Cached once both are loaded. */
let reverse: { readonly lang: CardLanguage; readonly map: ReadonlyMap<string, string> } | null = null;

function reverseNames(lang: CardLanguage): ReadonlyMap<string, string> {
  if (reverse?.lang === lang) return reverse.map;
  const map = new Map<string, string>();
  for (const card of CARDS_BY_ID.values()) {
    const id = card.id as string;
    const local = localizedNameOf(id, lang) ?? localizedFaceOf(id, lang)?.n;
    if (local && !map.has(card.name)) map.set(card.name, local);
  }
  // A half-loaded table would cache gaps for good: keep it only once both are in.
  if (cardNamesReady(lang) && cardTextReady(lang)) reverse = { lang, map };
  return map;
}

/** "Spider-Man (Peter Parker)" in `lang`: the head by card name, the qualifier by card name where it has one. */
function labelIn(english: string, lang: CardLanguage): string {
  const names = reverseNames(lang);
  const direct = names.get(english);
  if (direct) return direct;
  const match = /^(.*?) \((.+)\)$/.exec(english);
  if (!match) return english;
  const head = names.get(match[1]!) ?? match[1]!;
  const tail = names.get(match[2]!) ?? (lang === "es" ? SET_NAMES_ES[match[2]!] : undefined) ?? match[2]!;
  return `${head} (${tail})`;
}

type Template = (m: RegExpExecArray, source: AchievementTextSource, lang: CardLanguage) => AchievementText;

/** Generated families: an id prefix, the English description they are read from, and the Spanish wording. */
const TEMPLATES: readonly { readonly prefix: string; readonly read: RegExp; readonly say: Template }[] = [
  {
    prefix: "beat-",
    read: /^Beat (.+)\.$/,
    say: (m, _s, lang) => {
      const villain = labelIn(m[1]!, lang);
      return { name: `Cae ${villain}`, description: `Vence a ${villain}.` };
    },
  },
  {
    prefix: "hero-",
    read: /^Win a game with (.+)\.$/,
    say: (m, _s, lang) => {
      const hero = labelIn(m[1]!, lang);
      return { name: `Con el traje puesto: ${hero}`, description: `Gana una partida con ${hero}.` };
    },
  },
  {
    prefix: "played-",
    read: /^Play a game as (.+), win or lose\.$/,
    say: (m, s, lang) => ({
      name: PLAYED_ES[s.id] ?? s.name,
      description: `Juega una partida como ${labelIn(m[1]!, lang)}, ganes o pierdas.`,
    }),
  },
  {
    prefix: "doppelganger-",
    read: /^Beat the villain (.+) with the hero .+ seated\.$/,
    say: (m, _s, lang) => {
      const who = labelIn(m[1]!, lang);
      return {
        name: `Doble imagen: ${who}`,
        description: `Vence al Villano ${who} con el héroe ${who} en la mesa.`,
      };
    },
  },
  {
    prefix: "archenemy-",
    read: /^Beat (.+) with (.+) seated\.$/,
    say: (m, s, lang) => ({
      name: ARCHENEMY_NAME_ES[s.id] ?? s.name,
      description: `Vence a ${labelIn(m[1]!.replace(/^the /i, ""), lang)} con ${labelIn(m[2]!, lang)} en la mesa.`,
    }),
  },
  {
    prefix: "box-villains-",
    read: /^Beat every villain in (.+)\.$/,
    say: (m, _s, lang) => {
      const box = unlockNameIn(m[1]!, lang);
      return { name: `Caja completada: ${box}`, description: `Vence a todos los Villanos de ${box}.` };
    },
  },
  {
    prefix: "box-heroes-",
    read: /^Win with every hero of (.+)\.$/,
    say: (m, _s, lang) => {
      const box = unlockNameIn(m[1]!, lang);
      return { name: `Plantilla completa: ${box}`, description: `Gana con todos los héroes de ${box}.` };
    },
  },
  {
    prefix: "box-expert-",
    read: /^Win on Expert against every villain of (.+)\.$/,
    say: (m, _s, lang) => {
      const box = unlockNameIn(m[1]!, lang);
      return {
        name: `Testigo experto: ${box}`,
        description: `Gana en Experto contra todos los Villanos de ${box}.`,
      };
    },
  },
  {
    prefix: "campaign-expert-",
    read: /^Complete the (.+) campaign as an Expert Campaign\.$/,
    say: (m, _s, lang) => {
      const box = unlockNameIn(m[1]!, lang);
      return { name: `Sin piedad: ${box}`, description: `Completa la campaña ${box} como Campaña Experta.` };
    },
  },
  {
    prefix: "campaign-",
    read: /^Complete the (.+) campaign\.$/,
    say: (m, _s, lang) => {
      const box = unlockNameIn(m[1]!, lang);
      return { name: `Toda la saga: ${box}`, description: `Completa la campaña ${box}.` };
    },
  },
  {
    prefix: "feat-solo-finale-",
    read: /^Win solo against the finale of (.+) \((.+)\)\.$/,
    say: (m, _s, lang) => {
      const box = unlockNameIn(m[1]!, lang);
      return {
        name: `Lobo solitario: ${box}`,
        description: `Gana en solitario contra el final de ${box} (${labelIn(m[2]!, lang)}).`,
      };
    },
  },
  {
    prefix: "teamup-",
    read: /^Win a game with (.+) and (.+) seated together\. Opens their (art|side story) in Extras\.$/,
    say: (m, s, lang) => ({
      name: TEAMUP_NAME_ES[s.id.slice("teamup-".length)] ?? s.name,
      description: `Gana una partida con ${labelIn(m[1]!, lang)} y ${labelIn(m[2]!, lang)} en la mesa. Abre su ${
        m[3] === "art" ? "ilustración" : "historia aparte"
      } en Extras.`,
    }),
  },
  {
    prefix: "worthy-of-a-second-date",
    read: /^Win a game with (.+) and (.+) seated together\. Opens their (art|side story) in Extras\.$/,
    say: (m, _s, lang) => ({
      name: "¿Merece una segunda cita?",
      description: `Gana una partida con ${labelIn(m[1]!, lang)} y ${labelIn(m[2]!, lang)} en la mesa. Abre su ${
        m[3] === "art" ? "ilustración" : "historia aparte"
      } en Extras.`,
    }),
  },
];

/**
 * An achievement's name and description in `lang`, English where there is no Spanish (a pack's own achievements, an
 * entry the translators missed). Proper names inside it come from the Spanish card data once those tables are loaded
 * (`loadCardNames`, `loadCardText`); until then they read as printed.
 */
export function achievementTextIn(source: AchievementTextSource, lang: CardLanguage): AchievementText {
  const english = { name: source.name, description: source.description };
  if (lang === "en" || source.pack !== undefined) return english;
  const fixed = FIXED_ES[source.id];
  if (fixed) return { name: fixed[0], description: fixed[1] };
  for (const template of TEMPLATES) {
    if (!source.id.startsWith(template.prefix)) continue;
    const match = template.read.exec(source.description);
    if (match) return template.say(match, source, lang);
  }
  return english;
}

/** True when `achievementTextIn` has Spanish for the id (the coverage test reads this). */
export function hasSpanishAchievement(source: AchievementTextSource): boolean {
  const spanish = achievementTextIn(source, "es");
  return spanish.name !== source.name || spanish.description !== source.description;
}
