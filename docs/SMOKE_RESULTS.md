# 真机冒烟结果

## 2026-12-01 · Electron 2.0.6（待真机验证）

- 离线：`tests/run_all.py --full` 59/59；Electron contracts 10/10。
- 新增守卫：`electron/tests/workspace-contract.js`（双选区、浮窗拖拽/缩放、TMTB 刷新触发）。

| 项 | 结果 |
|---|---|
| E108 双选区与 Ctrl+Q | ☐ 待真机验证（已实现；选区条/高亮/清除逻辑离线通过） |
| E109 相似句浮窗 | ☐ 待真机验证（已实现拖拽/缩放/持久化/不抢焦点） |
| E110 TM/TB 动作后刷新 | ☐ 待真机验证（已实现切行/写回/术语失效；离线触发探针通过） |
| E111 长文档跳转/确认 | ◐ 跳转滚动锚点通过；2100 段 edited→确认后 meta/window 均 reviewer2，list 缓存稍后刷新；`__statusProbe` 可只读比较三源 |
| E112 项目术语库记忆 | ☐ 待双项目真机验证（已实现项目 map + 迁移回退） |
| E113 首次可编辑/窗口列表 | ◐ 2,150 段未加载段约 49ms（窗口化后）；列表真实 DOM 约 16 行；跳转/滚动/过滤通过；0/50000/120000/1000/0 滚动位置窗口跟随正常 |
| E114 段信息/QA 高亮 | ☐ 待真机：删除角色/上下文/注释/锁定；预览表格保留 ID 等非原文/翻译信息；输入年份差异后 QA 应出数字问题并可跳转高亮 |
| E115 长文档启动骨架 | ◐ 2,527 段 dev 重载后 `segments/virtualTotal=2,527`；首次仅 100 行时补骨架 |
| E116 Ctrl+Enter 提速 | ◐ 有写入实测：写回/确认约 194ms，切段约 206ms，下一段聚焦约 285ms；无写入空闲任务开启后约 144ms 聚焦 |
| E117 高亮/选区/段信息 | ◐ 选区 bar 已撤，选区高亮保留；术语/标点/超限/QA 分层；目标段 preview 计数 3 条，未读取正文 |
| E118 字体/最终层级/跳转 | ◐ dev 实测：语种字体下拉/自定义可用；全角上实线、半角浅底；跳转 1500 段约 190ms，相似句抽屉关闭时无 long task；1600 段跳转后左栏 active 可见 |
| E119 术语库/方向键/更新 | ◐ 本地改动：TB 名称、首次 Ctrl+Q 选择、单行译文方向键、更新 SHA256 校验/静默安装；新版选定术语库路径与真实安装待真机 |
| E120 术语刷新/Ctrl+K/自动工作区/引导 | ◐ 本地改动：TB 名称占位隐藏、术语事件刷新、Ctrl+K 信息重排、文档导航自动回工作区、4 步首次引导；待真机 |
| E121 自动更新/Release 摘要 | ◐ 本地改动：启动自动检查、弹窗显示 summary、Windows workflow 直接正式 release/latest；待真实新版本与安装包验证 |
| E122 左栏固定行高 | ◐ 本地改动：左栏单行 preview、64px 固定行、程序滚动与用户滚动分离、回到当前段按钮；待长文档真机 |
| E123 术语库名/刷新/跳转 | ◐ dev 真机（长文档测试文档）：加入合成测试术语后浮窗关闭约 372ms；切换下一段 TM/TB 约 391ms 加载完成；`invalidateHits` 已生效；跳转 1600 段约 42ms，编辑器/左栏 active 行一致；待继续观察旧命中插入 |
| E124 关闭筛选定位 | ◐ 合成过滤场景：清除后当前行 active 且滚动到可视范围；待真实长文档复测 |
| E126 单行译文方向键 | ◐ 本地改为按 target 文本 Range 计视觉行；待原文多行/译文单行真机复测 |
| E127 刚打开文档滚动/跳转 | ◐ dev 验证：修复前 virtualTotal=100 卡住；修复后 2,150 骨架，滚轮 2000px 正常加载，跳转 1600 可见 |
| E128 段信息表格元数据 | ◐ 本地 parser 已覆盖 cellheader/多文件合并；待当前长文档真机确认 |
| E129 术语例句保存 | ◐ REST FormData 已补 Example；待真实术语库复测 |
| E130 方向键/QA/数字术语定位 | ◐ 代码接线完成，全量 59/59；待真机复测 |
| E131 段信息/语境/词典布局 | ◐ 本地静态预览确认；待真机确认卡片交互 |
| E132 标点/术语/选区 | ◐ 本地预览确认；待真机确认选区与高亮叠层 |
| E133 高玻璃透明度可读性 | ◐ 已实现背景亮度采样 + 阅读层；待亮/混合/暗背景真机复测 |
| E134 首段段信息 | ◐ dev 冷启动已复现并修复（detail 不可用分支补 preview-context）；待正式包真机 |
| E142 TM/TB 详情完整换行 | ◐ 已改为正常换行 + 限高 + 展开状态 localStorage；待真机长文本 |
| E143 双窗格选区保留 | ◐ 工具条/窗格点击不再清空 paneSelectionMemory；待鼠标实测 |
| E144 编辑器头部/筛选/跳转 | ◐ 已移除筛选按钮、跳转箭头和动作组白框；待真机视觉 |
| E145 列表压缩/详情放大 | ◐ dev 行高约 40px，详情约 44%/13.5px；待真机长列表 |
| E146 术语/刷新/滚动/版本 | ◐ 离线守卫通过；重复术语/TB 时间/方向键/编辑刷新待真机 |
| E147 术语高亮 | ◐ dev ranges source/target 均生成；底色 .23/.27；待真机视觉 |
| E148 详情历史 | ◐ 更新行去重、字号提升；待真机 TB/TM |
| E149 字体扩展 | ◐ Ctrl+K 字号/字体已改，Latin 字体栈已验证；待真机视觉 |
| E150 切换文档 | ◐ 未保存弹窗已实现；替换当前 tab/自动返回待真机 |
| E151 设置标签记忆 | ◐ 已实现 localStorage 恢复；待真机 |
| E152 浮窗/双击/在线任务 | ◐ 动效 none、索引统一、online-tasks 路径已验证；待真机 |
| E153 在线任务弹窗/七状态 | ◐ dev 拉到 18 个在线任务，七按钮不溢出；待选文档/过滤真机 |
| E154 浮窗/任务分组/拒绝 | ◐ dev 18 任务分 7 项目、TR/R1/R2 显示；待低透明度/拒绝真机 |
| E155 任务进度/项目展开 | ◐ 百分比改为直接读 API，项目可全收、默认展开上次项目；待真机 |
| E156 任务字体变量 | ◐ 任务 UI 已 token 化；待字号切换真机 |
| E157 段列表/方向键/无权文档 | ◐ 已去掉列表高亮、修正 focus/范围顺序、失败清空旧内容；待真机 |
| E158 任务字体/长条进度 | ◐ 已改 UI 字体与三条进度条；待真机边界检查 |
| E159 强制退出/原生换文档 | ◐ dev 已验证任务弹窗前置、dirty 清零、原生换文档自动刷新；待真机 |
| E160 浮窗 blur A/B | ◐ 任务弹窗 105→14ms/帧；Ctrl+K 125→10ms/帧；已移除实时 blur；待真机手感 |
| E161 术语方向/增量/Setup | ◐ 方向与增量已实现，Setup 已本地构建且无词典；待真机安装/词典验证 |
| E162 段列表 hover/滚动 | ◐ dev 已验证相邻段切换 scrollTop 不变、row 居中；hover 过渡已移除；待真机手感 |
| E163 更新资产校验 | ◐ 2.2.1 Release body 已保留机器可读 `installer:` 行（130,779,577 bytes / SHA256 `76C24764...`）；updater API fallback/ETag 已实现；待旧客户端实测 |
| E164 Tag 展示/片段插入 | ◐ F3-B 展示、token 选区/原文 Tag 过滤/跨行插入已接入并通过 dev 合成冒烟；真实 memoQ 待验 |
| E165 个人词库导入格式 | ◐ 合成 XLSX/.zip 已在 dev 返回格式提示，不再出现解析器原文；真实文件选择器待验 |
| E166 Tag 映射与 `\n` 换行 | ◐ dev 合成：未映射保持胶囊，映射后文本着色、Tag 收成细标记，`\n` Tag 拆成真实行；真实项目待验 |
| E167 QA 分工与返回入口 | ◐ QA 面板已显示“当前句段”与 memoQ 批量 QA 入口；真实跳转/返回待验 |
| E168 Tag 写回失败 | ◐ 缺 attrs 预检、分阶段失败文案与草稿保留已接入；真实 WebTrans 待验 |
| E170 QA 页面返回后语词检索 | ◐ 已加隐藏 Engine 时恢复文档路由 + concordance 等待；真实 QA 路由待验 |
| E171 F9 后方向键 | ◐ `codeRows` 改为按规范化 run 行数生成，新增行数回归；真实长段/折行待验 |
| E172 切换文档跳转 | ◐ bridge 允许显式目标探测 stale 100-row total，工作区不再用旧 total 拒绝；真实切文档待验 |
| E173 TM 插入方式 | ◐ 仅 TM 读取整句模式；TB 固定光标/选区；设置文案已更新；真机待验 |
| E174 精确语词检索 | 已移除；入口和快捷键文案删除，保留普通 Ctrl+K |
| E175 英文字体与引号 | ◐ 脚本切分和 `.font-latin` 已接入；真实字体/混排待验 |
| E176 引号配对 | ◐ 段内配对、空心边界 amber、QA 找另一头已接入；真实长引用待验 |
| E177 同文档 TM 跳转 | ◐ 同文档检测、文本匹配、左栏对比/恢复已接入；真实 TM 字段待验 |
| E178 上下键 source-only | ◐ 方向键跳过无 target 行已接入；真实折行/多行待验 |
| E179 术语详情 401 | ◐ detail 复用 + 新版 REST 回退已接入；真实 TB/401 待验 |
| E180 上下键横向位置 | ◐ caret x 映射 + Tag 行分组已接入；折行/多行待验 |
| E181 高亮二次刷新 | ◐ 统一调度/range diff/overlay 复用已接入；dev fixture 未复现可见抖动，真机 TB+QA 待验 |
| E182 F9 光标位置 | ◐ 临时包装 + setStartAfter 已接入；fixture 已验证光标在 Tag 后；真机待验 |
| E183 TM 详情原文 | ◐ display-only detail tokens 已接入；真机复现的 25/63 长度错位待复测 |
| E184 TB/TM 插入隔离 | ◐ TB 固定 caret/selection，TM 才读整句模式；真机待验 |
| E185 正常引号无底色 | ◐ quote-pair 透明；未配对 amber 保留；真机待验 |
| E186 Tag 写回 canonical | ◐ flat tag hydrate 已接入；待真机确认第 5 段不再出现 `.rxt` |
| E188 精确检索入口移除 | ◐ 精确按钮/Ctrl+Shift+K 文案已删；普通 Ctrl+K 待真机 |
| E189 标点/粘贴/NBSP | ◐ fixture `/`、`／`、NBSP 分类和粘贴刷新通过；真机待验 |
| E190 全屏 overlay | ◐ fixture resize 后 overlay left/width 跟随 target gap；真机待验 |
| E191 TM 详情 Tag | ◐ fixture tag token 渲染出 pill；真机待验 |
| E192 TM 刷新稳定 | ◐ fixture 选中第 2 条后 force 刷新仍选中，首节点复用；真机待验 |
| E193 TM Tag 插入 | ◐ fixture/真实段映射 dropped=0，target Tag 保留；真机待验 |
| E194 bridge Tag attributes | ◐ tokens 保留 raw attributes，tagKind 不再固定 empty；真机待验 |
| E195 译文 Tag 居中 | ◐ `vertical-align: middle`，fixture 中心偏差 0；真机待验 |
| E196 QA Tag 行定位 | ◐ lint 按行统计 Tag 并输出 side/line；test_lint 覆盖；真机待验 |
| E197 切换文档性能 | ◐ 任务/行缓存、bridge-ready、preloaded、两阶段渲染已接；真机待验 |
| E198 设置 TM-only | ◐ 标题/说明已改；真机待验 |
| E199 分界线同步译文列 | ◐ updateSplitHandle 已接 sync；真机待验 |
| E200 段列表高亮稳定 | ◐ 去掉 ambient 二次扫描/重复 renderEditor/不可见块重绘；真机待验 |
| E201 慢网确认 pending | ◐ bridge 约16s + pending + watchdog 守卫；真机待验 |
| E202 F9 分行/重复 Tag | ◐ 忽略行尾 BR + name/display 去重；真机待验 |
| E203 空译文退格字号 | ◐ 行首 preventDefault + target 字体 fallback；真机待验 |
| E204 F9 写回 Tag identity | ◐ sourceTagFor name/display 回退 canonical symbol；真机待验 |
| E205 已坏 .rxt 修复显示 | ✅ dev 第4段 pills 恢复为 `${Playername}` / `(item#1)`；写回待真机 |
| E206 Tag canonical QA | ✅ dev 第4段 QA tags 0；lint canonical 守卫通过 |
| E207 选区 Tag/删除光标 | ◐ pill 选中态 dev 2/2；删除光标真机待验 |
| E208 data-tag-id/写回验真 | ◐ registry/DOM 边界/targetSymbols 对照已接；真机待验 |
| E133 20%/0% 筛选与圆角 | ◐ 已加筛选 z-index、muted 按钮、编辑器 clip-path/squircle；待真机确认 |
| E135 玻璃性能 | ◐ 已移除常驻/阅读层 backdrop-filter；待 0%/20% 光标实测 |
| E136 TM/TB 详情展开 | ◐ 已加 max-height/滚动/展开按钮/底部留白；待真机确认 |
| E137 TB 详情抖动/头部风格 | ◐ 头部已改为透明非 sticky；抖动根因仍待真机；展开改为 flex |
| E138 快捷术语库项目隔离 | ◐ 已改为项目 map + 一次性迁移；待双项目真机 |
| E139 限制摘要条 | — 已按用户要求移除，不再验证 |
| E140 动作组/F9/快捷键提示 | ◐ 已实现，tooltip/按钮 DOM 验证；待真实文档点击 |
| E141 界面字号 | ◐ 标准/舒适已实现，译文正文不受影响；待全界面真机 |
| E125 更新检查限流回退 | ◐ dev 实测：GitHub API 403 时 Atom feed 返回 2.1.1，成功解析 installer SHA256 与更新摘要；本地已改为 Atom 优先 + 15 分钟缓存，待新版本弹窗 |

## 2026-12-01 · Electron 2.0.5 · 状态分类过滤与全文过滤（离线 + 2,150 段真机 E104）

- 环境：维护者自有测试实例；长文档 2,150 段；未记录真实 URL、账号、项目名、正文或注释。
- 离线：`tests/run_all.py --full` 59/59；Electron contracts 10/10；`check_i18n.py` 0 errors / 0 warnings。
- 新增守卫：`tests/test_status_filter.js`、`tests/test_filter_runtime.js`、`tests/test_full_document_ops.py`、`electron/tests/workspace-contract.js` 静态断言。

| 项 | 结果 |
|---|---|
| E104 状态分类过滤（五分类、原生 filterSet.status、旧请求丢弃、回退标注、清除恢复） | ☑ 核心通过（2,150 段；修复 TR 命中被状态刷新剪掉；10,000 段/回退未验） |
| E105 原文/译文全文过滤（未加载段命中、debounce/缓存、写回 rowId、跳行边界） | ☑ 2,150 段核心通过（未加载命中、AND 条件、debounce、rowId 写回、清除已验） |
| E106 段信息折叠/长内容 | ☑ 2,150 段通过（长内容内部滚动，TM/TB 保底，标题/图标同步） |
| E107 行字数显示 | ☑ 2,150 段通过（默认全部、仅超限切换、超限暖色） |
| memoQ 原生 filterSet.status 的真实返回行 / 状态枚举完整性 | ☑ 2,150 段计数与网页状态栏一致：TR 2,105 / R1 0 / R2 24 / 拒绝 0；`rangesByRowIds` 不保证每命中行 |
| 真实长文档全文扫描耗时 / 10,000 段 | ☐ 10,000 段未验证；2,150 段冷/缓存已记录 |

### E104 真机结果（2,150 段）

- 修复前：“确认”命中 83 / 123 / 269 不稳定，网页状态栏 TR=2,105；`filterState.rowNos` 为 2,105，但批量状态刷新把原生命中逐行剪到 123。
- 根因：`noteFilterStatusChange` 被 metaOnly/listRows 批量刷新调用，非本机确认/拒绝也修改了完整原生命中集合。
- 修复后：确认 2,105、R1 0、R2 24、拒绝 0，均与网页状态栏一致；“全部”恢复 2,150 段骨架，原生过滤 `active=false`。
- 快速 R1 → R2 → 拒绝：最后一次分类胜出，无旧结果回跳。
- 未验：过滤状态下本地确认/拒绝后列表增删（步骤 4）；10,000 段 `POST /filter` + 轮询耗时；原生失败/回退是否出现；`manuallyConfirmed` 变体是否归入确认。

### E105 真机结果（2,150 段）

- 未加载段命中：第 2000 段关键词过滤后显示 `全文 2,150 段 · 命中 1 段`，命中段加载正文；点击后 current=2000、rowId=1999。
- 冷启动首次全文过滤约 2.8s；同 token 缓存命中约 0.43s（含 100ms 轮询粒度）。
- 叠加原文 contains + 译文 contains 两条 AND 条件：命中 1 段，段号/正文正确。
- 连续 4 次输入（改词/清空/最终 token）只触发 1 次全文过滤，最终结果不回跳。
- 过滤命中段写回：rowId 1999，服务端目标长度 81→82→81（恢复）；未错行，写回后状态为 edited，测试段随后确认成 reviewer2。
- 清除：`#filterClear` 恢复完整 2,150 段骨架；“全部”只清状态分类，不清关键词。
- 未验：过滤中确认/拒绝后的命中增删、10,000 段、外部 Engine 更新后缓存失效。

### E106 真机结果（2,150 段）

- 长段信息：`info-section` 约 229px 上限，`info-body` 内部滚动（内容高度约 387px），TM/TB 仍保留约 376px 可见高度。
- 点标题或编辑器 info 图标：折叠后段信息约 28px，TM/TB 回到约 577px；两个入口 `aria-expanded` 同步；再展开恢复。
- 长值两行省略/预览区内部滚动，不改正文、不发网络请求。
- 校验：合成超长 extras + 12 条 preview 真机 DOM。

### E107 真机结果（2,150 段）

- 默认 `全部行`：多行目标每条译文行右侧都有本行字数；原文对齐行不显示。
- `仅超限` 切换后普通行隐藏，超限行保留暖色；切回 `全部行` 恢复。
- 设置写入 app 配置并重载后保持；不改变写回/确认/Tag 逻辑。
- 未验：所有主题/字号组合下的视觉回归。

守卫：`tests/test_status_filter.js`、`tests/test_filter_runtime.js`、`tests/test_full_document_ops.py`、`electron/tests/workspace-contract.js`；策略见 `docs/FULL_DOCUMENT_OPS.md`。

## 2026-11-30 · Electron 2.0.4 · Windows 源码实例

- 环境：维护者自有测试实例；长文档 2150 段；未记录真实 URL、账号、项目名或正文。
- 离线：`tests/run_all.py --full` 56/56（PyQt6/1.x 已归档）；Electron contracts 10/10；`check_i18n.py` 0 errors / 0 warnings。

| 项 | 结果 |
|---|---|
| 完整段号骨架 | 通过：打开即显示 1..2150，总段数与文档一致 |
| 分块加载 | 通过：滚动到 45%/60%/90% 分别加载视口附近块；总段数不缩水 |
| 列表/编辑器一致 | 通过：未加载行为段号 + skeleton；加载后同一份正文可编辑 |
| 滚动不改焦点 | 通过：选中第 1700 段后滚到第 500 段，currentNo 仍 1700，编辑器仍是第 1700 段，TM 命中仍为 1 |
| 快速滚动后选段 | 通过：滚动到约 1700 段后点击 1700，加载完成仍是 1700，未被滚动同步改写 |
| TM/TB 按 rowId | 通过：第 1205 段加载后 hitsLoading=false、hits=1 |
| 性能基线 | 100 段请求约 163–181ms；200 段约 206–286ms；快速选段到可编辑约 175–382ms（网络抖动） |
| 写回/确认 | 通过：第 1615 段真实 Ctrl+S → edited；Ctrl+Enter → R2；等待 9 秒无回退；还原后刷新仍为 R2/原文 |
| Windows 产物 | 通过：portable 149,900,084 bytes；installer 194,057,288 bytes；`PACKAGE_CLEAN`；asar 内 i18n 三命名空间完整 |

守卫：`tests/test_rows_scan.js`、`tests/test_hits_prefetch.js`、`tests/test_similar_patterns.js`、`electron/tests/workspace-contract.js`、`docs/SMOKE.md` E100/E102/E103。

## 2026-11-28 · Electron 迁移分支 · macOS arm64 宿主

- 环境：Apple silicon 本机；Electron 30.5.1、Node 24、Python 3.14.10。全部使用合成 fixture，未访问真实 memoQ 服务器，未记录 URL/账号/项目/正文。
- 产物：`Serapi-0.1.0-arm64-mac.dmg` 与 `Serapi-0.1.0-arm64-mac.zip`（未签名，非 universal）。
- 离线守卫：`tests/run_all.py --full` 76/76；`npm test` 6/6（host / error codes / i18n / platform paths / sidecar / packaging）。

| 项 | 结果 |
|---|---|
| M1 dmg + zip 构建 | 通过（arm64；打包 sidecar 是无扩展名 Mach-O，不是 `.exe`） |
| M2 打包版启动 | 通过（`dist/mac-arm64/Serapi.app` 工作区渲染；sidecar ping/version 成功，Python 3.14.10，版本 1.2.2） |
| M3 源码 `npm start` + 合成 Engine fixture | 通过（sidecar ping、`bridge-ready`、`ENGINE_SMOKE: ready`；profile 在 `~/Library/Application Support/Serapi`） |
| M4 Gatekeeper / 安装到 `/Applications` | 通过（用户真机：dmg 拖入 `/Applications` 后可启动；本机构建未打 quarantine 标记，因此 Gatekeeper 拦截未触发） |
| M5 单实例 / 托盘 / 第二实例聚焦 | 第二轮通过（首轮真机不通过，已修，见下）；关窗隐藏后重新打开可唤回窗口，仍是单进程；Dock / 菜单栏 / 窗口内品牌统一为上游绿色标识 |
| M6 真实 memoQ 登录、cookie 持久化、页面形状 | 待真机验证（合成 fixture 不代表真实页面） |
| M7 真实写回、确认、会话过期、跟踪修改 | 待真机验证（写策略仅离线验证） |

守卫：`electron/platform-paths.js` + `electron/tests/platform-paths.test.js` 固定平台路径；`electron/tests/packaging-contract.js` 固定 mac target、icon、arm64 产物名与 `.command` 启动器；`electron/tests/sidecar-contract.js` 覆盖 sidecar 协议；`electron/tests/host-contract.js` 覆盖宿主接线。

### M5 首轮失败与修复

- 现象（用户真机）：关窗后菜单栏图标在，双击 App 不出现第二个 Dock 图标，但窗口也不回来。
- 原因：macOS 由系统保证单实例，再次打开运行中的 App 不会起第二个进程、也不发 `second-instance`，只发 `activate`；旧代码在 `activate` 里只在窗口数为 0 时建窗，而关闭只是隐藏，窗口仍存在，于是什么也没做。
- 修复：`activate` 改为建窗或 `showWindow()`；`showWindow()` 在 darwin 上补 `app.focus({ steal: true })`。`second-instance` 保持基线不变（仍是 `showWorkspace()`，Windows 行为零变化）——macOS 从 Finder 重开根本不会触发它，改它只是越界。`electron/tests/host-contract.js` 新增守卫（按 handler 体切片断言，避免匹配到相邻 handler）。
- 复现与验证：旧构建关窗后 `open -a` 窗口数保持 0；新构建 `1 → 关窗 0 → open -a 1`，进程仍只有 1 个。真机双击复测已确认窗口能唤回。

### M5 第二轮：图标两套（用户真机发现）

- 现象：菜单栏图标与 Dock 图标是两个不同图形（旧的绿/黄 vs 紫蓝），界面里左上角品牌标记又是绿/黄。
- 原因：仓库里存在两套 artwork。绿/黄是 Serapi 真正的标识：`workspace/icon-a.svg`（界面品牌与设计原型共用）与上游 `icon-32/64/256.png`（Mameko230 的 `f775021`）。紫色 `Serapi.icns` 是 Mac 层提交 `44ea038` 自己带进来的，不属于上游标识。
- 修复：`Serapi.icns` 改为从 `workspace/icon-a.svg` 重生成（16…1024 全尺寸 iconset → `iconutil`），`tray-mac-22/44.png` 同源重导出；Windows 仍用上游 `icon-32.png`。这样 Dock、菜单栏、窗口内品牌三处同源，不会再分叉。生成步骤写进 `electron/README.md` 的 Icon assets 节。
- 之前那轮把方向弄反了（把托盘改去迁就紫色 icns），已改正：错的是 bundle 图标，不是托盘。

## 2026-11-27 · 新版编辑器 · 1.2.2

- 环境：维护者自有测试实例；测试文档包含长文档与真实 Tag 行；未共享服务器/账号。
- 版本：1.2.2（源码 `app.main` + 打包便携版同源构建）。
- 说明：本轮以用户真机操作结果为准；完整 N1–N29 未全部重跑，未覆盖项列在下方。

| 项 | 结果 |
|---|---|
| 打包便携版启动 | 通过（`dist/Serapi/Serapi.exe` 启动；memoQ 页 bridge-ready） |
| 确认状态漂移 | 通过（连续两次确认态校验后，关闭再打开不再出现已确认但状态丢失） |
| 滚轮向下加载 | 通过（长文档滚到底可继续加载） |
| 滚轮向上加载 | 已实现（顶部自动补前 100 行并保持阅读位置，待用户最终复测） |
| QA 换行误报 | 已修复“视觉行数相同却报行数不相等”；其它 Tag 差额仍按语义比较 |
| 术语数量提醒条 | 已移除，术语漏用由实时 QA 提示 |
| TB 详情排版 | 已实现（定义/示例行走宽、其他语言卡片化，待最终视觉确认） |
| 游戏语境栏 | 已实现（高度 285、行距/内边距增大，待最终视觉确认） |
| 确认跟手 | 通过（确认受理 99–474 ms，跳行读取 34–90 ms；状态回填 66–1075 ms） |
| Ctrl+K 选区检索 | 已修复同步重入导致的卡死/闪退（延迟到下一轮事件循环） |
| 新版 Ctrl+E | 已接入主术语库 quick-add；定义/示例仍建议右键 TB 条目编辑 |
| 超长单段白屏 | 已修复（超过 20k 字符关闭逐行卡片自绘，交回原生绘制） |
| 重复读取 | 已修复（activateRow 后紧随 row-changed 0.8s 内不再重复读同一行） |

### 未完成/未覆盖

- 未在安装包上逐项重跑 N1–N29；打包版只验证启动、页面桥接和测试文档加载。
- 安装器静默安装在当前 Windows 环境受 UAC/安装器启动问题影响，未完成干净环境安装验证；便携版已启动验证。
- 旧版编辑器已退役（E213），O1–O4 不再适用。

## 2026-11-27 · 新版编辑器 · 1.2.1

- 环境：维护者自有测试实例；测试文档 5 行，含锁定行；未共享服务器/账号。
- 版本：1.2.1（源码 `app.main` 与打包便携版同源构建）。
- 说明：本轮以用户真机操作结果为准；完整 N1–N29 未全部重跑，未覆盖项列在下方。

| 项 | 结果 |
|---|---|
| 打包便携版启动 | 通过（`dist/Serapi/Serapi.exe` 启动；memoQ 页 bridge-ready；测试文档 5 行加载） |
| F9 插入 Tag | 通过（不重复插入 `mq:ch` 换行 tag；Tag 编号与原文一致） |
| 文本漂移 | 通过（已确认行不再恢复旧草稿；切走/回来不再覆盖远端文本） |
| Tag 编号/导出内容保护 | 通过（写回复用原文原始 symbol；用户确认编号正常） |
| 编辑器 Shift+Enter 拒绝 | 通过（服务端回读 `meta.status=rejected`；左栏红） |
| memoQ 原生确认 → 左栏 | 通过（用户反馈 1 秒内更新） |
| 新版 TB 插入 | 通过（只读 TB 命中可插入译文；编辑只读条目仍拒绝） |
| Shift+Enter 原生 UI | 已知限制：memoQ 原生页面不会因外部 REST 自动重绘，原生状态可能显示旧值；服务端状态以回读为准 |

### 未完成/未覆盖

- 未在安装包上逐项重跑 N1–N29；打包版只验证启动、页面桥接和测试文档加载。
- 安装器静默安装在当前 Windows 环境受 UAC/安装器启动问题影响，未完成干净环境安装验证；便携版已启动验证。
- 旧版编辑器已退役（E213），O1–O4 不再适用。

## 2026-11-27 · 新版编辑器 · 1.2.0 修复轮

- 环境：项目自带测试项目（维护者测试实例，未共享服务器/账号）
- 版本：1.2.0（源码 `app.main`；打包安装版同源构建）
- 编辑器：新版（测试文档 5 行，含锁定行）
- 说明：本轮包含真实写操作；测试项目状态已变化（见下）。

| 项 | 结果 |
|---|---|
| 预览附加信息解析 | 通过（5 行 `tr.other` 全部解析，`話者・送信者`/字数限制正确映射行号） |
| 语境栏 speaker | 通过（当前行标题显示预览角色名） |
| 段信息“预览信息（只读）” | 通过（角色/字数上限/注释正确显示；新版不再显示上下文 ID/原始 ID 空行） |
| 字数限制自动应用 | 通过（预览上限 3，编辑器状态 `共 9 字/上限 3`，QA 行长规则同步报警） |
| Ctrl+Enter | 通过（编辑→PUT 保存→confirm→状态 confirmed→自动切到下一行；进程无异常退出、无 NameError） |
| Ctrl+E | 通过（浮层打开；新版编辑器提示“添加术语仅旧版支持”，不再 TypeError/闪退） |
| Ctrl+Q | 通过（长文档真机：选中原文/译文后调用新版 `/terms/quick-add`，术语成功入库并刷新 TB 命中） |
| Ctrl+E | 通过（新版浮层从 `/resources/meta` 取 TB 列表；提交走 `/terms/quick-add`，不再因旧 Core 失败） |
| TB 详情/编辑 | 新版：`GET resources/termbases/<tb>/entries/<id>` 读取，`POST .../entries/<id>`（memoQ FormData）保存；旧 QTermService 路径保留兼容 |
| R2/R1/已确认状态 | `proofread` → R2；确认/拒绝改走原生批量 `rows/confirm` / `rows/reject` 并轮询真实状态；权威状态持续优先 |
| 长文档 | 通过（2150 行；Ctrl+G 跳第 1000 行，窗口 967–1066 正确加载并读取第 1000 行） |
| 滚轮加载更多 | 通过（长文档列表底部滚动触发扩容/同步） |

### 未完成真机项

- 新版 TB 编辑 UI/资源端点尚未接入；当前只验证了 TB 详情读取和 Ctrl+Q 快捷添加。
- 滚轮加载更多需要手动在列表底部滚动确认（自动化脚本的 mouse_event 参数受 P/Invoke 限制）。
- R2 行未在长文档中定位，仍以离线状态机测试为准。
- 换行 tag 真机行未找到；离线契约已验证原始 symbol 复用。


## 测试项目状态变化（2026-11-27）

- 第 1 行译文被写入 `CTRLTEST2` 并确认（memoQ 状态 manuallyConfirmed）；
- 第 2 行自动切到并读取，未写入。

## 2026-11-26 · 新版编辑器 · 源码版 `app.main`

- 环境：项目自带测试项目（维护者测试实例，未共享服务器/账号）
- 版本：1.0.3 + 当前未发布结构改造
- 编辑器：新版
- 测试文档：5 行，含锁定行
- 说明：本结果包含真实写操作；测试项目状态已变化（见下）。

| 项 | 结果 |
|---|---|
| N1 段列表连续/行号/rowId | 通过（1–5 连续，rowId 0–4） |
| N2 激活/读取行 | 通过（第 2、3、4、5 行） |
| N3 保存 | 通过（第 2 行 PUT 成功；第 4 行 PUT 成功） |
| N4 确认 | 通过（第 2 行 confirm 返回 pending，状态回执 reviewer1） |
| N5 拒绝 | 通过（第 4 行 reject 后状态 rejected） |
| N6 跳行 | 通过（`jumpToRow(5)` 缓存窗 1–5，`activateRow(5)` 读取第 5 行；文档仅 5 行，非长文档压力） |
| N7 过滤 | 通过（按原文首字符过滤后 2 行，清除后恢复 5 行） |
| N8 TM/TB 命中 | 通过（TM 4 条、TB 1 条） |
| N9 术语详情 | 通过（`GetEntryForTerm` 200，详情编排无错误） |
| N10 快捷添加术语 | 通过（`GetEmptyMetaList` 200、`AddNewEntry` 200） |
| N11 语词检索 | 通过（concordance POST/GET 200） |
| N12 段信息/注释只读 | 通过（0 条注释，接口正常） |
| N13 锁定行 | 通过（第 3 行 `locked=true`，`writeSegment` 拒绝） |
| N14 跟踪修改写保护 | 通过（开启后 `writeSegment` 返回拒绝，未产生修订） |
| N15 文档切换 | 通过（切到在线任务页再回测试文档，桥接重新就绪、5 行加载） |
| PAGE 规则包注入 | 通过（`selectorSnapshot` 新旧规则均存在） |
| CapabilityRegistry | 通过（`endpoints` 全真、`document.tracking=false`） |

## 测试项目状态变化

- 第 2 行译文末尾追加 `Z`，已确认；
- 第 4 行译文末尾追加 `Y`，已拒绝；
- 快捷添加术语测试向测试项目术语库写入 `ZZTESTA / ZZTESTB`；
- 过滤已清除，文档回到全量视图；
- 第 3 行仍为锁定行。

## 结论

新版编辑器下列项目均通过真机验证：

- 读段、保存、确认、拒绝；
- 跳行、过滤、TM/TB 命中；
- 术语详情、快捷添加；
- 语词检索、段信息、锁定保护、跟踪写保护、文档切换。

按 [docs/RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md)，真机冒烟项已完成；发版仍需全量测试、打包和 Prerelease soak。


## 2026-11-29 Windows 测试文档真机冒烟（已脱敏）

- 环境：Windows Electron 开发实例，真实 memoQ 测试文档；未记录 URL、项目/文档 GUID、正文或账号。
- 结果：登录态复用、`listRows` 5 段、含 Tag 两处、Tag 胶囊正常渲染。
- 写入型检查均使用一次性测试值，并在结束后恢复原 tokens、原文和状态：
  - Enter → 视觉换行 → 写回后服务端返回 `mq:ch`（display `br`）换行 tag；原 tokens/状态已恢复。
  - 保存后 `confirmSegment` 返回 `pending`，服务端状态进入 reviewer1；`rejectSegment` 后恢复 rejected。
  - 项目 Tag 规则保存后立即作用于胶囊，随后恢复原项目 profile。
  - 项目 QA `lineLimit` 超限行出现 1 个 `.over-limit` 行，随后恢复设置。
  - TM/TB 冷请求较慢（服务端往返），显示加载态；切回缓存段立即显示；3 秒刷新不重建 DOM。
- 未覆盖：TB 条目编辑/删除（删除接口 405，UI 已隐藏删除）；memoQ 全量 N1–N29 冒烟未跑。
- 最终文档状态：第 1 段译文/状态恢复，其他段未改动，项目 Tag profile 无遗留测试规则。


## 2026-11-29 2.0.0 发布候选

- 离线：`tests/run_all.py --full` 81/81；host/platform/sidecar/workspace/packaging 五契约通过。
- sidecar：PyInstaller 重建通过；dictionary/version/ping 正常。
- 打包：`npm run dist` 生成 `electron/dist/Serapi 2.0.0.exe`（126,028,157 bytes，SHA256 `2DDB6...A848`）。
- 源实例：段列表、Tag 渲染、Tag 编辑器、叠加筛选、主题/配色、QA 行限、TM/TB 缓存、Enter 写回、确认/拒绝恢复均做过真机检查。
- 打包实例：人工登录后重新打开测试文档，工作区 5 段、第 4 段 2 个 Tag、TM/TB 3 条命中、Tag 条件叠加筛选返回 1 段；主题/背景/筛选控件通过。
- 未覆盖：TB 条目删除（API 405）、memoQ N1–N29 全量脚本、真实 SSO。


## 2026-11-29 N1–N29 全量矩阵重跑（2.0.0 打包版/源实例）

环境：Windows x64 2.0.0，打包版登录后打开 5 行测试文档；源实例复用同一测试文档。未记录 URL/GUID/正文/账号。

| 项 | 结果 |
|---|---|
| N1 段列表连续/行号 | 通过（1–5 连续，5 个 DOM 行） |
| N2 激活/读取不同行 | 通过（逐行切换，原文/译文均渲染） |
| N3 保存 | 通过（保存 200，状态保持编辑态） |
| N4 确认 | 通过（确认后界面进入 reviewer1） |
| N5 拒绝 | 通过（拒绝后界面 rejected；测试行已恢复） |
| N6 跳行/激活 | 通过（activateRow(5) + readSegment(5) 200） |
| N7 过滤 | 通过（叠加筛选：source/tag 条件、chips、清除恢复） |
| N8 TM/TB 命中 | 通过（当前段 TM 2 条、TB 1 条） |
| N9 术语详情 | 通过（GetEntry/TB detail 200） |
| N10 Ctrl+Q 快捷添加术语 | 通过（termQuickAddReq 200，写入测试术语库） |
| N11 语词检索 | 通过（concordanceReq 200） |
| N12 段信息/注释 | 通过（segmentInfo 请求正常） |
| N13 锁定行 | 用户自测（当前测试文档无锁定行；写保护离线测试通过） |
| N14 跟踪修改保护 | 用户自测（当前文档未开启跟踪修改；历史真机已验证拒绝写回） |
| N15 文档切换 | 通过（在线任务页→测试文档，工作区恢复 5 行） |
| N16 实时 QA | 通过（lintEngine 返回 2 条警告；qa-list 渲染） |
| N17 QA 规则开关 | 通过（5 个规则按钮；切换写入 localStorage，恢复） |
| N18 QA 跳转 | 通过（点击 QA 项定位，不写回） |
| N19 游戏语境栏 | 通过（语境 4 项渲染） |
| N20 角色既往译法 | 通过（无 speaker 显示“—”；角色聚合离线测试通过） |
| N21 个人词典查询 | 通过（dictionary.query 200；食べた 命中 1 条，候选 2 条） |
| N22 活用/繁简 | 通过（食べた 活用命中；繁简转换离线测试通过） |
| N23 Ctrl+Shift+D 捕获 | 通过（dictionary.add 200，个人库可立即查询） |
| N24 个人库文件 | 通过（生成 personal.json / personal.ifo / .idx / .dict） |
| N25 只读 TB 命中插入 | 用户明确跳过（约定暂不处理） |
| N26 F9 Tag 插入 | 通过（插入 1 个 Tag；保存后服务端 1 tag、0 额外换行；已恢复原 tokens） |
| N27 Shift+Enter 拒绝 | 通过（新版拒绝路径；同 N5） |
| N28 原生确认→编辑器同步 | 通过（row-changed/rows-updated 通路；真机即时同步） |
| N29 TB 编辑/删除 | 通过（termEditReq 200；详情读取正常；删除按钮隐藏，DELETE 405 不支持） |

### 本轮测试发现并修复

- N20 无 speaker 时语境头从“未知角色”改为“—”；未知角色 title 保留“未标注角色”。
- TM/TB 右栏长命中：行内容改为 `min-width: 0` 的 `hit-text`，选中高亮覆盖整行；取消横向滚动条，纵向滚动条换成项目主题细 thumb，避免长 TM 下两根线/截断高亮。
- 安装器可选词典、旧数据迁移、新版图标应用。

结论：除 N13/N14 由用户自测、N25 按约定跳过外，N1–N29 其余项均已在打包版/源实例重跑通过。未把“用户自测/明确跳过”写成自动通过。

### TB 删除本轮结论

memoQ WebTrans 新版术语 API 的 DELETE 端点返回 HTTP 405；Serapi UI 已隐藏“删除术语”，当前只能到 memoQ 自己的术语库 UI 删除。该限制已写入 `docs/LIMITATIONS.md` 和 2.0.0 Release Notes。


### 2026-11-29 最终 2.0.0 产物

- 便携版：`electron/dist/Serapi 2.0.0.exe`，126,145,655 bytes，SHA256 `22090251155D27B7741D8D4F634EA87E3E58638EBCF0139459A724CACD64A306`。
- 安装版：`electron/dist/Serapi-Setup-2.0.0.exe`，174,837,986 bytes，SHA256 `7DAF7DD58CF52FB2A9CB4D966807832DDBD96013673293959322A081ABFB68B0`；安装器内已确认包含 `resources/sidecar/dictionaries/{ja-ja,ja-zh,zh-ja}` 可选词典；exe 图标已嵌入新版 Serapi 图标。
- N1–N29：N1–N12、N15–N24、N26–N29 通过；N13/N14 用户自测；N25 用户明确跳过。
- 离线 82/82；五 Electron 契约通过；sidecar 重建通过。


## 2026-11-29 2.0.0 跳转修复真机冒烟

- 真实 5 段文档 + 已登录 Engine：
  - 冷启动不打开 Engine 即自动出现 5 段，`workspaceSource=engine-listRows`；
  - 依次切换 2/5/3/1 段，readSegment 返回 rowId 与所选 key 一致；
  - 新入口 `跳转 Ctrl G` 打开左栏浮层；输入 2/5 正常定位；
  - 输入越界 6/999 只提示“段号超出范围”，应用不崩、不调用 Engine；
  - 连续打开/回车不重入，应用进程保持存活。
- 未覆盖：长文档中“总段数内但尚未加载”的 jumpToRow 路径，需要长文档再复测；测试文档只有 5 段。


## 2026-11-29 2.0.1 功能真机冒烟（E53）

- 长文档：`total=2150`，跳 1000/1765 后目标窗口正确，等待 7 秒仍保持目标，未出现第 1 行替换；
- 跳转 1765 后当前段=1765，列表首行 1732、末行 1831，row1 数量 0；
- 登录后的自动轮询在源码实例加载到 100 段/全文 2150（不同登录态下已观察到自动读取；打包版仍待 2.0.1 发版前完整冒烟）；
- 设置页分类/分组/独立滚动布局可用；字数限制 20/80/2 保存后生效，超限行 1 行、提示“1 行超限”；对比模式 lines/maxline/off 切换并持久化；
- Ctrl+E 原文/译文双选区记忆：两个输入框均填入选中文本；
- TM/TB 排序用合成命中验证：TM 优先时 `TM,TM,TB,AR,TB`，TB 优先时 `TB,TB,TM,TM,AR`；真实配置持久化受当前测试账号 `.serapi` 写权限限制，待用户环境验证。


### 2026-11-29 E53 源码真机冒烟结果

- 初始：`rows=100, total=2150, first=1, last=100, source=engine-listRows`，未手动点 Engine；
- 跳 1000：`current=1000, first=967, last=1066, row1=0`，等待 7 秒仍保持；
- 跳 1765：`current=1765, first=1732, last=1831, row1=0`，等待 7 秒仍保持；
- Ctrl+E：原文 4 字、译文 4 字同时填入；
- 设置页：`176px + 658px` 双栏，默认进入“质量与限制”分组；
- 字数限制：临时 20/80/2 保存成功；再临时 5/10/1 验证超限行 1 行、编辑区显示 `1 行超限`；测试后已恢复为 0/0/0；
- TM/TB：UI 切到 TB 优先后 `uiConfig.hit_order=tb`，合成命中顺序正确；恢复到 TM；本机由 agent 启动的 sidecar 对 `~/.serapi/app.json` 写入被沙箱拒绝，配置落盘需在用户正常启动的 app 中再点一次；
- 冒烟后应用进程存活，无闪退；项目设置已恢复，无真实正文/URL/GUID 写入仓库。


### 2026-11-29 E54 编辑框 Enter 行拆分

- 合成段 target=`ABCDEF`，在光标 3 处按 Enter；
- 结果：`rows=2`，行号 `01/02`，target 行内容 `ABC` / `DEF`，`tgtLines=["ABC","DEF"]`，`tgtRuns` 两行；光标进入 `data-line=1`（02 行）；
- 未出现 01 行内 `<br>`，无多余空行。


### 2026-11-29 E55 编辑行/换行 Tag/词典/检索/过滤（离线/合成）

- Enter 拆分：target `ABCDEF` 光标 3 -> 两行 `ABC` / `DEF`，行号 01/02，`tgtLines` 两行，光标 02；
- 上键从 02 到 01 成功；02 行首 Backspace 后合并为 `ABCDEF`，行数回到 1；
- 新语词检索渲染：触发词 `<mark>` 2 处、Tag pill 1 个、作者 `Alice` 显示；Ctrl+D 打开个人资产浮层；
- 新换行守卫：`rows_store.entry` 保留 `{t:newline}`；sidecar normalize 保留 newline run 且不把 mq:ch 当普通 Tag；
- 语词检索宽面板方案已生成预览，待确认后实现；过滤全量加载和 10 个换行 Tag 写入仍需真实长文档验证。


### 2026-11-29 语词检索双栏布局实现

- 已按确认预览实现宽面板：左侧结果列表，右侧完整上下文；
- 触发词高亮、Tag pill、作者/时间/项目显示正常；
- 合成结果验证：3 条列表、2 个 Tag pill、4 处高亮、作者 `由 Alice 留下`；
- 窄窗口布局待真实桌面尺寸冒烟。

- 语词检索已完成液态玻璃主题样式：纸白/石墨下使用半透明层、模糊、内高光和细边框；深色截图验证可读性与层次。


### 2026-11-29 E56 source-only 对齐行修复

- 合成段：source `A / B` 两行，target 仅 `T` 一行；
- 渲染为两行，02 行带 `.source-only`；
- `buildTargetTokensFromDom` 结果仅 `[{t:text,v:T}]`，不再自动追加 newline；
- 在 02 行输入 `U` 后，行提升为真实目标行，tokens 变为 `T / newline / U`，符合“用户实际添加换行才写 Tag”。


### 2026-11-29 E57 确认自动跳转状态保护

- `loadSegmentDetail` 改为先 `readSegment(rowId)` 并校验 no/key，再决定是否 `activateRow`；
- 目标是普通点选/自动跳转不激活 Engine 行，避免已确认行被 memoQ 标成 edited；
- 待真实已确认下一行复测。


### 2026-11-29 E59–E62 交互验证（隔离窗口/合成数据）

- 背景范围：强度 max100、编辑器不透明度 max100；`--panel-alpha/--editor-alpha` 实际变为 0.2；
- 分割条：pointerdown/move/up 后 split 40→58，handle 可见且重算；
- 双选区：CSS Highlights supported，source/target 两个 range 同时保留；
- 术语库 `newTermApi` 覆盖已删除；段列表上下滚动加载与真机术语库待真实文档验证。


### 2026-11-29 E63 背景持久化

- 隔离环境调用 `saveBackground` 后生成 `background-image` 与 `background-meta.json`；
- 重新加载 workspace 后 `has-window-bg`、`--window-bg-image`、面板 0.42、编辑器 0.30 均从 host 恢复；
- 旧 `bg.png/bg.jpg` 自动导入路径已加；升级安装需真机复测。


### 2026-11-29 E64 空启动 listener 绑定

- 真实源码窗口启动于在线任务页（`segments=0`）时，`#segList.dataset.loadMoreBound` 已为 `1`；
- 根因是 `bootWorkspace` 空分支提前 return，已把 `initSplitter()`/`initSegmentScrollLoader()` 提前到 snapshot 加载前；行加载后分割条、滚动加载无需重启。


### 2026-11-29 E65/E66 写回与性能

- 写回路径已加目标行激活和“不一致”重试；
- 状态轮询加 `rowsSignature` 短路、加载/跳行让路、按段数自适应退避；
- 真实长文档写回和 1000+ 段流畅度待真机验证。


### 2026-11-29 E67 分页/写回激活

- 段列表分页改为 200，新增 420ms 加载冷却；
- 写回激活改为 `activateRow + readSegment` 轮询，直到 rowNo/rowId 匹配；
- 真机滚动连续性和写回待复测。


### 2026-11-29 E68 直接 rowId 写回

- 目标 view 缺失/不一致时改为按缓存 rowId 直接 PUT；
- confirm 在 Engine 行未渲染时按缓存 rowId 兜底；
- 离线单测 `test_direct_write.js` 验证不依赖 view 的 PUT；真实长文档写回待登录环境复测。


### 2026-11-30 E69 背景替换

- 背景按钮改为页面内文件选择 + FileReader；合成 File 事件替换背景成功，应用保持响应，无闪退；
- 真实系统文件对话框替换和 >8MB 拒绝待真机复测。


## 2026-11-30 2.0.1 打包版冒烟

- 本地构建完成：
  - `electron/dist/Serapi 2.0.1.exe`，118,383,759 bytes，SHA256 F1C9350CAEA68B13F0E2A9A3C3AF9A9C7E4AC0A2E911DEF9077076262CE06B98
  - `electron/dist/Serapi-Setup-2.0.1.exe`，162,471,999 bytes，SHA256 85AA8909B82F7F70765BAFE43B959AEF2E4044A15B73BA51CBE89063E20290B4
- 打包版启动：`win-unpacked` 正常启动，packaged sidecar 启动成功；
- workspace 显示 2.0.1 新 UI（`bgFileInput`、`bgEditorOpacity`），host version 返回 `2.0.1`；
- 打包版未重新做真实长文档写回；真实写回已在源码实例完成并记录于上节。


### 2026-11-30 E70 背景大图应用/恢复

- 真实 userData 中已有 2,004,755 bytes JPEG 背景；
- 修复前：`has-window-bg` 为 true 但 `--window-bg-image` 为空，大 data URL 被 CSS 丢弃；
- 修复后：背景通过短 `blob:file:///...` URL 应用，强度 100、面板/编辑器 0.2 从 host 配置恢复；
- 待重开/替换图片真机复测。

## 2026-12-02 · Electron 2.1.6（待真机）

- 离线：`tests/run_all.py --full` 61/61；Electron contracts 10/10。
- 新增守卫：`tests/test_row_refresh.js`、`workspace-contract`（远端内容事件、块 TTL、TM 失效、欢迎页空状态）。
- E148 双客户端远端编辑/确认：◐ 已实现，待真实双客户端与长文档；未验证前不写“双端实时已通过”。
- E149 欢迎页连接状态/空占位：◐ 已实现，待正式包无连接/连接/失败三态复测。

## 2026-12-03 · 2.1.7（待真机）

- 离线：`tests/run_all.py --full` 61/61；Electron contracts 10/10。
- 术语高亮：输入后 target-only 重算，35ms 合并；E150 待真机。
- QA 缺术语：最长源术语优先，短词覆盖抑制，NFKC/大小写/英文词边界；E151 待真机。
- 详细版引导：14 步，图标+功能名，默认详细版，可切简洁版；E152 待真机。

## 2026-12-03 · 2.1.7 首页/会话恢复/空态（待真机）

- 离线：`tests/run_all.py --full` 61/61；Electron contracts 10/10。
- E153 首页启动/自动恢复：◐ 已实现；本地 fixture 验证无配置首页、路由 server/login/文档、设置/连接入口；真实 cookie/重启恢复待正式包。
- E154 空态：◐ 个人词库真空空态已验证；QA 全部关闭空态已验证；命中错误/语词检索动作待真实 Engine。
- QA B 自定义规则未实现，已记录 BACKLOG。

### 2026-12-03 dev 冒烟记录

- 首页实例（空配置、隔离 profile）：首页显示、连接页不自动弹、设置可开、连接面板返回首页、记住上次文档默认勾选、状态栏在首页隐藏；更新状态“已是最新版本 2.1.6”。
- 路由实例（本地 HTTP fixture）：后台 `server` 路由 → 首页“已连接”；`login` 路由 → “登录已过期”且连接指示不再误报绿色；`document` 路由写入本机 last-document，首页出现“打开上次文档”。
- fixture 工作区：详细版引导 `1 / 14`，动作组步骤 6 个图标；切简洁版 `2 / 4`；再回详细版；QA 全部关闭显示“还没有启用检查规则”；命中区失败 UI 显示重试/打开 memoQ；语词检索无结果显示缩短/切换方向/清空检索。
- 既有 `source-smoke` 在纯 fixture 下仍失败 headerLanguage/engineReady/engineLanguages（fixture 没有真实 Engine bridge/pageMeta），不是本轮回归；真实 Engine 版本仍待正式包冒烟。
### 2026-12-03 2.1.7 本地打包冒烟

- 本地成功构建：`electron/dist/Serapi 2.1.7.exe`（portable）与 `electron/dist/Serapi-Setup-2.1.7.exe`（installer）；`verify-clean-package` 通过。
- 解包版 `win-unpacked/Serapi.exe --no-sandbox` 以隔离数据目录启动：首页显示、连接页不自动弹、设置/连接/返回正常，记住上次文档默认勾选，更新状态“已是最新版本 2.1.7”。
- 仅验证空配置首页与打包完整性；真实 memoQ cookie 恢复、正式安装包升级和 E150–E154 仍待真机。

## 2026-12-07 模块化收尾检查点（离线，待真机 E224）

- 离线：`check_arch PASS`；`tests/run_all.py --full` 115/115；Electron contracts 10/10。
- 结构：`app.js` 7,998 行（< 8k）；workspace 64 scripts；bridge 38/38 ESM 源；运行时不再拼接，main 只读预构建 `bundle.js`；生产 bundle 只暴露入口 `window.__md.api`。
- 待真机：按 `docs/SMOKE.md` E224 执行模块化 P0 回归；未执行前不写“已修复”。
- 已知仍未销项：E223（复制 Tag 编号偶发不一致 / 短暂显示 mq:rxt）仍需真机复测。

## 2026-12-07 模块化真机冒烟（E224 部分，进行中）

环境：Electron dev（CDP），测试服务器 + 两个明确提供的测试文档（含 Tag 文档 / 长文档）。
结论：**未通过全量 E224；发现 1 个已修复回归 + 1 个待处理 Tag/换行写回问题。**

| 项 | 结果 |
|---|---|
| dev 启动 / bridge | PASS：Engine `bridge ready`，入口 API 55 个，无 missing module |
| 任务切换 | PASS：含 Tag 文档 5 段 ↔ 长文档 2,150 段 |
| 长文档骨架/滚动 | PASS：2,150 段骨架；滚动加载块；滚动不抢当前段 |
| 跳转 | PASS：跳转第 2000 段成功，`jumpBusy=false` |
| 状态过滤 | PASS：原生 `confirmed` 过滤命中 2,092；清除后恢复 2,150 骨架 |
| 文本过滤 | PASS：关键词过滤命中 1 段；清除后恢复 |
| 浮层打开/关闭 | PASS：设置、跳转、资产、Tag 规则、高级筛选、任务选择、QA、相似句 |
| target 行导航 | PASS：ArrowDown/Up 在当前段多行间移动 |
| target 行合并 | PASS：Backspace 行首合并（2→1 行） |
| 结构化删除 + undo | PASS：跨行选区删除；单步 undo 恢复 |
| F9 缺失 Tag | PASS：删除一个目标 Tag 后 F9 重插，Tag 数恢复 |
| 无修改保存 | PASS：不 PUT，提示“无修改，未写回” |
| 锁定段保存 | PASS：被写策略拦截，状态不变 |
| TM 命中插入/写回 | PASS（长文档）：插入后 save → server `edited`；confirm → `confirmed`；reject → `rejected` |
| Tag 段 F9 后写回 | PASS（Tag 文档）：Tag 数保持，save → server `edited` |
| target caret wrapper | FAIL（已修）：`placeCaretInTarget` 抛 `targetCaretController is not defined`；修复 `2e1f9ad` |
| Enter 换行 + Tag 写回 | FAIL（待处理）：Tag 文档第 5 段插入换行后 save，先提示“写回后的 Tag 与服务端返回不一致”，重新加载后复现为 `write ERR HTTP 500`；第 4 段换行 save 返回“已在 WebTrans 更新，本地草稿已保留”。需要在新测试段复测并定位 Tag/newline 序列化 |

测试数据影响（仅两个明确提供的测试文档）：

- 长文档：第 41 段 confirmed、第 42 段 rejected；第 43 段已恢复原内容/状态。
- Tag 文档：第 4 段 status edited + 本地换行草稿；第 5 段 status edited，内容/Tag 数量已被本次测试改变。
- 已停止 dev，避免继续写入；建议在 memoQ 历史/版本中恢复这两个测试文档，再用全新测试段复测换行写回。

未覆盖：打包版启动、未保存草稿切换弹窗、E1–E223 全量历史冒烟项。

### Enter + Tag 写回：干净复现与定位

- 用户恢复测试文档后，重新在含 Tag 文档第 5 段复现：1 行 20 字符 + 4/4 个 `mq:rxt`；Enter 后 2 行 53 字符；save 返回“写回后 Tag 校验失败”，server 状态已变 `edited`。
- `writeSegment` 返回的 Tag 符号为 5 个：4 个 `mq:rxt` + 1 个空 name/空 display/无 attrs 的换行占位；`SerapiTagCore.symbolKeys` 未过滤该占位，导致 expected=4、actual=5。
- 已用测试段备份直接写回原内容；server 状态仍为 `edited`，需从 memoQ 历史恢复原 reviewer 状态。
- 结论：不是 memoQ 写接口 500，而是**写回后 Tag 校验误报**；候选修复在 `tag-core.symbolKeys` / 校验层，待批准后补测试并修复。

### Enter + Tag 写回：修复后真机复测

- 修复提交：`ae2029b`。
- 真实测试文档第 5 段（4 个源/目标 `mq:rxt`）目标行末 Enter → save：
  - 结果 PASS：`note="第 5 段 · 已保存"`，`toast="已保存当前段"`，`dirty=false`，server 状态 `edited`。
  - 不再出现“写回后的 Tag 与服务端返回不一致”。
- 已用测试前备份直接写回原目标内容；server 状态仍为 `edited`，需从 memoQ 历史恢复原 reviewer 状态。
- dev 已停止。

## 2026-12-07 真机交互修复（E225，0bfcdba）

| 项 | 结果 |
|---|---|
| 术语编辑框 Backspace | PASS：目标输入 `test` → `tes` |
| 跳转框 Backspace | PASS：`2233` → `223` |
| 表单内 F9 | PASS：不再插入 Tag |
| 正文 target Backspace | PASS：仍由编辑器接管 |
| 设置主题回显 | PASS：纸白→石墨，active 与 body 同步 |
| 设置字号回显 | PASS：16→17，`fontValue` 同步；测试后恢复纸白/16 |
| 跳转超总段 | PASS：2,150 段文档输入 2,233 被拒并提示 |
| 正常跳转 | PASS：输入 2,000 正常定位 |

## 2026-12-07 任务切换/Tag 复制修复（E226）

| 项 | 结果 |
|---|---|
| 任务切换后状态刷新 | PASS：2,150 段骨架状态查询 ids 2,150→100；rowStatuses 约 635ms→117ms |
| Ctrl+Shift+S 复制原文 | PASS：译文出现 4 个对应 Tag pill（`${itemName1}` 等），不再纯文本 |
| 删除 Tag 后 undo | PASS：Tag 标签恢复，不是 `rxt`；本地草稿未保存 |
| 目标 Tag 初始显示 | PASS：target 默认显示源对应标签，不再 `rxt` |
| 正常跳转/切换 | PASS：长文档仍为 2,150 段，跳转上界/正常跳转不回归 |

## 2026-12-07 最新 main：E1–E223 历史冒烟（PASS / PARTIAL / SKIP）

环境：

- 分支：`main` `ac5bc16`（#48/#49/#50 已合入）
- dev：Windows x64，Electron 45，当前测试服务器已登录
- Engine：`bridge ready`，入口 API 55 个；工作区/Engine 均正常
- 测试文档：用户明确提供的短 Tag 文档（5 段）与长文档（2,150 段）；不在本记录写真实项目名、URL、GUID、正文

### 结论口径

- **PASS**：本轮在当前 main/dev 上实际检查通过。
- **PARTIAL**：核心行为可读/可操作，但完整人工步骤或环境条件未覆盖。
- **SKIP**：历史归档、旧版本界面、破坏性写入或需要人工指针/双客户端条件，本轮未执行；**不记为通过**。
- 没有把 SKIP 写成 PASS。

### 离线门禁

```text
python tests/run_all.py --full  -> 115/115 PASS
python scripts/check_arch.py    -> PASS
Electron contracts              -> 10/10 PASS
```

### 当前可复现条目

| 范围 | 结果 | 证据 / 原因 |
|---|---|---|
| E1–E10 | SKIP | `SMOKE.md` 与归档均无这些编号的定义，无法执行 |
| E11–E83 | SKIP | `docs/archive/SMOKE_E11_E103.md` 历史归档；多数步骤针对旧版 UI/旧流程，当前主界面已变化；对应回归由 115/115 离线测试覆盖，不冒充逐项真机通过 |
| E84 登录/桥接 | PASS | Engine bridge ready，API 55；工作区已加载文档 |
| E85 视觉行字数 | SKIP | 需要人工逐行视觉核对；本轮只验证了数据/编辑器可加载 |
| E86 Ctrl+A/粘贴模型 | SKIP | 需要 IME/剪贴板人工操作，未做合成可信验证 |
| E87 确认 rowId | SKIP | 会改变真实测试文档状态，本轮不执行 |
| E88 相似句组/模板 | SKIP | 需要构造重复句式并人工查看候选/模板 |
| E89 词典边界/个人库 | SKIP | 当前是源码 dev，未安装打包版词典边界环境 |
| E90 QA 点击高亮 | SKIP | 当前测试段无可用 QA 问题，未构造破坏性样本 |
| E91 标点浮窗 | SKIP | 需要真实指针悬停位置验证，无法由 CDP 可靠模拟 |
| E92 段信息异步回填 | PARTIAL | 段信息已显示；`segment-info` 事件时序未单独隔离 |
| E93 确认后 autosave 状态 | SKIP | 涉及真实写回/确认，未执行 |
| E94 长文档段信息多文件 | PARTIAL | 2,150 段文档段信息区可读；多 htmlp 预览文件范围未验证 |
| E98 右栏布局/相似句抽屉 | PASS | QA/相似句/段信息区域存在；相似句抽屉可打开/关闭，默认隐藏 |
| E99 文字对比度 | PASS | 标准→加深：`uiConfig.text_tone=strong`、body class 同步、按钮 active；已恢复标准 |
| E100 长文档骨架/分块 | PASS | 2,150 段骨架；DOM 仅 14 个可见行；滚动到 900 附近后仍可继续加载 |
| E101 TM/TB 预取 | PARTIAL | 当前行命中可加载（1 条）；预取延迟/相邻段覆盖未量化 |
| E102 列表/编辑器行状态 | PARTIAL | 长文档骨架/编辑区可加载；未覆盖未保存编辑时的滚动冻结 |
| E103 滚动不改焦点行 | PASS | 选中第 1700 段后滚到第 500 段附近，current 仍为 1700 |
| E104 状态分类过滤 | PASS | confirmed 原生过滤命中 2,090 段；清除恢复 2,150 骨架 |
| E105 全文过滤 | PASS | 关键词命中 1 段，过滤栏显示全文 2,150/命中 1；清除恢复 |
| E146 动效规范 | PASS | `tests/test_motion_spec.py` 在 115/115 中通过 |
| E147 关闭/返回/行号/Tag 视觉 | SKIP | 需要人工返回路径和视觉核对 |
| E148 双客户端远端编辑/确认 | SKIP | 未准备第二客户端和受控确认数据 |
| E149 欢迎页连接状态/空态 | SKIP | 当前已登录并打开文档，未触发欢迎页状态 |
| E150 术语高亮输入延迟 | SKIP | 需要人工输入延迟测量 |
| E151 QA 缺术语最长匹配 | SKIP | 当前测试段无对应 QA 样本 |
| E152 详细新手引导 | SKIP | 未触发新手引导回放 |
| E153 首页启动/自动恢复 | SKIP | 当前直接进入已打开文档，未覆盖首页启动路径 |
| E154 空态 | SKIP | 未构造空文档/空命中态 |
| E218 锁定段/Tag clipboard/F9 标点 | SKIP | 当前长文档无锁定段；未执行 Tag 剪贴板和真实 IME 标点 |
| E223 复制 Tag 编号/短显示 | SKIP | 已知待修项；本轮不做伪通过 |

### 未完成项

- E11–E83 历史归档未逐条重跑；如需要逐条人工回执，需要按归档步骤准备对应旧版界面/数据，当前 main 不能直接复现。
- 所有 SKIP 项均未写成 PASS，也没有修改测试文档。
