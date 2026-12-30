# 更新记录

> 这个文件只保留正式 Release 摘要；历史版本见 [`docs/archive/changelog/CHANGELOG_2026-12-08.md`](docs/archive/changelog/CHANGELOG_2026-12-08.md)。
> 未发版变更写 [`docs/UNRELEASED.md`](docs/UNRELEASED.md)。

## 2.6.2（2026-12-30，latest）

- **旧内容与草稿回退修复**：修复拒绝段再次拒绝、Ctrl+S、Ctrl+Enter 后偶发显示编辑前旧正文或假「草稿」徽标；保存后的历史草稿别名会被完整清理，过期恢复对话框不再套用旧内容（E472、E474）。
- **新增「草稿」筛选**：段列表可集中查看当前文档中未保存、已落盘但未恢复的草稿，排除「待核验」，已落盘未恢复的段显示「待恢复」而不自动恢复正文（E473）。
- **状态筛选可横向滚动**：默认栏宽下不再裁切右侧「草稿」，新增细横向滚动条，并拉开与下方文本筛选的间距（E475）。
- **验证范围**：本轮写回/确认 P0 修复已在 2.6.2 安装版 Setup（隔离目录/profile、合成测试文档）复测：第 3 段 Ctrl+Enter 确认到 R2 且无草稿残留，第 7 段拒绝态编辑后再拒绝回看正文与状态正确且无草稿；完整 N1–N24 未全量重跑，其余待真机项见 `docs/SMOKE.md`。

## 2.6.1（2026-12-29，latest）

- **筛选结果完整显示**：筛选完成后一次列出全部命中行（超过 500 段也完整保留），段号、状态与摘要直接可见；滚动到顶部或底部只滚动，不再触发虚拟分块加载。
- **命中正文后台补齐**：状态/分类筛选先用 memoQ 原生筛选显示全部命中行，未加载正文在后台分块补齐；补齐过程不阻塞滚动和编辑，清除筛选后恢复文档虚拟列表并保留当前选中段。
- **发版工具**：新增本机 release prepare 脚本，统一同步版本号、release evidence 与 CHANGELOG，减少人工漏填。

说明：本轮未重跑完整 N1–N24、真实安装版升级冒烟；E471 已完成 dev 合成 2500 段测试文档复测，安装版/真实 memoQ 长文档仍待按 `docs/SMOKE.md` E471 复测。P0 写回/确认/状态事务与存储 schema 未变，P0 证据沿用既有真机证据。

## 2.6.0（2026-12-29，latest）

- **筛选体验**：清除筛选后保留当前选中的段，不再固定回筛选前段（E460）；刚打开文档立即筛选先等待权威总段数，全文命中不再只覆盖前 100 段（E464）；首次全文筛选改为分页读取并支持有界并行，减少整包处理阻塞（E461/E465）；筛选/清除时虚拟骨架跟随权威总段数，切回「全部」不再出现约 7 秒卡死（E468）。
- **段记忆与文档切换**：设置 → 术语与记忆补齐「记住上次打开的文档及所在段」开关（E466，默认仍关闭，与连接页同步）；切回文档按段号身份恢复记忆并在最终布局后显式定位视口（E467）；修复目标段在开头 1–33 段时 `jumpToRows` 误等 8 秒超时（E469）；深段跳转后立即切换文档不再被 15 秒静默窗口阻塞，dev 实测约 14.3 秒降至约 0.6 秒（E470）。
- **Release notes 排版**：更新摘要改为 Markdown 列表，P0 证据明细默认折叠（E462）。
- **验证**：离线全量 219/219、Electron contracts 17/17、check_arch PASS（33 ADR）；dev 合成测试文档已复测深段记忆恢复/文档切换与 E469/E470，详见 `docs/SMOKE_RESULTS.md`；本轮未改 P0 写回/确认/状态事务、canonical Tag 或持久化 schema，P0 真机证据沿用 2.5.7；完整 N1–N24 与安装版升级冒烟未重跑，详见 `docs/archive/releases/RELEASE_2.6.0.md`。

## 2.5.8（2026-12-29，latest）

- **筛选结果保留（E459）**：新增「设置 → 编辑器 → 筛选结果保留」（默认开启）。筛选后编辑并改变段状态（如把拒绝段确认）时，该段在用户清除或修改筛选前仍保留在结果列表中，并原位显示操作后的译文与最新状态；关闭设置后立即重新应用筛选，恢复旧行为（状态不符合即移出、新符合即加入）。
- **筛选清除竞态修复（E458）**：修复清除筛选后、在途整快照刷新返回时把选中段/编辑器拉回命中段的问题；快照安装前改用实时选中行，窗口守卫与恢复同步。
- **验证**：E458/E459 联合分支离线全量 218/218、Electron contracts 17/17、check_arch PASS（33 ADR）；本轮未重跑真实 memoQ 真机，E458/E459 真机步骤见 `docs/SMOKE.md`，既有 2.5.7 真机证据（P0 写回/确认/状态与安装升级）继续有效；详见 `docs/archive/releases/RELEASE_2.5.8.md`。

## 2.5.7（2026-12-27，latest）

- **E457 安装版清理入口修复**：`boot-glue.js` 创建 settings-actions 控制器时漏传 `storage`，导致“设置 → 术语与记忆 → 清除本机文档痕迹”确认后只删段记忆、5 个草稿与项目 Tag 规则未清并提示“部分本机文档数据未能清除”；修复为注入 `storage: localStorage`，确认后完整清除并提示成功（取消零修改），同时恢复 settings 分区/TB detail 偏好持久化。
- **真实安装版验证**：已安装 2.5.5 目录实际覆盖升级 2.5.6，真实 profile 31→29 个 localStorage key 的 hash 迁移通过（URL/项目 key 变 16-hex/`h:<hash>`，5 草稿/personal 保留）；再覆盖升级 2.5.7，profile 副本确认清理 29→24 keys、5 草稿清零、personal/settings 保留、toast 成功；已安装 2.5.7 上 Ctrl+R 重载保留保存标记、`readSegment` 不回旧 baseline，清理后恢复 baseline。E457 修复接线守卫先红后绿；离线 218/218、Electron 17/17、check_arch PASS（33 ADR）。2.5.6 的 E397–E456 范围与真机证据继续有效；详见 `docs/archive/releases/RELEASE_2.5.7.md`。

## 2.5.6（2026-12-27，latest）

- 写回/确认/状态权威：写回或确认飞行中切行不再误判 stale；被取代/晚到的 ok/pending confirm ack 不再覆盖新事务或清草稿；`statusDowngradeAllowed` 一次性消费覆盖 bulk/targeted/virtual/status-only 与 app 快照；loaded-status 刷新改用 `window.serapiHost` 并按代次；文档切换保存草稿由 `tgtRuns` 重建非当前行 tokens。E406–E410。
- 编辑器与恢复：原文不存在的 target Tag pill 红色 `!` 警示（E405）；跨行粘贴后 Ctrl+Z 恢复 baseline（E454，`renderEditor(skipReconcile)`）；workspace 重载刷新 stale Engine（E455）；未挂载 Engine view 的写入也发 `row-view-stale`，`readSegment` 不再返回旧标记（E456）；锁定段/含 pill 光标/跨文档同 rowId/跨行结构操作加固（E411–E416）；冷启动登录后自动回工作区（E404）。
- 界面与导航：整体删除语境卡片及关联设置/逻辑/测试（E401，N19/N20 移除）；底部冗余 toast 收敛（E398）；Ctrl+R 重载后连接标签正确（E397）；过滤清除回原选段（E400）；TM 两段相似往返全文跳转（E403/E442）；相似句计数与缓存预计算（E399/E402）。
- 隐私与安全（ADR-0033）：Cookie 只提升受信 memoQ host；日志结构脱敏且默认不写 body（`SERAPI_NET_LOG_BODY=1` 才 opt-in 并截断，仍需人工检查）；perf 白名单与坏 payload 拒绝；证书错误只写 origin/subject 8 位 hash；workspace CSP；诊断 env 收窄；bridge 事件默认不带 pathname；本地文档/Tag/记忆 key hash 化、记住上次文档默认 opt-out、设置新增“清除本机文档痕迹”危险确认；词典读取上限；删除 `host:capture`；workspace 禁用任意导航、更新下载绑定官方 feed 的 version/URL/digest、Engine 仅受信 origin 注入并校验 sender/frame/事件、`sidecar:call` 12 方法白名单（E438–E453）。
- Bridge/sidecar/构建：状态词表对齐 canonical、未知保留、opaque rowId/分页/混合状态 fail-closed（E417–E425）；术语/在线任务信封校验；背景 legacy 清理、更新对话框失败分支、包文件名版本=tag、`dist:zip`、SidecarClient 错误恢复、旧 injectId 隔离（E431–E437）；过滤态导航、TM 片段空映射、inline assist 句尾标点、个人词条改名撞名零修改（E426–E430）。
- 守卫与真机：ADR-0032/0033 落地；离线 **218/218**、Electron contracts **17/17**、check_arch PASS（33 ADR）。真实 memoQ 合成 2500 段测试文档 dev（2026-12-26）与 2.5.6 打包版 win-unpacked（隔离 smoke profile，2026-12-27）冒烟：E405 Tag 警示、E454 跨行粘贴撤销、E455/E456 旧视图刷新、保存/Ctrl+Enter R2 已核验+自动前进+10s 稳定、ack 暂扣注入/21s 延迟/外部重新确认、诊断 env/证书 tag 等通过；清理后第 3 段 68 字/edited、第 4 段 `reviewer2`、第 239 段 25 字/edited baseline。已知边界：未重跑完整 N1–N24，未在安装目录覆盖安装（同构建 win-unpacked 冒烟），物理 IME/跨文档同 rowId/真实 SSO/服务端主动降级/安装版升级迁移等未覆盖；详见 `docs/archive/releases/RELEASE_2.5.6.md`。

## 2.5.5（2026-12-25，latest）

- 个人词典：完整词典的个人库命中改以工作区个人库为权威；状态「验证中/已验证/废弃」改为独立 pill（不进释义），个人库命中新增「编辑」复用捕获浮窗并刷新完整词典；旧 `personal.json` 首次查词一次性合并（本地状态优先、旧独有保留）并镜像；个人资产面板状态 pill/删除修复；设置新增「词典个人库优先」（默认开，关闭后普通词典优先）。E396。
- 确认/状态刷新：同文档 listRows 状态/核验变化原位更新，不再重建编辑器/重置光标；自动前进后的 focusout 恢复不再抢原文拖选焦点。E386。
- 记忆段重开：首个数据窗口直接以记忆段为中心（`jumpToRows`），首个 snapshot 的 current 即记忆段，恢复先于首次列表/编辑器渲染。E385。
- 实时 QA 0ms 触发真正下一 macrotask；与进行中的 hits/detail 合并，相同 QA 结果不重写右栏、不触碰编辑器与高亮；输入/切段保持 320ms。E392。
- TM 插入后段列表相似度即时更新：虚拟补丁复制 `tmRate`、单行刷新 rate-only、`applyRemoteSegment` rate-only、TM 成功插入乐观采用命中率（TB/失败/非法不动），Engine 值仍权威。E394。
- 完整词典搜索栏（默认带入选区、Enter 复用查询、IME Enter 不查询、焦点留在输入框）；TM 命中详情转发并显示「更新 + 创建」历史；sidecar normalize 快照省略空 `hits`，同文档刷新不再清空命中面板。E387 / E391 / E389。
- 界面：段列表滚动条在 0% 玻璃/任意壁纸下保持可见（主题胶囊轨道+分级 thumb）；窗口背景新增「清晰壁纸 / 柔和毛玻璃」预设与清晰模式（去模糊/满饱和/取消放大），保留默认柔和风格。E393 / E395。
- 修复 Ctrl+Q quick-add 空响应体诊断（空 500 → `HTTP 500 · 空响应体`，空 409 → 术语已存在）；修正旧版 HKCU `CookieSnapshot` 清理键名。E388 / E390。守卫迁移批次 6–11 收口，离线 183/183、Electron contracts 12/12、check_arch PASS（30 ADR）。
- 本版为 latest；2.5.5 打包版真实 memoQ 合成测试文档 `serapi_smoke_2500_zh-ja_tags.xlsx` 真机冒烟：E385 记忆 row1040 首窗 1029–1043/active1040；E386 确认后自动前进新行渲染、settle 后 2.6s 0 次编辑 DOM 重建，原文拖选 21 字成功，row3 恢复 68 字/编辑；E387 搜索、E391 更新历史、E392 QA 一次更新（+347ms）后静置 3s 零抖动、E394 相似度 0%→99%、E396 状态 pill/编辑/废弃刷新与真实个人库 hash 未变。已知边界：工作区重载后手动深跳初始窗口外行停在加载（2.5.4 基线已存在）、未重跑 N1–N24、E396 sidecar 镜像受 ACL 阻塞以本地库为准；详见 `docs/archive/releases/RELEASE_2.5.5.md`。

## 2.5.4（2026-12-24，latest）

- 确认后核验提速：bridge 仍要求连续两次 confirmed 整行读回（首次轮询 250→0ms、第二次读回间隔 350→200ms，读到非确认态复位连续计数）；coordinator 在 ack 后立即做一次只读 `rowStatuses` 结算，不再固定等 6.5 秒 + 两次 1 秒读回；低于 ack 先 250ms 重读一次、两次都低才报回退；读异常仍失败并清保护 pin，绝不自动重确认或补写（E383，ADR-0030，修订 ADR-0028 §B）。
- 确认后左栏用「待核验」替代长时间「草稿」徽标：确认受理即显示，结算通过后徽标整体消失；回退/失败/新编辑/新保存退回草稿并保留恢复能力；核验前后不重建、不改变正文（E383）。
- 修复 Ctrl+X 剪切 Tag 再粘贴丢失原 Tag、多出换行/只剩键值：`cut` 接入 E378 自包含剪贴板协议（plain/html/自定义 MIME），仅可编辑译文选区用 `execCommand("delete")` 走原生 input；只读原文、跨列 mixed、锁定段只复制不删除（E384，ADR-0030）。
- 本版为 latest；离线 183/183、Electron contracts 12/12、check_arch PASS（30 ADR）。真实 memoQ 合成测试文档（隔离 dev + 2.5.4 打包版 win-unpacked）：确认「已核验」从旧 9.115s 降到 dev 1.31s / 打包版 1.343s（约 7.0×/6.8×），171/353ms 起待核验、1079/1225ms ack、1310/1343ms 清徽标；row9 单 target Tag `Ctrl+X→Ctrl+V` 恢复 1 pill/1 行/34 字、无额外换行，只读原文/跨列不删除；row3 恢复 68 字/edited、row9 恢复 34 字/1 原生 pill/R2。NSIS Setup 已构建；本次静默安装未完成，未在安装目录覆盖（详见 `docs/archive/releases/RELEASE_2.5.4.md`）。未重跑 N1–N24 全量矩阵。

## 2.5.3（2026-12-24，latest）

- 修复确认写回被二次写入打回「编辑」：所有保存/确认写回统一走一次 rowId `PUT /rows/{rowId}`，不再 dispatch memoQ 活 ProseMirror；已挂载的 Engine 视图仅在下次显示时只读 reload（E381，ADR-0028）。
- 确认回执不再立即算成功：6.5 秒静默 + 连续两次只读 `rowStatuses` ≥ ack 等级才清草稿/报「已核验」；回落则保留草稿、提示「确认未落地」、不自动重确认（E381）。
- 启动幕布与主页→工作区动画恢复显卡合成：Windows 不再无条件 `app.disableHardwareAcceleration()`，默认跟随 Electron/Chromium；仅显式 `SERAPI_DISABLE_HW_ACCEL=1` 或 `--disable-gpu` 强制软件渲染；不弹窗、不加设置项/状态提示、不采样 FPS、不改 OS 设置、不改 E376 动效与视觉（E382，ADR-0029）。
- 本版为 latest；离线 182/182、Electron contracts 12/12、check_arch PASS（29 ADR）。安装版 2.5.3 真机（真实 memoQ + 合成测试文档、独立临时 profile）：写回只 1 次 PUT + 1 次确认，约 9.13 秒「R2 · 已核验」，33 秒后不回退；启动幕布整段 56–72fps、揭开段 84.5–96.4fps（仍有少量启动长帧）。未重跑 N1–N24 全量矩阵，GPU 路径未覆盖 RDP/VM/多屏/高 DPI/录屏与其他显卡；详情见 `docs/archive/releases/RELEASE_2.5.3.md`。

## 2.5.2（2026-12-24，latest）

- 修复长文档确认状态回退：虚拟列表周期 `listRows` 补丁不再用滞后行缓存把已确认/已审校行降回「编辑」；低状态改走既有只读双源校验，本机写回与旧适配器语义保留。
- 复制粘贴重做：原文/译文单列复制，不带行号、网格、另一列和右侧字数，不再出现成堆空行；跨行保留普通 Tag 与换行 Tag 身份；粘贴按当前原文绑定校验，未匹配 Tag 跳过并提示，换行 Tag 无模板时保留普通换行；跨段/跨文档/失焦仍有效（同应用会话）。
- 单字中文术语高亮：单字汉字 TB 术语进入高亮（单 ASCII 字母/数字/标点等仍排除）；切段后标点高亮自动出现，不必先输入（详情失败/本地编辑路径在 loading 结束后补发一次共享刷新）。
- 将 2.5.1 之后待发的启动幕布与短动效带入正式版：纸幕/墨玉首帧、主页→工作区 280/360ms 转场、右栏参考/QA 页签指示条与面板淡入；仅动 opacity/transform（启动幕布 mask-image 为规范唯一例外），reduced-motion / perf-lite 降级。
- 渲染所有权核对：编辑 DOM 仍由 editor-render 单一渲染；术语 ranges 归 term-highlight，标点/引号/空格绘制归 punctuation-view，scheduleHighlightView 为唯一合并 rAF 入口；无新增独立绘制通道。
- 本版为 latest；离线 180/180、Electron contracts 12/12、check_arch PASS（27 ADR）。2026-12-24 按用户指示在隔离 dev（临时 profile + 合成 fixture）完成本日改动冒烟；未重跑真实 memoQ N1–N24 全量矩阵，P0 既有真机证据沿用；详情见 `docs/archive/releases/RELEASE_2.5.2.md`。

## 2.5.1（2026-12-23，latest）

- 词典只保留可选的 Tomoshi：移除随包的日中常用词库与资源；全新安装或应用内更新默认不勾选，只有明确勾选才安装，旧版/静默更新不自动补装；安装版 sidecar 随 dist 重建，修复安装后查不到词。
- 完整词典弹层：词典卡片“查看全部”打开完整词典，按来源分组显示全部命中与同一来源全部词条（`かける` 5 条）；来源无编号/无专属颜色，只留名称 + 许可 + 中性来源栏；加载/空/错三态、长释义逐条展开、Esc/焦点陷阱与玻璃材质同步。
- 浅色对比度新增“柔和”档（配置值仍为 `strong`）：只把原文提到标准译文深度，不改译文/标题/图标；高对比保持原强度、深色不变。Ctrl+K 搜索栏改为三列等宽网格，相对窗口严格居中。
- 工作区 UI：更紧凑顶栏/去底栏、右栏参考/QA 分页、三栏可拖拽并持久化、TM 详情列表/阅读模式与清晰差异、QA 统一按规则分组的全部问题清单；TM 详情默认高度放宽、连接页返回修复。
- 写回/确认/状态：确认事务终态保留草稿与失败回滚、确认失败反馈不被自动前进覆盖；跨文档/迟到响应隔离；锁定/只读/跟踪修改策略读取嵌套 flags；写回错误脱敏；额外换行复用最后有效模板；状态词表与 canonical 状态收敛。
- 文档切换与长文档：canonical 文档身份与草稿 v3 迁移、opaque rowId、文档切换内存/性能优化、跳转 stale total、preview 超时/重试/缓存、同文档 TM 跳转/返回与 loading 收尾。
- inline assist V3-lite：同文档句级对齐、字面相似与替换式续写（只读建议；Tab 才形成本地草稿），全文快照分页加载/逐页释放，避免切文档内存峰值；失败即关闭/失配不插入。
- 适配器与契约：Bridge ready 握手/有界重试、version/schema 契约、memoQ 私有 DOM/React/ProseMirror 适配器隔离；新增 chrome-layout（ADR-0026）与 dictionary-view（ADR-0027）模块边界。
- 本版为 latest；用户确认 2026-12-23 真机冒烟证据齐全。离线 177/177、Electron contracts 12/12、check_arch PASS、ADR 27；安装版 18:11 构建已验证 Tomoshi-only 资源与 sidecar。未重跑 N1–N24 全量安装版矩阵，已知边界见 `docs/archive/releases/RELEASE_2.5.1.md`。

## 2.5.0（2026-12-18，latest）

- 新增 inline assist：当前段 TB 术语前缀补全、近形术语纠错、进入译文时的已保存同文档句级复用与 Tag token 映射；v2 第一片增加光标上下文、整句前缀续写、当前段 TM 精确命中、固定排序和来源/匹配原因说明；仍是本地确定性规则，单条 ghost、Tab 接受、Esc 关闭。
- inline assist v2 合成评测 60/60、正例覆盖 30/30、误报 0；v1 基线保持 40/60。B/C 模糊/更灵活对齐仍只评测，不启用。
- 修复状态/确认相邻链路：恢复状态/详情同步绑定、跨文档状态隔离、保存后采用服务端 status；确认自动前进后 TMTB 原位加载并保留译文光标。
- 修复同文档 TM 命中与跳转：快速切段请求隔离、未缓存段 loading 收尾、可见 hit.src 优先、换行空格第二遍匹配、返回按钮可见、未加载跳转 busy/取消。
- 5000 字单段长文 TB 高亮/标点重绘改用平面偏移区间索引 + 二分查找，保留 Range fallback。
- 本版为 latest；用户确认 inline assist 新功能在安装版 v2.5.0 复测通过，其他写回/确认等功能沿用此前版本真机测试证据。`docs/release-evidence.json` 记 `channel=latest`、`p0_latest_ready=true`、P0 evidence 全 pass；E307 启动首屏短前窗闪现仍为已接受已知问题。

## 2.4.1（2026-12-17，latest）

- 修复真实 IME 上屏后 model 未收编导致的吞字：compositionend 先收编，Enter/合并/删除前同步，Enter 建行使用干净 token 文本。
- 深段启动首屏加入隐藏工作区与目标块提前预取（不等暂态 total）；安装版 v2.4.1 复测仍短暂显示前窗口（骨架未出现），已接受为已知问题。
- 修复标点分类整块误判：全角拉丁字母/数字、CJK 文字标记和非标点符号不再当标点，也不再把全角字母/数字转半角。
- 全角拉丁字母/数字归入 Latin 字体 run；全角标点与半角片假名仍归 CJK。
- 本版为 latest；用户安装版复核/验收确认 P0 可发布，E306/E308/E309 未报问题；E307 残余短闪现记为已知问题，不阻塞本版。

## 2.4.0（2026-12-17，prerelease）

- 实时 QA 语义换行：按 Tag 规则显示为换行的 `<br>` / `mq:ch` 不再误报缺少 Tag；视觉行数、Tag 计数和行长使用同一套语义；同根因告警合并，置信度分层，中低置信进入可展开的待确认区。
- QA 降噪：同一段可按规则忽略当前告警（正文变化自动恢复）；数字年份、URL 内数字、列表编号及术语大小写等提供显式可关闭选项。
- Tag 规则：分类切换时隐藏不适用字段；保存全局规则时检测旧项目级同义规则，可一键统一到全局。
- 文档切换、深段记忆、IME 组合保护与非虚拟窗口本地编辑保留等 P0 相关 dev 修复进入本版；安装版 P0 完整矩阵尚未复测，因此本版为预发布版。

## 2.3.7（2026-12-16，latest）

- 新增按文档记住上次所在段：重开/切回文档或刷新工作区后恢复上次停留段，并在未锁定、确实恢复保存段时自动聚焦译文编辑区首行行首。
- 修正目标编辑器折行内/软换行行首的上下键移动、空行与纯 Tag 行落点、视觉 x 保持；程序化聚焦与同段重绘后焦点保持。
- 修复草稿假阳性与段内吞字/跨段串文：统一干净文本基线、渲染前收编守卫、三态草稿恢复对话框继续生效。
- Tag pill 长文本显示限长；TM/TB 快速切段热读；当前行高亮与滚动稳定性修复。
- 新增本机按文档行记忆映射 `serapi:lastSegmentByDocument`，不离开本机；与“记住上次打开的文档及所在段”开关联动，关闭即清除。

## 2.3.6（2026-12-16，latest）

- 修复切走误报草稿：未编辑的段（含 Tag 的行必现）切走后不再被标脏、不再产生污染草稿，已有污染状态下次刷新自动自愈。
- 修复写回后「与远端不一致」假告警与随后的状态抖动回「已编辑」——Tag 徽章文本污染写回基线的同根因，历史被锁死的段下次读取自动收敛。
- 编辑器内部模块化重构：7000+ 行的 app.js 拆分为 20 个模块（纯移动、零行为变化），为 memoQ 13.0 迁移降低维护成本。

## 2.3.5（2026-12-15，latest）

- 修复含换行 Tag（mq:ch）的段写回必失败「原文没有可复用的换行 Tag，已拒绝写回」：无模板时换行由桥接按原文 symbol 有序恢复，br + mqch 混合文档写回 Tag 数量与种类保持一致。
- 修复草稿卡死（恢复后被刷回、假冲突、Ctrl+Enter 提示确认状态未收敛）。
- 修复 IME 输入期间远端刷新导致光标跳行尾、合成文字被销毁。
- 修复确认后段状态 confirmed→reviewer2→edited 抖动。
- 修复 TM/TB 命中面板虚假空态与滚动时高频闪烁。
- 修复编辑器滚动：Enter 后滚动条跟随当前编辑行、删字不再上蹿、合并行不打回顶部。
- 写回成功即本地权威，memoQ 晚到的旧副本不再顶掉已确认内容。
- dev 实例默认双实例（独立配置目录 Serapi-dev，与安装版并存）。
- 修复弱编号同名换行 Tag 多匹配时写回被拒「无法唯一对应原文 occurrence」（#157）。
- 修复引擎整快照刷新把非活动行未保存编辑抹掉（切走再回丢字，#158）。
- 修复草稿保存指示不诚实（保存发生/被拒都不更新提示，#159）。
- 修复 IME 转换中切走丢字（focusout 捕获收编 + 根失焦门，#160/#161/#163）。
- 修复行首退格删换行后光标落行尾、连续删换行要手动移光标，及第二次退格不合并（E290 focusout 回归一并修复，#166）。
- 修复跨行选中删除只删内容留行壳、换行 Tag 从行结构再生；全选删除不再走单独特判（#166）。

## 2.3.4（2026-12-15，prerelease）

- Tag 规则体系重构：规则分全局/项目两层并按具体身份匹配，未配置 Tag 按 memoQ 原样显示；点原文 Tag 配规则更省心，换行等分类只显示相关字段。
- 写回对齐 memoQ 语义：译文 Tag 数量与原文不符只警告不阻塞；F9 不再误报「原生编号尚未载入」。
- 修复 Enter 换行在真实输入路径残留 `<br>`、光标漂移与写回 nodeType 失败。
- 修复 emoji 等非 BMP 字符导致整段写回 400；Ctrl+A 全选删除现在真正清空整段，Ctrl+Z 可恢复。
- 更新弹窗启动安装后不再被迟到的下载进度覆盖。
- 本版为 prerelease；direct:true、Setup 复核及完整 P0 真机矩阵仍有未覆盖项。

## 2.3.3（2026-12-14，prerelease）

- 修复 R2 行写回、Engine 网页端实时刷新与长文档 TM/TB 行关联。
- 草稿快照、确认 watchdog、状态 pending、切行详情与文档 fallback 按行会话隔离，旧响应不得污染新编辑。
- 连续输入不默认刷新 TM/TB；术语修改只失效当前行缓存，保留其他行结果。
- F9、TM、复制与换行拆分统一 Tag 原生 occurrence 和单一写回计划；项目换行按视觉顺序写回。
- Tag 样式改为局部 pill 投影；弱快照不再降级强原生身份，弱证据下 F9 零插入并保留草稿。
- 本版为 prerelease；direct:true、长文档持久化、真实权限/失败路径、Setup 复核及完整 P0 真机矩阵仍有未覆盖项。

## 2.3.2（2026-12-08，prerelease）

- TM 详情改为有效原文/TM 原文内联差异/TM 译文三段；深色 diff 改低饱和背景+下划线。
- 详情字号 13–20px 可设置；相似句默认宽抽屉横向布局。
- 修复符号+英文术语跨节点不自动高亮、切段高亮抖动/TM/TB 重复刷新。
- 修复冷启动/频繁切段后 TM/TB 永久 loading；选段提前发请求，host 调用加超时。
- 文档账本完成 2.3.1 窗口归档；本版为 prerelease，P0 真机矩阵仍有待复测项。

## 2.3.1（2026-12-08）

- 修复 2.3.0 安装版连接 memoQ 后不打开工作区：主进程 `noteEngineNavigation` TDZ ReferenceError。
- 优化文档打开后自动进入工作区：in-flight 刷新 120ms 重试、home-mode 750ms 探测、document-opened 60ms 刷新。
- 119/119 离线测试、11/11 contracts、check_arch PASS；完整 N1–N24 真机冒烟未重跑，未覆盖项见 [`docs/archive/releases/RELEASE_2.3.1.md`](docs/archive/releases/RELEASE_2.3.1.md)。

## 历史

- 2.3.0 及更早：[`CHANGELOG_2026-12-08.md`](docs/archive/changelog/CHANGELOG_2026-12-08.md)
