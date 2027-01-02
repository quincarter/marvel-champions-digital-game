import { keepLayoutIn } from "../layout-helpers.js";
import { hiddenAttackerTests, tableRingTests } from "../question-ring.js";

tableRingTests({ keep: (page) => keepLayoutIn(page, "classic"), name: "classic" });
hiddenAttackerTests({ keep: (page) => keepLayoutIn(page, "classic"), name: "classic" });
