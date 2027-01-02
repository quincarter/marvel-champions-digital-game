import { keepLayoutIn } from "../layout-helpers.js";
import { lastCardTests } from "../held-discard.js";

lastCardTests((page) => keepLayoutIn(page, "classic"), [{ width: 375, height: 667 }]);
