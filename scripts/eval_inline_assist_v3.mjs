import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const context = { window: {}, console, JSON, Array, Object, String, Number, Math, Set, Map, Float64Array };
context.window = context;
vm.createContext(context);
for (const name of ["inline-assist-core.js", "inline-assist-v3-core.js"]) {
  vm.runInContext(fs.readFileSync(path.join(root, "electron", "workspace", name), "utf8"), context);
}
const v3 = context.SerapiInlineAssistV3Core;
const fixture = JSON.parse(fs.readFileSync(path.join(root, "tests", "fixtures", "inline-assist-v3", "eval-cases.json"), "utf8"));
if (fixture.synthetic !== true) throw new Error("V3 eval fixture must be synthetic:true");
let correct = 0;
let positives = 0;
let positiveHits = 0;
let falsePositives = 0;
for (const item of fixture.cases) {
  const chosen = v3.pickCandidate({
    entries: v3.buildIndex(item.rows || []),
    currentNo: item.currentNo,
    sourceUnits: item.sourceUnits,
    targetBefore: item.targetBefore || "",
    allowFull: true,
    hits: item.hits || [],
  });
  const expected = item.expect;
  let ok = false;
  if (expected === null) ok = !chosen;
  else {
    positives += 1;
    ok = !!chosen;
    for (const key of Object.keys(expected)) if (chosen && chosen[key] !== expected[key]) ok = false;
  }
  if (ok) correct += 1;
  if (expected !== null && chosen) positiveHits += 1;
  if (expected === null && chosen) falsePositives += 1;
  console.log(`${ok ? "PASS" : "FAIL"} ${item.name}: ${chosen ? chosen.kind + " " + chosen.targetText : "null"}`);
}
console.log(JSON.stringify({ correct, total: fixture.cases.length, positives, positiveHits, falsePositives }));
if (correct !== fixture.cases.length || falsePositives !== 0) process.exitCode = 1;
