# Serapi 2.6.0（稳定版 / Latest）

Windows x64 稳定版（2026-12-29）。本版聚焦筛选与长文档体验：保留筛选结果、权威总段数、首次全文筛选分页/有界并行、虚拟骨架校准；补齐段记忆设置并修复文档切换与深段跳行延迟；同时改进 Release notes 排版。未改 P0 写回/确认/状态事务、canonical Tag 或持久化 schema。

## 更新摘要

- **筛选体验**：清除筛选后保留当前选中的段，不再固定回筛选前段（E460）；刚打开文档立即筛选先等待权威总段数，全文命中不再只覆盖前 100 段（E464）；首次全文筛选改为分页并支持有界并行，减少整包处理阻塞（E461/E465）；筛选/清除时虚拟骨架跟随权威总段数，切回「全部」不再出现约 7 秒卡死（E468）。
- **段记忆与文档切换**：设置 → 术语与记忆补齐「记住上次打开的文档及所在段」开关（E466，默认仍关闭，与连接页同步）；切回文档按段号身份恢复记忆并在最终布局后显式定位视口（E467）；修复目标段在开头 1–33 段时 `jumpToRows` 误等 8 秒超时（E469）；深段跳转后立即切换文档不再被 15 秒静默窗口阻塞，dev 实测约 14.3 秒降至约 0.6 秒（E470）。
- **Release notes 排版**：更新摘要改为 Markdown 列表，P0 证据明细默认折叠（E462）。
- **验证**：离线全量 219/219、Electron contracts 17/17、check_arch PASS（33 ADR）；dev 合成测试文档已复测深段记忆恢复/文档切换与 E469/E470（见 `docs/SMOKE_RESULTS.md`）。
- **边界**：本轮未改 P0 写回/确认/状态事务、canonical Tag 或持久化 schema，P0 真机证据沿用 2.5.7；完整 N1–N24、安装版升级冒烟、物理系统 IME、跨文档同 rowId、真实 SSO 续期、服务端主动 confirmed→edited、文档切换代次失效旧 ack、CAPTURE/CAPTURE_WRITE/REMOTE_DEBUG 打包态、`SERAPI_NET_LOG_BODY` 人工检查仍未覆盖；Electron 自带失败导航 stderr 可能含 URL。

## 重点变化

### 筛选

- E460：`filter-run.clearAppliedFilter` 清除筛选后保留当前选中的段（含筛选后重新选中的命中段），恢复完整骨架并将当前段滚动到可见位置。
- E464：以 `/rows/meta` 的 `counts.all` 作为权威总段数；总数未确认时先提示并等待，拿不到则 fail-closed；`scanRows(count,start,total)` 显式携带权威总数，避免筛选只覆盖前 100 段。
- E461/E465：首次全文语料改为分页读取 + 逐页 `workspace.normalize`，并有界并行（默认 3，上限 4）；保留完整性校验、段号排序、缓存、in-flight 共享与代次取消，失败时不发布部分缓存。
- E468：筛选 apply/clear 与权威总数到达时扩展虚拟骨架，避免切回「全部」时退化为长文档全量重建。

### 段记忆与文档切换

- E466：设置页「术语与记忆」新增与连接页同步的 `rememberLastDocument` 开关；仍为显式 opt-in，关闭时沿用既有清理行为。
- E467：段记忆恢复按 `seg.no` 身份查找，覆盖居中窗口/缓存快照；恢复后在最终布局后多次滚动并 `ensureSegmentVisible`，避免选中 1300 但视口停在前 100。
- E469：bridge `jumpToRows` 接受 `windowStart=0` 为合法窗口起点，并优先返回本次错误，修复目标 1–33 段固定 8 秒超时。
- E470：`beginDocumentSwitch` 清除深段跳行的 15 秒刷新静默窗口，让用户主动切换立即继续；跳行期间普通后台刷新仍保持静默。

### 发布说明

- E462：`docs/release-evidence.json` 的 `notes` 使用 Markdown 列表；P0 证据明细以 `<details>` 默认折叠，展开仍保留完整表格。

## 验证

- 离线全量：`219/219 passed`
- Electron contracts：`17/17 passed`
- 架构/文档门禁：`python scripts/check_arch.py` PASS（33 ADR）
- dev 合成测试文档：段记忆深段恢复与两份文档切换、E469 近开头行跳行、E470 跳行后立即切换复测通过；E470 场景约 14.3 秒降至约 0.6 秒
- 未重跑完整 N1–N24 与真实安装版升级冒烟；相关待真机项已按 `docs/SMOKE_RESULTS.md` / `docs/SMOKE.md` 披露

## 数据流向

- 读取数据：既有本地筛选缓存、文档行窗口与段记忆；不新增读取账号、URL、GUID、文件或注释。
- 数据离开本机：否；无新增网络目的地、遥测或自动上传。
- 本地写入：复用既有 `serapi:lastSegmentByDocument` 段记忆与 `serapi:rememberLastDocument` 开关（E466 默认仍关闭）；不新增持久化 schema、日志或草稿/个人库/Tag 存储语义。

## 安装包与已知限制

- Windows Setup 由 `v2.6.0` tag 触发的 Windows release workflow 构建并附加资产，Release body 由 `docs/release-evidence.json` 与 `scripts/release_notes.py` 生成；channel 为 `latest`，P0 evidence 沿用 2.5.7 真机证据（本版未改 P0 写回/确认/状态事务与存储 schema）。
- **最终发布资产（2026-12-29 CI 构建，Run 52469422297）**：Release <https://github.com/Mameko230/serapi/releases/tag/v2.6.0>（latest，非 prerelease，`release-channel: latest`）；`Serapi-Setup-2.6.0.exe`，**143,002,155 bytes**，SHA256 `4a8459d1991c723d99c2b40fa0630a8b64d9fb9cb9f46358702c53c3c4716943`（API asset digest 与 SHA256 一致）；Release body 含 `## 更新摘要`、`## P0 证据`、`installer:` checksum 行。
- 本轮未执行真实安装版升级冒烟、完整 N1–N24、物理系统 IME、跨文档同 rowId、真实 SSO 续期、服务端主动 confirmed→edited、文档切换代次失效旧 ack、CAPTURE/CAPTURE_WRITE/REMOTE_DEBUG 打包态与 `SERAPI_NET_LOG_BODY` 人工检查。
