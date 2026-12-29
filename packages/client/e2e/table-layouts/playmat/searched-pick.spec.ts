import { searchedPickTests } from "../searched-pick.js";
import { keepLayout, LAYOUT } from "./helpers.js";

/** The searched-pick sheet by keyboard and by pad over the two mats (#659). */
searchedPickTests(LAYOUT, keepLayout);
