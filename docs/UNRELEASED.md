# 未发版变更

> 基线：`v2.5.1`
> 最后更新：2026-12-24
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- **E379 单字中文术语高亮**：TB 命中里的单字汉字术语（常见汉字、扩展 A、兼容汉字及增补平面汉字）现在会进入 CSS Custom Highlight；单 ASCII 字母/数字/标点/空白及其他单字符仍排除，双字及以上术语、去重、最长优先与每侧 80 条上限不变。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | 修复 | E379 单字中文术语高亮（TB 命中仅一个汉字时也高亮；单字母等仍排除） | 本 PR（`fix/single-char-term-highlight`） | term-fixer | 离线单测 + fake DOM apply 通过；真实应用/安装版待真机 |
| — | — | （2.5.1 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.5.1.md，含 #254–#314 / E326–E374） | — | — | — |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### E379 单字中文术语高亮（2026-12-24，待发版）

- **根因**：`electron/workspace/term-highlight.js` 的 `termsForSide()` 只收 `term.length >= 2` 的 TB 术语，单字汉字在构造 CSS Custom Highlight range 之前就被丢弃。核查 `bridge/hits.js` / `bridge/hits_api.js`、`electron/sidecar.py` 的 TB 命中归一化，以及 `termsForSide`/`terms`/`apply` 全链路：没有其他术语长度门槛，这是唯一闸门。
- **修复**：新增 `isHighlightableTerm()`：按 `Array.from(term)` 的 Unicode 码点计数，`>= 2` 保持不变；恰好 1 个码点时仅放行 `\p{Script=Han}`（常见汉字、扩展 A、兼容汉字、增补平面/astral 汉字均覆盖）。单 ASCII 字母/数字/标点/空白及其他单字符（假名、谚文、emoji 等）仍排除。`termsForSide` 与派生的 `terms()` 共用该规则；去重、最长优先排序、每侧 80 条上限和 ranges/overlaps 逻辑未改。
- **数据流向**：仅在本地渲染进程内对已有 TB 命中文本做字符判定与高亮，不新增读取、网络、IPC、存储、日志或遥测。
- **守卫**：`tests/test_term_highlight.js`（纯 `termsForSide`/`terms`：单字常见/扩展 A/兼容/增补平面汉字通过，单字母/数字/标点/空白/假名/谚文/emoji 排除，重复去重、最长优先、80 条上限；另以 fake DOM 断言单字汉字生成 CSS Custom Highlight range、同文本单字母不生成）、`tests/test_term_highlight_cross_node.js`、`tests/test_term_overlap_index.js`、SMOKE E379。
- **最小验证**：修复前 `node tests/test_term_highlight.js` 失败（`termsForSide('src')` 实际 `[]`，期望 `['猫','㐀','\uF900']`）；修复后同一命令通过。
- **全量门禁**：`python scripts/check_arch.py`、`python tests/run_all.py --full`、`cd electron && npm test` 见 PR 最终结果。
- **待真机**：真实 memoQ 页面/安装版确认单字中文 TB 术语出现高亮、单 Latin 字母不出现（`docs/SMOKE.md` E379）；当前仅离线单测 + fake DOM。
- **回滚**：还原 `term-highlight.js` 的 `isHighlightableTerm()` 为原 `term.length >= 2` 判断，并回退测试与账本即可；无数据/存储/协议迁移。
