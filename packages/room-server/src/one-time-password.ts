import { randomInt } from "node:crypto";

/** No 0, 1, I, L, O or U: a one-time password is read off a screen and typed. 30 letters, so 20 hold about 98 bits. */
const ONE_TIME_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const ONE_TIME_GROUPS = 4;
const ONE_TIME_GROUP_LENGTH = 5;

/** A random password in four groups of five, for the server to make and its owner to read in the log. */
export function oneTimePassword(): string {
  const letter = () => ONE_TIME_ALPHABET[randomInt(ONE_TIME_ALPHABET.length)];
  const group = () => Array.from({ length: ONE_TIME_GROUP_LENGTH }, letter).join("");
  return Array.from({ length: ONE_TIME_GROUPS }, group).join("-");
}
