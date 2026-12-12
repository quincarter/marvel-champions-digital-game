import { html, type TemplateResult } from "lit";
import { SETUP_STEPS, type SetupStep } from "../protocol/admin-protocol.js";
import { text } from "../store/admin.store.js";

const { steps, step } = text.setup;
const LABELS = [step.own, ...SETUP_STEPS.map((key) => step[key])];

/** Where an owner is in the setup, for the top of a gate. `null`: at their own password, which comes first. */
export const setupSteps = (current: SetupStep | null): TemplateResult =>
  html`<mc-admin-steps
    slot="top"
    .label=${steps}
    .steps=${LABELS}
    .current=${current === null ? 0 : SETUP_STEPS.indexOf(current) + 1}
  ></mc-admin-steps>`;
