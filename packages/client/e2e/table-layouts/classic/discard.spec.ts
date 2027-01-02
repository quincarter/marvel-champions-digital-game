import { keepLayoutIn } from "../layout-helpers.js";
import { effectDiscardTests, lastCardTests } from "../held-discard.js";

lastCardTests((page) => keepLayoutIn(page, "classic"), [{ width: 1440, height: 900 }]);
effectDiscardTests((page) => keepLayoutIn(page, "classic"));
