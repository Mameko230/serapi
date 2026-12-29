# Serapi 2.6.1（稳定版 / Latest）

Windows x64 稳定版（2026-12-29）。本版为 2.6.0 的筛选体验补丁：筛选完成后完整列出全部命中行，滚动不再触发虚拟块加载；状态/分类筛选保持 memoQ 原生命中，未加载命中行正文在后台补齐；同时合入本机发布准备脚本。未改 P0 写回/确认/状态事务、canonical Tag、筛选算法或持久化 schema。

## 更新摘要

- **筛选结果完整显示**：筛选完成后一次列出全部命中行（超过 500 段也完整保留），段号、状态与摘要直接可见；滚动到顶部或底部只滚动，不再触发虚拟分块加载。
- **命中正文后台补齐**：状态/分类筛选先用 memoQ 原生筛选显示全部命中行，未加载正文在后台分块补齐；补齐过程不阻塞滚动和编辑，清除筛选后恢复文档虚拟列表并保留当前选中段。
- **发版工具**：新增本机 release prepare 脚本，统一同步版本号、release evidence 与 CHANGELOG，减少人工漏填。

## 重点变化

### 筛选结果列表

- E471：筛选激活期间不使用虚拟窗口，所有命中行一次性渲染为完整静态列表；同签名选段/状态补丁原位更新，不重建整表；`engine-sync.scheduleVirtualScroll` 在筛选激活时直接返回，滚动不加载块。
- 状态/分类筛选继续优先调用 memoQ 原生 `filterReq` / `filterState`；命中行先完整显示段号、状态与摘要，`filter-run` 再按块顺序后台补齐未加载命中行正文，保留本地编辑，并在清除筛选、修改条件或切换文档时取消。
- 清除筛选后恢复文档虚拟列表并保留当前选中段；从静态筛选列表的深层滚动位置清除时会 clamp 旧滚动位置，保留有效的虚拟窗口。

### 发布工具

- E463：`scripts/release_prepare.py` 从 `docs/UNRELEASED.md` 的发布摘要（或 `--notes-file`）同步版本单源、package/lock、`docs/release-evidence.json` 与 CHANGELOG，默认 dry-run；不自动提交、打 tag、推送或清空候选池。

## 验证

- 离线全量：`221/221 passed`
- Electron contracts：`17/17 passed`
- 架构/文档门禁：`python scripts/check_arch.py` PASS（33 ADR）
- dev 合成测试文档：全文筛选 `1` 命中 1980 段 → DOM 1980 行、0 spacer，滚动到顶部/底部不触发虚拟块加载、无 long task；冷启动原生状态「编辑」命中 2268 段 → 约 517ms 完整出行列表，后台约 6.2s 补齐全部正文，期间滚动不触发虚拟加载；清除筛选恢复虚拟窗口并保留当前段 3
- 新增/更新守卫：`tests/test_filter_full_list.js`、`tests/test_filter_runtime.js`、`tests/test_stable_redraw.js`、`tests/test_release_prepare.py`
- 未重跑完整 N1–N24 与真实安装版升级冒烟；相关待真机项已按 `docs/SMOKE_RESULTS.md` / `docs/SMOKE.md` 披露

## 数据流向

- 读取数据：既有本地筛选缓存与状态筛选命中行的只读 `windowRows`/`workspace.normalize` 结果；不新增读取账号、URL、GUID、文件或注释。
- 数据离开本机：否；无新增网络目的地、遥测或自动上传。
- 本地写入：不新增持久化；发布准备脚本只读写仓库本地版本/证据/CHANGELOG 文件。

## 安装包与已知限制

- Windows Setup 由 `v2.6.1` tag 触发的 Windows release workflow 构建并附加资产，Release body 由 `docs/release-evidence.json` 与 `scripts/release_notes.py` 生成；channel 为 `latest`，P0 evidence 沿用既有真机证据（本版未改 P0 写回/确认/状态事务与存储 schema）。
- **最终发布资产（2026-12-29 CI 构建，Run 52498412676）**：Release <https://github.com/Mameko230/serapi/releases/tag/v2.6.1>（latest，非 prerelease，`release-channel: latest`）；`Serapi-Setup-2.6.1.exe`，**143,004,303 bytes**，SHA256 `8b2fc37c79a6bd44275d8d3a6ec955237f39ce55824258882a6b3eddcff588c6`（API asset digest 与 SHA256 一致）；Release body 含 `## 更新摘要`、`## P0 证据`、`installer:` checksum 行。
- 本轮未执行真实安装版升级冒烟、完整 N1–N24、物理系统 IME、跨文档同 rowId、真实 SSO 续期、服务端主动 confirmed→edited、文档切换代次失效旧 ack、CAPTURE/CAPTURE_WRITE/REMOTE_DEBUG 打包态与 `SERAPI_NET_LOG_BODY` 人工检查；E471 安装版/真实 memoQ 长文档复测见 `docs/SMOKE.md` E471。
