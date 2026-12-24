# 未发版变更

> 基线：`v2.5.1`
> 最后更新：2026-12-24
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- E378：编辑器单列复制（原文/译文列，跨行保留普通 Tag 与换行 Tag 身份）、跨列纯文本回退、自包含 v2 剪贴板 payload（MIME + HTML metadata）与按当前原文校验的粘贴（未匹配 Tag 跳过并计数，换行 Tag 无目的地模板时退化为纯换行）。dev/离线通过，安装版待真机。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| — | — | （2.5.1 条目已折入 CHANGELOG.md 与 docs/RELEASE_2.5.1.md，含 #254–#314 / E326–E374） | — | — | — |
| 待合入 | feat | E378 编辑器单列复制 / 跨行 Tag 剪贴板 / 目的地校验粘贴 | #321（587dba1） | clipboard-dev | 离线/模块通过；安装版待真机（SMOKE E378） |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### E378 编辑器单列复制 / 跨行 Tag 剪贴板 / 目的地校验粘贴

- 类型/分类：feat（用户确认 Q3/Q4A/Q5 的行为变更）；B 类——跨 `clipboard-core.js`、`target-selection.js`、`editor-insert.js` 与 `app.js` 最小接线，不新增模块/IPC/存储/网络。
- 复制：只读所选列（`.source-text` 或 `.b-target-line`）的逐行选区，首尾行按选区裁剪，行间插入换行 token 并裁掉尾部换行；不读取行号、行网格、目标计数、另一列或右侧字数/统计。源列跨行携带普通 Tag 与真实换行 Tag 身份（`srcRuns` 的 newline token / 原生换行 Tag run）；译文列跨行按源换行模板派生身份，无模板时为 `{t:"newline"}`。混合跨列选区只写 `text/plain`，不写 Tag/HTML metadata，并 toast 提示。
- Payload：`application/x-serapi-fragment` v2 JSON `{v:2,kind:"serapi-fragment",mime,text,tokens}`；`text/html` 通过 `data-serapi-fragment`（URL-encoded JSON）与注释镜像携带同一 metadata；`text/plain` 只含可读文本（Tag 为可见标签，不含 token JSON）。不依赖 30s 内存缓存/失焦清空，不写磁盘/localStorage/网络。
- 粘贴（仅译文编辑器）：普通 Tag 用 `TagCore.sourceOccurrences` + `TagCore.bindSourceTags` 按**当前目的地原文**绑定，只插入带 nativeRef 的结果；写回的 foreign-tag 兜底被跳过。换行 Tag 必须匹配当前原文换行模板，否则退化为纯换行。未绑定 Tag 计数并在 N>0 时 toast `跳过 N 个当前原文没有的 Tag`。纯文本/外部 HTML/剥离 metadata 的复制只走纯文本，不猜 Tag、不重建 Tag 胶囊。
- 插入/统计：多行粘贴同步把光标落到新行再插入下一行并跳过延迟聚焦；粘贴/程序化插入后刷新右侧行列统计（`computeLimitSnapshot`/`applyLimitSnapshot`），模型由 DOM 重建保持一致。
- 守卫：`tests/test_clipboard_e378.js`（纯 token 管线 + fake DOM 列选择/跨行/混合/绑定/HTML-only 往返）、`electron/tests/workspace-contract.js`；真机步骤见 `docs/SMOKE.md` E378。
- 真机/状态：离线、模块与静态契约通过；安装版复制/粘贴/跨列/失焦/回读待真机，不得写成已修复。
