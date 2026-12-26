# 已知限制与能力边界（Electron / v2.5.7 主线）

> 本文只描述当前 Electron 主线。1.x/PyQt 历史边界已归档到 [archive/1.x-pyqt/LIMITATIONS_1.x.md](archive/1.x-pyqt/LIMITATIONS_1.x.md)。
> 发布前仍以 `docs/SMOKE.md`、`docs/SMOKE_RESULTS.md` 和 Release notes 为最终验收依据。

## 平台

- **Windows 10/11 x64** 是当前主要验收平台；只分发 NSIS Setup，不再提供 portable。Setup 不内置词典；Tomoshi 全量日中词典是可选组件（全新安装页或应用内更新页明确勾选才安装，旧版/静默更新不会自动安装；已有词典时不提示）。用户仍可把 StarDict 词典放到 `%USERPROFILE%\.serapi\dictionaries`。
- **macOS**：当前阶段暂停，不打 macOS 包，也不跑仓库 macOS workflow；macOS 贡献者暂停。恢复时另评审。历史 arm64/x64 dmg/zip 未开发者签名、未公证，带 quarantine 首次打开需用户手动放行。
- **Linux** 未作为发布平台验证。
- PyQt6 / 1.x 已从 main 和当前发布链移除；历史代码仅通过归档 tag 查阅。
- 本机源码运行如果遇到 Chromium profile 权限问题，可用 `SERAPI_DISABLE_SINGLE_INSTANCE=1` 等诊断开关；这是环境问题，不代表发布包行为。

## Engine / memoQ 页面

- 桥接依赖 memoQ WebTrans 页面结构；memoQ 升级后可能需要更新 `bridge/page_rules.json` 与 fixture。
- 新版 React 页面被真正 `hide()` 后不会继续渲染网格/编辑器，因此 Engine 采用“停放到窗口外但不隐藏”的方式。
- 新版编辑器不响应 JS 合成的 Ctrl/Shift+Enter；确认/拒绝走 memoQ 行接口，按 Serapi 当前 rowId 执行，不依赖 Engine 内部活动行。
- 新版 memoQ 不提供 contextId API；段信息里的上下文/注释/字数限制来自可用的页面/预览接口，解析不到时显示“新版不提供/—”，不伪造 ID。
- 跟踪修改只做识别与写保护；开启跟踪修改、只读、锁定或缺少 rowId 时阻止整段写回，不在 Serapi 内接受/拒绝修订。
- 结构操作 API（lock/clear/split/join）已有能力，但 UI 入口尚未开放，未完成真机冒烟前不推 stable。
- 行数据 API 用 rowId 精确读写；长文档虚拟网格中未渲染行不能假设有 ProseMirror view，写回/确认必须按缓存 rowId 兜底。

## 编辑器与状态

- 段列表有完整段号骨架和 100 段块缓存；2.0.6 起长列表使用“固定 skeleton 估算 + 实际行高测量”的窗口化 DOM（视口附近约 16 行 + 上下 spacer），不再为整份文档创建 2,000+ 行节点；10,000 段性能未专门冒烟。段列表过滤 2.0.5 起按整份文档命中段号驱动（状态分类走 memoQ 原生 `filterSet.status`，原文/译文走全文语料扫描，均带缓存），相似句默认仍覆盖已加载块、可显式全文扫描。
- 编辑器的写回/确认/状态同步以 Engine 行快照和服务器回读为准；不能为了“看起来快”跳过状态校验。
- Ctrl+Enter 后立即输入时，异步详情/快照只能合并元数据，不能覆盖正在编辑的正文或抢光标。
- 空服务端基线、无实际编辑时不应发送无意义 PUT；确认前必须确保写回和确认使用同一 rowId。
- 编辑器行结构、Tag 胶囊、换行 Tag 与原文对齐行必须保持一致；仅为对齐原文的空目标行不能生成尾部换行 Tag。
- 原文/译文双选区用 CSS Highlight 保留视觉，原生 contenteditable 仍只有一个活动选区；这是浏览器限制，不是两条真实 selection。
- 相似句检索范围是当前已加载段，不是启动时全文扫描；子句模板按标点/片段启发式对齐，必要时人工核对。
- 段列表状态分类（全部/确认/R1/R2/拒绝）与原文/译文过滤 2.0.5 起按整份文档判定：结果段号保持真实文档段号，未加载命中行显示骨架。过滤状态下跳行只允许跳到命中段，其余目标会提示先清除筛选；清除过滤后恢复完整骨架与原滚动位置。
- 状态分类走 memoQ 原生 `POST /filter` 的 `filterSet.status`（0 基 rowId → 段号 +1）；只有原生过滤不可用/
  明确失败时才回退全文状态扫描，回退会在过滤栏写明“回退全文扫描”/“扫描兜底”，不冒充原生结果。
  真实返回行覆盖范围、状态枚举完整性（如 `manuallyConfirmed` 是否归入“确认”）与 10,000 段耗时
  仍 `待真机验证`。逐项策略见 [FULL_DOCUMENT_OPS.md](design/FULL_DOCUMENT_OPS.md)。

## 功能边界

### TM / TB

- TM 命中可查看、插入；插入前按当前原文 Tag 映射，原文没有对应 Tag 时不静默丢 Tag。
- TB 详情可查看/编辑；只读术语库拒绝写入。
- **TB 条目删除**：memoQ WebTrans 新版没有可用的 DELETE API（实测 HTTP 405），Serapi UI 隐藏删除入口，请到 memoQ 自己的术语库 UI 删除。
- TB 术语编辑只改主术语/定义/示例，其余字段原样回传；不保证所有自定义字段都能在 Serapi 内编辑。

### 术语快捷添加

- Ctrl+Q 快速添加术语已支持新版编辑器；单术语库可直接加入，多术语库有选择/记忆。
- **Ctrl+E 完整术语编辑**在新版编辑器中走 REST 术语接口；旧版编辑器适配已退役，旧编辑器不再作为 fallback。
- 添加术语不应改写当前译文；失败必须保留编辑内容并明确报错。

### 词典 / 个人资产

- 随包不再内置常用词库；仅 Tomoshi 全量日中词典（StarDict，CC BY-SA 4.0）作为安装器可选组件安装到用户词典目录，是否安装由用户明确勾选决定；其他 StarDict 词典仍由用户自行放置。旧 `.memodesk` 个人库配置路径会自动改写为 `.serapi` 并回退到实际路径。
- 个人资产查询默认优先个人库，可在 设置 → 术语与记忆 关闭「词典个人库优先」改为普通词典优先；查询不包含 TB；个人词条保存在本机工作区（`localStorage`，旧 `personal.json` 首次查词时合并迁入；sidecar 个人库/StarDict 仅作兼容镜像，写入失败不阻塞本地编辑），不外发。
- 本地词典读取有界（P2-07）：StarDict `.ifo` ≤1MiB、`.idx` ≤64MiB 且 ≤1,000,000 条、`.dict` 或解压后 `.dz` ≤64MiB、`.dict.dz` 压缩文件 ≤64MiB、解压/压缩比 ≤64；JSON 词典与个人库 ≤16MiB（各 ≤200,000 条）。`.dict.dz` 用 `gzip.GzipFile` 流式计数，不调用全量 `gzip.decompress`；超限/压缩炸弹/截断 idx/越界 offset/畸形 JSON 以 `dictionary-*`/`personal-*` 清晰错误返回，不静默成功、不覆盖原文件；`replace_entries` 是个人库显式修复入口。实测 Tomoshi（idx 11,867,009B/495,646 条；dict.dz 7,472,683B→解压 23,092,698B，ratio 3.09）在限内。
- Jitendex（`.mdx/.mdd`）未内置；需要 MDict 支持时另行实现。
- 日语活用还原覆盖常见形，不保证与 Yomitan 全规则一致；繁简转换只用于释义展示。
- 本地 StarDict 读取器只支持 `.ifo/.idx/.dict(.dz)`，不支持压缩 `.idx.gz`；不支持 MDict。

### 实时 QA / 预览

- QA 只检查当前段缓存 tokens；行内标记按视觉行/问题定位显示，不自动改文，不进入写路径。
- Tag 差额按 tag 名称/类型/属性/kind 比较，不比较 memoQ 按段分配的数字编号；换行 token 参与计数。
- 预览附加信息依赖预览 HTML；解析失败不影响主编辑流程，只是不显示对应信息。

### 过滤 / 语词检索

- 段列表过滤（状态分类 + 原文/译文 + 叠加条件）按整份文档判定，复杂组合按条件 AND；
  状态分类一次原生 `POST /filter` + `filterState` 轮询，原文/译文首次全文扫描会显示 loading，
  属于整篇读取的硬成本；结果段号保持真实文档段号。
- 原生过滤的 `rangesByRowIds` 是否对每个命中行都返回 `key`、五分类到
  `trConfirmed / r1Confirmed / r2Confirmed / rejected` 的映射是否完全覆盖网页版状态，
  没有真实抓包证据（`待真机验证`）；回退扫描路径只在原生不可用/失败时启用，并显式标注。
- 语词检索走 memoQ 语词检索接口；纯符号查询、搜索资源范围受 memoQ 自身 API 限制。
- 语词检索的触发词高亮和 Tag 展示不能替代人工核对上下文。

## 发布 / 更新

- 未完成真机冒烟不能把版本标成 latest；具体门禁见 `docs/RELEASE_CHECKLIST.md`。
- 更新检查依赖 GitHub Release；发布正文必须包含版本、已知限制和实际产物 checksum。
- 应用内下载安装使用带 SHA256 的 Windows 安装包；没有可校验的安装包时，弹窗在下载页可用的情况下改为通过系统浏览器打开。
- E246 的迟到进度用合成事件验证；Windows Setup 和真实更新链路待验。
- 未签名 macOS 产物不能承诺 Gatekeeper 无提示打开；签名/公证是独立发布任务。

## 数据与隐私

- 用户数据目录是 `~/.serapi/`；旧 `~/.memodesk/` 首次启动迁移配置、草稿和个人资产。
- Chromium profile/session 独立于用户数据；升级前会清理本地 profile 的打包副本，避免登录态/Cookie 进入发布包。
- 发布包不得包含开发机 memoQ URL、Cookie、项目名/正文、个人词典或账号信息。
- workspace 带 CSP（无 inline script、无 unsafe-eval、`connect-src 'none'`；内联 style 属性为受控例外）；`SERAPI_NET_LOG` 默认不写响应体，只有显式 `SERAPI_NET_LOG_BODY=1` 才写经结构脱敏的 400 字 body（仍需人工检查）；perf 日志字段白名单、证书错误日志只写 origin/subject hash；打包版不开放 remote debugging、debug/invoke 只输出安全 shape；`host:capture` 已移除。
- 真实 URL、项目/文档/术语库 GUID、原文/译文、抓包样例、截图中的真实内容一律脱敏；测试只用合成 fixture，且标 `synthetic: true`。

## 当前未闭环

- 状态抖动/段信息临时 trace 工具已移除，避免敏感数据落盘；只能依据离线状态机测试与 `SMOKE_RESULTS` 判断。
- 新版 Ctrl+E 已走 REST 术语接口（见上文）；10,000 段性能、macOS 签名/真机仍在推进。PR #6 i18n 骨架已合入，现有文案按界面分批迁移。
- 2.0.5 状态分类过滤与全文过滤策略：离线守卫已绿，真实长文档的分类命中/原生 filter 返回行/状态枚举/
  全文扫描耗时、过滤后写回/确认/跳行的真机行为**待真机验证**（步骤见 `docs/SMOKE.md` E104/E105，
  策略见 `docs/design/FULL_DOCUMENT_OPS.md`）。

## 2.1.6 协作刷新边界

- 远端行内容刷新依赖 Engine 已渲染行的 DOM 事件；未挂载/未渲染行不会被实时推送，进入对应块时按 4 秒新鲜度重新拉取。
- 远端确认会失效 TM/TB 命中缓存；只有确认行当前时立即重查，其他行懒刷新。不同客户端/长文档的真实同步延迟与顺位仍待真机验证。
- 本地 dirty 行、当前编辑器和写回 rowId 不受远端刷新覆盖；冲突只提示，不自动合并。

## 2026-12-03 本地补充（术语高亮 / QA / 引导）

- 术语高亮只使用当前行 TB 命中词表；当前行未命中而仅存在于完整术语库的术语，输入时不会立即高亮。
- QA 缺术语默认只检查当前行 TB 命中，不是完整术语库；最长匹配优先源术语，目标术语采用 NFKC/大小写/英文词边界判断，仍不能覆盖所有语言变体。
- 详细版引导 14 步是默认；简洁版保留原 4 步。若某些步骤目标在当前窗口不可见会自动跳过。

## 2026-12-03 首页/自动恢复边界

- “记住上次打开的文档及所在段”默认**不勾选**；显式勾选后才在本机 localStorage 保存完整上次文档 URL（含 origin、项目/文档 GUID）和按 canonical 文档 hash 保存的段号/行身份映射。项目 Tag 规则与快捷术语库记忆的 map key 使用 hash 项目 alias，落盘不含真实 `origin|projectGUID`。只在本机使用，不进入日志/Release。取消勾选或移除已保存服务器会清除上次文档地址、段记忆与项目 Tag 规则（不删未保存草稿）。
- 设置 → 术语与记忆 → 「清除本机文档痕迹」经危险确认后会同时删除上述 URL/段记忆/项目 Tag 规则与全部本地草稿（含未保存译文，不可撤销）；不会退出登录、删除词典、服务器列表或其他设置。清理登录态、退出登录或 Chromium profile 迁移不会清除 localStorage 中的文档/Tag/草稿数据，需要时使用该设置入口。
- 自动恢复依赖已保存服务器和本机 Chromium cookie；cookie 失效时回首页提示登录，不自动弹连接页。
- 没有上次文档时只能恢复到 memoQ 任务列表，需要用户打开文档后进入工作区。
- 首页空态不加载段列表；连接页是唯一连接入口。
