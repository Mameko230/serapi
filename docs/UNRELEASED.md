# 未发版变更

> 基线：`v2.2.2` / `b8dbc78`
> 最后更新：2026-12-04
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 同一文档的 TM 命中显示“跳转”；跳转后左栏保留原段/跳转段对比，可一键恢复原左栏。
- 上下方向键跳过 source-only scaffold 行，减少切行/切段误跳。
- 术语详情优先复用命中里的 TB detail；新版详情改走文档 REST，避免旧 QTermService 的 HTTP 401。
- 上下键跨行/跨段保留光标横向位置，不再跳到行头/行尾。
- 标点/引号/术语高亮统一调度并做 range/overlay diff，避免 TB、QA 先后到达时重复刷新。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | feat | 同一文档 TM 命中跳转与左栏对比 | 702cf19 | lead | E177 待验 |
| 待发版 | fix | 上下键跳过 source-only 行 | 702cf19 | lead | E178 待验 |
| 待发版 | fix | 术语详情复用命中 detail / 新版 REST 回退 | 77be699 | lead | E179 待验 |
| 待发版 | fix | 上下键跨行保留横向位置 | 77be699 | lead | E180 待验 |
| 待发版 | fix | 带 Tag 的行按 line-height 分组视觉行 | add048e | lead | E180 待验 |
| 待发版 | perf | 高亮统一调度与 diff | 77be699 | lead | E181 待验 |
| 待发版 | fix | 段详情加载前不重复绘制高亮 | 334cf6a | lead | E181 待验 |
| 待发版 | fix | F9 插入 Tag 后光标停在 Tag 后面 | 9e765dc | lead | E182 待验 |
| 待发版 | fix | TM 详情原文固定为选中命中 | 329ba97 | lead | E183 待验 |
| 待发版 | fix | TB 插入不受 TM 整句模式影响 | d255a20 | lead | E184 待验 |
| 待发版 | fix | 正常配对引号不再显示底色 | 待提交 | lead | E185 待验 |
| 待发版 | fix | Tag 写回前补齐 canonical source symbol | 待提交 | lead | E186 待验 |
| 待发版 | fix | 移除精确语词检索与 Ctrl+Shift+K 文案 | 待提交 | lead | E188 待验 |
| 待发版 | fix | 补全标点覆盖与粘贴刷新 | 待提交 | lead | E189 待验 |
| 待发版 | fix | 全屏/窗口切换重新同步 target overlay | 待提交 | lead | E190 待验 |
| 待发版 | fix | TM 详情保留 Tag/换行样式 | 待提交 | lead | E191 待验 |
| 待发版 | perf | TM 刷新保留选中并做行级差异更新 | 待提交 | lead | E192 待验 |
| 待发版 | fix | TM 插入按 name+display 回映射被剥离的 Tag | 待提交 | lead | E193 待验 |
| 待发版 | fix | bridge 命中 token 保留原始 Tag attributes | 待提交 | lead | E194 待验 |
| 待发版 | fix | 译文 Tag 在行内垂直居中 | 待提交 | lead | E195 待验 |
| 待发版 | fix | QA 缺/多 Tag 定位到对应视觉行 | 待提交 | lead | E196 待验 |

## 详细记录

### feat: 同一文档 TM 命中跳转与左栏对比（702cf19）

- 改了什么：TM 命中带 `documentName` 时显示“跳转”；先按原文/译文匹配当前文档段，必要时按需读全文语料；跳转后左栏显示“原段/跳转段”对比卡。
- 恢复：对比卡提供“恢复原左栏”，回到查询前段、行和段列表滚动位置。
- 边界：只在 `hit.doc` 与当前文档名相同的时候显示；不自动插入、不改写、不抢当前编辑草稿。
- 守卫：`tests/test_hits.js`、sidecar-contract、workspace-contract；SMOKE E177。
- 待真机：真实 memoQ TM 的 `documentName` 字段、重复句、跨窗口。

### fix: 上下键跳过 source-only 行（702cf19）

- 改了什么：`moveTargetCaret` 持续向方向键方向找下一个可编辑 `.target-text`，跳过 `.source-only` scaffold 行；没有可编辑行时才进入相邻段。
- 行为影响：原文比译文多行时，上下键不再把 source-only 行当段边界。
- 守卫：workspace-contract；SMOKE E178。
- 待真机：折行、原文多行/译文单行、段首段尾连续按上下键。

### fix: 术语详情复用命中 detail / 新版 REST 回退（77be699）

- 改了什么：`normalize_hits` 保留 TB `detail`；工作区优先用它，不再额外请求旧详情接口；新版详情缺失时走文档 REST `resources/termbases/<tb>/entries/<id>`。
- 影响：修复新版 TB 详情在命中已显示后仍报 HTTP 401 的问题；不改变写回。
- 守卫：`tests/test_hits.js`、`tests/test_term_detail_new.js`、sidecar/workspace contract；SMOKE E179。
- 待真机：新版文档 TB、只读术语库、会话过期 401。

### fix: 上下键跨行保留横向位置（77be699）

- 改了什么：跨 `.code-row`/跨段时记录 caret viewport x；目标视觉行用 `caretRangeFromPoint` 映射 offset；跨段通过 `_focusX` 传递；视觉行按 line-height 容差分组，Tag pill 与同行文字不再被算成多行。
- 影响：行中间按上下键仍落在对应横向位置；目标行更短时自然落到最近字符/行尾；带 Tag 的行可以正常走出本行。
- 守卫：workspace-contract（`focusTargetLineAtX` / `caretViewportX` / line-height 分组）；SMOKE E180。
- 待真机：折行、原文多行/译文单行、段首段尾、连续上下键。

### fix: 段详情加载前不重复绘制高亮（334cf6a）

- 改了什么：`renderPunctuationView` 在当前段 `_detailLoading` 时直接返回；等 readSegment 完成、权威 DOM 替换后再统一绘制一次。
- 影响：短段切长段、TB/QA 异步到达时，provisional DOM 不再先画一次高亮再被替换；真机测试段切换从 2 次 `punct-full` set 降为 1 次，overlay mutation 0。
- 守卫：workspace-contract；SMOKE E181。

### perf: 高亮统一调度与 diff（77be699）

- 改了什么：`updateCssHighlight` 复用未变化的 range；overlay 节点按 key 复用，不再每次 `innerHTML=""`；term highlight 也走 `scheduleHighlightView` 单一入口。
- 影响：TB、QA 先后到达时不再整批替换已有引号/标点高亮；空 `quote-boundary/error` 不再重复 set。
- 守卫：workspace-contract；SMOKE E181；dev 冒烟记录 range/overlay 变更次数。
- 待真机：长段、术语高亮 + 引号、TB/QA 异步刷新、滚动。

### fix: 带 Tag 的行按 line-height 分组视觉行（add048e）

- 改了什么：`caretVisualLineInfo` 不再按精确 rect top 去重，按 `lineHeight * 0.55` 容差把同一视觉行的文字与 Tag pill 合并。
- 影响：带 Tag 的单行不再被算成 2–3 个视觉行；上下键可以正常走到相邻 target 行/段。
- 守卫：workspace-contract；SMOKE E180；真机测试文档已验证（Tag 行从第 1 行走到第 2 行）。
- 待真机：更多 Tag 形态、连续上下键、行尾/行首。

### fix: F9 插入 Tag 后光标停在 Tag 后面（9e765dc）

- 改了什么：F9 不再用 `execCommand("insertHTML")`，直接在 target line 的 Range 上 `insertNode` 临时包装节点；插入后解包成 Tag pill，并把 collapsed caret 放到 pill 后。
- 影响：行首/行尾边界插入不会跑到 target line 外；不会出现“一处 Tag + 一处游离 Tag”；Backspace 删除 Tag 后胶囊结构不被包装层破坏。
- 守卫：workspace-contract（`data-f9-insert` / `setStartAfter`）；fixture 实测 offset 从原位置 3 到插入后 11；SMOKE E182。

### fix: TM 详情原文固定为选中命中（待提交）

- 改了什么：`hits.js` 对 `segments.source/target` 的 display text 与 symbols 不一致的命中，生成只读 `srcDetailTokens/tgtDetailTokens`；sidecar 透传，详情面板优先使用这组 token，不再拿 symbols 里可能属于当前焦点行的内容。
- 影响：TM 列表原文正确时，详情原文也显示同一个选中命中；插入/Tag plan 仍使用原始 tokens。
- 守卫：`tests/test_hits.js` + sidecar/workspace contract；SMOKE E183。
- 待真机：不同原文 TM、带 Tag 的 TM、切换焦点后详情不漂移。

### fix: TB 插入不受 TM 整句模式影响（待提交）

- 改了什么：`insertHit` 只有 `h.type === "TM"` 时才读取 `wholeInsertMode()`；TB 始终走 `insertTextAtTarget`，即光标处插入，存在选区时覆盖选区。
- 影响：设置里把 TM 改成“覆盖整段”后，TB 插入仍然是光标/选区语义，不会清空整段。
- 守卫：workspace-contract；SMOKE E184。

### fix: 正常配对引号不再显示底色（待提交）

- 改了什么：`quote-pair` 不再创建可见 range；CSS 高亮改为透明。未配对/类型不匹配的 `quote-boundary`、`quote-error` 仍保留 amber 点与浅背景。
- 影响：正常引号默认无底色；只有引号配对有问题时才有提醒。
- 守卫：workspace-contract；SMOKE E185。

### fix: Tag 写回前补齐 canonical source symbol（待提交）

- 改了什么：写回前 `hydrateTargetTagTokens` 把 DOM 中扁平 source tag 字段补成 `attrs/raw`；bridge `sourceTagFor` 同时识别 `displayText/label` 扁平字段，优先复用原文原始 symbol。
- 影响：F9/插入后的 Tag 不会写成裸 `.rxt`；memoQ 目标保留源 Tag 的 NumID、属性与 display text。
- 守卫：`tests/test_newline_write_attrs.js`、workspace-contract；SMOKE E186。
- 待真机：第 5 段插 Tag 后 Ctrl+Enter 确认，engine 目标 Tag 显示与原文一致。

### fix: 移除精确语词检索与 Ctrl+Shift+K 文案（待提交）

- 改了什么：删除精确按钮、`concordanceState.exact`、Ctrl+Shift+K 分支、帮助面板快捷键行；bridge `concordanceReq` 不再接受 exact，服务端查询不再发送引号或 `useQuotes`。
- 影响：Ctrl+K 普通语词检索保留；精确检索入口和相关提示全部消失。
- 守卫：`tests/test_concordance_new.js`、`test_concordance_direction.js`、workspace-contract；SMOKE E188。

### fix: 补全标点覆盖与粘贴刷新（待提交）

- 改了什么：标点检测从硬编码短表扩展到 CJK/全角/半角/Unicode 长尾；CJK/ASCII 引号继续走引号系统；补 `/` `／`、CJK 括号、符号和全半角转换；NBSP 作为半角空格；粘贴/程序化插入显式刷新标点层。
- 影响：复制含半角空格、`/` 等标点的内容后立即出现空格蓝点/标点样式，无需等下一次渲染。
- 守卫：workspace-contract；SMOKE E189。

### fix: 全屏/窗口切换重新同步 target overlay（待提交）

- 改了什么：`resize` 和 `onWindowState` 触发 `syncTargetEditorLayout()`，重新测量 target editor 与行号层。
- 影响：全屏/还原后译文列不再和原文列叠在一起。
- 守卫：fixture resize 实测 overlay left/width 与 target gap 一致；SMOKE E190。

### fix: TM 详情保留 Tag/换行样式（待提交）

- 改了什么：`hitDetailTokensMatch` 只比较 text token 与命中 display；通过后使用完整 token 渲染；换行 Tag 也渲染成 Tag pill。
- 影响：TM 详情和 Ctrl+K 一样能看到 Tag/换行样式，不再回退成纯文本。
- 守卫：fixture TM token 渲染实测 tag-pill；SMOKE E191。

### perf: TM 刷新保留选中并做行级差异更新（待提交）

- 改了什么：命中增加稳定 identity；刷新前后恢复选中；`renderHits` 只在签名变化时提交，复用行节点，保留滚动/焦点；有旧数据时前台刷新不再先清空显示 loading。
- 影响：选中非默认 TM 后不会被后台刷新打回第一条；20s 自动刷新内容不变时无视觉重建。
- 守卫：fixture 选中第 2 条后后台 force 刷新仍选中第 2 条，首节点复用；workspace-contract；SMOKE E192。

### fix: bridge 命中 token 保留原始 Tag attributes（待提交）

- 改了什么：`bridge/symbols.js` 的 `tokens()` 把 raw symbol 的 `attributes` 复制到 `attrs.attributes`，并去掉无 close/open 语义的固定 `tagKind:"empty"`；name+display fallback 保留为防御。
- 影响：TM hit source/target Tag 与编辑区 source Tag 的完整 `tagSignature()` 可精确相等，插入不再依赖 fallback 也保留 Tag。
- 守卫：`tests/test_symbols.js`、`tests/test_new_editor_hits.js`；SMOKE E194。

## 贡献者填写模板

```markdown
| 待发版 | feat/fix/perf/docs | 一句话标题 | `PR #` / `commit` | 作者 | E编号/无 |
```

并在“详细记录”补：改了什么、用户可见影响/P0 影响、守卫、待真机、需要同步的文档。

## Release manager 收尾

发版时：

1. 从本文件整理 `## 待发版摘要` 到 `docs/RELEASE_$ver.md`；
2. 把用户可见条目移入 `CHANGELOG.md` 的对应版本；
3. 清空本文件的待发版条目，保留模板；
4. 更新 `HANDOFF.md` 的当前版本、Release 和待真机；
5. 确认 `tests/test_release_ready.py` 通过。
