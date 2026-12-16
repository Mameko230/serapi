// E296 守卫：模块接线契约。
// app.js 拆分后各 owner module 经 window.Serapi*.create({ deps }) 注入依赖。
// #168 曾把 `$, $$, esc` 误写为 `$, $, esc`（重复键合法、漏传 $$），运行时
// markTargetLine 抛 "$$ is not a function"，高亮与 currentLine 全面失步。
// 本测试静态校验：每个 create 调用点 (1) 不得有重复键；(2) 模块体内
// 非可选的 deps.X 消费必须都在实参里显式传入。可选 = 源码中以
// typeof/if/&& 守卫的形式访问的 deps。
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'workspace', 'app.js'), 'utf8');

// ---------- 工具：带字符串/模板感知的花括号匹配 ----------
function matchBraces(src, openIdx) {
  let depth = 0;
  let state = 'normal'; // normal | sq | dq | tpl
  const tplStack = [];
  for (let i = openIdx; i < src.length; i++) {
    const c = src[i];
    const n = src[i + 1];
    if (state === 'sq') { if (c === '\\') i++; else if (c === "'") state = 'normal'; continue; }
    if (state === 'dq') { if (c === '\\') i++; else if (c === '"') state = 'normal'; continue; }
    if (state === 'tpl') {
      if (c === '\\') { i++; continue; }
      if (c === '`') { state = tplStack.length ? 'tpl' : 'normal'; if (!tplStack.length) state = 'normal'; else state = tplStack.pop(); continue; }
      if (c === '$' && n === '{') { tplStack.push('tpl'); state = 'normal'; depth++; i++; continue; }
      continue;
    }
    // normal
    if (c === "'") { state = 'sq'; continue; }
    if (c === '"') { state = 'dq'; continue; }
    if (c === '`') { state = 'tpl'; continue; }
    if (c === '/' && n === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && n === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i++; continue; }
    if (c === '{' || c === '(' || c === '[') depth++;
    else if (c === '}' || c === ')' || c === ']') {
      depth--;
      if (depth === 0) return i;
      if (c === '}' && tplStack.length) { state = 'tpl'; tplStack.pop(); }
    }
  }
  return -1;
}

// ---------- 提取 app.js 里所有 window.Serapi*.create({...}) ----------
// 匹配两种形态：const x = window.SerapiX.create({ ... }) 与 window.SerapiX.create({ ... })
const callRe = /(?:=\s*|[^\w$])window\.(Serapi[A-Za-z0-9]+)\.create\(\s*\{/g;
const callSites = [];
let m;
while ((m = callRe.exec(app)) !== null) {
  const openIdx = app.indexOf('{', m.index);
  const closeIdx = matchBraces(app, openIdx);
  assert.ok(closeIdx > 0, `unbalanced create() object for ${m[1]}`);
  callSites.push({ name: m[1], body: app.slice(openIdx + 1, closeIdx), index: m.index });
}

// ---------- 顶层键解析（按顶层逗号切分） ----------
function topLevelKeys(body) {
  const keys = [];
  let depth = 0, state = 'normal';
  const tplStack = [];
  let segStart = 0;
  const parts = [];
  for (let i = 0; i <= body.length; i++) {
    const c = body[i];
    if (i === body.length) { parts.push(body.slice(segStart)); break; }
    if (state === 'sq') { if (c === '\\') i++; else if (c === "'") state = 'normal'; continue; }
    if (state === 'dq') { if (c === '\\') i++; else if (c === '"') state = 'normal'; continue; }
    if (state === 'tpl') {
      if (c === '\\') { i++; continue; }
      if (c === '`') { state = tplStack.length ? 'normal' : 'normal'; state = 'normal'; continue; }
      if (c === '$' && body[i + 1] === '{') { tplStack.push('tpl'); state = 'normal'; depth++; i++; continue; }
      continue;
    }
    if (c === "'") { state = 'sq'; continue; }
    if (c === '"') { state = 'dq'; continue; }
    if (c === '`') { state = 'tpl'; continue; }
    if (c === '/' && body[i + 1] === '/') { while (i < body.length && body[i] !== '\n') i++; continue; }
    if (c === '{' || c === '(' || c === '[') depth++;
    else if (c === '}' || c === ')' || c === ']') {
      depth--;
      if (c === '}' && tplStack.length) { state = 'tpl'; tplStack.pop(); }
    } else if (c === ',' && depth === 0) {
      parts.push(body.slice(segStart, i));
      segStart = i + 1;
    }
  }
  for (const part of parts) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    // 取顶层第一个冒号前的标识符；没有冒号则为简写键
    let d = 0, st = 'normal';
    let key = null;
    for (let i = 0; i < trimmed.length; i++) {
      const c = trimmed[i];
      if (st === 'sq') { if (c === '\\') i++; else if (c === "'") st = 'normal'; continue; }
      if (st === 'dq') { if (c === '\\') i++; else if (c === '"') st = 'normal'; continue; }
      if (c === "'") { st = 'sq'; continue; }
      if (c === '"') { st = 'dq'; continue; }
      if (c === '(' || c === '{' || c === '[') d++;
      else if (c === ')' || c === '}' || c === ']') d--;
      else if (c === ':' && d === 0) { key = trimmed.slice(0, i).trim(); break; }
    }
    if (key === null) key = trimmed;
    const keyMatch = key.match(/^([A-Za-z_$][\w$]*)\s*(\(\s*\))?\s*$/);
    assert.ok(keyMatch, `无法解析 create 实参键: "${key.slice(0, 60)}"`);
    keys.push(keyMatch[1]);
  }
  return keys;
}

// ---------- 模块名 → 文件 + deps 消费分析 ----------
const workspaceDir = path.join(root, 'workspace');
const moduleGlobals = new Map(); // globalName -> { file, requiredDeps }
for (const file of fs.readdirSync(workspaceDir).filter(f => f.endsWith('.js'))) {
  const src = fs.readFileSync(path.join(workspaceDir, file), 'utf8');
  const exportMatch = src.match(/^\s*window\.(Serapi[A-Za-z0-9]+)\s*=/m);
  if (!exportMatch) continue;
  const globalName = exportMatch[1];
  // 只分析 create(deps) 函数体：模块级辅助函数可能自带 deps 形参（如
  // f9-insert 的 selectNext(sourceTags, targetTags, deps)），不属于注入依赖。
  const createMatch = src.match(/function\s+create\s*\(\s*deps\s*\)\s*\{/);
  const scope = createMatch ? src.slice(createMatch.index, matchBraces(src, src.indexOf('{', createMatch.index)) + 1) : src;
  const consumed = new Set();
  for (const dm of scope.matchAll(/deps\.([A-Za-z_$][\w$]*)/g)) consumed.add(dm[1]);
  // 可选依赖：typeof deps.X / deps.X && / if (deps.X / deps.X ?
  const optional = new Set();
  for (const om of scope.matchAll(/typeof\s+deps\.([A-Za-z_$][\w$]*)/g)) optional.add(om[1]);
  for (const om of scope.matchAll(/if\s*\(\s*deps\.([A-Za-z_$][\w$]*)/g)) optional.add(om[1]);
  for (const om of scope.matchAll(/deps\.([A-Za-z_$][\w$]*)\s*(&&|\?)/g)) optional.add(om[1]);
  for (const om of scope.matchAll(/deps\.([A-Za-z_$][\w$]*)\s*\?\s*/g)) optional.add(om[1]);
  const required = [...consumed].filter((d) => !optional.has(d));
  moduleGlobals.set(globalName, { file, required });
}

// ---------- 校验 ----------
assert.ok(callSites.length >= 10, `create 调用点过少（${callSites.length}），解析可能失效`);
const problems = [];
for (const site of callSites) {
  const keys = topLevelKeys(site.body);
  const seen = new Set();
  for (const k of keys) {
    if (seen.has(k)) problems.push(`${site.name}: 重复键 "${k}"（E296 同类笔误）`);
    seen.add(k);
  }
  const mod = moduleGlobals.get(site.name);
  if (!mod) { problems.push(`${site.name}: 未在 workspace/*.js 找到模块导出`); continue; }
  for (const dep of mod.required) {
    if (!seen.has(dep)) problems.push(`${site.name}: 消费 deps.${dep} 但 create 实参未传入（${mod.file}）`);
  }
}

if (problems.length) {
  console.error('MODULE WIRING CONTRACT FAILED:');
  for (const p of problems) console.error('  - ' + p);
  process.exit(1);
}
console.log('MODULE_WIRING_CONTRACT: PASS');
