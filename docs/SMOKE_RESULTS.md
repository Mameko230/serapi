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
