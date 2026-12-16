# Serapi 2.4.0（预发布 / Prerelease）

Windows x64 **预发布版**。channel=`prerelease`，不替代稳定版通道；安装版（Setup）P0 完整复测仍按用户要求最后进行。macOS 本轮暂停，不包含 macOS 包。

## 更新摘要

- **实时 QA 更准确**：按 Tag 规则显示为换行的 `<br>` / `mq:ch` 不再被误报为缺少 Tag；同根因告警合并，置信度分层，中低置信项进入可展开的「提示 / 待确认」。
- **QA 降噪能力**：同一段可为某类告警选择「忽略此规则」，正文一变自动恢复；年份、URL 内数字、列表编号与术语大小写等提供显式可关闭选项。
- **Tag 规则修复**：分类切换只显示相关字段；保存全局规则时检测旧的项目级同义规则，可一键统一到全局。
- **文档与编辑稳定性**：文档切换事务、深段记忆、非虚拟窗口本地编辑保留、IME 组合根目标保护等 dev 已验证修复进入本版。

## 重点变化

### 实时 QA 与降噪（E304）

- 新增 `electron/workspace/qa-intelligence.js` owner module，集中 QA 配置、lint 调度、忽略、置信度过滤和设置 UI；`app.js` 仅保留 deps 接线。
- QA 输入先把项目/内置换行 Tag 归一为 `t:"newline"`，视觉行数、Tag 计数、行长不再各算一套；当译文视觉行数确实不同时仍保留真实「行数不相等」。
- 告警携带置信度（数字/Tag 高，术语/行长中，全半角低）、原因和同根因分组；主列表/计数只计高置信，中低置信放入可展开的「提示 / 待确认」，同因告警合并后仍可展开逐条点击定位。
- `serapi:qaIgnores` 本地记录按段和正文 token 指纹生效；「忽略此规则」只影响当前段当前正文，正文变化自动失效。
- 接通并暴露 `digits.ignoreYears`、`digits.ignoreUrls`、`digits.ignoreListNumbers`、`terms.caseSensitive`、`width.checkPunctuation`；默认仍严格，例外显式可关闭。

### Tag 规则（E305）

- Tag 规则分类切换时，按分类隐藏无效字段；修复 author CSS 覆盖 `hidden` 导致字段仍显示的问题。
- 保存全局规则时检测旧的项目级同语义规则（排除同 id 显式覆盖与项目 deleted）；弹确认后可一键统一到全局，取消则保留并提示「仍优先」。
- 相关本地数据仍是 Tag 规则配置；未改动服务端写回。

### 文档与编辑稳定性（dev 已验证，安装版待）

- E302/E303：深段记忆暂态 total 保留、文档切换事务与旧选择隔离。
- E284：IME `compositionstart` 根目标保护。
- E288：非虚拟窗口滑动保留非活动行本地编辑；按真实 `workspace.normalize` 结果形状判定。
- E298/ADR-0015：切段只保存本地草稿，不自动写回；ADR-0011 已 superseded。

## 验证

- 离线门禁：`python tests/run_all.py --full` 153/153；`python scripts/check_arch.py` PASS；Electron contracts 12/12 PASS。
- dev CDP 冒烟（非安装版，脱敏记录）：E302/E303、E284、E288、P0 受控写回/确认/忽略/锁定/失败，以及 E304/E305。详见 `docs/SMOKE_RESULTS.md` 与 `docs/SMOKE.md`。
- P0：写回/确认/权限/失败均有受控 dev 抽测，但完整安装版 P0 矩阵、只读/跟踪修改、物理系统 IME、自然非虚拟文档、写入失败草稿持久化等仍待复测；本版按现行规则只能 prerelease，`docs/release-evidence.json` 记录 `p0_latest_ready=false`。

## 数据流向

- 新增本地 `serapi:qaOptions`（布尔选项）与 `serapi:qaIgnores`（段作用域 hash、token 指纹 hash、规则名；不含正文）；不新增网络目的地、不发送数据、默认无遥测/第三方 API。
- Tag 规则冲突检测只读取本机 Tag profile 配置并一次性清理用户确认的旧项目同义规则；不改写回/确认/服务端数据。
- dev 冒烟仅记录段号、布尔、长度/哈希、计数、时序与状态；未提交真实 URL、GUID、项目名、文档名、正文或注释。

## 未覆盖与已知边界

- 安装版（Setup）复测：按用户要求保留到最后，本版未执行完整 Setup P0 矩阵；不得把 dev 结果解读为安装版通过。
- 未覆盖：只读/跟踪修改权限、真实物理系统 IME、自然非虚拟文档、写入失败后的切走恢复/草稿持久化、安装版确认状态稳定。
- 中低置信告警的阈值仍按规则类别固定，尚未做真实语料的大样本调参。
- macOS 产物本轮不构建、不等待；既有 `docs/BUGS.md` 待真机项继续保留。

## 安装包

- Windows Setup 由 `v2.4.0` tag 触发的 Windows workflow 构建；资产文件名、大小、SHA256 由 Release 自动附加。本轮 channel 为 prerelease。
