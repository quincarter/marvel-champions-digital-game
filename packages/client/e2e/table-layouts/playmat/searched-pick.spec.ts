import { searchedOnTableTests } from "../searched-pick.js";
import { keepLayout, LAYOUT } from "./helpers.js";

searchedOnTableTests(LAYOUT, keepLayout, [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
]);
