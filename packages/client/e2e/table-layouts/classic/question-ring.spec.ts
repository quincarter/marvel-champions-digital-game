import { keepLayoutIn } from "../layout-helpers.js";
import { tableRingTests } from "../question-ring.js";

tableRingTests({ keep: (page) => keepLayoutIn(page, "classic"), name: "classic" });
