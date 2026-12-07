# 未发版变更

> 基线：`v2.2.3` / `0e1727e`
> 最后更新：2026-12-07
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 切换文档：任务/行窗口缓存、bridge-ready 事件、preloaded 透传、两阶段渲染。
- 设置文案：TM 插入方式（TB 始终光标/选区插入）。
- 分界线拖动同步 target overlay。
- 段列表移动时减少高亮二次绘制。
- 慢网确认保持 pending，避免“确认未生效”与状态跳动。
- F9 忽略行尾 caret-helper BR，并按可见 Tag 去重。
- 空译文首行退格保持 target 字号/结构；F9 写回复用 canonical source Tag symbol；已写坏的 `.rxt` 目标 Tag 按源 Tag 修复显示。
- Tag canonical schema + 单一 QA 身份；跨行选区 Tag 显式高亮；删除选区后光标保留在起点。
- Tag DOM 改 data-tag-id registry；统一 DOM 结构边界；写回后 Tag canonical key 验真。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| 待发版 | perf | 切换文档缓存/事件驱动/两阶段渲染 | 待提交 | lead | E197 待验 |
| 待发版 | fix | 设置改为“TM 插入方式”，明确 TB 始终光标插入 | 待提交 | lead | E198 待验 |
| 待发版 | fix | 拖动分界线同步 target overlay | 待提交 | lead | E199 待验 |
| 待发版 | fix | 段列表移动时减少高亮二次绘制 | 待提交 | lead | E200 待验 |
| 待发版 | fix | 慢网确认保持 pending，避免确认未生效/状态跳动 | 待提交 | lead | E201 待验 |
| 待发版 | fix | F9 忽略 caret-helper BR，并按可见 Tag 去重 | 待提交 | lead | E202 待验 |
| 待发版 | fix | 空译文首行退格保持 target 字号/结构 | 待提交 | lead | E203 待验 |
| 待发版 | fix | F9 写回复用 canonical source Tag symbol | 待提交 | lead | E204 待验 |
| 待发版 | fix | 已坏的 `.rxt` 目标 Tag 用源 Tag 身份修复显示 | 待提交 | lead | E205 待验 |
| 待发版 | refactor | Tag canonical schema + 单一 QA 身份 | 待提交 | lead | E206 待验 |
| 待发版 | fix | 跨行选区 Tag 显式高亮；删除选区保持光标位置 | 待提交 | lead | E207 待验 |
| 待发版 | refactor | data-tag-id、统一 DOM 边界、写回 Tag 验真 | 待提交 | lead | E208 待验 |
| 待发版 | refactor | 抽取 tag-core/async-core，收敛 QA 代际 | 待提交 | lead | E209 |
| 待发版 | refactor | 抽取 row/editor-dom/persistence 核心与草稿 schema | 待提交 | lead | E210 |
| 待发版 | refactor | 抽取 cache/error 核心，hits 接入 generation gate | 待提交 | lead | E211 |
| 待发版 | refactor | 单一 UI/segments store；detail/context gate | 待提交 | lead | E212 |
| 待发版 | refactor | 全面退役旧编辑器适配 | 待提交 | lead | E213 |
| 待发版 | refactor | hits 派生状态入 store；CI 契约合并 | 待提交 | lead | E214 |
| 待发版 | refactor | Tag rules schema v2；历史 Release 归档 | 待提交 | lead | E215 |
| 待发版 | refactor | sidecar config schema v2 | 待提交 | lead | E216 |
| 待发版 | refactor | 只读 selector；测试/发布检查去重 | 待提交 | lead | E217 |
| 待发版 | fix | 锁定行只读、Tag 复制、store 默认值、IME 标点 | 待提交 | lead | E218 |
| 待发版 | chore | 架构宪法、ADR、CONTEXT_STATE、check-arch、CODEOWNERS | 待提交 | lead | E219 |
| 待发版 | refactor | clipboard-core 抽取；source Tag 鼠标选区修复 | 待提交 | lead | E220 |
| 待发版 | refactor | bridge manifest 全量依赖/顺序校验 | 待提交 | lead | E221 |
| 待发版 | refactor | hits-core 抽取（hit identity/stats） | 待提交 | lead | E222 |
| 待发版 | docs | ADR-0005 bridge bundle 方案 | 待提交 | lead | E224 |
| 待发版 | refactor | hits-view 行渲染/协调抽取 | 待提交 | lead | E225 |
| 待发版 | refactor | filter-view 摘要/条件编辑器抽取 | 待提交 | lead | E226 |
| 待发版 | refactor | qa-view 列表渲染抽取 | 待提交 | lead | E227 |
| 待发版 | refactor | bridge runtime registry（define/require/start） | 待提交 | lead | E228 |
| 待发版 | refactor | qa-focus 高亮/跳转抽取 | 待提交 | lead | E229 |
| 待发版 | refactor | term-editor 对话框/事件抽取 | 待提交 | lead | E230 |
| 待发版 | refactor | term-highlight 高亮引擎抽取 | 待提交 | lead | E231 |
| 待发版 | refactor | similar-view 抽屉渲染抽取 | 待提交 | lead | E232 |
| 待发版 | refactor | settings-view 配置回显抽取 | 待提交 | lead | E233 |
| 待发版 | refactor | confirm-dialog 确认弹窗抽取 | 待提交 | lead | E234 |
| 待发版 | refactor | editor-insert 纯文本插入抽取（P0） | 待提交 | lead | E235 |
| 待发版 | refactor | editor-insert HTML/Tag 插入抽取（P0） | 待提交 | lead | E236 |
| 待发版 | refactor | editor-insert token fragment 插入（P0） | 待提交 | lead | E237 |
| 待发版 | refactor | f9-insert 缺失 Tag 插入抽取（P0） | 待提交 | lead | E238 |
| 待发版 | refactor | hit-insert 命中插入抽取（P0） | 待提交 | lead | E239 |
| 待发版 | refactor | editor-insert 换行插入抽取（P0） | 待提交 | lead | E240 |
| 待发版 | refactor | bridge comments 模块化导出（registry boundary） | 待提交 | lead | E241 |
| 待发版 | refactor | bridge tag_identity registry 导出 | 待提交 | lead | E242 |
| 待发版 | docs | 模块化交接快照（状态/剩余步骤/恢复命令） | 待提交 | lead | E243 |
| 待发版 | refactor | editor-input 输入归一化抽取（P0） | 待提交 | lead | E244 |
| 待发版 | docs | 模块化交接快照更新（#45/#46） | 待提交 | lead | E245 |
| 待发版 | refactor | editor action/shortcut dispatch 抽离 | 8e3c0d8 | lead | E246（纯重构，无新增真机项） |
| 待发版 | refactor | bridge symbols 通过 registry 显式导出 | dfa0e57 | lead | E247（纯重构） |
| 待发版 | refactor | bridge lint 通过 registry 显式导出 | 62d71db | lead | E248（纯重构） |
| 待发版 | refactor | bridge terms_model 通过 registry 显式导出 | 3fea53e | lead | E249（纯重构） |
| 待发版 | refactor | bridge editor_state 通过 registry 显式导出 | 0487f19 | lead | E250（纯重构） |
| 待发版 | refactor | bridge row_status 通过 registry 显式导出 | 4f4a307 | lead | E251（纯重构） |
| 待发版 | refactor | onboarding tour 状态/定位/回放抽取 | 29b1b51 | lead | E252（纯重构，86/86） |
| 待发版 | refactor | update center 检查/弹层/下载状态抽取 | 5126613 | lead | E253（纯重构，87/87） |
| 待发版 | refactor | personal assets core 存储/导入导出抽取 | d6e9839 | lead | E254（纯重构，88/88） |
| 待发版 | refactor | personal asset capture 弹窗抽取 | 33cf6c5 | lead | E255（纯重构，89/89） |
| 待发版 | refactor | personal assets panel 历史/导入导出/列表抽取 | 89f9876 | lead | E256（纯重构，90/90） |
| 待发版 | refactor | settings 字数限制/紧凑浮层抽取 | 984bc51 | lead | E257（纯重构，91/91） |
| 待发版 | refactor | font settings / script split 抽取 | 262fe73 | lead | E258（纯重构，92/92） |
| 待发版 | refactor | window background 持久化/亮度/玻璃层抽取 | c73927e | lead | E259（纯重构，93/93） |
| 待发版 | refactor | jump dialog / Engine 跳行抽取 | 22d06cb | lead | E260（纯重构，94/94） |
| 待发版 | refactor | settings 分区导航/事件绑定抽取 | c4ac3ea | lead | E261（纯重构，95/95） |
| 待发版 | refactor | bridge editor_detect 显式导出 | f053e61 | lead | E262（边界收敛，95/95） |
| 待发版 | refactor | bridge row_fetch 显式导出 | 41f8864 | lead | E263（边界收敛，95/95） |
| 待发版 | refactor | bridge legacy_api/page_helpers 显式导出 | a46cbce | lead | E264（边界收敛，95/95） |
| 待发版 | refactor | bridge factory 模块显式导出 | 68fee7d | lead | E265（边界收敛，95/95） |
| 待发版 | refactor | bridge row/hit/term factory 显式导出 | 3decd62 | lead | E266（边界收敛，95/95） |
| 待发版 | refactor | bridge 非入口模块显式导出完成 | 6fd1cf5 | lead | E267（边界收敛，95/95） |
| 待发版 | refactor | bridge 预构建 bundle 注入 | 6a89fc0 | lead | E268（构建边界，96/96） |
| 待发版 | refactor | Tag rules editor 构建器/建议/保存抽取 | 6aafc41 | lead | E269（纯重构，97/97） |
| 待发版 | build | 发布包仅带预构建 bridge bundle | 5c5976f | lead | E270（构建边界，97/97） |
| 待发版 | refactor | similar 浮动面板几何/拖拽/持久化抽取 | 8b1f279 | lead | E271（纯重构，98/98） |
| 待发版 | refactor | overlay 事件绑定抽取 | 102443b | lead | E272（纯重构，99/99） |
| 待发版 | refactor | home/welcome 视图抽取 | 73d62ef | lead | E273（纯重构，100/100） |
| 待发版 | refactor | concordance 视图抽取 | c400636 | lead | E274（纯重构，101/101） |
| 待发版 | refactor | punctuation core 标点/引号抽取 | 81926f7 | lead | E275（纯重构，102/102） |
| 待发版 | refactor | punctuation view 渲染/偏好/提示抽取 | 7e5649c | lead | E276（纯重构，103/103） |
| 待发版 | refactor | 在线任务选择视图抽取 | 92cec5c | lead | E277（纯重构，104/104） |
| 待发版 | refactor | target 光标测量/跨行导航抽取 | 2b526a3 | lead | E278（纯重构，105/105） |
| 待发版 | refactor | target 行合并/删除/撤销抽取 | cb887c1 | lead | E279（纯重构，106/106） |
| 待发版 | refactor | 文档切换/草稿选择流程抽取 | 6cd8742 | lead | E280（纯重构，107/107） |
| 待发版 | refactor | 分栏拖拽/比例持久化抽取 | ebba0c8 | lead | E281（纯重构，108/108） |
| 待发版 | refactor | Engine 事件路由抽取 | ce60ee8 | lead | E282（纯重构，109/109） |
| 待发版 | refactor | 主题/UI 配置应用抽取 | 3ba0a3c | lead | E283（纯重构，110/110） |
| 待发版 | refactor | 快捷术语/Engine 自动关闭偏好抽取 | 71d1d89 | lead | E284（纯重构，111/111） |
| 待发版 | refactor | 原生状态过滤/回退扫描抽取 | 1a8ac03 | lead | E285（纯重构，112/112） |
| 待发版 | refactor | 命中右键菜单/术语操作抽取 | 8e64aef | lead | E287（纯重构，113/113） |
| 待发版 | refactor | 全文过滤主链抽取 | 2b67011 | lead | E288（纯重构，114/114） |
| 待发版 | refactor | 段详情读取/缓存/预取抽取 | 974f884 | lead | E289（纯重构，115/115） |
| 待发版 | refactor | 状态校验/批量刷新抽取 | b30818d | lead | E290（纯重构，115/115） |
| 待发版 | refactor | 页面元数据/虚拟块加载抽取 | 4d2dddb | lead | E291（纯重构，115/115） |
| 待发版 | refactor | bridge 首个 ESM 源模块 + 构建转换 | 6ce3781 | lead | E292（纯重构，115/115） |
| 待发版 | refactor | bridge tag_identity ESM 源 | 79f9c95 | lead | E293（纯重构，115/115） |
| 待发版 | refactor | bridge symbols ESM 源 | 31039c9 | lead | E294（纯重构，115/115） |
| 待发版 | refactor | bridge row_status ESM 源 | 9104ea0 | lead | E295（纯重构，115/115） |
| 待发版 | refactor | bridge editor_state ESM 源 | 47af6bf | lead | E296（纯重构，115/115） |
| 待发版 | refactor | bridge lint ESM 源 | d128ae1 | lead | E297（纯重构，115/115） |
| 待发版 | refactor | bridge terms_model ESM 源 | 04b9560 | lead | E298（纯重构，115/115） |
| 待发版 | refactor | bridge rows_store ESM 源 | b29b898 | lead | E299（纯重构，115/115） |
| 待发版 | refactor | bridge hits ESM 源 | 719435f | lead | E300（纯重构，115/115） |
| 待发版 | refactor | bridge api_client ESM 源 | 8cc209c | lead | E301（纯重构，115/115） |
| 待发版 | refactor | bridge page_info ESM 源 | d206ac0 | lead | E302（纯重构，115/115） |
| 待发版 | refactor | bridge page_api ESM 源 | 5b49ae5 | lead | E303（纯重构，115/115） |
| 待发版 | refactor | bridge tags_api ESM 源 | 613de6e | lead | E304（纯重构，115/115） |
| 待发版 | refactor | bridge tm_hits ESM 源 | aafe785 | lead | E305（纯重构，115/115） |
| 待发版 | refactor | bridge concordance_api ESM 源 | 87f6387 | lead | E306（纯重构，115/115） |
| 待发版 | refactor | bridge row_focus ESM 源 | 7341c8c | lead | E307（纯重构，115/115） |
| 待发版 | refactor | bridge row_ops ESM 源 | e8e9a59 | lead | E308（纯重构，115/115） |
| 待发版 | refactor | bridge segment_api ESM 源 | 21eb921 | lead | E309（纯重构，115/115） |
| 待发版 | refactor | bridge segment_view ESM 源 | 82d4f2b | lead | E310（纯重构，115/115） |
| 待发版 | refactor | bridge segment_info ESM 源 | 43c9a72 | lead | E311（纯重构，115/115） |
| 待发版 | refactor | bridge terms_api ESM 源 | 0ccf2cc | lead | E312（纯重构，115/115） |
| 待发版 | refactor | bridge new_rows ESM 源 | 61b4617 | lead | E313（纯重构，115/115） |
| 待发版 | refactor | bridge capabilities ESM 源 | c884772 | lead | E314（纯重构，115/115） |
| 待发版 | refactor | bridge filter_workflow ESM 源 | 5d1f0fb | lead | E315（纯重构，115/115） |
| 待发版 | refactor | bridge legacy_api ESM 源 | 83b8a70 | lead | E316（纯重构，115/115） |
| 待发版 | refactor | bridge row_fetch ESM 源 | 338f26d | lead | E317（纯重构，115/115） |
| 待发版 | refactor | bridge task_list_api ESM 源 | c2ef8ae | lead | E318（纯重构，115/115） |
| 待发版 | refactor | bridge editor_detect ESM 源 | 25f1e0c | lead | E319（纯重构，115/115） |
| 待发版 | refactor | bridge page_helpers ESM 源 | c4c57c1 | lead | E320（纯重构，115/115） |
| 待发版 | refactor | bridge new_rows_dom ESM 源 | 10c9569 | lead | E321（纯重构，115/115） |
| 待发版 | refactor | bridge filter_api ESM 源 | af4d783 | lead | E322（纯重构，115/115） |
| 待发版 | refactor | bridge hits_api ESM 源 | 4d0430c | lead | E323（纯重构，115/115） |
| 待发版 | refactor | bridge terms_add ESM 源 | 6188862 | lead | E324（纯重构，115/115） |
| 待发版 | refactor | bridge rows_runtime ESM 源 | 9398f3c | lead | E325（纯重构，115/115） |
| 待发版 | refactor | bridge preview_context ESM 源 | 29f13a3 | lead | E326（纯重构，115/115） |
| 待发版 | refactor | bridge rows_api ESM 源 | aded19a | lead | E327（纯重构，115/115） |
| 待发版 | refactor | bridge i18n ESM 源（非入口 37/37） | 4a3a8a8 | lead | E328（纯重构，115/115） |
| 待发版 | refactor | bridge 入口 ESM 源（38/38） | 4f07be1 | lead | E329（纯重构，115/115） |
| 待发版 | refactor | 移除运行时 bridge 拼接 | 34e592f | lead | E330（纯重构，115/115） |
| 待发版 | refactor | bridge 入口 registry-only 查找 | cec533d | lead | E331（纯重构，115/115） |
| 待发版 | refactor | 移除模块间 window.__md* API 查找 | 2d6832c | lead | E332（纯重构，115/115） |
| 待发版 | refactor | 生产 bundle 只暴露入口 API | 7b5c319 | lead | E333（纯重构，115/115） |
| 待发版 | refactor | workspace-contract 静态断言迁移 | 0bd926d | lead | E334（纯重构，115/115） |
| 待发版 | refactor | workspace-contract preview/term 去静态化 | 62dee64 | lead | E335（纯重构，115/115） |
| 待发版 | refactor | workspace-contract similar/settings 去静态化 | 9e0a441 | lead | E337（纯重构，115/115） |
| 待发版 | refactor | splitter 几何行为测试替换源码断言 | a20d433 | lead | E338（纯重构，115/115） |
| 待发版 | fix | 修复 target-edit 行合并未定义 state 回归 | a8e0c49 | lead | E339（test_target_edit，115/115） |
| 待发版 | refactor | target-caret 几何行为测试迁移 | 24b5dd6 | lead | E340（纯重构，115/115） |
| 待发版 | fix | targetCaretController 未声明修复 | 2e1f9ad | lead | E342（test_target_caret，115/115；真机已复测） |
| 待发版 | docs | 真机 E224 部分结果与开放问题 | 待提交 | lead | E343（E224 未通过；Enter+Tag 写回待处理） |
| 待发版 | docs | Enter+Tag 写回干净复现与根因归档 | 待提交 | lead | E344（E224 未通过，修复待批准） |
| 待发版 | fix | Enter+Tag 写回：换行占位与源 Tag attrs 修复 | ae2029b | lead | E345（test_tag_core，115/115；真机 E224 PASS） |
| 待发版 | fix | 表单焦点不再被正文快捷键吞掉 | 0bfcdba | lead | E346（editor-dom/editor-actions；真机 E225） |
| 待发版 | fix | 设置面板实时回显 | 0bfcdba | lead | E347（settings-view；真机 E225） |
| 待发版 | fix | 跳转超过文档总段数被拒绝 | 0bfcdba | lead | E348（jump-dialog；真机 E225） |
| 待发版 | fix | 虚拟行不再进入状态 rowId 查询 | 183a4eb | lead | E349（row-core；真机 perf E226） |
| 待发版 | fix | Ctrl+Shift+S 复制原文携带 Tag | 4a6ae02 | lead | E350（test_run_lines；真机 E226） |
| 待发版 | fix | Tag undo 显示回退 | 4a6ae02 | lead | E351（test_tag_core；真机 E226） |
| 待发版 | docs | Round 50 模块化收尾状态归档 | 待提交 | lead | E341（离线 115/115；P0 E224 待真机） |
| 待发版 | docs | 模块化 P0 检查点归档（待真机 E224） | 待提交 | lead | E336（离线 115/115） |
| 待发版 | docs | 模块化收尾 P0 回归清单 E224 | 待提交 | lead | E286（待真机，112/112） |
| 待发版 | docs | PR 范围/最小验证/协作规范 | 待提交 | lead | 无（docs-only） |
| 待发版 | chore | 清理已废弃启动脚本/探针/未引用 fixture | 待提交 | lead | 无（repo cleanup） |
| 待发版 | docs | 最新 main 合并状态 + E1–E223 历史冒烟 PASS/PARTIAL/SKIP 记录 | 待提交 | lead | 离线 115/115；E11–E83 归档 SKIP |
| 待发版 | docs | 删除退役旧版 E11–E83 冒烟归档 | 待提交 | lead | 无（docs cleanup） |
| 待发版 | fix | 更新弹窗按检查结果切换显示并清理旧状态 | 6a90add | guanwei | tests/test_update_overlay.js；SMOKE E246 |
| 待发版 | fix | bridge readSegment 未挂载行不再返回活动行 | 89d2c1f | guanwei | electron/tests/bridge-contract.js |
| 待发版 | docs | 模块治理规范 + PR 模板/AGENTS/协作规范模块维度 | 待提交 | lead | 无（规范） |
| 待发版 | docs | 建立高风险模块 owner 表与 CODEOWNERS 路径 | 待提交 | lead | 无（规范/守卫索引） |
| 待发版 | test | 模块契约守卫 + app.js 组合根预算 | 待提交 | lead | tests/test_module_contract.py；116/116 + contracts |
| 待发版 | docs | CSS 模块分段 + 字体/字号审计清单 + style guard | 待提交 | lead | tests/test_style_modules.py；审计 329 条声明 |
| 待发版 | docs | 同步 CONTEXT_STATE / 模块化交接到当前 main 与模块治理状态 | 待提交 | lead | 无（文档同步） |

## 详细记录

### refactor: target-caret 几何行为测试迁移（24b5dd6）

- 改了什么：`test_target_caret.js` 新增 visual-line 分组、可视行 rect、视口点偏移行为断言；workspace-contract 删除对应 targetCaret 源码字符串条件（1157 → 1155）。
- 边界：仅测试守卫迁移，无运行时代码变化。
- 守卫：`test_target_caret.js`、10 contracts。
- 真机：方向键跨行导航仍按 P0/SMOKE E224 复测。


### fix: target-edit 行合并 state 回归（a8e0c49）

- 改了什么：`mergeTargetLineIntoPrevious` 仍引用抽取前的 `state.currentLine`，运行到行合并时会抛 `ReferenceError`；改为 `deps.getState().currentLine`。
- 守卫：`test_target_edit.js` 新增行合并、跨行删除 caret 恢复、undo 行为断言；workspace-contract 删除 targetEdit 源码字符串断言（1163 → 1157）。
- 真机：行合并/Backspace 仍属 P0 编辑路径，按 `docs/SMOKE.md` E224 复测。


### refactor: splitter 行为测试替换源码断言（a20d433）

- 改了什么：`test_workspace_splitter.js` 增加 init、ResizeObserver、pointer drag、pointerup 重测和几何回调断言；workspace-contract 删除 splitter 模块源码字符串条件，保留 app 侧接线断言。
- 边界：仅测试守卫迁移，无运行时代码变化。
- 守卫：`test_workspace_splitter.js`、workspace contract、10 contracts。
- 真机：拖拽/分栏几何仍按 P0/SMOKE E224 复测。


### refactor: workspace-contract similar/settings 去静态化（9e0a441）

- 改了什么：删除 similar-patterns 源码关键字断言与 settings 源码持久化断言；`test_similar_patterns.js` 覆盖 signature 行为，`test_settings_actions.js` 新增“重开设置恢复上次分区”行为断言。
- 边界：仅测试守卫迁移；workspace-contract 1170 → 1163 行。
- 守卫：`test_similar_patterns.js`、`test_settings_actions.js`、10 contracts。
- 真机：无新增真机项；P0 仍按 E224。


### refactor: workspace-contract preview/term 去静态化（62dee64）

- 改了什么：删除 preview parser 的 `files.map/files.length/files[0]` 源码断言，以及术语重复提示、`/entries/create`、Example 字段的源码字符串断言；改由 `test_preview_context.js`、`test_term_duplicate.js`、`test_new_term_edit.js`、`test_term_quick_add_new.js` 覆盖。
- 边界：仅测试守卫迁移，无运行时代码变化；workspace-contract 1,184 → 1,170 行。
- 守卫：上述 4 个行为测试 + 10 contracts。
- 真机：无新增真机项；P0 仍按 E224。


### refactor: workspace-contract 去静态化（0bd926d）

- 改了什么：移除 lint 术语匹配、row observer/refresh、tag identity、direct-write fallback 的源码字符串断言；在 `test_row_status.js` 新增 MutationObserver 行为测试（属性/文本节点命中 row、非 row 文本忽略）。
- 边界：既有行为测试承担覆盖；contract 行数 1200 → 1184。
- 守卫：`test_row_status.js`、`test_lint.js`、`test_row_refresh.js`、`test_tag_identity.js`、`test_direct_write.js`、10 contracts。
- 真机：无新增真机项；P0 仍按 E224。


### refactor: production bundle entry-only surface（7b5c319）

- 改了什么：`bridge-inject` 在模块 factory 返回后把 `window.__md*` 兼容全局捕获到 registry 并删除；生产 bundle 只保留入口 `window.__md.api`/内部 `window.__md` 状态。
- 边界：模块源码仍写兼容全局，供经典离线测试直接加载；生产 bundle 不再暴露。bridge 启动顺序、API 行为不变。
- 守卫：`test_bridge_bundle.js` 断言 `__mdComments/__mdSymbols/__mdLint/__mdRowsStore/__mdFilter/serapiT` 不存在、`window.__md.api` 存在；10 contracts。
- 真机：bridge 启动与入口 API 仍按 P0/SMOKE E224 复测。


### refactor: remove bridge module global API lookups（2d6832c）

- 改了什么：`hits.js`、`hits_api.js`、`page_helpers.js`、`rows_runtime.js` 通过 `__serapiBridge.require` 解析依赖，不再 `|| window.__md*` 回退；经典测试 harness 使用显式 registry/export shim。
- 边界：模块仍写入 `window.__md*` 兼容全局，测试可读取；没有读取其他模块全局 API。
- 守卫：`tests/test_bridge_build.js` 禁止四个模块回退全局、`test_hits.js`/`test_hits_prefetch.js` 使用 shim、10 contracts。
- 真机：命中/页面选择器/rows runtime 仍按 P0/SMOKE E224 复测。


### refactor: bridge entry registry-only lookups（cec533d）

- 改了什么：`bridge.js` 的模块查找全部改为 `window.__serapiBridge.require(id)`，删除 `|| window.__md*` 回退；测试用 `_page_source` 提供 registry shim。
- 边界：模块仍设置 `window.__md*` 兼容全局，但入口不再读取；bridge 启动/API 行为不变。
- 守卫：`tests/test_bridge_build.js`（禁止入口回退全局）、`test_bridge_bundle.js`、`test_bridge_contract.js`、10 contracts。
- 真机：bridge 启动与页面 API 仍按 P0/SMOKE E224 复测。


### refactor: remove runtime bridge splice（34e592f）

- 改了什么：`main.js` 只读取预构建 `bridge/bundle.js`，缺失时明确要求运行 `npm run build:bridge`；`jsLiteral` 移到 `bridge-esm.js`，main 不再 import `bridge-inject`/`buildBundle`。
- 边界：注入内容、i18n 前缀、bridge-ready 和 `window.__md` API 不变；打包仍由 `prepare-app-build.cjs` 生成 bundle。
- 守卫：`tests/test_bridge_build.js`（断言 main 不再调用 `buildBundle`）、`test_bridge_bundle.js`、10 contracts。
- 真机：启动注入与 bridge-ready 仍按 P0/SMOKE E224 复测。


### refactor: bridge entry ESM（4f07be1）

- 改了什么：`bridge/bridge.js` 由 IIFE 改为 `export function startBridge()` + 末尾 `startBridge()`；bridge 38/38 模块均为 ESM 源。
- 边界：构建仍输出单经典脚本，registry 启动与 `window.__md` API 不变；`window.__md*` 兼容层尚未移除，运行时拼接仍在。
- 守卫：`test_bridge_bundle.js`、`test_bridge_contract.js`、`test_capabilities.js`、`test_bridge_graph.py`、`syntax-contract.js`。
- 真机：bridge 启动与页面 API 仍按 P0/SMOKE E224 复测。


### refactor: bridge i18n ESM（4a3a8a8）

- 改了什么：`bridge/i18n.js` 改为 `export function serapiT`，保留 `window.serapiT`；至此 37/37 非入口 bridge 模块均为 ESM 源。
- 边界：catalog lookup/占位符格式化/缺失告警行为不变；bridge 仍由构建转经典脚本。
- 守卫：`test_bridge_bundle.js`、`electron/tests/i18n-contract.js`、`test_bridge_graph.py`、`syntax-contract.js`。
- 真机：i18n 文案仍按 P0/SMOKE E224 复测。


### refactor: bridge preview_context / rows_api ESM（29f13a3 / aded19a）

- 改了什么：`bridge/preview_context.js`、`bridge/rows_api.js` 改为 `export` 源，保留 `window.__mdPreviewContext` / `window.__mdRowsApi` 兼容。
- 边界：preview meta/comment 解析与 rows 分页/跳转/刷新/状态/扫描行为不变；bridge 仍由构建转经典脚本。
- 守卫：`test_preview_context.js`、`test_rows_scan.js`、`test_rows_meta_api.js`、`test_row_refresh.js`、`test_row_statuses_api.js`、`test_bridge_bundle.js`。
- 真机：preview 上下文与 rows 分页仍按 P0/SMOKE E224 复测。


### refactor: bridge terms_add / rows_runtime ESM（6188862 / 9398f3c）

- 改了什么：`bridge/terms_add.js`、`bridge/rows_runtime.js` 改为 `export` 源，保留 `window.__mdTermsAdd` / `window.__mdRowsRuntime` 兼容。
- 边界：旧版术语添加/条目读取与 rows/filter/doc runtime 接线行为不变；bridge 仍由构建转经典脚本。
- 守卫：`test_bridge_bundle.js`、`test_bridge_graph.py`、`syntax-contract.js`、`packaging-contract.js`。
- 真机：旧版术语添加与 rows runtime 仍按 P0/SMOKE E224 复测。


### refactor: bridge filter_api / hits_api ESM（af4d783 / 4d0430c）

- 改了什么：`bridge/filter_api.js`、`bridge/hits_api.js` 改为 `export` 源，保留 `window.__mdFilter` / `window.__mdHitsApi` 兼容。
- 边界：filterSet 构造/POST 与 raw hit fetch/cache/prefetch 行为不变；bridge 仍由构建转经典脚本。
- 守卫：`test_hits_prefetch.js`、`test_new_editor_hits.js`、`test_bridge_bundle.js`、`test_bridge_graph.py`、`syntax-contract.js`。
- 真机：原生过滤与 TM/TB 读取仍按 P0/SMOKE E224 复测。


### refactor: bridge editor_detect / page_helpers / new_rows_dom ESM（25f1e0c / c4c57c1 / 10c9569）

- 改了什么：三个纯查询模块改为 `export` 源，保留 `window.__mdDetect` / `window.__mdPageHelpers` / `window.__mdNewRowsDom` 兼容。
- 边界：编辑器识别/fingerprint、页面选择器 helpers、新版行 DOM 查询行为不变；bridge 仍由构建转经典脚本。
- 守卫：`test_bridge_bundle.js`、`test_bridge_build.js`、`test_bridge_graph.py`、`syntax-contract.js`。
- 真机：编辑器识别与新编辑器行 DOM 查询仍按 P0/SMOKE E224 复测。


### refactor: bridge legacy_api / row_fetch / task_list_api ESM（83b8a70 / 338f26d / c2ef8ae）

- 改了什么：`legacy_api.js`、`row_fetch.js`、`task_list_api.js` 改为 `export` 源，保留 `window.__mdLegacyApi` / `window.__mdRowFetch` / `window.__mdOnlineTasks` 兼容。
- 边界：旧版 API 调用、单行 fallback 读取、在线任务只读拉取/脱敏行为不变；bridge 仍由构建转经典脚本。
- 守卫：`test_bridge_bundle.js`、`test_bridge_graph.py`、`syntax-contract.js`、`packaging-contract.js`。
- 真机：旧版 API 与在线任务摘要仍按 P0/SMOKE E224 复测。


### refactor: bridge capabilities / filter_workflow ESM（c884772 / 5d1f0fb）

- 改了什么：`bridge/capabilities.js`、`bridge/filter_workflow.js` 改为 `export` 源，保留 `window.__mdCapabilities` / `window.__mdFilterWorkflow` 兼容。
- 边界：编辑器 feature probe 与原生过滤请求/清除/状态行为不变；bridge 仍由构建转经典脚本。
- 守卫：`test_capabilities.js`、`test_new_editor_filter.js`、`test_bridge_bundle.js`、`test_bridge_graph.py`、`syntax-contract.js`。
- 真机：原生过滤仍按 P0/SMOKE E224 复测。


### refactor: bridge terms_api / new_rows ESM（0ccf2cc / 61b4617）

- 改了什么：`bridge/terms_api.js`、`bridge/new_rows.js` 改为 `export` 源，保留 `window.__mdTermsApi` / `window.__mdNewRows` 兼容。
- 边界：术语列表/详情/创建与新版行列表/聚焦行为不变；bridge 仍由构建转经典脚本。
- 守卫：`test_term_detail_new.js`、`test_bridge_bundle.js`、`test_bridge_graph.py`、`syntax-contract.js`。
- 真机：术语编辑与行列表/聚焦仍按 P0/SMOKE E224 复测。


### refactor: bridge segment_view / segment_info ESM（82d4f2b / 43c9a72）

- 改了什么：`bridge/segment_view.js`、`bridge/segment_info.js` 改为 `export` 源，保留 `window.__mdSegmentView` / `window.__mdSegmentInfo` 兼容。
- 边界：新编辑器 view 查找/token 转换/PUT 写回、段信息与评论读取行为不变。
- 守卫：`test_preview_context.js`、`test_rows_store.js`、`test_newline_write_attrs.js`、`test_bridge_bundle.js`、`test_bridge_graph.py`。
- 真机：段详情/评论与写回仍按 P0/SMOKE E224 复测。


### refactor: bridge row_ops / segment_api ESM（e8e9a59 / 21eb921）

- 改了什么：`bridge/row_ops.js`、`bridge/segment_api.js` 改为 `export` 源，保留 `window.__mdRowOps` / `window.__mdSegmentApi` 兼容。
- 边界：确认/拒绝/锁定/拆分/合并与段读写行为不变；bridge 仍由构建转经典脚本。
- 守卫：`test_direct_write.js`、`test_preview_context.js`、`test_newline_write_attrs.js`、`test_bridge_bundle.js`、`test_bridge_graph.py`。
- 真机：写回/确认/锁定/拆分仍按 P0/SMOKE E224 复测。


### refactor: bridge concordance_api / row_focus ESM（87f6387 / 7341c8c）

- 改了什么：`bridge/concordance_api.js`、`bridge/row_focus.js` 改为 `export` 源，保留 `window.__mdConcordance` / `window.__mdRowFocus` 兼容。
- 边界：concordance 搜索与行聚焦行为不变；bridge 仍由构建转经典脚本。
- 守卫：`test_bridge_bundle.js`、`test_bridge_graph.py`、`syntax-contract.js`、`packaging-contract.js`。
- 真机：Concordance 插入与行聚焦仍按 P0/SMOKE E224 复测。


### refactor: bridge tags_api / tm_hits ESM（613de6e / aafe785）

- 改了什么：`bridge/tags_api.js`、`bridge/tm_hits.js` 改为 `export` 源，保留 `window.__mdTagsApi` / `window.__mdTmHits` 兼容。
- 边界：Tag 写 API 与 TM 命中映射行为不变；bridge 仍由构建转经典脚本。
- 守卫：`test_bridge_bundle.js`、`test_bridge_graph.py`、`syntax-contract.js`、`packaging-contract.js`。
- 真机：Tag 写回与 TM 命中仍按 P0/SMOKE E224 复测。


### refactor: bridge page_info / page_api ESM（d206ac0 / 5b49ae5）

- 改了什么：`bridge/page_info.js`、`bridge/page_api.js` 改为 `export` 源，保留 `window.__mdPageInfo` / `window.__mdPageApi` 兼容；测试拼接 ESM 源时加模块级 IIFE，避免 `create` 等顶层函数名冲突。
- 边界：ping/detect/documentStats/pageMeta、readSource/debugState/selectorSnapshot/editorState 行为不变。
- 守卫：`test_doc_stats.js`、`test_bridge_contract.js`、`test_bridge_bundle.js`、`test_bridge_graph.py`、`syntax-contract.js`。
- 真机：页面元数据/诊断 API 仍按 P0/SMOKE E224 复测。


### refactor: bridge hits / api_client ESM（719435f / 8cc209c）

- 改了什么：`bridge/hits.js`、`bridge/api_client.js` 改为 `export` 源，保留 `window.__mdHits` / `window.__mdApiClient` 兼容。
- 边界：TM/TB entry 映射与 base path/CSRF/Bearer/JSON 行为不变；bridge 仍由构建转经典脚本。
- 守卫：`test_hits.js`、`test_api_client_state.js`、`test_bridge_bundle.js`、`test_bridge_graph.py`、`syntax-contract.js`。
- 真机：TM/TB 读取与页面 API 调用仍按 P0/SMOKE E224 复测。


### refactor: bridge terms_model / rows_store ESM（04b9560 / b29b898）

- 改了什么：`bridge/terms_model.js`、`bridge/rows_store.js` 改为 `export` 源，保留 `window.__mdTermsModel` / `window.__mdRowsStore` 兼容。
- 边界：术语 meta/语言/条目 GUI 映射与 rows 状态/列表投影行为不变；bridge 仍由构建转经典脚本。
- 守卫：`test_bridge_bundle.js`、`test_rows_store.js`、`test_newline_runs.js`、`test_preview_context.js`、`test_bridge_graph.py`、`syntax-contract.js`。
- 真机：术语编辑与 rows 状态仍按 P0/SMOKE E224 复测。


### refactor: bridge editor_state / lint ESM（47af6bf / d128ae1）

- 改了什么：`bridge/editor_state.js`、`bridge/lint.js` 改为 `export` 源，保留 `window.__mdState` / `window.__mdLint` 兼容。
- 边界：编辑器状态读取与 QA 规则分析行为不变；bridge 仍由构建转经典脚本。
- 守卫：`test_api_client_state.js`、`test_lint.js`、`test_bridge_bundle.js`、`test_bridge_graph.py`、`syntax-contract.js`。
- 真机：编辑器只读/锁定状态与 QA 告警仍按 P0/SMOKE E224 复测。


### refactor: bridge symbols / row_status ESM（31039c9 / 9104ea0）

- 改了什么：`bridge/symbols.js`、`bridge/row_status.js` 改为 `export` 源，保留 `window.__mdSymbols` / `window.__mdRowStatus` 兼容；测试统一通过 `tests/_bridge_source.js` 的 ESM 清单加载。
- 边界：symbols 的文本/token/tagPlan、行状态归一化与 DOM observer 行为不变；bridge 仍由构建转经典脚本。
- 守卫：`test_symbols.js`、`test_hits.js`、`test_row_status.js`、`test_status_filter.js`、`test_bridge_bundle.js`、`test_bridge_graph.py`。
- 真机：Tag 写回与状态列仍按 P0/SMOKE E224 复测。


### refactor: bridge tag_identity ESM（79f9c95）

- 改了什么：`bridge/tag_identity.js` 改为 `export function displayOf/sourceTagFor`，保留 `window.__mdTagIdentity` 兼容；新增 `tests/_bridge_source.js` 统一按 ESM 清单加载桥源码。
- 边界：source-Tag 精确 raw/名称-显示名回退逻辑不变；bridge 仍由构建转经典脚本。
- 守卫：`test_tag_identity.js`、`test_preview_context.js`、`test_rows_store.js`、`test_newline_write_attrs.js`、`test_bridge_bundle.js`、`test_bridge_graph.py`。
- 真机：Tag 写回/换行 Tag 仍按 P0/SMOKE E224 复测。


### refactor: bridge ESM 首模块（6ce3781）

- 改了什么：`bridge/comments.js` 改为 `export function` 源；新增 `electron/bridge-esm.js`，在构建时剥离模块关键字并拒绝尚未支持的 import/default；`bridge-inject.js` 按 `module-graph.json#esm` 转换。
- 边界：bridge 仍输出单个经典脚本，`window.__mdComments` / registry 导出和运行时行为不变；打包文件清单加入 `bridge-esm.js`。
- 守卫：`tests/test_comments.js`、`tests/_page_source.js`、`test_bridge_bundle.js`、`test_bridge_graph.py`、`syntax-contract.js`、`packaging-contract.js`。
- 真机：bridge 注入/评论范围映射仍按 P0/SMOKE E224 复测；下一步迁移其余纯模块并最终移除 `window.__md*` 查找。


### refactor: status-sync / page-meta / virtual-block 抽取（b30818d / 4d2dddb）

- 改了什么：状态双源校验、批量状态刷新、可见行同步移入 `status-sync.js`；页面/项目元数据、语言标签与 build stamp 移入 `page-meta.js`；虚拟行块加载与有界缓存移入 `virtual-block.js`。`app.js` 保留薄包装。
- 结果：`app.js` 8,381 → **7,998 行**，达成 `< 8k` 目标；scripts 61 → 64。
- 守卫：workspace/host contract 对应断言迁移到模块、`test_filter_runtime`、`test_segment_detail`、64-script graph；`tests/run_all.py --full` 115/115。
- 真机：状态/虚拟块/页面元数据仍按 P0/SMOKE E224 复测。


### refactor: segment-detail 抽取（974f884）

- 改了什么：段详情读取、缓存 TTL/in-flight、不可用回退、草稿恢复与邻段预取移入 `electron/workspace/segment-detail.js`，通过注入 context 读写工作区状态；`app.js` 保留 `loadSegmentDetail` 薄包装。
- 边界：readSegment/normalize_segment、缓存、identity 保护、首帧可编辑与预取顺序不变；`app.js` 8,520 → 8,381 行，scripts 60 → 61。
- 守卫：`tests/test_segment_detail.js`、workspace/host contract（详情断言迁移到模块）、`test_filter_runtime`、61-script graph。
- 真机：段详情读取/预取仍按 P0/SMOKE E224 复测。


### refactor: filter-run 抽取（2b67011）

- 改了什么：全文过滤评估、状态/文本语料扫描、结果应用、滚动恢复、状态补丁与 run driver 移入 `electron/workspace/filter-run.js`，通过注入 context 读写 filter 状态；`app.js` 保留薄包装与 filterView 初始化。
- 边界：过滤结果、原生/回退标记、防抖/取消、滚动恢复与 `filterHits/filterMeta/filterIsActive` 行为不变；`app.js` 9,027 → 8,520 行，scripts 59 → 60。
- 守卫：`tests/test_filter_run.js`、workspace contract（过滤断言迁移到模块）、`test_full_document_ops.py`、`test_filter_runtime`、60-script graph。
- 真机：过滤链仍按 P0/SMOKE E224 复测。


### refactor: hit-menu 抽取（8e64aef）

- 改了什么：命中右键菜单开关、复制原文/译文、插入、术语编辑/删除确认与请求移入 `electron/workspace/hit-menu.js`；`app.js` 保留 init/open/close 薄包装。
- 边界：菜单动作、`termDeleteReq`、`termDeletePending`、确认文案与剪贴板行为不变；`app.js` 9,084 → 9,027 行，scripts 58 → 59。
- 守卫：`tests/test_hit_menu.js`、workspace contract（术语删除 API 断言迁到模块）、i18n contract、`test_filter_runtime`、59-script graph。
- 真机：命中术语操作仍按 P0/SMOKE E224 复测。


### refactor: filter-native 抽取（1a8ac03）

- 改了什么：原生状态过滤能力探测、`filterReq/filterState` 轮询、清除守卫与 `rowStatuses` 全文回退移入 `electron/workspace/filter-native.js`；`app.js` 保留薄包装和 filter native 状态。
- 边界：`filterState`/`clearFilterReq` 轮询、超时、fallback 标记与取消守卫不变；`app.js` 9,176 → 9,084 行，scripts 57 → 58。
- 守卫：`tests/test_filter_native.js`、workspace contract（原生过滤/回退断言迁移到模块）、`test_full_document_ops.py`、`test_filter_runtime`、58-script graph。
- 真机：原生状态过滤仍按 P0/SMOKE 清单在 memoQ 真机复测。


### refactor: workspace preferences 抽取（71d1d89）

- 改了什么：项目级快捷术语记忆（含旧全局值一次性迁移）与 Engine 自动关闭开关移入 `electron/workspace/workspace-preferences.js`；`app.js` 保留薄包装。
- 边界：`serapi:quickTermMemoryByProject`/`serapi:engineAutoClose` key、项目作用域和设置刷新不变；`app.js` 9,196 → 9,176 行，scripts 56 → 57。
- 守卫：`tests/test_workspace_preferences.js`、workspace contract（快捷术语断言迁移到模块）、`test_filter_runtime`、57-script graph。
- 真机：纯本地偏好重构，无新增真机项。


### refactor: ui-config 抽取（3ba0a3c）

- 改了什么：主题/Palette/字号/卡片显示配置归一化与 body/editor CSS token 应用移入 `electron/workspace/ui-config.js`；`app.js` 保留 `applyUiConfig` 薄包装。
- 边界：旧主题迁移、`--editor-fs`、`ui-font-comfortable`、行高估算与刷新行为不变；`app.js` 9,233 → 9,196 行，scripts 55 → 56。
- 守卫：`tests/test_ui_config.js`、workspace contract（主题/对比度/字号断言迁移到模块）、`test_filter_runtime`、56-script graph。
- 真机：纯前端主题/布局重构，无新增真机项。


### refactor: engine events 抽取（ce60ee8）

- 改了什么：Engine 事件分发（row-content、route、bridge-ready、rows-updated、filter/concordance 错误、row-action-result、term/info/preview）移入 `electron/workspace/engine-events.js`；`app.js` 保留 `initEngineEvents` 包装和状态 setter。
- 边界：事件类型/顺序、状态更新、toast 文案、filter native 标志清理不变；`app.js` 9,305 → 9,233 行，scripts 54 → 55。
- 守卫：`tests/test_engine_events.js`、workspace/host contract（事件断言迁移到模块）、i18n contract、`test_filter_runtime`、55-script graph。
- 真机：bridge-ready/rows-updated/确认状态事件仍按 P0/SMOKE 清单复测。


### refactor: workspace splitter 抽取（ebba0c8）

- 改了什么：分栏比例、拖拽/键盘/双击调整、handle 几何、ResizeObserver 绑定移入 `electron/workspace/workspace-splitter.js`；`app.js` 保留 apply/init/update 薄包装。
- 边界：`serapi:split` key、28–65% 限制、target overlay 重测不变；`app.js` 9,367 → 9,305 行，scripts 53 → 54。
- 守卫：`tests/test_workspace_splitter.js`、workspace/host contract（splitter 断言迁移到模块）、`test_filter_runtime`、54-script graph。
- 真机：分栏/编辑器几何仍按 P0/SMOKE 清单复测。


### refactor: document switch 抽取（6cd8742）

- 改了什么：切换目标 URL、未保存草稿保存/放弃选择、任务文档打开、切换对话框与原生任务页入口移入 `electron/workspace/document-switch.js`；`app.js` 保留薄包装。
- 边界：`serapi:switchDocumentChoice` key、任务文档 URL、草稿保护/放弃流程、错误文案不变；`app.js` 9,522 → 9,367 行，scripts 52 → 53。
- 守卫：`tests/test_document_switch.js`、workspace contract（切换/草稿/无权限断言迁到模块）、`test_filter_runtime`、53-script graph。
- 真机：任务文档切换/草稿保护仍按 P0/SMOKE 清单复测。


### refactor: target edit 抽取（cb887c1）

- 改了什么：Backspace 行合并、结构化删除保留换行块、单步删除撤销移入 `electron/workspace/target-edit.js`；`app.js` 保留 `beforeinput`/keydown 绑定与薄包装。
- 边界：target 行合并/删除结果、撤销窗口与本地脏标记行为不变；`app.js` 9,589 → 9,522 行，scripts 51 → 52。
- 守卫：`tests/test_target_edit.js`、workspace contract（行合并/删除/撤销断言迁到模块）、`test_filter_runtime`、52-script graph。
- 真机：target 编辑/删除/撤销仍按 P0/SMOKE 清单复测。


### refactor: target caret 抽取（2b526a3）

- 改了什么：target 光标文本节点/偏移测量、visual line 几何、跨行/跨段箭头导航移入 `electron/workspace/target-caret.js`；`app.js` 保留薄包装和 keydown 绑定。
- 边界：光标测量、跨行落点、源-only 行跳过行为不变；`app.js` 9,754 → 9,589 行，scripts 50 → 51。
- 守卫：`tests/test_target_caret.js`、workspace contract（光标/箭头断言迁到模块）、`test_filter_runtime`、51-script graph。
- 真机：target 行导航/光标行为仍按 P0/SMOKE 清单复测。


### refactor: task picker 抽取（92cec5c）

- 改了什么：在线任务分组/角色进度条/项目折叠/任务列表渲染/缓存刷新移入 `electron/workspace/task-picker.js`；`app.js` 保留共享 picker 状态与 open/close 包装。
- 边界：任务排序/分组、进度条、缓存 key、`onlineTasksReq` 与打开文档路径不变；`app.js` 9,917 → 9,754 行，scripts 49 → 50。
- 守卫：`tests/test_task_picker.js`、workspace contract（任务 UI/内存 key 断言迁到模块）、i18n contract、`test_filter_runtime`、50-script graph。
- 真机：在线任务选择/打开文档仍按 P0/SMOKE 清单复测。


### refactor: punctuation view 抽取（7e5649c）

- 改了什么：标点/空格偏好、CSS Highlight 绘制、空格/引号 overlay、标点提示与转换、标点/性能事件绑定移入 `electron/workspace/punctuation-view.js`；`app.js` 保留 schedule/init 薄包装。
- 边界：`serapi:punctMode/showSpaces/punctTip/perfLite` key、标点视觉与写入路径不变；`app.js` 10,303 → 9,917 行，scripts 48 → 49。
- 守卫：`tests/test_punctuation_view.js`、workspace contract（标点渲染/提示/overlay 断言迁到模块）、`test_filter_runtime`、49-script graph。
- 真机：纯前端标点视觉重构，不改写回；Tag/换行仍按 P0/SMOKE 复测。


### refactor: punctuation core 抽取（81926f7）

- 改了什么：标点表、引号配对/问题生成、`isSpaceChar/punctKind/punctReplacement` 与 Quote token 分析移入 `electron/workspace/punctuation-core.js`；`app.js` 保留薄包装供现有视图使用。
- 边界：标点分类、引号配对、全/半角转换与文案不变；`app.js` 10,459 → 10,303 行，scripts 47 → 48。
- 守卫：`tests/test_punctuation_core.js`、workspace contract（标点/引号断言迁到模块）、`test_filter_runtime`、48-script graph。
- 真机：纯前端标点视觉辅助重构，不改写回。


### refactor: concordance 视图抽取（c400636）

- 改了什么：Concordance 检索、方向切换、高亮、结果/详情渲染与插入移入 `electron/workspace/concordance-view.js`；`app.js` 保留薄包装和共享请求状态。
- 边界：`concordanceReq`、结果 DOM、空状态 CTA、Tag 渲染与插入路径不变；`app.js` 10,646 → 10,459 行，scripts 46 → 47。
- 守卫：`tests/test_concordance_view.js`、workspace contract（高亮/Tag/空状态断言迁到模块）、i18n contract、`test_filter_runtime`、47-script graph。
- 真机：TM 片段插入涉及 Tag/换行，仍按 P0/SMOKE 清单复测。


### refactor: home/welcome 视图抽取（73d62ef）

- 改了什么：首页/欢迎页状态、记住上次文档、连接表单、Engine 路由展示、自动恢复会话与连接 sheet 移入 `electron/workspace/home-view.js`；`app.js` 保留 init/open/setHomeConfig 薄包装并委托 Engine home 事件。
- 边界：`serapi:rememberLastDocument`/`serapi:lastDocumentUrl` key、首页 DOM、连接/恢复行为不变；`app.js` 10,985 → 10,646 行，scripts 45 → 46。
- 守卫：`tests/test_home_view.js`、workspace/host contract、i18n contract 扫描 home-view、`test_filter_runtime`、46-script graph。
- 真机：首页/连接流程重构，真实登录/自动恢复仍按 P0/SMOKE 清单复测。


### refactor: overlay 事件绑定抽取（102443b）

- 改了什么：关闭按钮图标、jump/Concordance/资产/Tag/确认/换文档/任务选择等浮层事件绑定移入 `electron/workspace/overlay-bindings.js`；`app.js` 保留 `initOverlays` 薄包装。
- 边界：DOM id、事件行为、Escape/确认逻辑不变；`app.js` 11,076 → 10,985 行，scripts 44 → 45。
- 守卫：`tests/test_overlay_bindings.js`、workspace contract（Ctrl+D/关闭图标断言迁到模块）、`test_filter_runtime`、45-script graph。
- 真机：纯前端事件绑定重构，无新增真机项。


### refactor: similar 浮动面板抽取（8b1f279）

- 改了什么：相似句浮动面板的几何恢复/clamp、拖拽、缩放、折叠、Escape 关闭与 `serapi:similarFloat` 持久化移入 `electron/workspace/similar-overlay.js`；`app.js` 保留 `initSimilarOverlay` 薄包装。
- 边界：面板 DOM id、几何 clamp、交互行为与存储 key 不变；`app.js` 11,222 → 11,076 行，scripts 43 → 44。
- 守卫：`tests/test_similar_overlay.js`、workspace contract（similar 断言迁到模块）、`test_filter_runtime`、44-script graph。
- 真机：纯前端浮动面板重构，无新增真机项。


### build: 发布包仅带预构建 bridge bundle（5c5976f）

- 改了什么：`extraResources` 的 `bridge` 只复制 `bundle.js`；`main.js` 在 packaged 模式下缺少 bundle 直接报错，不再回退到运行时拼接；`verify-clean-package.cjs` 检查 artifact 存在。
- 边界：开发模式仍可用源文件运行时 builder；页面 API、模块内容与加载顺序不变。
- 守卫：`tests/test_packaging.py`、`electron/tests/packaging-contract.js`、`tests/test_bridge_build.js`、`check_arch`。
- 真机：发布包必须预构建后再做 bridge-ready 冒烟。


### refactor: Tag rules editor 抽取（6aafc41）

- 改了什么：Tag 规则表单解析/格式化、当前段 Tag 建议、规则 chips、添加/删除、保存/恢复默认、浮层开关移入 `electron/workspace/tag-rules-editor.js`；`app.js` 保留 open/close/save/reset 等薄包装。
- 边界：`serapi:tagRules` schema、字段 id、规则文案与保存/渲染行为不变；`app.js` 11,383 → 11,222 行，scripts 42 → 43。
- 守卫：`tests/test_tag_rules_editor.js`、workspace contract（Tag 建议/close 检测断言迁到模块）、`test_filter_runtime`、43-script graph。
- 真机：纯前端 Tag 规则编辑重构，Tag 插入/换行仍按 P0/SMOKE 清单复测。


### build: bridge 预构建 bundle 注入（6a89fc0）

- 改了什么：新增 `electron/scripts/build-bridge-bundle.cjs`，打包前生成 `bridge/bundle.js`；`main.js` 优先读取预构建产物并只在前缀注入运行时 i18n，开发环境仍保留运行时 builder fallback。
- 边界：bundle 内容仍由现有 `buildBundle` 生成，接口/加载顺序不变；生成产物已加入 `.gitignore`，打包步骤负责生成。
- 守卫：`tests/test_bridge_build.js`（产物可解析、无 baked locale、registry 可 require）、`tests/test_packaging.py`（脚本/打包接线）、`check_arch`。
- 真机：注入路径改为预构建产物，仍按 P0/SMOKE 做 bridge-ready 真机复测。


### refactor: bridge 非入口模块显式导出完成（6fd1cf5）

- 改了什么：`i18n.js`、`api_client.js`、`hits.js`、`rows_store.js`、`filter_api.js` 加入 bridge `exports`；`hits_api.js`/`rows_runtime.js` 改经 registry 取依赖，保留全局 fallback。
- 边界：`serapiT`、API client、hits 映射、rows store、filter API 行为不变；bridge 的 37 个非入口模块现在全部有 `exports`，`bridge.js` 仍最后启动。
- 守卫：`tests/test_bridge_bundle.js` 直接 require 五个导出、`tests/test_bridge_graph.py` 校验导出映射（`serapiT` 例外）、`check_arch`。
- 真机：纯 bridge 加载边界重构，无新增真机项。


### refactor: bridge row/hit/term factory 显式导出（3decd62）

- 改了什么：`rows_runtime`、`hits_api`、`segment_view`、`filter_workflow`、`row_focus`、`tags_api`、`row_ops`、`segment_api`、`preview_context`、`terms_api`、`terms_add`、`segment_info`、`concordance_api`、`tm_hits`、`task_list_api`、`rows_api` 加入 bridge `exports`；`bridge.js` 统一经 registry 取工厂，保留全局 fallback。
- 边界：各工厂 `create`/方法入参返回不变；新增显式依赖 `bridge.js -> 16 个 row/hit/term 模块`。
- 守卫：`tests/test_bridge_bundle.js` 直接 require 16 个导出、`tests/test_bridge_graph.py` 校验 exports、`check_arch`。
- 真机：纯 bridge 加载边界重构，无新增真机项。


### refactor: bridge factory 模块显式导出（68fee7d）

- 改了什么：`page_info.js`、`capabilities.js`、`page_api.js`、`new_rows.js`、`new_rows_dom.js` 加入 bridge `exports`；`bridge.js` 通过统一 `newBridgeModuleApi(id, globalName)` 经 registry 取工厂，保留全局 fallback。
- 边界：五个工厂的 `create` 入参/返回不变；新增显式依赖 `bridge.js -> page_info/capabilities/page_api/new_rows/new_rows_dom`。
- 守卫：`tests/test_bridge_bundle.js` 直接 require 五个导出、`tests/test_bridge_graph.py` 校验 exports、`check_arch`。
- 真机：纯 bridge 加载边界重构，无新增真机项。


### refactor: bridge legacy_api/page_helpers 显式导出（a46cbce）

- 改了什么：`legacy_api.js`、`page_helpers.js` 加入 `bridge/module-graph.json` 的 `exports`；`bridge.js` 通过 registry 取 `post` 与页面选择器 API，`PAGE` 在 bridge 启动时从导出模块读取，保留 `window.__md*` fallback。
- 边界：`legacy_api.post`、页面选择器/`PAGE` 结构不变；新增显式依赖 `bridge.js -> legacy_api.js/page_helpers.js`。
- 守卫：`tests/test_bridge_bundle.js` 直接 require 两个导出、`tests/test_bridge_graph.py` 校验 exports、`check_arch`。
- 真机：纯 bridge 加载边界重构，无新增真机项。


### refactor: bridge row_fetch 显式导出（41f8864）

- 改了什么：`row_fetch.js` 加入 `bridge/module-graph.json` 的 `exports`；`bridge.js` 通过 `require('row_fetch.js')` 取 `fetchRow`，保留 `window.__mdRowFetch` fallback。
- 边界：`fetchRow` 入参/返回语义不变；新增显式依赖 `bridge.js -> row_fetch.js`。
- 守卫：`tests/test_bridge_bundle.js` 直接 require 导出、`tests/test_bridge_graph.py` 校验 exports、`check_arch`。
- 真机：纯 bridge 加载边界重构，无新增真机项。


### refactor: bridge editor_detect 显式导出（f053e61）

- 改了什么：`editor_detect.js` 加入 `bridge/module-graph.json` 的 `exports`；`bridge.js`/`page_helpers.js` 通过 `__serapiBridge.require('editor_detect.js')` 取 API，保留无 registry 时的 `window.__mdDetect` fallback。
- 边界：`detectEditor/fingerprintHash/newEditFlags/newEditorVersion` 行为不变；新增显式依赖方向 `bridge.js -> editor_detect.js`、`page_helpers.js -> editor_detect.js`。
- 守卫：`tests/test_bridge_bundle.js` 直接 require 导出、`tests/test_bridge_graph.py` 校验 exports 映射、`check_arch`。
- 真机：纯 bridge 加载边界重构，无新增真机项。


### refactor: settings actions 抽取（c4ac3ea）

- 改了什么：设置分区常量/记忆、打开设置、外观/TB/背景/QA/更新等事件绑定移入 `electron/workspace/settings-actions.js`；`app.js` 保留 init/open/showSection/clearHighlight 薄包装。
- 边界：设置面板 DOM id、分区记忆 key、外观/TB/背景/更新按钮行为不变；`app.js` 11,516 → 11,383 行，scripts 41 → 42。
- 守卫：`tests/test_settings_actions.js`、workspace contract、i18n contract（扫描新模块）、`test_filter_runtime`。
- 真机：纯前端设置重构，无新增真机项。


### refactor: jump dialog 抽取（22d06cb）

- 改了什么：段号浮层渲染、当前/总数/预设、Engine jumpToRows 原子跳行与旧 jumpToRow 回退、锁行/忙状态协调移入 `electron/workspace/jump-dialog.js`；`app.js` 保留 open/close/perform/selectTarget 薄包装与共享状态。
- 边界：Engine API 名称、超时、锁行目标/过滤提示不变；`app.js` 11,607 → 11,516 行，scripts 40 → 41。
- 守卫：`tests/test_jump_dialog.js`、workspace contract（跳行断言迁到模块）、`test_full_document_ops.py`、i18n scan、`test_filter_runtime`。
- 真机：纯前端跳行重构，真实长文档跳行仍按 P0/SMOKE 清单复测。


### refactor: window background 抽取（c73927e）

- 改了什么：背景图片/配置持久化、luma 采样、玻璃 scrim、CSS 边框透明度与恢复流程移入 `electron/workspace/window-background.js`；`app.js` 保留 apply/applyConfig/read/restore 薄包装。
- 边界：`serapi:windowBackground*` key、host save/load 协议、CSS token 名与亮度阈值不变；`app.js` 11,835 → 11,607 行，scripts 39 → 40。
- 守卫：`tests/test_window_background.js`、workspace/host contract、`test_filter_runtime`、40-script graph。
- 真机：纯前端背景重构，无新增真机项。


### refactor: font settings / script split 抽取（262fe73）

- 改了什么：字体设置存储、CSS token 应用、字体下拉同步、语言字体标题、拉丁/中日韩脚本分段移入 `electron/workspace/font-settings.js`；`app.js` 保留 init/apply/splitScriptRuns/fontScriptFallback 薄包装。
- 边界：`serapi:fontSettings` schema、字体回退列表、CSS token 名与项目语言判断不变；`app.js` 12,055 → 11,835 行，scripts 38 → 39。
- 守卫：`tests/test_font_settings.js`、workspace contract（字体/脚本分段断言迁到模块）、`test_filter_runtime`。
- 真机：纯前端字体重构，无新增真机项。


### refactor: settings word limits 抽取（984bc51）

- 改了什么：项目字数限制读取/回填/预览/保存、`limitChip` 紧凑浮层移入 `electron/workspace/settings-word-limits.js`；`app.js` 保留 `fillSettingsWordLimits`/`bindSettingsWordLimits`/`bindLimitPopover` 薄包装。
- 边界：项目 profile schema、限制字段、预览文案与保存/刷新行为不变；`app.js` 12,174 → 12,055 行，scripts 37 → 38。
- 守卫：`tests/test_settings_word_limits.js`、workspace contract、`test_filter_runtime`、38-script graph。
- 真机：纯前端设置重构，无新增真机项。


### refactor: personal assets panel 抽取（89f9876）

- 改了什么：资产历史、JSON 导入/导出、列表/详情渲染、面板开关移入 `electron/workspace/assets-panel.js`；`app.js` 保留 open/close/render/import/export/rememberQuery 薄包装。
- 边界：历史 key、导入确认文案、空态 CTA、列表/详情 DOM 不变；`app.js` 12,364 → 12,174 行，scripts 36 → 37。
- 守卫：`tests/test_assets_panel.js`、workspace contract（导入格式/空态断言迁到模块）、i18n contract 扫描新模块、`test_filter_runtime`。
- 真机：纯前端面板重构，无新增真机项。


### refactor: personal asset capture 弹窗抽取（33cf6c5）

- 改了什么：捕获弹窗的选区预填、编辑/更新、保存、面板刷新移入 `electron/workspace/asset-capture.js`；`assets-core` 增补 update/remove/replaceAll/mergeImported。
- 边界：字段 id、预填规则、`serapi:personal` schema、toast 文案不变；`app.js` 12,408 → 12,364 行，scripts 35 → 36。
- 守卫：`tests/test_asset_capture.js`、`test_assets_core.js`、workspace contract、`test_filter_runtime`。
- 真机：纯前端弹窗重构，无新增真机项。


### refactor: personal assets core 抽取（d6e9839）

- 改了什么：个人词条 localStorage 存储、查找、JSON 导入归一化、导出 payload 移入 `electron/workspace/assets-core.js`；`app.js` 保留 entries/save/lookup/sanitize/import wrappers。
- 边界：`serapi:personal` schema、导入上限/去重、导出格式不变；`app.js` 12,451 → 12,408 行，scripts 34 → 35。
- 守卫：`tests/test_assets_core.js`、existing workspace contract、`test_filter_runtime`、workspace graph。
- 真机：纯前端模型重构，无新增真机项；资产面板 UI 仍在 app.js，后续继续抽。


### refactor: update center 抽取（5126613）

- 改了什么：更新检查、in-app 弹层、下载/进度、跳过/24 小时延后状态移入 `electron/workspace/update-center.js`；`app.js` 保留 `runUpdateCheck`/`setUpdateState`/`initUpdateProgress` 等薄包装。
- 边界：更新检查缓存/网络语义、按钮文案与 localStorage key 不变；`app.js` 12,649 → 12,451 行，scripts 33 → 34。
- 守卫：`tests/test_update_center.js`、workspace contract、i18n contract（扫描新模块）、motion spec（进度条仍用 transform）、test_filter_runtime。
- 真机：纯前端状态重构，无新增真机项；更新下载/安装仍待正式包验证。


### refactor: onboarding tour 抽取（29b1b51）

- 改了什么：14 步/4 步引导状态、spotlight 定位、设置页回放与键盘/点击绑定移入 `electron/workspace/onboarding-tour.js`；`app.js` 只保留 `initTour`/`maybeShowTour` 薄包装。
- 边界：步骤文案、localStorage key、DOM id 与显示逻辑不变；`app.js` 12,956 → 12,649 行，workspace scripts 32 → 33。
- 守卫：`tests/test_onboarding_tour.js`（14/4 步、章节映射、模式持久化）、`workspace-contract`、`test_workspace_graph.py`、`test_filter_runtime`。
- 真机：引导视觉/定位为纯前端重构，无新增真机项。


### refactor: bridge row_status registry 导出（4f4a307）

- 改了什么：`row_status.js` 加入 bridge `exports`；`bridge.js` 和 `rows_runtime.js` 通过 registry 取 `fromMeta/observe`，保留直接回退。
- 边界：状态枚举映射与 MutationObserver 行为不变；新增 `rows_runtime → row_status` 显式依赖。
- 守卫：`tests/test_bridge_bundle.js`、`test_row_status.js`、`test_status_filter.js`、bridge graph。
- 真机：纯重构，无新增真机项。


### refactor: bridge editor_state registry 导出（0487f19）

- 改了什么：`editor_state.js` 加入 bridge `exports`；`editor_detect.js`/`page_api.js` 通过 registry 取 `__mdState`，保留直接回退。
- 边界：flags/rowRef 逻辑不变；新增显式 requires 顺序（editor_state → editor_detect/page_api）。
- 守卫：`tests/test_bridge_bundle.js`、`test_api_client_state.js`、bridge graph。
- 真机：纯重构，无新增真机项。


### refactor: bridge terms_model registry 导出（3fea53e）

- 改了什么：`terms_model.js` 加入 bridge `exports`；`bridge.js` 通过 registry 取模型 API，保留 `window.__mdTermsModel` 回退。
- 边界：术语模型字段/转换逻辑不变；38-script 顺序不变。
- 守卫：`tests/test_bridge_bundle.js`（registry require 与 `termEntryToGui` 存在性）、host contract。
- 真机：纯重构，无新增真机项。


### refactor: bridge lint registry 导出（62d71db）

- 改了什么：`lint.js` 加入 bridge `module-graph.json` 的 `exports`；bundle 测试通过 registry 取得 `analyze`。
- 边界：lint 规则与 `window.__mdLint` 宿主边界不变，38-script 顺序不变。
- 守卫：`tests/test_bridge_bundle.js`、`tests/test_lint.js`、host contract。
- 真机：纯重构，无新增真机项。


### refactor: bridge symbols registry 导出（dfa0e57）

- 改了什么：`symbols.js` 加入 `bridge/module-graph.json` 的 `exports`；`bridge.js` 通过 `window.__serapiBridge.require('symbols.js')` 取 API，保留无 registry 时的 `window.__mdSymbols` 回退。
- 边界：38 个 bridge 脚本顺序不变；只改变模块获取路径，不改符号/token/写回语义。
- 守卫：`tests/test_bridge_bundle.js`（bundle 中 require 得到 symbols）、`test_bridge_graph.py`、`test_symbols.js`、host contract。
- 真机：纯重构，无新增真机项。


### refactor: editor action dispatch 抽离（8e3c0d8）

- 改了什么：新增 `electron/workspace/editor-actions.js`，承接工具条 tooltip/点击 dispatch 与全局快捷键分类（confirm/save/copy-source/term/F9、Enter/Backspace/选择与 Ctrl 快捷键）；`app.js` 只保留 `initEditorActions` / `getEditorActionController` 薄包装。
- 边界：不改写回、确认、权限、持久化或 Engine API 语义；工具条动作仍调用原 `saveCurrentSegment` / `rejectCurrentSegment` / `openTermEditor` 等 P0 路径。
- 守卫：`tests/test_editor_actions.js`、`workspace-contract`（模块边界与 32-script graph）、`test_filter_runtime` 全 workspace 加载。
- 真机：纯重构，无新增真机项；原有 P0 真机复测清单不变。


### perf: 切换文档缓存/事件驱动/两阶段渲染（待提交）

- 改了什么：任务列表 stale-while-revalidate；文档打开等待 `bridge-ready` 事件而非 350ms 轮询；就绪时只取一次 `listRows` 并透传给工作区；按文档 URL 缓存行窗口 10 分钟；切换后先渲染段列表/编辑区，TM/TB/context/QA/状态刷新转 idle；状态刷新延后 320ms。
- 影响：减少重复 `listRows/info`、缩短文档就绪后的空白时间，切回已打开文档先显示缓存再后台 revalidate。
- 守卫：workspace-contract（taskPickerCache/waitForEngineReady/readEngineRowsForSwitch/preloaded）；SMOKE E197。

### fix: 设置改为“TM 插入方式”（待提交）

- 改了什么：设置标题从“TM / TB 插入方式”改为“TM 插入方式”；说明明确 TB 始终在光标处插入、有选区覆盖选区；TM 才读取整句/覆盖整段模式。
- 守卫：workspace-contract；SMOKE E198。

### fix: 拖动分界线同步 target overlay（待提交）

- 改了什么：`updateSplitHandle` 在更新分界线后调用几何同步，拖动中只更新 target overlay 的 left/top/width，pointerup 再重建行高/行号；双击/方向键调整分栏时走完整 `syncTargetEditorLayout()`。
- 影响：分界线移动时译文列跟随，不再停在旧 left/width。
- 守卫：workspace-contract（splitter drag re-measures）；SMOKE E199。

### fix: 段列表移动时减少高亮二次绘制（待提交）

- 改了什么：ambient work 不再额外调用 `schedulePunctuationView`；`loadSegmentDetail` 已渲染当前正文时不重复 `renderEditor`；虚拟块 hover 预取只在加载块与可见行相交时重建段列表。
- 影响：键盘/鼠标移动段列表时，标点/术语高亮不再同段多轮提交，左栏 current/hover 行也不因不可见块预取而闪烁。
- 守卫：workspace-contract；SMOKE E200。

### fix: F9 忽略 caret-helper BR / 可见 Tag 去重（待提交）

- 改了什么：`targetLineTokens` 不再把行尾 Chrome caret-helper `<br>` 计为 `newline`；F9 差额比较在 exact signature 之外增加 name+display 视觉匹配，目标已有同形 Tag 时不重复插入。
- 影响：Enter 分行后 F9/切段回来不再多出第三行；TM 插入/旧写回剥掉 attrs 时，F9 不会把已有 #1 Tag 再插一遍。
- 影响 P0：P0-06（Tag 不丢不多）；仍以真机复现为准。
- 守卫：workspace-contract（trailingCaretBr/tagVisualKey）；SMOKE E202，待真机复现验证。

### fix: 空译文首行退格保持 target 字号/结构（待提交）

- 改了什么：Backspace 在 target 行首时，行号0 也 preventDefault，不再让浏览器删除/拆开 `.b-target-line`；`.b-target-editor` 增加 target 字体 fallback，异常根节点也不会显示成 UI 小字。
- 影响：空译文栏再按退格不再把光标/后续输入缩成小字；首行结构保持不变。
- 守卫：workspace-contract；SMOKE E203。

### fix: F9 写回复用 canonical source Tag symbol（待提交）

- 改了什么：`newTokenSymbols.sourceTagFor` 在 raw 不完全相同、或 token 没有 raw 时，按 name+display 回退匹配 sourceTags，复用原始 symbol 的 output/NumID/attributes；不再生成裸 `.rxt`。
- 影响：F9 插入后确认/写回，memoQ 仍显示 `${Playername}` 等源 Tag 身份，左栏不出现 `mq:rxt`、译文框不出现 `.rxt`。
- 影响 P0：P0-06。
- 守卫：`tests/test_newline_write_attrs.js`（hydrated F9 token）；workspace-contract；SMOKE E204。

### fix: 已坏的 `.rxt` 目标 Tag 修复显示（待提交）

- 改了什么：`renderEditor` 前调用 `repairTargetTagIdentities`；目标 Tag 缺 attributes/display 时，按 name+顺序配对源 Tag，补回 display、attrs、raw。支持 `tgtRuns` 为扁平 token 数组或分行数组。
- 影响：已经写成 `.rxt`/`mq:rxt` 的旧行打开后显示源值；用户下一次保存/确认会按 canonical symbol 写回，不必手动删掉重插。
- 守卫：workspace-contract；dev 冒烟：第4段目标 pills 由 `rxt` 恢复为 `${Playername}` / `(item#1)`；SMOKE E205。

### refactor: Tag canonical schema + 单一 QA 身份（待提交）

- 改了什么：新增 `canonicalTagToken` / `canonicalizeTagTokens`，统一 display、tagType（数字/字符串→open/self）、inline、attributes 排序、output/raw；生成 `canonicalKey`。F9、显示修复、hydrate、QA 全部使用该身份；lint 优先使用 `canonicalKey`，不再按 raw 形状比较。
- 影响：source/target 同一个可见 Tag 不再因为 numeric/string tagType、inlineTagType 缺失或 attrs 形态不同而同时报缺/多。
- 影响 P0：P0-06。
- 守卫：`tests/test_lint.js` canonicalKey；workspace-contract；dev 第4段 QA tags 从 2 条降为 0；SMOKE E206。

### fix: 跨行选区 Tag 高亮与删除光标（待提交）

- 改了什么：selectionchange 时给被选区覆盖的 target Tag pill 加 `.selection-covered`；删除选区后的 caret 落在原选区起点（文本 offset clamp），不再强制 `startLine,0`；根节点异常 `<div>`/裸文本折回最后 target line。
- 影响：跨行选中含 Tag 时能看到 Tag 被选中；删除几个字后光标留在删除点，不再飞回行首。
- 守卫：workspace-contract；dev selection 冒烟（2/2 pills covered）；SMOKE E207。

### refactor: data-tag-id、统一 DOM 边界、写回 Tag 验真（待提交）

- 改了什么：Tag pill 不再序列化整段 raw JSON，改用 `data-tag-id` + 内存 registry；`targetLineTokens` 只从 registry 取 canonical token。`normalizeTargetEditorDom` 成为 input/根节点/行内块的统一结构边界。写回结果携带 `targetSymbols`，App 用 `symbolTagKeys` 与写回 tokens 的 canonical keys 比较，不一致时保留草稿并报错。
- 影响：DOM 不再承担 Tag 元数据真相源；浏览器生成的根/块节点在进入 model 前被回收；服务端把 Tag 写坏时不再显示成功。同步删除 targetLineTokens/openTagProfile 的 legacy `data-token` JSON 回退。
- 影响 P0：P0-02/P0-06。
- 守卫：workspace-contract；`tests/test_new_editor_actions.js` targetSymbols；SMOKE E208。

### refactor: 抽取 tag-core / async-core（待提交）

- 改了什么：`canonicalTagToken/Attributes/Keys/symbolKeys/signature/visualKey` 移入纯模块 `electron/workspace/tag-core.js`；app 只保留 alias。新增 `async-core.js` generation gate，QA lint 与 TM/TB 请求用代际门禁替代裸 `qaLintSeq`/`hitsLoadSeq`。bridge `tag_identity.js` 抽出 source-Tag 查找；`module-graph.json` 明确 4 组加载顺序。
- 影响：Tag 领域规则可在 Node 离线测试；app.js 少一层领域实现；QA 异步结果不能覆盖新段；bridge 模块顺序和 group 有显式契约。
- 守卫：`tests/test_tag_core.js`、`tests/test_async_core.js`、`tests/test_tag_identity.js`、`tests/test_bridge_graph.py`、workspace-contract（无重复实现）。
- 待继续：row/store/editor 模块拆分、全量 async coordinator、错误 envelope、测试去静态化、文档归档。

### refactor: row/editor-dom/persistence 核心（待提交）

- 改了什么：`tokensToRuns` 移入 `row-core.js`；target 行/根结构规范化、Tag DOM 读回移入 `editor-dom-core.js`；草稿 schema/迁移移入 `persistence-core.js`（v2，兼容 v1，拒绝未来版本）；文档行窗口缓存移入 `cache-core.js` TTL/LRU。
- 影响：app.js 只保留薄 wrapper；行投影、DOM 边界、草稿 schema、数据窗口缓存可独立测试；为后续 store/editor 拆分做边界。
- 守卫：`tests/test_row_core.js`、`tests/test_persistence_core.js`、`tests/test_cache_core.js`、`tests/test_editor_dom_core.js`、workspace-contract（editor-dom 路径）。

### refactor: cache/error 核心与 hits gate（待提交）

- 改了什么：文档行窗口缓存改用 `cache-core.js` TTL/LRU；新增 `error-core.js` 统一 err/error/reason/code 形状并识别 retryable；TM/TB stale 判定改用 `async-core` 的 `hitsGate`，不再裸 `hitsLoadSeq`；segment detail 和 preview context 接入 detail/context generation gate；bridge graph 增加关键模块 `requires` 顺序校验，`segment_view` 通过 bridge 注入的 `tagIdentity` 依赖取 source-Tag 查找。
- 影响：缓存有过期/容量契约；错误文本入口统一；hits/detail/context 旧响应不能覆盖新段。
- 守卫：`tests/test_cache_core.js`、`tests/test_error_core.js`、`tests/test_bridge_graph.py`、workspace-contract（hitsGate）。
- 待继续：bridge 真正显式依赖/打包、测试去静态化、文档归档。

### refactor: 单一 UI/segments store 与请求 gate（待提交）

- 改了什么：`store-core.js` 提供可观察 store slice；`state` 改为 store 的 `ui` slice，所有原有 `state.current/selectedHit` 访问保持不变；`segments`、`hits`、`qaIssues`、`filterHits/meta/active` 通过 store-backed global accessor 接管，原有读写代码不改；detail/context 请求接入 generation gate。
- 影响：UI/段/命中/QA/过滤状态写入可订阅/测试；旧 detail/context 响应不能落到新段。
- 守卫：`tests/test_store_core.js`、`tests/test_async_core.js`、workspace-contract；`test_filter_runtime` 验证 workspace 真实运行。

### refactor: 全面退役旧编辑器适配（待提交）

- 改了什么：`detectEditor` 只识别新版 `/memoqweb/editor/`；删除 `old_editor.js`、`old_rows.js`、`row_list_old.js` 及 bridge 里的旧工厂/旧写回；capabilities/page API/info/row focus/filter/concordance/tm hits/segment info/tags 的旧分支已收敛为新版路径；旧编辑器测试和 fixture 删除；README/LIMITATIONS 改为“仅新版 WebTrans”。
- 影响：旧 `Translation.aspx` 不再被识别或适配；页面能力/错误文案只描述新版；bridge 脚本 41→38，少一层旧 DOM/grid 兼容。
- 守卫：`tests/test_capabilities.js`（仅新版）、`tests/test_bridge_graph.py`（38 模块）、新版 actions/hits/rows/filter/term 测试；旧适配专用测试已删除。
- 待继续：terms 的 legacy QTermService fallback 仍保留（新版 REST 不可用时的服务层回退，不属于旧编辑器 DOM 适配）；如需彻底删除，需先确认新版术语接口覆盖。

### refactor: hits 派生状态入 store / CI 契约合并（待提交）

- 改了什么：`hitsLoading/hitsError/hitsLoadingKey/hitsEpoch` 由 store-backed global 接管；`test_ci_workflow.py` 的 CI 检查合并进 `test_release_workflow.py`，删除重复测试文件。
- 影响：TM/TB loading/error/epoch 也是可观察 store 状态；CI/release 门禁不再两处维护同一 YAML 断言。
- 守卫：`test_filter_runtime.js`、`test_release_workflow.py`；全量 66/66。

### refactor: Tag rules schema v2 / 历史 Release 归档（待提交）

- 改了什么：`persistence-core.js` 增加 `normalizeTagRules/serializeTagRules`，Tag 规则保存为 `{v:2,rules}`，兼容旧裸对象；2.2.1 及以前的 Release 说明移动到 `docs/archive/releases/`；SMOKE E11–E103 移到 `docs/archive/SMOKE_E11_E103.md`（E104/E105/E146 保持活跃）；测试/交接文档路径同步。
- 影响：Tag 规则和草稿一样有 schema 版本；docs 根目录只保留当前 2.2.x Release 与活跃冒烟，历史可追溯。
- 守卫：`test_persistence_core.js`（v1 裸对象/v2 包装/未来空规则）、`test_release_ready.py`、`test_full_document_ops.py`、`test_motion_spec.py`；全量 66/66。

### refactor: sidecar config schema v2（待提交）

- 改了什么：`sidecar.py` 增加 `CONFIG_SCHEMA_VERSION=2`，默认配置带 `schema`，旧配置读入时升级并在下次保存写回；未知旧键仍保留。
- 影响：UI config 与草稿、Tag rules 一样有版本号；未来可在 `_load_config` 里按 schema 做迁移。
- 守卫：`test_hit_order_config.py`（旧 schema 1 读入升级、保存后仍为 2）。

### refactor: 只读 selector / 测试与发布检查去重（待提交）

- 改了什么：`app.js` 增加 `selectHits/selectQaIssues/selectFilterHits/filterMeta/filterIsActive` 等只读 selector；hits 的渲染/选择/插入、QA 渲染/定位、filter 列表/摘要优先走 selector，写仍走兼容 setter；`test_filter_runtime` 校验 selector 与 store 同源；删除 full-filter 的一条源码字符串断言，改由运行时测试覆盖；`test_release_ready.py` 删除与 `test_release_workflow.py` 重复的 release.yml 断言。
- 影响：读路径开始显式依赖 store，后续可继续把写路径改成 action；release 门禁只维护一份流程断言。
- 守卫：`tests/test_filter_runtime.js`、`electron/tests/workspace-contract.js`、`tests/test_release_workflow.py`。

### fix: smoke 回归修复（待提交）

- 改了什么：锁定行增加左栏 badge/`data-locked`，target editor 变为只读并拦截 F9/Enter/paste/write；Tag copy/paste 改为 document 捕获、target/source pill 可选，并用内部 token cache + HTML token 解析保留 canonical 身份；store slice 对已存在的 `ui` 对象合并默认值，修复 `filterConditions.map` 导致的 TM/TB 假失败；IME composition 期间不归一化 target DOM，避免同一标点提交两次。
- 影响：锁定位与 memoQ 一致；Tag 可在编辑器内复制粘贴；TM/TB 不再因 store 默认值缺失显示读取失败；中文/英文标点输入不重复。
- 守卫：`test_filter_runtime.js`（锁定行/编辑器、store selector）、`test_store_core.js`、workspace-contract（copy/paste/composition wiring）、SMOKE E218。
- 真机：待用户按 E218 冒烟。

### chore: 开发规范落地（待提交）

- 改了什么：新增 `ARCHITECTURE.md`（红线/依赖方向/ADR 条件）、`CONTEXT_STATE.md`（短快照）、`docs/adr/0001-0004`（canonical Tag、store/gate、旧编辑器退役、持久化 schema）；`AGENTS.md` 增加 A/B/C 分级和交付格式；PR 模板增加分级/边界/依赖/ADR/check_arch；新增 `scripts/check_arch.py` 统一门禁和 `.github/CODEOWNERS`；CI 增加 Architecture guard。
- 影响：B/C 类改动有明确升级路径；关键目录有 owner；架构约束不再只靠聊天记录；`test_architecture_limits.py` 增加 app/workspace-contract 只降不升上限。
- 守卫：`tests/test_governance.py`、`tests/test_architecture_limits.py`、`scripts/check_arch.py`。

### refactor: clipboard-core 抽取与 source Tag 选区（待提交）

- 改了什么：将 Tag 剪贴板的 Range/HTML 解析和 HTML sanitize 抽到 `electron/workspace/clipboard-core.js`；app 只保留 copy/paste wiring；新增 `electron/workspace/module-graph.json` 和 `tests/test_workspace_graph.py`；source `.tag-pill` 也允许 `user-select:text` 并获得 `selection-covered` 样式。
- 影响：app.js 约 14,439 → 14,342 行；source→target 鼠标拖选可进入选区并保留 Tag；workspace 脚本顺序/依赖开始由 manifest 校验。
- 守卫：`tests/test_workspace_graph.py`、`tests/test_filter_runtime.js`、workspace-contract；SMOKE E218。
- 待真机：source 鼠标拖选复制粘贴。

### refactor: bridge manifest 依赖/顺序硬化（待提交）

- 改了什么：`hits.js` 调整到 `hits_api.js` 之前，`hits_api.js` 显式依赖 `hits.js`；`bridge.js` 显式声明依赖全部 37 个模块；`test_bridge_graph.py` 继续校验扁平顺序、模块存在和依赖先后。
- 影响：bridge 加载顺序从“约定”变成可验证契约；不会改变页面 API。
- 守卫：`tests/test_bridge_graph.py`、`tests/test_packaging.py`、check_arch。

### refactor: hits-core 抽取（待提交）

- 改了什么：把 `visibleHits`、`hitIdentity`、`hitDomKey`、`hitTagStats`、`hitTokenLabel` 抽到 `electron/workspace/hits-core.js`；app 保留 wrapper；workspace module graph 18 scripts。
- 影响：hits 排序/identity/Tag 统计可独立测试；app.js 14,342 → 14,303 行。
- 守卫：`tests/test_hits_core.js`、`test_workspace_graph.py`、`test_filter_runtime.js`、workspace-contract。

### refactor: hits-view 抽取（待提交）

- 改了什么：把 hit 行渲染/增量协调 `bindHitRow/updateRows/renderHits` 抽到 `electron/workspace/hits-view.js`，通过注入 store/selectors/insertHit/toast 工作；app 只保留 wrapper。
- 影响：hits DOM 渲染与命中模型分离；app.js 14,303 → 14,143 行；workspace graph 19 scripts。
- 守卫：`tests/test_hits_view.js`、`test_workspace_graph.py`、`test_filter_runtime.js`、workspace-contract。

### refactor: filter-view 抽取（待提交）

- 改了什么：把 filter summary、condition row/editor、chips、apply/open/close 抽到 `electron/workspace/filter-view.js`；app 只保留 wrapper。
- 影响：过滤 UI 与 full-filter 引擎分离；app.js 14,143 → 14,064 行；workspace graph 20 scripts。
- 守卫：`tests/test_filter_view.js`、`test_workspace_graph.py`、`test_filter_runtime.js`、workspace-contract。

### refactor: qa-view 抽取（待提交）

- 改了什么：QA 计数/severity/空状态/列表行/quote-find 绑定抽到 `electron/workspace/qa-view.js`；app 只保留 wrapper。
- 影响：QA 渲染与 issue 采集/聚焦动作分离；app.js 14,064 → 14,042 行；workspace graph 21 scripts。
- 守卫：`tests/test_qa_view.js`、`test_workspace_graph.py`、`test_filter_runtime.js`、workspace-contract。

### refactor: bridge runtime registry（待提交）

- 改了什么：新增 `bridge/registry.js` 的 `define/require/start`；`bridge-inject.js` 用真实 `module-graph.requires` 包装 38 个模块，并按依赖启动 `bridge.js`；保留现有 `window.__md*` 别名。
- 影响：bridge 依赖顺序/缺依赖/环从“注入后失败”变成 registry 启动时可定位；注入仍是单个 classic script，行为不变。
- 守卫：`tests/test_bridge_registry.js`、`tests/test_bridge_bundle.js`、`test_bridge_graph.py`、host-contract、packaging。

### refactor: qa-focus 抽取（待提交）

- 改了什么：QA 行 current 标记、CSS Custom Highlight 范围、按钮跳转抽到 `electron/workspace/qa-focus.js`；app 只保留 wrapper。
- 影响：app.js 14,042 → 13,958 行；workspace graph 22 scripts。
- 守卫：`tests/test_qa_focus.js`、`test_workspace_graph.py`、`test_filter_runtime.js`、workspace-contract。

### refactor: term-editor 抽取（待提交）

- 改了什么：术语新增/编辑/快速添加对话框与 `term-*` 事件处理抽到 `electron/workspace/term-editor.js`；app 只保留 wrapper；pending/editing 状态进入模块。
- 影响：app.js 13,958 → 13,685 行；workspace graph 23 scripts。
- 守卫：`tests/test_term_editor.js`、`test_workspace_graph.py`、`test_filter_runtime.js`、workspace-contract。

### refactor: term-highlight 抽取（待提交）

- 改了什么：TB 术语 CSS Custom Highlight 的 term 集合、range 索引、增量 root 更新、35ms 调度抽到 `electron/workspace/term-highlight.js`；app 只保留 wrapper。
- 影响：app.js 13,685 → 13,501 行；workspace graph 24 scripts。
- 守卫：`tests/test_term_highlight.js`、`test_workspace_graph.py`、`test_filter_runtime.js`、workspace-contract。

### refactor: similar-view 抽取（待提交）

- 改了什么：相似句抽屉的 corpus 记忆、候选构建、diff 卡片/详情渲染与 120ms 调度抽到 `electron/workspace/similar-view.js`；app 只保留 wrapper 和采用动作。
- 影响：app.js 13,501 → 13,402 行；workspace graph 25 scripts。
- 守卫：`tests/test_similar_view.js`、`test_workspace_graph.py`、`test_filter_runtime.js`、workspace-contract。

### refactor: settings-view 抽取（待提交）

- 改了什么：设置面板的 UI config 回显、主题/字号/Tag/行号/命中顺序开关、TB 详情偏好、快速术语记忆、更新状态回显抽到 `electron/workspace/settings-view.js`；写配置仍留在 app。
- 影响：app.js 13,402 → 13,363 行；workspace graph 26 scripts。
- 守卫：`tests/test_settings_view.js`、`test_workspace_graph.py`、`test_filter_runtime.js`、workspace-contract。

### refactor: confirm-dialog 抽取（待提交）

- 改了什么：`appConfirm`/`finishConfirm` 的 pending resolver 与确认弹窗 DOM 写入抽到 `electron/workspace/confirm-dialog.js`；Escape 检查改 `hasPending()`。
- 影响：app.js 13,363 → 13,345 行；workspace graph 27 scripts。
- 守卫：`tests/test_confirm_dialog.js`、`test_workspace_graph.py`、`test_filter_runtime.js`、workspace-contract。

### refactor: editor-insert 抽取（待提交）

- 改了什么：target 编辑器纯文本插入（saved caret/选区、草稿标记、状态提示）抽到 `electron/workspace/editor-insert.js`；app 只保留 wrapper。
- 影响：app.js 13,345 → 13,316 行；workspace graph 28 scripts。
- P0：锁定段拒绝、草稿标记、未保存提示语义保持不变。

### refactor: editor-insert HTML/Tag 插入（待提交）

- 改了什么：`insertHtmlAtTarget` 的 Range 插入、caret 恢复、Tag DOM 写入、草稿/标点刷新抽到 `editor-insert.js`；app 只保留 wrapper。
- 影响：app.js 13,316 → 13,254 行；模块守卫扩到 locked/no-target HTML 插入。
- P0：Tag DOM/选区/草稿语义未改，待真机复测粘贴 Tag。

### refactor: editor-insert token fragment（待提交）

- 改了什么：TM 片段多行 token 插入（换行 Tag、Tag pill、状态提示）并入 `editor-insert.js`；app 只保留 wrapper。
- 影响：app.js 13,254 → 13,238 行。
- P0：多行 token/换行 Tag/选区清空语义未改，待真机复测 TM 片段插入。

### refactor: f9-insert 抽取（待提交）

- 改了什么：F9 缺失 Tag 计算/visual 去重/newline Tag 跳过/DOM 插入/caret 恢复抽到 `electron/workspace/f9-insert.js`；app 只保留 wrapper。
- 影响：app.js 13,238 → 13,170 行；workspace graph 29 scripts。
- P0：F9 不丢/不重 Tag、newline Tag 跳过、caret 位置语义未改，待真机复测。

### refactor: hit-insert 抽取（待提交）

- 改了什么：TM/TB 命中插入的片段/整段/纯文本分支抽到 `electron/workspace/hit-insert.js`；app 只保留 wrapper。
- 影响：app.js 13,170 → 13,134 行；workspace graph 30 scripts。
- P0：TM Tag 映射、TB caret 插入、replace 模式语义未改，待真机复测。

### refactor: editor-insert 换行（待提交）

- 改了什么：`insertTargetLineBreak` 的行拆分、runs/text 投影、当前行推进、焦点恢复抽到 `editor-insert.js`；app 只保留 wrapper。
- 影响：app.js 13,134 → 13,089 行。
- P0：换行 Tag/行结构/焦点语义未改，待真机复测。

### refactor: bridge comments registry 导出（待提交）

- 改了什么：`bridge/module-graph.json` 增加 `exports`；`bridge-inject` 的 factory 返回导出 API；`bridge.js` 的 comments 路径改为 `__serapiBridge.require`。
- 影响：comments 成为第一个真正走 registry 边界的 bridge 模块；其余 37 个仍用 `window.__md*`。
- 守卫：`tests/test_comments.js`、`test_bridge_bundle.js`（require API）、`test_bridge_registry.js`、host-contract。

### refactor: bridge tag_identity registry 导出（待提交）

- 改了什么：`tag_identity.js` 加入 `exports`；`bridge.js` 的 segment_view 依赖改用 registry require，保留测试回退。
- 影响：Tag 写回身份查找走显式模块边界；其余 36 个仍用 `window.__md*`。
- 守卫：`tests/test_tag_identity.js`、`test_bridge_bundle.js`、`test_newline_write_attrs.js`、host-contract。

### docs: 模块化交接快照（待提交）

- 改了什么：新增 `docs/MODULARIZATION_HANDOFF.md`；更新 `CONTEXT_STATE.md`、`docs/ARCHITECTURE_ROADMAP.md`，记录 #25–#44、当前 app/bridge 事实、剩余步骤、分支恢复和门禁命令。
- 影响：纯文档，无运行时变动。
- 守卫：`tests/test_governance.py`、`scripts/check_arch.py`。

### refactor: editor-input 抽取（待提交）

- 改了什么：target 浏览器 input 归一化（IME defer、locked、runs/tgt 投影、标点/术语/hits 刷新）抽到 `electron/workspace/editor-input.js`；app 只保留绑定。
- 影响：app.js 13,089 → 13,073 行；workspace graph 31 scripts。
- P0：IME composition、locked、草稿标记、hits 失效语义未改，待真机复测。
- 守卫：`tests/test_editor_input.js`、workspace-contract。

### docs: 模块化交接快照更新（待提交）

- 改了什么：`docs/MODULARIZATION_HANDOFF.md` 更新到 #46、84/84；`CONTEXT_STATE.md`/`ARCHITECTURE_ROADMAP.md` 同步 editor-input 和剩余动作。
- 影响：纯文档。
- 守卫：`test_governance.py`、check_arch。
- 守卫：`test_editor_insert.js`（locked 换行拒绝）、workspace-contract。
- 守卫：`test_hit_insert.js`、workspace-contract。
- 守卫：`test_f9_insert.js`、workspace-contract。
- 守卫：`test_editor_insert.js`、workspace-contract。
- 守卫：`test_editor_insert.js`、workspace-contract。
- 守卫：`tests/test_editor_insert.js`、`test_workspace_graph.py`、`test_filter_runtime.js`、workspace-contract。
### docs: ADR-0005 bridge bundle 方案（待提交）

- 改了什么：新增 `docs/adr/0005-bridge-bundling.md`（proposed），记录 bridge 从 38 脚本 → 单 IIFE bundle → ESM 的三阶段、构建/测试/回滚边界。
- 影响：无运行时改动；后续 bridge 打包需要先批准本 ADR。
- 守卫：`tests/test_governance.py`（ADR 状态/owner/guards）、check_arch。
- 备注：这是流程/治理改动，属于 B 类；未改运行时数据模型、IPC 或存储。

### fix: 慢网确认保持 pending（待提交）

- 改了什么：bridge 确认轮询从 12×400ms 扩到约16s；超时返回 `pending:true` 而非立即失败。工作区收到 pending 后保留乐观状态、显示“确认处理中”，不删 pending、不刷新降级；confirm watchdog 在 pending 窗口内不重复确认；初始 pending 20s，watchdog 延迟 3s。
- 影响：memoQ 的 batch job 在网络慢/autosave 窗口内停留在 `partiallyEdited` 时，不再显示“确认未生效”、不再 confirmed↔edited 反复跳动。
- 影响 P0：P0-02/P0-04/P0-05；最终状态仍以服务端确认/只读刷新为准。
- 守卫：workspace-contract（pending/tries<30）；SMOKE E201，待真机。

## 贡献者填写模板

```markdown
| 待发版 | feat/fix/perf/docs | 一句话标题 | `PR #` / `commit` | 作者 | E编号/日期 |
```

并在“详细记录”补：改了什么、用户可见影响、P0 影响、守卫、待真机、需要同步的文档。

## Release manager 收尾

发版时：

1. 从本文件整理 `## 待发版摘要` 到 `docs/RELEASE_$ver.md`；
2. 把用户可见条目移入 `CHANGELOG.md` 的对应版本；
3. 清空本文件的待发版条目，保留模板；
4. 更新 `HANDOFF.md` 的当前版本、Release 和待真机。

### docs: PR 范围/最小验证/协作规范（待提交）

- 改了什么：新增 `docs/PR_COLLABORATION.md`，补充 AGENTS/CONTRIBUTING/AGENT_CHECKLIST、PR 模板和 bug issue 模板：PR-only、Scope lock、A/B/C 分层最小验证、agent 交接、真机数据清理。
- 影响：仅协作规范；运行时行为不变。
- 守卫：无（docs-only）。

### chore: 清理已废弃启动脚本/探针/未引用 fixture（待提交）

- 移除根目录 4 个 Windows `.cmd` 启动/诊断脚本；改用 `npm start -- --no-sandbox` 与文档化环境变量。
- 移除未引用的 `tests/fixtures/memoq/new_editor_structure.json`。
- 同步更新 `electron/README.md`、`docs/AGENT_CHECKLIST.md`、`docs/i18n.md`、`reset-login.command` 与 `electron/scripts/engine-smoke.ps1` 的说明。
- 守卫：全量离线测试与 contracts；无运行时语义变更。
