import { questionPressTests, questionRingTests } from "../question-ring.js";
import { keepLayout, LAYOUT } from "./helpers.js";

questionRingTests({ keep: keepLayout, name: LAYOUT });
questionPressTests({ keep: keepLayout, name: LAYOUT });
