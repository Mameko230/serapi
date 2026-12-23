# SMOKE 结果（当前窗口）

## 2026-12-22 dev P0 矩阵（当前修复后版本，仅 dev 非安装版）

> 范围为真实 memoQ 测试文档 + dev Electron；不是安装版 N1–N24。结果包含破坏性测试修改的测试文档行，不能作为清洁文档核验。

| P0 | 本次 dev 结果 | 关键证据 |
|---|---|---|
| P0-01 | 部分通过 | row20 真实插 P0MARK 保存 wrote=true，服务端仅 row20 变化、邻 row21 未变；row20 残留 marker/edited。 |
| P0-02 | 通过（成功/失败路径） | 真实 confirm pending 不报成功；离线 confirm 失败恢复原状态、dirty/userEdited/_confirmFailed、不抢焦点、自动前进；真实 reviewer2 成功回读并前进。 |
| P0-03 | 通过（已保存内容） | row21 P0DRAFT 真实保存→dev 重启→服务端/重载仍含标记；无详情基线首屏未保存 draft 不写 localStorage，仅内存 dirty。 |
| P0-04 | 部分通过 | 真实确认 reviewer2、真实拒绝 rejected，本地=服务端、同 rowId、自动前进；R1/其他终态未覆盖。 |
| P0-05 | 通过 | clean confirmed row21 save(false)→ok true wrote false，状态 confirmed、无 dirty。 |
| P0-06 | 通过（等量+额外 Enter，最终修复后真机） | row19 源 [mq:rxt<br>,mq:ch,mq:rxt \n]；等量真实写回服务端顺序一致；额外 Enter 计划 copyOfSource 最后有效模板\n；曾因 attrs.output null 致 renderSpec nodeType null，E365 修复后真实 wrote=true，服务端 4个换行Tag [rxt<br>,ch,rxt\n,rxt\n] 顺序正确。 |
| P0-07 | 通过（dev flags 注入） | row1 locked 写回拒绝；注入 editorState flags.readOnly=true 保存 → stage policy 只读拒绝；flags.tracking=true → stage policy 跟踪修改拒绝；均 wrote=false/dirty保留/服务端无新文本（E366修复嵌套flags漏读）。 |
| P0-08 | 通过（本次路径） | 真实离线保存错误 toast/reason 脱敏为 write ERR network-error，无 URL/GUID；tracked 文件真实 host/GUID 搜索无命中。注意 --enable-logging Chromium 自身控制台仍可能输出加载 URL，不属 app 错误脱敏。 |
| P0-09 | 通过（写失败路径） | 真实离线保存 ok false/wrote false，dirty/userEdited/local draft 保留，服务端无 marker；联网后保存成功清草稿；confirm 失败见 P0-02。 |

**结论（2026-12-22 dev-only）**：P0-01–P0-09 的 dev 核心成功/失败/边界矩阵完成；修复 E361–E366（锁误报、stale total 跳转、错误脱敏、额外换行 render null、editorState flags 漏读）。R1/其他审校阶段未单独覆盖；只读/tracking 用真实 bridge editorState flags 注入验证，不替代真实开关环境。安装版 N1–N24 不在本矩阵范围。可作为继续改 UI 的 dev 稳定基线，但改动 UI 后仍需回归本矩阵关键路径；测试文档保留破坏性标记（row19 P0NLQ/R/额外换行、row20 P0MARK、row21 rejected）。


> 这个文件回答：**最近版本的真机/冒烟结果是什么？还有哪些待真机？**
> 历史窗口：[archive/smoke/README.md](archive/smoke/README.md)（含 2026-12-08 与 2026-12-18 归档）。归档只移动，不删除。
> 当前待办窗口：`v2.5.0` latest + 当前待办。v2.5.0 发布证据见 `docs/release-evidence.json` 与 [RELEASE_2.5.0.md](release/RELEASE_2.5.0.md)；v2.4.1 及更早的发布说明见 [archive/releases/README.md](archive/releases/README.md)。本文件只保留当前版本与当前待办窗口；12-22 前证据已归档，见 `archive/smoke/`。

## 2026-12-23 UI 后 P0 关键回归（dev，仅本轮关键路径）

> 范围：在 QA 统一列表 + TM 统一差异 + 三栏拖拽等 UI 改动后，于最新 dev / memoQ 测试文档复跑关键写回、确认失败、草稿恢复、额外换行路径。不是新的全量 P0-01–09 或安装版矩阵。

| 路径 | 结果与证据 |
|---|---|
| 写回单行 + 回读 | 通过：row3 追加 UIR1 保存返回 ok/wrote=true、rowId=2；服务端 row3 为 edited 且含 UIR1，邻 row4 文本/状态未变；本地 dirty=false。 |
| 草稿恢复 | 通过：row3 编辑 UIDRAFT 后本地 dirty/draft 保存；切 row4 再回 row3 内容仍在。dev 重启后以引擎激活 row3（detail 到达）出现本地草稿对比，点击“恢复草稿”后 dirty/userEdited/_draftRestored=true、内容含 UIDRAFT；后续保存 wrote=true、服务端含 UIDRAFT。 |
| 额外换行 | 通过：row19 6行；追加额外 Enter 写前计划为 [rxt<br>, mq:ch, rxt\n, rxt\n copy, rxt\n copy]；保存 ok/wrote=true rowId=18，服务端 tags 5 个、显示顺序 <br>/br/\n/\n/\n，文本含 P0NLQ/R；状态 edited。 |
| 确认失败 | 首先发现并修复 E367（快速失败 toast 被自动前进待定 toast 覆盖，状态正确）。修复后 row5 真实离线 confirm：返回 pendingConfirm=true，最终本地 reviewer2 + dirty/userEdited/_confirmFailed=true，草稿保留，服务端仍 reviewer2；toast 最终为“第 5 段确认未生效，草稿已保留；回到该行可恢复”。确认事务不假成功。 |

**结论**：本轮 UI 改动后关键 P0 路径通过（E367 已修）；其余 P0-04/07/08 等细项未在本轮重新全跑，因此仍以 2026-12-22 dev 矩阵 + 本回归为准，不作新的全量通过声明。测试文档为破坏性测试副本；当前 dev 的草稿/标记状态不代表生产文档。

## 2026-12-23 词典内置 / 个人库迁移 / Tomoshi 可选安装（dev + 构建）

| 项 | 结果与证据 |
|---|---|
| 内置常用词库 | 通过：dev sidecar `dictionary.info` 中 `ja-zh-thesaurus` exists/ready=true；`dictionary.query 食べた` → hit 日中常用词库（Unlicense），entry 为 `食べる` + 简体释义；`確認` 词头保留日文汉字。 |
| 旧个人库路径迁移 | 通过：实际 `assets/config.json` 的 personal path 从 `.memodesk\assets\personal` 改写为 `.serapi\assets\personal`；`dictionary.info` 报告 `.serapi` 路径，personal 仍可回退读取。 |
| Tomoshi 载荷 | 通过：`scripts/build_tomoshi_dictionary.py` 从 Zenodo 开放数据重新生成，217,538 词条 / 495,646 词形 / 23,092,698 dict bytes；`tomoshi.dict.dz` 7,472,683 bytes；只含 entries/forms/zh_defs(zh-CN)，未包含 Tomoshi 其他表与例句。 |
| 安装器构建 | 通过：`npm run dist` 编译 NSIS 成功；安装包含 `resources/dictionaries/ja-zh-thesaurus`；Setup 约 142.7 MB，含可选 Tomoshi 载荷；自定义页默认不勾选，检测已有安装/已有 tomoshi 时跳过（静态编译与代码守卫）。 |
| 待真机 | 尚未实际跑 GUI 全新安装三种选择（不勾/勾选/更新），待安装版验证；不把本轮“构建通过”当成安装 UI 通过。 |

## 2026-12-23 E370 静默更新 Tomoshi 选项与安装器复测

| 项 | 结果与证据 |
|---|---|
| 更新浮层/原生更新对话框 | 通过（离线）：`tests/test_update_overlay.js` 覆盖可选复选框默认不勾、隐藏条件（已装/仅浏览器）与 `tomoshi` 参数；`packaging-contract` 覆盖主进程 `/tomoshi` 参数与原生 `checkboxLabel`；`workspace-contract` 覆盖 HTML/JS 接线。 |
| 全新安装不勾选（最终构建，正常文件夹） | 通过：将最终 `Serapi-Setup-2.5.0.exe` 复制到 `%TEMP%` 后 `/currentuser /S /D=<temp target>` 安装；`Serapi.exe` 与 `resources/dictionaries/ja-zh-thesaurus` 到位，`%USERPROFILE%\.serapi\dictionaries\tomoshi` 不存在。 |
| 静默更新勾选 Tomoshi（最终构建，正常文件夹） | 通过：同一 per-user 目录以 `/currentuser /S /tomoshi` 静默更新；`Serapi.exe` 仍在，Tomoshi 六文件（ifo/idx/dict.dz/README/LICENSE/NOTICE）复制到位。 |
| 可选页页头 | 已改代码并通过编译/契约：`可选词典 / Tomoshi 完整日中词典`；完整 GUI 全新安装页未在最终构建上重新逐项截图确认。 |
| 源码目录误报边界 | 待处理：从 `electron/dist` 直接运行 Setup 时 per-user 检查误报“Serapi 无法关闭”；无自定义页/新 appId 对照也复现；同一 exe 复制到 `%TEMP%`/Documents 后安装成功。正式用户从下载目录运行；已在 SMOKE E370 与 BUGS 记录，不声称源码目录路径已修复。 |
| 结论 | 静默更新可选 Tomoshi 链路（UI 参数 → 主进程 → NSIS `/tomoshi` → 用户词典目录）已跑通；完整 GUI 三路径仍未全部真机复测。 |

## 2026-12-23 E371 用户反馈“安装后词典查不到词”复测

| 项 | 结果与证据 |
|---|---|
| 根因 | 已确认：`electron/vendor/serapi-sidecar/serapi-sidecar.exe` 仍为 2026-12-16 旧构建（`npm run dist` 未重建 sidecar；release workflow 会重建）；安装版 `resources/sidecar/serapi-sidecar.exe` 同旧，且用户配置缺少新词典项时旧 sidecar 不会补 `ja-zh-thesaurus`/`tomoshi`，因此查不到词。 |
| 修复 | Windows dist 脚本先 `npm run build:sidecar`；本地用 `SERAPI_PYTHON=<带 PyInstaller 的 Python>` 重建 sidecar（2,245,904 bytes）后重打 Setup；`packaging-contract` 增加守卫。 |
| 安装版 sidecar 实测（隔离 per-user 安装） | 通过：`dictionary.info` 的 `ja-zh-thesaurus` `exists/ready=true`；`食べる`、`確認`、`珍しい` 均由“日中常用词库 · Unlicense”命中；安装 Tomoshi 后 `tomoshi` `ready=true`，同一查询追加 Tomoshi 义项。 |
| 旧版静默更新/手动更新 | 通过：在已有 per-user 安装、本地无 Tomoshi 上执行 `/currentuser /S`（无 `/update-choice`），更新后 Tomoshi 六文件到位。 |
| E370+ UI 未勾选/勾选 | 通过：`/currentuser /S /update-choice` 不装 Tomoshi；`/currentuser /S /tomoshi /update-choice` 装 Tomoshi。 |
| 用户当前 D:\ 安装 | 该安装仍是 15:34 构建（旧 sidecar，无 Tomoshi）；需重跑本轮新 Setup（更新路径仍跳过选择页，但会自动补 Tomoshi 并换新 sidecar）。 |

## 当前按 v2.5.0（latest）发布证据的状态

- v2.5.0 提升 latest：`release-evidence.json` 为 `channel=latest`、`p0_latest_ready=true`，P0-01–P0-09 均为 `pass`；用户确认 inline assist 新功能在安装版 v2.5.0 复测通过，其他写回/确认等功能沿用之前版本的真机测试证据。
- 离线 157/157、Electron contracts 12/12、check_arch PASS；inline assist v2 合成评测 60/60、正例覆盖 30/30、误报 0。E310–E312 v1 已由用户确认安装版通过；用户确认 v2.5.0 安装版新功能复测通过。
- 本版范围：inline assist v1（E310–E312）与 v2 第一片 A+D（E323–E325）、状态/确认/自动前进 E313/E314、命中请求/loading E315、同文档 TM 跳转 E316–E321、长段高亮 E322。B/C 仍仅评测，不启用。
- 尚未重跑 N1–N24 全量安装版矩阵；E307 启动首屏短暂前窗闪现仍为已知残余。**其余待真机清单**以 `docs/SMOKE.md`、`docs/P0_GUARD_INDEX.md`、`docs/BUGS.md` 为准。

### 2026-12-18 · v2.5.0 安装版用户复测（latest 提升依据）

- 用户确认：inline assist 新功能在安装版 v2.5.0 上复测通过。
- 用户确认：其他写回/确认等功能之前版本也做了真机测试，证据可沿用。用户授权将 v2.5.0 release evidence 记为 P0 全 pass、`channel=latest`、`p0_latest_ready=true`。
- 据此 v2.5.0 由 prerelease 提升为 latest；业务代码未变，只更新发布状态、证据与 release note 表述。E307 首屏短暂前窗闪现仍是已知问题。

历史窗口（v2.4.1 及更早、2026-12-18 前证据）见 [archive/smoke/SMOKE_RESULTS_2026-12-18.md](archive/smoke/SMOKE_RESULTS_2026-12-18.md)。
