# 未发版变更

> 基线：`v2.3.4`
> 最后更新：2026-12-15
> 维护规则：**每个合入 `main` 的功能或修复，作者在同一个 PR 里加一条**。`CHANGELOG.md` 和 `docs/RELEASE_$ver.md` 只在发版时由 release manager 从本文件整理，不在这里写发布历史。

## 待发版摘要

- 修复草稿卡死：草稿恢复后不再被轮询刷掉、baseTgt 退化导致的假冲突、脏行被虚拟补丁覆盖。
- 修复编辑器滚动/光标体验：Enter/输入后滚动条跟随当前编辑行；删字不再上蹿；合并行不再把视图打回顶部。

## 条目

| 状态 | 类型 | 标题 | PR / commit | 作者 | 真机/冒烟 |
|---|---|---|---|---|---|
| #146 | 修复 | 草稿恢复保护标志 + baseTgt 基线修复 + 虚拟补丁路径脏行守卫 + 未收敛草稿联动提示 | #146 | Kimi | E280 dev 通过 |
| #147 | 修复 | 编辑器确定性滚动：reveal 覆盖层兜底 + 同段重渲染保留 scrollTop + 输入路径视口稳定 + 程序聚焦 preventScroll + 禁用原生 scroll anchoring | #147 | Kimi | E281 dev 通过 |
| #148 | 修复 | 「回到当前段」箭头方向跟随当前段相对视口位置（↑/↓），虚拟列表兜底改用实际挂载行首末段号，不再恒显 ↑ | #148 | Kimi | dev 通过（上/下/可见三态） |
| #149 | 修复 | TM/TB 命中面板虚假空态与反复横跳：detail 加载与 applySnapshot 不再无资格清空命中；docChanged/窗口滑动显式作废重载；后台刷新失败保留旧命中原位；AR 行 hitDomKey 去 tgt | #149 | Kimi | E282 dev 通过 |
| #150 | 修复 | 写回后内容保护（P0-03）：写回成功即本地权威，远端推送/周期补丁/回读 detail 与本地不一致时保留本地并一次性告警，收敛后恢复；Ctrl+Enter/Ctrl+S 在 IME 组合期间不直接写回，compositionend 补执行、Escape 清除意图 | #150 | Kimi | E283 dev 通过 |
| #151 | 修复 | 打字时光标偶发跳到行尾：IME 组合期间 input 事件被早退、`_dirty` 保持 false，远端滞后推送触发编辑器重绘，销毁未提交合成文字并把光标 clamp 到行尾。新增组合状态跟踪；当前段组合期间远端更新推迟到 compositionend 重放（冒泡阶段，避免与 capture 清标竞争）；周期虚拟补丁跳过当前组合段；detail 合并把组合中视为 localEditing（不动 tgt 不重绘） | #151 | Kimi | E284 dev 通过 |
| TBD | 修复 | 确认后段状态 confirmed→reviewer2→edited 抖动（P0-05）：row-action-ack 无条件直写 `seg.status` 且其 5s 保护窗截断确认的 20s 窗，窗满瞬间 memoQ listRows 缓存里的旧 edited 投影打回已确认/已审校行。ack 改为只收敛不倒退（匹配未决 pin 或不低于当前等级才应用，迟到低等级 ack 不改状态不动保护窗）；`statusAuthority.begin` 不缩短既有保护窗 | TBD | Kimi | E285 dev 通过 |
| TBD | 修复 | 含换行 Tag（mq:ch）的段写回必失败「原文没有可复用的换行 Tag，已拒绝写回」：引擎 listRows 把原文 mq:ch 折叠成裸换行 run，写计划在源 token 里恒看不到换行模板而整体拒绝写回。无模板时换行保持传输级形态、由桥接按原文 symbol 有序恢复（兜底合成 mq:ch）；规则换行 Tag 无源 occurrence 时保留自身身份按外来 Tag 写回；对齐空行本就不产生尾部换行，Enter 生成真实换行 Tag 的行为不变 | TBD | Kimi | 待真机验证 |
| TBD | 体验 | dev（未打包）默认双实例 + 独立配置目录（Serapi-dev）：安装版在跑时 dev 可并存启动（单实例锁与 Chromium profile 锁双双避开，后者是「powershell 启动没反应」的真因）；dev 首次需单独登录一次；`SERAPI_DEV_SHARED_PROFILE=1` 可强制共用配置，`SERAPI_DISABLE_SINGLE_INSTANCE=0` 可强制 dev 单实例 | TBD | Kimi | 待真机并存启动补记 |

## 详细记录

<!-- 发版时将此处内容整理到 CHANGELOG.md 与 docs/RELEASE_$ver.md，并清空待发版条目。-->

### 待规划（持续有效，未排期）

- 默认自带几种换行 Tag，检测项目实际出现的种类，用户选定后项目内默认应用（用户预想，明确推迟到编辑功能稳定之后）。
- tag-projection 刷新路径 `data-label`/`title` 写入未转义的原始标签文本（无注入风险，仅 dataset 取值不一致），下轮随 pill 渲染统一收敛。
