# Serapi 2.5.5（稳定版 / Latest）

Windows x64 稳定版（2026-12-25）。本版让确认后的编辑体验、实时 QA、记忆段重开与 TM 相似度更稳更快，补齐完整词典搜索、个人词典状态/编辑/优先设置，并改善壁纸与段列表滚动条的可视性；另含 Ctrl+Q 术语添加诊断与旧版注册表快照清理。无新网络目的地/遥测，不改写回/确认协议与 canonical 状态/Tag 语义。

## 更新摘要

- **词典更好用**：完整词典支持搜索；个人词条状态改为独立胶囊（已验证/验证中/废弃），保存「已验证」即时正确显示；个人库命中可直接编辑/改状态，并可设置「词典个人库优先」。
- **翻译更稳**：确认/核验后不再重建编辑器或抢走原文焦点，确认后可正常拖选原文；实时 QA 更新更快且不闪烁；重开文档直接回到上次记忆段。
- **长文档与命中**：插入 TM 后段列表相似度即时更新；修复 TM「更新」历史缺失与同文档刷新时命中面板被清空。
- **界面更舒服**：壁纸新增「清晰壁纸 / 柔和毛玻璃」预设与清晰模式；段列表滚动条在透明面板/任意壁纸下仍可见。
- **其他修复**：修复 Ctrl+Q 术语添加空响应提示与旧版注册表快照清理；测试守卫迁移（无运行时行为变化）。

## 重点变化

### 个人词典：状态 pill、编辑与优先设置（E396）

- 完整词典的个人库命中改以**工作区个人库**为准：保存的「已验证 / 验证中 / 废弃」不再拼进释义文本，而是独立胶囊 pill（含资产面板详情）。
- 个人库词条新增「编辑」按钮，复用「捕获到本地词库」浮窗与保存链路；可改状态、释义、备注、标签、例句，保存后完整词典保持打开并自动刷新。旧 sidecar-only 词条可自动落成本地可编辑副本。
- 旧 `personal.json` 词条首次查词时一次性合并进工作区库（本地保存字段/状态优先，旧独有词条与译法保留），随后 best-effort 镜像回 sidecar；失败不阻塞本地查看/编辑，一次性标记避免旧词条复活。
- 设置 → 术语与记忆 →「词典个人库优先」（默认开）：关闭后普通词典优先，完整词典与右栏词典卡片顺序同步变化，个人库仍可查。
- 个人资产面板删除改用 `assets-core.remove`（修复未定义键引用），导入/删除也镜像。

### 确认/状态刷新与原文拖选（E386；P0-03 相邻）

- 同文档状态/核验刷新只在原段对象原位更新状态与右栏命中，不再整快照重建编辑器、不重置译文光标；自动前进后不再被 focusout 抢走原文拖选焦点。
- 真实文本变化、文档切换、虚拟列表路径与写回/确认协议保持原语义。

### 记忆段重开首窗（E385；P0-03 相邻）

- 重开/恢复/切换文档时，首个数据窗口以记忆段为中心（`jumpToRows`），首个 snapshot 的 current 即记忆段；恢复先于首次列表/编辑器渲染，不再先显示前 100 段再跳。

### 实时 QA 与 TM 相似度（E392 / E394）

- **E392**：实时 QA 的 0ms 触发真正在下一 macrotask 执行；0ms 请求与进行中的 hits 刷新/未完成 detail 加载合并，完成后再触发；相同 QA 结果不重写右栏、不触碰编辑器与 `CSS.highlights`；输入/切段仍保留 320ms 去抖。
- **E394**：插入 TM 后段列表相似度即时采用该 TM 命中率（TB/失败/非法/相同 rate 不动）；虚拟列表周期 `listRows` 补丁复制 `tmRate`（兼容 `rate`），单行刷新转发 `tmRate`/rate-only 事件，`applyRemoteSegment` 支持 rate-only 且不重建编辑器；保存后的 Engine 值仍为权威。

### 词典与命中（E387 / E391 / E389）

- **E387**：完整词典浮窗新增搜索栏，默认带入选区文本（含无命中/选区已收起），Enter 复用既有 `dictionary.query`/渲染链路，IME Enter 不查询，搜索后焦点留在输入框。
- **E391**：TM 命中详情转发 Engine `modifier/lastModified` 并归一化 `modifiedBy/modifiedTime`，与 TB 一样显示「更新 + 创建」历史。
- **E389**：sidecar `workspace.normalize` 快照不再伪造空 `hits`；同文档全量快照保留可见命中，文档切换仍由 engine-sync 显式清理。

### 界面：滚动条与壁纸（E393 / E395）

- **E393**：段列表滚动条改为主题派生胶囊轨道 + 墨色 thumb（不依赖 `--line`/面板 alpha）、11px 命中区、悬停/拖动分级、`scrollbar-gutter: stable`。
- **E395**：窗口背景新增「清晰壁纸 / 柔和毛玻璃」预设与独立清晰模式；清晰预设 72% / 0px / 6% / 面板 70% / 编辑器 90%，满饱和并取消 1.02 放大，柔和预设恢复默认；保留填充方式/仅面板外选择，不重编码图片。

### 其他修复与维护（E388 / E390 / 测试守卫）

- **E388**：Ctrl+Q quick-add 空响应体诊断可达（空 500 → `HTTP 500 · 空响应体`，空 409 → 术语已存在；显式服务端消息保持）。
- **E390**：旧版 HKCU `CookieSnapshot` 清理键名修正为真实 `HKCU\Software\Serapi`（文件快照/登录逻辑不变）。
- 守卫迁移批次 6–11 完成（测试层）；离线用例仍为 183/183，Electron contracts 12/12，ADR 30 份。

## 验证

- **离线门禁**：`python tests/run_all.py --full` → **183/183 passed**（40 py + 143 js）；`npm --prefix electron test` → **12/12 contracts PASS**；`python scripts/check_arch.py` → **CHECK_ARCH: PASS**；`app.js` 4300 行（预算 4318）；`git diff --check` clean。
- **真实 memoQ 真机冒烟（2026-12-25；2.5.5 打包版 `win-unpacked`；真实 memoQ 合成测试文档 `serapi_smoke_2500_zh-ja_tags.xlsx`（2500 段）；独立 smoke profile/session；安装版未运行/未触碰）**：
  - **E385**：将记忆段设为 row1040 后工作区重载：首窗直接为 **1029–1043**、active=**1040**、编辑器加载 36 字/编辑、hits 7；未先显示 1–100 段。记忆段 row3 恢复后重载回读 68 字/编辑。
  - **E386**：row3 原生输入追加合成标记（68→80 字/草稿）→ Confirmation：约 152ms 编辑器切到自动前进的 row4（状态 R2，toast「第 3 段 · R2 · 已核验」）；settle 后连续 2.6s 观察 `#codePane` **0 次 DOM 变更**、目标编辑器节点未再次替换；原文鼠标拖选得到 21 字非折叠选区（锚点/焦点均在 `.source-text`）。移除标记保存后重载，row3 回到 **68 字/编辑**，无标记残留。
  - **E387**：完整词典打开 `食べる` → 搜索 `年中行事` 后标题/输入框更新、输入框保持聚焦、分组 `个人库 + Tomoshi`、摘要 2 个词库/2 条词条。
  - **E391**：选中 TM 命中详情实际渲染「更新 2026-12-25 10:06:40 · tester10」+「创建 2026-12-25 10:06 · tester10」两行历史。
  - **E392**：row9→row3 缓存回选：QA 面板仅在 **+347ms** 一次更新为 4 个问题（初态 0→4，无中间态）；随后静置 3s：QA 面板变更 0、编辑器 DOM 变更 0、目标节点未替换、`CSS.highlights` 条目/大小完全稳定（term-src 0、term-tgt 0、punct-full 2、punct-half 4）。
  - **E394**：row3（列表率 0%，5 条 TM 命中 101/99%）双击 99% TM 命中插入：列表 rate 立即 **0%→99%**、状态草稿、译文 68→31 字、toast「已插入 TM（2 个 Tag）」；工作区重载后恢复 **68 字/编辑/0%**（本地草稿未写回）。
  - **E396**：真实捕获浮窗新增合成词条（状态「已验证」）→ 本地个人库 3 条；完整词典查询该词：仅个人库组、pill `dictv-status-pill is-verified / 已验证`、释义无 `[已验证]`、编辑按钮 1 个；点编辑→捕获浮窗置顶、标题「编辑个人词条」、状态预填「已验证」；改状态「废弃」保存→完整词典保持打开并刷新为 `is-deprecated / 废弃`，本地状态更新，toast「个人词条已更新」。真实旧个人库词条也以 `is-pending / 验证中` pill 展示、编辑浮窗可打开；**真实 `~/.serapi/assets/personal.json` hash 前后一致（`96dc9ae7…` 1136B，mtime 未变）**，真实 `app.json`/`background-meta.json` 未变。
  - **E393 / E395（打包版 fixture 检查）**：27 行合成列表 + 透明面板下滚动条 track/thumb 计算色分别为 `color(srgb .133 .161 .153 / .44)` / `color(srgb .910 .929 .914 / .4)`；`bg-clear` 下 `.workspace-backdrop` `saturate(0.9→1)`、`transform(matrix 1.02→none)`、`blur(0px)`。
- **真机未覆盖/已知边界**：
  - **既有问题（2.5.4 基线同样存在，本轮未引入、未修复）**：工作区重载后 `virtualDocumentUrl` 为空，手动跳转到初始加载窗口之外的行（本次试 row 120/500/1040）会停在「加载中」且不加载详情；E385 的记忆段重开（先 `jumpToRows` 再建 scaffold）已实测通过。建议下一版修复 boot URL 种子顺序并补真机回归。
  - 未重跑完整 N1–N24 矩阵；未在真实安装版覆盖安装目录，真机使用同一构建的 `win-unpacked`（Setup 本地构建已成功）。
  - E388 真实自然空响应/409 仍未复现（沿用 2026-12-25 真实页面响应注错 5/5 证据）；E389 同文档全量快照保留命中仅离线用例（真机 hits 跨刷新保持可见，未单点注入快照）；E390 真实 Windows 旧注册表清理未执行（离线假 `reg` 通过）；E396 sidecar 个人库镜像在实机受 ACL 拒绝，工作区本地库为权威（真实个人库文件未被改写），跨设备/StarDict 同步边界留待后续；E383/E384 沿用 2.5.4 真机证据；未做真实失败注入（沿用离线 write_flow/reject/confirm_settlement 守卫）。
  - 沿用既有边界：RDP/VM/多屏/高 DPI/其他显卡未覆盖；E383 立即结算对 ack 后更晚回退依赖后续只读刷新。

## 数据流向

- 不新增网络目的地、遥测、自动上传或第三方 API；不读写项目正文/账号/URL/GUID 到日志或提交。
- E396 新增工作区本地 `localStorage` 标记 `serapi:personal:legacyMerged` 与个人词库镜像调用（仅本机 `personal.json`/StarDict）；E395 沿用背景图本地存储；无图片重编码。
- 真机冒烟只使用合成测试文档与合成词条/标记；真实个人库/配置/壁纸文件未改写；临时 smoke profile/session 测试后已删除；安装版未运行/未触碰。

## 安装包

- Windows Setup 由 `v2.5.5` tag 触发的 Windows release workflow 构建并附加资产；Release body 由本说明与 CI 生成的 installer checksum 组成。channel=`latest`。
- 本地构建的 `Serapi-Setup-2.5.5.exe`：142,565,574 bytes，SHA256 `58103AEA9628C9AFC721FF2B2D96E4AD79353700DE235396F589AE087DCEDCEB`（本地用于冒烟；CI 将重新构建并给出最终 checksum）。
- **最终发布资产（2026-12-25 CI 构建，Run 51770497574）**：`Serapi-Setup-2.5.5.exe`，**142,951,107 bytes**，SHA256 `F834DF2D2CCDEDDEE1E25EDA74462F292651FF4FB4DA14FAF97B62185ECE2F8A`；Release：<https://github.com/Mameko230/serapi/releases/tag/v2.5.5>（latest，非 prerelease；`release-channel: latest`）。
