import { deckPickTests } from "../deck-pick.js";
import { keepLayout, LAYOUT } from "./helpers.js";

deckPickTests({ keep: keepLayout, name: LAYOUT });
