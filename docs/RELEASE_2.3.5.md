# Serapi 2.3.5（稳定版 / Latest）

Windows x64 **稳定版**。channel=`latest`，会向稳定版用户自动推送。macOS 本轮暂停，不包含 macOS 包。

## 更新摘要

- **修复含换行 Tag 的段无法写回（严重）**：编辑含 `mq:ch` 换行的段后保存，此前必现「原文没有可复用的换行 Tag，已拒绝写回」；现在换行 Tag 正确写回，数量与原文一致（含 br + mqch 混合文档）。
- **修复草稿卡死**：写到一半切走再回来只剩第一次保存的内容、后续编辑被刷回、Ctrl+Enter 提示「确认状态未收敛」——草稿恢复后不再被轮询刷掉，假冲突不再出现。
- **修复打字时偶发抖动**：IME 输入期间远端刷新不再把光标跳到行尾、不再销毁未上屏的合成文字。
- **修复确认后状态抖动**：确认后的段不再在 8 秒内反复横跳（confirmed→reviewer2→edited）。
- **修复 TM/TB 命中面板横跳**：不再闪现虚假的「没有记忆或术语命中」，滚动段列表时面板不再高频闪烁。
- **修复编辑器滚动体验**：Enter 建行后滚动条跟随当前编辑行；删字不再上蹿；合并行不再把视图打回顶部。
- **写回后内容保护**：写回成功即本地权威，memoQ 原生 autosave 晚到的旧副本不会顶掉已确认内容。
- **dev 开发实例默认双实例**：安装版在跑时 dev 可并存启动（独立配置目录 Serapi-dev，需单独登录一次）。

## 重点变化

### 换行 Tag 写回（E286，P0-06）

- 根因：引擎 listRows 把原文 `mq:ch` 折叠成裸换行 run，写计划在源 token 里恒看不到换行模板而整体拒绝写回。
- 修复：无模板时换行保持传输级形态，由桥接按原文 symbol 有序恢复（兜底合成）；规则换行 Tag 无源 occurrence 时保留自身身份按外来 Tag 写回。
- 行为不变：仅为对齐原文的空目标行不产生尾部换行 Tag；用户 Enter 生成真实换行 Tag。

### 草稿与写回保护（E280/E283）

- 草稿恢复路径全面加固：baseTgt 退化导致的假冲突、恢复后编辑保护门不可见、虚拟补丁覆盖脏行三处根因分别修复。
- 写回成功后本地即权威：远端推送/周期补丁/回读 detail 与本地不一致时保留本地并一次性告警，收敛后恢复。

### 状态与命中面板（E282/E285）

- row-action-ack 只收敛不倒退：匹配未决 pin 或不低于当前等级才应用；保护窗不再被截断。
- detail 加载与快照应用不再无资格清空 TM/TB 命中；后台刷新失败保留旧命中原位。

## 已知限制

- direct:true 写回路径（Engine 视图未挂载时的直写）仅由离线守卫覆盖，未做真机样本；如遇该路径写回异常请按 `docs/BUGS.md` 流程反馈。
- E282 遗留：`engine-events.js` 有三段历史遗留的空事件分支（row-action-result/segment-info/preview-context），为 committed 状态，下轮清理。
- 筛选重做 + 下一事导航悬浮按钮方案待与用户确认设计后开工。
- Windows Setup-only；macOS 暂停。

## 验证

```text
python tests/run_all.py --full  -> 140/140 passed
Electron contracts              -> 11/11 passed
python scripts/check_arch.py    -> PASS
真机冒烟（2500 段测试文档）      -> 17/17 pass（P0-01~P0-09 覆盖）
release_channel.py              -> latest / make_latest=true
```
