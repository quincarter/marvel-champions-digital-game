import { energyFormTests, formBoxTests } from "../form-box.js";
import { keepLayout, LAYOUT } from "./helpers.js";

formBoxTests({ keep: keepLayout, name: LAYOUT });
energyFormTests({ keep: keepLayout, name: LAYOUT });
