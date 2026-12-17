#!/usr/bin/env node
// Offline evaluator for the synthetic inline assist v2 dataset.
// Usage: node scripts/eval_inline_assist_v2.mjs [--mode v1|v2]
// v1 is the frozen baseline; v2 is the candidate-aware implementation.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataset = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests', 'fixtures', 'inline-assist-v2', 'eval-cases.json'), 'utf8'));
const modeArg = process.argv.indexOf('--mode');
const mode = modeArg >= 0 ? String(process.argv[modeArg + 1] || '') : 'v1';
if (!['v1', 'v2'].includes(mode)) throw new Error('unsupported mode: ' + mode);

if (dataset.synthetic !== true) throw new Error('dataset must be synthetic:true');
if (!Array.isArray(dataset.cases) || dataset.cases.length !== 60) throw new Error('expected 60 cases');
const ids = new Set();
for (const c of dataset.cases) {
  if (!c.id || ids.has(c.id)) throw new Error('duplicate/missing case id');
  ids.add(c.id);
  if (!['ja-zh', 'zh-ja'].includes(c.direction)) throw new Error('bad direction: ' + c.id);
  if (!['typing', 'entry'].includes(c.trigger)) throw new Error('bad trigger: ' + c.id);
  if (!['suggest', 'none'].includes(c.expect)) throw new Error('bad expect: ' + c.id);
  if ((c.expect === 'suggest') !== !!c.expected) throw new Error('expect/expected mismatch: ' + c.id);
}
const counts = {
  total: dataset.cases.length,
  positive: dataset.cases.filter((c) => c.expect === 'suggest').length,
  negative: dataset.cases.filter((c) => c.expect === 'none').length,
  directions: Object.fromEntries(['ja-zh', 'zh-ja'].map((d) => [d, dataset.cases.filter((c) => c.direction === d).length])),
};
if (counts.positive !== 30 || counts.negative !== 30 || counts.directions['ja-zh'] !== 30 || counts.directions['zh-ja'] !== 30) {
  throw new Error('dataset balance must be 30/30 and 30/30 per direction');
}

const context = { window: {}, console, JSON, Array, String, Object, Number, Map, Set, Intl };
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'electron', 'workspace', 'inline-assist-core.js'), 'utf8'), context);
const core = context.window.SerapiInlineAssistCore;
vm.runInContext(fs.readFileSync(path.join(ROOT, 'electron', 'workspace', 'inline-assist-v2-core.js'), 'utf8'), context);
const v2 = context.window.SerapiInlineAssistV2;

function eligibleRows(c) {
  // The controller already filters unsaved/dirty rows before its v1 index;
  // the fixture represents that state explicitly as saved:false.
  return (c.rows || []).filter((row) => row.saved !== false);
}

function v1Baseline(c) {
  if (c.trigger === 'typing') {
    const fragment = core.currentFragment(c.targetBefore);
    const input = { hits: c.hits || [], source: c.source, fragment };
    const candidate = core.termPrefixCandidate(input) || core.nearTermCandidate(input);
    if (!candidate) return null;
    return { kind: candidate.kind, targetText: candidate.targetText, suffix: candidate.suffix };
  }
  const candidate = core.sentenceReuseCandidate({
    currentNo: c.currentNo,
    currentSource: c.source,
    rows: eligibleRows(c),
  });
  if (!candidate) return null;
  return { kind: 'sentence-reuse', targetText: candidate.targetText, suffix: candidate.targetText, rowNo: candidate.rowNo };
}

function v2Candidate(c) {
  if (c.trigger === 'typing') {
    const fragment = core.currentFragment(c.targetBefore);
    const input = { hits: c.hits || [], source: c.source, fragment };
    const term = core.termPrefixCandidate(input) || core.nearTermCandidate(input);
    if (term) return { kind: term.kind, targetText: term.targetText, suffix: term.suffix };
  }
  const candidate = v2.pickSentenceCandidate({
    sourceUnits: core.splitSentences(c.source),
    targetBefore: c.targetBefore,
    currentNo: c.currentNo,
    rows: eligibleRows(c),
    hits: c.hits || [],
    allowFull: c.trigger === 'entry',
  });
  if (!candidate) return null;
  return { kind: candidate.kind, targetText: candidate.targetText, suffix: candidate.suffix,
    ...(candidate.rowNo === undefined ? {} : { rowNo: candidate.rowNo }) };
}

function score(candidate, expected) {
  if (!expected) return !candidate;
  if (!candidate) return false;
  if (candidate.kind !== expected.kind || candidate.targetText !== expected.targetText
      || candidate.suffix !== expected.suffix) return false;
  if (expected.rowNo !== undefined && candidate.rowNo !== expected.rowNo) return false;
  return true;
}

const outcomes = dataset.cases.map((c) => {
  const candidate = mode === 'v1' ? v1Baseline(c) : v2Candidate(c);
  const ok = score(candidate, c.expected);
  if (!ok && mode === 'v2' && c.expect === 'suggest') {
    return { id: c.id, direction: c.direction, category: c.category, expect: c.expect, ok,
      result: candidate ? 'wrong-suggestion' : 'none' };
  }
  return {
    id: c.id, direction: c.direction, category: c.category, expect: c.expect, ok,
    result: candidate ? 'suggested' : 'none',
  };
});

const byCategory = {};
for (const o of outcomes) {
  const bucket = byCategory[o.category] || (byCategory[o.category] = { total: 0, correct: 0 });
  bucket.total += 1;
  if (o.ok) bucket.correct += 1;
}
const pos = outcomes.filter((o) => o.expect === 'suggest');
const neg = outcomes.filter((o) => o.expect === 'none');
const positivesHit = pos.filter((o) => o.ok).length;
const falsePositives = neg.filter((o) => !o.ok).length;
const truePositives = positivesHit;
const precision = truePositives + falsePositives ? truePositives / (truePositives + falsePositives) : 0;
const report = {
  mode,
  dataset: counts,
  summary: {
    correct: outcomes.filter((o) => o.ok).length,
    total: outcomes.length,
    positiveHits: positivesHit,
    positiveMisses: pos.length - positivesHit,
    negativePasses: neg.length - falsePositives,
    falsePositives,
    coverage: Number((positivesHit / pos.length).toFixed(4)),
    precision: Number(precision.toFixed(4)),
  },
  byCategory,
  failures: outcomes.filter((o) => !o.ok).map((o) => ({ id: o.id, direction: o.direction, category: o.category, expect: o.expect, result: o.result })),
};

console.log(JSON.stringify(report, null, 2));
