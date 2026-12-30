# Serapi 2.6.2（稳定版 / Latest）

Windows x64 稳定版（2026-12-30）。本版修复拒绝态/确认后偶发旧正文与假「草稿」徽标回归（E472、E474），新增段列表独立「草稿」筛选（E473），并让状态筛选栏在默认左栏宽度下可横向滚动（E475）。涉及写回/确认的 P0 修复已在 2.6.2 安装版 Setup（隔离目录/profile、合成测试文档）复测通过；完整 N1–N24 未重跑。

## 更新摘要

- **旧内容与草稿回退修复**：修复拒绝段再次拒绝、Ctrl+S、Ctrl+Enter 后偶发显示编辑前旧正文或假「草稿」徽标；保存后的历史草稿别名会被完整清理，过期恢复对话框不再套用旧内容（E472、E474）。
- **新增「草稿」筛选**：段列表可集中查看当前文档中未保存、已落盘但未恢复的草稿，排除「待核验」，已落盘未恢复的段显示「待恢复」而不自动恢复正文（E473）。
- **状态筛选可横向滚动**：默认栏宽下不再裁切右侧「草稿」，新增细横向滚动条，并拉开与下方文本筛选的间距（E475）。
- **验证范围**：本轮写回/确认 P0 修复已在 2.6.2 安装版 Setup（隔离目录/profile、合成测试文档）复测：第 3 段 Ctrl+Enter 确认到 R2 且无草稿残留，第 7 段拒绝态编辑后再拒绝回看正文与状态正确且无草稿；完整 N1–N24 未全量重跑，其余待真机项见 `docs/SMOKE.md`。

## 重点变化

### 拒绝事务保存快照保护（E472）

- `write-back.rejectCurrentSegment` 保存成功后捕获刚写入正文/runs/baseline/localWritten 权威快照；拒绝等待期间没有 `localEditSeq` 增长时，回执后恢复快照、清脏并保留写回权威、递增本地序号，旧的 detail/listRows 刷新不能再把该段改回旧正文。
- `engine-sync`、`segment-detail`、`editor-input` 在 `_rejecting` 期间不覆盖保存内容；真正的新编辑仍按草稿保留。

### 保存后草稿清理与确认终态（E474，ADR-0034）

- `persistence-core.removeDraftStorage` 清理当前文档当前行全部 v3/v2 草稿别名（跨 srcLen/历史 URL），不影响其它行/文档；`app.clearDraft` 接入该入口。
- 草稿恢复对话框在打开时记录 `localSeq`，恢复/丢弃选择生效前校验段对象、待处理草稿与 `localSeq`，保存或新编辑后的旧选择不再生效。
- `confirm-coordinator` 的 pending watchdog 改按 `localSeq` 判断是否为新编辑；confirmed 稳定或 reviewer2 终态通过统一 `onSettled` 结算并清 status pin；确认保存快照随状态透传，`handleConfirmSettled` 在匹配时恢复刚写入正文/runs/baseline/写回权威、清 dirty/草稿并递增 `localSeq`。真实新编辑、回退与失败仍保留草稿，不自动重确认。

### 段列表独立「草稿」筛选（E473）

- 筛选栏新增 `drafts` 本地分类，不走 memoQ 原生状态过滤；`persistence-core.draftRowNumbers` 枚举当前文档 v3/v2 落盘草稿行，`filter-run` 合并内存 `_dirty/_userEdited` 与落盘草稿并排除 `_confirmSettling`，支持与关键词/高级条件叠加。
- 落盘未恢复行显示「待恢复」并保持服务端摘要，不自动投影草稿正文；筛选完成沿用 E471 完整静态结果列表与后台只读补齐；保存/确认/拒绝等状态变化后重新求值，已处理行移出。

### 状态筛选栏横向滚动（E475）

- 默认左栏宽度下状态筛选行改为单行横向滚动，按钮 `flex:0 0 auto` 不压缩；新增 6px 主题色滚动条（透明轨道、隐藏箭头、hover 提亮），状态行与文本筛选间距由 8px 拉开到 16px，并补 `:focus-visible` 青绿内描边。

## 验证

- 离线全量：`222/222 passed`
- Electron contracts：`17/17 passed`
- 架构/文档门禁：`python scripts/check_arch.py` PASS（34 ADR）
- 守卫：`tests/test_draft_cleanup.js`、`tests/test_persistence_core.js`、`tests/test_quiet_notifications.js`、`tests/test_confirm_coordinator.js`、`tests/test_confirm_settlement.js`、`tests/test_write_flow_guards.js::confirmSettlementRestoresSavedSnapshotAndInvalidatesStaleRefresh`、`tests/test_reject_transaction.js::staleDirtyRefreshDuringRejectKeepsSavedSnapshot`、`tests/test_status_filter.js`、`tests/test_filter_run.js`、`tests/test_filter_full_list.js`、`tests/test_full_document_ops.py` 等
- 2.6.2 安装版 Setup P0 复测（本地构建并静默安装到隔离目录，隔离 `LOCALAPPDATA/APPDATA/SERAPI_SESSION_DIR/SERAPI_DATA_DIR`，`SERAPI_ISOLATED_PROFILE=1`，2500 段合成测试文档；未触碰用户真实安装目录与个人库）：
  - E474：第 3 段追加测试标记后 `Ctrl+Enter` → 约 1.2s 显示 R2「已核验」并自动前进；等待 5s、重新选回该段均无「草稿」徽标、标记保留；移除标记 `Ctrl+S` 恢复编辑态基线。
  - E472：第 7 段「拒绝」态追加测试标记后 `Shift+Enter` 再拒绝 → 自动前进；等待后重新选回仍显示新正文与「拒绝」、无旧正文/草稿徽标；再恢复基线并拒绝。
  - 本地 Setup：`Serapi-Setup-2.6.2.exe`，142,592,343 bytes，SHA256 `CE022E39F0E265479FF38A94C289ADB9C92E85760C4B474A2771A9DF0FE7DDB4`（仅用于本次安装版复测，与最终 CI 资产不同）。
  - 未在安装版注入真实网络 ack 丢失或真实 detail 乱序；该部分由离线守卫与 dev 受控演练覆盖。E473/E475 的安装版目检与完整 N1–N24 未重跑。
- 详见 `docs/SMOKE_RESULTS.md` 2026-12-30 v2.6.2 节与 `docs/release-evidence.json`。

## 数据流向

- 读取数据：既有本地草稿存储（v3/v2 别名）、当前文档段内存状态、既有读写接口的只读状态结果；不新增读取账号、URL、GUID、项目名、文件或注释。
- 数据离开本机：否；不改写回/确认/拒绝协议、rowId、自动前进、网络目的地、遥测或自动上传。
- 本地写入：E474 只清理当前文档当前行既有草稿别名，不改草稿 schema；E473 只读草稿存储做筛选/标记，不自动恢复或丢弃；E475 仅样式。

## 安装包与已知限制

- Windows Setup 由 `v2.6.2` tag 触发的 Windows release workflow 构建并附加资产，Release body 由 `docs/release-evidence.json` 与 `scripts/release_notes.py` 生成；channel 为 `latest`，`p0_touched=true`、`p0_latest_ready=true`，P0-02/03/05/09 evidence 已按本轮安装版复测与既有证据更新为 `pass`。
- **最终发布资产（2026-12-30 CI 构建，Run 52724731759）**：Release <https://github.com/Mameko230/serapi/releases/tag/v2.6.2>（latest，非 prerelease，`release-channel: latest`）；`Serapi-Setup-2.6.2.exe`，**143,006,253 bytes**，SHA256 `339711f34551049795c3e14d4067dfe95adfc096c58bda49b5b2550fab7789ae`（API asset digest 与 SHA256 一致）；Release body 含 `## 更新摘要`、`## P0 证据`、`installer:` checksum 行。
- 本轮未重跑完整 N1–N24、真实安装版升级冒烟、物理系统 IME、跨文档同 rowId、真实 SSO 续期、服务端主动 confirmed→edited、文档切换代次失效旧 ack、CAPTURE/CAPTURE_WRITE/REMOTE_DEBUG 打包态与 `SERAPI_NET_LOG_BODY` 人工检查；安装版未注入真实网络 ack 丢失或 detail 乱序。E473 草稿筛选与 E475 主题/窗口宽度的安装版目检仍待复测，详见 `docs/SMOKE.md`。
