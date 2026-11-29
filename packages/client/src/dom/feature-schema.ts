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
 * A field is checked by kind (and a number must be finite), or against its exact literal values (`oneOfAt`): the compiler
 * ties both to the real field type, so a schema cannot declare a wrong kind or a wrong or missing literal. Array elements
 * and nested objects are checked only to their kind: this guards the boundary, it does not re-prove the type.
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

/** The kind of a type: what a value of it is at run time (a union gives the union of its kinds). */
export type TagOf<T> = unknown extends T
  ? "any"
  : T extends string
    ? "string"
    : T extends number
      ? "number"
      : T extends boolean
        ? "boolean"
        : T extends null
          ? "null"
          : T extends undefined
            ? "undefined"
            : T extends readonly unknown[]
              ? "array"
              : T extends (...args: never[]) => unknown
                ? "function"
                : T extends object
                  ? "object"
                  : "any";

/** The string and number literals of a field's type (what a `oneOf` domain lists); never for any other kind of field. */
type Literals<T> = Extract<Exclude<T, null | undefined>, string | number>;

/** A field limited to a list of values: the literal union the type says (`"curve" | "odds"`, `1 | -1`), not any string or number. */
export interface OneOf<V extends string | number> {
  readonly oneOf: readonly V[];
  /** The field may also be absent. */
  readonly optional?: true;
}

/**
 * How a field is checked: by kind (every kind the compiler finds in its type, so a string field cannot be declared a
 * number), or, for a field of literal values, against the exact list of them (`oneOfAt`).
 */
export type FieldSpec<T> = readonly TagOf<T>[] | ([Literals<T>] extends [never] ? never : OneOf<Literals<T>>);

/** One variant's fields (all but `type`), each with how it is checked. */
export type FieldSchema<V> = { readonly [K in keyof V as K extends "type" ? never : K]-?: FieldSpec<V[K]> };

/**
 * The domain of a literal field, declared against the real type from both sides: a value the type does not allow, and a
 * value of the type left out, both fail to compile. `oneOfAt<Detail, "chart-tab", "tab">()(["curve", "odds"])`.
 */
export function oneOfAt<D extends FeatureDetail, T extends D["type"], K extends string>() {
  type V = Literals<VariantOf<D, T>[K & keyof VariantOf<D, T>]>;
  return <const A extends readonly [V, ...V[]]>(
    values: A & ([Exclude<V, A[number]>] extends [never] ? unknown : never),
    optional?: true,
  ): OneOf<V> => ({ oneOf: values, ...(optional ? { optional } : {}) });
}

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

/** A value's kind. A number that is NaN or infinite, a bigint and a symbol are no kind a field allows. */
function tagOf(value: unknown): FieldTag | "invalid" {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  const kind = typeof value;
  if (kind === "bigint" || kind === "symbol") return "invalid";
  if (kind === "number") return Number.isFinite(value) ? "number" : "invalid";
  return kind as FieldTag;
}

function fits(spec: readonly FieldTag[] | OneOf<string | number>, value: unknown): boolean {
  if (Array.isArray(spec)) {
    const tags = spec as readonly FieldTag[];
    return tags.includes("any") || (tagOf(value) !== "invalid" && tags.includes(tagOf(value) as FieldTag));
  }
  const domain = spec as OneOf<string | number>;
  if (value === undefined) return domain.optional === true;
  return domain.oneOf.includes(value as string | number);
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
  const fields = (
    feature.schema as Record<string, Readonly<Record<string, readonly FieldTag[] | OneOf<string | number>>>>
  )[record["type"]];
  if (!fields) return false;
  return Object.entries(fields).every(([name, spec]) => fits(spec, record[name]));
}
