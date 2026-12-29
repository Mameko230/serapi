# Serapi 2.5.8（稳定版 / Latest）

Windows x64 稳定版（2026-12-29）。本版为 2.5.7 的筛选相关补丁：新增筛选结果保留设置（E459），并修复清除筛选恢复原选段被在途整快照刷新拉回命中段的竞态（E458）。不改写回/确认/状态权威、canonical Segment/Tag、草稿存储格式或网络目的地；新增的本地 UI 配置键为 `filter_keep_on_status_change`（默认开启）。

## 更新摘要

- **筛选结果保留（E459）**：设置 → 编辑器 →「筛选结果保留」默认开启。筛选后编辑并改变段状态（例如把拒绝段确认），在用户清除或修改筛选前，该段仍保留在筛选结果中，并原位显示操作后的译文与最新状态；关闭设置后立即重新应用当前筛选，恢复“不符合筛选即移除”的旧行为。
- **筛选清除竞态修复（E458）**：清除筛选后，若同文档整快照刷新仍在进行，快照安装不再按等待前捕获的旧命中 key 覆盖实时选择，编辑区/列表保持在筛选前选段。
- **兼容与边界**：默认开启新设置；关闭设置时行为与旧版一致。旧配置缺少该键时按开启处理，无存储迁移。真实 memoQ/安装版复测见 `docs/SMOKE.md` E458/E459，当前未声明真机通过。

## 重点变化

### 功能

- `filter_keep_on_status_change`（默认 `true`）在「设置 → 编辑器 → 筛选结果保留」提供 UI；开启时筛选期间本地/远端状态变化只更新行状态与译文投影，不按新状态增删命中集合、不触发状态重算；清除或修改筛选条件仍按当前状态生成新一轮结果。
- 关闭设置时通过既有 `ui-config` → `workspace-panels` → `filter-glue` → `filter-run` 链路立即重新应用当前筛选，恢复旧实现（状态不符合即移出、新符合即加入）。
- sidecar `config.get` / `config.update` 兼容读写该字段，缺省为 `true`。

### 修复

- `engine-sync.js` 在等待 `workspace.normalize` 前捕获旧选中行 key，等待期间用户清除筛选已恢复实时选择；修复后在快照安装前（所有异步等待完成、同步安装边界）读取实时选中行，窗口守卫与恢复都使用该 key。

### 已知限制

- 未重跑完整 N1–N24；E458/E459 的真实 memoQ/安装版复测仍待执行，步骤见 `docs/SMOKE.md` E458/E459。
- 既有待真机边界继续有效：物理系统 IME、跨文档同 rowId、真实 SSO 续期、服务端主动 confirmed→edited、文档切换代次失效旧 ack、CAPTURE/CAPTURE_WRITE/REMOTE_DEBUG 打包态、`SERAPI_NET_LOG_BODY` 自由文本人工检查、Electron 自带失败导航 stderr 可能含 URL。

## 验证

- 联合分支（E458 + E459）离线全量：218/218 passed
- Electron contracts：17/17 passed
- 架构/文档门禁：`python scripts/check_arch.py` PASS（33 ADR）
- 守卫：`tests/test_filter_run.js`、`tests/test_filter_runtime.js`、`tests/test_ui_config.js`、`tests/test_settings_view.js`、`tests/test_settings_actions.js`、`tests/test_hit_order_config.py`、`tests/test_engine_generation_guards.js`、`electron/tests/workspace-contract.js`、`electron/tests/sidecar-contract.js`
- 真机/冒烟：`docs/SMOKE_RESULTS.md` 与 `docs/SMOKE.md` E458/E459；本轮未执行真实 memoQ 真机，不写成真机通过。

## 数据流向

- 读取数据：既有筛选流程已读取的本地项目正文/状态缓存；不新增读取账号、URL、GUID、文件或注释。
- 数据离开本机：否；无新网络目的地、遥测或自动上传。
- 本地写入：仅通过既有 sidecar `config.update` 写入本机 `app.json` 的布尔配置键 `filter_keep_on_status_change`；不新增日志、不改变草稿/个人库/Tag 存储。

## 安装包

- Windows Setup 由 `v2.5.8` tag 触发的 Windows release workflow 构建并附加资产，Release body 由 `docs/release-evidence.json` 与 `scripts/release_notes.py` 生成；channel 为 `latest`，P0 证据沿用 2.5.7 真机证据（本版未改 P0 写回/确认/状态语义），E458/E459 真实环境复测待补。
- **最终发布资产（2026-12-29 CI 构建，Run 52433291268）**：Release <https://github.com/Mameko230/serapi/releases/tag/v2.5.8>（latest，非 prerelease，`release-channel: latest`）；`Serapi-Setup-2.5.8.exe`，**143,000,901 bytes**，SHA256 `a66aa53c8b97f2002c00f5d1b22730095978b261933dd168030a2572dcd178c5`（API asset digest 与 SHA256 一致）；Release body 含 `## 更新摘要`、`## P0 证据`、`installer:` checksum 行。本轮未执行真实安装版升级冒烟。
