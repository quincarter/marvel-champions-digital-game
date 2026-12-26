/** An id as its own words: "typhoid_mary" -> "Typhoid Mary". For ids a campaign log names that have no billed title. */
export const wordsOfId = (id: string): string =>
  id.replace(/[-_]+/g, " ").replace(/(^|\s)([a-z])/g, (_m, lead: string, c: string) => lead + c.toUpperCase());
