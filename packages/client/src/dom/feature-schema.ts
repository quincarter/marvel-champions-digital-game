/**
 * A screen's typed event, as data: its registered name (`FeatureEvents`, `feature-events.ts`) together with the payload
 * each of its `type`s carries. One descriptor per feature (`pause-events.feature.ts`, beside the feature's types) is what a
 * `FeatureRelay` and a `FeatureElement` are built from, so:
 *
 * - the name and the detail union are tied by the compiler, with no cast: `defineFeature<D>(name, schema)` takes only a
 *   name registered with exactly `D`;
 * - the schema must have an entry for every `type` of `D`, naming every field of that variant, so adding a variant or a
 *   field without saying how it is checked fails to compile;
 * - a payload is validated at run time (`isFeatureDetail`): the `type` must be one of the feature's own and each field
 *   must be of the kind the type says. Two features that share a discriminator (`open`, `back`, `search`) therefore do
 *   not consume each other's actions unless the fields agree as well, and a malformed payload is left alone.
 *
 * Array elements and nested objects are checked only to their kind: this guards the boundary, it does not re-prove the type.
 */
import type { FeatureEventName } from "./feature-events.js";

/** What every screen's event carries: a `type` naming what happened. */
export interface FeatureDetail {
  readonly type: string;
}

/** The kinds a field may be at run time (`any`: not checked, for a field typed `unknown` or an enum). */
export type FieldTag = "string" | "number" | "boolean" | "object" | "array" | "function" | "null" | "undefined" | "any";

/** The variant of `D` that carries the `type` `T`. */
type VariantOf<D extends FeatureDetail, T extends string> = D extends { readonly type: infer U }
  ? T extends U
    ? D
    : never
  : never;

/** One variant's fields (all but `type`), each with the kinds it may be. */
export type FieldSchema<V> = { readonly [K in keyof V as K extends "type" ? never : K]-?: readonly FieldTag[] };

/** Every `type` of `D`, with its fields. */
export type FeatureSchema<D extends FeatureDetail> = {
  readonly [T in D["type"]]: FieldSchema<VariantOf<D, T>>;
};

export interface FeatureDescriptor<D extends FeatureDetail> {
  /** The registered event name (`mc-pause`). */
  readonly event: FeatureEventName<D>;
  readonly schema: FeatureSchema<D>;
}

export function defineFeature<D extends FeatureDetail>(
  event: FeatureEventName<D>,
  schema: FeatureSchema<D>,
): FeatureDescriptor<D> {
  return { event, schema };
}

function tagOf(value: unknown): FieldTag {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  const kind = typeof value;
  if (kind === "bigint") return "number";
  if (kind === "symbol") return "object";
  return kind;
}

/** Whether `type` is one of the feature's own. */
export function ownsType<D extends FeatureDetail>(feature: FeatureDescriptor<D>, type: unknown): type is D["type"] {
  return typeof type === "string" && Object.hasOwn(feature.schema, type);
}

/** Whether `value` is a payload of the feature: one of its `type`s, with every field of the kind the type says. */
export function isFeatureDetail<D extends FeatureDetail>(feature: FeatureDescriptor<D>, value: unknown): value is D {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (!ownsType(feature, record["type"])) return false;
  const fields = (feature.schema as Record<string, Readonly<Record<string, readonly FieldTag[]>>>)[record["type"]];
  if (!fields) return false;
  return Object.entries(fields).every(([name, tags]) => tags.includes("any") || tags.includes(tagOf(record[name])));
}
