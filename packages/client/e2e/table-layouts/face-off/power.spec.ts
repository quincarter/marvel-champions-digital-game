import { powersPlay } from "../power.js";
import { closeTableView, openPicked } from "./helpers.js";

powersPlay(async (page) => {
  await openPicked(page);
  await closeTableView(page);
});
