# 未发版变更

> 基线：`v2.3.3`
> 最后更新：2026-12-14
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 修复 v2.3.3 发布后报告的两个 Tag Bug：F9 弱编号硬挡（P0 写回预检）与 `<br>` 显示文本规则误分类换行导致编辑器 Tag 全不可见。
- 修复 E276 三个编辑器 Bug：Enter 在真实输入路径从未被拦截（浏览器默认分段残留 `<br>`、光标漂移、显示错乱，并连带写回 nodeType 失败）、点原文 Tag pill 新建规则时显示名称未人读化（`<br>`→`br`）。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待真机 | fix | F9 弱编号放行：已绑定源 occurrence 但缺 output/NumID 的 Tag 允许插入/写回；view readback 接受服务端补发的权威编号；写回预检不再以缺编号单独阻塞 | 待补 | agent | E275，direct 与全空编号文档待真机 |
| 待真机 | fix | Tag 规则换行分类只按内部名匹配，禁止按显示文本匹配；视觉分类保留显示文本匹配 | 待补 | agent | E275 dev 复测通过 |
| 待真机 | fix | Enter 在真实输入路径从未被拦截：contenteditable 在编辑器根，keydown 目标是根不是行，落给浏览器默认 insertParagraph，残留行内 `<br>`、光标漂移、显示错乱，并连带写回 `nodeType` 空指针；改为从 selection 回退解析当前行并加 isComposing 守卫 | 待补 | agent | E276 dev Enter/Backspace/写回链路复测通过 |
| 待真机 | fix | 点原文 Tag pill 新建规则时显示名称自动填原始 displayText（`<br>`），改为剥离 `#NumID` 前缀与尖括号的人读名称（`br`）；定位仍只由规则 pattern（内部名）决定 | 待补 | agent | E276 单测覆盖 |
| 待真机 | fix | E276 遗留边界闭环：弱编号（同名同号）重复 Tag、陈旧 ref、种类不符一律不阻塞写回；编号只标记"相同内容"。绑定分三层：显式 ref 解析 → 种类级绑定（copyOfSource，不占用 occurrence）→ 外来 Tag 按自身身份写回；唯一硬拒绝只剩形不成服务端结构的 Token。桥接 `sourceTagFor` 去重拒绝移除，新增 `foreignSymbolFor`；`verifySymbols` 取消重复消费检查、接受外来 Tag 自身身份 readback | 待补 | agent | E277 dev 真机通过（重复弱编号 Tag 写回+readback 通过） |
| 待真机 | fix | 外来 Tag（原文不存在的种类）改为警告制：写回不阻塞、编辑器内无编号显示，QA 新增「译文包含原文不存在的 tag」明确文案（复用现有 tags 规则管道） | 待补 | agent | E277 lint 单测 + dev lintEngine 端到端通过 |
| 待真机 | fix | 实时 QA lint 在真实页面永远 missing-lint：`bridge-inject.js` 自 7b5c319 起回收模块 window 全局，而 `invokeEngineLint` 只查 `window.__mdLint`；改为优先注册表 `__serapiBridge.require('lint.js')` 回退 | 待补 | agent | E277 dev lintEngine 端到端恢复 |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### Tag 写回 memoQ 语义（E276 遗留边界，E277）

- 背景：用户在 grilling 中确认的 memoQ 语义——编号只表示"与前面是相同内容"，与数量无实质关系；译文 Tag 少/多/重复都不阻塞写回，不符只显示警告，缺 Tag 仅 QA 提示。
- 方案（分类 C，按 ADR-0010 边界执行，grilling 闭合）：弱编号组取消 occurrence 一一对应与重复消费校验；强编号同样不再以 occurrence 阻塞（保留写回保真校验：数量/顺序结构性异常才拒）；无 ref 且种类明确→种类级绑定（canonical 身份，不占用 occurrence）；无 ref 且来源不明→外来 Tag 按自身身份写回；带 ref 但无法解析（陈旧证据）→降级为种类级或外来，不阻塞；唯一硬拒绝只剩 nativeError/形不成结构的 Token。
- Enter 无项目规则时维持全局默认（空键值），不替用户推断（用户 Q3 决策）。
- 守卫：`tests/test_tag_identity.js`、`tests/test_tag_core.js`、`tests/test_tag_write_plan.js`、`tests/test_newline_write_attrs.js`、`tests/test_lint.js`、`electron/tests/workspace-contract.js`；冒烟 E277。
- 附带修复：`invokeEngineLint` 注册表回退（7b5c319 后真实页面实时 QA 全哑）。

### 待规划（本次不实现）

- 默认自带几种换行 Tag，检测项目实际出现的种类，用户选定后项目内默认应用（用户预想，明确推迟，先稳定编辑功能）。

### F9 弱编号放行（P0 写回预检）

- 现象：v2.3.3 后按 F9 永远提示「Tag 原生编号尚未载入，请等段详情加载后重试」；写回被「Tag 缺少可写回的原生引用」拒绝。
- 修复：`f9-insert.js` 的 `selectNext()` 只要 Tag 已绑定源 occurrence（有 `nativeRef.symbol` 且无 `nativeError`）即允许插入，不再要求 output/NumID；`app.js` `missingTagAttrs()` 不再以缺编号单独阻塞；`tag-core.js` `verifySymbols()` 在 view 路径下，期望编号为空而服务端补发同一语义身份编号时接受服务端权威，期望有编号而服务端缺编号仍拒绝（direct 例外不变）。
- 守卫：`tests/test_f9_occurrence.js`、`tests/test_tag_core.js`、`electron/tests/workspace-contract.js`；冒烟 E275。

### Tag 规则 `<br>` 误分类换行

- 现象：项目规则 pattern=`<br>`、分类换行保存后，编辑器内所有显示为 `<br>` 的行内 Tag 被渲染成换行，pill 全部消失、单行原文碎化。
- 根因：`classifyToken()` 的换行分类允许按显示文本匹配；display 只是投影不是语义身份（ADR-0010）。
- 修复：`tag-profile.js` 换行（newline）分类只按 Tag 内部名匹配，其他视觉分类保留显示文本匹配。
- 守卫：`tests/test_tag_profile.js`；冒烟 E275。

### Enter 真实输入路径从未被拦截（E276）

- 现象：按 Enter 加换行后出现光标漂移、显示不正确、行内冒出 `<br>`；随后 Ctrl+Enter 写回失败 `write ERR Cannot read properties of null (reading 'nodeType')`。
- 根因：`editor-actions.js` 的 Enter 分支要求 `event.target.closest('#codePane .target-text')`；contenteditable 在 `.b-target-editor` 根上，真实打字时 keydown 目标永远是根，拦截从未生效，Chrome 默认 insertParagraph 分段：行数 +1、行内残留 `<br>`、光标掉到元素级，模型（seg.tgtRuns/tgtLines）完全未更新，DOM 与模型分歧；畸形 DOM 经 buildTokens 进入写回 token 流，触发 memoQ 页内 `null.nodeType` 空指针。
- 修复：Enter 分支在事件目标位于 `.b-target-editor` 内时，用 `targetElementOf(selection.anchorNode)` 回退解析当前行（与 Backspace 分支同策略），加 `isComposing` 守卫把组词中的 Enter 留给输入法；解析不到行时不拦截。
- 守卫：`tests/test_editor_actions.js`；冒烟 E276（dev 复测：Enter 拦截、0 残留 br、模型与 DOM 一致、Backspace 合并光标正确；写回不再出现 nodeType 错误）。

### 规则对话框显示名称未人读化（E276）

- 现象：点原文 `br` pill 新建规则时，显示名称自动填原始 displayText `<br>`。
- 修复：`tag-core.js` 新增 `suggestRuleLabel(token, value)`：显式 value 优先，否则取 displayValue（已剥 `#NumID` 前缀）再剥尖括号，`</b>`→`b`、`#3 <br>`→`br`；`app.js` `openTagProfileFromPill()` 的兜底规则改用它。定位仍只由规则 pattern（内部名）决定，分类语义不变。
- 守卫：`tests/test_tag_core.js`；冒烟 E276。
