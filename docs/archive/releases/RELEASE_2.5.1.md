# Serapi 2.5.1（稳定版 / Latest）

Windows x64 **稳定版**。channel=`latest`，会向稳定版用户自动推送。本版汇总 v2.5.0 之后的词典与安装器、完整词典弹层、工作区 UI、P0/跨文档稳定性、inline assist V3-lite 与大量离线守卫；用户已确认本轮真机冒烟证据齐全（2026-12-23）。macOS 本轮暂停，不包含 macOS 包。

## 更新摘要

- **词典只保留可选的 Tomoshi**：不再随包安装日中常用词库；全新安装或应用内更新时默认不勾选，只有明确勾选才会安装，不再强制或自动补装。查词卡片的“查看全部”现在打开完整词典，按来源展示全部命中词条（`かける` 5 条全部可见）。
- **浅色文字更舒服**：文字对比度新增“柔和”档（原来的“加深”），只把原文提到标准译文的深度，译文/标题/图标不变；高对比仍保留。Ctrl+K 搜索栏现在相对窗口严格居中。
- **工作区更顺眼、更好读**：更紧凑的顶栏与三栏布局、可拖拽列宽；右栏参考/QA 分页；TM 详情支持列表/阅读模式与清晰差异；QA 统一为按规则分组的全部问题清单。
- **写回与切换更稳**：确认事务终态保留草稿/失败回滚、跨文档与迟到响应隔离、文档切换内存/性能优化、长文档跳转与状态收敛修复；并接入版本/schema 契约与 memoQ 适配器隔离。
- **inline assist 增强**：V3-lite 加入同文档句级对齐、字面相似与替换式续写（只读建议；Tab 才写入本地草稿），全文快照分页加载/逐页释放，避免切文档内存峰值。

## 重点变化

### 词典、安装器与自动更新（E370–E373）

- **只保留 Tomoshi 可选词典**：删除随包的 `ja-zh-thesaurus` 数据、许可声明与 `resources/dictionaries` 资源；`DEFAULT_DICTS`/`DICT_LABELS`/自动发现只保留 Tomoshi；个人库与用户自放 StarDict 仍可用。
- **安装策略回到纯 opt-in**：全新安装可选页默认不勾选；应用内更新浮层 / 原生“检查更新”只在缺少 Tomoshi 且存在静默安装包时显示默认不勾选的复选框；只有勾选才传 `/S /tomoshi`，否则 `/S`；旧版或静默 `/S` 更新不再自动安装 Tomoshi。移除 `update-choice` 与旧版自动补装逻辑。
- **安装版 sidecar 随包重建**：Windows `dist` 系列先执行 `npm run build:sidecar`，修复旧安装包携带 2026-12-16 旧 sidecar、安装版查不到词的问题；安装版 sidecar RPC 实测 Tomoshi ready、`食べる`/`見る`/`かける` 命中。
- **完整词典弹层（E372，ADR-0027）**：`dictionary-view.js`（owner `workspace-dictionary`）承接卡片查询与完整弹层；“查看全部”打开当前词而非重查选区；按来源分组展示全部来源/同来源全部词条（`かける` 5 条）；来源不使用编号或专属颜色，只留名称 + 许可 + 中性来源栏；加载骨架/空态候选/失败重试三态；长释义逐条“展开其余 N 个义项 / 收起”；Esc/遮罩/关闭、焦点陷阱、回焦；玻璃材质跟随 `--panel*`、`--panel-alpha`、blur、dark/graphite、`bg-edge-only`、`perf-lite`。
- **sidecar 字典返回不再截断**：`dictionary.query` 返回全部命中来源与每个来源全部词条（移除 `entries[:2]` / `hits[:3]`）；`dictionary.info` 不再出现常用词库。
- 已知边界：从源码仓库 `electron/dist` 直接运行 Setup 时，electron-builder per-user 运行检测仍可能误报“Serapi 无法关闭”；复制到下载/临时目录后正常（正式用户从 Release 下载不受影响）。

### 工作区 UI、QA 与 TM（E368、E374 等）

- 顶栏去品牌、收紧高度，低频入口收进“更多”；移除底部 statusbar，反馈移到编辑区 footer；右栏参考/QA 分页，QA 徽标与统一问题清单同源计数；三栏可拖拽、键盘/双击复位并持久化；TM 详情列表/阅读模式、当前原文干净 + TM 行统一差异、只看差异明细。
- TM 详情列表模式默认最大高度放宽到 `clamp(260px, 38vh, 420px)`；账户/服务器连接页恢复返回工作区，Esc 返回并收起引擎，Ctrl+Shift+W 同样返回。
- **文字对比度（E374）**：三档 **标准 / 柔和 / 高对比**（配置值仍 `standard / strong / high`；旧 `strong` 自动为柔和）。浅色柔和只设 `--source-ink: var(--ink)`，原文追上标准译文，译文/标题/图标/右栏/面板不变；高对比保持原强度；深色模式保持原逻辑。
- **Ctrl+K 严格居中（E374）**：顶栏三列等宽网格 `minmax(0,1fr) / minmax(0,420px) / minmax(0,1fr)`；1602/1440/1361/1360/1147/1100 实测搜索中心与窗口中心 delta 全为 0；≤1360 隐藏 crumb 后仍居中。

### 写回 / 确认 / 状态与 P0 相关稳定性（E326、E334、E343–E367 等）

- 保存后拒绝事务、显式 rowId/真实回执与确认 watchdog 生命周期按 ADR-0019/0020 收口；确认 pending 不报成功、终态成功才清草稿、失败保留草稿并可恢复；确认失败反馈不再被自动前进 toast 覆盖。
- 跨文档状态/草稿隔离，迟到 save/confirm/ack/status 响应按文档代次或请求 token 丢弃；当前 `uiConfig` 原地保持引用；状态词表与确认轮询别名对齐；远端旧状态不再压过 canonical server status。
- 锁定/只读/跟踪修改/WritePolicy 读取嵌套 `editorState` 标志；写回错误对真实 URL/GUID 脱敏；额外换行复用最后有效原文模板；缺失换行 Tag 输出规范化；虚拟占位行状态全量收敛。
- 长文档筛选后跳转按真实 total 探测；preview 请求 12s 超时 + 自动重试与缓存收紧；同文档 TM 跳转/返回、未缓存段 loading 收尾与 busy 状态完善。
- 文档身份统一为 canonical docKey + generation，草稿 v3 hash 键与 v2 读迁移；rows_store 保留 opaque rowId；Bridge ready 握手/失败诊断/有界重试；版本/schema 能力契约与 memoQ 私有 DOM/React/ProseMirror 适配器隔离（ADR-0021–0025）。
- **P0 状态**：本版没有改变写回/确认/权限/失败保留的目标语义；2026-12-22 dev P0 矩阵、2026-12-23 UI 后关键回归与各项离线守卫通过，用户确认本轮真机冒烟证据齐全。`docs/release-evidence.json` 记 `channel=latest`、`p0_touched=true`、`p0_latest_ready=true`，P0 evidence 全 `pass`（既有安装版真机证据沿用 + 用户确认）。

### inline assist V3-lite 与性能（E328–E332）

- V3-lite：同文档句级对齐（含合拆句）、字面相似、后段二级来源与替换式续写；只读显示，Tab 才通过既有编辑路径形成本地草稿；校验失配/失败即关闭，不自动保存或写回。
- 会话全文快照改为 `scanRows(count,start)` 分页（256 行/页、96 行块构建、逐页释放），切文档或代次变化立即丢弃旧 snapshot/页；真实 `scanRows`/`windowRows` 扁平 runs 适配与末页夹紧。
- 文档切换期间不整表重建、强制高度测量有界化、预览上下文 O(N) 紧凑存储、目标编辑器布局批读批写；已知残余：反向切换偶有约 0.3s 间隔。

### 模块与文档治理

- 新增模块 `chrome-layout.js`（ADR-0026，owner `workspace-chrome`）与 `dictionary-view.js`（ADR-0027，owner `workspace-dictionary`）；`app.js` 4,270 / 4,318 行，仅组合根/一行委托。
- `docs/MODULE_OWNERSHIP.md`/`module-owners.json`、`FEATURE_GUARD_INDEX`、`UNRELEASED`、`BUGS`、`SMOKE`、`SMOKE_RESULTS`、`WORKSPACE_CHROME`、`FONT_AUDIT`、`THIRD_PARTY_DICTIONARIES` 等同步；ADR 共 27 份。

## 验证

- 离线门禁：`python tests/run_all.py --full` **177/177 passed**；`python scripts/check_arch.py` PASS（27 ADR）；Electron contracts **12/12 PASS**；`node --check bridge/bridge.js` 通过。
- 真机/冒烟：用户确认本轮真机冒烟证据齐全（2026-12-23）；`D:\软件\Serapi` 已安装 18:11 构建，`resources/dictionaries` 不存在、`app.asar` 含 `dictionary-view.js`、无 `ja-zh` 资源；sidecar `dictionary.info` 无 `ja-zh-thesaurus`、`tomoshi` ready；`かける` 1 hit/5 entries、`見る` 1 hit/1 entry、`食べる` 1 hit/1 entry。
- 词典/弹层：E372 运行时 harness 覆盖加载/空/错+重试/多来源/同来源 5 条/展开收起/关闭/焦点/dark-custom-bg 玻璃；E373 移除随包词库、纯 opt-in 与侧车实测；详见 `docs/SMOKE_RESULTS.md`。
- 对比度/搜索栏：E374 无头 Chrome 真实顶栏 HTML + 完整 CSS，六档宽度搜索中心 delta=0；paper/mist 柔和档 source=target，译文/标题不变；高对比保持原强度。
- 安装/更新：E370/E371 静默更新、可选页页头、`/S /tomoshi` 路径与 per-user 隔离安装记录见 `SMOKE_RESULTS`；本机 18:11 覆盖安装已成功执行。
- P0/dev：`docs/SMOKE_RESULTS.md` 的 2026-12-22 dev P0 矩阵与 2026-12-23 UI 后关键回归；P0 evidence 见 `docs/release-evidence.json`。

## 数据流向

- 词典/更新：只使用本机 sidecar 与本机词典文件；不新增网络目的地、遥测或持久化；不把项目正文/注释/账号/URL/GUID 写入日志或 fixture；移除随包常用词库数据，不引入远端下载。
- V3-lite inline assist：只读当前会话内存中的当前段/token/选区、当前有效 hits 与当前文档已加载的已保存旧段；Tab 通过既有编辑路径形成本地草稿；不新增持久化或外部请求。
- 状态/确认/命中：继续走既有 memoQ API 与 bridge，没有新增外部目的地；文档/测试记录只用段号、布尔、计数、长度/哈希与状态，不含真实 URL、GUID、项目名、正文或注释。

## 未覆盖与已知边界

- 未重跑 N1–N24 全量安装版矩阵；P0 写回/确认/权限/失败路径沿用既有安装版真机证据 + 2026-12-22/23 dev 矩阵/关键回归 + 用户确认。
- 全新安装 GUI 可选页的三条路径（不勾/勾选/本地已有词典跳过）与旧版缺失 Tomoshi 的 `/S` 更新未在本次重新逐项做安装版手测；E370/E371 的静默安装与 `/S /tomoshi` 路径已有安装版记录，E373 的“不强制”由安装器脚本/静态契约覆盖。
- E307 启动首屏短暂显示前窗口（骨架未出现）仍是已接受已知问题。
- E370 源码目录直接运行 Setup 的 per-user 误报边界仍在；复制到下载/临时目录不受影响。
- macOS 本轮不构建、不等待；只发布 Windows x64 Setup。
- 用户自放 StarDict / 自定义 JSON 词典读取能力保留，但不属于随包功能。

## 安装包

- Windows Setup 由 `v2.5.1` tag 触发的 Windows workflow 构建并附加资产；Release body 由本说明与 CI 生成的 installer checksum 组成。本版 channel=`latest`，会向稳定版用户自动推送。
