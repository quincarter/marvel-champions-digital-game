/**
 * The Rise of Red Skull's "What's different in this mission" points (#1681): MC10 pp. 5, 7, 10, 12, 15 and 17, and the
 * scenarios' own cards.
 */
import type { DifferenceSentence, MissionDifference, MissionDifferences } from "./difference.js";

/** Issues #2 to #5: the weapons this run's log recorded in issue #1. */
const experimentalWeapons = (id: string, page: string): MissionDifference => ({
  id,
  from: "campaign",
  when: { flag: "experimental", is: true },
  title: { en: "Weapons from issue #1", es: "Armas del número 1" },
  text: {
    en: "The Experimental Weapons that came out against Crossbones are shuffled into this encounter deck.",
    es: "Las Armas experimentales que salieron contra Calavera se barajan en este mazo de encuentros.",
  },
  page,
  cards: ["04058", "04072", "04073", "04074", "04075"],
});

const HP_KEPT = {
  en: "You start with the hit points you had left. You may add a random obligation you don't have yet to your deck to start at full instead.",
  es: "Empiezas con los puntos de vida que te quedaban. Puedes añadir a tu mazo una obligación al azar que aún no tengas para empezar con todos.",
};

/** Expert Campaign, issues #2 to #5 (MC10 p. 17 "Persistent Damage"; each issue's setup list). */
const persistentHp = (id: string, page: string, add: readonly DifferenceSentence[] = []): MissionDifference => ({
  id,
  from: "campaign",
  expertCampaign: true,
  title: { en: "Expert campaign: wounds carry over", es: "Campaña experta: las heridas se arrastran" },
  text: HP_KEPT,
  page,
  cards: ["04163", "04164", "04165", "04166"],
  add: [
    {
      seatsAtLeast: 2,
      campaign: true,
      en: "A player defeated in the last issue starts at their printed hit points, and adds a random obligation they don't have yet to their deck, if there is one left.",
      es: "Quien fuera derrotado en el número anterior empieza con sus puntos de vida impresos y añade a su mazo una obligación al azar que aún no tenga, si queda alguna.",
    },
    ...add,
  ],
});

export const TRORS_DIFFERENCES: MissionDifferences = {
  crossbones: [
    {
      id: "crossbones-weapons",
      from: "scenario",
      title: { en: "A deck of Experimental Weapons", es: "Un mazo de Armas experimentales" },
      text: {
        en: "Each stage of the main scheme reveals one of four Experimental Weapons, which attaches to Crossbones.",
        es: "Cada etapa del plan principal muestra una de las cuatro Armas experimentales, que se vincula a Calavera.",
      },
      page: "MC10 p. 5",
      cards: ["04058", "04061a", "04072", "04073", "04074", "04075"],
      add: [
        { en: "If you face Crossbones III, he reveals another.", es: "Si os enfrentáis a Calavera III, muestra otra." },
        {
          campaign: true,
          en: "Win, and every one that came out goes into the encounter deck of every later issue.",
          es: "Si ganáis, todas las que hayan salido irán al mazo de encuentros de cada número posterior.",
        },
      ],
    },
    {
      id: "crossbones-piercing",
      from: "scenario",
      title: { en: "Tough won't stop him armed", es: "Armado, atraviesa lo duro" },
      text: {
        en: "While Crossbones has a Weapon attached, his attacks discard tough status cards from the target before dealing damage.",
        es: 'Mientras Calavera tenga un Arma vinculada, sus ataques descartan las cartas de estado "Duro" del objetivo antes de infligir el daño.',
      },
      page: "MC10 p. 2",
      cards: ["04058"],
    },
    {
      id: "crossbones-tech",
      from: "campaign",
      title: { en: "Winning gives you a gadget", es: "Ganar os da un artilugio" },
      text: {
        en: "If you win, each player chooses a TECH upgrade for their deck. It starts each later issue in play until you use it, and it works once in the campaign.",
        es: "Si ganáis, cada jugador elige una mejora TECNOLOGÍA para su mazo. Empieza en juego en cada número posterior hasta que la uses, y sirve una sola vez en la campaña.",
      },
      page: "MC10 p. 5",
      cards: ["04155", "04156", "04157", "04158"],
    },
    {
      id: "crossbones-hp",
      from: "campaign",
      expertCampaign: true,
      title: { en: "Expert campaign: wounds carry over", es: "Campaña experta: las heridas se arrastran" },
      text: {
        en: "The hit points you have left when you win are what you start issue #2 with.",
        es: "Los puntos de vida que te queden al ganar serán los que tengas al empezar el número 2.",
      },
      page: "MC10 pp. 5, 17",
    },
  ],
  "absorbing-man": [
    {
      id: "absorbing-environments",
      from: "scenario",
      title: { en: "He becomes the scenery", es: "Se convierte en el escenario" },
      text: {
        en: "An environment starts in play, and Absorbing Man gains its trait: Ice, Metal, Stone or Wood. A new environment discards the old one. Several of his cards do more with the right trait.",
        es: "Un entorno empieza en juego y el Hombre Absorbente gana su rasgo: Hielo, Metal, Piedra o Madera. Un entorno nuevo descarta el anterior. Varias de sus cartas hacen más con el rasgo adecuado.",
      },
      page: "MC10 p. 7",
      cards: ["04076", "04079a", "04080", "04081", "04082", "04083", "04086", "04087", "04088", "04089", "04090"],
    },
    {
      id: "absorbing-delay",
      from: "scenario",
      title: { en: "Every round of delay counts", es: "Cada ronda de demora cuenta" },
      text: {
        en: "The main scheme gets a delay counter every villain phase. With 5 or more, his environments and Avalanche! hit harder.",
        es: "El plan principal recibe un contador de demora en cada fase del villano. Con 5 o más, sus entornos y ¡Avalancha! golpean más fuerte.",
      },
      page: "MC10 pp. 7, 15",
      cards: ["04079a", "04080", "04081", "04082", "04083", "04091"],
      add: [
        {
          expertCampaign: false,
          campaign: true,
          en: "The number on it when you win becomes threat on the main scheme in issue #5.",
          es: "Los que tenga cuando ganéis serán amenaza en el plan principal del número 5.",
        },
        {
          expertCampaign: true,
          campaign: true,
          en: "The number on it when you win, times the number of players, becomes threat on the main scheme in issue #5.",
          es: "Los que tenga cuando ganéis, multiplicados por el número de jugadores, serán amenaza en el plan principal del número 5.",
        },
      ],
    },
    {
      id: "absorbing-basic",
      from: "campaign",
      title: { en: "Winning makes you stronger", es: "Ganar os hace más fuertes" },
      text: {
        en: "If you win, each player may take a Basic upgrade for the rest of the campaign: extra hit points and +1 to THW, ATK, DEF or REC.",
        es: "Si ganáis, cada jugador puede quedarse una mejora básica el resto de la campaña: más puntos de vida y +1 a INT, ATQ, DEF o REC.",
      },
      page: "MC10 p. 7",
      cards: ["04159a", "04160a", "04161a", "04162a"],
    },
    experimentalWeapons("absorbing-weapons", "MC10 p. 7"),
    persistentHp("absorbing-hp", "MC10 pp. 7, 17"),
  ],
  taskmaster: [
    {
      id: "taskmaster-hero-form",
      from: "scenario",
      title: { en: "Hero form has a price", es: "La forma de héroe tiene un precio" },
      text: {
        en: "After you change to hero form, discard the top card of the encounter deck and take damage equal to its boost icons. Every villain phase, each player in hero form also takes 1 damage or puts 1 threat on the main scheme.",
        es: "Después de cambiar a forma de héroe, descarta la primera carta del mazo de encuentros y sufre tanto daño como sus iconos de Aumento. En cada fase del villano, cada jugador en forma de héroe sufre además 1 de daño o pone 1 de amenaza en el plan principal.",
      },
      page: "MC10 p. 10",
      cards: ["04093", "04096a"],
    },
    {
      id: "taskmaster-patrol",
      from: "scenario",
      title: { en: "A patrol is already here", es: "Ya hay una patrulla" },
      text: {
        en: "The Hydra Patrol side scheme starts in play. Clearing it makes each player search for a Hydra minion, which engages them.",
        es: "El plan secundario Patrulla de Hydra empieza en juego. Derrotarlo hace que cada jugador busque un esbirro HYDRA, que se enfrenta a él.",
      },
      page: "MC10 p. 10",
      cards: ["04096a", "04154"],
    },
    {
      id: "taskmaster-captives",
      from: "scenario",
      title: { en: "Heroes to rescue", es: "Héroes que rescatar" },
      text: {
        en: "Four allies are captives. Each Captured by Hydra side scheme hides one at random, and whoever defeats it takes that ally into their hand.",
        es: "Cuatro aliados están cautivos. Cada plan secundario Capturado por Hydra esconde uno al azar, y quien lo derrote se lleva a ese aliado a la mano.",
      },
      page: "MC10 p. 10",
      cards: ["04097", "04098", "04099", "04100", "04107"],
      add: [
        {
          campaign: true,
          en: "Win, and rescued allies stay in that player's deck for the campaign.",
          es: "Si ganáis, los aliados rescatados se quedan en el mazo de ese jugador durante la campaña.",
        },
      ],
    },
    experimentalWeapons("taskmaster-weapons", "MC10 p. 10"),
    persistentHp("taskmaster-hp", "MC10 pp. 10, 17"),
  ],
  zola: [
    {
      id: "zola-prison",
      from: "scenario",
      title: { en: "Your allies are locked up", es: "Vuestros aliados están encerrados" },
      text: {
        en: "The Hydra Prison side scheme starts in play, holding one ally from each hero's own cards, if they have one. Clear it and they return to their owners' hands.",
        es: "El plan secundario Prisión de Hydra empieza en juego y retiene a un aliado propio del héroe de cada jugador que tenga alguno. Derrotadlo y volverán a las manos de sus propietarios.",
      },
      page: "MC10 p. 12",
      cards: ["04093", "04112a", "04122"],
      add: [
        {
          campaign: true,
          en: "Win with it still in play, and the allies it holds are out of your decks for the rest of the campaign. It never takes allies rescued from Taskmaster.",
          es: "Si ganáis con él aún en juego, los aliados que retenga quedan fuera de vuestros mazos el resto de la campaña. Nunca retiene a los rescatados del Supervisor.",
        },
      ],
    },
    {
      id: "zola-tests",
      from: "scenario",
      title: { en: "Zola makes his own army", es: "Zola fabrica su ejército" },
      text: {
        en: "Each player starts engaged with an Ultimate Bio-Servant. The main scheme gets a test counter every villain phase, and at 3 a minion from the encounter deck engages the first player.",
        es: "Cada jugador empieza enfrentado a un Biosiervo definitivo. El plan principal recibe un contador de prueba en cada fase del villano, y con 3 un esbirro del mazo de encuentros se enfrenta al jugador inicial.",
      },
      page: "MC10 p. 12",
      cards: ["04109", "04112a", "04114"],
    },
    {
      id: "zola-finish",
      from: "campaign",
      title: { en: "How you win matters", es: "Importa cómo ganéis" },
      text: {
        en: "Win in hero form with Hydra Prison gone, and you may turn your Basic upgrade, if you took one, to its Improved side.",
        es: "Si ganas en forma de héroe y sin Prisión de Hydra en juego, puedes dar la vuelta a tu Mejora básica, si elegiste una, para convertirla en su Mejora superior.",
      },
      page: "MC10 pp. 12, 15",
      cards: ["04122", "04159a", "04160a", "04161a", "04162a"],
      add: [
        {
          expertCampaign: true,
          campaign: true,
          en: "A player still engaged with an enemy when you win is dealt an encounter card at the start of issue #5.",
          es: "Un jugador que siga enfrentado a un enemigo cuando ganéis recibirá una carta de encuentro al empezar el número 5.",
        },
      ],
    },
    experimentalWeapons("zola-weapons", "MC10 p. 12"),
    persistentHp("zola-hp", "MC10 pp. 12, 17"),
  ],
  "red-skull": [
    {
      id: "skull-house",
      from: "scenario",
      title: { en: "The Red House comes first", es: "Primero, La Casa Roja" },
      text: {
        en: "The Red House side scheme starts in play, and Red Skull can't take damage while it is there. A character thwarting it may use ATK instead of THW.",
        es: "El plan secundario La Casa Roja empieza en juego, y Cráneo Rojo no puede sufrir daño mientras siga ahí. Un personaje que intervenga en él puede usar su ATQ en vez de su INT.",
      },
      page: "MC10 p. 15",
      cards: ["04125", "04128a", "04139"],
    },
    {
      id: "skull-side-schemes",
      from: "scenario",
      title: { en: "Side schemes have their own deck", es: "Los planes secundarios tienen su propio mazo" },
      text: {
        en: "A side scheme comes into play from it every villain phase, and Red Skull gets +1 ATK for each one in play. Defeated ones go to its own discard pile, which is shuffled back in when the deck runs out.",
        es: "En cada fase del villano entra en juego un plan secundario de ese mazo, y Cráneo Rojo recibe +1 ATQ por cada uno en juego. Los derrotados van a su propia pila de descartes, que se vuelve a barajar cuando el mazo se agota.",
      },
      page: "MC10 p. 15",
      cards: ["04125", "04128a"],
    },
    {
      id: "skull-delay",
      from: "campaign",
      when: { flag: "delayCounters", is: true },
      title: { en: "Creel's delay", es: "La demora de Creel" },
      text: {
        en: "The delay counters recorded in issue #2 put threat on the main scheme before you start:",
        es: "Los contadores de demora anotados en el número 2 ponen amenaza en el plan principal antes de empezar:",
      },
      page: "MC10 p. 15",
      cards: ["04128a"],
      add: [
        { expertCampaign: false, campaign: true, en: "1 for each counter.", es: "1 por cada contador." },
        {
          expertCampaign: true,
          campaign: true,
          en: "1 per player for each counter.",
          es: "1 por jugador por cada contador.",
        },
      ],
    },
    experimentalWeapons("skull-weapons", "MC10 p. 15"),
    persistentHp("skull-hp", "MC10 pp. 15, 17", [
      {
        campaign: true,
        en: "Each player recorded as engaged with an enemy in issue #4 is dealt an encounter card.",
        es: "Cada jugador anotado como enfrentado a un enemigo en el número 4 recibe una carta de encuentro.",
      },
      {
        campaign: true,
        en: "Lose this issue and the campaign is lost.",
        es: "Si perdéis este número, perdéis la campaña.",
      },
    ]),
  ],
};
