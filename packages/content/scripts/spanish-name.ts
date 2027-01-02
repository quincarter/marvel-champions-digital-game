/**
 * A Spanish card name without the side letter MarvelCDB puts on some double-sided cards ("Fuerza Fénix A", "Avalancha
 * B"): neither the card nor the English name has it. Both Spanish name tables are made with it (`card-text-es.ts` and
 * the root's `scripts/card-names-es.mjs`).
 */
export const sideless = (name: string, code: string, english: string): string => {
  const side = ` ${code.slice(-1).toUpperCase()}`;
  return /[ab]$/.test(code) && name.endsWith(side) && !english.endsWith(side) ? name.slice(0, -2) : name;
};
