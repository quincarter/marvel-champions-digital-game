import { energyFormPhoneTests, formBoxPhoneTests } from "../form-box.js";
import { keepLayout, LAYOUT } from "./helpers.js";

formBoxPhoneTests({ keep: keepLayout, name: LAYOUT });
energyFormPhoneTests({ keep: keepLayout, name: LAYOUT });
