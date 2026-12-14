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

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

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
