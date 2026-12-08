# 未发版变更

> 基线：`v2.3.1`
> 最后更新：2026-12-08
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 暂无。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | fix | PERF_ON 下 hits 计时变量未声明导致永久 loading | 待提交 | lead | E260 |
| 待发版 | fix | hits 加载的 workspace host 调用加超时 | 待提交 | lead | E260 |
| 待发版 | fix | 冷启动/切段 TM/TB 永久 loading（残留 key/Engine API 超时） | 待提交 | lead | E260 |
| 待发版 | fix | 切段/自动跳段 TM/TB 重复刷新与高亮抖动 | 待提交 | lead | E259 |
| 待发版 | fix | 选段立即发起 TM/TB hits，缩短无命中 loading | 待提交 | lead | E258 |
| 待发版 | fix | 跨 text node 的符号+英文术语高亮 | 待提交 | lead | E258 |
| 待发版 | fix | 详情字号设置、深色 diff、相似句默认横向、延迟刷新 caret | 待提交 | lead | E257 |
| 待发版 | docs | 文档账本瘦身与归档（2.3.1 窗口） | 待提交 | lead | 无（文档） |
| 待发版 | fix | TM/TB 详情可读性与相似句布局 | 待提交 | lead | E256 |
| 待发版 | docs | 将 P1-1~P2-2 治理项登记到 BACKLOG | 待提交 | lead | 无（文档） |
| 待发版 | fix | 鼠标在段列表移动不再触发 block 加载/重绘 | 待提交 | lead | E255 |
| 待发版 | chore | 发布通道改为 evidence 驱动，P0 未真机不得 latest | 待提交 | lead | release_channel 测试 |
| 待发版 | docs | 补文档入口、开发门禁、数据流向与发布验证矩阵 | 待提交 | lead | 无（文档） |
| 待发版 | fix | 加载完成后段列表/ TM 面板不再重复重绘 | 待提交 | lead | E254 |
| 待发版 | fix | 修复确认后自动跳转的高亮抖动与光标丢失 | 待提交 | lead | E253 |
| 待发版 | fix | 术语添加 500 增加 endpoint/status/body 诊断 | `#72` | lead | E252 待真机日志 |
| 待发版 | fix | 筛选草稿行增加徽标并说明服务端数据源 | `#71` | lead | E251 |
| 待发版 | fix | 修复 R2 确认行编辑后被 watchdog 重新确认旧内容 | `#70` | lead | E250 待真机 |
| 待发版 | fix | 修复虚拟行长文档 TM 同文件跳转选中空白占位行 | `#69` | lead | E249 |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### fix: PERF_ON hits 计时（待提交）

- 改了什么：补上 `__hitsT0` 声明；hits cache key 去掉不稳定的 `src.length`，只用 row key + epoch。
- 守卫：`tests/test_hits_select_start.js`；E260。

### fix: hits host 调用超时（待提交）

- 改了什么：`loadHitsForSegment` 对 invalidate/tmHitsReq/poll/sidecar normalize 加 1.5–5s 超时；前台 invalidate 改为不阻塞请求；主进程 Engine API 另有 5s/12s 超时。
- 守卫：`tests/test_hits_select_start.js`；E260。

### fix: hit loading 退不出（待提交）

- 改了什么：选段清空残留 `hitsLoadingKey`；Engine API 增加 5s/12s 超时，导航或忙页不再让 TM/TB 永久 loading；hits 增加 request/normalize/total 性能 bucket（仅数值）。
- 守卫：`tests/test_hits_select_start.js`；E260。

### fix: 切段刷新/高亮抖动（待提交）

- 改了什么：选段早发 hits 后，segment-detail 不再重复发；ambient 在 hitsLoading 时不重绘骨架；hit detail 增加 signature 短路；detail 失败且编辑器已绘制时不再重绘正文。
- 守卫：`tests/test_hits_select_start.js`、`tests/test_stable_redraw.js`；SMOKE E259。

### fix: 选段立即发 hits（待提交）

- 改了什么：`selectSegment` 不再等 `readSegment`/normalize 详情，立即发起 rowId 级 `loadHitsForSegment`；无命中 loading 主要等待由详情延迟降到 hits 请求本身。
- 守卫：`tests/test_hits_select_start.js`；E258。

### fix: 跨节点术语高亮（待提交）

- 改了什么：`term-highlight` 不再逐 text node 搜索，改为扁平化 text-node offset，支持 `@` + `.font-latin` 这样的跨节点术语；Tag pill 插入占位符，禁止跨 Tag 误匹配。
- 守卫：`tests/test_term_highlight_cross_node.js`、`tests/test_term_highlight.js`；SMOKE E258；dev 第 2 段已验证。

### fix: 详情/编辑体验（待提交）

- 改了什么：新增 `detail_font_size` 13–20px 设置并持久化；深色 diff 改低饱和背景+下划线；相似句默认 600px 横向、窄屏回退；`renderEditor` 延迟刷新不移动已聚焦 caret。
- 守卫：`test_ui_config.js`、`sidecar-contract.js`、`test_auto_advance_focus.js`、`test_similar_view.js`；SMOKE E257。

### docs: 账本归档（待提交）

- 改了什么：BUGS/SMOKE_RESULTS/FEATURE_GUARD_INDEX/CHANGELOG 历史移入 `docs/archive/`；2.2.2/2.2.3/2.3.0 release notes 归档；主文件只保留 2.3.1 窗口；`docs/README` 与 BACKLOG #18 更新。
- 验证：归档链接、守卫测试、check_arch/full/contracts。

### fix: 右栏详情/相似句可读性（待提交）

- 改了什么：TM 详情迁入 hits-view，改为有效原文/TM 原文内联 diff/TM 译文三段；TB/TM 正文用 `--detail-content-size: clamp(13px, --editor-fs, 18px)`；相似句默认 480px、候选两行、详情上下排列。
- 守卫：`tests/test_hits_detail.js`、`tests/test_similar_view.js`；SMOKE E256。

### docs: BACKLOG 补 P1/P2 治理项（待提交）

- 改了什么：`docs/BACKLOG.md` 新增 15 供应链 pin/lock、16 真机验证矩阵、17 性能基准、18 文档账本归档、19 下一批 module owner。
- 影响：只登记待做，不改代码/流程。

### fix: 段列表 hover 稳定（待提交）

- 根因：pointerover 70ms 预加载虚拟 block，加载会触发可见行 patch/详情刷新；鼠标移动即出现 DOM 变化。
- 改了什么：移除段列表 hover 预加载；点击/滚动仍按需加载；背景 block 加载禁用详情/状态重绘。
- dev 验证：跨 6 行移动鼠标 1.5s，`#segList` childList 0、active 节点身份保持。
- 守卫：`tests/test_stable_redraw.js`；SMOKE E255。

### chore: release channel 与 P0 evidence（待提交）

- 改了什么：新增 `scripts/release_channel.py`、`docs/RELEASE_EVIDENCE.example.json`；tag workflow 读取 `docs/release-evidence.json` 决定 prerelease/latest；latest 要求 P0 evidence 全 pass，声明 `p0_touched=false` 但改动 P0 敏感路径会失败。
- 决策：`docs/adr/0007-release-channel-p0-evidence.md`。
- 守卫：`tests/test_release_channel.py`、`tests/test_release_workflow.py`。

### docs: 入口文档与治理字段（待提交）

- 改了什么：README 开发环境/门禁/构建；`electron/README.md` 去 PyQt 主线表述；新增 `docs/README.md`；更新 `CONTEXT_STATE.md`；AGENTS/PR/issue 模板补数据流向；release checklist 补验证矩阵与 latest 门槛说明。
- 影响：文档-only，不改运行代码；入口文档与 2.3.1 Electron 主线一致。
- 守卫：check_arch + full + contracts；无 SMOKE。

### fix: 稳定高亮/TM 空闲重绘（待提交）

- 改了什么：状态刷新、虚拟行周期刷新、hover block 加载改为单行 patch；patch 原地更新保持 active 外层节点；hits 计数只在变化时写。
- dev 验证：选中 TM 命中段后 idle 10–25s，`#segList/#hitList/#hitDetail/#hitFilters` 0 次 childList；hover 预加载 0 次 segList mutation；active 节点身份保持。
- 守卫：`tests/test_stable_redraw.js`；SMOKE E254。

### fix: 自动跳转过渡（待提交）

- 改了什么：auto-advance 立即重绘列表、跳过重复 ensure；renderEditor 增加 renderSeq 防旧 rAF；详情重绘后 focusout 恢复 body 焦点。
- 验证：dev 长文档（2150 段）确认跳转后 0–4s 光标保持；守卫 `tests/test_auto_advance_focus.js`；SMOKE E253。

### fix: 术语添加 500 诊断（PR #72）

- 改了什么：Ctrl+E 的 `entries/create` 与 Ctrl+Q 的 `terms/quick-add` 失败时记录 endpoint/status/body 摘要；空 body 显示“空响应体”。
- 目的：先定位 500 是权限、表单字段还是服务端问题，不盲改接口。
- 守卫：`tests/test_term_add_diagnostics.js`；SMOKE E252。

### fix: 筛选/草稿提示（PR #71）

- 改了什么：`_dirty/_userEdited` 行显示“草稿”徽标；筛选摘要显示“草稿 N 段按服务端内容”；结果集不变。
- 守卫：`tests/test_filter_view.js`、workspace-contract；SMOKE E251。

### fix: R2 确认行 watchdog（PR #70）

- 根因：watchdog 未比较 `expectedText`，R2 行也会被自动补 confirm；旧 autosave/快照可能让确认落到旧内容。
- 改了什么：input 取消 watchdog；R2 不自动补确认；当前 target 与 expectedText 不一致立即停止，保留草稿。
- 决策：`docs/adr/0006-r2-confirm-watchdog.md`。
- 守卫：`tests/test_status_watchdog.js`；SMOKE E250。

### fix: TM 同文件跳转（PR #69）

- 根因：`ensureSegmentSelected` 对 `_virtual/_loading` 占位行判为已存在，跳转只选中占位行。
- 改了什么：跳转模块检测占位行，先 `loadVirtualBlock` 再重新校验、选择和聚焦；失败明确提示。
- 守卫：`tests/test_tm_jump_virtual.js`；SMOKE E249。

## 贡献者填写模板

```markdown
| 待发版 | feat/fix/perf/docs | 一句话标题 | `PR #` / `commit` | 作者 | E编号/日期 |
```

并在“详细记录”补：改了什么、用户可见影响、P0 影响、守卫、待真机、需要同步的文档。

## Release manager 收尾

发版时：

1. 从本文件整理 `## 待发版摘要` 到 `docs/RELEASE_$ver.md`；
2. 把用户可见条目移入 `CHANGELOG.md` 的对应版本；
3. 清空本文件的待发版条目，保留模板；
4. 更新 `HANDOFF.md` 的当前版本、Release 和待真机。
