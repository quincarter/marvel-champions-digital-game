/**
 * The Spanish lettering of the one-off scenario intros (`scenario-intros.ts`): each beat's caption, sound effect and
 * lines, keyed by scenario id and beat id (`ComicBeat.id`) so reordering the English beats can never mismatch a line.
 * A beat, line or speaker with no entry here reads in English, never blank (`scenarioIntroIn`).
 *
 * Speaker names are the official Spanish card names: Spiderman and Lobezno (core, `packages/content/raw/marvelcdb/es`,
 * a shared name qualified by the alter ego as `view/hero-names.ts` does), Rino and Dientes de Sable (the villains'
 * cards). The prose is this app's own, written for the comic's tone.
 */

/** One line's Spanish: the bubble's `text`, and the narration `fallback` a hero line degrades to. */
export interface IntroLineEs {
  readonly text: string;
  readonly fallback?: string;
}

/** One beat's Spanish. `lines` are in the beat's own order. */
export interface IntroBeatEs {
  readonly caption?: string;
  readonly sfx?: string;
  readonly lines: readonly IntroLineEs[];
}

export interface ScenarioIntroEs {
  readonly title: string;
  readonly beats: Readonly<Record<string, IntroBeatEs>>;
}

/** A speaker's English name (`StorySpeaker.name`) to the name the Spanish cards print. */
export const INTRO_SPEAKER_ES: Readonly<Record<string, string>> = {
  "Spider-Man (Peter Parker)": "Spiderman (Peter Parker)",
  "Wolverine (Logan)": "Lobezno (Logan)",
  Rhino: "Rino",
  Sabretooth: "Dientes de Sable",
};

export const SCENARIO_INTRO_ES: Readonly<Record<string, ScenarioIntroEs>> = {
  rhino: {
    title: "Rino",
    beats: {
      avenue: {
        caption: "Midtown. La hora de comer. Algo enorme sube por la avenida… y a toda velocidad.",
        lines: [
          {
            text: "¿Eso es un camión de la basura? Por favor, que sea un camión de la basura. Por favor, que sea un…",
            fallback: "Un héroe se vuelve hacia el estruendo justo cuando los coches empiezan a volar.",
          },
        ],
      },
      charge: {
        sfx: "¡BUM! ¡BUM!",
        lines: [{ text: "¡FUERA DE MI CAMINO! ¡NADIE PARA AL RINO!" }],
      },
      standoff: {
        lines: [
          {
            text: "Pues no. No es un camión. Vale, grandullón: vamos a ver si ese cuerno es tan duro como tu cabeza.",
            fallback: "Un Rino enorme. Sin frenos. Alguien tiene que detenerlo.",
          },
        ],
      },
    },
  },
  sabretooth: {
    title: "Dientes de Sable",
    beats: {
      woods: {
        caption: "Los bosques del norte. Nieve recién caída. Un viejo olor en el viento.",
        lines: [{ text: "Te olí a un kilómetro, enano. ¿Creías que me iba a perder nuestra pequeña reunión?" }],
      },
      claws: {
        sfx: "¡SNIKT!",
        lines: [
          {
            text: "Siempre igual, Creed. Y siempre vuelves a casa hecho trizas.",
            fallback: "Alguien sale de entre los árboles a su encuentro. La caza termina aquí.",
          },
        ],
      },
      threat: {
        lines: [{ text: "Hoy no. Hoy me lo tomo con calma, y luego voy a buscar al senador." }],
      },
      clearing: {
        lines: [
          {
            text: "Soy el mejor en lo que hago, colega. Y lo que voy a hacerte no es nada bonito.",
            fallback: "Garras fuera. Nieve por los aires. Solo uno saldrá de estos bosques.",
          },
        ],
      },
    },
  },
};
