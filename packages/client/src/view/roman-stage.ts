const ROMAN_STAGES = ["0", "I", "II", "III", "IV", "V", "VI"] as const;

/** A villain stage as a Roman numeral ("I"), falling back to the plain number past the table. */
export const romanStage = (stage: number): string => ROMAN_STAGES[stage] ?? String(stage);
