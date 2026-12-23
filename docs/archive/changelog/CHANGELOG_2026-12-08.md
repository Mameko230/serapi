# 更新记录

## 2.3.1（2026-12-08）

- 修复 2.3.0 安装版连接 memoQ 后不打开工作区：主进程 noteEngineNavigation 的 TDZ ReferenceError。
- 优化文档打开后自动进入工作区：in-flight 刷新 120ms 重试、home-mode 750ms 探测、document-opened 60ms 刷新。
- 119/119 离线测试、11/11 contracts、check_arch PASS；未重跑完整 N1–N24 真机冒烟。

## 2.3.0（2026-12-08）

- workspace/bridge 模块化收尾；新增模块治理、owner 表和模块契约守卫，app.js 锁定 7,996 行组合根预算。
- 更新弹窗按检查结果切换，清理旧摘要/按钮/进度；bridge 未挂载行读取返回明确错误，不再静默返回活动行。
- 慢网确认保持 pending；写回/确认失败保留草稿并区分阶段。
- F9 caret-helper/重复 Tag 修复；空译文退格保持字号/结构；Tag canonical/data-tag-id 写回验真。
- 切换文档缓存/两阶段渲染；分界线 overlay 同步；段列表高亮减少重绘。
- 锁定行只读、Tag 剪贴板、IME 标点；设置文案改为 TM 插入方式。
- 修复 11/11 contracts、118/118 离线测试；完整 N1–N24 真机冒烟未全部重跑，未覆盖项见 `docs/RELEASE_2.3.0.md`。

## 2.2.3（2026-12-07）

- 编辑区接入跨行选择 B：译文单 contenteditable、跨行选择/删除/Ctrl+Z、译文独立行号。
- 标点显形覆盖补全：`/`、`／`、CJK 括号、常见符号、全半角转换、NBSP 半角空格。
- 粘贴/程序化插入显式刷新标点层；全屏/窗口切换重新同步 target overlay。
- TM 详情与插入保留 Tag/换行样式；bridge 命中 token 保留 attributes，写回不再产生裸 `.rxt`。
- TM 右栏保留选中、同内容跳过重建、命中行 keyed 复用，减少刷新闪动。
- QA 缺/多 Tag 定位到对应视觉行；F9 光标/Tag 重复/空 target 兜底；TB 插入与 TM 整句模式隔离。
- 移除精确语词检索与 Ctrl+Shift+K 文案，普通 Ctrl+K 保留。

## 2.2.2（2026-12-04）

- 英文字体只作用于拉丁文字，中文/日文引号跟随当前语言字体。
- 引号改为段内配对：配对引号安静、跨段边界空心 amber；QA 支持按需“找另一头”。
- `「」`、`『』` 纳入引号配对，不再使用普通标点下划线。
- 新增 Ctrl+Shift+K 精确语词检索和 TM/TB 整句插入方式设置。
- 修复从 QA 返回后 Ctrl+K `Bad Request`、切换文档后跳转超过 100 段误报、F9 后方向键幽灵行。
- QA 范围提示改用 UI 字体 token。

## 2.2.1（2026-12-04）

- 编辑器与 TM 详情接入 F3-B Highlighter Tag：默认中性、按需配对高亮、完整闭合名称，不预分配颜色表。
- TM / 语词检索支持 token 选区插入：Tag 原子、原文缺失 Tag 跳过、跨行按当前译文选区拆分。
- 更新检查 API 回退使用 ETag / If-None-Match，304 复用缓存 release。
- 个人词库只接受 Serapi JSON；XLSX/ZIP/CSV 给出可操作格式提示，不再显示解析器原文。
- 项目 Tag 映射后颜色/样式在编辑器内生效；`\n` 换行 Tag 按真实行边界处理。
- QA 面板标明“当前句段”，并提供返回 memoQ 批量 QA 的入口。
- Tag 缺 attrs 时写回前拦截并保留草稿；写回/确认失败分阶段提示。
- 保留新版 WebTrans 行快照的标签数据，让 F9 能识别并插入译文缺失的正则标签。
- 修正 QA 对同一正则 Tag 的误报“多出 tag”和 `[object Object]` 文案。

## 2.2.0（2026-12-03）

### 分发
- Windows 只发布 Setup，不再构建/分发 portable。
- Setup 不再捆绑 StarDict 词典；用户把词典放到 `%USERPROFILE%\.serapi\dictionaries`。
- 安装包从约 195 MB 降到约 130 MB。

### 术语与高亮
- 原文只使用原文术语，译文只使用译文术语，修复同形汉字在目标语言误高亮。
- 高亮改为稳定 Highlight 对象 + 当前编辑行增量更新，减少输入抖动。
- 段列表不再触发术语高亮。

### 弹窗
- 设置、确认、更新弹窗改用静态羽化遮罩，移除全屏 backdrop blur。
- 手动检查更新立即显示检查中状态，不再等网络返回。
- 更新弹窗与设置弹窗不再同帧叠加。

### 段列表与手感
- 移除段列表 hover 背景过渡，修复滚动时高亮抽搐。
- 虚拟列表 `nearest` 只做最小滚动，不再把选中段顶到列表顶部。

## 2.1.9（2026-12-03）

### 任务与文档
- 恢复“我的任务 → 在线任务”任务弹窗，不再依赖原生任务页。
- 任务按项目折叠分组，默认展开上次项目；可全部收起。
- TR/R1/R2 改为按 API 百分比填充的横向进度条。
- 任务状态统一为中文，修复 `r1InProgress` 等英文枚举混入。
- 无权查看的文档会清空旧工作区并显示不可用提示。
- 修复强制退出后仍显示原生页、dirty 标记残留、原生页换文档不自动刷新。
- 换文档前保存旧草稿并取消旧 autosave timer，避免草稿串文档。

### 编辑与快捷键
- 段列表不再高亮术语，只保留编辑器内术语高亮。
- 修复上下方向键跨段后焦点丢失，段 2 可从第一行继续连续切行。
- 修复筛选后选段闪烁、抖动和旧行延迟切换。
- 拒绝成功后自动跳到下一条可见段。
- 双击/快捷键 TM/TB 插入统一解析到同一条全局命中。
- 移除 ambient 的重复术语扫描，减少切段时的无效重算。

### 界面与性能
- 移除全屏弹窗和 Ctrl+K 的实时 backdrop blur。
- 任务弹窗滚动中位帧时从约 105ms 降到约 10ms；Ctrl+K 从约 125ms 降到约 10ms。
- Ctrl+K 保留玻璃渐变，用更高不透明度保证可读性。
- 所有全屏浮窗和 tour 卡片改为即时出现，无入场动画。
- 任务窗口字体全部走 UI 字体 token。

## 2.1.8（2026-12-03）

### 文档与恢复

- 顶部新增“切换文档”，替换当前 Engine tab 打开任务列表；选择文档后自动回工作区。
- 未保存草稿时弹窗：保存草稿并退出 / 强制退出 / 取消；支持记住选择。
- 首段 preview-context 在 readSegment 不可用时也会请求，第一行段信息不再需要切段。

### TM / TB

- 列表两行压缩：去掉换行计数，TB 库名和真实 Tag 行内显示。
- 详情固定约 44%，正文 13px；来源、创建、更新分行，编辑者字号提升。
- TB 更新时间/编辑者随命中刷新；选择/编辑失效当前行 raw hits 缓存。
- 重复术语统一提示“术语已存在”。
- 输入后 700ms 刷新当前行 TM/TB，101% 命中不再停留旧值。

### 编辑与高亮

- 术语 source/target 高亮在编辑器/列表重绘后重新应用，不再需要点击 TM/TB 才亮。
- 术语底色增强为 .23/.27，选区保持独立蓝色 .28。
- 方向键跨行后自动滚动，当前行始终可见。
- 双窗格选区在点击工具条/译文空白后不再丢失。

### 界面与字体

- 新增中文 Light 字体、更多现代中文字体，以及全局英文字体设置。
- Ctrl+K 文件名/元数据改走 UI 字体，提高字号和行高，移除缓慢浮现动画。
- 设置记住最后停留标签页；检查更新右侧显示当前版本号。

## 2.1.7（2026-12-03）
### 启动与恢复

- 启动不再自动弹出 memoQ 连接页；无文档时进入首页，顶栏设置、更多和检查更新可直接使用。
- 连接页新增“记住上次打开的文档”（默认勾选）。有已保存服务器时后台加载上次文档或任务列表；有效会话恢复文档后自动进入工作区。
- 登录过期、页面失败或文档失效时回首页提示，不自动弹连接页；上次文档只保存在本机 localStorage，服务器 origin 不一致不恢复。
- 连接面板成为显式入口，首页/账号均可打开并返回首页或工作区。

### 空状态

- 个人词库为空：导入第一个术语表、新增第一条词条、查看示例格式；搜索无结果单独提供清空搜索。
- QA 全部规则关闭：显示空态并打开现有质量检查规则面板（自定义 QA 规则构建器仍为后续 B 项）。
- 命中区区分加载失败与成功为空，失败可重试并保留已有命中；筛选为空可一键查看全部。
- 语词检索无结果提供缩短关键词、切换方向、清空检索。

### 编辑与引导

- 术语高亮在输入时即时刷新，输入法组词期间不抖。
- QA 术语检查改为最长源术语优先，减少短词覆盖误报，并统一全半角/大小写/英文词边界。
- 新手引导改为 14 步图标版，默认打开；可一键切换原有 4 步简洁版。

### 验证

- `tests/run_all.py --full`：61/61 passed；Electron contracts：10/10 passed。
- dev fixture 已覆盖首页、server/login/document 路由、last-document、14/4 步引导、QA/命中/检索空态；真实 memoQ 与正式包项见 `docs/SMOKE_RESULTS.md` E150–E154。

## 2.1.6（2026-12-02）

### 协作刷新

- Engine 行观察器纳入编辑器正文变化；只对有内容/状态变化的行发 `row-content-updated`。
- 工作区按 rowId 单行 patch 正文/状态，不重渲全表、不激活 Engine 活动行；dirty 行保留本地草稿并提示冲突。
- 已加载块增加 4 秒新鲜度 TTL，远端事件命中块标 stale；进入视口才重新拉取，未挂载行不轮询。
- 远端确认失效前端 hits cache 与 Engine raw hits；当前确认行立即重查 TM/TB，其他行懒刷新。

### 空状态审计

- 欢迎页不再硬编码“memoQ 已连接”；无连接显示“memoQ 未连接”，连接/导航失败时回到未连接。
- 清除静态演示段号、段数、检查数、命中数、跳转计数和语言占位；空工作区显示 0/—。

### 验证

- `tests/run_all.py --full`：61/61。
- Electron contracts：10/10。
- 双客户端真实同步和长文档刷新仍标“待真机验证”；守卫见 `tests/test_row_refresh.js` 与 `workspace-contract`。

## 2.1.5（2026-12-02）

### 更新器

- 修复更新安装包下载写入 `Temp/Serapi-Setup-<version>.exe` 时的 EPERM。
- 使用唯一 `.part` 文件；Temp 不可写时回退到用户数据目录和 Downloads。
- 临时目录不可写时提示“自动下载失败”并打开 Release 页面，不再误报“检查失败”。

### 写回

- 包含 2.1.4 的目标 rowId 直写修复。

## 2.1.4（2026-12-02）

### 写回

- 修复 Engine 选段后回工作区写回报“写入行与当前活动行不一致”：目标行未挂载时按 rowId 取行并 direct PUT，不再轮询激活/滚动 Engine。
- 无法确认目标 rowId 时阻止写入并保留草稿。

### 动效与界面

- 新增 `docs/MOTION.md` 和 motion token；设置层立即打开，其他弹层使用轻量反馈。
- 关闭图标改为 SVG；账号页支持返回工作区。
- 移除限制面板预设和重复的限制摘要条。
- 清理用户可见的开发者表述。
- 译文行号只显示真实译文行数；Tag 恢复透明文字风格并补当前行/深色对比；深色标点提亮。

## 2.1.3（2026-12-02）

### 玻璃与性能

- 大面板和阅读层移除嵌套 backdrop-filter，背景只保留一次预模糊；
- 面板/编辑器透明度最低到 0%；低透明度时 `glass-low-alpha` 生效；
- 背景亮度采样 + 自适应阅读层，覆盖左栏、编辑器、右栏、段信息；
- 阅读层出现时边框弱化并保留内高光；编辑器圆角裁剪/连续曲率 fallback。

### 详情

- TM/TB 详情可展开/收起，长内容滚动查看，不再被行高截断；
- 详情底部增加内边距，避免贴住玻璃边框。

### 其他

- 段信息固定顶部；语境移右栏下方，仅同角色上一句/上上句；
- QA 切段刷新、数字/术语定位高亮；
- 术语底色、标点下划线、选区叠加。

## 2.1.2（2026-12-02）

### 更新检查

- Atom feed 优先，避免 GitHub 未认证 API 的 60 次/小时限流；
- 15 分钟缓存仅作为 feed/API 失败兜底，不会延迟新版本弹窗；
- API 作为兜底；403 时读取 `x-ratelimit-reset`，界面显示恢复时间；
- 更新弹窗继续显示 Release“更新摘要”。

### 编辑

- 原文多视觉行、译文单视觉行时，方向键按 target 实际文本行数判断，末行可正常切段；
- 仍保持译文多视觉行时先在内部移动；
- 新版 REST 创建/编辑术语时保存原文例句、译文例句。

### 首次打开与段信息

- 首屏 100 行快照不会再锁死虚拟骨架；真实 total 到达后扩展为完整可滚动/可跳转列表；
- 段信息解析单单元格 `cellheader`（表格位置），并合并同一段跨多个 preview 文件的 metadata。

### 引导

- 新手引导支持 Esc 关闭；设置页重看引导前先回到工作区。

### 布局

- 段信息固定中间顶部；语境移到右栏下方，仅同角色上一句/上上句；
- 语境/词典可独立开关，词典默认关闭。

### QA

- 切段后 320ms 主动重算；缓存 detail 也刷新；
- 数字/术语缺失带定位与原文高亮；点击无匹配仍高亮行。

### 玻璃与高亮

- 背景亮度采样 + 自适应阅读层，覆盖左栏/编辑器/右栏/段信息；
- 面板与编辑器透明度最低 0%；
- 阅读层出现时边框降对比并保留内高光；编辑器圆角裁剪/连续曲率 fallback；
- 术语改底色，全角标点改下划线，选区蓝色叠加。

## 2.1.1（2026-12-02）

### 修复

- 术语编辑浮窗显示真实术语库名，不再显示编辑者/时间；
- 术语新增、编辑、删除后同时清前端与 Engine raw hits cache，当前段和切换段都不会再延迟几十秒或插入旧命中；
- TBTM 栏术语库名称跟随界面字体变量；
- 跳转统一走 `jumpSelectTarget`，长文档/虚拟行可正确选中并居中；
- 关闭筛选后左栏自动回到编辑器当前行，不再恢复过滤前滚动位置。

### 开发规范

- UI 字体必须使用 `--font-ui`/`--font-brand`/`--font-mono`，编辑器使用 `--font-src`/`--font-tgt`；
- TM/TB 修改后必须同时失效前端和 Engine 命中缓存，禁止显示或插入旧命中。

## 2.1.0（2026-12-02）

### 术语

- TB 命中显示真实术语库名称，不再出现“术语库：术语库”的占位；
- 首次 Ctrl+Q 必须选择术语库，不再静默写入 memoQ 主库；
- 记忆的术语库失效时重新提示选择；
- 新版编辑器通过 REST 创建端点写入所选术语库；
- Ctrl+Q / Ctrl+E 添加或编辑术语后，当前 TM/TB 自动失效缓存并刷新。

### 编辑与检索

- 单行译文在段尾按 ↑/↓ 会切到相邻段，不再吞键；
- Ctrl+K 详情改为编辑者、编辑时间、项目、TM 来源文件名，移除匹配率；
- 左侧段列表改为单行预览 + 固定 64px 行高，不再被原文 `<br>` 撑高；
- 用户滚轮优先；“回到当前段”按钮可找回离屏选中行。

### 更新与工作区

- 每次启动自动检查更新，有新版本直接弹窗；
- 更新弹窗显示 Release 的“更新摘要”；
- 下载后校验 SHA256 并调用 Windows 安装程序静默安装；
- 打开/切换 memoQ 文档后自动回到工作区，无需手动点返回；
- 连接页补充 `/memoqweb` 地址来源和自动载入提示。

### 新手引导

- 首次进入工作区显示 4 步高亮引导；
- 设置 → 快捷键与更新 → 重看引导可重看；
- 已看过的用户之后打开或更新不自动显示。

## 2.0.8（2026-12-01）

### 字体

- 字体改为按语言共享：`byLang`，日语无论出现在原文还是译文，都使用同一个日语字体；
- 设置新增“界面字体 / 日本語字体 / 中文（简体）字体”，使用项目风格下拉 + 自定义字体输入；
- 修复 UI 中 24 处引用未定义 `--sans/--serif/--mono` 的字体回退，列表、按钮、设置、右栏现在跟随界面字体；
- 品牌标题和等宽数字保留专门字体层级。

### 高亮层级

- 术语恢复极淡青底 + 点状下划线；
- 选区使用冷蓝半透明覆盖，保持最高优先级；
- 全角标点使用上方实线，半角标点使用浅琥珀底 + 字符色；
- 术语内部标点被抑制，只保留术语样式；
- QA 聚焦继续压掉术语/标点环境高亮。

### 其他修复

- 标点转换提示增加显示开关；
- 段内折行时，方向键先在视觉行内移动，到末行才切段；
- 长文档选中/跳转后左栏选中行自动回到可视范围。
- 空格蓝点下移到基线下方，不再压住字母和数字；
- 修复跳转后左栏卡顿数秒：相似句抽屉关闭时不再构建全语料候选。

## 2.0.7（2026-12-01）

### 高亮与选区

- 高亮分层：术语改为点状下划线、标点弱化为细下划线、超限行去掉整行背景、QA 当前项改为波浪下划线；
- QA 聚焦时进入 `qa-focus-mode`，暂时压掉术语/标点背景，退出后恢复；
- 移除编辑器上方“选区”bar，不再让编辑区高度跳动；
- 保留原文/译文选区高亮和 Ctrl+E/Ctrl+Q 的双选区记忆。

### 性能

- 切段时优先渲染正文并聚焦译文输入框；
- 标点、术语高亮、右侧 TM/TB、QA、段信息统一改为 `requestIdleCallback` 空闲任务；切段时取消旧任务；
- 有写入的 Ctrl+Enter 实测切段约 206ms、聚焦约 285ms；无写入路径聚焦约 144ms（dev）。

### 段信息

- 修复虚拟行替换后当前行丢失 `previewTextLines` 的问题；段信息直接读取 `previewRows[段号]`；
- 缓存详情再次选中时也会重新加载预览表格；
- 预览表格继续排除原文/翻译，只展示 ID 等其他字段。

## 2.0.6（2026-12-01）

### 术语选区与相似句

- Ctrl+Q 复用 Ctrl+E 的双侧选区记忆；只有一侧时打开术语窗口并预填已有侧，不再只提示“请分别选中”；
- 原文/译文选区统一同一高亮色，编辑器下方增加双选区条；点击其他位置、切段或术语添加成功后自动清除，无需手动取消；
- 相似句改为可拖动/可缩放的右下角浮窗，默认 408×330，打开不抢编辑器焦点；位置/尺寸持久化，支持折叠和复位，宽度足够时列表/详情双栏。

### 长文档与确认

- 列表重渲染保留滚动锚点，修复跳转深层段后状态/块刷新把视口拉回开头约 20 多段；
- 补 `translated` / `translatedConfirmed` 到确认状态映射，补齐批量确认轮询的确认态判断；
- 写回/拒绝异步返回时，只有当前行仍是目标行才重渲染编辑器，避免切行途中把旧行内容写回新编辑器；
- 确认 watchdog 改为短周期复核，发现服务端被 autosave 改回 edited 时按同一 rowId 重新确认；
- 修复 `rowStatuses` 把 `"2099"` 这类多位数 rowId 当字符数组拆成 2/0/9 的问题；深层行确认验证现可读取自身状态；
- `refreshRowCacheByRow` 使用 1 基 rowNo，不再把 rowId 当行号刷新邻行；
- pending 状态保护区分 rejected/edited 同 rank，避免拒绝后被旧刷新翻回 edited。

### 段列表/段信息与 QA

- `partiallyEdited` 等原始 memoQ 状态统一归一化，不再在段列表显示 `undefined`，仍按“编辑中”处理；
- 段信息不再显示角色、上下文 ID、注释、锁定；预览表格只排除原文/翻译单元格，ID 及其他表格信息保留为紧凑信息区；
- 长文档首次快照只返回 100 行、后续 total 晚到时，自动补齐完整虚拟骨架，不再只显示前 100 行；
- 段信息滚动条改为项目统一样式；
- QA 数字规则补充可高亮的 `match`；输入后按当前编辑器内容重新跑 QA；
- QA 结果可跳到对应行，并在原文/译文区域高亮匹配内容。

### 首次可编辑与术语库

- Ctrl+Enter 确认后立即跳到下一段，不再固定等待 1100ms；下一段自动聚焦译文输入框；
- 下一段详情在后台预取，确认跳转后通常直接可编辑；实测有写入时首次可编辑/聚焦约 285ms；
- 编辑器在 `readSegment` 完成后先渲染，segmentInfo/QA 后台补全；段列表重绘延后，不再挡在编辑器前面；
- 2,150 段长文档首次可编辑实测约 172ms；
- 长段列表改为窗口化渲染：固定 skeleton 估算高度 + 实际行高测量，只渲染视口附近约 16 行，上下 spacer 保持完整滚动高度；窗口随滚动跟随，跳转/过滤仍按真实段号；
- Ctrl+E / Ctrl+Q 默认术语库按项目保存，切项目自动恢复，旧全局记忆作为迁移回退。

### TM/TB 刷新

- 切行先显示缓存并在 150ms 后后台强制重读当前行；
- 写回/确认/拒绝后失效当前行 TMTB 并后台刷新；
- 术语新增/编辑/删除 bump 全局术语 revision，清空命中缓存并刷新当前行，其他行下次切行再拉；
- 保留旧结果直至新结果返回，按 rowId 去重，旧行结果不覆盖当前行。

## 2.0.5（2026-12-01）

### 段列表状态分类过滤

- 筛选分类改为恰好五个：`全部 / 确认 / R1 / R2 / 拒绝`，移除旧的“关注/审校/完成”；
- 分类改为 memoQ 原生 `POST /filter` 的 `filterSet.status`（`trConfirmed / r1Confirmed /
  r2Confirmed / rejected`，`全部` = 空 filterSet）：一次请求 + 只读 `filterState` 轮询，
  结果 `rangesByRowIds` 的 0 基 rowId + 1 得到真实段号，覆盖整份文档（未加载块也算）；
- 快速切换分类由请求序号 + 运行序号丢弃旧结果，旧 `POST /filter` 的迟到响应不覆盖新分类；
- 原生不可用/明确失败才回退全文 `rowStatuses` 扫描，且过滤栏/toast 明确标注“回退全文扫描/
  扫描兜底”，不冒充原生结果；原生过滤激活期间暂停基于 `listRows` 的整文档刷新，绝不把命中数
  当文档总数；
- 过滤状态下确认/拒绝/写回只补单行命中/语料，不整篇重扫、不重发原生过滤；当前段被过滤掉时
  像 memoQ 一样落到第一个命中段；
- 修复原生状态命中集合被批量 metaOnly/listRows 刷新逐行剪掉：只有本机明确确认/拒绝才能修改
  原生命中集合，普通状态刷新只更新状态索引/语料；2,150 段真机 TR 命中保持 2,105（此前会掉到 123）。

### 段信息与行字数

- 段信息区可折叠：标题和编辑器标题栏 info 图标同步开关，状态持久化；长内容内部滚动，
  TM/TB 保留最低 180px 可见高度，长值两行省略，不再把记忆与术语挤出右栏；
- 新增设置“行字数显示”：默认“全部行”，每条译文行显示本行加权字数；可切“仅超限”
  简化模式；超限行保留暖色和 `本行/上限 +超出`，原文对齐行不显示。

### 原文/译文过滤统一为全文策略

- 原文/译文搜索与叠加条件改为一次整份文档语料扫描（`scanRows`）后本地判定，与状态命中取交集；
  结果缓存复用；输入 debounce 350ms，切换条件不重新拉全文；扫描不完整时明确失败并保留上次筛选；
- 过滤结果只提供命中段号驱动列表，不再替换可见骨架/文档总数；清除过滤恢复完整 1..N 骨架与原滚动位置；
- 段列表过滤后用真实 rowId 保持编辑器/TM/TB/写回绑定；过滤状态下跳行只允许跳到命中段。

### 审计与守卫

- 新增 `docs/FULL_DOCUMENT_OPS.md`：状态过滤、原文/译文过滤、查找替换、相似句全文扫描、跳行、
  状态刷新、TM/TB、写回/确认分别标注全文 API / 全量 scan / 视口块与防“局部冒充全文”策略；
- 新增 `tests/test_status_filter.js`、`tests/test_new_editor_filter.js`（原生状态过滤请求体/
  `rangesByRowIds`→rowNos/迟到响应丢弃）、`tests/test_filter_runtime.js`（最小 DOM/host 启动
  工作区验证过滤流程）、`tests/fixtures/api/filter_status.json`（合成）、`tests/test_full_document_ops.py`，
  更新 `electron/tests/workspace-contract.js` 五个分类/原生过滤/回退标注/序号守卫静态断言；
- 新增只读 `filterState` Engine API（加入 allowlist）；memoQ 原生 filter 的真实返回行覆盖范围与
  状态枚举完整性仍标注 `待真机验证`，不写成已真机通过。

## 2.0.4（2026-11-30）

### 长文档行模型与性能

- 完整段号骨架 + 100 段分块缓存；未加载行 skeleton、缓存淘汰，滚动不改变焦点行；
- 选段请求优先级、同块 in-flight 共享、指针/滚动预取；块加载不重渲染正常编辑器；
- 修复快速滚动后选段被滚动同步改写、列表/编辑器加载态不一致、已加载块缓存导致 TM 结果复用旧数据的问题。

### 段信息、命中与界面

- 段信息预览读取全部 htmlp 文件；空 label/speaker 不再继承；
- TM/TB 按 rowId 拉取与相邻预取；相似句抽屉、高精度句组、全文扫描；
- 右栏恢复 QA / TM/TB+详情 / 段信息 / 词典顺序；文字对比度三档。

### 代码归档

- PyQt6 / 1.x 源码归档到 `archive/1.x-pyqt` 分支和 `archive-1.x-pyqt-2026-12-01` tag；
- `app/i18n.py`、`app/qa_rules.json`、`app/rowref.py` 迁入 `serapi_shared/`；
- 移除旧 PyQt 测试、`Serapi.spec`、旧 installer 配置和 PyQt 依赖。

### i18n 与门禁

- 合入 PR #6 i18n 骨架（三命名空间、错误码映射、known-debt、语法门禁），现有文案不整体迁移；
- 移除临时诊断 trace，避免敏感数据落盘。

### 验证

- `tests/run_all.py --full`：56/56 passed（PyQt6/1.x 测试已随代码归档）；
- Electron contracts：10/10 passed；
- `scripts/check_i18n.py`：0 errors / 0 warnings；
- 真机 2150 段文档完成滚动/选中/段信息/TM 验证；写回/确认待发布前真机复核。

## 2.0.3（2026-11-30）

### 编辑器与状态

- 行限制/QA/行号共用 `projectLines(tokens)` 投影：换行 Tag 拆出的视觉行与每行计数不再漂移，修复第二行起显示 `0/24`、所有字数算到第一行；
- Ctrl+A 在译文区改为选中全部 target 行；全选后 Enter/Backspace 可清空整段（视觉全选高亮，不再只选当前 contenteditable）；
- 外部粘贴只取 `text/plain`，网页/TM 的 HTML 样式不再进入编辑区；多行纯文本按行重建目标；
- 确认改用与写回相同的 rowId，并在返回 rowId 不一致时拒绝显示“已确认”；避免长文档行号缓存把确认落到别的行，出现本地已确认、Engine 仍 edited；
- 新增“相似句”区：在当前已加载/滚动过的文档段中按单句或 2–3 段组检索相似源文，显示组上下文和原文差异；支持“采用当前句”“采用模板”“复制译文”，只写本地草稿，不自动保存/确认；
- 相似句的片段模板按标点切分、对相同子句复用候选译文，不同子句用 `〔…〕` 标记待核对；当前原文 Tag 不足时拒绝采用，避免丢 Tag；
- 内置词典改为随 portable/NSIS 一起打包到 `resources/sidecar/dictionaries`，portable 更新不再丢词典；
- 个人词典读取支持旧配置里的自定义路径，并在旧迁移标记已存在时补迁 `.memodesk/assets/personal.json`/`personal/`，不覆盖新配置；
- `dictionary.info` 返回每个词典路径及是否可读，查不到词时能看到是路径、文件还是配置问题；
- QA 问题点击后跳到对应视觉行，高亮该行并用 CSS Highlight 标出问题文本，不再通过重写 contenteditable HTML 标记（避免破坏 Tag/光标）；
- 标点/空格浮窗只在指针真正位于该字符的字形框内时触发，位置以字符为锚点固定，不再在行尾大半行外误弹；
- 处理新版编辑器异步 `segment-info` 事件：段注释/上下文 ID 在即时 stub 返回后到达时也会更新右栏，不再只显示空的“—”。

## 2.0.2（2026-11-30）

### 写回与状态

- 左栏状态改为以服务端 `rowStatuses`（`metaOnly` 只读刷新）为准，不再把 `listRows` 缓存/旧快照当权威，修复已确认行成批变“已编辑”；
- Ctrl+S 无修改时不发 PUT，避免把已确认段写成已编辑；
- 确认状态不再永久钉住，快照不得把已确认/已审校行批量降级；
- 换行 Tag 写入复用源段 `mq:ch` 的 PM attrs（含 output/type/attributes），不再新建 `output:''` 的默认 tag，目标编号保持与原文一致。

### 界面与查词

- Windows 改原生 `titleBarStyle:'hidden'` + 36px `titleBarOverlay`：去掉白色系统标题条，保留系统按钮/Snap Layouts，工作区加拖拽带，引擎 tabstrip 预留按钮区；
- 词典绑定移到启动早期并幂等；快照不再隐藏查询结果；查询中/无命中/失败都有可见文案并加请求序号；
- 底部进度改接 memoQ 原生 `GET /rows/meta`（completed/all/percentage/unit）与 `translation/info` 的 rows/words/characters，不再用 sidecar 的“已加载行数”伪造进度；单位未知/失败时显示 `—`；
- 编辑区顶部新增限制入口：每行/整段/最多行数/原文对照可在主面板修改，每行实时显示 `当前/上限`，打字时即时重算超限，计数口径全角 1 / 半角 0.5、Tag 不计；
- 更多菜单新增标点显形（弱/强/关）与空格蓝点：CSS Highlight 标全/半角标点，透明 overlay 画 PyQt6 同款 `#7aa7e8` 圆点，悬浮显示码点并可转全/半角；不修改 contenteditable 结构；
- 更多菜单新增可选“性能模式”：关闭背景图/毛玻璃（`perf-lite`），供低配或软件合成环境使用；默认不改变现有外观；
- 账号页新增服务器名称/ID 与“保存到常用服务器”勾选；快捷按钮支持回填名称和删除历史，留空名称即清除，沿用 PyQt6 `server_names` 的“（名称）主机”显示逻辑；
- 预览说话人解析：Excel 块首行解析到 speaker 后，后续空 speaker 单元格继承上一个角色，直到出现新值；继承角色在语境卡片/段信息用 `↳` + 虚线标记，悬浮说明继承自第几段；无 speaker 列的文档不凭空生成；
- 标点悬浮层固定在首次出现位置，鼠标移向按钮时不再跟随；移入/移出有延迟，转全/半角按钮可点击；
- E71 长文档状态守卫：已确认/已审校行只有在本机真实编辑并写回后才允许被服务端状态降级；Ctrl+S 无真实编辑不再 PUT；
- 状态同步改为事件驱动：Engine 状态单元格变化带 `rowIds`，只刷新变化行；metaOnly 缺行/与 Engine 快照冲突时强制刷新该行缓存再判定；批量对账退避到 8/12/18 秒，避免每 3 秒拉全文档；
- Ctrl+Enter 自动跳段/详情异步回填加编辑代际保护：当前段已有本地输入时只合并元数据，不覆盖正文、不重绘编辑区；自动跳段发现用户已开始输入则取消；
- TM 命中保留 `tgtTokens/tagDefs`，卡片和详情显示 `Tag ×N / 换行 ×M`；插入时按当前原文映射 Tag/换行 Tag，无法映射则取消插入并提示，不再静默丢弃；
- Windows 深色/旧 `dark` 主题映射到 Graphite 的系统按钮 symbol 颜色，修复深色标题栏按钮不可读；主题切换后主动通知主进程重绘 caption，浅色用深色按钮、深色用浅色按钮，不再沿用上一个主题的颜色。

## 2.0.1（2026-11-30）

### 编辑与语词检索

- 修复编辑框上下键无法切行、行首 Backspace 无法删除换行 Tag 并合并上一行；
- 保留原文/译文换行 Tag 的行结构，写回按顺序复用原文 newline symbol，减少确认后末尾多 Tag；
- 原文多行、译文少行时不再把“仅用于对齐原文的空目标行”写成换行 Tag，确认后不再无故在译文末尾补 Tag；
- 确认后的自动跳转/普通点选先按 rowId 读取详情，不再无差别激活 Engine 行，避免已确认行变成已编辑；
- 编辑区分割条在数据渲染/尺寸变化后重新定位；原文/译文列头语言跟随 memoQ 文档元数据。
- 修复术语读取被 `newTermApi` 覆盖导致的“找不到术语库”；术语按钮居中并移除底部说明；
- 段列表支持上下滚动加载相邻窗口，保持当前选中和滚动位置；
- 原文/译文双选区通过 CSS Highlights 同时保留，Ctrl+E 可同时使用；
- 背景强度/模糊/暗化/面板与编辑器不透明度范围扩展，新增独立编辑器不透明度控制。
- 背景图片与透明度配置持久化到稳定 userData 目录，升级后不再丢失；兼容旧 bg.png/bg.jpg。
- 背景图片选择改为页面内文件选择，避开 Electron 45 原生对话框导致的闪退。
- 大背景图改用 Blob URL 渲染，修复更换后不生效、重启后像没记住的问题；原始图片仍持久化到 userData。
- 修复空工作区启动时跳过分割条/段列表滚动监听，导致打开文档后拖不动、滚不到更多段的问题。
- 目标行未挂载 Engine view 时按缓存 rowId 直接 PUT，写回/确认不再依赖活动行；
- 状态轮询增加行签名短路、自适应退避和加载让路；增加 `docs/PERFORMANCE.md` 性能方案。
- 词典改为选中自动查询，Ctrl+D 打开个人资产；
- 语词检索改为宽面板双栏布局：左侧结果、右侧完整上下文；高亮触发词、复用编辑区 Tag 样式、显示 TM 作者而非资源 GUID；面板使用随主题变化的液态玻璃质感；
- 过滤命中后通过 `startRows` 加载全部结果，不再只显示前 100 行（待真机验证）。

### 修复 / 改进

- 长文档跳转改为 `jumpToRows` 原子返回目标窗口，按全文总段数校验；修复目标行被第 1 行替换、跳转只覆盖 100 段以及跳转后几秒被旧快照拉回的问题；
- 段详情读取增加行号/rowId 身份校验，`readSegment` 回退到活动行时不再覆盖当前段身份；
- 登录/打开文档后不再依赖 Engine 可见性轮询段列表；隐藏/收起状态也能自动读取；
- 跳转入口移到段列表标题旁，改为紧凑浮层，保留 Ctrl+G，打磨按钮和快捷提示；
- 设置页改为左侧分类导航 + 右侧分组卡片 + 独立滚动；
- 新增项目字数限制（每行/整段/最多行数）、逐行/原文最长行对比切换、编辑器内超限行提示；
- 新增 TM/TB 默认显示顺序；
- Ctrl+E 可分别记住原文和译文最后一次有效选区，一次填入两个术语框。



## 2.0.0（2026-11-29）Electron 主版本

### 新增

- Electron 45 工作区正式版：三栏工作区、Engine 独立多标签 BrowserView；
- 真实项目名/文件名/语言对 header，读取 memoQ translation `/info`；
- TM 原文差异、TB 术语详情/编辑、术语高亮、安静命中卡片；
- 原生 memoQ 过滤同步，长文档过滤计数与清空恢复；
- Tag 规则自动闭合建议、主题背景资产、更新浮层；
- 个人资产 JSON 导入/导出；
- 日语 TM 变量替换扩展：日期/时间/版本/编号/数字。

### 修复

- 旧 Chromium profile/marker 导致登录 400；profile 标记进入可写目录，无 marker 不再清登录；
- Cookie 快照绑定 profile，避免旧快照反复污染登录；
- 冷行长文档的 TM/TB 命中轮询过短，现等待并重试；
- Electron 45 打包：profile 移出 electronDist，electron-builder 升级 26.18.0；
- 原生过滤请求异步竞态，过滤栏计数和列表刷新对齐 memoQ。

### 已知限制

- memoQ 新编辑器 REST 不提供术语删除（DELETE 405），UI 暂不显示删除入口；
- 真实 SSO、Mac 真机 profile 和签名安装包待外部条件；
- 角色既往译法全文范围、段信息 contextId/originalId 受 memoQ API 限制。

### 2026-11-29 正式版追加

- 三层成对主题：Paper / Mist / Graphite，编辑器默认跟随界面主题；
- Tag 语义配色、项目 Tag Profile、点原文 Tag 快速分类、道具/Sprite 图标；
- 叠加筛选：原文/译文/Tag/角色/全文条件按顺序 AND 过滤；
- TM 插入剔除 `[tag]`/`[mark]` 占位，不再写入目标正文；
- 登录 Cookie 只保留原生 Chromium store；旧快照启动清理；
- 背景独立层、玻璃面板与面板透明度控制；
- 单根渐隐列分隔线、主题滚动条、无下划线术语高亮；
- 工作区轮询无变化时跳过 DOM 重建，TM/TB 缓存有界并后台刷新；
- TM/TB 长命中选中条覆盖整行，右栏滚动条改主题细圆角；
- 冷启动自动段列表：Engine BrowserView 保持离屏附着且关闭后台节流；
- 切段前先 activateRow 再 readSegment，修复新段被上一固定段覆盖；
- Ctrl+G 改为应用内跳转框，支持 jumpToRow 拉取未加载段；
- 新版 Serapi 图标应用到 exe、窗口、任务栏、tray 和安装器；
- 用户数据迁移到 `~/.serapi/`，旧 `~/.memodesk/` 首次启动自动迁移；
- 安装版可选日语词典，检测到本地词典时升级自动跳过词典页；
- 安装器现代化并自动创建 `Serapi` 子目录。

### 发布产物

```text
电子便携版：
electron/dist/Serapi 2.0.0.exe
size   118,381,250 bytes
SHA256 21752E710CE7F35632E700F459FACA1BE7FE71B648C8E76F6CA6DB3B70AAFF59

Windows 安装版：
electron/dist/Serapi-Setup-2.0.0.exe
size   162,461,624 bytes
SHA256 1A9199BC4B1E82AEAE8E2E9B14DE40177AE4791DE938A017728CF9D9F2F664D0
```

签名按约定暂缓；当前为未签名 portable 包。

## Electron 迁移分支补充记录

### 新增

- macOS arm64 Electron 打包：`dist:mac:dir` / `dist:mac`，产出未签名 dmg + zip 和 `Serapi.app`。
- 平台路径层：Windows 保持 `%LOCALAPPDATA%\Serapi`，macOS 使用 `~/Library/Application Support/Serapi`，Linux 使用 XDG 配置目录；单实例锁路径同步切换。
- sidecar 按平台命名与构建：Windows `serapi-sidecar.exe`，macOS 无扩展名 Mach-O；PyInstaller 数据分隔符取 `path.delimiter`，源码开发自动识别 `.venv314/bin/python3`。
- `start-serapi.command` + `Serapi.icns`，`npm start` 在 macOS 不再需要 Windows 的 `--no-sandbox` / 单实例降级开关。
- 合并 PR #1 时补的平台修正：macOS 的 Chromium session 目录改到 `~/Library/Application Support/Serapi/session`（原来会写进 `Serapi.app/Contents/MacOS`，破坏签名、升级即丢），命名管道单实例仲裁限定 Windows（POSIX 下 socket 文件崩溃后会残留，误判成已有实例）。
- 新增 i18n 骨架：三个 namespace（`app` / `inject` / `electron`，zh-CN 原文、en 译文，缺译文回退 zh-CN 原文）、`app/i18n.py`（不依赖 PyQt）、`bridge/i18n.js`（注入侧 `serapiT`）、`electron/i18n.js` + preload `serapiI18n`、`scripts/check_i18n.py` 与 `tests/test_i18n.py`；Electron asar 与 Qt `Serapi.spec` 清单均含 catalog，不改动现有界面文案。

### 守卫

- 五个 Electron 契约全过（宿主 / 平台 / sidecar / 工作区 / 打包），平台契约改名 `platform-contract.js`。
- 全量离线测试除 `test_assets.py` 的环境性失败外全绿；该失败是 Python 3.14 + Windows `TemporaryDirectory` 的 ACL 问题，与代码无关（见 [docs/REVIEW_PR-1.md](../legacy-entry/REVIEW_PR-1.md) §7）。
- i18n 骨架接入后：`npm test` 覆盖 9 个 Electron 契约（含 net-trust、session-cookies、error-codes、i18n），`scripts/check_i18n.py` 0 errors。
- 打包版 sidecar ping/version 通过（Python 3.14.10）；合成 Engine fixture 的 `bridge-ready` 与 `ENGINE_SMOKE: ready` 通过。
- 新增 M1–M8 macOS 冒烟步骤；真实 memoQ 登录、写回、托盘/菜单栏交互仍列在 [docs/SMOKE_RESULTS.md](../../SMOKE_RESULTS.md) 与 [docs/SMOKE.md](../../SMOKE.md) 待验证。

## 1.2.2（2026-11-27）

### 修复

- 超长单段译文导致编辑器白屏/卡顿：超过 20k 字符或 1000 个视觉块时，关闭逐行透明卡片自绘，交回 QTextEdit 原生绘制，保证文字始终可见。
- Ctrl+K 选中词语语词检索卡死/闪退：不在 QShortcut 按键事件里同步创建检索浮层，改为下一轮事件循环执行，先取好选区。
- Ctrl+E 新版术语添加：新版文档使用主术语库 quick-add，不再被“添加术语仅旧版支持”拦住；定义/示例仍建议右键 TB 命中条目编辑。
- TB 详情排版：语言块加间距、术语/定义/示例分行走宽行高，其他语言改为带底色/边框的卡片。
- 游戏语境栏：高度上限 225→285，增大内边距/行距，长句更容易读，当前段高亮更清楚。
- QA Tag 提示与编辑器长短显联动：短显“缺少 tag #1”，长显“缺少 tag #1（item01）”。
- QA 换行提醒：缺少/多出的 tag 是换行 tag 时，提示“行数不相等”，不再显示难以理解的 tag 名。
- 移除独立的“术语数量提醒”横条，术语漏用统一由实时 QA 提示，减少编辑区占用与闪动。
- 性能测量：日志记录保存耗时、确认受理耗时和切行读取耗时，便于按真机数据继续优化。
- 修复滚轮到底偶尔不加载更多：新版扩容返回 false 或没有 `rows-updated` 时自动重试两次，不再永久卡在已缓存的 100 行。
- 切行去重：activateRow 后紧随的 row-changed 不再重复读取同一行，减少一次无谓的读取和日志重复。
- 段列表向上加载：滚到顶部时自动补当前缓存窗之前的 100 行，并保持原来的阅读位置，不再只能向下加载。
- QA 换行假警：源/译视觉行数一致时，不再因为换行 token 表示差异误报“行数不相等”。
- 确认跟手：批量确认受理后先跳到下一行，状态回执稍后回填；日志记录确认耗时。
- 确认状态防漂移：轮询必须连续两次读到 `manuallyConfirmed`/`reviewer1Confirmed`/`reviewer2Confirmed`/`proofread`/`reviewed` 才把左栏落绿，避免只看一次中间态；未确认则显示失败并保留真实服务器状态。

## 1.2.1（2026-11-27）

### 修复

- F9 新版 Tag 插入：当前段判断错误导致“当前段尚未读取”；`mq:ch` 换行 tag 与已有换行边界对齐，不再多插换行 tag。
- Shift+Enter 拒绝：批量 `/rows/reject` 返回 405；改为逐行 `POST /rows/<rowId>/reject`，并保留状态回执。
- 原生确认后的状态同步：监听 `.translation-row` 状态 DOM 变化，按 rowId 刷新单行缓存后再同步列表；保留 5 秒兜底。
- Tag 胶囊增强：高度 24px、8pt 粗体、同色边/更实底色；颜色与占位 tag 使用高对比样式。
- 修复确认/切行后旧本地草稿被恢复并覆盖回 memoQ，导致译文文本漂移、tag 丢失；草稿写入改唯一临时文件，权威状态行不再恢复旧草稿。
- 写回普通 tag 时优先复用原文原始 symbol，保留原文的 output/NumID 与属性值，避免导出编号或内容漂移。
- 拒绝/确认后重新读取服务端行状态再更新左栏；左栏变红代表服务器行确实为 rejected。

## 1.2.0（2026-11-27）

### 新增

- **预览附加信息接入段信息**：从 memoQ 预览 HTML 的 `tr.other` 解析每行注释/上下文/条件/字数限制等，按 `data-labIdx` 映射到 memoQ 行号，在段信息面板新增“预览信息（只读）”；支持 `話者`/`送信者` 作为角色来源。
- **预览字数限制自动应用**：读到 `字数限制/长度限制` 后按行缓存，切到该行自动设为整段译文上限；状态栏显示 `共 X/上限 N`，超限行红色标记，并接入 Serapi 实时 QA 行长规则。
- **内置日语词典（安装器可选组件）**：安装器新增“日语词典（约 42 MB，可选）”组件，包含 Wiktionary 日语-日语、日语-汉语、汉语-日语三本 StarDict 词典；便携版不带词典。程序自动探测安装目录 `dictionaries/`，支持 `.dict.dz` 压缩 StarDict。词典声明见 `docs/THIRD_PARTY_DICTIONARIES.md`。

### 优化

- 游戏语境栏改为一行原文/一行译文上下显示，禁止横向滚动，长原文不再把译文挤出视野。
- 语境栏 speaker 优先使用预览里的 `話者・送信者` 等附加信息，并用于角色既往译法聚合。

### 修复

- 修复 R2/已确认状态在“旧 edited 快照”下显示为黄色已编辑：权威状态首次出现立即落地并加保护。
- 修复 R2 确认状态 `proofread` 未映射：现在映射为“审校者 2 已确认”；确认/拒绝改走原生批量接口 `rows/confirm` / `rows/reject`（带 rowIds/saveToTranslationMemory/autoOptions）并轮询真实行状态，避免只改本地。
- 修复新版 TB 编辑：通过 `resources/termbases/<tb>/entries/<id>` 读取，按 memoQ FormData 结构提交修改；Ctrl+E/Ctrl+Q 走新版 `/terms/quick-add` 与 `resources/meta`，不再依赖旧版 Core。
- 修复左栏滚轮到底不触发加载更多：增加滚轮/到底兜底检查，未知总数时也尝试扩容。
- 修复 Ctrl+Enter/切行闪退：补齐 `editor_ports.py` 缺失的 `RowRef` / 写策略导入。
- 修复 Ctrl+Enter 保存后卡死：补齐 `editor_ports.py` 缺失的 `QTimer`/`json` 导入（拆分遗留），并补 `runtime_selftest`/`stats_filter_workflow`/`term_ports` 同类缺失导入。
- 修复按 Enter 写回的新换行 tag 与原文 tag 值不一致：写回优先复用行 API 原始 `mq:ch` symbol（保留 tagType/attributes），不再从 ProseMirror attrs 重建；数字编号由 memoQ 按段分配，不强制。
- 修复捕获个人资产浮层状态下拉黑框：补 QComboBox 弹层样式。
- 修复快速自检模式的 QTimer/EngineView 缺失导入。
- 修复安装包缺少 `preview_context.js` 导致启动 FileNotFoundError：补齐 PyInstaller datas 并新增打包清单回归测试。

### 优化

- 个人资产查询结果重构为命中卡片：词典名 + 释义条数 + 纯文本换行释义，长释义默认折叠（展开全部/收起），结果区禁止横向滚动，整体对齐桌面端 UI 规范。

### 工程化

- 新增 `app/preview_context.js` 及离线测试；新增 `dictionaries/` 与 `THIRD_PARTY_NOTICES.md`。
- 全量测试：**71/71 passed**。

## 1.1.0（2026-11-27）

### 新增

- 实时 QA：当前段真实编辑后跑数字一致性 / Tag 差额 / 全半角 / TB 术语 / 行长规则；右栏汇总 + 行内标记，规则可逐条开关，只警告不自动改文。
- 游戏语境栏：常驻当前段前后各 2 段与 key/ID；按 speaker/key 聚合本会话角色既往译法，只读。
- 个人资产：Ctrl+D 本地词典查询（个人库 > ja-zh > ja-ja > 日英兜底，不含 TB），日语活用还原、繁体释义转简体；Ctrl+Shift+D 捕获选区入库，个人库编译为 StarDict，全程本地零外发。

### 工程化

- 新增 `app/lint.js` + `app/qa_rules.json`（纯规则引擎/外置规则）、`app/qa.py`/`qa_ui.py`。
- 新增 `app/context.py`/`context_ui.py`、`app/assets.py`/`assets_ui.py`。
- 新增离线 fixture：`tests/test_lint.js`、`test_qa.py`、`test_context.py`、`test_assets.py`。
- 新增快捷键 Ctrl+D / Ctrl+Shift+D，并登记 SMOKE N16–N24。

## 1.0.5（2026-11-27）

### 修复

- Windows 上默认关闭 QtWebEngine sandbox，修复部分账户下引擎页白屏、状态一直“未连接 memoQ”的问题；需要恢复沙箱时设置 `SERAPI_ENABLE_WEBENGINE_SANDBOX=1`。

### 优化

- Tag 胶囊编号改用 memoQ 的 `attrs.output`（旧版仍用 NumID），不再把 `displayText` 当编号；短显 `#n`，长显 `#n 值`。
- 长 tag 改为值优先（`#n ${itemName}`），按像素省略并在 tooltip 展示完整名称/属性；不再拼完整 attrs 后按字符硬截断。
- 已配置 tag 规则时按规则预览：换行 tag 直接换行、颜色 tag 显示 `#n C`、粗/斜/下划线显示 `#n B/I/U`、占位符 `■`；未进规则的 tag 回退到 `#n 值`。
- 编辑框字号可调：12–28，默认 16，设置面板即时生效并记忆；原文/译文同步。
- 空编辑器 placeholder 改为两行短文案，避免窄窗口裁切。

### 架构

- 段列表视图/模型/状态代理拆到 `app/seg_model.py`；右栏/引擎区 UI 拆到 `app/res_panel.py`、`app/concordance_overlay.py`、`app/engine_overlay.py`、`app/engine_view.py`、`app/widgets.py`，mainwindow 只保留组合与入口。
- 已知限制从 README 移到 `docs/LIMITATIONS.md`，README 只保留摘要与链接。
- 拆出 `app/segment_info.js`（段信息/注释）与 `app/concordance_api.js`（语词检索）；bridge 降到 2491 行，上限收紧到 2520 行。
- 拆出 `app/row_ops.js`（confirm/reject/lock/split/join/刷新/跳行）；bridge 降到 2341 行，上限收紧到 2360 行。
- 拆出 `app/tm_hits.js`（TM/TB 命中请求）；bridge 降到 2242 行，上限收紧到 2260 行。
- 拆出 `app/segment_api.js`（当前段读取/写回入口）；bridge 降到 2180 行，上限收紧到 2200 行。
- 拆出 `app/old_editor.js`（旧版活动编辑器、DOM token 提取、旧版读段）；bridge 降到 2049 行，上限收紧到 2070 行。
- 拆出 `app/segment_view.js`（新版 view 查找、token、PUT、写回）；bridge 降到 1877 行，上限收紧到 1900 行。
- 拆出 `app/editor_detect.js`（编辑器类型/版本/edit flags）；bridge 降到 1823 行，上限收紧到 1845 行。
- 拆出 `app/capabilities.js`（能力探测/结构指纹）；bridge 降到 1663 行，上限收紧到 1685 行。
- 拆出 `app/new_rows.js`（新版段列表读取/聚焦/滚动）；bridge 降到 1594 行，上限收紧到 1615 行。
- 拆出 `app/row_focus.js`（expandRows/activateRow/focusSegment）；bridge 降到 1468 行，上限收紧到 1490 行。
- 拆出 `app/old_rows.js`（旧版行缓存/行号/tag 解析）；bridge 降到 1406 行，上限收紧到 1430 行。
- 拆出 `app/page_info.js`（ping/detect/documentStats）；bridge 降到 1377 行，上限收紧到 1400 行。
- 拆出 `app/page_api.js`（readSource/debugState/selectorSnapshot/editorState）；bridge 降到 1339 行，上限收紧到 1360 行。
- 拆出 `app/tags_api.js`（listTags/parseEditorString）；bridge 降到 1322 行，上限收紧到 1345 行。
- 拆出 `app/terms_add.js`（旧版术语添加/条目读取）；bridge 降到 1178 行，上限收紧到 1200 行。
- 拆出 `app/row_list_old.js`（旧版段列表读取）；bridge 降到 1067 行，上限收紧到 1090 行。
- 拆出 `app/filter_workflow.js`（过滤请求工作流）；bridge 降到 1006 行，上限收紧到 1030 行。
- 拆出 `app/new_rows_dom.js`（新版段网格 DOM 读取辅助）；bridge 降到 940 行，上限收紧到 960 行。
- 拆出 `app/page_helpers.js`（页面选择器/基础查询）；bridge 降到 920 行，上限收紧到 940 行。
- 拆出 `app/hits_api.js`（新版命中 API）；bridge 降到 897 行，上限收紧到 920 行。
- 拆出 `app/rows_runtime.js`（行数据/过滤/文档 API 基础运行时）；bridge 降到 815 行，上限收紧到 835 行。
- 拆出 `app/window_background.py`（亚克力背景/浮层尺寸同步）；mainwindow 降到 3679 行，上限收紧到 3700 行。
- 拆出 `app/engine_lifecycle.py`（引擎浮层显示/停放生命周期）；mainwindow 降到 3597 行，上限收紧到 3620 行。
- 拆出 `app/ui_state.py`（轻量 UI 状态持久化）；mainwindow 降到 3575 行，上限收紧到 3600 行。
- 拆出 `app/editor_view.py`（编辑器视图开关/重渲染）；mainwindow 降到 3534 行，上限收紧到 3560 行。
- 拆出 `app/concordance_workflow.py`（语词检索工作流）；mainwindow 降到 3431 行，上限收紧到 3460 行。
- 拆出 `app/tag_insert.py`（Tag 顺序插入/行跳转/命中快捷键）；mainwindow 降到 3365 行，上限收紧到 3390 行。
- 拆出 `app/theme_lifecycle.py`（主题应用/段信息高度同步）；mainwindow 降到 3277 行，上限收紧到 3300 行。
- 拆出 `app/theme_panel.py`（主题面板显隐/主题切换）；mainwindow 降到 3220 行，上限收紧到 3250 行。
- 拆出 `app/settings_panel.py`（设置面板/快捷键浮窗/编辑器偏好）；mainwindow 降到 3119 行，上限收紧到 3140 行。
- 拆出 `app/account_panel.py`（账号浮层/服务器历史）；mainwindow 降到 3038 行，上限收紧到 3060 行。
- 拆出 `app/update_lifecycle.py`（检查更新/提示/跳过版本）；mainwindow 降到 2936 行，上限收紧到 2960 行。
- 拆出 `app/ui_style.py`（全局 QSS）；mainwindow 降到 2901 行，上限收紧到 2930 行。
- 拆出 `app/tag_rules_ui.py`（Tag 规则页显隐/保存）；mainwindow 降到 2862 行，上限收紧到 2890 行。
- 拆出 `app/tab_management.py`（引擎标签页标题/关闭）；mainwindow 降到 2831 行，上限收紧到 2850 行。
- 拆出 `app/capabilities_ui.py`（能力探测结果应用/编辑器 flags）；mainwindow 降到 2699 行，上限收紧到 2720 行。
- 拆出 `app/bridge_events.py`（Qt 侧桥接事件分发）；mainwindow 降到 2539 行，上限收紧到 2560 行。
- 拆出 `app/resource_ports.py`（TM/TB 资源端口）；mainwindow 降到 2482 行，上限收紧到 2500 行。
- 拆出 `app/segment_info_ports.py`（段信息/术语详情端口）；mainwindow 降到 2369 行，上限收紧到 2390 行。
- 拆出 `app/hit_ports.py`（命中渲染/映射/插入）；mainwindow 降到 2170 行，上限收紧到 2190 行。
- 拆出 `app/term_ports.py`（术语编辑/快捷添加端口）；mainwindow 降到 1959 行，上限收紧到 1980 行。
- 拆出 `app/segment_sync_ports.py`（段读取/草稿/后台同步端口）；mainwindow 降到 1780 行，上限收紧到 1800 行。
- 拆出 `app/editor_ports.py`（编辑区装载/保存/写回端口）；mainwindow 降到 1536 行，上限收紧到 1550 行。
- 拆出 `app/runtime_selftest.py`（引擎页/JS/探针/自检生命周期）；mainwindow 降到 1113 行，上限收紧到 1150 行。
- 拆出 `app/window_init.py`（窗口/工具栏/浮层构建）；mainwindow 降到 485 行，上限收紧到 550 行。
- 最终结构：`mainwindow.py` 486 行、`bridge.js` 815 行；全量测试 61/61。

## 1.0.4


### 工程化与发布

- 新增真机冒烟清单 `docs/SMOKE.md` 与发布门禁 `docs/RELEASE_CHECKLIST.md`：不要求提供服务器，只在自己/授权测试环境执行。
- 新增桥接结构 fixture：`tests/fixtures/memoq/new_editor_structure.json`、`old_editor_structure.json`、`tests/test_bridge_html_fixture.js`（合成、脱敏，测试会拒绝 URL/GUID/CJK）。
- PAGE 选择器表外置为 `app/page_rules.json`，由 `bridge.py` 启动时注入；用户可本地替换规则包，不做无签名远程热更新。
- 新增 `docs/BRIDGE_CONTRACT.md`、`CONTRIBUTING.md`、`ROADMAP.md`；README 增加英文摘要、安装包主入口说明与社区入口。
- 新增 `.github/ISSUE_TEMPLATE/bug_report.yml`，要求提交前脱敏。
- 结构上限：mainwindow 5550、bridge 2760；全量测试 61/61。



### 架构

- 新增 `RowRef`（rowNo + rowId）：确认/拒绝等写操作缺少渲染行的 rowId 时直接拒绝，不再按 `rowNo-1` 猜行号。
- 新增 `WritePolicy`：SAVE / CONFIRM / REJECT / STRUCTURAL / COMMENT 五类写意图；跟踪修改、只读、锁定、缺 rowId 在 Coordinator 落地前拦截；结构操作要求二次确认。
- 新版 bridge 增加 `editorState()` 与 `capabilities().document`：把跟踪修改、只读、锁定、作者、schema marks 暴露给 Qt；`writeSegment` 在页面侧再做一次跟踪/只读/行 ID 校验，双保险。
- 拆出 `app/api_client.js`（base/CSRF/Bearer/JSON 请求）与 `app/editor_state.js`（跟踪/只读/锁定/rowRef），由 `bridge.py` 在 bridge.js 之前注入；bridge.js 保留 fallback，旧契约测试仍可单独加载。
- 新增 `tests/test_api_client_state.js`；全量测试 53/53。
- 新版 `capabilities()` 增加 `version`、`endpoints`、`document`、`writePolicy`；端点表供 UI/写策略判断，不依赖 DOM 猜测。
- bridge 增加结构操作 API：`lockRow` / `clearRow` / `splitRow` / `joinRow`，统一显式 rowId、跟踪/只读保护与 `structural-result` 回执；EditorBackend 同步暴露。
- 新版 REST 的 fetch 统一走 `api_client.js`（保留旧版服务与 ping 两处原始 fetch）；新增 `row_status.js` 行状态映射模块。
- 新增结构回归测试 `tests/test_architecture_limits.py`：约束 mainwindow/bridge 行数、禁止新版 REST 手写 fetch、检查新模块已注入与打包；删除未使用的合成确认实验 `newRowActionNative`，bridge 上限收紧到 3680 行。
- 拆出 `app/symbols.js`（memoQ symbols → 文本/token/plainText/tagPlan），bridge 只留薄封装；新增 `tests/test_symbols.js` 与 `tests/_page_source.js` 统一离线注入顺序，bridge 上限进一步收紧到 3600 行。
- 拆出 `app/comments.js`（注释文本 / 锚点范围），新增 `tests/test_comments.js`；bridge 上限收紧到 3580 行。
- 拆出 `app/hits.js`（TM/TB 命中 → Serapi 模型），新增 `tests/test_hits.js`；bridge 上限收紧到 3470 行。
- 拆出 `app/rows_store.js`（rows 缓存状态 / 单行映射 / 列表投影），新增 `tests/test_rows_store.js`；bridge 上限收紧到 3430 行。
- 拆出 `app/row_navigation.py`（下一未锁定行 / 快速跳行判断），新增 `tests/test_row_navigation.py`；mainwindow 只保留 Qt 编排。
- 拆出 `app/row_actions.py`（确认/拒绝前置条件、超时保护），新增 `tests/test_row_actions.py`；确认与拒绝共用同一套忙碌/行变/文档变判断。
- 拆出 `app/row_workflow.py`：确认/拒绝的完整工作流（回执、超时释放、段列表刷新/跳转）从 mainwindow 移入 mixin；mainwindow 上限收紧到 6200 行。
- 继续把 `_jump_to_row` / `_row_is_cached` / `_refresh_row_cache` / `_on_row_write_result` / `_on_row_action` 移入 `RowWorkflowMixin`；mainwindow 降到 6060 行，上限收紧到 6100 行。
- 拆出 `app/rows_api.js`（rows 分页 / 跳窗 / 单行刷新的网络层，依赖由 bridge 注入）；bridge 降到 3266 行，上限收紧到 3300 行。
- 拆出 `app/filter_api.js`（过滤状态 / filterSet / POST）与 `app/legacy_api.js`（旧版 /memoqweb/api 调用）；bridge 降到 3212 行，上限收紧到 3230 行。
- 拆出 `app/terms_model.js`（术语 MetaInfo / 语言 / 示例映射）；拆出 `app/read_workflow.py`（读取/装载、草稿保护、确认后兜底读取）。bridge 降到 3063 行、mainwindow 降到 5996 行，上限收紧到 3080 / 6000。
- 拆出 `app/terms_api.js`（TB 列表 / 空模板 / 快捷添加的服务编排），网络与推送由 bridge 注入；bridge 降到 2958 行，上限收紧到 2980 行。
- 把 `_activate_row_now`（激活/装载、超时重试、失败清理）移入 `ReadWorkflowMixin`，`termContextReq` 移入 `terms_api`；mainwindow 降到 5894 行、bridge 降到 2937 行，上限收紧到 5920 / 2960。
- `termDetailReq` 的详情编排移入 `terms_api`；bridge 降到 2894 行，上限收紧到 2920 行。
- `termEditReq` 的编辑编排移入 `terms_api`；bridge 降到 2818 行，上限收紧到 2840 行。
- `termQuickAddReq` 快捷添加编排移入 `terms_api`；bridge 降到 2758 行，上限收紧到 2780 行。
- 文档统计 / 段列表刷新 / 过滤栏 UI 工作流移入 `StatsFilterWorkflowMixin`；mainwindow 降到 5660 行，上限收紧到 5700 行。
- 段选择/表头/状态过滤/可见性等 UI 流程继续移入 `StatsFilterWorkflowMixin`；mainwindow 降到 5512 行，上限收紧到 5550 行。
- 新增桥接选择器契约测试 `tests/test_bridge_contract.js` + `tests/fixtures/bridge_selectors.json`：PAGE 表漂移必须显式更新 fixture。

### 兼容性

- 环境要求改为「Python 3.14+、PyQt6/PyQt6-WebEngine/PyQt6-Fluent-Widgets 不低于当前版本」，`requirements.txt` 由 `==` 改为 `>=`；启动脚本自动选择 >=3.14 的解释器，CI 构建同步使用 3.14。
- 启动时检查 Python/PyQt6 下限，不满足时给出明确提示而不是在导入阶段崩溃；3.14 与 3.15 均通过全量离线测试。

### 优化

- 确认/拒绝继续走 memoQ 行接口（显式 rowId）；真机验证新版页面不响应 JS 合成的 Ctrl/Shift+Enter，因此不采用合成快捷键。
- 删除 Serapi 的「确认后跳转」设置与 `jump_mode` 配置：确认后统一用快速路径到下一行（不再有 follow/上一行/停留选项）。
- 确认链去重：新版不再跑旧版的 450/700/1800/3500ms 定时器；写回响应直接补段列表缓存；一次未编辑确认的 `/rows` 请求从 6 个降到 1 个以内。
- 长跳转改成「先滚编辑器、列表窗口并行补」：不再先拉 100 行再等 500ms；冷跳约 720ms（memoQ 自身行挂载下限），热跳约 40ms。
- 段列表换缓存窗改为按 rowNo 键控增删改，不再整表 reset；选区与滚动位置不再被后台同步拉回。
- 同一切行的 TM 命中 / 段注释请求按行去重，2 秒内不重复发。
- 新版加载更多不再固定等 900ms，由 `rows-updated` 驱动。
- 新版 `listRows` 不再被 60ms 能力探测门禁卡住；失败 3 秒后允许重试。

### 修复

- 点击「Tag 规则」图标闪退：新版 tag 的 `attrs` 是 dict，`TagRuleEditor.set_tokens` 把它放进 set 去重时抛 `TypeError: unhashable type: 'dict'`，PyQt6 在槽函数里直接终止进程。改为先把 attrs 序列化成可哈希键；补 dict attrs / 重复 tag 的回归测试。
- 确认后跳转补齐「跳过锁定行」：HTTP 确认不会触发 memoQ 原生跳行，Serapi 用段表缓存里的 `locked` 直接跳到下一个未锁定行；连续锁定行在缓存窗内时会一并跳过。
- 换缓存窗时 `set_rows` 绕过 8 秒权威状态：刚确认/刚写回的状态或译文会先回跳一次。现在所有模型入口共用权威覆盖，换文档时清空权威值。
- 写回推送带完整译文，避免 60 字预览截断被当成全文写进权威缓存。

## 1.0.3

### 新增

- 新版过滤栏支持「正则」模式：勾选后可搜索 `-`、`/` 等符号（特殊字符按正则语法输入），开关状态会记住；旧版编辑器禁用该选项。
- 新版接入 memoQ 原生查找替换：工具栏放大镜按钮或 `Ctrl+H` 会打开引擎浮层并调出 memoQ 自己的查找/替换面板，复用其正则、区分大小写、替换全部等能力。
- 新版打开文档时，memoQ 自动选中的“上次编辑行”会让左侧缓存窗和列表一起跟过去；跨缓存窗时自动调用行跳转接口换窗，和手动行号跳转共用同一套逻辑。
- 顶栏与编辑区功能按钮改为图标 + 悬停文字：引擎/账号/主题/设置/快捷键/Tag 规则、段信息/过滤/查找替换、语词检索检索按钮；有注释时段信息图标/提示会同步变化。

### 优化

- 中间原文/译文编辑框可读性（译员反馈）：字号 13→16、行距 1.7、段间距 6；行视觉可在设置中切换：
  - **B+ · 细分隔线（默认）**：连续段落 + 细分隔线，分隔线在行尾下方留出空隙，不再贴字；
  - **C · 一行一格**：每行独立大格子 + 当前行高亮，适合喜欢强行界的人。
- 左栏段列表行高 32→42、字号与竖向留白加大，长文本更容易扫读。
- 启动提速：能力探测改为 bridge-ready 后立即探测（失败短间隔重试，能力齐全后取消后续探测）；首屏段列表从固定等待 1.5 秒改为立即读取 + 900ms 兜底；字数统计重试延后；首次段列表就绪前不提前自动收起引擎，页面保持可见以尽快完成渲染。
- 启动/首屏段列表增加耗时日志，便于后续继续量化优化。

### 修复

- **Ctrl+Enter 写完立即确认不可靠**：新版写回改为先 `PUT /rows/<rowId>` 把译文落库（等待服务端返回），再发 HTTP 确认；修掉“memoQ 已显示译文但状态仍白色、再按一次才有时成功”的问题。写回响应会立即更新左栏译文预览，旧缓存快照也不会把刚写入的内容清空。
- 新版确认/拒绝后左侧行状态概率性不更新（HTTP 返回 `mappedStatus` 立即落表 + 8 秒权威状态保护）。

## 1.0.1

### 新增

- 新版 Ctrl+K 语词检索接通新版 concordance 接口，结果列表与详情正常显示。

### 修复

- 新版语词检索不再提示“仅旧版支持”。
- 语词检索详情区原文/译文高亮查询词。
- 确认/拒绝后左侧状态不更新、需要再按一次才正常的问题。

## 1.0.0

- 首个公开发布版本：新版编辑器段列表/当前段读写/TM 命中/过滤/TB 术语编辑、Ctrl+Q 快捷添加术语、确认/拒绝 HTTP 行接口、字数统计、原文复制、快捷键面板等。
