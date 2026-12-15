# 未发版变更

> 基线：`v2.3.5`
> 最后更新：2026-12-15
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 暂无。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| TBD | 修复 | 行首退格删换行合并后光标落行尾、连续删换行要手动移光标，且第二次退格不合并（E291）：合并后 `focusTargetLine(idx-1, false)` 落行尾改 `true`；更深层是 E290 回归——`renderEditor` 重建 DOM 移除聚焦行同步触发 focusout-reconcile，在半拆除的旧 DOM 上收编、把刚合并的模型顶回旧行数。修复：合并后光标落合并行行首；`renderEditor` 渲染期间置 `editorRendering` 位，editor-input 的 focusout 门渲染中跳过（finally 复位） | TBD | Kimi | dev CDP 实测两次行首退格 3→2→1 行、光标均落行首；`tests/test_target_edit.js`、`tests/test_editor_input.js`、`tests/test_e290_reconcile.py` |
| TBD | 修复 | 跨行选中删除只删内容留行壳、换行 Tag 从行结构再生（E292）：删除语义改为「删除即合并」——首行留选区起点前内容、末行留终点后内容、中间行（含 pill）整体移除、末行残余并入首行、光标落合并点；移除 `isWholeEditorDelete` 全选特判（全选=删全部+边界合并，自然坍缩一空行，少一条路径） | TBD | Kimi | dev CDP 实测段 102 三行跨选删除 3→1 行；`tests/test_target_edit.js` |
| TBD | 修复 | IME 转换中切走丢字（E290，P0-03）：IME preedit 只存在于 DOM（`isComposing` input 早退，model/草稿/保护门全程无感知），切走即被销毁。修复：`selectSegment` 冲刷前先 `editorInput.reconcile(previous)`——DOM 与 model 不一致即收编进 model 并置脏，走正常草稿冲刷；dev 实测浏览器在 focusout 与 click 之间就丢弃组合，selectSegment 来不及，第二版在 editor-input focusout 捕获阶段立即收编；第三版：CDP 可信鼠标事件实测 focusout 的 event.target 是 contenteditable 根（行不可聚焦），focusout 门只认 `.target-text` 把正常失焦全挡掉（与 E276 Enter 拦截同族根因），门改为按 `.b-target-editor` 判断（PR #160 + #161 + 本 PR） | TBD | Kimi | CDP 可信鼠标事件：修复前点走即丢/修复后 focusout 即收编置脏；dev 待用户复测 |
| TBD | 修复 | 「草稿已保存」指示不诚实/不更新（E289，P0-02）：打字后 280ms 内切走时，切行冲刷（saveNow）从不更新右下角指示，用户永远看不到保存发生；且落盘被 E280 基线规则拒存时旧代码同样不吱声，指示可能与真实状态相反。修复：saveDraft 报告真实落盘结果，saveNow 与防抖路径统一诚实指示（拒存显示「草稿未落盘（等待段详情）」） | TBD | Kimi | 离线守卫通过；dev 待用户复测 |
| TBD | 修复 | 打字后立刻切段，切回发现刚打的字消失（E288）：签名变化的引擎刷新走 `applySnapshot` 整快照替换只保留 status，非活动行的未保存编辑随段对象被抹掉（刷新守卫只保护活动行），草稿在基线未知时又静默拒存。修复：刷新路径替换前按 key 捕获本地编辑态并尽力落盘草稿，替换后恢复到新对象（local-edit-state 模块） | TBD | Kimi | 页面内机制复现：修复前丢字/修复后保留；dev 真机待用户复测 |
| TBD | 修复 | 弱编号同名同号多匹配拒绝写回（E287）：原文多个内容一致的弱编号 br 时，Enter 产生的 `copyOfSource` 副本/坐标错位/陈旧 ref 在桥接全扫描命中多匹配被「无法唯一对应原文 occurrence」拒绝。改为 ref.symbol 已证内容一致时任一匹配等价：优先未消费匹配，耗尽后重复末位（与写计划 extraTemplate 取末位约定一致），对齐 E277「重复 occurrence/弱编号一律不阻塞」共识 | TBD | Kimi | 干跑真实段 705 通过（未写回）；dev Ctrl+S 待用户复测 |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### 待规划（持续有效，未排期）

- 默认自带几种换行 Tag，检测项目实际出现的种类，用户选定后项目内默认应用（用户预想，明确推迟到编辑功能稳定之后）。
- tag-projection 刷新路径 `data-label`/`title` 写入未转义的原始标签文本（无注入风险，仅 dataset 取值不一致），下轮随 pill 渲染统一收敛。
