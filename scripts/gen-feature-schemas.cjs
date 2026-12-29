/**
 * Generates a <types>.feature.ts beside every feature types file (the declaration-merge into `FeatureEvents`): the
 * descriptor, i.e. the event name and the payload schema of its detail union, read from the real types by the compiler API.
 *
 *   pnpm features:gen     rewrite them
 *   pnpm features:check   fail when a file differs from what the types produce (run by `pnpm check`, and by CI's unit test)
 *
 * Needs the TypeScript JS API, which TypeScript 7 does not ship: the `ts-api` devDependency is TypeScript 6 for this only.
 */
const path = require("path");
const fs = require("fs");
const { execFileSync } = require("child_process");
const checkOnly = process.argv.includes("--check");
const root = path.join(__dirname, "..", "packages", "client");
const ts = require("ts-api");
const cfgPath = path.join(root, "tsconfig.json");
const cfg = ts.readConfigFile(cfgPath, ts.sys.readFile);
const parsed = ts.parseJsonConfigFileContent(cfg.config, ts.sys, root);
const program = ts.createProgram(parsed.fileNames, parsed.options);
const checker = program.getTypeChecker();

function tagsOf(type, optional) {
  const tags = new Set();
  const parts = type.isUnion() ? type.types : [type];
  for (const t of parts) {
    const f = t.flags;
    if (
      f &
      (ts.TypeFlags.String | ts.TypeFlags.StringLiteral | ts.TypeFlags.TemplateLiteral | ts.TypeFlags.StringMapping)
    )
      tags.add("string");
    else if (f & (ts.TypeFlags.Number | ts.TypeFlags.NumberLiteral | ts.TypeFlags.BigInt | ts.TypeFlags.BigIntLiteral))
      tags.add("number");
    else if (f & ts.TypeFlags.BooleanLike) tags.add("boolean");
    else if (f & ts.TypeFlags.Null) tags.add("null");
    else if (f & ts.TypeFlags.Undefined) tags.add("undefined");
    else if (f & (ts.TypeFlags.Any | ts.TypeFlags.Unknown)) tags.add("any");
    else if (f & ts.TypeFlags.EnumLike) tags.add("any");
    else if (checker.isArrayType(t) || checker.isTupleType(t)) tags.add("array");
    else if (t.getCallSignatures().length > 0) tags.add("function");
    else if (f & (ts.TypeFlags.Object | ts.TypeFlags.NonPrimitive | ts.TypeFlags.Intersection)) tags.add("object");
    else tags.add("any");
  }
  if (optional) tags.add("undefined");
  if (tags.has("any")) return ["any"];
  const order = ["string", "number", "boolean", "object", "array", "function", "null", "undefined"];
  return order.filter((x) => tags.has(x));
}

/**
 * The compiler lists a union in the order it first met each word anywhere in the program, so an unrelated change
 * elsewhere reorders it. Sorted, a file changes only when its own types do.
 */
const byValue = (a, b) => {
  const [x, y] = [String(a), String(b)];
  return x < y ? -1 : x > y ? 1 : 0;
};

/** A field whose type is only string and number literals (and maybe undefined): its exact values, else null. */
function literalDomain(type, optional) {
  const parts = type.isUnion() ? type.types : [type];
  const values = [];
  let undef = optional;
  for (const t of parts) {
    if (t.isStringLiteral()) values.push(t.value);
    else if (t.isNumberLiteral()) values.push(t.value);
    else if (t.flags & ts.TypeFlags.Undefined) undef = true;
    else return null;
  }
  return values.length > 0 ? { oneOf: values.sort(byValue), optional: undef } : null;
}

function literals(typeProp) {
  const t = checker.getTypeOfSymbol(typeProp);
  const parts = t.isUnion() ? t.types : [t];
  return parts.map((p) => (p.isStringLiteral() ? p.value : null)).sort(byValue);
}

const targets = [];
for (const sf of program.getSourceFiles()) {
  if (sf.isDeclarationFile || !sf.fileName.includes("/src/") || !sf.fileName.endsWith(".types.ts")) continue;
  ts.forEachChild(sf, (node) => {
    if (!ts.isModuleDeclaration(node) || node.name.text !== "global" || !node.body) return;
    ts.forEachChild(node.body, (inner) => {
      if (!ts.isInterfaceDeclaration(inner) || inner.name.text !== "FeatureEvents") return;
      for (const m of inner.members) {
        if (!ts.isPropertySignature(m) || !ts.isComputedPropertyName(m.name) || !m.type) continue;
        targets.push({ sf, eventConst: m.name.expression.getText(), typeName: m.type.getText() });
      }
    });
  });
}

const summary = [];
const stale = [];
for (const { sf, eventConst, typeName } of targets) {
  const alias = sf.statements.find((s) => ts.isTypeAliasDeclaration(s) && s.name.text === typeName);
  const iface = sf.statements.find((s) => ts.isInterfaceDeclaration(s) && s.name.text === typeName);
  const decl = alias || iface;
  if (!decl) throw new Error("no declaration for " + typeName + " in " + sf.fileName);
  const type = checker.getTypeAtLocation(decl.name);
  const variants = type.isUnion() ? type.types : [type];
  const schema = new Map();
  for (const v of variants) {
    const typeProp = v.getProperty("type");
    if (!typeProp) throw new Error("variant without type in " + typeName);
    const names = literals(typeProp);
    if (names.includes(null)) throw new Error("non literal type in " + typeName);
    for (const name of names) {
      const fields = schema.get(name) ?? new Map();
      for (const prop of checker.getPropertiesOfType(v)) {
        if (prop.name === "type") continue;
        const decls = prop.declarations ?? [];
        const optional = (prop.flags & ts.SymbolFlags.Optional) !== 0;
        const propType = checker.getTypeOfSymbol(prop);
        const domain = literalDomain(propType, optional);
        if (domain) {
          fields.set(prop.name, domain);
          continue;
        }
        const tags = tagsOf(propType, optional);
        const prev = fields.get(prop.name);
        fields.set(prop.name, prev && Array.isArray(prev) ? [...new Set([...prev, ...tags])] : tags);
        void decls;
      }
      schema.set(name, fields);
    }
  }
  const base = sf.fileName.replace(/\.types\.ts$/, "");
  const baseName = path.basename(base);
  const featureConst = eventConst.replace(/_EVENT$/, "_FEATURE");
  if (featureConst === eventConst) throw new Error("event const not *_EVENT: " + eventConst);
  const lines = [];
  let usesOneOf = false;
  for (const [name, fields] of schema) {
    const key = /^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name);
    if (fields.size === 0) lines.push(`    ${key}: {},`);
    else {
      lines.push(`    ${key}: {`);
      for (const [f, tags] of fields) {
        const fk = /^[A-Za-z_$][\w$]*$/.test(f) ? f : JSON.stringify(f);
        if (!Array.isArray(tags)) {
          usesOneOf = true;
          lines.push(
            `      ${fk}: oneOfAt<${typeName}, ${JSON.stringify(name)}, ${JSON.stringify(f)}>()([${tags.oneOf.map((v) => JSON.stringify(v)).join(", ")}]${tags.optional ? ", true" : ""}),`,
          );
        } else lines.push(`      ${fk}: [${tags.map((t) => JSON.stringify(t)).join(", ")}],`);
      }
      lines.push("    },");
    }
  }
  const out = `// Generated by scripts/gen-feature-schemas.cjs from the types in ./${baseName}.types.ts. Do not edit: run pnpm features:gen.
import { defineFeature${usesOneOf ? ", oneOfAt" : ""} } from "${path.relative(path.dirname(sf.fileName), path.join(root, "src/dom/feature-schema")).replace(/\\/g, "/")}.js";
import { ${eventConst}, type ${typeName} } from "./${baseName}.types.js";

/** The feature event name and the payload each of its types carries (the compiler checks it against ${typeName}). */
export const ${featureConst} = defineFeature<${typeName}>(${eventConst}, {
${lines.join("\n")}
});
`;
  const target = base + ".feature.ts";
  const formatted = execFileSync("pnpm", ["exec", "oxfmt", "--stdin-filepath", target], {
    input: out,
    encoding: "utf8",
    shell: process.platform === "win32",
    cwd: path.join(__dirname, ".."),
  });
  const wanted = formatted.replace(/\r\n/g, "\n");
  const have = fs.existsSync(target) ? fs.readFileSync(target, "utf8").replace(/\r\n/g, "\n") : null;
  if (have !== wanted) {
    if (checkOnly) stale.push(path.relative(path.join(__dirname, ".."), target));
    else fs.writeFileSync(target, wanted);
  }
  summary.push(`${baseName}: ${featureConst} (${schema.size})`);
}
if (checkOnly) {
  if (stale.length > 0) {
    console.error("These feature schemas differ from their types; run `pnpm features:gen`:\n" + stale.join("\n"));
    process.exit(1);
  }
  console.log(`${targets.length} feature schemas match their types`);
} else console.log(`${targets.length} feature schemas written`);
