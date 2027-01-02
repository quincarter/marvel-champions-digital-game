import { keepLayoutIn } from "../layout-helpers.js";
import { hiddenAttackerTest, tableRingTests } from "../question-ring.js";

tableRingTests({ keep: (page) => keepLayoutIn(page, "classic"), name: "classic" });
hiddenAttackerTest({ keep: (page) => keepLayoutIn(page, "classic"), name: "classic" });
