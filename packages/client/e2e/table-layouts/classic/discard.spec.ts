import { keepLayoutIn } from "../layout-helpers.js";
import { lastCardTests } from "../held-discard.js";

lastCardTests((page) => keepLayoutIn(page, "classic"), [{ width: 1440, height: 900 }]);
