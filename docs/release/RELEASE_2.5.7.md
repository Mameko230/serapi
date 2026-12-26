# Serapi 2.5.7（稳定版 / Latest）

Windows x64 稳定版（2026-12-27）。本版是 2.5.6 的安装版修复补丁：修复“清除本机文档痕迹”确认后只删段记忆、草稿与项目 Tag 规则未清且提示部分失败的问题，并恢复 settings 分区/TB detail 偏好的本地持久化。无新网络目的地、无遥测、无自动上传；不改写回/确认协议、清理核心算法、存储格式或公开 API。

## 更新摘要

- **清理入口修复（E457）**：`boot-glue.js` 创建 `SerapiSettingsActions` 控制器时漏传 `storage`。修复后 设置 → 术语与记忆 →「清除本机文档痕迹」确认会按弹窗文案删除上次文档地址、全部段记忆、项目 Tag 规则与全部本地草稿，并提示「已清除本机文档痕迹」；取消仍零修改；登录态、个人词典、全局 Tag 层与其他设置保留。
- **settings 持久化恢复**：同一漏传导致 settings 上次分区与 TB detail 偏好写入静默失效；注入 `storage: localStorage` 后恢复。
- **实测安装版路径**：已安装 2.5.5 目录真实覆盖升级到 2.5.6 后，实际 profile 31→29 个 localStorage key 的 E445 hash 迁移通过（URL/项目 key 变 16-hex/h:<hash>；5 草稿、personal 保留）；再覆盖升级 2.5.7 后清理确认 29→24 keys、5 草稿清零、段记忆清除、toast 成功；已安装 2.5.7 上 Ctrl+R 重载保留保存标记、`readSegment` 不回旧内容，清理后恢复 baseline。

## 根因与修复

- `settings-actions.js` 使用 `const storage = deps.storage` 执行清理、settings 分区和 TB detail 偏好写入；`boot-glue.js::getSettingsActionsController()` 的 `factory.create({...})` 漏传 `storage`。
- 清理 handler 先执行 `clearSegmentMemory()`（直接使用真实 localStorage，段记忆确实被删），随后 `SerapiPersistenceCore.clearLocalDocumentData(undefined,{drafts:true})` 必然返回 `{ok:false,errors:1}`，于是草稿/项目 Tag 规则未清并 toast「部分本机文档数据未能清除，请重试」。settings/TB 偏好的 `storage.setItem` 也被 try/catch 静默吞掉。
- 修复：在 `boot-glue.js` 的 settings-actions `factory.create` 实参加入 `storage: localStorage,`。不改清理核心、确认文案或存储 key。
- 守卫：`tests/test_audit_privacy_clear.js` 新增 E457 boot-glue 接线断言（解析真实 `getSettingsActionsController()` 块，要求工厂收到 `storage`）；修复前先红（E457 断言），修复后 `AUDIT_PRIVACY_CLEAR_TEST: PASS`；audit privacy workspace/module wiring/workspace/syntax 通过。

## 验证

- **离线门禁**：`python tests/run_all.py --full` **218/218**（48 py + 170 js）；`npm --prefix electron test` **17/17 contracts PASS**；`python scripts/check_arch.py` **PASS**（ADR 33）；`sync_docs.py --write` PASS。
- **真实已安装 2.5.6/2.5.7 升级（隔离备份后实际安装目录 `C:\\软件\\serapi`）**：
  - 2.5.5→2.5.6 静默升级 exit 0，EXE 2.5.6.0、注册表「Serapi 2.5.6」；启动后 packaged sidecar、真实 memoQ 合成 2500 段文档、workspace 显示 2.5.6。
  - 真实 profile localStorage 迁移：升级前 31 keys（明文 `serapi:lastDocumentUrl`、URL-keyed `lastSegmentByDocument`、`quickTermMemoryByProject`、项目 Tag profile、5 草稿、`serapi:personal=[]`）→ 升级后 29 keys：`lastDocumentUrl` 移除；`lastSegmentByDocument` 2 个 16-hex hash key；`quickTermMemoryByProject` 3 个 `h:<hash>` key（value 保留 guid/name 为既有设计）；`tagProfile:global` 保留且无 URL/GUID；5 草稿与 personal 保留。
  - 清理入口（真实 profile 取消路径）：弹窗全文警示不可撤销、含删除草稿；取消后 29 keys/5 草稿/段记忆/personal 不变。
  - **2.5.6 pre-fix（profile 副本正常入口确认）**：`lastSegmentByDocument` 被清，但 5 草稿与项目 Tag 未清，toast「部分本机文档数据未能清除，请重试」；直接调清理 core 能删 5 草稿 → 定位为接线漏参。
  - **2.5.7 修复后（profile 副本，已安装 2.5.7）**：确认清理 29→24 keys、5 草稿清零、段记忆清除、personal/settings/global Tag 保留、toast「已清除本机文档痕迹」。
  - 2.5.6→2.5.7 静默升级 exit 0，EXE 2.5.7.0、注册表「Serapi 2.5.7」；安装版 Ctrl+R（Page.reload）后保存标记保留、`readSegment` 不返回旧 baseline；清理后第 3 段 68 字/edited、29 keys/5 草稿/personal 未损、listRows 无 P2 标记。
  - 备份：升级前安装目录（398,879,867 bytes）与 profile（70,072,652 bytes）保存在忽略目录，未提交。
- **2.5.6 已验证项继续有效**：真实 dev 与 2.5.6 打包版 win-unpacked 冒烟通过（sidecar/词典、E405 Tag 警示、E454 跨行粘贴 Ctrl+Z、E455/E456 stale 视图刷新、Ctrl+Enter R2/自动前进/10s 稳定、ack 暂扣/21s 延迟/外部重新确认、E443–E453 诊断 env/证书 tag）；详见 `docs/archive/releases/RELEASE_2.5.6.md` 与 `docs/SMOKE_RESULTS.md`。
- **未覆盖/边界**：未重跑完整 N1–N24；物理系统 IME、跨文档同 rowId、真实 SSO 续期、服务端主动 confirmed→edited、文档切换代次失效旧 ack、CAPTURE/CAPTURE_WRITE/REMOTE_DEBUG 打包态未直接验证；`SERAPI_NET_LOG_BODY=1` 自由文本仍需人工检查；E452 的 Electron 自带失败导航 stderr 可能含 URL。真实 Release 资产下载在本机网络卡住，最终资产以 GitHub API digest 核对。

## 数据流向

- 无新网络目的地/遥测/自动上传/第三方 API；不写入真实项目正文/账号/URL/GUID/个人词典。
- 清理确认按弹窗文案仅删除本机文档痕迹（上次文档地址、段记忆、项目 Tag 规则、草稿），保留登录 Cookie、个人词典、全局 Tag 层与其他设置；取消零修改。profile 副本与备份均在忽略目录。

## 安装包

- Windows Setup 由 `v2.5.7` tag 触发的 Windows release workflow 构建并附加资产；Release body 由 `docs/release-evidence.json`（`channel: latest`，P0 evidence 全 pass）与 `scripts/release_notes.py` 生成。macOS 本轮不打。
- 本地最终构建：`electron/dist/Serapi-Setup-2.5.7.exe`，**142,133,042 bytes**，SHA256 `91289A0B21C6F58B4BDF77A0A3CBCE64241B1F70F356C0DF43EBBF7C4DE222DE`；用于安装升级与安装版冒烟。CI 将重新构建最终资产。
- **最终发布资产（2026-12-27 CI 构建，Run 51985217033）**：`Serapi-Setup-2.5.7.exe`，**143,000,917 bytes**，SHA256 `a3e9600040e87f6ab9e648f83efb3328992d755c3d7de4ae6f9325336c3bf639`；Release：<https://github.com/Mameko230/serapi/releases/tag/v2.5.7>（latest，非 prerelease；`release-channel: latest`；API asset digest 与 SHA256 一致）。本地构建 `91289A0B…`（142,133,042 bytes）仅用于安装升级/冒烟；最终发布使用 CI 构建资产。
