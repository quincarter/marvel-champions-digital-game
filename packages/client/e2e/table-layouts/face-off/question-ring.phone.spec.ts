import { questionRingTests } from "../question-ring.js";
import { keepLayout, LAYOUT } from "./helpers.js";

questionRingTests({ keep: keepLayout, name: LAYOUT });
