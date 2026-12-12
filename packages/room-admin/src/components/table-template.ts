import { html, type TemplateResult } from "lit";
import type { TableView } from "../protocol/admin-protocol.js";

/** A worker's table, drawn. */
export const tableTemplate = ({ caption, empty, columns, rows }: TableView): TemplateResult =>
  html`<mc-data-table .caption=${caption} .empty=${empty} .columns=${columns} .rows=${rows}></mc-data-table>`;
