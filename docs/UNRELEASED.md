# 未发版变更

> 基线：`v2.3.3`
> 最后更新：2026-12-15
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 修复 v2.3.3 发布后报告的两个 Tag Bug：F9 弱编号硬挡（P0 写回预检）与 `<br>` 显示文本规则误分类换行导致编辑器 Tag 全不可见。
- 修复 E276 三个编辑器 Bug：Enter 在真实输入路径从未被拦截（浏览器默认分段残留 `<br>`、光标漂移、显示错乱，并连带写回 nodeType 失败）、点原文 Tag pill 新建规则时显示名称未人读化（`<br>`→`br`）。
- 修复 E279 两个编辑器 Bug：emoji 等非 BMP 字符写回导致 memoQ 整体 400（symbol 改按 UTF-16 码元拆分）；Ctrl+A 全选 + Backspace 内容清空但换行行残留（全选删除折叠为单一空行，Undo 可恢复）。
- 更新弹窗启动安装后，迟到的下载进度不再覆盖安装状态。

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
| 待真机 | fix | E279：译文非 BMP 字符（emoji 等）写回整体 400——symbol 按码点切分产生超 UInt16 值，改为按 UTF-16 码元切分（代理对拆两个 symbol）；Ctrl+A 全选删除覆盖全部行时折叠为单一空行（换行 Tag 与 pill 一并删、Undo 可恢复），部分选择仍保行；顺带修复 Ctrl+A 拦截门对 contenteditable 根恒为 null 从未生效的问题 | 待补 | agent | E279 dev 真机通过 |
| 待真机 | fix+feat | E278 Tag 规则体系重构：砍掉 `mq:rxt` 家族兜底规则（未配置 Tag 按 memoQ 原样渲染）；存储改两层「全局自定义（出厂只播种 `mq:ch` 换行）+ 项目」，旧 `serapi:tagRules` 一次性自动迁移并入全局层；规则新增可选「显示内容条件」，点原文 Tag 未命中时按具体身份（内部名+显示内容）新增，命中则编辑原层规则；新规则可选保存到全局/项目；编辑器字段按分类显隐；Tag 规则与字数限制分双 Tab | 待补 | agent | E278 dev 待真机 |
| 待发版 | fix | R2 行文本差异允许写回，修复 Ctrl+S/确认静默跳过 | 待提交 | lead | E261 |
| 待发版 | fix | Engine 网页端 input/状态变化触发实时行刷新 | 待提交 | lead | E262 |
| 待发版 | fix | TM/TB 请求显式使用 rowId，修复长文档术语漏检 | 待提交 | lead | E263 |
| 待发版 | fix | 更新弹窗忽略成功回执前迟到的旧进度 | 待提交（关联 #110） | Cindy | `tests/test_update_overlay.js` / E246；Setup 更新链路待验 |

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

### Tag 规则两层模型与具体身份绑定（E278）

- 背景：用户点原文 `<br>` Tag 改分类保存后，整个 `mq:rxt` 家族（含 19 行末尾内容不同的 Tag）被误识别为换行——规则匹配粒度是家族名，且编辑的是内置兜底规则本身。
- 方案（分类 B，grilling 闭合）：① 砍掉 `mq:rxt` 占位变量兜底规则，`placeholder` 分类无结构行为，未配置 Tag 走 `kind:"normal"` 按 memoQ 原样渲染（投影公式 `#编号 + 键值` 不变，F9 走 tag-core 源身份绑定、与规则无关，均已核实）；② 存储改两层——全局自定义层（`serapi:tagProfile:global`，首次运行播种唯一出厂规则 `mq:ch` 换行，之后用户可改可删）+ 项目层，优先级 项目 > 全局，均持久化；③ 旧 `serapi:tagRules` 一次性自动迁移并入全局层（幂等标记，原 key 保留可回滚，「导入旧全局规则」按钮随之移除）；④ 规则模型新增可选 `display` 条件：带条件时内部名与显示内容同时命中才算，点原文 Tag 新建默认绑定具体身份；换行分类的 name 绑定不变（ADR-0010），display 只起收窄作用；⑤ 点 pill 流程：命中规则（具体或用户自建家族规则）→ 编辑并保存回原层（UI 标注全局/项目）；未命中 → 新增表单预填具体身份，保存时用户选项目/全局；⑥ 编辑器字段按分类显隐（换行只留名称/QA 等），Tag 规则与字数限制分双 Tab。
- 守卫：`tests/test_tag_profile.js`、`electron/tests/workspace-contract.js`；冒烟 E278。
- 数据流：规则只存本机 localStorage，无新网络目的地；旧项目 profile 中引用 `builtin:variable:rxt` 的覆盖/删除项成为无害残留。


### emoji 写回 400 与 Ctrl+A 全选删除（E279）

- 现象①：译文插入 emoji（U+1F631 等非 BMP 字符）后写回，memoQ 服务端整个 PUT 400——`symbols[122]` 无法转 `System.UInt16`。
- 根因①：`bridge/segment_view.js` 用 `Array.from + codePointAt` 按码点切分文本，码点 >0xFFFF 产生超出 UInt16 的 symbol value；memoQ 线格式是 UTF-16 码元。
- 修复①：改 `for + charCodeAt` 按码元切分，代理对自然拆成两个 symbol。bundle 注入在应用启动时一次性读取缓存，改后必须重启应用生效。
- 现象②：Ctrl+A 全选 + Backspace，内容清空但换行行结构全部残留；进一步发现 Ctrl+A 拦截门 `targetElementOf(event.target)` 对 contenteditable 根恒为 null，真实按键路径下应用拦截从未生效，全部落给浏览器默认。
- 修复②：`editor-actions.js` Ctrl+A 门回退 selection 锚点解析（与 Enter/Backspace 分支同策略）；`target-edit.js` 删除路径把浏览器默认全选的根端点 range（`(editor,0)-(editor,childNodes.length)`）解析为首/末行（仅全覆盖时，部分覆盖维持原样返回）；选择覆盖全部行时折叠为单一空行（换行 Tag 与普通 pill 一并删除，Undo 一步恢复），部分选择永远保行。grilling 已与用户确认该语义。
- 守卫：`tests/test_newline_write_attrs.js`、`tests/test_target_edit.js`、`tests/test_editor_actions.js`；冒烟 E279（dev 真机：emoji 写回保存成功、删除恢复；全选删除→单行→Undo 恢复基线一致）。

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
