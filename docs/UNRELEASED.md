# 未发版变更

> 基线：`v2.4.0`
> 最后更新：2026-12-17
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- E306 真实 IME 上屏后收编与程序化编辑前 flush，修复真实 IME 吞字（B 类，P0-03 缺陷修复）
- E307 深段启动首屏不闪前窗：boot 隐藏 + 目标块早期预取（B 类，无持久内容缓存）
- E308 标点分类移除全角/CJK 整块误判：全角字母/数字与 CJK 文字标记不再当标点/转半角（A 类）
- E309 全角拉丁字母/数字归 Latin script run，不再被 CJK 字体块吞掉（A 类）

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| — | — | （2.4.0 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.4.0.md，含 #199–#214 / E302–E305） | — | — | — |
| 本 PR | B 类修复 | E306 真实 IME 上屏后收编 + 程序化编辑前 flush + Enter 建行 clean-text | #216 / 本 PR | agent | 离线 153/153、Electron 12/12、check_arch PASS；dev CDP 合成通过，物理 IME/安装版待 |
| 本 PR | B 类修复/优化 | E307 深段启动首屏不闪前窗：隐藏至记忆段恢复 + 目标块早期预取（不等暂态 total） | #217 / 本 PR | agent | 离线 153/153、Electron 12/12、check_arch PASS；dev 3 次重载首次可见即记忆段，待真机/安装版 |
| 本 PR | A 类修复 | E308 标点分类移除全角/CJK 整块误判；全角字母不再当标点/转半角 | #218 / 本 PR | agent | 离线 153/153、Electron 12/12、check_arch PASS；安装版目检待 |
| 本 PR | A 类修复 | E309 全角拉丁字母/数字归 Latin script run（不改变全角标点/半角片假名 CJK 归类） | #219 / 本 PR | agent | 离线 153/153、Electron 12/12、check_arch PASS；安装版目检待 |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### 待合入：E306 真实 IME 上屏后收编与吞字（B 类，P0-03）

- 背景：用户 MTPE 中补或改一个字后继续往下编辑，几秒后回看发现该字被吞（真实中文输入法，严重）。E284/E290/E297/E299 的守卫没有覆盖真实 composition 事件链。
- 根因：Chromium 最终 composition `input` 在 `compositionend` 前且 `isComposing=true`，`editor-input.handle` 早退；`compositionend` 只清状态，未把已上屏 DOM 收编进 model；E299 在 Enter 建行/行合并等程序化编辑触发 model 权威重绘时，跳过 DOM 收编并用陈旧 model 覆盖已上屏文本；`insertLineBreak` 仍用 raw `textContent`，Tag 徽章可能进入 `tgtLines/tgt`。
- 实现：`editor-input.commit` 复用 handle 的收编/置脏/草稿/高亮路径，compositionend 捕获阶段先收编；Enter 建行、行合并、结构化删除前 commit；editor-actions/workspace-panels 用编辑器组合状态让给 IME；Enter 建行的 before/after 文本改用干净 token→runs 投影。保持写回、确认与草稿三态语义，不改 IPC/存储/网络。
- 守卫：`tests/test_editor_input.js`（compositionend 上屏/空组合/归属）、`tests/test_editor_insert.js`（commit 顺序、干净文本、组合中拒绝）、`tests/test_target_edit.js`（merge 前 commit、组合中拒绝）、`tests/test_editor_actions.js`（组合状态守卫）、`tests/test_e283_write_guards.py`、`tests/test_e290_reconcile.py`。全量 153/153，`check_arch` PASS，Electron 12 契约 PASS。
- dev 复现（2500 段测试文档第 2 段，CDP 合成 1 字，无服务端写回，测试行/草稿已恢复）：修复前 compositionend 后 model 57 不变、DOM 行 22→23、dirty=false，切到下一行按 Enter 后回 22 丢字；修复后 compositionend 即 model=58、dirty/userEdited=true、localEditSeq=1，Enter 后第 0 行保持 23、新行建立、localEditSeq=2。
- 待真机：物理中文 IME + 安装版按 `docs/SMOKE.md` E306 复测 MTPE 填/改字→换行/续写/数秒回看、真实 Tag 行 Enter、组合中 Enter/Ctrl+S/Ctrl+Enter/切段/远端刷新。未真机前只写“已实现，待真机验证”。

### 待合入：E307 深段启动首屏不闪现与目标块预取（B 类）

- 背景：记忆深段启动时先画出首窗口再跳到记忆段；用户要求消除这段错误首屏闪烁，并尽量不等 `listRows` 的暂态 total 就准备目标窗口。
- 根因：boot 在 `restoreRememberedRow` 之前先 `renderSegmentList/renderEditor`；`loadEngineSnapshot` 启用虚拟脚手架时也会提前渲染；E302 的恢复要等 total 权威后才加载目标块，期间浏览器已经绘制首窗口。
- 方案：A（未采用）只隐藏首屏、仍等 total 权威后恢复；B（采用）隐藏首屏 + 目标 row 的 boot 预取。boot 在 `loadWorkspaceSnapshot` 后立刻并行发起目标块请求（`segment-select.preloadRememberedRowForBoot` → `engine-sync.preloadRememberedBlock` → `virtual-block.preload`），直接 `windowRows` + `workspace.normalize`，不等待 total；目标 key 校验通过后才扩展暂态脚手架并合并，失败回落 E302 pending restore。
- 实现：boot 期间给 body 加 `workspace-booting`，CSS 隐藏 `.workspace`，直到恢复完成才移除；目标块复用既有内存虚拟块缓存，不新增持久内容缓存/localStorage key/网络目的地；不自动激活 Engine 行，不改写回/确认/草稿/记忆语义。
- 守卫：`tests/test_segment_memory.js`（boot 顺序、隐藏、预取接线、已加载行跳过、虚拟目标、记住开关、CSS）、`tests/test_virtual_block_generation.js`（不等 total 扩脚手架、key 不符拒绝、代次丢弃）。全量 153/153、`check_arch` PASS、Electron 12 契约 PASS。
- dev 探针（2500 段测试文档、记忆深段 1040、Engine 窗口回到首行后重载 3 次、禁用缓存）：改前首次可见是首窗口行 1..6（281/355/408ms），记忆段 427/440/510ms 才可见；改后首次 DOM 仍需绘制首窗口但被 `workspace-booting` 隐藏（147/280/335ms），首次可见即记忆段附近窗口（397–437ms），未再闪首窗口。小样本，目标可见时间与改前同量级，不宣称大幅提速；确定收益是消除错误首屏。
- 待真机：安装版冷/热启动与工作区重载按 `docs/SMOKE.md` E307 复测；Engine 未就绪进入空分支的冷启动仍走既有 home/自动恢复路径，需一并复核。未真机前只写“已实现，待真机验证”。

### 待合入：E308 标点分类不再整块误判全角/CJK 文本（A 类）

- 背景：`punctKind` 把整个 U+FF01–U+FF5E 与 U+3000–U+303F 块当作全角标点，全角拉丁字母/数字（如 `Ｐ`/`Ｓ`/全角数字）进入 `punct-full` 并会被转换提示转成半角；`々`、`〆`、`〇`、`〡–〩`、组合记号及部分 CJK 符号也被误判。用户此前截图中的 `P.S.` 的 `S` 绿色底为选区记忆高亮，不在本修复范围，不改变选区记忆行为。
- 修复：`punctKind` 不再按整块判定；保留显式标点/转换符号表、Unicode P 类别与既有 FE 兼容标点块；`punctReplacement` 的 FF 范围 fallback 先经 `punctKind` 判断，避免把全角字母/数字转半角。实际全角标点（如 `！`/`＋`/`～`/`＃`）仍正常高亮和转换。
- 守卫：`tests/test_punctuation_core.js` 覆盖 `Ｐ．Ｓ．`、全角字母/数字、`々`/`〆`/`〇`/杭州数字/组合记号、CJK 非标点符号、实际标点仍识别/转换、`punctReplacement` 不转换全角字母；修复前 U+FF10 等失败，修复后通过。全量 153/153、`check_arch` PASS、Electron 12 契约 PASS。
- 待真机：安装版目检标点模式下的全角拉丁/CJK 文本与实际标点；确认转换/提示只作用于真实标点。未安装版目检前只写“已实现，待验证”。

### 待合入：E309 全角拉丁字母/数字归 Latin script（A 类）

- 背景：全局 Latin 字体只作用于 `splitScriptRuns` 产生的 Latin run；`splitScriptRuns` 将 U+FF00–FFEF 整块归 CJK，全角 ASCII 字母/数字（U+FF21–FF3A、U+FF41–FF5A、U+FF10–FF19）也被归入 CJK 字体。
- 修复：`LATIN_SCRIPT_CHAR` 增加全角字母/数字范围，并在 `splitScriptRuns` 中先于宽泛 CJK 块判定；半角片假名（U+FF61–FF9F）与全角标点/符号仍归 CJK。`tag-render` 的 `.font-latin` 投影随之生效，终端/术语高亮不新增逻辑。
- 守卫：`tests/test_font_settings.js` 覆盖全角 `ＰＳ１２３` 整体成 Latin run、中文混合、半角片假名仍 CJK、全角标点仍 CJK；修复前全角字母/数字得到 `cjk`，修复后得到 `latin`。全量 153/153、`check_arch` PASS、Electron 12 契约 PASS。
- 待真机：安装版目检源/译文中的全角拉丁字母/数字使用 Latin 字体设置，同时全角标点/半角片假名仍按 CJK 字体显示。未安装版目检前只写“已实现，待真机验证”。

### 待规划（持续有效，未排期）

- 默认自带几种换行 Tag，检测项目实际出现的种类，用户选定后项目内默认应用（用户预想，明确推迟到编辑功能稳定之后）。
